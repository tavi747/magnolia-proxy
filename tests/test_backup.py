"""Tests for backup export and import (backup.py and its API views)."""

import json

from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.magnolia_proxy.backup import (
    async_export_backup,
    async_import_backup,
)
from custom_components.magnolia_proxy.const import (
    CONF_ENTRY_TYPE,
    DOMAIN,
    ENTRY_TYPE_HUB,
)
from custom_components.magnolia_proxy.device_copy import async_add_device_now
from custom_components.magnolia_proxy.registry_devices import device_by_identifier


async def _setup(hass):
    """Create some source entities and set up the hub; return the store."""
    hass.states.async_set("switch.plug", "on")
    hass.states.async_set(
        "sensor.meter",
        "100.0",
        {"unit_of_measurement": "kWh", "device_class": "energy"},
    )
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


def eid(hass, p):
    """Return a proxy's entity ID."""
    return er.async_get(hass).async_get_entity_id(
        p["domain"], DOMAIN, f"{p['id']}_{p['domain']}"
    )


async def test_roundtrip(hass, hass_client):
    """Export, delete everything, restore (merge), then replace."""
    store = await _setup(hass)
    area = ar.async_get(hass).async_create("Garage")
    dev = await store.async_create_device(
        "Garage Plug", area_id=area.id, trigger_discovery=False
    )
    assert await async_add_device_now(store, dev)
    await hass.async_block_till_done()
    p1 = await store.async_create_proxy(
        "Plug", "switch.plug", dev["id"], entity_id="switch.garage_plug"
    )
    p2 = await store.async_create_proxy(
        "Meter", "sensor.meter", dev["id"], energy_start={"mode": "source"}
    )
    p3 = await store.async_create_proxy("Lamp", "light.lamp", None)
    await hass.async_block_till_done()
    er.async_get(hass).async_update_entity(eid(hass, p3), icon="mdi:lamp")
    hass.states.async_set(
        "sensor.meter",
        "105.0",
        {"unit_of_measurement": "kWh", "device_class": "energy"},
    )
    await hass.async_block_till_done()
    m_eid = eid(hass, p2)
    assert float(hass.states.get(m_eid).state) == 105.0
    await store.async_set_proxy_order(dev["id"], [p2["id"], p1["id"]])

    # Export through the API.
    client = await hass_client()
    resp = await client.get("/api/magnolia_proxy/export")
    assert resp.status == 200
    backup = await resp.json()
    json.dumps(backup)
    assert backup["format"] == "magnolia_proxy.backup"
    assert {p["entity_id"] for p in backup["proxies"]} == {
        "switch.garage_plug",
        m_eid,
        eid(hass, p3),
    }
    assert backup["devices"][0]["area"] == "Garage"
    assert backup["devices"][0]["proxy_order"] == [p2["id"], p1["id"]]
    assert backup["energy"][p2["id"]]["accumulated"] == 105.0
    lamp_eid = eid(hass, p3)

    # Wipe everything.
    await store.async_delete_device(dev["id"])
    await store.async_delete_proxy(p3["id"])
    await hass.async_block_till_done()
    assert store.list_proxies() == [] and store.list_devices() == []
    assert (
        hass.states.get("switch.garage_plug") is None
        or hass.states.get("switch.garage_plug").state == "unavailable"
    )

    # Dry run changes nothing.
    resp = await client.post(
        "/api/magnolia_proxy/import", json={"backup": backup, "dry_run": True}
    )
    assert resp.status == 200, await resp.text()
    prev = await resp.json()
    assert len(prev["devices"]["add"]) == 1 and len(prev["proxies"]["add"]) == 3
    assert store.list_proxies() == []

    # Meter source moved on while there was no proxy.
    hass.states.async_set(
        "sensor.meter",
        "200.0",
        {"unit_of_measurement": "kWh", "device_class": "energy"},
    )
    resp = await client.post(
        "/api/magnolia_proxy/import", json={"backup": backup, "mode": "merge"}
    )
    assert resp.status == 200, await resp.text()
    res = await resp.json()
    await hass.async_block_till_done()
    assert res["not_added_to_ha"] == []
    assert hass.states.get("switch.garage_plug").state == "on"
    assert float(hass.states.get(m_eid).state) == 105.0  # baseline is the first reading
    hass.states.async_set(
        "sensor.meter",
        "201.5",
        {"unit_of_measurement": "kWh", "device_class": "energy"},
    )
    await hass.async_block_till_done()
    assert float(hass.states.get(m_eid).state) == 106.5
    assert hass.states.get(lamp_eid) is not None
    assert er.async_get(hass).async_get(lamp_eid).icon == "mdi:lamp"
    listed = store.list_devices()
    assert listed[0]["area_id"] == area.id and listed[0]["added_to_ha"]
    assert [p["id"] for p in listed[0]["proxies"]] == [p2["id"], p1["id"]]
    ha_dev = device_by_identifier(dr.async_get(hass), (DOMAIN, dev["id"]))
    assert er.async_get(hass).async_get("switch.garage_plug").device_id == ha_dev.id

    # Merge again: nothing to do.
    res = await async_import_backup(store, backup, "merge")
    assert res["proxies"]["add"] == [] and len(res["proxies"]["keep"]) == 3

    # Replace: changes reverted, extras deleted.
    await store.async_update_proxy(p1["id"], name="Renamed")
    await store.async_move_proxy(p3["id"], dev["id"])
    extra = await store.async_create_proxy("Extra", "light.lamp", None)
    dev2 = await store.async_create_device("Other", trigger_discovery=False)
    await hass.async_block_till_done()
    res = await async_import_backup(store, backup, "replace")
    await hass.async_block_till_done()
    assert [x["id"] for x in res["proxies"]["remove"]] == [extra["id"]]
    assert [x["id"] for x in res["devices"]["remove"]] == [dev2["id"]]
    assert store.get_proxy(p1["id"])["name"] == "Plug"
    assert store.get_proxy(p3["id"])["virtual_device_id"] is None
    assert store.get_proxy(extra["id"]) is None and store.get_device(dev2["id"]) is None
    assert (
        hass.states.get(lamp_eid) is not None
        and hass.states.get(lamp_eid).state == "off"
    )
    assert float(hass.states.get(m_eid).state) == 106.5  # existing total kept


