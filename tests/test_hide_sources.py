"""Tests for hiding source entities (storage.hide_sources and its API)."""

from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
    STORAGE_KEY,
    STORAGE_VERSION,
)
from custom_components.magnolia_proxy.storage import MagnoliaProxyStore

HIDER = er.RegistryEntryHider


async def _setup(hass):
    """Register three source entities and set up the hub; return the store."""
    ent_reg = er.async_get(hass)
    for object_id in ("plug", "kettle", "fan"):
        ent_reg.async_get_or_create(
            "switch", "test", object_id, suggested_object_id=object_id
        )
        hass.states.async_set(f"switch.{object_id}", "on")
    # A source without a unique ID cannot be hidden.
    hass.states.async_set("light.lamp", "off")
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


def hidden_by(hass, entity_id):
    """Return who hid an entity, or None."""
    return er.async_get(hass).async_get(entity_id).hidden_by


async def test_hide_on_create_and_show_on_delete(hass):
    """hide_source hides the source; deleting its last proxy shows it again."""
    store = await _setup(hass)
    p1 = await store.async_create_proxy("Plug", "switch.plug", None, hide_source=True)
    p2 = await store.async_create_proxy("Plug 2", "switch.plug", None)
    p3 = await store.async_create_proxy("Kettle", "switch.kettle", None)
    await hass.async_block_till_done()
    assert hidden_by(hass, "switch.plug") == HIDER.INTEGRATION
    assert hidden_by(hass, "switch.kettle") is None

    # Another proxy still mirrors it: stays hidden.
    await store.async_delete_proxy(p1["id"])
    assert hidden_by(hass, "switch.plug") == HIDER.INTEGRATION
    await store.async_delete_proxy(p2["id"])
    assert hidden_by(hass, "switch.plug") is None

    # A source the user hid is left alone.
    er.async_get(hass).async_update_entity("switch.kettle", hidden_by=HIDER.USER)
    await store.async_delete_proxy(p3["id"])
    assert hidden_by(hass, "switch.kettle") == HIDER.USER


async def test_hide_follows_takeover_rename(hass):
    """When the source is renamed first, the renamed source is hidden."""
    store = await _setup(hass)
    await store.async_create_proxy(
        "Plug",
        "switch.plug",
        None,
        entity_id="switch.new_plug",
        rename_source_to="switch.plug_source",
        hide_source=True,
    )
    await hass.async_block_till_done()
    assert hidden_by(hass, "switch.plug_source") == HIDER.INTEGRATION
    assert hidden_by(hass, "switch.new_plug") is None


async def test_source_change_shows_old_source(hass):
    """Changing a proxy's source shows the old one again."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Plug", "switch.plug", None, hide_source=True)
    await store.async_update_proxy(p["id"], source_entity="switch.fan")
    assert hidden_by(hass, "switch.plug") is None


async def test_hide_all_api(hass, hass_client):
    """POST /hide_sources hides every proxied source that can be hidden."""
    store = await _setup(hass)
    await store.async_create_proxy("Plug", "switch.plug", None)
    await store.async_create_proxy("Kettle", "switch.kettle", None)
    await store.async_create_proxy("Lamp", "light.lamp", None)
    await hass.async_block_till_done()
    client = await hass_client()

    resp = await client.get("/api/magnolia_proxy/state")
    srcs = {s["entity_id"]: s for s in (await resp.json())["source_entities"]}
    assert srcs["switch.plug"]["hidden"] is False

    resp = await client.post("/api/magnolia_proxy/hide_sources", json={})
    assert resp.status == 200
    assert (await resp.json())["hidden"] == ["switch.kettle", "switch.plug"]
    assert hidden_by(hass, "switch.plug") == HIDER.INTEGRATION
    assert hidden_by(hass, "switch.fan") is None  # not a source

    resp = await client.get("/api/magnolia_proxy/state")
    srcs = {s["entity_id"]: s for s in (await resp.json())["source_entities"]}
    assert srcs["switch.plug"]["hidden"] is True
    assert srcs["light.lamp"]["hidden"] is False

    resp = await client.post("/api/magnolia_proxy/hide_sources", json={})
    assert (await resp.json())["hidden"] == []


async def test_source_hidden_by_its_own_integration_stays_hidden(hass):
    """A source hidden "by integration" before Magnolia Proxy saw it stays so."""
    store = await _setup(hass)
    er.async_get(hass).async_update_entity(
        "switch.plug", hidden_by=HIDER.INTEGRATION
    )
    p = await store.async_create_proxy("Plug", "switch.plug", None, hide_source=True)
    await store.async_delete_proxy(p["id"])
    assert hidden_by(hass, "switch.plug") == HIDER.INTEGRATION

    # Same when the proxy is repointed elsewhere.
    p = await store.async_create_proxy("Plug", "switch.plug", None)
    await store.async_update_proxy(p["id"], source_entity="switch.fan")
    assert hidden_by(hass, "switch.plug") == HIDER.INTEGRATION


async def test_hidden_source_followed_across_rename(hass):
    """A source renamed in HA is still shown again when its proxy goes."""
    store = await _setup(hass)
    p = await store.async_create_proxy("Plug", "switch.plug", None, hide_source=True)
    er.async_get(hass).async_update_entity(
        "switch.plug", new_entity_id="switch.renamed_plug"
    )
    await hass.async_block_till_done()
    await store.async_delete_proxy(p["id"])
    assert hidden_by(hass, "switch.renamed_plug") is None


async def test_hidden_sources_persisted(hass, hass_storage):
    """The IDs hidden are saved with the store."""
    store = await _setup(hass)
    await store.async_create_proxy("Plug", "switch.plug", None, hide_source=True)
    await store.async_save()
    assert hass_storage[STORAGE_KEY]["data"]["hidden_sources"] == ["switch.plug"]


async def test_old_store_seeds_hidden_sources(hass, hass_storage):
    """A store saved before tracking treats integration-hidden sources as its own."""
    ent_reg = er.async_get(hass)
    for object_id in ("plug", "kettle"):
        ent_reg.async_get_or_create(
            "switch", "test", object_id, suggested_object_id=object_id
        )
    ent_reg.async_update_entity("switch.plug", hidden_by=HIDER.INTEGRATION)
    ent_reg.async_update_entity("switch.kettle", hidden_by=HIDER.USER)
    hass_storage[STORAGE_KEY] = {
        "version": STORAGE_VERSION,
        "key": STORAGE_KEY,
        "data": {
            "devices": {},
            "proxies": {
                "a": {"id": "a", "source_entity": "switch.plug"},
                "b": {"id": "b", "source_entity": "switch.kettle"},
            },
        },
    }
    store = MagnoliaProxyStore(hass)
    await store.async_load()
    assert store._hidden_sources == {"switch.plug"}
