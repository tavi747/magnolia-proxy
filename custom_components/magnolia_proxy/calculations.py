"""Calculated entities: the sum or average of proxies of the same kind.

A calculation belongs to a virtual device and takes that device's proxies as
its inputs, never the sources behind them, so it keeps working when a device
is replaced. Its record is stored next to the proxies (see storage.py):

    {"id", "name", "domain": "sensor", "operation", "inputs": [proxy IDs],
     "virtual_device_id", "device_class", "unit", "precision", "frozen"}

"frozen" holds the last totals of energy inputs that were deleted since.
"""
from __future__ import annotations

from collections.abc import Callable, Iterable
import math
from typing import TYPE_CHECKING, Any

from homeassistant.components.sensor import SensorDeviceClass, SensorStateClass
from homeassistant.components.sensor.const import (
    DEVICE_CLASS_STATE_CLASSES,
    UNIT_CONVERTERS,
)
from homeassistant.const import ATTR_DEVICE_CLASS, ATTR_UNIT_OF_MEASUREMENT
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er

from .units import convert_unit, units_compatible

if TYPE_CHECKING:
    from .storage import MagnoliaProxyStore

OPERATION_SUM = "sum"
OPERATION_MEAN = "mean"
OPERATIONS = (OPERATION_SUM, OPERATION_MEAN)

MIN_INPUTS = 2
MAX_PRECISION = 3

ENERGY = SensorDeviceClass.ENERGY.value

# Angles can't be added or averaged like other numbers (350° and 10°).
_EXCLUDED_CLASSES = {SensorDeviceClass.WIND_DIRECTION}


def parse_number(raw: Any) -> float | None:
    """Parse a state into a finite float, or None."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def convert(
    value: float, from_unit: str | None, to_unit: str | None, device_class: str
) -> float | None:
    """Convert a reading between units of a device class, or None if impossible."""
    if (from_unit or None) == (to_unit or None):
        return value
    converter = UNIT_CONVERTERS.get(device_class)
    if converter is not None:
        try:
            return converter.convert(value, from_unit, to_unit)
        except HomeAssistantError:
            pass
    if units_compatible(to_unit, from_unit):
        return convert_unit(value, from_unit, to_unit)
    return None


def proxy_kind(
    store: MagnoliaProxyStore, proxy: dict[str, Any]
) -> tuple[str, str | None] | None:
    """Return a proxy's device class and unit, or None if it can't be an input.

    Only sensors with a known kind of measurement, and energy counters, can be
    calculated with. Other counters (water, gas, ...) can't: the proxy keeps no
    total for them, so a missing one would look like false consumption.
    """
    if proxy.get("domain") != "sensor":
        return None
    unit = store.proxy_unit(proxy)
    if store.is_energy_proxy(proxy):
        return ENERGY, (store.energy.get(proxy["id"]) or {}).get("unit") or unit

    ent_reg = er.async_get(store.hass)
    device_class = state_class = None
    # The source tells the kind while the proxy itself has no reading yet.
    for entity_id in (store.proxy_entity_id(proxy), proxy["source_entity"]):
        if not entity_id:
            continue
        state = store.hass.states.get(entity_id)
        reg_entry = ent_reg.async_get(entity_id)
        attrs = state.attributes if state is not None else {}
        device_class = device_class or attrs.get(ATTR_DEVICE_CLASS) or (
            (reg_entry.device_class or reg_entry.original_device_class)
            if reg_entry is not None
            else None
        )
        state_class = state_class or attrs.get("state_class")
    try:
        known = SensorDeviceClass(str(device_class))
    except ValueError:
        return None
    if (
        known in _EXCLUDED_CLASSES
        or SensorStateClass.MEASUREMENT not in DEVICE_CLASS_STATE_CLASSES.get(known, ())
        or state_class in (SensorStateClass.TOTAL, SensorStateClass.TOTAL_INCREASING)
    ):
        return None
    return known.value, unit


def kind_key(kind: tuple[str, str | None] | None) -> str | None:
    """Return a key that is equal for proxies that can be calculated together."""
    if kind is None:
        return None
    device_class, unit = kind
    converter = UNIT_CONVERTERS.get(device_class)
    if converter is not None and unit in converter.VALID_UNITS:
        return device_class
    return f"{device_class}|{unit or ''}"


def check_inputs(
    store: MagnoliaProxyStore,
    inputs: Iterable[str],
    virtual_device_id: str | None,
    current: dict[str, Any] | None = None,
) -> tuple[list[str], str, str | None]:
    """Validate a calculation's inputs; return them, their device class and unit.

    current is the calculation being changed: its inputs may have moved to
    another device since, and new ones must be of the kind it already has.
    """
    ids = list(inputs)
    if len(ids) != len(set(ids)):
        raise ValueError("Each entity can be used only once")
    if len(ids) < MIN_INPUTS:
        raise ValueError(f"Choose at least {MIN_INPUTS} entities")
    already = set(current["inputs"]) if current else set()
    wanted = (
        kind_key((current["device_class"], current["unit"])) if current else None
    )
    first: tuple[str, str | None] | None = None
    for pid in ids:
        proxy = store.get_proxy(pid)
        if proxy is None:
            raise ValueError(f"Unknown proxy: {pid}")
        if pid not in already and proxy.get("virtual_device_id") != virtual_device_id:
            raise ValueError(f"{proxy['name']} belongs to another device")
        kind = proxy_kind(store, proxy)
        if kind is None:
            raise ValueError(f"{proxy['name']} can't be used in a calculation")
        first = first or kind
        wanted = wanted or kind_key(kind)
        if kind_key(kind) != wanted:
            raise ValueError("All entities must be of the same kind")
    assert first is not None
    return ids, first[0], first[1]


def suggested_precision(
    store: MagnoliaProxyStore, inputs: Iterable[str], operation: str
) -> int:
    """Return how many decimals to show: as many as the most precise input."""
    decimals = 1 if operation == OPERATION_MEAN else 0
    for pid in inputs:
        proxy = store.get_proxy(pid)
        entity_id = store.proxy_entity_id(proxy) if proxy else None
        state = store.hass.states.get(entity_id) if entity_id else None
        if state is not None and parse_number(state.state) is not None:
            decimals = max(decimals, len(state.state.partition(".")[2]))
    return min(decimals, MAX_PRECISION)


def calculate(
    store: MagnoliaProxyStore,
    calculation: dict[str, Any],
    entity_id_of: Callable[[str], str | None],
) -> float | None:
    """Return a calculation's current value, or None if every input is missing.

    A missing input is left out: it adds nothing to a sum, and an average is
    divided by the inputs that remain. A missing energy counter keeps counting
    with its last total instead, since a total that drops and comes back would
    be recorded as consumption that never happened.
    """
    device_class = calculation["device_class"]
    is_energy = device_class == ENERGY
    frozen = calculation.get("frozen") or {}
    values: list[float] = []
    any_available = False
    for pid in calculation["inputs"]:
        entity_id = entity_id_of(pid)
        state = store.hass.states.get(entity_id) if entity_id else None
        value = parse_number(state.state) if state is not None else None
        unit = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT) if state else None
        available = value is not None
        if is_energy:
            total = store.energy.get(pid) or frozen.get(pid) or {}
            value, unit = parse_number(total.get("accumulated")), total.get("unit")
        if value is not None:
            value = convert(value, unit, calculation["unit"], device_class)
        if value is None:
            continue
        values.append(value)
        any_available = any_available or available
    if not any_available:
        return None
    result = math.fsum(values)
    if calculation["operation"] == OPERATION_MEAN:
        result /= len(values)
    return round(result, 6)
