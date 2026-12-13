"""Child devices ("Part of <parent>", e.g. each socket of a power strip) can be proxied."""

from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)
from custom_components.magnolia_proxy.device_copy import async_copy_device
from custom_components.magnolia_proxy.device_mapping import list_real_devices

SOCKET = "switch.socket_1"
POWER = "sensor.socket_1_power"


async def _setup(hass):
    """Set up the hub and a power strip with one socket as a child device."""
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
    dev_reg = dr.async_get(hass)
    ent_reg = er.async_get(hass)
    kitchen = ar.async_get(hass).async_create("Kitchen")
    strip = dev_reg.async_get_or_create(
        config_entry_id=other.entry_id,
        identifiers={("test", "strip")},
        name="Strip",
        manufacturer="Shelly",
        model="Power Strip 4",
    )
    dev_reg.async_update_device(strip.id, area_id=kitchen.id)
    # The strip itself has nothing a proxy can mirror.
    ent_reg.async_get_or_create(
        "button", "test", "restart", config_entry=other, device_id=strip.id
    )
    socket = dev_reg.async_get_or_create_child(
        config_entry_id=other.entry_id,
        identifiers={("test", "strip-switch:0")},
        name="Socket 1",
        parent_device_id=strip.id,
    )
    for entity_id, state in ((SOCKET, "on"), (POWER, "12.5")):
        domain, object_id = entity_id.split(".")
        ent_reg.async_get_or_create(
            domain,
            "test",
            object_id,
            suggested_object_id=object_id,
            config_entry=other,
            device_id=socket.id,
        )
        hass.states.async_set(entity_id, state)
    return hass.data[DOMAIN]["store"], strip, socket, kitchen


async def test_child_device_listed(hass):
    """A child device is offered, with its parent's hardware and area."""
    _, strip, socket, kitchen = await _setup(hass)
    real = {r["id"]: r for r in list_real_devices(hass)}
    # The strip has only a button, so it is not offered.
    assert strip.id not in real
    listed = real[socket.id]
    assert listed["name"] == "Socket 1"
    assert listed["parent"] == "Strip"
    assert (listed["manufacturer"], listed["model"]) == ("Shelly", "Power Strip 4")
    assert (listed["area"], listed["area_id"]) == ("Kitchen", kitchen.id)
    assert sorted(e["entity_id"] for e in listed["entities"]) == [POWER, SOCKET]


async def test_child_area_wins_over_parent(hass):
    """A child device in an area of its own is listed there."""
    _, _, socket, _ = await _setup(hass)
    hall = ar.async_get(hass).async_create("Hall")
    dr.async_get(hass).async_update_child_device(socket.id, area_id=hall.id)
    listed = next(r for r in list_real_devices(hass) if r["id"] == socket.id)
    assert (listed["area"], listed["area_id"]) == ("Hall", hall.id)


async def test_main_device_has_no_parent(hass):
    """A main device with proxyable entities is listed without a parent."""
    _, strip, _, _ = await _setup(hass)
    ent_reg = er.async_get(hass)
    ent_reg.async_get_or_create(
        "sensor",
        "test",
        "strip_temp",
        config_entry=hass.config_entries.async_entries("test")[0],
        device_id=strip.id,
    )
    listed = next(r for r in list_real_devices(hass) if r["id"] == strip.id)
    assert listed["parent"] is None
    assert listed["model"] == "Power Strip 4"


async def test_copy_child_device_takes_over_name(hass):
    """Proxying a child device uses the parent's model and renames the child."""
    store, _, socket, _ = await _setup(hass)
    res = await async_copy_device(
        store,
        socket.id,
        name=None,
        take_over_name=True,
        entities=[SOCKET, POWER],
        take_over_ids=False,
        energy_mode="source",
    )
    await hass.async_block_till_done()
    assert res["failed"] == []
    assert res["device"]["name"] == "Socket 1"
    assert res["device"]["model"] == "Power Strip 4"
    assert sorted(p["source_entity"] for p in res["created"]) == [POWER, SOCKET]
    child = dr.async_get(hass).async_get(socket.id)
    assert child.name_by_user == "Socket 1 Source"
