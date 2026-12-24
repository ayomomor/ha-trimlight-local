"""Local control of Trimlight Edge controllers."""

from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components import panel_custom, persistent_notification
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from . import websocket
from .const import DATA_VERSION, DOMAIN, PANEL_URL_PATH, SUN_UPDATE_HOUR
from .coordinator import TrimlightCoordinator, contents_notification_id, moved_notification_id, page_store, sun_notification_id
from .holiday_rules import HolidayRules
from .house import HouseView, remove_house
from .repairs import note_reachable
from .sun import SunRules
from .trimlight import TrimlightClient

PLATFORMS = [Platform.CALENDAR, Platform.LIGHT, Platform.NUMBER, Platform.SELECT, Platform.SWITCH, Platform.TIME]
UI_URL = f"/{DOMAIN}/trimlight-panel.js"
UI_FILE = Path(__file__).parent / "frontend" / "trimlight-panel.js"

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

TrimlightConfigEntry = ConfigEntry[TrimlightCoordinator]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the Trimlight page and the data it reads, so installing the integration installs the page too."""
    websocket.async_register(hass)
    hass.http.register_view(HouseView())
    hass.data[DATA_VERSION] = str((await async_get_integration(hass, DOMAIN)).version)
    frontend = UI_FILE.parent
    await hass.http.async_register_static_paths([
        StaticPathConfig(UI_URL, str(UI_FILE), True),
        StaticPathConfig(f"/{DOMAIN}/trimlight-house3d.js", str(frontend / "trimlight-house3d.js"), False),
        StaticPathConfig(f"/{DOMAIN}/three-0.171.0", str(frontend / "three-0.171.0"), True),
    ])
    if "frontend" in hass.config.components:
        # The file is served with long cache headers; a new version query makes browsers fetch an updated one.
        version = hashlib.sha256(await hass.async_add_executor_job(UI_FILE.read_bytes)).hexdigest()[:8]
        module_url = f"{UI_URL}?v={version}"
        await panel_custom.async_register_panel(
            hass, frontend_url_path=PANEL_URL_PATH, webcomponent_name="trimlight-panel", sidebar_title="Trimlight", sidebar_icon="mdi:led-strip-variant", module_url=module_url
        )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: TrimlightConfigEntry) -> bool:
    # Every sync also sets the controller's clock, so use Home Assistant's timezone rather than the host OS's.
    client = TrimlightClient(entry.data[CONF_HOST], clock=dt_util.now)
    coordinator = TrimlightCoordinator(hass, entry, client)
    await coordinator.async_load_stored()
    try:
        await coordinator.async_config_entry_first_refresh()
    except Exception:
        await client.close()
        raise
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(coordinator.async_add_listener(coordinator.keep_copy))
    coordinator.keep_copy()
    entry.async_on_unload(async_track_time_change(hass, coordinator.async_refresh_schedules, hour=SUN_UPDATE_HOUR, minute=0, second=0))
    entry.async_on_unload(coordinator.async_cancel_timers)
    entry.async_create_background_task(hass, coordinator.async_refresh_schedules(), "trimlight_local schedule dates and times")
    coordinator.music.async_start()
    return True


async def async_unload_entry(hass: HomeAssistant, entry: TrimlightConfigEntry) -> bool:
    if unloaded := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        await entry.runtime_data.client.shutdown()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: TrimlightConfigEntry) -> None:
    """Delete what Home Assistant kept for a removed controller: its sun and holiday rules, the page's settings, its house model and its notifications."""
    sun = SunRules.for_entry(hass, entry.entry_id)
    await sun.async_load()
    for key in sun.stopped:
        persistent_notification.async_dismiss(hass, sun_notification_id(entry.entry_id, *key.split(":")))
    persistent_notification.async_dismiss(hass, moved_notification_id(entry.entry_id))
    persistent_notification.async_dismiss(hass, contents_notification_id(entry.entry_id))
    note_reachable(hass, entry.entry_id)
    for store in (sun.store, HolidayRules.for_entry(hass, entry.entry_id).store, page_store(hass, entry.entry_id), Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.backup")):
        await store.async_remove()
    await hass.async_add_executor_job(remove_house, hass, entry.entry_id)
