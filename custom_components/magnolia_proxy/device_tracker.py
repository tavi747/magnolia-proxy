"""Device tracker platform for Magnolia Proxy."""
from __future__ import annotations

from typing import Any

from homeassistant.components.device_tracker import SourceType, TrackerEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_GPS_ACCURACY,
    ATTR_LATITUDE,
    ATTR_LONGITUDE,
    STATE_HOME,
    STATE_NOT_HOME,
)
from homeassistant.core import HomeAssistant, State, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity_base import BaseProxyEntity
from .storage import MagnoliaProxyStore

ATTR_IN_ZONES = "in_zones"
ATTR_SOURCE_TYPE = "source_type"
ZONE_HOME = "zone.home"

# Home Assistant 2026.x sets a tracker's state from the zones it is in; older
# versions take a location name instead (deprecated since in_zones arrived).
HAS_IN_ZONES = hasattr(TrackerEntity, "in_zones")


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up all device tracker proxies attached to this Virtual Device entry."""
    store: MagnoliaProxyStore = hass.data[DOMAIN]["store"]
    async_add_entities(
        ProxyDeviceTracker(hass, entry, proxy_def)
        for proxy_def in store.proxies_for_entry(entry)
        if proxy_def["domain"] == "device_tracker"
    )


def _number(attrs: dict[str, Any], key: str) -> float | None:
    """Return a numeric attribute, or None."""
    raw = attrs.get(key)
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        return None
    return float(raw)


class ProxyDeviceTracker(BaseProxyEntity, TrackerEntity):
    """Read-only proxy mirroring a device tracker's zone and GPS location.

    Works for GPS trackers and for router/Bluetooth trackers alike: the proxy
    takes the zones the source is in, so its state (home, not_home or a zone
    name) follows the source's, and its coordinates when the source has them.
    """

    def _source_zones(self, state: State) -> list[str]:
        """Return the zone entity ids the source is in."""
        zones = state.attributes.get(ATTR_IN_ZONES)
        if isinstance(zones, list) and zones:
            return [z for z in zones if isinstance(z, str)]
        # Trackers that do not report zones: derive them from the state.
        if state.state == STATE_HOME:
            return [ZONE_HOME]
        if state.state == STATE_NOT_HOME:
            return []
        return [
            z.entity_id
            for z in self.hass.states.async_all("zone")
            if z.name == state.state
        ][:1]

    @callback
    def _apply_source_state(self, state: State | None) -> None:
        """Mirror zones, coordinates and source type."""
        super()._apply_source_state(state)
        self._attr_is_on = None
        attrs = state.attributes if state and self._attr_available else {}

        lat, lon = _number(attrs, ATTR_LATITUDE), _number(attrs, ATTR_LONGITUDE)
        has_gps = lat is not None and lon is not None
        self._attr_latitude = lat if has_gps else None
        self._attr_longitude = lon if has_gps else None
        self._attr_location_accuracy = (
            _number(attrs, ATTR_GPS_ACCURACY) or 0 if has_gps else 0
        )

        raw_type = attrs.get(ATTR_SOURCE_TYPE)
        self._attr_source_type = (
            SourceType(raw_type)
            if raw_type in SourceType._value2member_map_
            else SourceType.GPS
        )

        if state is None or not self._attr_available:
            self._attr_in_zones = None
            self._attr_location_name = None
        elif HAS_IN_ZONES:
            self._attr_in_zones = self._source_zones(state)
        else:
            self._attr_location_name = state.state
