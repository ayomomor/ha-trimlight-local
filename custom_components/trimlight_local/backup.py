"""Copies of a controller's setup and of Home Assistant's Trimlight settings: kept, downloaded, and copied onto a controller."""

from __future__ import annotations

from datetime import time
from typing import Any

from homeassistant.exceptions import ServiceValidationError

from .const import COMBINED_EFFECT_NAME, PATTERN_MODES, REPEATS
from .effects import BUILTIN_EFFECTS
from .trimlight import (
    CATEGORY_BUILTIN,
    CATEGORY_CUSTOM,
    COMBINED_EFFECT_ID,
    CalendarSchedule,
    CombinedEffect,
    DailySchedule,
    LibraryEffect,
    Overlay,
    OverlayKind,
    SyncState,
    decode_segments,
    encode_segments,
)

FORMAT = "trimlight_local backup"
VERSION = 1
_CLOCK = "%H:%M"
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def controller_copy(data: SyncState) -> dict[str, Any]:
    """What a backup keeps of a controller's memory."""
    mask = data.port_mask
    return {
        "effects": [
            {"id": e.id, "name": e.name, "category": e.category, "mode": e.mode, "speed": e.speed, "brightness": e.brightness, "segments": e.segments.hex(), "pixel_len": e.pixel_len, "reverse": e.reverse}
            for e in data.library
        ],
        "overlays": [{"kind": int(o.kind), "effect_id": o.effect_id} for o in data.overlays],
        "combined": None if data.combined is None else {"effect_ids": list(data.combined.effect_ids), "interval": data.combined.interval},
        "calendar": [{"id": s.id, "effect_id": s.effect_id, "start": list(s.start), "end": list(s.end), "on": s.on_time.strftime(_CLOCK), "off": s.off_time.strftime(_CLOCK)} for s in data.calendar],
        "daily": [{"enabled": d.enabled, "effect_id": d.effect_id, "repeat": d.repeat, "on": d.on_time.strftime(_CLOCK), "off": d.off_time.strftime(_CLOCK)} for d in data.daily],
        "led": {
            "ic_type": data.ic_type,
            "channel_order": data.channel_order,
            "ports": [[start, end, None if mask is None else bool(mask >> i & 1)] for i, (start, end) in enumerate(data.ports)],
        },
    }


def look_key(effect: LibraryEffect) -> tuple:
    """What an effect looks like, leaving out bytes the lights don't show, such as the filler in unused colour slots."""
    if effect.category == CATEGORY_CUSTOM:
        colors = tuple((dots, rgb if rgb is not None and rgb != (0, 0, 0) else None) for dots, rgb in decode_segments(effect.segments))
        return (effect.category, effect.mode, effect.speed, effect.brightness, colors)
    return (effect.category, effect.mode, effect.speed, effect.brightness, effect.pixel_len, effect.reverse)


def library_of(copy: dict[str, Any]) -> list[LibraryEffect]:
    return [
        LibraryEffect(int(e["id"]), str(e["name"]), int(e["category"]), int(e["mode"]), int(e["speed"]), int(e["brightness"]), bytes.fromhex(e.get("segments", "")), int(e.get("pixel_len", 0)), bool(e.get("reverse", False)))
        for e in copy.get("effects", [])
    ]


def calendar_of(copy: dict[str, Any]) -> list[CalendarSchedule]:
    return [
        CalendarSchedule(int(s["id"]), int(s["effect_id"]), (int(s["start"][0]), int(s["start"][1])), (int(s["end"][0]), int(s["end"][1])), time.fromisoformat(s["on"]), time.fromisoformat(s["off"]))
        for s in copy.get("calendar", [])
    ]


def daily_of(copy: dict[str, Any]) -> list[DailySchedule]:
    return [DailySchedule(bool(d["enabled"]), int(d["effect_id"]), int(d["repeat"]), time.fromisoformat(d["on"]), time.fromisoformat(d["off"])) for d in copy.get("daily", [])]


def combined_of(copy: dict[str, Any]) -> CombinedEffect | None:
    combined = copy.get("combined")
    return None if combined is None else CombinedEffect(tuple(int(i) for i in combined["effect_ids"]), int(combined["interval"]))


def overlays_of(copy: dict[str, Any]) -> list[Overlay]:
    return [Overlay(OverlayKind(int(o["kind"])), int(o["effect_id"])) for o in copy.get("overlays", [])]


