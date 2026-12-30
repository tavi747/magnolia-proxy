"""Persistent storage, virtual device registry, and HA discovery triggers."""
from __future__ import annotations

import asyncio
import math
from typing import Any
from uuid import uuid4

from homeassistant import config_entries
from homeassistant.components.sensor import SensorDeviceClass
from homeassistant.const import (
    ATTR_DEVICE_CLASS,
    ATTR_ICON,
    ATTR_UNIT_OF_MEASUREMENT,
    UnitOfEnergy,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    Event,
    HomeAssistant,
    callback,
    valid_entity_id,
)
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from .const import (
    CONF_DEVICE_MODEL,
    CONF_DEVICE_NAME,
    CONF_ENTRY_TYPE,
    CONF_VIRTUAL_DEVICE_ID,
    DOMAIN,
    ENERGY_STORAGE_KEY,
    ENTRY_TYPE_DEVICE,
    ENTRY_TYPE_HUB,
    STORAGE_KEY,
    STORAGE_VERSION,
    SUPPORTED_DOMAINS,
)
from .calculations import (
    ENERGY,
    OPERATIONS,
    check_inputs,
    suggested_precision,
)
from .energy_history import async_get_energy_history
from .naming import available_entity_id, clean_settings, format_object_id
from .units import convert_unit, units_compatible
from .registry_devices import (
    device_by_identifier,
    device_display_name,
    parent_device_name,
)


ENERGY_SAVE_DELAY = 30

ENERGY_UNITS: set[str] = {
    UnitOfEnergy.WATT_HOUR,
    UnitOfEnergy.KILO_WATT_HOUR,
    UnitOfEnergy.MEGA_WATT_HOUR,
    UnitOfEnergy.GIGA_WATT_HOUR,
}


def is_proxy_entity(hass: HomeAssistant, entity_id: str) -> bool:
    """Return True if entity_id belongs to this integration (cannot be a source)."""
    reg_entry = er.async_get(hass).async_get(entity_id)
    return reg_entry is not None and reg_entry.platform == DOMAIN


# Notify actions that belong to notify entities rather than to one notifier.
NOTIFY_ENTITY_ACTIONS = {"send_message"}
# hass.data[DOMAIN] key: names of the notify actions notify proxies registered.
NOTIFY_PROXY_ACTIONS = "notify_actions"


def proxy_notify_actions(hass: HomeAssistant) -> set[str]:
    """Return the notify actions registered by notify proxies."""
    return hass.data.setdefault(DOMAIN, {}).setdefault(NOTIFY_PROXY_ACTIONS, set())


def legacy_notify_action(hass: HomeAssistant, entity_id: str | None) -> str | None:
    """Return the action name if entity_id names an old-style notifier.

    Old-style notifiers (e.g. notify.mobile_app_<phone>) are notify actions,
    not entities; a notify proxy can take one as its source by that name.
    """
    domain, _, name = (entity_id or "").partition(".")
    if (
        domain != "notify"
        or not name
        or name in NOTIFY_ENTITY_ACTIONS
        or name in proxy_notify_actions(hass)
        or hass.states.get(entity_id) is not None
    ):
        return None
    return name if hass.services.has_service("notify", name) else None


def legacy_notify_actions(hass: HomeAssistant) -> list[str]:
    """Return the entity-style IDs (notify.<name>) of all old-style notifiers."""
    return sorted(
        f"notify.{name}"
        for name in hass.services.async_services().get("notify", {})
        if legacy_notify_action(hass, f"notify.{name}")
    )


def validate_source_entity(
    hass: HomeAssistant, entity_id: str, locked_domain: str | None = None
) -> str:
    """Validate a source entity and return its domain, raising ValueError if invalid."""
    domain = entity_id.split(".", 1)[0] if "." in entity_id else ""
    if domain not in SUPPORTED_DOMAINS:
        raise ValueError(f"Unsupported domain: {domain}")
    if locked_domain is not None and domain != locked_domain:
        raise ValueError(
            f"Domain mismatch: proxy is locked to '{locked_domain}', got '{domain}'"
        )
    if is_proxy_entity(hass, entity_id):
        raise ValueError("A Magnolia Proxy entity cannot be used as a source")
    if (
        hass.states.get(entity_id) is None
        and er.async_get(hass).async_get(entity_id) is None
        and legacy_notify_action(hass, entity_id) is None
    ):
        raise ValueError(f"Unknown source entity: {entity_id}")
    return domain


def source_icon(hass: HomeAssistant, entity_id: str) -> str | None:
    """Return the icon the source entity currently shows, if it has a custom one."""
    state = hass.states.get(entity_id)
    icon = state.attributes.get(ATTR_ICON) if state is not None else None
    if not (isinstance(icon, str) and icon):
        reg_entry = er.async_get(hass).async_get(entity_id)
        icon = (reg_entry.icon or reg_entry.original_icon) if reg_entry else None
    return icon if isinstance(icon, str) and icon else None


def is_energy_entity(hass: HomeAssistant, entity_id: str | None) -> bool:
    """Return True if entity_id is an energy sensor.

    Mirrors ProxySensor's detection: an explicit device_class decides; without
    one, an energy unit (Wh/kWh/MWh/GWh) marks the sensor as energy.
    """
    if not entity_id or not entity_id.startswith("sensor."):
        return False
    reg_entry = er.async_get(hass).async_get(entity_id)
    state = hass.states.get(entity_id)

    device_class = None
    if reg_entry is not None:
        device_class = reg_entry.device_class or reg_entry.original_device_class
    if not device_class and state is not None:
        device_class = state.attributes.get(ATTR_DEVICE_CLASS)
    if device_class:
        return str(device_class) == SensorDeviceClass.ENERGY

    return entity_unit(hass, entity_id) in ENERGY_UNITS


def _parse_reading(raw: Any) -> float | None:
    """Parse a state value into a finite float, or None."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def entity_unit(hass: HomeAssistant, entity_id: str | None) -> str | None:
    """Return an entity's unit of measurement from live state or the registry."""
    if not entity_id:
        return None
    state = hass.states.get(entity_id)
    unit = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT) if state else None
    if not unit:
        reg_entry = er.async_get(hass).async_get(entity_id)
        unit = reg_entry.unit_of_measurement if reg_entry else None
    return str(unit) if unit else None


class EnergyStateStore:
    """Single shared, debounced store for energy accumulation state."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the energy state store."""
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, ENERGY_STORAGE_KEY
        )
        self._data: dict[str, dict[str, Any]] = {}
        # Starting states set when a proxy is created or its source replaced.
        # The next ProxySensor setup takes them in preference to _data, which
        # the old entity may still overwrite while its entry is reloading.
        self._pending: dict[str, dict[str, Any]] = {}

    async def async_load(self) -> None:
        """Load energy state from disk."""
        self._data = dict(await self._store.async_load() or {})

    def get(self, proxy_id: str) -> dict[str, Any] | None:
        """Return stored energy state for a proxy."""
        return self._data.get(proxy_id)

    def set(self, proxy_id: str, state: dict[str, Any]) -> None:
        """Update energy state for a proxy and schedule a debounced save."""
        self._data[proxy_id] = state
        self._store.async_delay_save(lambda: dict(self._data), ENERGY_SAVE_DELAY)

    def set_start(self, proxy_id: str, state: dict[str, Any]) -> None:
        """Set a new starting state that the next sensor setup must use."""
        self._pending[proxy_id] = state
        self.set(proxy_id, state)

    def take_start(self, proxy_id: str) -> dict[str, Any] | None:
        """Return (and clear) a pending starting state for a proxy."""
        return self._pending.pop(proxy_id, None)

    def remove(self, proxy_id: str) -> None:
        """Drop energy state for a deleted proxy."""
        self._pending.pop(proxy_id, None)
        if self._data.pop(proxy_id, None) is not None:
            self._store.async_delay_save(lambda: dict(self._data), ENERGY_SAVE_DELAY)


