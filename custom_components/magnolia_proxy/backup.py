"""Export Magnolia Proxy's configuration to a JSON backup and import it again.

A backup holds the virtual devices, the proxies (with the entity ID and icon
each has in Home Assistant) and the energy proxies' totals. Importing it:

- "merge" adds the devices and proxies the backup has and this install does
  not (matched by their IDs); everything that already exists is left alone.
- "replace" makes this install match the backup: devices and proxies in both
  are updated to the backup's settings, those only in the backup are added,
  and those not in the backup are deleted.

Added proxies take back their entity IDs (when free) and continue their energy
totals from the backup; only increases after the import are added on top.
Existing energy proxies keep their current totals, which are newer than the
backup's. A dry run returns the same summary without changing anything.
"""
from __future__ import annotations

from datetime import UTC, datetime
import logging
import math
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, valid_entity_id
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_integration

from .calculations import OPERATIONS, parse_number
from .const import DOMAIN, SUPPORTED_DOMAINS
from .device_copy import async_add_device_now
from .registry_devices import device_by_identifier
from .storage import MagnoliaProxyStore, is_proxy_entity, legacy_notify_action

_LOGGER = logging.getLogger(__name__)

BACKUP_FORMAT = "magnolia_proxy.backup"
BACKUP_VERSION = 1
IMPORT_MODES = ("merge", "replace")


def _unique_id(proxy: dict[str, Any]) -> str:
    return f"{proxy['id']}_{proxy['domain']}"


def _proxy_entity_id(ent_reg: er.EntityRegistry, proxy: dict[str, Any]) -> str | None:
    return ent_reg.async_get_entity_id(proxy["domain"], DOMAIN, _unique_id(proxy))


async def async_export_backup(store: MagnoliaProxyStore) -> dict[str, Any]:
    """Return the current configuration as a backup document."""
    hass = store.hass
    ent_reg = er.async_get(hass)
    area_reg = ar.async_get(hass)
    _, proxies = store.raw_records()
    integration = await async_get_integration(hass, DOMAIN)

    device_items: list[dict[str, Any]] = []
    for listed in store.list_devices():
        area = area_reg.async_get_area(listed["area_id"]) if listed["area_id"] else None
        device_items.append(
            {
                "id": listed["id"],
                "name": listed["name"],
                "model": listed.get("model", "Virtual Device"),
                # The area's name lets a restore on another install match it.
                "area_id": area.id if area else None,
                "area": area.name if area else None,
                "proxy_order": [p["id"] for p in listed["proxies"]],
            }
        )

    proxy_items: list[dict[str, Any]] = []
    for proxy in proxies.values():
        entity_id = _proxy_entity_id(ent_reg, proxy)
        reg_entry = ent_reg.async_get(entity_id) if entity_id else None
        proxy_items.append(
            {
                "id": proxy["id"],
                "name": proxy["name"],
                "domain": proxy["domain"],
                "source_entity": proxy["source_entity"],
                "virtual_device_id": proxy.get("virtual_device_id") or None,
                "entity_id": entity_id,
                "icon": reg_entry.icon if reg_entry else None,
                # Set when the source's readings are converted into this unit.
                "unit": proxy.get("unit") or None,
            }
        )

    calculation_items: list[dict[str, Any]] = []
    for calculation in store.raw_calculations().values():
        entity_id = _proxy_entity_id(ent_reg, calculation)
        reg_entry = ent_reg.async_get(entity_id) if entity_id else None
        calculation_items.append(
            {
                **calculation,
                "entity_id": entity_id,
                "icon": reg_entry.icon if reg_entry else None,
            }
        )

    energy = {
        pid: dict(state)
        for pid in proxies
        if (state := store.energy.get(pid)) is not None
    }
    return {
        "format": BACKUP_FORMAT,
        "version": BACKUP_VERSION,
        "integration_version": str(integration.version or ""),
        "created": datetime.now(UTC).isoformat(timespec="seconds"),
        "devices": device_items,
        "proxies": proxy_items,
        "calculations": calculation_items,
        "energy": energy,
    }


# ---------------------------------------------------------------- validation


def _opt_str(item: dict[str, Any], key: str, where: str) -> str | None:
    value = item.get(key)
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValueError(f"{where}: '{key}' must be a string")
    return value


def _req_str(item: dict[str, Any], key: str, where: str) -> str:
    value = _opt_str(item, key, where)
    if value is None or not value.strip():
        raise ValueError(f"{where}: '{key}' is required")
    return value.strip()


