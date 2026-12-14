"""Default entity IDs of new proxies: the panel's entity ID format setting.

The format is an ordered list of parts, like Home Assistant's own "Entity ID
format for new entities": the proxy's name ("entity"), its device's area,
floor and name, and the source device's parent ("parent_device", e.g. the
power strip of a socket). Parts without a value are left out. A leading
token equal to the domain is dropped, so a proxy named "Switch" on the device
"Living Room Brad 1" gets switch.living_room_brad_1, not
switch.switch_living_room_brad_1. A taken ID gets _2, _3, ... added.

The panel builds the same IDs in JavaScript for its previews; keep the two in
step.
"""
from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

from homeassistant.util import slugify

ID_PARTS: tuple[str, ...] = ("entity", "area", "device", "floor", "parent_device")
# What new proxies got before the format could be chosen: name, then device.
DEFAULT_ENTITY_ID_FORMAT: list[str] = ["entity", "device"]
DEFAULT_SETTINGS: dict[str, Any] = {"entity_id_format": DEFAULT_ENTITY_ID_FORMAT}


def clean_settings(data: Mapping[str, Any], current: Mapping[str, Any]) -> dict[str, Any]:
    """Return the settings with the fields given in data changed.

    entity_id_format: the parts of a new proxy's entity ID, in order, each
    once; at least "entity".
    Raises ValueError on a bad value.
    """
    result = {
        **DEFAULT_SETTINGS,
        **{k: v for k, v in current.items() if k in DEFAULT_SETTINGS},
    }
    result["entity_id_format"] = list(result["entity_id_format"])
    if "entity_id_format" in data:
        fmt = data["entity_id_format"]
        if not isinstance(fmt, list) or not all(isinstance(p, str) for p in fmt):
            raise ValueError("'entity_id_format' must be a list of parts")
        if unknown := [p for p in fmt if p not in ID_PARTS]:
            raise ValueError(f"Unknown entity ID part: {unknown[0]}")
        if len(set(fmt)) != len(fmt):
            raise ValueError("Each entity ID part can be used once")
        if "entity" not in fmt:
            raise ValueError("The entity ID format needs the Entity part")
        result["entity_id_format"] = list(fmt)
    return result


def format_object_id(
    domain: str, values: Mapping[str, str | None], fmt: list[str]
) -> str:
    """Return the object ID (the part after the dot) the format gives.

    values holds each part's text, e.g. {"entity": "Desk", "device": "Office"}.
    A first token equal to the domain is dropped, unless nothing else is left.
    """
    obj = "_".join(
        s for s in (slugify(values.get(part) or "") for part in fmt) if s
    )
    if obj.startswith(f"{domain}_"):
        obj = obj[len(domain) + 1 :]
    return obj or domain


def available_entity_id(
    domain: str, object_id: str, in_use: Callable[[str], bool]
) -> str:
    """Return domain.object_id, or with _2, _3, ... added if it is in use."""
    candidate = f"{domain}.{object_id}"
    n = 2
    while in_use(candidate):
        candidate = f"{domain}.{object_id}_{n}"
        n += 1
    return candidate
