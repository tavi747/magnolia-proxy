"""Tests for choosing the proxies' entity IDs when proxying an existing device."""

import pytest
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)
from custom_components.magnolia_proxy.device_copy import async_copy_device

DOOR = "binary_sensor.door"
BATTERY = "sensor.battery"


async def _setup(hass):
    """Set up the hub and a real device with two entities."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=2,
        data={CONF_ENTRY_TYPE: ENTRY_TYPE_HUB},
        unique_id=f"{DOMAIN}_hub",
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    other = MockConfigEntry(domain="test")
    other.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("test", "aqr")}, name="Aqr"
    )
    for entity_id, state in ((DOOR, "off"), (BATTERY, "74")):
        domain, object_id = entity_id.split(".")
        er.async_get(hass).async_get_or_create(
            domain,
            "test",
            object_id,
            suggested_object_id=object_id,
            config_entry=other,
            device_id=device.id,
        )
        hass.states.async_set(entity_id, state)
    return hass.data[DOMAIN]["store"], device.id


async def _copy(store, device_id, entity_ids, take_over_ids=False):
    return await async_copy_device(
        store,
        device_id,
        name="Front",
        take_over_name=False,
        entities=[DOOR, BATTERY],
        take_over_ids=take_over_ids,
        energy_mode="source",
        entity_ids=entity_ids,
    )


async def test_chosen_ids(hass):
    """Proxies get the chosen IDs; the sources keep theirs."""
    store, device_id = await _setup(hass)
    res = await _copy(
        store, device_id, {DOOR: " Binary_Sensor.front ", BATTERY: "sensor.front_power"}
    )
    await hass.async_block_till_done()
    assert res["failed"] == []
    assert [store.proxy_entity_id(p) for p in res["created"]] == [
        "binary_sensor.front",
        "sensor.front_power",
    ]
    assert hass.states.get("binary_sensor.front").state == "off"
    assert er.async_get(hass).async_get(DOOR) is not None


@pytest.mark.parametrize(
    "entity_ids",
    [
        {DOOR: "sensor.front"},
        {DOOR: "binary_sensor.bad id"},
        {DOOR: DOOR},
        {BATTERY: "sensor.taken"},
        {"sensor.unknown": "sensor.front"},
    ],
)
async def test_bad_id_creates_nothing(hass, entity_ids):
    """A wrong domain, bad format or used ID is refused up front."""
    store, device_id = await _setup(hass)
    hass.states.async_set("sensor.taken", "1")
    with pytest.raises(ValueError):
        await _copy(store, device_id, entity_ids)
    assert store.list_devices() == []
    assert store.list_proxies() == []


async def test_takeover_ignores_chosen_ids(hass):
    """Taking over the sources' IDs wins over chosen ones."""
    store, device_id = await _setup(hass)
    # These fake states would not move when their registry entries are renamed.
    hass.states.async_remove(DOOR)
    hass.states.async_remove(BATTERY)
    res = await _copy(store, device_id, {DOOR: "binary_sensor.front"}, True)
    await hass.async_block_till_done()
    assert [store.proxy_entity_id(p) for p in res["created"]] == [DOOR, BATTERY]
