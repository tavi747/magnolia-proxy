"""A new source in another unit of the same kind (Wh for kWh) is converted."""

import pytest
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)
from custom_components.magnolia_proxy.device_mapping import (
    apply_proxy_mappings,
    plan_device_replacement,
)
from custom_components.magnolia_proxy.units import (
    convert_unit,
    unit_factors,
    units_compatible,
)

ENERGY = {"device_class": "energy", "state_class": "total_increasing"}


def test_units_compatible():
    """Same kind converts; other kinds and unit vs no unit don't."""
    assert units_compatible("kWh", "Wh")
    assert units_compatible("W", "kW")
    assert units_compatible(None, None)
    assert units_compatible(None, "")
    assert not units_compatible("kWh", "W")
    assert not units_compatible("W", "VA")
    assert not units_compatible("kWh", None)
    assert not units_compatible(None, "kWh")
    assert not units_compatible("°C", "°F")
    assert units_compatible("°C", "°C")


def test_convert_unit():
    """Readings are scaled into the target unit."""
    assert convert_unit(1500, "Wh", "kWh") == pytest.approx(1.5)
    assert convert_unit(2, "kW", "W") == pytest.approx(2000)
    assert convert_unit(5, "°F", "°C") == 5
    assert unit_factors("kWh")["Wh"] == pytest.approx(0.001)
    assert unit_factors(None) == {"": 1.0}


async def _setup(hass):
    """Set up the hub with a kWh and a Wh energy sensor; return the store."""
    hass.states.async_set(
        "sensor.old_energy", "306", {**ENERGY, "unit_of_measurement": "kWh"}
    )
    hass.states.async_set(
        "sensor.new_energy", "2500", {**ENERGY, "unit_of_measurement": "Wh"}
    )
    hass.states.async_set("sensor.old_power", "40", {"unit_of_measurement": "W"})
    hass.states.async_set("sensor.new_power", "0.05", {"unit_of_measurement": "kW"})
    hass.states.async_set("sensor.va", "50", {"unit_of_measurement": "VA"})
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=2,
        data={CONF_ENTRY_TYPE: ENTRY_TYPE_HUB},
        unique_id=f"{DOMAIN}_hub",
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return hass.data[DOMAIN]["store"]


async def test_energy_continues_in_proxy_unit(hass):
    """A Wh source on a kWh proxy adds its increase in kWh, without a jump."""
    store = await _setup(hass)
    p = await store.async_create_proxy(
        "Energy", "sensor.old_energy", None, energy_start={"mode": "source"}
    )
    await hass.async_block_till_done()
    eid = store.proxy_entity_id(p)
    assert float(hass.states.get(eid).state) == pytest.approx(306)

    await store.async_update_proxy(p["id"], source_entity="sensor.new_energy")
    await hass.async_block_till_done()
    assert store.get_proxy(p["id"])["unit"] == "kWh"
    state = hass.states.get(eid)
    assert state.attributes["unit_of_measurement"] == "kWh"
    assert float(state.state) == pytest.approx(306)

    hass.states.async_set(
        "sensor.new_energy", "3700", {**ENERGY, "unit_of_measurement": "Wh"}
    )
    await hass.async_block_till_done()
    assert float(hass.states.get(eid).state) == pytest.approx(307.2)


async def test_energy_start_at_new_reading_is_converted(hass):
    """'Start at the new reading' takes the Wh reading in kWh."""
    store = await _setup(hass)
    p = await store.async_create_proxy(
        "Energy", "sensor.old_energy", None, energy_start={"mode": "source"}
    )
    await hass.async_block_till_done()
    await store.async_update_proxy(
        p["id"], source_entity="sensor.new_energy", energy_mode="source"
    )
    await hass.async_block_till_done()
    assert float(hass.states.get(store.proxy_entity_id(p)).state) == pytest.approx(2.5)


async def test_power_converted_and_other_kinds_refused(hass):
    """A kW source on a W proxy is shown in W; a VA source is refused."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Power", "sensor.old_power", None)
    await hass.async_block_till_done()
    eid = store.proxy_entity_id(p)

    with pytest.raises(ValueError, match="Unit mismatch"):
        await store.async_update_proxy(p["id"], source_entity="sensor.va")

    await store.async_update_proxy(p["id"], source_entity="sensor.new_power")
    await hass.async_block_till_done()
    state = hass.states.get(eid)
    assert state.attributes["unit_of_measurement"] == "W"
    assert float(state.state) == pytest.approx(50)

    # Back to a W source: nothing to convert any more.
    rejected = await apply_proxy_mappings(store, {p["id"]: "sensor.old_power"})
    assert rejected == []
    assert "unit" not in store.get_proxy(p["id"])


async def test_replace_device_matches_wh_to_kwh(hass):
    """The replace plan pairs a kWh proxy with the new device's Wh sensor."""
    store = await _setup(hass)
    other = MockConfigEntry(domain="test")
    other.add_to_hass(hass)
    plug = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("test", "plug")}, name="Plug"
    )
    er.async_get(hass).async_get_or_create(
        "sensor",
        "test",
        "plug_energy",
        suggested_object_id="plug_energy",
        config_entry=other,
        device_id=plug.id,
        unit_of_measurement="Wh",
        original_device_class="energy",
    )
    hass.states.async_set(
        "sensor.plug_energy", "120", {**ENERGY, "unit_of_measurement": "Wh"}
    )
    dev = await store.async_create_device("Kettle")
    p = await store.async_create_proxy("Energy", "sensor.old_energy", dev["id"])
    await hass.async_block_till_done()

    items = plan_device_replacement(hass, store, dev["id"], plug.id)
    item = next(i for i in items if i.proxy_id == p["id"])
    assert item.selected_source_entity == "sensor.plug_energy"
    assert item.conflict_reason is None
