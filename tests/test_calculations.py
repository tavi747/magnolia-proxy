"""Tests for calculated entities (calculations.py, calculated_sensor.py)."""

from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.helpers import entity_registry as er
import pytest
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

KINDS = {
    "temperature": ("°C", "measurement"),
    "humidity": ("%", "measurement"),
    "battery": ("%", "measurement"),
    "power": ("W", "measurement"),
    "energy": ("kWh", "total_increasing"),
    "water": ("L", "total_increasing"),
}


def put(hass, entity_id, value, kind, unit=None):
    """Set a source sensor's reading."""
    default_unit, state_class = KINDS[kind]
    hass.states.async_set(
        entity_id,
        value,
        {
            "device_class": kind,
            "unit_of_measurement": unit or default_unit,
            "state_class": state_class,
        },
    )


@pytest.fixture
async def store(hass):
    """Set up the hub with a virtual device added to Home Assistant."""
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


async def device(hass, store, name="Room"):
    """Create a virtual device; return its ID."""
    dev = await store.async_create_device(name, trigger_discovery=False)
    assert await async_add_device_now(store, dev)
    await hass.async_block_till_done()
    return dev["id"]


async def pair(hass, store, dev_id, kind, first, second, units=(None, None)):
    """Create two sources of a kind with their proxies; return the proxy IDs."""
    ids = []
    for i, value in enumerate((first, second)):
        put(hass, f"sensor.{kind}_{i}", value, kind, units[i])
        proxy = await store.async_create_proxy(
            f"{kind} {i}",
            f"sensor.{kind}_{i}",
            dev_id,
            energy_start={"mode": "source"} if kind == "energy" else None,
        )
        ids.append(proxy["id"])
    await hass.async_block_till_done()
    return ids


def state(hass, store, record):
    """Return a calculation's (or proxy's) state."""
    return hass.states.get(store.proxy_entity_id(record))


async def test_average_leaves_out_missing_inputs(hass, store):
    """An average divides by the inputs that remain."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "humidity", "57.2", "53.0")
    calc = await store.async_create_calculation("Average", "mean", ids, dev)
    await hass.async_block_till_done()
    result = state(hass, store, calc)
    assert float(result.state) == 55.1
    assert result.attributes["unit_of_measurement"] == "%"
    assert result.attributes["device_class"] == "humidity"
    assert result.attributes["state_class"] == "measurement"

    put(hass, "sensor.humidity_0", "60", "humidity")
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 56.5

    hass.states.async_set("sensor.humidity_1", STATE_UNAVAILABLE)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 60

    hass.states.async_set("sensor.humidity_0", STATE_UNAVAILABLE)
    await hass.async_block_till_done()
    assert state(hass, store, calc).state == STATE_UNAVAILABLE


async def test_sum_counts_missing_inputs_as_zero(hass, store):
    """A sum adds what is available, converting units."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "power", "100", "1.5", (None, "kW"))
    calc = await store.async_create_calculation("Total", "sum", ids, dev)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 1600
    hass.states.async_set("sensor.power_1", STATE_UNAVAILABLE)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 100


@pytest.mark.parametrize(("operation", "before", "after"), [("sum", 300, 310), ("mean", 150, 155)])
async def test_energy_keeps_last_total(hass, store, operation, before, after):
    """A missing or deleted energy counter keeps counting with its last total."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "energy", "200", "100")
    calc = await store.async_create_calculation("Total", operation, ids, dev)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == before
    assert state(hass, store, calc).attributes["state_class"] == "total"

    hass.states.async_set("sensor.energy_0", STATE_UNAVAILABLE)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == before
    # Still known after a reload, which is what a restart does.
    entry = store.find_host_entry(dev)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == before

    put(hass, "sensor.energy_0", "210", "energy")
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == after

    await store.async_delete_proxy(ids[0])
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == after
    hass.states.async_set("sensor.energy_1", STATE_UNAVAILABLE)
    await hass.async_block_till_done()
    assert state(hass, store, calc).state == STATE_UNAVAILABLE

    # Its inputs can't change, but its name can.
    with pytest.raises(ValueError, match="energy calculation"):
        await store.async_update_calculation(
            calc["id"], operation="mean" if operation == "sum" else "sum"
        )
    await store.async_update_calculation(calc["id"], name="House")


async def test_only_the_same_kind(hass, store):
    """Different kinds, other devices, water counters and one input are refused."""
    dev = await device(hass, store)
    other = await device(hass, store, "Other")
    humidity = await pair(hass, store, dev, "humidity", "50", "60")
    battery = await pair(hass, store, dev, "battery", "50", "60")
    water = await pair(hass, store, dev, "water", "50", "60")
    elsewhere = await pair(hass, store, other, "humidity", "50", "60")
    for inputs in (
        [humidity[0], battery[0]],
        water,
        [humidity[0], elsewhere[0]],
        [humidity[0]],
        [humidity[0], humidity[0]],
        [humidity[0], "prx_nope"],
    ):
        with pytest.raises(ValueError):
            await store.async_create_calculation("X", "mean", inputs, dev)
    with pytest.raises(ValueError):
        await store.async_create_calculation("X", "difference", humidity, dev)
    assert not store.list_calculations(dev)


async def test_follows_replaced_renamed_moved_and_deleted_inputs(hass, store):
    """A calculation follows its proxies, whatever happens to them."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "temperature", "20", "22")
    calc = await store.async_create_calculation("Average", "mean", ids, dev)
    await hass.async_block_till_done()

    # The proxy gets another source.
    put(hass, "sensor.new", "30", "temperature")
    await store.async_update_proxy(ids[0], source_entity="sensor.new")
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 26

    # The proxy's entity ID changes.
    er.async_get(hass).async_update_entity(
        store.proxy_entity_id(store.get_proxy(ids[0])), new_entity_id="sensor.moved"
    )
    await hass.async_block_till_done()
    put(hass, "sensor.new", "24", "temperature")
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 23
    assert "sensor.moved" in state(hass, store, calc).attributes["input_entities"]

    # The proxy moves to another device.
    await store.async_move_proxy(ids[0], None)
    await hass.async_block_till_done()
    put(hass, "sensor.new", "26", "temperature")
    await hass.async_block_till_done()
    assert float(state(hass, store, calc).state) == 24

    # The proxy is deleted.
    await store.async_delete_proxy(ids[0])
    await hass.async_block_till_done()
    assert calc["inputs"] == [ids[1]]
    assert float(state(hass, store, calc).state) == 22