def led_of(copy: dict[str, Any]) -> tuple[int | None, int | None, tuple[tuple[int, int, bool], ...]]:
    led = copy.get("led") or {}
    ports = tuple((int(start), int(end), True if enabled is None else bool(enabled)) for start, end, enabled in led.get("ports", []))
    return led.get("ic_type"), led.get("channel_order"), ports


def from_page_state(page: dict[str, Any]) -> dict[str, Any]:
    """A backup from the Trimlight page's own data, as saved from the page in version 0.5.7 and earlier."""
    try:
        effects = page["effects"]
        names = {e["name"]: int(e["id"]) for e in effects}
        names[page.get("combined_name") or COMBINED_EFFECT_NAME] = COMBINED_EFFECT_ID

        def rgb(color: str | None) -> tuple[int, int, int] | None:
            return None if color is None else (int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16))

        library = []
        for e in effects:
            name = e.get("stored_name") or e["name"]
            if e["kind"] == "pattern":
                segments = encode_segments([(int(c["dots"]), rgb(c["color"])) for c in e["colors"]])
                library.append({"id": e["id"], "name": name, "category": CATEGORY_CUSTOM, "mode": PATTERN_MODES.get(e["mode"], 0), "speed": e["speed"], "brightness": e["brightness"], "segments": segments.hex(), "pixel_len": 0, "reverse": False})
            elif e["kind"] == "builtin" and e.get("effect") in BUILTIN_EFFECTS:
                library.append({"id": e["id"], "name": name, "category": CATEGORY_BUILTIN, "mode": BUILTIN_EFFECTS.index(e["effect"]), "speed": e["speed"], "brightness": e["brightness"], "segments": "", "pixel_len": e.get("length") or 30, "reverse": bool(e.get("reverse"))})
        device = page.get("device") or {}
        copy = {
            "effects": library,
            "overlays": [{"kind": int(OverlayKind.SNOW if e["overlay"] == "snow" else OverlayKind.LIGHTNING), "effect_id": e["id"]} for e in effects if e.get("overlay")],
            "combined": None if not page.get("combined") else {"effect_ids": [names[n] for n in page["combined"]["effects"] if n in names], "interval": page["combined"]["interval"]},
            "calendar": [{"id": s["id"], "effect_id": names[s["effect"]], "start": s["start"], "end": s["end"], "on": s["on"], "off": s["off"]} for s in page.get("calendar", []) if s["effect"] in names],
            "daily": [{"enabled": d["enabled"], "effect_id": names.get(d["effect"], 1), "repeat": int(REPEATS[d["repeat"]]), "on": d["on"], "off": d["off"]} for d in page.get("daily", [])],
            "led": {"ic_type": device.get("ic_type_value"), "channel_order": device.get("channel_order_value"), "ports": [[p["start"], p["end"], p.get("enabled")] for p in device.get("ports", [])]},
        }

        def sun_rule(item: dict[str, Any]) -> dict[str, Any] | None:
            if not item.get("on_sun") and not item.get("off_sun"):
                return None
            return {"on": item.get("on_sun"), "off": item.get("off_sun"), "written": [item["on"], item["off"]]}

        def when(clock: str, sun: dict[str, Any] | None) -> dict[str, Any]:
            return sun if sun else {"time": clock}

        control = page.get("control") or {}
        music = control.get("music") or {}
        settings = {
            "sun": {
                "calendar": {str(s["id"]): rule for s in page.get("calendar", []) if (rule := sun_rule(s))},
                "daily": {str(i): rule for i, d in enumerate(page.get("daily", [])) if (rule := sun_rule(d))},
                "stopped": {},
            },
            "holidays": {
                "calendar": {
                    str(s["id"]): {"holiday": s["holiday"]["key"], "start_offset": s["holiday"]["start_offset"], "end_offset": s["holiday"]["end_offset"], "written": [s["start"], s["end"]]}
                    for s in page.get("calendar", [])
                    if s.get("holiday")
                },
                "waiting": {
                    w["id"]: {"holiday": w["holiday"]["key"], "start_offset": w["holiday"]["start_offset"], "end_offset": w["holiday"]["end_offset"], "written": None,
                              "effect_id": names.get(w["effect"], 1), "on": when(w["on"], w.get("on_sun")), "off": when(w["off"], w.get("off_sun"))}
                    for w in page.get("waiting", [])
                    if w.get("holiday")
                },
            },
            "page": {
                "favourites": list(page.get("favourites", [])),
                "hold_minutes": control.get("hold_minutes"),
                "music": {k: music[k] for k in ("speaker", "delay_ms", "effect", "color", "length", "sensitivity") if k in music},
            },
        }
    except (KeyError, TypeError, ValueError, IndexError) as err:
        raise ServiceValidationError(f"This file isn't a Trimlight backup this version can read ({err!r})") from err
    return {"format": FORMAT, "version": VERSION, "name": (page.get("device") or {}).get("name"), "controller": copy, "settings": settings}


