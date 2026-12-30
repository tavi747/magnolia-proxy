"""The sensor entity that shows a calculation's result."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.event import async_track_state_change_event

from .calculations import ENERGY, OPERATION_MEAN, calculate
from .const import DOMAIN
from .storage import MagnoliaProxyStore


class CalculatedSensor(SensorEntity):
    """Sum or average of a virtual device's proxies of the same kind."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, store: MagnoliaProxyStore, calculation: dict[str, Any]) -> None:
        """Initialize the sensor from its stored calculation."""
        self._store = store
        self._calculation = calculation
        self._attr_name = calculation["name"]
        self._attr_unique_id = f"{calculation['id']}_sensor"
        if vdev_id := calculation.get("virtual_device_id"):
            self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, vdev_id)})
        self._attr_device_class = SensorDeviceClass(calculation["device_class"])
        self._attr_native_unit_of_measurement = calculation["unit"]
        # An energy total can go down (a counter restarted at 0), so it is a
        # plain total: a drop must not be taken for a meter reset.
        self._attr_state_class = (
            SensorStateClass.TOTAL
            if calculation["device_class"] == ENERGY
            else SensorStateClass.MEASUREMENT
        )
        self._attr_suggested_display_precision = calculation.get("precision")
        self._attr_available = False
        # Proxy ID -> entity ID of the inputs that are registered.
        self._entity_ids: dict[str, str] = {}
        self._unsub_inputs: CALLBACK_TYPE | None = None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Show what the value is made of."""
        return {
            "operation": (
                "average"
                if self._calculation["operation"] == OPERATION_MEAN
                else "sum"
            ),
            "input_entities": list(self._entity_ids.values()),
        }

    @callback
    def _update_value(self) -> None:
        value = calculate(self._store, self._calculation, self._entity_ids.get)
        self._attr_available = value is not None
        self._attr_native_value = value

    @callback
    def _follow_inputs(self) -> bool:
        """Track the inputs under their current entity IDs; True if they changed."""
        ent_reg = er.async_get(self.hass)
        entity_ids = {
            pid: entity_id
            for pid in self._calculation["inputs"]
            if (
                entity_id := ent_reg.async_get_entity_id(
                    "sensor", DOMAIN, f"{pid}_sensor"
                )
            )
        }
        if entity_ids == self._entity_ids:
            return False
        self._stop_following_inputs()
        self._entity_ids = entity_ids
        if entity_ids:
            self._unsub_inputs = async_track_state_change_event(
                self.hass, list(entity_ids.values()), self._async_input_changed
            )
        return True

    @callback
    def _stop_following_inputs(self) -> None:
        if self._unsub_inputs is not None:
            self._unsub_inputs()
            self._unsub_inputs = None
        self._entity_ids = {}

    @callback
    def _async_input_changed(self, _event: Event[EventStateChangedData]) -> None:
        self._update_value()
        self.async_write_ha_state()

    @callback
    def _async_inputs_registry_updated(
        self, _event: Event[er.EventEntityRegistryUpdatedData]
    ) -> None:
        """Follow inputs that are added, renamed or removed."""
        if self._follow_inputs():
            self._update_value()
            self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        """Start following the inputs."""
        await super().async_added_to_hass()
        self._follow_inputs()
        self._update_value()
        self.async_on_remove(self._stop_following_inputs)
        self.async_on_remove(
            self.hass.bus.async_listen(
                er.EVENT_ENTITY_REGISTRY_UPDATED, self._async_inputs_registry_updated
            )
        )