def _validate_calculation(
    item: Any,
    where: str,
    devices: dict[str, dict[str, Any]],
    proxies: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Check one backed-up calculation and return it normalized."""
    if not isinstance(item, dict):
        raise ValueError(f"{where} must be an object")
    operation = _req_str(item, "operation", where)
    if operation not in OPERATIONS:
        raise ValueError(f"{where}: unknown operation '{operation}'")
    device_class = _req_str(item, "device_class", where)
    if device_class not in {dc.value for dc in SensorDeviceClass}:
        raise ValueError(f"{where}: unknown device class '{device_class}'")
    frozen: dict[str, dict[str, Any]] = {}
    raw_frozen = item.get("frozen") or {}
    if not isinstance(raw_frozen, dict):
        raise ValueError(f"{where}: 'frozen' must be an object")
    for pid, total in raw_frozen.items():
        value = parse_number(total.get("accumulated")) if isinstance(total, dict) else None
        if value is None:
            raise ValueError(f"{where}: 'frozen' has no valid total for {pid}")
        frozen[pid] = {"accumulated": value, "unit": _opt_str(total, "unit", where)}
    inputs = item.get("inputs")
    if not isinstance(inputs, list) or not all(isinstance(i, str) for i in inputs):
        raise ValueError(f"{where}: 'inputs' must be a list of proxy IDs")
    for pid in inputs:
        if pid not in frozen and (pid not in proxies or proxies[pid]["domain"] != "sensor"):
            raise ValueError(f"{where}: input {pid} is not a sensor proxy in the backup")
    dev_id = _opt_str(item, "virtual_device_id", where)
    if dev_id is not None and dev_id not in devices:
        raise ValueError(f"{where}: unknown virtual device {dev_id}")
    entity_id = (_opt_str(item, "entity_id", where) or "").lower() or None
    if entity_id is not None and (
        not valid_entity_id(entity_id) or not entity_id.startswith("sensor.")
    ):
        raise ValueError(f"{where}: entity ID '{entity_id}' is not a sensor entity ID")
    precision = item.get("precision")
    record: dict[str, Any] = {
        "id": _req_str(item, "id", where),
        "name": _req_str(item, "name", where),
        "domain": "sensor",
        "operation": operation,
        "inputs": list(dict.fromkeys(inputs)),
        "virtual_device_id": dev_id,
        "device_class": device_class,
        "unit": _opt_str(item, "unit", where),
        "precision": precision if type(precision) is int and 0 <= precision <= 6 else None,
        "entity_id": entity_id,
        "icon": _opt_str(item, "icon", where),
    }
    if frozen:
        record["frozen"] = frozen
    return record


def _calculation_record(item: dict[str, Any]) -> dict[str, Any]:
    """Return what the store keeps of a backed-up calculation."""
    return {k: v for k, v in item.items() if k not in ("entity_id", "icon")}


def validate_backup(data: Any) -> dict[str, Any]:
    """Check a backup document and return it normalized, raising ValueError."""
    if not isinstance(data, dict) or data.get("format") != BACKUP_FORMAT:
        raise ValueError("This is not a Magnolia Proxy backup file")
    version = data.get("version")
    if not isinstance(version, int) or isinstance(version, bool) or version < 1:
        raise ValueError("The backup has no valid version")
    if version > BACKUP_VERSION:
        raise ValueError(
            "The backup was made by a newer Magnolia Proxy; update it first"
        )
    raw_devices = data.get("devices", [])
    raw_proxies = data.get("proxies", [])
    raw_energy = data.get("energy", {})
    if not isinstance(raw_devices, list) or not isinstance(raw_proxies, list):
        raise ValueError("'devices' and 'proxies' must be lists")
    if not isinstance(raw_energy, dict):
        raise ValueError("'energy' must be an object")

    devices: dict[str, dict[str, Any]] = {}
    for i, item in enumerate(raw_devices):
        where = f"Device {i + 1}"
        if not isinstance(item, dict):
            raise ValueError(f"{where} must be an object")
        dev_id = _req_str(item, "id", where)
        if dev_id in devices:
            raise ValueError(f"Device ID {dev_id} appears twice")
        order = item.get("proxy_order") or []
        if not isinstance(order, list) or not all(isinstance(p, str) for p in order):
            raise ValueError(f"{where}: 'proxy_order' must be a list of proxy IDs")
        devices[dev_id] = {
            "id": dev_id,
            "name": _req_str(item, "name", where),
            "model": _opt_str(item, "model", where) or "Virtual Device",
            "area_id": _opt_str(item, "area_id", where),
            "area": _opt_str(item, "area", where),
            "proxy_order": list(dict.fromkeys(order)),
        }

    proxies: dict[str, dict[str, Any]] = {}
    for i, item in enumerate(raw_proxies):
        where = f"Proxy {i + 1}"
        if not isinstance(item, dict):
            raise ValueError(f"{where} must be an object")
        pid = _req_str(item, "id", where)
        if pid in proxies:
            raise ValueError(f"Proxy ID {pid} appears twice")
        domain = _req_str(item, "domain", where)
        if domain not in SUPPORTED_DOMAINS:
            raise ValueError(f"{where}: unsupported domain '{domain}'")
        source = _req_str(item, "source_entity", where).lower()
        if not valid_entity_id(source) or source.split(".", 1)[0] != domain:
            raise ValueError(f"{where}: source '{source}' is not a {domain} entity ID")
        entity_id = _opt_str(item, "entity_id", where)
        if entity_id is not None:
            entity_id = entity_id.lower()
            if not valid_entity_id(entity_id) or entity_id.split(".", 1)[0] != domain:
                raise ValueError(
                    f"{where}: entity ID '{entity_id}' is not a {domain} entity ID"
                )
        dev_id = _opt_str(item, "virtual_device_id", where)
        if dev_id is not None and dev_id not in devices:
            raise ValueError(f"{where}: unknown virtual device {dev_id}")
        proxies[pid] = {
            "id": pid,
            "name": _req_str(item, "name", where),
            "domain": domain,
            "source_entity": source,
            "virtual_device_id": dev_id,
            "entity_id": entity_id,
            "icon": _opt_str(item, "icon", where),
            "unit": _opt_str(item, "unit", where),
        }

    # Backups made before calculations existed have none.
    raw_calculations = data.get("calculations", [])
    if not isinstance(raw_calculations, list):
        raise ValueError("'calculations' must be a list")
    calculations: dict[str, dict[str, Any]] = {}
    for i, item in enumerate(raw_calculations):
        calculation = _validate_calculation(
            item, f"Calculation {i + 1}", devices, proxies
        )
        cid = calculation["id"]
        if cid in calculations or cid in proxies:
            raise ValueError(f"Calculation ID {cid} appears twice")
        calculations[cid] = calculation

    entity_ids = [
        p["entity_id"]
        for p in (*proxies.values(), *calculations.values())
        if p["entity_id"]
    ]
    if len(entity_ids) != len(set(entity_ids)):
        raise ValueError("Two proxies in the backup have the same entity ID")
    taken = set(entity_ids)
    for proxy in proxies.values():
        if proxy["source_entity"] in taken:
            raise ValueError(
                f"Proxy {proxy['name']} uses another proxy "
                f"({proxy['source_entity']}) as its source"
            )

    energy: dict[str, dict[str, Any]] = {}
    for pid, state in raw_energy.items():
        if pid not in proxies or proxies[pid]["domain"] != "sensor":
            continue
        if not isinstance(state, dict):
            raise ValueError(f"Energy state of {pid} must be an object")
        total = state.get("accumulated")
        if (
            not isinstance(total, (int, float))
            or isinstance(total, bool)
            or not math.isfinite(total)
        ):
            raise ValueError(f"Energy state of {pid} has no valid total")
        unit = state.get("unit")
        energy[pid] = {
            "accumulated": float(total),
            "unit": unit if isinstance(unit, str) else None,
        }

    return {
        "devices": devices,
        "proxies": proxies,
        "calculations": calculations,
        "energy": energy,
    }


# ---------------------------------------------------------------- planning


def _source_known(hass: HomeAssistant, entity_id: str) -> bool:
    return (
        hass.states.get(entity_id) is not None
        or er.async_get(hass).async_get(entity_id) is not None
        or legacy_notify_action(hass, entity_id) is not None
    )


def _entity_id_free_for(
    hass: HomeAssistant, entity_id: str, proxy: dict[str, Any]
) -> bool:
    """Return True if entity_id is unused, or already this proxy's own ID."""
    ent_reg = er.async_get(hass)
    reg_entry = ent_reg.async_get(entity_id)
    if reg_entry is not None:
        return reg_entry.platform == DOMAIN and reg_entry.unique_id == _unique_id(proxy)
    if hass.states.get(entity_id) is not None:
        return False
    # A notify proxy also registers an action named after its entity ID.
    domain, _, name = entity_id.partition(".")
    return not (domain == "notify" and hass.services.has_service(domain, name))


def plan_import(
    store: MagnoliaProxyStore, backup: dict[str, Any], mode: str
) -> dict[str, Any]:
    """Work out what an import would do (the backup is already validated)."""
    if mode not in IMPORT_MODES:
        raise ValueError(f"mode must be one of: {', '.join(IMPORT_MODES)}")
    hass = store.hass
    devices, proxies = store.raw_records()
    b_devices: dict[str, dict[str, Any]] = backup["devices"]
    b_proxies: dict[str, dict[str, Any]] = backup["proxies"]
    replace = mode == "replace"

    plan: dict[str, Any] = {
        "mode": mode,
        "devices": {"add": [], "update": [], "remove": [], "keep": []},
        "proxies": {"add": [], "update": [], "remove": [], "keep": []},
        "calculations": {"add": [], "update": [], "remove": [], "keep": []},
        "skipped": [],
        "missing_sources": [],
        "id_conflicts": [],
    }
    for dev_id, dev in b_devices.items():
        if dev_id not in devices:
            plan["devices"]["add"].append(dev_id)
        elif replace:
            plan["devices"]["update"].append(dev_id)
        else:
            plan["devices"]["keep"].append(dev_id)
    if replace:
        plan["devices"]["remove"] = [d for d in devices if d not in b_devices]

    for pid, proxy in b_proxies.items():
        current = proxies.get(pid)
        if current is not None and current["domain"] != proxy["domain"]:
            plan["skipped"].append(
                {"id": pid, "name": proxy["name"], "reason": "a proxy of another type has this ID"}
            )
            continue
        if is_proxy_entity(hass, proxy["source_entity"]):
            plan["skipped"].append(
                {"id": pid, "name": proxy["name"],
                 "reason": f"its source {proxy['source_entity']} is a Magnolia Proxy entity"}
            )
            continue
        if current is None:
            plan["proxies"]["add"].append(pid)
        elif replace:
            plan["proxies"]["update"].append(pid)
        else:
            plan["proxies"]["keep"].append(pid)
            continue
        if not _source_known(hass, proxy["source_entity"]):
            plan["missing_sources"].append(
                {"id": pid, "name": proxy["name"], "source_entity": proxy["source_entity"]}
            )
        if proxy["entity_id"] and not _entity_id_free_for(hass, proxy["entity_id"], proxy):
            plan["id_conflicts"].append(
                {"id": pid, "name": proxy["name"], "entity_id": proxy["entity_id"]}
            )
    if replace:
        # A skipped backup proxy leaves the current proxy with its ID alone.
        plan["proxies"]["remove"] = [p for p in proxies if p not in b_proxies]

    calculations = store.raw_calculations()
    for cid, calculation in backup["calculations"].items():
        if cid in calculations and not replace:
            plan["calculations"]["keep"].append(cid)
            continue
        plan["calculations"]["update" if cid in calculations else "add"].append(cid)
        wanted_id = calculation["entity_id"]
        if wanted_id and not _entity_id_free_for(hass, wanted_id, calculation):
            plan["id_conflicts"].append(
                {"id": cid, "name": calculation["name"], "entity_id": wanted_id}
            )
    if replace:
        plan["calculations"]["remove"] = [
            c for c in calculations if c not in backup["calculations"]
        ]
    return plan


def summarize(
    store: MagnoliaProxyStore, backup: dict[str, Any], plan: dict[str, Any]
) -> dict[str, Any]:
    """Return the plan with names, for showing it to the user."""
    devices, proxies = store.raw_records()

    def dev_names(ids: list[str]) -> list[dict[str, str]]:
        return [
            {"id": i, "name": (backup["devices"].get(i) or devices.get(i) or {}).get("name", i)}
            for i in ids
        ]

    def proxy_names(ids: list[str]) -> list[dict[str, str]]:
        return [
            {"id": i, "name": (backup["proxies"].get(i) or proxies.get(i) or {}).get("name", i)}
            for i in ids
        ]

    def calculation_names(ids: list[str]) -> list[dict[str, str]]:
        current = store.raw_calculations()
        return [
            {"id": i, "name": (backup["calculations"].get(i) or current.get(i) or {}).get("name", i)}
            for i in ids
        ]

    return {
        "mode": plan["mode"],
        "devices": {k: dev_names(v) for k, v in plan["devices"].items()},
        "proxies": {k: proxy_names(v) for k, v in plan["proxies"].items()},
        "calculations": {
            k: calculation_names(v) for k, v in plan["calculations"].items()
        },
        "skipped": plan["skipped"],
        "missing_sources": plan["missing_sources"],
        "id_conflicts": plan["id_conflicts"],
    }


# ---------------------------------------------------------------- import


def _resolve_area(hass: HomeAssistant, dev: dict[str, Any]) -> str | None:
    """Return this install's area for a backed-up device: by ID, then by name."""
    area_reg = ar.async_get(hass)
    if dev["area_id"] and area_reg.async_get_area(dev["area_id"]) is not None:
        return dev["area_id"]
    if dev["area"]:
        area = area_reg.async_get_area_by_name(dev["area"])
        if area is not None:
            return area.id
    return None


def _claim_entity_id(
    store: MagnoliaProxyStore, proxy: dict[str, Any], wanted: str | None
) -> None:
    """Give a proxy its backed-up entity ID (if free) before its entity is added."""
    if not wanted:
        return
    hass = store.hass
    ent_reg = er.async_get(hass)
    entry = store.find_host_entry(proxy.get("virtual_device_id"))
    current = _proxy_entity_id(ent_reg, proxy)
    if current == wanted or not _entity_id_free_for(hass, wanted, proxy):
        return
    if current is not None:
        ent_reg.async_update_entity(current, new_entity_id=wanted)
        return
    ent_reg.async_get_or_create(
        proxy["domain"],
        DOMAIN,
        _unique_id(proxy),
        suggested_object_id=wanted.split(".", 1)[1],
        **({"config_entry": entry} if entry is not None else {}),
    )


def _set_icon(store: MagnoliaProxyStore, proxy: dict[str, Any], icon: str | None) -> None:
    if not icon:
        return
    ent_reg = er.async_get(store.hass)
    entity_id = _proxy_entity_id(ent_reg, proxy)
    reg_entry = ent_reg.async_get(entity_id) if entity_id else None
    if reg_entry is not None and reg_entry.icon != icon:
        ent_reg.async_update_entity(entity_id, icon=icon)


async def async_import_backup(
    store: MagnoliaProxyStore, data: Any, mode: str = "merge", dry_run: bool = False
) -> dict[str, Any]:
    """Import a backup document; return a summary of what changed (or would)."""
    backup = validate_backup(data)
    plan = plan_import(store, backup, mode)
    summary = summarize(store, backup, plan)
    if dry_run:
        return summary

    hass = store.hass
    devices, proxies = store.raw_records()
    b_devices = backup["devices"]
    b_proxies = backup["proxies"]
    dev_reg = dr.async_get(hass)

    # 1. New devices, added to HA right away so proxies can move onto them.
    for dev_id in plan["devices"]["add"]:
        dev = b_devices[dev_id]
        record: dict[str, Any] = {"id": dev_id, "name": dev["name"], "model": dev["model"]}
        if (area_id := _resolve_area(hass, dev)) is not None:
            record["pending_area_id"] = area_id
        devices[dev_id] = record
    await store.async_save()
    not_added: list[str] = []
    for dev_id in plan["devices"]["add"]:
        if not await async_add_device_now(store, devices[dev_id]):
            # Falls back to the "Discovered" prompt in Devices & services.
            await store.async_trigger_device_discovery(dev_id)
            not_added.append(dev_id)

    # 2. Existing devices (replace): name, model and area.
    for dev_id in plan["devices"]["update"]:
        dev = b_devices[dev_id]
        await store.async_rename_device(dev_id, dev["name"])
        devices[dev_id]["model"] = dev["model"]
        ha_device = device_by_identifier(dev_reg, (DOMAIN, dev_id))
        area_id = _resolve_area(hass, dev)
        if ha_device is not None:
            updates: dict[str, Any] = {}
            if ha_device.model != dev["model"]:
                updates["model"] = dev["model"]
            if area_id is not None and ha_device.area_id != area_id:
                updates["area_id"] = area_id
            if updates:
                dev_reg.async_update_device(ha_device.id, **updates)
        elif area_id is not None:
            devices[dev_id]["pending_area_id"] = area_id

    # 3. Existing proxies (replace): device, then name, source, entity ID, icon.
    reload_hosts: set[str | None] = set()
    for pid in plan["proxies"]["update"]:
        wanted = b_proxies[pid]
        await store.async_move_proxy(pid, wanted["virtual_device_id"])
        proxy = proxies[pid]
        if proxy["name"] != wanted["name"] or proxy["source_entity"] != wanted["source_entity"]:
            proxy["name"] = wanted["name"]
            # An energy proxy keeps its total and counts on from the new source.
            proxy["source_entity"] = wanted["source_entity"]
            reload_hosts.add(proxy.get("virtual_device_id"))
        if (proxy.get("unit") or None) != wanted["unit"]:
            if wanted["unit"]:
                proxy["unit"] = wanted["unit"]
            else:
                proxy.pop("unit", None)
            reload_hosts.add(proxy.get("virtual_device_id"))
        _claim_entity_id(store, proxy, wanted["entity_id"])
        _set_icon(store, proxy, wanted["icon"])

    # Calculations move before devices are removed, which would delete them.
    calculations = store.raw_calculations()
    b_calculations = backup["calculations"]
    for cid in plan["calculations"]["update"]:
        await store.async_move_proxy(cid, b_calculations[cid]["virtual_device_id"])

    # 4. Calculations, proxies and devices not in the backup (replace).
    for cid in plan["calculations"]["remove"]:
        await store.async_delete_calculation(cid)
    for pid in plan["proxies"]["remove"]:
        try:
            await store.async_delete_proxy(pid)
        except ValueError as exc:  # pragma: no cover - plain delete does not raise
            _LOGGER.warning("Removing proxy %s failed: %s", pid, exc)
    for dev_id in plan["devices"]["remove"]:
        await store.async_delete_device(dev_id, keep_proxies=False)

    # 5. New proxies, with their entity IDs and energy totals.
    added_proxies: list[dict[str, Any]] = []
    for pid in plan["proxies"]["add"]:
        wanted = b_proxies[pid]
        record = {
            "id": pid,
            "name": wanted["name"],
            "domain": wanted["domain"],
            "source_entity": wanted["source_entity"],
            "virtual_device_id": wanted["virtual_device_id"],
        }
        if wanted["unit"]:
            record["unit"] = wanted["unit"]
        proxies[pid] = record
        if (energy := backup["energy"].get(pid)) is not None:
            # The first reading after the import becomes the baseline, so only
            # increases from then on are added to the backed-up total.
            store.energy.set_start(
                pid,
                {
                    "source_entity": wanted["source_entity"],
                    "baseline_raw": None,
                    "accumulated": energy["accumulated"],
                    "unit": energy["unit"],
                },
            )
        _claim_entity_id(store, record, wanted["entity_id"])
        reload_hosts.add(record["virtual_device_id"])
        added_proxies.append(record)

    # Calculations, now that all their inputs exist.
    for cid in plan["calculations"]["update"] + plan["calculations"]["add"]:
        wanted = b_calculations[cid]
        calculations[cid] = record = _calculation_record(wanted)
        _claim_entity_id(store, record, wanted["entity_id"])
        _set_icon(store, record, wanted["icon"])
        reload_hosts.add(record["virtual_device_id"])

    # 6. Proxy order (the first proxy is the device's main entity).
    for dev_id, dev in b_devices.items():
        if dev_id not in devices or dev_id in plan["devices"]["keep"]:
            continue
        attached = {p for p, rec in proxies.items() if rec.get("virtual_device_id") == dev_id}
        order = [p for p in dev["proxy_order"] if p in attached]
        rest = [p for p in store.ordered_device_proxies(dev_id) if p["id"] not in order]
        devices[dev_id]["proxy_order"] = order + [p["id"] for p in rest]
    await store.async_save()

    # 7. Reload the entries that host changed or added proxies.
    entry_ids: set[str] = set()
    for host in reload_hosts:
        entry = store.find_host_entry(host)
        if entry is not None and entry.state is ConfigEntryState.LOADED:
            entry_ids.add(entry.entry_id)
    for entry_id in entry_ids:
        await hass.config_entries.async_reload(entry_id)

    for record in added_proxies:
        _set_icon(store, record, b_proxies[record["id"]]["icon"])
    for cid in plan["calculations"]["add"]:
        _set_icon(store, calculations[cid], b_calculations[cid]["icon"])

    summary["not_added_to_ha"] = [
        {"id": d, "name": devices[d]["name"]} for d in not_added
    ]
    return summary