async def test_api(hass, store, hass_client):
    """Create, list, change and delete through the REST API."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "humidity", "50", "60")
    client = await hass_client()
    base = "/api/magnolia_proxy/calculations"
    body = {"name": "Average", "operation": "mean", "inputs": ids, "virtual_device_id": dev}
    assert (await client.post(base, json={**body, "inputs": "x"})).status == 400
    resp = await client.post(base, json={**body, "entity_id": "sensor.room_humidity"})
    assert resp.status == 200
    calc = (await resp.json())["calculation"]
    await hass.async_block_till_done()

    data = await (await client.get("/api/magnolia_proxy/state")).json()
    listed = data["devices"][0]["calculations"][0]
    assert listed["entity_id"] == "sensor.room_humidity"
    assert float(listed["live_state"]) == 55
    kinds = {p["calc_kind"] for p in data["devices"][0]["proxies"]}
    assert kinds == {listed["calc_kind"]}
    # It can't be mirrored by a proxy.
    assert "sensor.room_humidity" not in {s["entity_id"] for s in data["source_entities"]}

    url = f"{base}/{calc['id']}"
    resp = await client.patch(
        url, json={"name": "Total", "operation": "sum", "entity_id": "sensor.total"}
    )
    assert resp.status == 200
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.total").state) == 110
    assert hass.states.get("sensor.room_humidity") is None
    # It still follows its inputs under its new ID.
    put(hass, "sensor.humidity_0", "70", "humidity")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.total").state) == 130
    assert (await client.patch(url, json={})).status == 400

    assert (await client.delete(url)).status == 200
    await hass.async_block_till_done()
    assert hass.states.get("sensor.total") is None
    assert (await client.delete(url)).status == 404


@pytest.mark.parametrize("keep", [True, False])
async def test_delete_device(hass, store, keep):
    """Keep entities keeps the calculations too."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "humidity", "50", "60")
    calc = await store.async_create_calculation("Average", "mean", ids, dev)
    await hass.async_block_till_done()
    entity_id = store.proxy_entity_id(calc)
    await store.async_delete_device(dev, keep_proxies=keep)
    await hass.async_block_till_done()
    if keep:
        assert store.list_calculations(None) == [calc]
        assert float(hass.states.get(entity_id).state) == 55
    else:
        assert store.raw_calculations() == {}
        assert er.async_get(hass).async_get(entity_id) is None


async def test_backup(hass, store):
    """Calculations are restored with their entity ID, inputs and frozen totals."""
    dev = await device(hass, store)
    humidity = await pair(hass, store, dev, "humidity", "50", "60")
    energy = await pair(hass, store, dev, "energy", "200", "100")
    average = await store.async_create_calculation("Average", "mean", humidity, dev)
    total = await store.async_create_calculation("Total", "sum", energy, dev)
    await hass.async_block_till_done()
    await store.async_delete_proxy(energy[0])
    await hass.async_block_till_done()
    ids = [store.proxy_entity_id(average), store.proxy_entity_id(total)]
    backup = await async_export_backup(store)

    # Everything gone, then merged back.
    await store.async_delete_device(dev)
    await hass.async_block_till_done()
    assert (await async_import_backup(store, backup, "merge", dry_run=True))[
        "calculations"
    ]["add"]
    await async_import_backup(store, backup, "merge")
    await hass.async_block_till_done()
    assert [float(hass.states.get(e).state) for e in ids] == [55, 300]

    # Changed since, then replaced by the backup.
    await store.async_update_calculation(average["id"], name="Sum", operation="sum")
    extra = await store.async_create_calculation("Extra", "sum", humidity, dev)
    await async_import_backup(store, backup, "replace")
    await hass.async_block_till_done()
    assert store.get_calculation(extra["id"]) is None
    assert store.get_calculation(average["id"])["name"] == "Average"
    assert [float(hass.states.get(e).state) for e in ids] == [55, 300]

    # Backups from before calculations existed still import.
    del backup["calculations"]
    await async_import_backup(store, backup, "merge", dry_run=True)


async def test_rename_all_includes_calculations(hass, store):
    """Rename all proxies gives calculations their format ID too."""
    dev = await device(hass, store)
    ids = await pair(hass, store, dev, "humidity", "50", "60")
    calc = await store.async_create_calculation(
        "Average", "mean", ids, dev, entity_id="sensor.odd"
    )
    await hass.async_block_till_done()
    changes = await store.async_reset_entity_ids()
    assert [c["new"] for c in changes if c["old"] == "sensor.odd"] == [
        "sensor.average_room"
    ]
    assert store.proxy_entity_id(calc) == "sensor.average_room"
