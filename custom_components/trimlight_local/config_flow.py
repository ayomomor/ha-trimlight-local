from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant

from .const import CONF_CHECK_CONTENTS, CONF_DEVICE_CODE, DOMAIN
from .trimlight import ControllerBusy, DiscoveredDevice, TrimlightClient, TrimlightError, discover

_LOGGER = logging.getLogger(__name__)


class TrimlightConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    def __init__(self) -> None:
        self._discovered: dict[str, DiscoveredDevice] | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if self._discovered is None:
            try:
                self._discovered = {d.host: d for d in await discover(timeout=2.0)}
            except OSError as err:
                _LOGGER.debug("Discovery failed: %r", err)
                self._discovered = {}
        errors: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            device = self._discovered.get(host)
            if device is not None and device.device_code:
                for entry in self._async_current_entries():
                    if entry.data.get(CONF_DEVICE_CODE) == device.device_code:
                        self.hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_HOST: host})
                        return self.async_abort(reason="already_configured")
            await self.async_set_unique_id(host)
            self._abort_if_unique_id_configured()
            if address_in_use(self.hass, host):
                return self.async_abort(reason="already_configured")
            client = TrimlightClient(host)
            try:
                await client.connect()
            except ControllerBusy:
                errors["base"] = "busy"
            except TrimlightError as err:
                _LOGGER.debug("Cannot connect to %s: %s", host, err)
                errors["base"] = "cannot_connect"
            else:
                data = {CONF_HOST: host, **({CONF_DEVICE_CODE: device.device_code} if device and device.device_code else {})}
                return self.async_create_entry(title=device.name if device and device.name else "Trimlight", data=data)
            finally:
                await client.close()

        configured = {entry.unique_id for entry in self._async_current_entries()} | {entry.data.get(CONF_HOST) for entry in self._async_current_entries()}
        unconfigured = [d for d in self._discovered.values() if d.host not in configured]
        found = ", ".join(f"{d.name} ({d.host})" for d in unconfigured) or "none"
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(vol.Schema({vol.Required(CONF_HOST): str}), user_input or {}),
            errors=errors,
            description_placeholders={"found": found},
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Use the controller at a new address: the same controller moved, or a replacement took its place."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            if address_in_use(self.hass, host, entry.entry_id):
                return self.async_abort(reason="already_configured")
            if error := await try_address(host):
                errors["base"] = error
            else:
                # The entry's unique id stays as it is: the entities' and the device's ids are built from it.
                return self.async_update_reload_and_abort(entry, data=await new_address_data(entry, host))
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(vol.Schema({vol.Required(CONF_HOST): str}), user_input or {CONF_HOST: entry.data.get(CONF_HOST, "")}),
            errors=errors,
        )


def address_in_use(hass: HomeAssistant, host: str, entry_id: str | None = None) -> bool:
    """Another Trimlight entry already uses this address, or was first set up with it."""
    return any(other.entry_id != entry_id and host in (other.unique_id, other.data.get(CONF_HOST)) for other in hass.config_entries.async_entries(DOMAIN))


async def try_address(host: str) -> str | None:
    """Connect to a controller once: None when it answered, otherwise the form's error key."""
    client = TrimlightClient(host)
    try:
        await client.connect()
    except ControllerBusy:
        return "busy"
    except TrimlightError as err:
        _LOGGER.debug("Cannot connect to %s: %s", host, err)
        return "cannot_connect"
    finally:
        await client.close()
    return None


async def new_address_data(entry: ConfigEntry, host: str) -> dict[str, Any]:
    """The entry's data with a new address. A different address may be a different controller, so its setup is checked first."""
    data = dict(entry.data)
    if host == entry.data.get(CONF_HOST):
        return data
    try:
        found = {d.host: d for d in await discover(timeout=2.0, broadcast=host)}
    except OSError:
        found = {}
    data.pop(CONF_DEVICE_CODE, None)
    if (device := found.get(host)) is not None and device.device_code:
        data[CONF_DEVICE_CODE] = device.device_code
    data.update({CONF_HOST: host, CONF_CHECK_CONTENTS: True})
    return data
