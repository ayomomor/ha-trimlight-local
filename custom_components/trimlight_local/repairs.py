"""A controller Home Assistant can't reach for a while gets a repair whose fix changes its address."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import voluptuous as vol
from homeassistant.components.repairs import RepairsFlow
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util

from .config_flow import address_in_use, new_address_data, try_address
from .const import DOMAIN

DATA_UNREACHABLE = f"{DOMAIN}_unreachable"
REPAIR_AFTER = timedelta(minutes=10)


def repair_id(entry_id: str) -> str:
    return f"unreachable_{entry_id}"


def unreachable_since(hass: HomeAssistant, entry_id: str) -> datetime | None:
    return hass.data.get(DATA_UNREACHABLE, {}).get(entry_id)


def has_repair(hass: HomeAssistant, entry_id: str) -> bool:
    return ir.async_get(hass).async_get_issue(DOMAIN, repair_id(entry_id)) is not None


def note_unreachable(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """The controller didn't answer; after REPAIR_AFTER of that, Settings shows a repair."""
    since = hass.data.setdefault(DATA_UNREACHABLE, {}).setdefault(entry.entry_id, dt_util.utcnow())
    if dt_util.utcnow() - since >= REPAIR_AFTER and not has_repair(hass, entry.entry_id):
        ir.async_create_issue(
            hass,
            DOMAIN,
            repair_id(entry.entry_id),
            is_fixable=True,
            severity=ir.IssueSeverity.WARNING,
            translation_key="unreachable",
            translation_placeholders={"name": entry.title, "host": entry.data.get(CONF_HOST, "")},
            data={"entry_id": entry.entry_id},
        )


def note_reachable(hass: HomeAssistant, entry_id: str) -> None:
    if hass.data.get(DATA_UNREACHABLE, {}).pop(entry_id, None) is not None or has_repair(hass, entry_id):
        ir.async_delete_issue(hass, DOMAIN, repair_id(entry_id))


class ChangeAddressFlow(RepairsFlow):
    """The repair's fix: the controller's new address."""

    def __init__(self, entry_id: str) -> None:
        self._entry_id = entry_id

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return await self.async_step_address()

    async def async_step_address(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        if entry is None:
            return self.async_abort(reason="entry_removed")
        errors: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            if address_in_use(self.hass, host, entry.entry_id):
                errors["base"] = "already_configured"
            elif error := await try_address(host):
                errors["base"] = error
            else:
                self.hass.config_entries.async_update_entry(entry, data=await new_address_data(entry, host))
                note_reachable(self.hass, entry.entry_id)
                self.hass.config_entries.async_schedule_reload(entry.entry_id)
                return self.async_create_entry(data={})
        return self.async_show_form(
            step_id="address",
            data_schema=vol.Schema({vol.Required(CONF_HOST, default=entry.data.get(CONF_HOST, "")): str}),
            errors=errors,
            description_placeholders={"name": entry.title, "host": entry.data.get(CONF_HOST, "")},
        )


async def async_create_fix_flow(hass: HomeAssistant, issue_id: str, data: dict[str, Any] | None) -> RepairsFlow:
    return ChangeAddressFlow(str((data or {})["entry_id"]))
