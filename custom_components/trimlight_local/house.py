"""The owner's own house for the page's 3D preview: one .glb model per controller, in the integration's folder in Home Assistant's config folder."""

from __future__ import annotations

import json
from http import HTTPStatus
from pathlib import Path
from typing import Any

from aiohttp import web
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.components.http.decorators import require_admin
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .const import DOMAIN

HOUSE_MAX_BYTES = 50 * 1024 * 1024
CHUNK_BYTES = 1 << 16


def _paths(hass: HomeAssistant, entry_id: str) -> tuple[Path, Path]:
    folder = Path(hass.config.path(DOMAIN))
    return folder / f"house-{entry_id}.glb", folder / f"house-{entry_id}.json"


def entry_id_of(hass: HomeAssistant, entity_id: str) -> str | None:
    """The config entry of a Trimlight light, set up or not."""
    entity = er.async_get(hass).async_get(entity_id)
    return entity.config_entry_id if entity is not None and entity.platform == DOMAIN else None


def house_info(hass: HomeAssistant, entry_id: str) -> dict[str, Any] | None:
    """The uploaded model's file name, upload time and size, or None for the plain house. Reads files: run it in the executor."""
    model, info = _paths(hass, entry_id)
    if not model.is_file():
        return None
    try:
        meta = json.loads(info.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        meta = {}
    size = model.stat().st_size
    uploaded = meta.get("uploaded") or dt_util.utc_from_timestamp(model.stat().st_mtime).isoformat()
    return {"name": str(meta.get("name") or model.name), "uploaded": uploaded, "size": size}


def remove_house(hass: HomeAssistant, entry_id: str) -> None:
    """Go back to the plain house. Deletes files: run it in the executor."""
    for path in _paths(hass, entry_id):
        path.unlink(missing_ok=True)


def _save(hass: HomeAssistant, entry_id: str, data: bytes, name: str) -> dict[str, Any] | None:
    model, info = _paths(hass, entry_id)
    model.parent.mkdir(exist_ok=True)
    partial = model.with_suffix(".part")
    partial.write_bytes(data)
    partial.replace(model)
    info.write_text(json.dumps({"name": name, "uploaded": dt_util.utcnow().isoformat()}), encoding="utf-8")
    return house_info(hass, entry_id)


def is_glb(data: bytes | bytearray) -> bool:
    """A binary glTF 2.0 file: the magic word, version 2 and a length that matches."""
    return len(data) >= 12 and data[:4] == b"glTF" and int.from_bytes(data[4:8], "little") == 2 and int.from_bytes(data[8:12], "little") == len(data)


class HouseView(HomeAssistantView):
    """The model of the controller whose light is in the address: anyone signed in can read it, administrators can change it."""

    url = f"/api/{DOMAIN}/house/{{entity_id}}"
    name = f"api:{DOMAIN}:house"

    async def get(self, request: web.Request, entity_id: str) -> web.StreamResponse:
        hass = request.app[KEY_HASS]
        if (entry_id := entry_id_of(hass, entity_id)) is None:
            return self.json_message(f"{entity_id} is not a Trimlight light", HTTPStatus.NOT_FOUND)
        model, _ = _paths(hass, entry_id)
        if not await hass.async_add_executor_job(model.is_file):
            return self.json_message("No model has been uploaded", HTTPStatus.NOT_FOUND)
        return web.FileResponse(model, headers={"Content-Type": "model/gltf-binary", "Cache-Control": "no-cache"})

    @require_admin
    async def post(self, request: web.Request, entity_id: str) -> web.Response:
        hass = request.app[KEY_HASS]
        if (entry_id := entry_id_of(hass, entity_id)) is None:
            return self.json_message(f"{entity_id} is not a Trimlight light", HTTPStatus.NOT_FOUND)
        data = bytearray()
        # Read as a stream: Home Assistant's 16 MB limit only applies to bodies read in one go.
        async for chunk in request.content.iter_chunked(CHUNK_BYTES):
            data += chunk
            if len(data) > HOUSE_MAX_BYTES:
                return self.json_message("The model is larger than 50 MB", HTTPStatus.REQUEST_ENTITY_TOO_LARGE)
        if not is_glb(data):
            return self.json_message("This file isn't a .glb 3D model", HTTPStatus.BAD_REQUEST)
        name = Path(request.query.get("name", "")).name[:120] or "house.glb"
        return self.json(await hass.async_add_executor_job(_save, hass, entry_id, bytes(data), name))

    @require_admin
    async def delete(self, request: web.Request, entity_id: str) -> web.Response:
        hass = request.app[KEY_HASS]
        if (entry_id := entry_id_of(hass, entity_id)) is None:
            return self.json_message(f"{entity_id} is not a Trimlight light", HTTPStatus.NOT_FOUND)
        await hass.async_add_executor_job(remove_house, hass, entry_id)
        return self.json({})
