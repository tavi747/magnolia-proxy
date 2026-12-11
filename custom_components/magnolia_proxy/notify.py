"""Notify platform for Magnolia Proxy."""
from __future__ import annotations

from homeassistant.components.notify import (
    ATTR_MESSAGE,
    ATTR_TITLE,
    NotifyEntity,
    NotifyEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, State, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity_base import BaseProxyEntity, source_features
from .storage import MagnoliaProxyStore


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up all notify proxies attached to this Virtual Device entry."""
    store: MagnoliaProxyStore = hass.data[DOMAIN]["store"]
    async_add_entities(
        ProxyNotify(hass, entry, proxy_def)
        for proxy_def in store.proxies_for_entry(entry)
        if proxy_def["domain"] == "notify"
    )


class ProxyNotify(BaseProxyEntity, NotifyEntity):
    """Proxy entity for the notify domain, forwarding messages to the source.

    A notify entity's state is the time it last sent a message, which Home
    Assistant keeps itself, so the proxy's state is when a message last went
    through the proxy.
    """

    @callback
    def _apply_source_state(self, state: State | None) -> None:
        """Mirror availability and features.

        A notify source stays 'unknown' until it sends its first message, so
        only a missing or unavailable source makes the proxy unavailable.
        """
        self._attr_available = state is not None and state.state != STATE_UNAVAILABLE
        self._attr_is_on = None
        self._attr_supported_features = source_features(state, NotifyEntityFeature)

    async def async_send_message(self, message: str, title: str | None = None) -> None:
        """Send the message through the source notify entity."""
        data = {ATTR_MESSAGE: message}
        if title is not None:
            data[ATTR_TITLE] = title
        await self._async_call_source_service("send_message", **data)
