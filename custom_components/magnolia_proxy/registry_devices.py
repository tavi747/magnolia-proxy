"""Device registry access that also covers child devices.

Home Assistant 2026.10 added child devices: lightweight parts of a parent device,
such as each socket of a power strip ("Part of <parent>" in the UI). They live
apart from the main devices (DeviceRegistry.child_devices), have no manufacturer
or model of their own, and are renamed with async_update_child_device. Older
Home Assistant versions have none of this, so every access is guarded.
"""
from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from homeassistant.helpers import device_registry as dr


def all_devices(dev_reg: dr.DeviceRegistry) -> list[Any]:
    """Return every main device and child device in the registry."""
    devices = dev_reg.devices
    # Before 2026.10 `devices` is a mapping of ID to entry; since then it is a
    # view to iterate, and using it as a mapping is deprecated.
    main = list(devices.values()) if isinstance(devices, Mapping) else list(devices)
    return main + list(getattr(dev_reg, "child_devices", ()))


def device_by_identifier(
    dev_reg: dr.DeviceRegistry, identifier: tuple[str, str]
) -> dr.DeviceEntry | None:
    """Return the main device with an identifier, whichever config entry owns it."""
    # async_get_device(identifiers=...) is deprecated since 2026.10, which added
    # async_get_devices.
    if hasattr(dev_reg, "async_get_devices"):
        devices = dev_reg.async_get_devices(identifiers={identifier})
        return devices[0] if devices else None
    return dev_reg.async_get_device(identifiers={identifier})


def device_display_name(device: Any) -> str:
    """Return the name Home Assistant shows for a device."""
    return device.name_by_user or device.name or device.id


def parent_device(dev_reg: dr.DeviceRegistry, device: Any) -> Any | None:
    """Return a child device's parent device, or None for a main device."""
    parent_id = getattr(device, "parent_device_id", None)
    return dev_reg.async_get(parent_id) if parent_id else None


def parent_device_name(dev_reg: dr.DeviceRegistry, device: Any) -> str | None:
    """Return the name of a device's parent: the main device of a child device,
    or else the device it connects through (via_device), if any.

    This is the "Parent device" part of an entity ID format.
    """
    parent = parent_device(dev_reg, device)
    if parent is None and getattr(device, "via_device_id", None):
        parent = dev_reg.async_get(device.via_device_id)
    return device_display_name(parent) if parent is not None else None


def device_hardware(dev_reg: dr.DeviceRegistry, device: Any) -> Any:
    """Return the device that holds manufacturer and model: a child's parent."""
    return parent_device(dev_reg, device) or device


def effective_area_id(dev_reg: dr.DeviceRegistry, device: Any) -> str | None:
    """Return a device's area; a child device without one has its parent's."""
    if device.area_id is not None:
        return device.area_id
    parent = parent_device(dev_reg, device)
    return parent.area_id if parent is not None else None


def update_device_name_by_user(
    dev_reg: dr.DeviceRegistry, device: Any, name_by_user: str | None
) -> None:
    """Set the name a user gave a device, child devices included."""
    if getattr(device, "parent_device_id", None):
        dev_reg.async_update_child_device(device.id, name_by_user=name_by_user)
    else:
        dev_reg.async_update_device(device.id, name_by_user=name_by_user)
