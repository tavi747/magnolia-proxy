"""Notify platform for Magnolia Proxy.

A notify proxy is a notify entity (used with notify.send_message) and also
registers its own notify action named after its entity ID, e.g.
notify.<proxy>, like an old-style notifier (notify.mobile_app_<phone>). That
action takes message, title, target and data.

The source is either a notify entity or an old-style notifier action. Only an
old-style source receives target and data; notify entities take a message and
a title only.
"""
from __future__ import annotations

import logging
from typing import Any

from homeassistant.components.notify import (
    ATTR_DATA,
    ATTR_MESSAGE,
    ATTR_TARGET,
    ATTR_TITLE,
    NOTIFY_SERVICE_SCHEMA,
    NotifyEntity,
    NotifyEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    EVENT_SERVICE_REGISTERED,
    EVENT_SERVICE_REMOVED,
    STATE_UNAVAILABLE,
)
from homeassistant.core import Event, HomeAssistant, ServiceCall, State, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.service import async_set_service_schema

from .const import DOMAIN
from .entity_base import BaseProxyEntity, source_features
from .storage import MagnoliaProxyStore, legacy_notify_action, proxy_notify_actions

_LOGGER = logging.getLogger(__name__)

NOTIFY = "notify"

ACTION_FIELDS: dict[str, Any] = {
    ATTR_MESSAGE: {
        "name": "Message",
        "description": "Message body of the notification.",
        "required": True,
        "example": "The garage door has been open for 10 minutes.",
        "selector": {"text": {}},
    },
    ATTR_TITLE: {
        "name": "Title",
        "description": "Title for your notification.",
        "example": "Your Garage Door Friend",
        "selector": {"text": {}},
    },
    ATTR_TARGET: {
        "name": "Target",
        "description": (
            "Some integrations allow you to specify the targets that receive the "
            "notification. Only passed on to an old-style notifier source."
        ),
        "example": "platform specific",
        "selector": {"object": {}},
    },
    ATTR_DATA: {
        "name": "Data",
        "description": (
            "Some integrations provide extended functionality, e.g. actionable "
            "notifications for the mobile app. Only passed on to an old-style "
            "notifier source."
        ),
        "example": "platform specific",
        "selector": {"object": {}},
    },
}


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
        if proxy_def["domain"] == NOTIFY
    )


def _text(value: Any) -> Any:
    """Render a template value (older notify schemas), or return it as is."""
    render = getattr(value, "async_render", None)
    return render(parse_result=False) if render is not None else value


class ProxyNotify(BaseProxyEntity, NotifyEntity):
    """Proxy entity for the notify domain, forwarding messages to the source.

    A notify entity's state is the time it last sent a message, which Home
    Assistant keeps itself, so the proxy's state is when a message last went
    through the proxy (by notify.send_message or by its own action).
    """

    _action: str | None = None

    def _legacy_source(self) -> str | None:
        """Return the source's action name if it is an old-style notifier."""
        return legacy_notify_action(self.hass, self._source_entity)

    @callback
    def _apply_source_state(self, state: State | None) -> None:
        """Mirror availability and features.

        A notify entity stays 'unknown' until it sends its first message, so
        only a missing or unavailable source makes the proxy unavailable. An
        old-style notifier has no state: it is available while its action
        exists, and always takes a title.
        """
        self._attr_is_on = None
        if state is None and self._legacy_source() is not None:
            self._attr_available = True
            self._attr_supported_features = NotifyEntityFeature.TITLE
            return
        self._attr_available = state is not None and state.state != STATE_UNAVAILABLE
        self._attr_supported_features = source_features(state, NotifyEntityFeature)

    async def async_added_to_hass(self) -> None:
        """Track the source's action and register the proxy's own action."""
        await super().async_added_to_hass()
        if self._source_entity:
            source_action = self._source_entity.partition(".")[2]

            @callback
            def _service_changed(event: Event) -> None:
                if (
                    event.data.get("domain") == NOTIFY
                    and event.data.get("service") == source_action
                ):
                    self._apply_source_state(self.hass.states.get(self._source_entity))
                    self.async_write_ha_state()

            for event_type in (EVENT_SERVICE_REGISTERED, EVENT_SERVICE_REMOVED):
                self.async_on_remove(
                    self.hass.bus.async_listen(event_type, _service_changed)
                )
        self._register_action()
        self.async_on_remove(self._unregister_action)

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Move the proxy's action to its new entity ID."""
        super().async_entity_id_changed(old_entity_id)
        self._unregister_action()
        self._register_action()

    @callback
    def _register_action(self) -> None:
        """Register notify.<object_id> forwarding to the source."""
        name = self.entity_id.partition(".")[2]
        if self.hass.services.has_service(NOTIFY, name):
            _LOGGER.warning(
                "Not registering action notify.%s for %s: an action with that "
                "name already exists",
                name,
                self.entity_id,
            )
            return
        self.hass.services.async_register(
            NOTIFY, name, self._async_handle_action, schema=NOTIFY_SERVICE_SCHEMA
        )
        async_set_service_schema(
            self.hass,
            NOTIFY,
            name,
            {
                "name": f"Send a notification via {name}",
                "description": (
                    f"Sends a notification through the Magnolia Proxy "
                    f"{self.entity_id} to its source."
                ),
                "fields": ACTION_FIELDS,
            },
        )
        proxy_notify_actions(self.hass).add(name)
        self._action = name

    @callback
    def _unregister_action(self) -> None:
        """Remove the proxy's action, if it registered one."""
        if self._action is None:
            return
        proxy_notify_actions(self.hass).discard(self._action)
        self.hass.services.async_remove(NOTIFY, self._action)
        self._action = None

    async def _async_handle_action(self, call: ServiceCall) -> None:
        """Handle notify.<proxy>: forward everything and record the message."""
        self.async_set_context(call.context)
        await self._async_forward(
            _text(call.data[ATTR_MESSAGE]),
            title=_text(call.data.get(ATTR_TITLE)),
            target=call.data.get(ATTR_TARGET),
            data=call.data.get(ATTR_DATA),
        )
        self._async_record_notification()

    async def async_send_message(self, message: str, title: str | None = None) -> None:
        """Handle notify.send_message on the proxy entity."""
        await self._async_forward(message, title=title)

    async def _async_forward(
        self,
        message: str,
        *,
        title: str | None = None,
        target: Any = None,
        data: dict[str, Any] | None = None,
    ) -> None:
        """Send the message through the source."""
        payload: dict[str, Any] = {ATTR_MESSAGE: message}
        if title:
            payload[ATTR_TITLE] = title
        if (action := self._legacy_source()) is not None:
            if target:
                payload[ATTR_TARGET] = target
            if data:
                payload[ATTR_DATA] = data
            await self.hass.services.async_call(
                NOTIFY, action, payload, blocking=True, context=self._context
            )
            return
        # A notify entity takes only a message and a title.
        await self._async_call_source_service("send_message", **payload)
