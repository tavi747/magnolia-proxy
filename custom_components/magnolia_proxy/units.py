"""Units a proxy can convert between.

A proxy keeps the unit its history is recorded in. A new source in another
unit of the same kind (Wh for a kWh proxy, kW for a W proxy) is accepted, and
its readings are converted into the proxy's unit, so statistics continue
without a jump. Only units that differ by a plain factor are listed.
"""
from __future__ import annotations

# Each group maps a unit to its size in the group's base unit.
_UNIT_GROUPS: tuple[dict[str, float], ...] = (
    # Energy, in Wh.
    {
        "mWh": 1e-3,
        "Wh": 1.0,
        "kWh": 1e3,
        "MWh": 1e6,
        "GWh": 1e9,
        "TWh": 1e12,
        "J": 1 / 3600,
        "kJ": 1e3 / 3600,
        "MJ": 1e6 / 3600,
        "GJ": 1e9 / 3600,
    },
    # Power, in W.
    {"mW": 1e-3, "W": 1.0, "kW": 1e3, "MW": 1e6, "GW": 1e9, "TW": 1e12},
    # Apparent power, in VA.
    {"mVA": 1e-3, "VA": 1.0, "kVA": 1e3},
    # Reactive power, in var.
    {"mvar": 1e-3, "var": 1.0, "kvar": 1e3},
    # Current, in A.
    {"mA": 1e-3, "A": 1.0},
    # Voltage, in V.
    {"µV": 1e-6, "mV": 1e-3, "V": 1.0, "kV": 1e3, "MV": 1e6},
    # Frequency, in Hz.
    {"Hz": 1.0, "kHz": 1e3, "MHz": 1e6, "GHz": 1e9},
)

_GROUP_OF: dict[str, dict[str, float]] = {
    unit: group for group in _UNIT_GROUPS for unit in group
}


def units_compatible(unit: str | None, other: str | None) -> bool:
    """Return True if a reading in `other` can be shown in `unit`.

    Equal units (no unit included) always are; otherwise both must be of
    the same kind, such as Wh and kWh.
    """
    if (unit or None) == (other or None):
        return True
    group = _GROUP_OF.get(unit or "")
    return group is not None and (other or "") in group


def convert_unit(value: float, from_unit: str | None, to_unit: str | None) -> float:
    """Convert a value between compatible units; others are returned unchanged."""
    if not from_unit or not to_unit or from_unit == to_unit:
        return value
    group = _GROUP_OF.get(to_unit)
    if group is None or from_unit not in group:
        return value
    return value * group[from_unit] / group[to_unit]


def unit_factors(unit: str | None) -> dict[str, float]:
    """Map each unit compatible with `unit` to the factor into `unit`.

    The proxy's own unit maps to 1. Without a unit, only "" (no unit) fits.
    """
    if not unit:
        return {"": 1.0}
    group = _GROUP_OF.get(unit)
    if group is None:
        return {unit: 1.0}
    return {u: size / group[unit] for u, size in group.items()}
