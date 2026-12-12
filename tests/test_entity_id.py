"""Tests for changing a proxy's entity ID and finding its default one."""

import pytest
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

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


async def test_default_uses_home_assistants_generator(hass, monkeypatch):
    """Newer Home Assistant generates the ID, given the name to use."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Desk", "switch.plug", None)
    await hass.async_block_till_done()
    calls = []

    def regenerate(entry, *, name=None, reserved_entity_ids=None):
        calls.append((entry.entity_id, name))
        return "switch.generated"

    monkeypatch.setattr(
        er.async_get(hass), "async_regenerate_entity_id", regenerate, raising=False
    )
    assert store.default_proxy_entity_id(p["id"]) == "switch.generated"
    assert calls == [(store.proxy_entity_id(p), "Desk")]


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