def read_backup(content: dict[str, Any]) -> dict[str, Any]:
    """A backup from a file's content, whichever version of the integration saved it."""
    if content.get("format") == FORMAT:
        if not isinstance(content.get("controller"), dict):
            raise ServiceValidationError("This backup has no controller setup in it")
        return content
    if "effects" in content and "calendar" in content:
        return from_page_state(content)
    raise ServiceValidationError("This file isn't a Trimlight backup")


def differences(copy: dict[str, Any], data: SyncState) -> list[dict[str, Any]]:
    """What a controller lacks, or holds differently, compared with a copy: a list of {"what", "items"}."""
    saved = library_of(copy)
    saved_names = {e.id: e.name for e in saved}
    saved_names[COMBINED_EFFECT_ID] = COMBINED_EFFECT_NAME
    here = {e.name: e for e in data.library}
    here_names = {e.id: e.name for e in data.library}
    here_names[COMBINED_EFFECT_ID] = COMBINED_EFFECT_NAME

    def same_look(a: LibraryEffect, b: LibraryEffect) -> bool:
        return look_key(a) == look_key(b)

    out: list[dict[str, Any]] = []
    missing = [e.name for e in saved if e.name not in here]
    changed = [e.name for e in saved if e.name in here and not same_look(e, here[e.name])]
    if missing:
        out.append({"what": "Saved patterns and effects not on this controller", "items": missing})
    if changed:
        out.append({"what": "Saved patterns and effects that are different here", "items": changed})

    def schedule_key(s: CalendarSchedule, names: dict[int, str]) -> tuple:
        return (names.get(s.effect_id), s.start, s.end, s.on_time, s.off_time)

    calendar_here = {s.id: s for s in data.calendar}
    day = lambda md: f"{_MONTHS[md[0] - 1]} {md[1]}"  # noqa: E731
    label = lambda s: f"{saved_names.get(s.effect_id, 'Saved effect')}, {day(s.start)}" + ("" if s.start == s.end else f" – {day(s.end)}")  # noqa: E731
    schedules = [label(s) for s in calendar_of(copy) if s.id not in calendar_here or schedule_key(calendar_here[s.id], here_names) != schedule_key(s, saved_names)]
    if schedules:
        out.append({"what": "Schedules not on this controller, or different here", "items": schedules})
    daily = [f"Daily schedule {i + 1}" for i, (a, b) in enumerate(zip(daily_of(copy), data.daily)) if (a.enabled, saved_names.get(a.effect_id), a.repeat, a.on_time, a.off_time) != (b.enabled, here_names.get(b.effect_id), b.repeat, b.on_time, b.off_time)]
    if daily:
        out.append({"what": "Daily schedules that are different here", "items": daily})
    combined = combined_of(copy)
    if combined is not None and (data.combined is None or ([saved_names.get(i) for i in combined.effect_ids], combined.interval) != ([here_names.get(i) for i in data.combined.effect_ids], data.combined.interval)):
        out.append({"what": "The combined effect is different here", "items": [", ".join(saved_names.get(i, "?") for i in combined.effect_ids)]})
    overlays = {(o.kind, saved_names.get(o.effect_id)) for o in overlays_of(copy)}
    if overlays != {(o.kind, here_names.get(o.effect_id)) for o in data.overlays}:
        out.append({"what": "Lightning and snow are different here", "items": sorted(f"{'Snow' if kind == OverlayKind.SNOW else 'Lightning'} on {name}" for kind, name in overlays)})
    ic_type, channel_order, ports = led_of(copy)
    mask = data.port_mask
    here_ports = tuple((start, end, True if mask is None else bool(mask >> i & 1)) for i, (start, end) in enumerate(data.ports))
    led = []
    if ic_type is not None and ic_type != data.ic_type:
        led.append("LED chip")
    if channel_order is not None and channel_order != data.channel_order:
        led.append("Colour order")
    led += [f"Port {i + 1}: {a[0]}–{a[1]}{'' if a[2] else ', off'}" for i, (a, b) in enumerate(zip(ports, here_ports)) if a != b]
    if led:
        out.append({"what": "LED setup that is different here", "items": led})
    return out
