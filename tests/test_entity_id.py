"""Tests for changing a proxy's entity ID and finding its default one."""

import pytest
from homeassistant.helpers import area_registry as ar
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.naming import format_object_id
from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)


async def _setup(hass):
    """Set up the hub with two sources; return the store."""
    hass.states.async_set("switch.plug", "on")
    hass.states.async_set("switch.kettle", "off")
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


async def test_rename_moves_state_and_keeps_mirroring(hass):
    """The proxy comes back under its new ID and still follows the source."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Desk", "switch.plug", None)
    await hass.async_block_till_done()
    old = store.proxy_entity_id(p)

    await store.async_update_proxy(p["id"], entity_id=" Switch.My_Desk ")
    assert store.proxy_entity_id(p) == "switch.my_desk"
    assert hass.states.get("switch.my_desk").state == "on"
    assert hass.states.get(old) is None

    hass.states.async_set("switch.plug", "off")
    await hass.async_block_till_done()
    assert hass.states.get("switch.my_desk").state == "off"


async def test_rename_with_name_and_source(hass):
    """Name, source and entity ID can all change in one save."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Desk", "switch.plug", None)
    await hass.async_block_till_done()
    await store.async_update_proxy(
        p["id"], name="Tea", source_entity="switch.kettle", entity_id="switch.tea"
    )
    await hass.async_block_till_done()
    state = hass.states.get("switch.tea")
    assert state.state == "off"
    assert state.name == "Tea"


@pytest.mark.parametrize("bad", ["", "light.desk", "switch.", "switch.kettle"])
async def test_rename_rejected_changes_nothing(hass, bad):
    """An invalid or used ID is refused before anything is saved."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Desk", "switch.plug", None)
    await hass.async_block_till_done()
    old = store.proxy_entity_id(p)
    with pytest.raises(ValueError):
        await store.async_update_proxy(p["id"], name="New", entity_id=bad)
    assert store.proxy_entity_id(p) == old
    assert store.get_proxy(p["id"])["name"] == "Desk"


async def test_default_ignores_custom_id_and_counts_up(hass):
    """The default comes from the name, numbered when it is taken."""
    store = await _setup(hass)
    p = await store.async_create_proxy(
        "Desk", "switch.plug", None, entity_id="switch.custom"
    )
    await hass.async_block_till_done()
    assert store.default_proxy_entity_id(p["id"]) == "switch.desk"
    assert store.default_proxy_entity_id(p["id"], "Other") == "switch.other"

    hass.states.async_set("switch.desk", "on")
    assert store.default_proxy_entity_id(p["id"]) == "switch.desk_2"
    hass.states.async_set("switch.desk_2", "on")
    assert store.default_proxy_entity_id(p["id"]) == "switch.desk_3"

    # Its own ID counts as free, so reverting again changes nothing.
    await store.async_update_proxy(p["id"], entity_id="switch.desk_3")
    assert store.default_proxy_entity_id(p["id"]) == "switch.desk_3"


async def test_default_follows_the_format_setting(hass, hass_client):
    """The default ID follows the chosen parts and their order."""
    store = await _setup(hass)
    office = ar.async_get(hass).async_create("Office")
    dev = await store.async_create_device("Work Desk", area_id=office.id)
    p = await store.async_create_proxy("Lamp", "switch.plug", dev["id"])
    await hass.async_block_till_done()
    # The default format: entity, then device.
    assert store.proxy_entity_id(p) == "switch.lamp_work_desk"

    client = await hass_client()
    resp = await client.patch(
        "/api/magnolia_proxy/settings",
        json={"entity_id_format": ["area", "entity"]},
    )
    assert resp.status == 200
    assert (await resp.json())["settings"]["entity_id_format"] == ["area", "entity"]
    assert store.default_proxy_entity_id(p["id"]) == "switch.office_lamp"

    resp = await client.get("/api/magnolia_proxy/state")
    assert (await resp.json())["settings"]["entity_id_format"] == ["area", "entity"]

    # New proxies follow it too.
    p2 = await store.async_create_proxy("Kettle", "switch.kettle", dev["id"])
    await hass.async_block_till_done()
    assert store.proxy_entity_id(p2) == "switch.office_kettle"


@pytest.mark.parametrize(
    "bad", [["device"], ["entity", "entity"], ["entity", "nope"], "entity", [1]]
)
async def test_format_setting_rejects_bad_values(hass, hass_client, bad):
    """The format needs the entity part, each part once, and known parts."""
    store = await _setup(hass)
    client = await hass_client()
    resp = await client.patch(
        "/api/magnolia_proxy/settings", json={"entity_id_format": bad}
    )
    assert resp.status == 400
    assert store.settings["entity_id_format"] == ["entity", "device"]


async def test_new_id_drops_a_leading_domain_and_counts_up(hass):
    """switch.switch_living_room becomes switch.living_room, then _2."""
    store = await _setup(hass)
    hass.states.async_set("switch.other", "on")
    dev = await store.async_create_device("Living Room Brad 1")
    p = await store.async_create_proxy("Switch", "switch.plug", dev["id"])
    await hass.async_block_till_done()
    assert store.proxy_entity_id(p) == "switch.living_room_brad_1"

    p2 = await store.async_create_proxy("Switch", "switch.kettle", dev["id"])
    await hass.async_block_till_done()
    assert store.proxy_entity_id(p2) == "switch.living_room_brad_1_2"
    # Reverting keeps its own ID rather than counting past it.
    assert store.default_proxy_entity_id(p2["id"]) == "switch.living_room_brad_1_2"


def test_format_object_id():
    """Parts without a value are left out; only a whole leading token is dropped."""
    fmt = ["entity", "area", "device", "floor", "parent_device"]
    vals = {"entity": "Light", "area": "Living room", "device": "Floor Lamp"}
    assert format_object_id("light", vals, fmt) == "living_room_floor_lamp"
    assert format_object_id("light", {"entity": "Lights"}, fmt) == "lights"
    assert format_object_id("switch", {"entity": "Switch"}, fmt) == "switch"
    assert (
        format_object_id("switch", {"entity": "Switch", "parent_device": "Strip"}, fmt)
        == "strip"
    )


async def test_notify_action_moves(hass):
    """A notify proxy's action follows its ID and its default avoids others'."""
    store = await _setup(hass)
    hass.services.async_register("notify", "phone", lambda call: None)
    hass.services.async_register("notify", "alerts", lambda call: None)
    p = await store.async_create_proxy(
        "Alerts", "notify.phone", None, entity_id="notify.mine"
    )
    await hass.async_block_till_done()
    assert hass.services.has_service("notify", "mine")
    assert store.default_proxy_entity_id(p["id"]) == "notify.alerts_2"

    await store.async_update_proxy(p["id"], entity_id="notify.alerts_2")
    await hass.async_block_till_done()
    assert hass.services.has_service("notify", "alerts_2")
    assert not hass.services.has_service("notify", "mine")


async def test_api(hass, hass_client):
    """The panel's two requests: get the default ID, then save it."""
    store = await _setup(hass)
    p = await store.async_create_proxy(
        "Desk", "switch.plug", None, entity_id="switch.custom"
    )
    await hass.async_block_till_done()
    client = await hass_client()
    url = f"/api/magnolia_proxy/proxies/{p['id']}"

    resp = await client.get(f"{url}/default_entity_id?name=Desk%20Two")
    assert resp.status == 200
    assert await resp.json() == {"entity_id": "switch.desk_two"}
    assert hass.states.get("switch.custom") is not None

    resp = await client.patch(url, json={"entity_id": "switch.desk_two"})
    assert resp.status == 200
    assert hass.states.get("switch.desk_two").state == "on"

    resp = await client.patch(url, json={"entity_id": "switch.kettle"})
    assert resp.status == 400
    resp = await client.get("/api/magnolia_proxy/proxies/nope/default_entity_id")
    assert resp.status == 400