async def test_validation(hass, hass_client):
    """Bad backups are refused; a missing source or taken ID only warns."""
    store = await _setup(hass)
    client = await hass_client()
    for bad in [
        {},
        {"format": "x"},
        {"format": "magnolia_proxy.backup", "version": 99},
        {
            "format": "magnolia_proxy.backup",
            "version": 1,
            "proxies": [
                {"id": "a", "name": "A", "domain": "switch", "source_entity": "light.x"}
            ],
        },
        {
            "format": "magnolia_proxy.backup",
            "version": 1,
            "proxies": [
                {
                    "id": "a",
                    "name": "A",
                    "domain": "switch",
                    "source_entity": "switch.x",
                    "virtual_device_id": "nope",
                }
            ],
        },
    ]:
        resp = await client.post("/api/magnolia_proxy/import", json={"backup": bad})
        assert resp.status == 400, bad
    resp = await client.post(
        "/api/magnolia_proxy/import",
        json={
            "backup": {"format": "magnolia_proxy.backup", "version": 1},
            "mode": "wipe",
        },
    )
    assert resp.status == 400
    # Missing source is a warning, not an error.
    b = {
        "format": "magnolia_proxy.backup",
        "version": 1,
        "devices": [],
        "proxies": [
            {
                "id": "prx_x",
                "name": "Ghost",
                "domain": "switch",
                "source_entity": "switch.ghost",
                "entity_id": "switch.plug",
            }
        ],
    }
    res = await async_import_backup(store, b, dry_run=True)
    assert res["missing_sources"][0]["source_entity"] == "switch.ghost"
    assert res["id_conflicts"][0]["entity_id"] == "switch.plug"
    res = await async_import_backup(store, b)
    await hass.async_block_till_done()
    assert store.get_proxy("prx_x") is not None


async def test_replace_moves_off_removed_device(
    hass, hass_client, hass_read_only_access_token
):
    """A proxy moves off a deleted device onto a restored one, keeping its ID."""
    store = await _setup(hass)
    dev = await store.async_create_device("A", trigger_discovery=False)
    assert await async_add_device_now(store, dev)
    p1 = await store.async_create_proxy(
        "Plug", "switch.plug", dev["id"], entity_id="switch.my_plug"
    )
    await hass.async_block_till_done()
    backup = await async_export_backup(store)
    # Now: delete A but keep the proxy, then put it on a new device B (not in backup).
    await store.async_delete_device(dev["id"], keep_proxies=True)
    devb = await store.async_create_device("B", trigger_discovery=False)
    assert await async_add_device_now(store, devb)
    await store.async_move_proxy(p1["id"], devb["id"])
    await hass.async_block_till_done()
    assert hass.states.get("switch.my_plug").state == "on"
    res = await async_import_backup(store, backup, "replace")
    await hass.async_block_till_done()
    assert [d["id"] for d in res["devices"]["add"]] == [dev["id"]]
    assert [d["id"] for d in res["devices"]["remove"]] == [devb["id"]]
    assert store.get_proxy(p1["id"])["virtual_device_id"] == dev["id"]
    reg = er.async_get(hass).async_get("switch.my_plug")
    assert reg is not None and reg.unique_id == f"{p1['id']}_switch"
    assert hass.states.get("switch.my_plug").state == "on"
    ha_dev = device_by_identifier(dr.async_get(hass), (DOMAIN, dev["id"]))
    assert reg.device_id == ha_dev.id

    # Non-admins are refused.
    client = await hass_client(hass_read_only_access_token)
    assert (await client.get("/api/magnolia_proxy/export")).status == 403
    assert (await client.post("/api/magnolia_proxy/import", json={})).status == 403