@callback
def _is_entity_rename(data: er.EventEntityRegistryUpdatedData) -> bool:
    """Return True if an entity registry update changed an entity ID."""
    return data["action"] == "update" and "old_entity_id" in data


# Added to a source's ID when a proxy takes it over (device_copy uses it too).
SOURCE_SUFFIX = "_source"


class MagnoliaProxyStore:
    """Persist virtual devices and their proxy entity definitions."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize persistent storage."""
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, STORAGE_KEY
        )
        self._devices: dict[str, dict[str, Any]] = {}
        self._proxies: dict[str, dict[str, Any]] = {}
        # Calculated entities; see calculations.py for what a record holds.
        self._calculations: dict[str, dict[str, Any]] = {}
        self._settings: dict[str, Any] = clean_settings({}, {})
        # Source IDs Magnolia Proxy hid itself: the only ones it shows again.
        # Another integration's "hidden by integration" looks the same in the
        # registry, so hidden_by alone cannot tell them apart.
        self._hidden_sources: set[str] = set()
        self.energy = EnergyStateStore(hass)
        # Source IDs this store is renaming itself; it follows those renames
        # in its own flow, so the registry listener leaves them alone.
        self._renaming: set[str] = set()
        self._unsub_rename: CALLBACK_TYPE | None = None

    async def async_load(self) -> None:
        """Load virtual devices and proxy definitions from disk."""
        await self.energy.async_load()
        data = await self._store.async_load() or {}
        self._devices = dict(data.get("devices", {}))
        self._proxies = dict(data.get("proxies", {}))
        self._calculations = dict(data.get("calculations", {}))
        try:
            self._settings = clean_settings({}, data.get("settings") or {})
        except ValueError:
            self._settings = clean_settings({}, {})
        if "hidden_sources" in data:
            self._hidden_sources = set(data["hidden_sources"])
        else:
            # Stored before this was tracked: assume Magnolia Proxy hid any
            # source hidden "by integration", as earlier versions did.
            ent_reg = er.async_get(self.hass)
            self._hidden_sources = {
                p["source_entity"]
                for p in self._proxies.values()
                if (reg_entry := ent_reg.async_get(p["source_entity"])) is not None
                and reg_entry.hidden_by == er.RegistryEntryHider.INTEGRATION
            }

    def _data_to_save(self) -> dict[str, Any]:
        """Return everything this store writes to disk."""
        return {
            "devices": self._devices,
            "proxies": self._proxies,
            "calculations": self._calculations,
            "settings": self._settings,
            "hidden_sources": sorted(self._hidden_sources),
        }

    async def async_save(self) -> None:
        """Write current virtual devices and proxy definitions to disk."""
        await self._store.async_save(self._data_to_save())

    @callback
    def _schedule_save(self) -> None:
        """Write to disk soon, for changes made outside an async flow."""
        self._store.async_delay_save(self._data_to_save, 0)

    @property
    def settings(self) -> dict[str, Any]:
        """The panel's settings, with a value for each of them."""
        return {**self._settings, "entity_id_format": list(self._settings["entity_id_format"])}

    async def async_update_settings(self, data: dict[str, Any]) -> dict[str, Any]:
        """Change the settings given in data; raises ValueError on a bad value."""
        self._settings = clean_settings(data, self._settings)
        await self.async_save()
        return self.settings

    @callback
    def async_follow_source_renames(self) -> None:
        """Start pointing proxies at their source's new ID when it is renamed."""
        if self._unsub_rename is None:
            self._unsub_rename = self.hass.bus.async_listen(
                er.EVENT_ENTITY_REGISTRY_UPDATED,
                self._async_entity_registry_updated,
                event_filter=_is_entity_rename,
            )

    @callback
    def async_stop_following_source_renames(self) -> None:
        """Stop following source renames (the integration is unloaded)."""
        if self._unsub_rename is not None:
            self._unsub_rename()
            self._unsub_rename = None

    @callback
    def _async_entity_registry_updated(
        self, event: Event[er.EventEntityRegistryUpdatedData]
    ) -> None:
        """Follow a source entity renamed outside Magnolia Proxy (e.g. in HA's UI)."""
        old_source: str = event.data["old_entity_id"]  # type: ignore[typeddict-item]
        new_source: str = event.data["entity_id"]
        if old_source in self._renaming:
            return
        # Updated right away so a second rename in a row is followed too.
        moved_entries = self._follow_source_rename(old_source, new_source)
        if moved_entries:
            self.hass.async_create_task(
                self._async_save_and_reload(moved_entries),
                f"{DOMAIN} follow rename of {old_source}",
            )

    async def _async_save_and_reload(self, entry_ids: set[str]) -> None:
        """Save proxy definitions and reload the loaded entries hosting them."""
        await self.async_save()
        for entry_id in entry_ids:
            entry = self.hass.config_entries.async_get_entry(entry_id)
            if entry is not None and entry.state is config_entries.ConfigEntryState.LOADED:
                await self.hass.config_entries.async_reload(entry_id)

    def raw_records(self) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]]]:
        """Return the stored device and proxy records (live dicts, by ID).

        Used by backup import/export, which edits them in bulk and saves once.
        """
        return self._devices, self._proxies

    def list_devices(self) -> list[dict[str, Any]]:
        """Return all virtual device records with attached proxy definitions.

        area_id/area come from the device's Home Assistant device page, or,
        until the device is added, from the area chosen when it was created.
        """
        dev_reg = dr.async_get(self.hass)
        area_reg = ar.async_get(self.hass)
        result: list[dict[str, Any]] = []
        for dev in self._devices.values():
            dev_id = dev["id"]
            attached = self.ordered_device_proxies(dev_id)
            configured_entry = self.find_device_config_entry(dev_id)
            ha_device = device_by_identifier(dev_reg, (DOMAIN, dev_id))
            area_id = (
                ha_device.area_id
                if ha_device is not None and dev.get("pending_area_id") is None
                else dev.get("pending_area_id")
            )
            area = area_reg.async_get_area(area_id) if area_id else None
            result.append(
                {
                    **{
                        k: v
                        for k, v in dev.items()
                        if k not in ("pending_area_id", "proxy_order")
                    },
                    "main_proxy_id": attached[0]["id"] if attached else None,
                    "area_id": area.id if area else None,
                    "area": area.name if area else "",
                    "proxies": attached,
                    "added_to_ha": configured_entry is not None,
                    "config_entry_id": (
                        configured_entry.entry_id if configured_entry else None
                    ),
                }
            )
        return result

    def ordered_device_proxies(self, dev_id: str) -> list[dict[str, Any]]:
        """Return a virtual device's proxies in the order set in the panel.

        The first one is the device's main entity. Proxies that are not in the
        saved order yet (added or moved here since) follow, oldest first.
        """
        attached = [
            p for p in self._proxies.values() if p.get("virtual_device_id") == dev_id
        ]
        dev = self._devices.get(dev_id) or {}
        rank = {pid: i for i, pid in enumerate(dev.get("proxy_order") or [])}
        return sorted(attached, key=lambda p: rank.get(p["id"], len(rank)))

    async def async_set_proxy_order(
        self, dev_id: str, order: list[str]
    ) -> dict[str, Any] | None:
        """Save the order of a virtual device's proxies; the first is its main entity.

        order must list every proxy of the device exactly once.
        """
        dev = self._devices.get(dev_id)
        if dev is None:
            return None
        attached = {
            p["id"] for p in self._proxies.values() if p.get("virtual_device_id") == dev_id
        }
        if len(order) != len(set(order)) or set(order) != attached:
            raise ValueError(
                "proxy_order must list each of the device's proxies once; "
                "refresh and try again"
            )
        dev["proxy_order"] = list(order)
        await self.async_save()
        return dev

    def get_device(self, dev_id: str | None) -> dict[str, Any] | None:
        """Return a virtual device record by ID."""
        if not dev_id:
            return None
        return self._devices.get(dev_id)

    def list_proxies(self, virtual_device_id: str | None = None) -> list[dict[str, Any]]:
        """Return all proxy definitions or those belonging to a specific virtual device."""
        proxies = list(self._proxies.values())
        if virtual_device_id is not None:
            return [
                p for p in proxies if p.get("virtual_device_id") == virtual_device_id
            ]
        return proxies

    def get_proxy(self, proxy_id: str | None) -> dict[str, Any] | None:
        """Return a proxy definition by ID."""
        if not proxy_id:
            return None
        return self._proxies.get(proxy_id)

    def is_energy_proxy(self, proxy: dict[str, Any]) -> bool:
        """Return True if the proxy is an energy sensor (locked to energy sources)."""
        if proxy.get("domain") != "sensor":
            return False
        # Accumulated energy state exists once the proxy has tracked energy.
        if self.energy.get(proxy["id"]) is not None:
            return True
        entity_id = er.async_get(self.hass).async_get_entity_id(
            "sensor", DOMAIN, f"{proxy['id']}_sensor"
        )
        state = self.hass.states.get(entity_id) if entity_id else None
        if state and state.attributes.get(ATTR_DEVICE_CLASS) == SensorDeviceClass.ENERGY:
            return True
        return is_energy_entity(self.hass, proxy.get("source_entity"))

    def proxy_unit(self, proxy: dict[str, Any]) -> str | None:
        """Return the unit a proxy reports, which a new source must match.

        Prefers the proxy entity's own unit (what its history is recorded in),
        then the unit stored for energy accumulation, then the current source.
        """
        entity_id = er.async_get(self.hass).async_get_entity_id(
            proxy["domain"], DOMAIN, f"{proxy['id']}_{proxy['domain']}"
        )
        unit = entity_unit(self.hass, entity_id)
        if not unit:
            unit = proxy.get("unit")
        if not unit:
            unit = (self.energy.get(proxy["id"]) or {}).get("unit")
        if not unit:
            unit = entity_unit(self.hass, proxy.get("source_entity"))
        return unit or None

    def validate_proxy_source(self, proxy: dict[str, Any], entity_id: str) -> None:
        """Validate a new source for an existing proxy, raising ValueError if invalid."""
        validate_source_entity(self.hass, entity_id, proxy["domain"])
        if self.is_energy_proxy(proxy) and not is_energy_entity(self.hass, entity_id):
            raise ValueError(
                "An energy proxy can only use an energy sensor as its source"
            )
        # Units must be the same or convertible (Wh for a kWh proxy); a proxy
        # without a unit only takes a source without one.
        unit = self.proxy_unit(proxy)
        new_unit = entity_unit(self.hass, entity_id)
        if not units_compatible(unit, new_unit):
            raise ValueError(
                f"Unit mismatch: proxy uses '{unit or 'no unit'}', "
                f"{entity_id} uses '{new_unit or 'no unit'}'"
            )

    def assign_proxy_source(self, proxy: dict[str, Any], entity_id: str) -> None:
        """Point a proxy at a new (validated) source, keeping the proxy's unit.

        A source in another unit of the same kind gets its readings converted
        into the proxy's unit, so the proxy's history continues unbroken.
        """
        unit = self.proxy_unit(proxy)
        proxy["source_entity"] = entity_id
        if unit and entity_unit(self.hass, entity_id) != unit:
            proxy["unit"] = unit
        else:
            proxy.pop("unit", None)

    def proxies_for_entry(
        self, entry: config_entries.ConfigEntry
    ) -> list[dict[str, Any]]:
        """Return proxies hosted by a config entry.

        Device entries host their device's proxies; the hub entry hosts proxies
        that are not attached to any virtual device.
        """
        if entry.data.get(CONF_ENTRY_TYPE, ENTRY_TYPE_HUB) == ENTRY_TYPE_HUB:
            return [p for p in self._proxies.values() if not p.get("virtual_device_id")]
        vdev_id = entry.data.get(CONF_VIRTUAL_DEVICE_ID)
        return [p for p in self._proxies.values() if p.get("virtual_device_id") == vdev_id]

    def calculations_for_entry(
        self, entry: config_entries.ConfigEntry
    ) -> list[dict[str, Any]]:
        """Return calculations hosted by a config entry, like proxies_for_entry."""
        if entry.data.get(CONF_ENTRY_TYPE, ENTRY_TYPE_HUB) == ENTRY_TYPE_HUB:
            return self.list_calculations(None)
        return self.list_calculations(entry.data.get(CONF_VIRTUAL_DEVICE_ID))

    def list_calculations(self, virtual_device_id: str | None) -> list[dict[str, Any]]:
        """Return a virtual device's calculations, or the unassigned ones for None."""
        return [
            c
            for c in self._calculations.values()
            if (c.get("virtual_device_id") or None) == virtual_device_id
        ]

    def get_calculation(self, calculation_id: str) -> dict[str, Any] | None:
        """Return a calculation by ID."""
        return self._calculations.get(calculation_id)

    def raw_calculations(self) -> dict[str, dict[str, Any]]:
        """Return the stored calculation records (backup and restore)."""
        return self._calculations

    def _entity_record(self, record_id: str) -> dict[str, Any] | None:
        """Return the proxy or calculation with this ID.

        Both have an ID, name, domain and virtual device, so entity IDs and
        moves work the same for them.
        """
        return self._proxies.get(record_id) or self._calculations.get(record_id)

    def list_unassigned_proxies(self) -> list[dict[str, Any]]:
        """Return proxies not attached to any virtual device."""
        return [p for p in self._proxies.values() if not p.get("virtual_device_id")]

    def find_host_entry(
        self, virtual_device_id: str | None
    ) -> config_entries.ConfigEntry | None:
        """Return the entry hosting proxies of a device, or the hub for unassigned."""
        if virtual_device_id:
            return self.find_device_config_entry(virtual_device_id)
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if entry.data.get(CONF_ENTRY_TYPE, ENTRY_TYPE_HUB) == ENTRY_TYPE_HUB:
                return entry
        return None

    def find_device_config_entry(
        self, virtual_device_id: str
    ) -> config_entries.ConfigEntry | None:
        """Find the Home Assistant ConfigEntry representing this virtual device."""
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if (
                entry.data.get(CONF_ENTRY_TYPE) == ENTRY_TYPE_DEVICE
                and entry.data.get(CONF_VIRTUAL_DEVICE_ID) == virtual_device_id
            ):
                return entry
        return None

    async def async_trigger_device_discovery(self, dev_id: str) -> None:
        """Trigger Home Assistant integration discovery for a virtual device."""
        dev = self._devices.get(dev_id)
        if not dev:
            return
        if self.find_device_config_entry(dev_id) is not None:
            return

        self.hass.async_create_task(
            self.hass.config_entries.flow.async_init(
                DOMAIN,
                context={"source": config_entries.SOURCE_INTEGRATION_DISCOVERY},
                data={
                    CONF_ENTRY_TYPE: ENTRY_TYPE_DEVICE,
                    CONF_VIRTUAL_DEVICE_ID: dev_id,
                    CONF_DEVICE_NAME: dev["name"],
                    CONF_DEVICE_MODEL: dev.get("model", "Virtual Device"),
                },
            )
        )

    async def async_discover_unadded_devices(self) -> None:
        """Ensure any saved virtual devices not yet added as config entries are discovered."""
        for dev_id in self._devices:
            await self.async_trigger_device_discovery(dev_id)

    async def async_create_device(
        self,
        name: str | None = None,
        model: str = "Virtual Device",
        *,
        trigger_discovery: bool = True,
        area_id: str | None = None,
    ) -> dict[str, Any]:
        """Create a new virtual device and notify Home Assistant discovery.

        area_id is applied to the Home Assistant device once it is added
        (afterwards the area is changed on the device's page in HA).
        """
        area_id = (area_id or "").strip() or None
        if area_id is not None and ar.async_get(self.hass).async_get_area(area_id) is None:
            raise ValueError(f"Unknown area: {area_id}")
        dev_id = f"vdev_{uuid4().hex[:12]}"
        resolved_name = (
            name.strip()
            if name and name.strip()
            else f"Virtual Device {len(self._devices) + 1}"
        )
        record = {
            "id": dev_id,
            "name": resolved_name,
            "model": model.strip() if model else "Virtual Device",
        }
        if area_id is not None:
            record["pending_area_id"] = area_id
        self._devices[dev_id] = record
        await self.async_save()

        if trigger_discovery:
            await self.async_trigger_device_discovery(dev_id)

        return record

    async def async_rename_device(self, dev_id: str, name: str) -> dict[str, Any] | None:
        """Rename a virtual device in the panel, its HA entry title and device page."""
        dev = self._devices.get(dev_id)
        if dev is None:
            return None
        clean = (name or "").strip()
        if not clean:
            raise ValueError("Device name is required")
        # A name set on the device's page in HA would hide the new one there.
        dev_reg = dr.async_get(self.hass)
        ha_device = device_by_identifier(dev_reg, (DOMAIN, dev_id))
        if ha_device is not None and ha_device.name_by_user is not None:
            dev_reg.async_update_device(ha_device.id, name_by_user=None)
        if clean == dev["name"]:
            return dev
        dev["name"] = clean
        await self.async_save()

        entry = self.find_host_entry(dev_id)
        if entry is not None:
            if entry.title != clean:
                self.hass.config_entries.async_update_entry(entry, title=clean)
            await self.hass.config_entries.async_reload(entry.entry_id)
        return dev

    async def async_delete_device(self, dev_id: str, keep_proxies: bool = False) -> bool:
        """Delete a virtual device and its config entry if added.

        Its proxies are deleted too, unless keep_proxies: then they become
        unassigned and keep their entity IDs, history and energy totals. Their
        registry entries are moved to the hub entry before the device's entry
        is removed, since removing an entry deletes the entities it owns.
        """
        if dev_id not in self._devices:
            return False

        self._devices.pop(dev_id, None)
        own = [
            pid
            for pid, proxy in self._proxies.items()
            if proxy.get("virtual_device_id") == dev_id
        ]
        own_calculations = [c["id"] for c in self.list_calculations(dev_id)]
        for cid in own_calculations:
            if keep_proxies:
                self._calculations[cid]["virtual_device_id"] = None
            else:
                del self._calculations[cid]
        freed_sources: set[str] = set()
        for pid in own:
            if keep_proxies:
                self._proxies[pid]["virtual_device_id"] = None
            else:
                self._drop_calculation_input(pid)
                freed_sources.add(self._proxies.pop(pid)["source_entity"])
                self.energy.remove(pid)
        await self.async_save()
        for source in freed_sources:
            self._unhide_unused_source(source)

        entry = self.find_device_config_entry(dev_id)
        hub = self.find_host_entry(None) if keep_proxies else None
        if entry is not None and keep_proxies:
            # Release the entities, then hand their registry entries to the hub.
            await self.hass.config_entries.async_unload(entry.entry_id)
            if hub is not None:
                ent_reg = er.async_get(self.hass)
                for pid in own + own_calculations:
                    proxy = self._entity_record(pid)
                    if proxy is None:
                        continue
                    entity_id = ent_reg.async_get_entity_id(
                        proxy["domain"], DOMAIN, f"{pid}_{proxy['domain']}"
                    )
                    if entity_id:
                        ent_reg.async_update_entity(
                            entity_id, config_entry_id=hub.entry_id, device_id=None
                        )
        if entry is not None:
            await self.hass.config_entries.async_remove(entry.entry_id)
        if keep_proxies and (own or own_calculations) and hub is not None:
            await self.hass.config_entries.async_reload(hub.entry_id)

        # Drop the pending "Discovered" prompt if the device was never added.
        unique_id = f"{DOMAIN}_{dev_id}"
        for flow in self.hass.config_entries.flow.async_progress_by_handler(DOMAIN):
            if flow["context"].get("unique_id") == unique_id:
                self.hass.config_entries.flow.async_abort(flow["flow_id"])

        return True

    async def async_create_proxy(
        self,
        name: str,
        source_entity: str,
        virtual_device_id: str | None,
        energy_start: dict[str, Any] | None = None,
        entity_id: str | None = None,
        rename_source_to: str | None = None,
        hide_source: bool = False,
    ) -> dict[str, Any]:
        """Create a domain-locked proxy, optionally attached to a virtual device.

        energy_start chooses where a new energy proxy's counter starts:
        {"mode": "zero"} (default), {"mode": "source"} for the source's current
        reading, or {"mode": "history", "entity_id": ...} to continue the last
        recorded value of an old entity.

        entity_id sets the proxy's entity ID (default: derived from its name).
        rename_source_to renames the source entity first, which frees its ID
        so the proxy can take it over (dashboards and automations that use
        the old ID then follow the proxy).
        hide_source hides the source entity once the proxy exists.
        """
        virtual_device_id = virtual_device_id or None
        if virtual_device_id is not None and virtual_device_id not in self._devices:
            raise ValueError("Unknown virtual_device_id")

        source_domain = validate_source_entity(self.hass, source_entity)

        clean_name = name.strip()
        if not clean_name:
            raise ValueError("Proxy name is required")

        seed, takeover_object_id = await self._async_energy_seed(
            source_entity, energy_start
        )

        desired_id = (entity_id or "").strip().lower() or None
        new_source_id = (rename_source_to or "").strip().lower() or None
        self._validate_entity_ids(
            source_entity, source_domain, desired_id, new_source_id, takeover_object_id
        )

        # Copied to the new proxy once it is registered (read before any rename).
        icon_from_source = source_icon(self.hass, source_entity)

        moved_entries: set[str] = set()
        if new_source_id is not None:
            old_source = source_entity
            self._renaming.add(old_source)
            try:
                er.async_get(self.hass).async_update_entity(
                    old_source, new_entity_id=new_source_id
                )
            finally:
                self._renaming.discard(old_source)
            source_entity = new_source_id
            if seed is not None:
                seed["source_entity"] = new_source_id
            moved_entries = self._follow_source_rename(old_source, new_source_id)
            # The old state is removed asynchronously; wait so the proxy can
            # take the freed entity ID.
            await self._async_wait_state_removed(old_source)

        proxy_id = f"prx_{uuid4().hex[:12]}"
        record = {
            "id": proxy_id,
            "name": clean_name,
            "domain": source_domain,
            "source_entity": source_entity,
            "virtual_device_id": virtual_device_id,
        }
        self._proxies[proxy_id] = record
        if seed is not None:
            self.energy.set_start(proxy_id, seed)
        await self.async_save()

        if desired_id is None and takeover_object_id is None:
            # No ID chosen: the entity ID format gives one.
            desired_id = self._format_entity_id(record, clean_name)

        entry = self.find_host_entry(virtual_device_id)
        claim_object_id = takeover_object_id or (
            desired_id.split(".", 1)[1] if desired_id else None
        )
        if claim_object_id:
            # Claim the entity_id before the entity is added: either an old
            # entity's ID (so its recorded statistics continue) or the ID
            # the user chose (e.g. one freed by renaming the source).
            ent_reg = er.async_get(self.hass)
            reg_entry = ent_reg.async_get_or_create(
                source_domain,
                DOMAIN,
                f"{proxy_id}_{source_domain}",
                suggested_object_id=claim_object_id,
                **({"config_entry": entry} if entry is not None else {}),
            )
            if desired_id and reg_entry.entity_id != desired_id:
                # A leftover state made HA pick a suffixed ID; move it.
                ent_reg.async_update_entity(
                    reg_entry.entity_id, new_entity_id=desired_id
                )
        if entry is not None:
            moved_entries.discard(entry.entry_id)
            await self.hass.config_entries.async_reload(entry.entry_id)
        for entry_id in moved_entries:
            await self.hass.config_entries.async_reload(entry_id)

        if icon_from_source:
            # One-time copy: the user can still change the proxy's icon later.
            ent_reg = er.async_get(self.hass)
            new_entity_id = ent_reg.async_get_entity_id(
                source_domain, DOMAIN, f"{proxy_id}_{source_domain}"
            )
            reg_entry = ent_reg.async_get(new_entity_id) if new_entity_id else None
            if reg_entry is not None and not reg_entry.icon:
                ent_reg.async_update_entity(new_entity_id, icon=icon_from_source)

        if hide_source:
            self.hide_sources([source_entity])

        return record

    def hide_sources(self, entity_ids: list[str] | None = None) -> list[str]:
        """Hide source entities in Home Assistant; returns the ones hidden.

        None means every proxy's source. Sources already hidden, and those
        without a registry entry (no unique ID, or a notify action), are
        skipped. The ones hidden here are remembered, so this store shows
        them again once no proxy mirrors them, and only them.
        """
        if entity_ids is None:
            entity_ids = sorted({p["source_entity"] for p in self._proxies.values()})
        ent_reg = er.async_get(self.hass)
        hidden: list[str] = []
        for entity_id in entity_ids:
            reg_entry = ent_reg.async_get(entity_id)
            if reg_entry is None or reg_entry.hidden_by is not None:
                continue
            ent_reg.async_update_entity(
                entity_id, hidden_by=er.RegistryEntryHider.INTEGRATION
            )
            self._hidden_sources.add(entity_id)
            hidden.append(entity_id)
        if hidden:
            self._schedule_save()
        return hidden

    def _unhide_unused_source(self, entity_id: str) -> None:
        """Show a source this integration hid again if no proxy mirrors it."""
        if entity_id not in self._hidden_sources or any(
            p["source_entity"] == entity_id for p in self._proxies.values()
        ):
            return
        self._hidden_sources.discard(entity_id)
        self._schedule_save()
        ent_reg = er.async_get(self.hass)
        reg_entry = ent_reg.async_get(entity_id)
        # Left alone if the user has since shown or re-hidden it themselves.
        if (
            reg_entry is not None
            and reg_entry.hidden_by == er.RegistryEntryHider.INTEGRATION
        ):
            ent_reg.async_update_entity(entity_id, hidden_by=None)

    def validate_new_proxy_entity_id(self, source_entity: str, entity_id: str) -> None:
        """Raise ValueError if a new proxy of source_entity can't get entity_id."""
        self._validate_entity_ids(
            source_entity, source_entity.split(".", 1)[0], entity_id, None, None
        )

    def _validate_entity_ids(
        self,
        source_entity: str,
        source_domain: str,
        desired_id: str | None,
        new_source_id: str | None,
        takeover_object_id: str | None,
    ) -> None:
        """Check proxy/source entity ID choices before anything is changed."""
        ent_reg = er.async_get(self.hass)

        def in_use(candidate: str) -> bool:
            # A notify proxy also registers an action named after its entity
            # ID, so that name must not be taken by another notify action.
            domain, _, name = candidate.partition(".")
            return (
                ent_reg.async_get(candidate) is not None
                or self.hass.states.get(candidate) is not None
                or (domain == "notify" and self.hass.services.has_service(domain, name))
            )

        def check_format(candidate: str, what: str) -> None:
            if not valid_entity_id(candidate) or (
                candidate.split(".", 1)[0] != source_domain
            ):
                raise ValueError(
                    f"{what} must be a valid '{source_domain}.object_id' entity ID"
                )

        if desired_id is not None and takeover_object_id is not None:
            raise ValueError(
                "Choose either an old entity to take over or an explicit entity_id"
            )
        if new_source_id is not None:
            check_format(new_source_id, "The source's new ID")
            if new_source_id == source_entity:
                raise ValueError("The source's new ID must differ from its current ID")
            if ent_reg.async_get(source_entity) is None:
                raise ValueError(
                    f"{source_entity} cannot be renamed: it has no unique ID, "
                    "so it is not in the entity registry"
                )
            if in_use(new_source_id):
                raise ValueError(f"{new_source_id} is already in use")
        if desired_id is not None:
            check_format(desired_id, "The proxy's entity ID")
            freed = new_source_id is not None and desired_id == source_entity
            if not freed and in_use(desired_id):
                raise ValueError(f"{desired_id} is already in use")

    async def _async_wait_state_removed(
        self, entity_id: str, timeout: float = 3.0
    ) -> None:
        """Wait until entity_id has no state (a renamed entity re-registers)."""
        waited = 0.0
        while self.hass.states.get(entity_id) is not None and waited < timeout:
            await asyncio.sleep(0.1)
            waited += 0.1

    def energy_restart_seed(
        self, proxy: dict[str, Any], new_source: str, mode: str | None
    ) -> dict[str, Any] | None:
        """Return the energy starting state for switching an energy proxy's source.

        - "continue" (default): keep the proxy's total and only add increases
          from the new source, measured from its reading at the switch. The
          sensor already does this when it sees a new source, so no seed.
        - "zero": restart the total at 0 (HA statistics see a meter reset).
        - "source": restart at the new source's current reading (the jump is
          recorded as consumption in HA statistics).
        """
        mode = mode or "continue"
        if mode not in ("continue", "zero", "source"):
            raise ValueError(f"Unknown energy mode: {mode}")
        if mode == "continue":
            return None
        if not self.is_energy_proxy(proxy):
            raise ValueError("Energy modes only apply to energy proxies")

        state = self.hass.states.get(new_source)
        current = _parse_reading(state.state) if state is not None else None
        unit = (self.energy.get(proxy["id"]) or {}).get("unit") or self.proxy_unit(
            proxy
        ) or entity_unit(self.hass, new_source)
        if current is not None:
            # The total stays in the proxy's unit, also for a Wh source.
            current = convert_unit(current, entity_unit(self.hass, new_source), unit)
        if mode == "source" and current is None:
            raise ValueError(f"{new_source} has no current reading to start from")
        return {
            "source_entity": new_source,
            # None: the first reading after the switch becomes the baseline.
            "baseline_raw": current,
            "accumulated": current if mode == "source" else 0.0,
            "unit": unit,
        }

    async def _async_energy_seed(
        self, source_entity: str, energy_start: dict[str, Any] | None
    ) -> tuple[dict[str, Any] | None, str | None]:
        """Return (initial energy state, object_id to take over) for a new proxy."""
        mode = (energy_start or {}).get("mode") or "zero"
        if mode == "zero":
            return None, None
        if not is_energy_entity(self.hass, source_entity):
            raise ValueError("Starting options are only available for energy sources")

        unit = entity_unit(self.hass, source_entity)
        state = self.hass.states.get(source_entity)
        current = _parse_reading(state.state) if state is not None else None

        if mode == "source":
            if current is None:
                raise ValueError(
                    f"{source_entity} has no current reading to start from"
                )
            return {
                "source_entity": source_entity,
                "baseline_raw": current,
                "accumulated": current,
                "unit": unit,
            }, None

        if mode == "history":
            old_entity = (energy_start or {}).get("entity_id")
            if not isinstance(old_entity, str) or not old_entity.startswith("sensor."):
                raise ValueError("Choose the old energy entity to continue from")
            if not unit:
                raise ValueError(f"{source_entity} has no unit of measurement")
            history = await async_get_energy_history(self.hass, old_entity, unit)
            if history is None:
                raise ValueError(f"No recorded {unit} energy history for {old_entity}")
            # A missing current reading is fine: the first reading becomes
            # the baseline and only increases after it are added.
            return {
                "source_entity": source_entity,
                "baseline_raw": current,
                "accumulated": history.last_value,
                "unit": unit,
            }, (old_entity.split(".", 1)[1] if history.seamless else None)

        raise ValueError(f"Unknown energy start mode: {mode}")

    async def async_update_proxy_source(
        self, proxy_id: str, new_source_entity: str
    ) -> dict[str, Any]:
        """Update the source entity of an existing proxy within its locked domain."""
        return await self.async_update_proxy(proxy_id, source_entity=new_source_entity)

    async def async_update_proxy(
        self,
        proxy_id: str,
        *,
        name: str | None = None,
        source_entity: str | None = None,
        energy_mode: str | None = None,
        entity_id: str | None = None,
    ) -> dict[str, Any]:
        """Rename a proxy and/or change its source (within its locked domain).

        entity_id changes the proxy's entity ID; its history follows.

        energy_mode applies when an energy proxy's source changes; see
        energy_restart_seed.
        """
        proxy = self._proxies.get(proxy_id)
        if not proxy:
            raise ValueError("Unknown proxy_id")

        clean_name = name.strip() if name is not None else None
        if clean_name is not None and not clean_name:
            raise ValueError("Proxy name is required")
        seed = None
        source_changed = (
            source_entity is not None and source_entity != proxy["source_entity"]
        )
        if source_changed:
            self.validate_proxy_source(proxy, source_entity)
            seed = self.energy_restart_seed(proxy, source_entity, energy_mode)
        new_entity_id = None
        if entity_id is not None:
            new_entity_id = entity_id.strip().lower()
            current_id = self.proxy_entity_id(proxy)
            if current_id is None:
                raise ValueError(
                    "This proxy has no entity ID yet: add its device to "
                    "Home Assistant first"
                )
            if new_entity_id == current_id:
                new_entity_id = None
            else:
                self._validate_entity_ids(
                    proxy["source_entity"], proxy["domain"], new_entity_id, None, None
                )

        changed = False
        if clean_name is not None and clean_name != proxy["name"]:
            proxy["name"] = clean_name
            changed = True
        old_source = proxy["source_entity"]
        if source_changed:
            self.assign_proxy_source(proxy, source_entity)
            changed = True
        if changed:
            if seed is not None:
                self.energy.set_start(proxy_id, seed)
            await self.async_save()

            entry = self.find_host_entry(proxy.get("virtual_device_id"))
            if entry is not None:
                await self.hass.config_entries.async_reload(entry.entry_id)

        # After the reload: a renamed entity re-adds itself, which must not
        # overlap with its config entry being unloaded.
        if new_entity_id is not None:
            await self._async_rename_proxy_entity(proxy, new_entity_id)

        if source_changed:
            self._unhide_unused_source(old_source)
        return proxy

    def proxy_entity_id(self, proxy: dict[str, Any]) -> str | None:
        """Return the proxy's current entity ID, if it is registered."""
        return er.async_get(self.hass).async_get_entity_id(
            proxy["domain"], DOMAIN, f"{proxy['id']}_{proxy['domain']}"
        )

    async def _async_rename_proxy_entity(
        self, proxy: dict[str, Any], new_entity_id: str
    ) -> None:
        """Change a proxy's entity ID and wait for its state to move over."""
        old_entity_id = self.proxy_entity_id(proxy)
        if old_entity_id is None:
            raise ValueError("The proxy is no longer in the entity registry")
        had_state = self.hass.states.get(old_entity_id) is not None
        er.async_get(self.hass).async_update_entity(
            old_entity_id, new_entity_id=new_entity_id
        )
        if not had_state:
            return
        await self._async_wait_state_removed(old_entity_id)
        for _ in range(30):
            if self.hass.states.get(new_entity_id) is not None:
                return
            await asyncio.sleep(0.1)

    def plan_entity_id_reset(self) -> list[dict[str, Any]]:
        """List the renames that give every proxy its default entity ID.

        Proxies already on their default, and those not added to Home
        Assistant yet, are left out. Two proxies never get the same new ID.
        """
        ent_reg = er.async_get(self.hass)
        changes: list[dict[str, Any]] = []
        planned: set[str] = set()
        for proxy in sorted(
            [*self._proxies.values(), *self._calculations.values()],
            key=lambda p: p["name"].lower(),
        ):
            current = self.proxy_entity_id(proxy)
            reg_entry = ent_reg.async_get(current) if current else None
            if reg_entry is None:
                continue
            new = self._format_entity_id(
                proxy, reg_entry.name or proxy["name"], reg_entry, planned
            )
            planned.add(new)
            if new != current:
                changes.append(
                    {"id": proxy["id"], "name": proxy["name"], "old": current, "new": new}
                )
        return changes

    async def async_reset_entity_ids(self) -> list[dict[str, Any]]:
        """Rename every proxy to its default entity ID; returns the renames made."""
        done: list[dict[str, Any]] = []
        for change in self.plan_entity_id_reset():
            proxy = self._entity_record(change["id"])
            # An earlier rename can free or take an ID: check again.
            if proxy is None or self.proxy_entity_id(proxy) != change["old"]:
                continue
            try:
                if change["id"] in self._calculations:
                    await self.async_update_calculation(
                        change["id"], entity_id=change["new"]
                    )
                else:
                    await self.async_update_proxy(
                        change["id"], entity_id=change["new"]
                    )
            except ValueError:
                continue
            done.append(change)
        return done

    def default_proxy_entity_id(self, proxy_id: str, name: str | None = None) -> str:
        """Return this proxy's default entity ID, from the entity ID format.

        name previews an unsaved proxy name. An ID another entity uses gets a
        _2, _3, ... suffix; the proxy's own current ID counts as free.
        """
        proxy = self._entity_record(proxy_id)
        if not proxy:
            raise ValueError("Unknown proxy_id")
        ent_reg = er.async_get(self.hass)
        current_id = self.proxy_entity_id(proxy)
        reg_entry = ent_reg.async_get(current_id) if current_id else None
        if reg_entry is None:
            raise ValueError(
                "This proxy has no entity ID yet: add its device to "
                "Home Assistant first"
            )
        # A name set on the entity in Home Assistant wins over the proxy's.
        base_name = reg_entry.name or (name or "").strip() or proxy["name"]
        return self._format_entity_id(proxy, base_name, reg_entry)

    def _format_entity_id(
        self,
        proxy: dict[str, Any],
        name: str,
        reg_entry: er.RegistryEntry | None = None,
        reserved: set[str] | None = None,
    ) -> str:
        """Return a free entity ID for a proxy named name, from the format.

        reg_entry is the proxy's own registry entry, whose ID counts as free.
        reserved holds IDs to treat as taken too.
        """
        ent_reg = er.async_get(self.hass)
        domain = proxy["domain"]
        values = self.entity_id_part_values(proxy, reg_entry)
        # A name that is just an entity ID, written as one (e.g. "pz_shl_07"
        # for switch.pz_shl_07), says nothing: leave the Entity part out.
        # A real name like "Kettle" for switch.kettle stays.
        id_like: set[str] = set()
        if source_entity := proxy.get("source_entity"):  # a calculation has none
            id_like.add(source_entity.split(".", 1)[-1])
            id_like.add(source_entity.split(".", 1)[-1].removesuffix(SOURCE_SUFFIX))
        if reg_entry is not None:
            id_like.add(reg_entry.entity_id.split(".", 1)[1])
        clean = name.strip()
        id_name = clean in id_like and any(c == "_" or c.isdigit() for c in clean)
        values["entity"] = None if id_name else name
        if id_name and not any(
            slugify(values.get(p) or "") for p in self._settings["entity_id_format"]
        ):
            values["entity"] = name  # nothing else to build it from
        object_id = format_object_id(
            domain, values, self._settings["entity_id_format"]
        )
        own = reg_entry.entity_id if reg_entry is not None else None

        def in_use(candidate: str) -> bool:
            if reserved and candidate in reserved:
                return True
            if candidate == own:
                return False
            obj = candidate.split(".", 1)[1]
            return (
                ent_reg.async_get(candidate) is not None
                or self.hass.states.get(candidate) is not None
                # A notify proxy's action is named after its entity ID.
                or (domain == "notify" and self.hass.services.has_service(domain, obj))
            )

        return available_entity_id(domain, object_id, in_use)

    def entity_id_part_values(
        self, proxy: dict[str, Any], reg_entry: er.RegistryEntry | None
    ) -> dict[str, str | None]:
        """Return the device, area, floor and parent device parts of a proxy's ID.

        The device is the proxy's virtual device; the area is that device's
        (or the entity's own, without a device); the parent device is the
        parent of the source entity's device, e.g. a socket's power strip.
        """
        dev_reg = dr.async_get(self.hass)
        area_reg = ar.async_get(self.hass)
        device = (
            dev_reg.async_get(reg_entry.device_id)
            if reg_entry is not None and reg_entry.device_id
            else None
        )
        record = self.get_device(proxy.get("virtual_device_id"))
        if device is None and record is not None:
            device = device_by_identifier(dev_reg, (DOMAIN, record["id"]))
        device_name = (
            device_display_name(device) if device is not None
            else record["name"] if record is not None else None
        )
        area_id = (
            (reg_entry.area_id if reg_entry is not None else None)
            or (record.get("pending_area_id") if record is not None else None)
            or (device.area_id if device is not None else None)
        )
        area = area_reg.async_get_area(area_id) if area_id else None
        floor_name = None
        if area is not None and getattr(area, "floor_id", None):
            floor = fr.async_get(self.hass).async_get_floor(area.floor_id)
            floor_name = floor.name if floor is not None else None
        parent_name = None
        source_entity = proxy.get("source_entity")
        source = (
            er.async_get(self.hass).async_get(source_entity) if source_entity else None
        )
        if source is not None and source.device_id:
            source_device = dev_reg.async_get(source.device_id)
            if source_device is not None:
                parent_name = parent_device_name(dev_reg, source_device)
        return {
            "device": device_name,
            "area": area.name if area is not None else None,
            "floor": floor_name,
            "parent_device": parent_name,
        }

    async def async_move_proxy(
        self, proxy_id: str, virtual_device_id: str | None
    ) -> dict[str, Any]:
        """Attach a proxy to another virtual device, or None to unassign it.

        The proxy keeps its unique ID, so its entity ID, history and energy
        total stay; only the Home Assistant device it belongs to changes. The
        entry it leaves is reloaded first so the entity is released, then the
        registry entry is pointed at the new entry and device, then the new
        entry is reloaded to pick it up. Restoring a backup moves calculations
        this way too.
        """
        proxy = self._entity_record(proxy_id)
        if not proxy:
            raise ValueError("Unknown proxy_id")
        virtual_device_id = virtual_device_id or None
        if virtual_device_id is not None and virtual_device_id not in self._devices:
            raise ValueError("Unknown virtual_device_id")
        old_device_id = proxy.get("virtual_device_id") or None
        if old_device_id == virtual_device_id:
            return proxy

        old_entry = self.find_host_entry(old_device_id)
        new_entry = self.find_host_entry(virtual_device_id)
        proxy["virtual_device_id"] = virtual_device_id
        await self.async_save()

        if old_entry is not None:
            await self.hass.config_entries.async_reload(old_entry.entry_id)

        ent_reg = er.async_get(self.hass)
        entity_id = ent_reg.async_get_entity_id(
            proxy["domain"], DOMAIN, f"{proxy_id}_{proxy['domain']}"
        )
        if entity_id and new_entry is not None:
            device = (
                device_by_identifier(
                    dr.async_get(self.hass), (DOMAIN, virtual_device_id)
                )
                if virtual_device_id
                else None
            )
            ent_reg.async_update_entity(
                entity_id,
                config_entry_id=new_entry.entry_id,
                device_id=device.id if device else None,
            )

        if new_entry is not None:
            await self.hass.config_entries.async_reload(new_entry.entry_id)
        return proxy

    def _follow_source_rename(self, old_source: str, new_source: str) -> set[str]:
        """Point proxies that mirror old_source at new_source.

        Returns the entry IDs hosting those proxies (they need a reload).
        """
        moved_entries: set[str] = set()
        if old_source in self._hidden_sources:
            # The registry keeps hidden_by across a rename; so does this store.
            self._hidden_sources.discard(old_source)
            self._hidden_sources.add(new_source)
            self._schedule_save()
        for other in self._proxies.values():
            if other["source_entity"] != old_source:
                continue
            other["source_entity"] = new_source
            other_energy = self.energy.get(other["id"])
            if other_energy is not None:
                other_energy["source_entity"] = new_source
                self.energy.set(other["id"], other_energy)
            other_entry = self.find_host_entry(other.get("virtual_device_id"))
            if other_entry is not None:
                moved_entries.add(other_entry.entry_id)
        return moved_entries

    async def async_delete_proxy(
        self,
        proxy_id: str,
        rename_source: bool = False,
        rename_source_to: str | None = None,
    ) -> dict[str, Any] | None:
        """Remove a proxy definition and reload its virtual device entry.

        rename_source gives the source entity the deleted proxy's entity ID,
        so dashboards and automations that used the proxy follow the source
        (the reverse of taking over the source's ID when creating a proxy).

        rename_source_to instead renames the source to that ID, e.g. to move
        an old device's entity out of the way when a replacement device has
        nothing for this proxy to follow.

        Returns None if the proxy does not exist, else
        {"deleted": True, "source_entity": <the source's ID afterwards>}.
        """
        proxy = self._proxies.get(proxy_id)
        if not proxy:
            return None

        ent_reg = er.async_get(self.hass)
        entity_id = ent_reg.async_get_entity_id(
            proxy["domain"], DOMAIN, f"{proxy_id}_{proxy['domain']}"
        )
        source_entity = proxy["source_entity"]
        new_source_id = (rename_source_to or "").strip().lower() or None
        if rename_source and new_source_id is not None:
            raise ValueError("Choose either rename_source or rename_source_to")
        if rename_source:
            # Check before anything is removed.
            if entity_id is None:
                raise ValueError("The proxy has no entity ID for the source to take")
            if ent_reg.async_get(source_entity) is None:
                raise ValueError(
                    f"{source_entity} cannot be renamed: it has no unique ID, "
                    "so it is not in the entity registry"
                )
            if entity_id.split(".", 1)[0] != source_entity.split(".", 1)[0]:
                raise ValueError("The source and the proxy have different domains")
            new_source_id = entity_id
        elif new_source_id is not None:
            source_domain = source_entity.split(".", 1)[0]
            if not valid_entity_id(new_source_id) or (
                new_source_id.split(".", 1)[0] != source_domain
            ):
                raise ValueError(
                    f"The source's new ID must be a valid '{source_domain}.object_id' "
                    "entity ID"
                )
            if new_source_id == source_entity:
                raise ValueError("The source's new ID must differ from its current ID")
            if ent_reg.async_get(source_entity) is None:
                raise ValueError(
                    f"{source_entity} cannot be renamed: it has no unique ID, "
                    "so it is not in the entity registry"
                )
            # The proxy's own ID is freed by the delete; any other must be unused.
            if new_source_id != entity_id and (
                ent_reg.async_get(new_source_id) is not None
                or self.hass.states.get(new_source_id) is not None
            ):
                raise ValueError(f"{new_source_id} is already in use")

        self._drop_calculation_input(proxy_id)
        del self._proxies[proxy_id]
        self.energy.remove(proxy_id)
        await self.async_save()

        # Reloading the entry does not remove the entity registry entry.
        if entity_id is not None:
            ent_reg.async_remove(entity_id)

        entry = self.find_host_entry(proxy.get("virtual_device_id"))
        if entry is not None:
            await self.hass.config_entries.async_reload(entry.entry_id)

        if new_source_id is not None:
            if new_source_id == entity_id:
                # The proxy's state is removed asynchronously; wait so the
                # source can take the freed entity ID.
                await self._async_wait_state_removed(entity_id)
            self._renaming.add(source_entity)
            try:
                ent_reg.async_update_entity(source_entity, new_entity_id=new_source_id)
            finally:
                self._renaming.discard(source_entity)
            moved_entries = self._follow_source_rename(source_entity, new_source_id)
            await self.async_save()
            for entry_id in moved_entries:
                await self.hass.config_entries.async_reload(entry_id)
            source_entity = new_source_id

        self._unhide_unused_source(source_entity)
        return {"deleted": True, "source_entity": source_entity}

    # ------------------------------------------------------------ calculations

    def _drop_calculation_input(self, proxy_id: str) -> None:
        """Take a proxy that is about to be deleted out of the calculations.

        An energy calculation keeps the counter's last total, so what it has
        counted so far doesn't disappear from the result.
        """
        for calculation in self._calculations.values():
            if proxy_id not in calculation["inputs"]:
                continue
            total = self.energy.get(proxy_id)
            if calculation["device_class"] == ENERGY and total is not None:
                calculation.setdefault("frozen", {})[proxy_id] = {
                    "accumulated": total.get("accumulated"),
                    "unit": total.get("unit"),
                }
            else:
                calculation["inputs"] = [
                    pid for pid in calculation["inputs"] if pid != proxy_id
                ]

    async def async_create_calculation(
        self,
        name: str,
        operation: str,
        inputs: list[str],
        virtual_device_id: str | None,
        entity_id: str | None = None,
    ) -> dict[str, Any]:
        """Add a sensor with the sum or mean of a device's proxies (by ID)."""
        if not virtual_device_id or virtual_device_id not in self._devices:
            raise ValueError("Unknown virtual_device_id")
        clean_name = name.strip()
        if not clean_name:
            raise ValueError("A name is required")
        if operation not in OPERATIONS:
            raise ValueError(f"operation must be one of: {', '.join(OPERATIONS)}")
        ids, device_class, unit = check_inputs(self, inputs, virtual_device_id)
        desired_id = (entity_id or "").strip().lower() or None
        if desired_id is not None:
            self._validate_entity_ids("", "sensor", desired_id, None, None)

        calculation_id = f"calc_{uuid4().hex[:12]}"
        record: dict[str, Any] = {
            "id": calculation_id,
            "name": clean_name,
            "domain": "sensor",
            "operation": operation,
            "inputs": ids,
            "virtual_device_id": virtual_device_id,
            "device_class": device_class,
            "unit": unit,
            "precision": suggested_precision(self, ids, operation),
        }
        if desired_id is None:
            desired_id = self._format_entity_id(record, clean_name)
        self._calculations[calculation_id] = record
        await self.async_save()

        entry = self.find_host_entry(virtual_device_id)
        er.async_get(self.hass).async_get_or_create(
            "sensor",
            DOMAIN,
            f"{calculation_id}_sensor",
            suggested_object_id=desired_id.split(".", 1)[1],
            **({"config_entry": entry} if entry is not None else {}),
        )
        if entry is not None:
            await self.hass.config_entries.async_reload(entry.entry_id)
        return record

    async def async_update_calculation(
        self,
        calculation_id: str,
        *,
        name: str | None = None,
        operation: str | None = None,
        inputs: list[str] | None = None,
        entity_id: str | None = None,
    ) -> dict[str, Any]:
        """Change a calculation; everything is checked before anything changes."""
        record = self._calculations.get(calculation_id)
        if record is None:
            raise ValueError("Unknown calculation")
        updates: dict[str, Any] = {}
        if name is not None:
            if not name.strip():
                raise ValueError("A name is required")
            updates["name"] = name.strip()
        if operation is not None:
            if operation not in OPERATIONS:
                raise ValueError(f"operation must be one of: {', '.join(OPERATIONS)}")
            updates["operation"] = operation
        if inputs is not None and inputs != record["inputs"]:
            updates["inputs"] = check_inputs(
                self, inputs, record.get("virtual_device_id"), record
            )[0]
        updates = {k: v for k, v in updates.items() if v != record[k]}
        if updates.keys() & {"operation", "inputs"}:
            if record["device_class"] == ENERGY:
                raise ValueError(
                    "An energy calculation can't be changed: its total would jump "
                    "and be recorded as consumption. Add a new one instead"
                )
            updates["precision"] = suggested_precision(
                self,
                updates.get("inputs", record["inputs"]),
                updates.get("operation", record["operation"]),
            )
        new_entity_id = entity_id.strip().lower() if entity_id is not None else None
        if new_entity_id is not None:
            current_id = self.proxy_entity_id(record)
            if current_id is None:
                raise ValueError("This calculation has no entity ID yet")
            if new_entity_id == current_id:
                new_entity_id = None
            else:
                self._validate_entity_ids("", "sensor", new_entity_id, None, None)

        if updates:
            record.update(updates)
            await self.async_save()
            entry = self.find_host_entry(record.get("virtual_device_id"))
            if entry is not None:
                await self.hass.config_entries.async_reload(entry.entry_id)
        if new_entity_id is not None:
            await self._async_rename_proxy_entity(record, new_entity_id)
        return record

    async def async_delete_calculation(self, calculation_id: str) -> bool:
        """Delete a calculation and its entity; its inputs are not touched."""
        record = self._calculations.pop(calculation_id, None)
        if record is None:
            return False
        await self.async_save()
        entity_id = self.proxy_entity_id(record)
        if entity_id is not None:
            # Home Assistant removes the entity along with its registry entry.
            er.async_get(self.hass).async_remove(entity_id)
        return True

    def ensure_device_in_registry(
        self, entry: config_entries.ConfigEntry, dev_id: str
    ) -> None:
        """Register the virtual device in Home Assistant's Device Registry."""
        dev = self._devices.get(dev_id)
        if not dev:
            return
        dev_reg = dr.async_get(self.hass)
        device = dev_reg.async_get_or_create(
            config_entry_id=entry.entry_id,
            identifiers={(DOMAIN, dev_id)},
            name=dev["name"],
            manufacturer="Magnolia Proxy",
            model=dev.get("model", "Virtual Device"),
        )
        # The area chosen at creation is applied once; from then on the area
        # set on the device's page in Home Assistant is the one that counts.
        pending_area = dev.pop("pending_area_id", None)
        if pending_area is not None:
            if (
                device.area_id is None
                and ar.async_get(self.hass).async_get_area(pending_area) is not None
            ):
                dev_reg.async_update_device(device.id, area_id=pending_area)
            self.hass.async_create_task(self.async_save())