async def test_reset_all_entity_ids(hass, hass_client):
    """Every proxy is renamed to the format's ID; a preview changes nothing."""
    store = await _setup(hass)
    dev = await store.async_create_device("Office")
    a = await store.async_create_proxy(
        "Switch", "switch.plug", dev["id"], entity_id="switch.custom_a"
    )
    b = await store.async_create_proxy(
        "Switch", "switch.kettle", dev["id"], entity_id="switch.custom_b"
    )
    c = await store.async_create_proxy("Lamp", "switch.plug", None)
    await hass.async_block_till_done()
    assert store.proxy_entity_id(c) == "switch.lamp"

    client = await hass_client()
    resp = await client.get("/api/magnolia_proxy/reset_entity_ids")
    changes = (await resp.json())["changes"]
    assert sorted((x["old"], x["new"]) for x in changes) == [
        ("switch.custom_a", "switch.office"),
        ("switch.custom_b", "switch.office_2"),
    ]
    assert store.proxy_entity_id(a) == "switch.custom_a"

    resp = await client.post("/api/magnolia_proxy/reset_entity_ids")
    assert len((await resp.json())["changes"]) == 2
    await hass.async_block_till_done()
    assert {store.proxy_entity_id(a), store.proxy_entity_id(b)} == {
        "switch.office",
        "switch.office_2",
    }
    assert store.plan_entity_id_reset() == []


async def test_a_name_that_is_the_source_id_is_left_out(hass):
    """A proxy named like its source's ID (pz_shl_07) gets only the other parts."""
    store = await _setup(hass)
    hass.states.async_set("switch.pz_shl_07", "off")
    dev = await store.async_create_device("Livingroom Plug Bed")
    p = await store.async_create_proxy("pz_shl_07", "switch.pz_shl_07", dev["id"])
    await hass.async_block_till_done()
    assert store.proxy_entity_id(p) == "switch.livingroom_plug_bed"
    assert store.default_proxy_entity_id(p["id"]) == "switch.livingroom_plug_bed"
    assert store.plan_entity_id_reset() == []

    # Without any other part, the name is used after all.
    q = await store.async_create_proxy("plug", "switch.plug", None)
    await hass.async_block_till_done()
    assert store.proxy_entity_id(q) == "switch.plug_2"


async def test_a_part_another_part_contains_is_left_out(hass):
    """Desk Lamp on Livingroom Desk Lamp: livingroom_desk_lamp, also on revert."""
    store = await _setup(hass)
    dev = await store.async_create_device("Livingroom Desk Lamp")
    p = await store.async_create_proxy("Desk Lamp", "switch.plug", dev["id"])
    await hass.async_block_till_done()
    assert store.proxy_entity_id(p) == "switch.livingroom_desk_lamp"
    assert store.default_proxy_entity_id(p["id"]) == "switch.livingroom_desk_lamp"
    assert store.plan_entity_id_reset() == []


def test_drop_repeated_parts():
    """Only whole tokens in a row count; of two equal parts the first stays."""
    fmt = ["entity", "device"]
    assert format_object_id("light", {"entity": "Lamp", "device": "Lamp"}, fmt) == "lamp"
    assert (
        format_object_id("light", {"entity": "Lamp", "device": "Lampshade"}, fmt)
        == "lamp_lampshade"
    )
    assert (
        format_object_id("light", {"entity": "Desk Light Lamp", "device": "Desk Lamp"}, fmt)
        == "desk_light_lamp_desk_lamp"
    )
