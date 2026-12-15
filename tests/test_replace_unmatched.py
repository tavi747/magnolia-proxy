"""Replace device: a proxy with no match is disabled, hidden or deleted."""

from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)


async def _setup(hass):
    """Set up the hub with three sources, each with a proxy; return them."""
    ent_reg = er.async_get(hass)
    for object_id in ("temp", "uptime", "rssi"):
        ent_reg.async_get_or_create(
            "sensor", "test", object_id, suggested_object_id=object_id
        )
        hass.states.async_set(f"sensor.{object_id}", "1")
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=2,
        data={CONF_ENTRY_TYPE: ENTRY_TYPE_HUB},
        unique_id=f"{DOMAIN}_hub",
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    store = hass.data[DOMAIN]["store"]
    proxies = [
        await store.async_create_proxy(name, f"sensor.{name}", None)
        for name in ("temp", "uptime", "rssi")
    ]
    await hass.async_block_till_done()
    return store, proxies


async def test_unmatched_actions(hass, hass_client):
    """Disable, hide and delete act on the proxy; the sources keep their IDs."""
    store, (temp, uptime, rssi) = await _setup(hass)
    ids = [store.proxy_entity_id(p) for p in (temp, uptime, rssi)]
    client = await hass_client()
    resp = await client.post(
        "/api/magnolia_proxy/replace_apply",
        json={
            "mappings": {},
            "unmatched": {
                temp["id"]: "disable",
                uptime["id"]: "hide",
                rssi["id"]: "delete",
            },
        },
    )
    assert resp.status == 200
    body = await resp.json()
    assert body["rejected"] == []
    assert {r["action"] for r in body["report"]["set_aside"]} == {
        "disable",
        "hide",
        "delete",
    }

    ent_reg = er.async_get(hass)
    assert ent_reg.async_get(ids[0]).disabled_by == er.RegistryEntryDisabler.USER
    assert ent_reg.async_get(ids[1]).hidden_by == er.RegistryEntryHider.USER
    assert store.get_proxy(temp["id"]) is not None
    assert store.get_proxy(uptime["id"]) is not None
    assert store.get_proxy(rssi["id"]) is None
    for object_id in ("temp", "uptime", "rssi"):
        assert ent_reg.async_get(f"sensor.{object_id}") is not None


async def test_unmatched_rejects_rename(hass, hass_client):
    """Renaming the old source is no longer an option."""
    store, (temp, _, _) = await _setup(hass)
    client = await hass_client()
    resp = await client.post(
        "/api/magnolia_proxy/replace_apply",
        json={"mappings": {}, "unmatched": {temp["id"]: "sensor.temp_old"}},
    )
    assert resp.status == 400
    assert er.async_get(hass).async_get("sensor.temp") is not None
