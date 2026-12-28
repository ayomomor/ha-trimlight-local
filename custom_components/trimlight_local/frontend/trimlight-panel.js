/*
 * The Trimlight page (sidebar) for the Trimlight Edge (Local) integration: Live, Schedule, Scenes, Effects, Music and Device.
 * Served and registered by the integration itself. It has no dependencies on the internet; the 3D preview's library is served by the integration too.
 */

const DOMAIN = "trimlight_local";
const PAGE_VERSION = "0.6.2";
// The phone app's colour swatches, in its order. null is its "no colour" swatch, which leaves those dots unlit.
const PALETTE = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#7800ff", "#ff2600", "#ffffff", "#dc6414", "#ff0078", "#00ffff", "#000000", null];
const NEW_PATTERN = { mode: "static", speed: 128, brightness: 255, colors: [{ color: "#ff0000", dots: 5 }] };
const LIVE_PREVIEW_DELAY_MS = 600;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const pad = (n) => String(n).padStart(2, "0");

/*
 * Home Assistant only loads its form controls (ha-selector and the time, date and duration inputs behind it) when one of
 * its own pages needs them, and offers add-on pages no way to ask. Loading the automation editor's code defines them.
 * If that ever stops working, the page keeps its plain inputs.
 */
let haControls = null;
function loadHaControls() {
  if (customElements.get("ha-selector")) return Promise.resolve(true);
  if (!haControls) {
    const load = (async () => {
      await customElements.whenDefined("partial-panel-resolver");
      const config = document.createElement("partial-panel-resolver")._getRoutes({ tmp: { component_name: "config", url_path: "tmp" } }).routes.tmp;
      await config.load();
      await customElements.whenDefined("ha-panel-config");
      await document.createElement("ha-panel-config").routerOptions.routes.automation.load();
      await customElements.whenDefined("ha-selector");
      return true;
    })().catch(() => false);
    haControls = Promise.race([load, new Promise((done) => setTimeout(() => done(!!customElements.get("ha-selector")), 8000))]);
  }
  return haControls;
}

// Schedules have no year, but a date picker needs one: this uses the year the schedule next runs.
function nextDates(start, end) {
  const today = new Date();
  const now = [today.getMonth() + 1, today.getDate()];
  const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const wraps = before(end, start);
  let year = today.getFullYear();
  if (wraps && before(now, start) && !before(end, now)) year -= 1;
  else if (!wraps && before(end, now)) year += 1;
  const iso = (y, [m, d]) => `${y}-${pad(m)}-${pad(d)}`;
  return [iso(year, start), iso(wraps ? year + 1 : year, end)];
}

function trimlightLights(hass) {
  const fromRegistry = Object.values(hass.entities || {}).filter((e) => e.platform === DOMAIN && e.entity_id.startsWith("light.")).map((e) => e.entity_id);
  if (fromRegistry.length) return fromRegistry;
  return Object.keys(hass.states).filter((id) => id.startsWith("light.") && "controller_busy" in hass.states[id].attributes);
}

// A change to any entity of the controller's device is the cue to read the state again.
function deviceStamp(hass, light) {
  const device = hass.entities && hass.entities[light] && hass.entities[light].device_id;
  const ids = device ? Object.values(hass.entities).filter((e) => e.device_id === device).map((e) => e.entity_id) : [light];
  return ids.map((id) => (hass.states[id] ? hass.states[id].last_updated : "")).join("|");
}

/* Holds the controller state for a card or the page and hands it to the editors inside. */
class StateHost {
  constructor(onData, onError) {
    this._onData = onData;
    this._onError = onError;
    this._requests = 0;
  }

  update(hass, entity) {
    this.hass = hass;
    const stamp = `${entity}#${deviceStamp(hass, entity)}`;
    if (entity !== this.entity || stamp !== this._stamp) {
      this.entity = entity;
      this._stamp = stamp;
      this.reload();
    }
  }

  async reload() {
    const request = ++this._requests;
    try {
      const data = await this.hass.callWS({ type: `${DOMAIN}/state`, entity_id: this.entity });
      if (request === this._requests) this._onData(data);
    } catch (err) {
      if (request === this._requests) this._onError(err.message || String(err));
    }
  }
}

/* ---------- The Trimlight page in the sidebar: Home Assistant's look, a roofline preview, and a tab for each part of the app ---------- */

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WORD_COLOURS = { Red: "#ff2a2a", Green: "#22e05a", Blue: "#2f5bff", Yellow: "#ffd400", Cyan: "#14e0f0", Purple: "#9b3cff", White: "#f4f1ea" };
const RAINBOW = ["#ff2a2a", "#ff8c00", "#ffd400", "#22e05a", "#14e0f0", "#2f5bff", "#9b3cff"];
const MOTIONS = ["Snake", "Wave", "Rebound", "Twinkle", "Pulse", "Comet", "Meteor", "Stack", "Strobe", "Breath", "Fire", "Segment"];
const REPEAT_CHIPS = [["today_only", "Today only"], ["every_day", "Every day"], ["weekdays", "Weekdays"], ["weekend", "Weekend"]];
const SCHEDULE_PAUSE = "the controller takes about 15 seconds to confirm a schedule change";
const SYNC_HINT_DELAY_MS = 500;
// Schedules and the daily timer use this id for the combined effect.
const COMBINED_ID = 200;
const BUSY_TEXT = "The controller is busy with another app, probably the Trimlight app on a phone. It talks to one app at a time, so a change made here can take up to 30 seconds while Home Assistant waits for it to let go. Closing that app makes changes go through straight away.";
const BUSY_HINT_DELAY_MS = 6000;
const SLOW_CHANGE_MS = 1500;
const CONTROLLER_NAME = /^[ a-zA-Z0-9_-]{1,25}$/;
const portOk = (port, max) => Number.isInteger(port.start) && Number.isInteger(port.end) && port.start >= 1 && port.start <= port.end && port.end <= max;

const ICONS = {
  power: '<path d="M12 3v9"/><path d="M6.4 6.4a8 8 0 1 0 11.2 0"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunset: '<path d="M7 18a5 5 0 0 1 10 0"/><path d="M3 18h18M12 9V5M8.5 9.5 7 8M15.5 9.5 17 8M3 21h18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 5v14l11-7z"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>', up: '<path d="m6 15 6-6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  bolt: '<path d="m13 3-7 10h5l-1 8 7-10h-5z"/>', snow: '<path d="M12 2v20M4.9 7l14.2 10M19.1 7 4.9 17"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
  hourglass: '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 5 10 5 10 9s-10 4-10 9"/><path d="M17 3c0 5-10 5-10 9s10 4 10 9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6"/><path d="M12 17h.01"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const modeLabel = (key) => (key ? key.charAt(0).toUpperCase() + key.slice(1).replaceAll("_", " ") : "Pattern");
const percent = (value) => `${Math.round((value / 255) * 100)}%`;
const shortDay = ([month, day]) => `${MONTHS[month - 1] || "?"} ${day}`;
const clockTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const HOLD_LABELS = { 30: "30 minutes", 60: "1 hour", 120: "2 hours", 240: "4 hours" };
const holdLabel = (minutes) => (minutes ? HOLD_LABELS[minutes] || `${minutes} minutes` : "Until changed");
const HOLD_LENGTHS = [30, 60, 120, 240];
const countdown = (iso) => {
  const seconds = Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(seconds % 60)} left`;
};
const TOUR_KEY = "trimlight_local_tour";
const TOUR = [
  { target: ".stage", title: "Preview", text: "An approximate picture of the lights." },
  { target: ".banner", title: "Status", text: "Shows what the lights are showing, and whether they follow your schedules. In Manual, the time left is shown." },
  { target: ".modes", title: "Off, Manual and Schedule", text: "Select Manual to show a scene or effect for a set time, and Schedule to return to your schedules. Off keeps the lights off until you select Manual or Schedule." },
  { target: ".tabs", title: "Scenes and effects", text: "In Manual, selecting a scene or effect shows it immediately. When the lights follow the schedule, select Manual first." },
  { target: ".more-btn", title: "Help", text: "Open help, or start this walkthrough again." },
];
const dayWord = (iso) => {
  const d = new Date(iso);
  const t = new Date();
  const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : d.toLocaleDateString([], { weekday: "long" });
};
const sunLabel = (sun) => `${sun.event === "sunset" ? "Sunset" : "Sunrise"}${sun.offset ? ` ${sun.offset < 0 ? "−" : "+"} ${Math.abs(sun.offset)} min` : ""}`;

function shiftClock(clock, minutes) {
  const [h, m] = clock.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function describeBuiltin(name) {
  const motion = MOTIONS.find((m) => name.includes(m)) || (name.includes("Rainbow") ? "Rainbow" : "Other");
  let colours = name.split(" ").map((w) => WORD_COLOURS[w]).filter(Boolean);
  if (/Rainbow|Full Color/.test(name) || !colours.length) colours = RAINBOW;
  return { motion, colours, gap: /Blank/.test(name), background: /Background/.test(name) };
}

function covers(schedule, month, day) {
  const value = ([m, d]) => m * 100 + d;
  const x = month * 100 + day;
  const start = value(schedule.start);
  const end = value(schedule.end);
  return start <= end ? x >= start && x <= end : x >= start || x <= end;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayName = (d) => `${WEEKDAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;

function holidayWindow(holiday, year, from, to) {
  const iso = holiday && holiday.dates[String(year)];
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return [new Date(y, m - 1, d + from), new Date(y, m - 1, d + to)];
}

/* The holiday's occurrences from the one still to come (or under way) onwards, as [year, first night, last night]. */
function holidayWindows(holiday, from, to, count) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out = [];
  for (let year = today.getFullYear() - 1; year <= today.getFullYear() + 4 && out.length < count; year++) {
    const w = holidayWindow(holiday, year, from, to);
    if (w && w[1] >= today) out.push([year, ...w]);
  }
  return out;
}

function aroundText(name, from, to) {
  const days = (n) => (n === 1 ? "1 day" : `${n} days`);
  const the = (n) => (n === 1 ? "the day" : `the ${n} days`);
  if (from === 0 && to === 0) return name;
  if (from === to) return `${days(Math.abs(from))} ${from < 0 ? "before" : "after"} ${name}`;
  if (from < 0 && to > 0) return `${days(-from)} before to ${days(to)} after ${name}`;
  if (from === 0) return `${name} and ${the(to)} after`;
  if (to === 0) return `${name} and ${the(-from)} before`;
  if (to < 0) return `${-to} to ${days(-from)} before ${name}`;
  return `${from} to ${days(to)} after ${name}`;
}

/* The preview's animation of each mode, read from the mode's name. */
const PATTERN_MOTIONS = ["static", "chase_forward", "chase_backward", "chase_middle_to_out", "chase_out_to_middle", "twinkle_fade", "fade",
  "comet_forward", "comet_backward", "comet_middle_to_out", "comet_out_to_middle", "wave_forward", "wave_backward", "wave_middle_to_out",
  "wave_out_to_middle", "strobe", "solid_fade", "full_strobe", "twinkle", "firework", "inside_out", "dissolve", "juggle"];

function motionOf(text, reverse = false) {
  const t = (text || "").toLowerCase();
  if (PATTERN_MOTIONS.includes(t)) return t;
  const way = reverse ? "backward" : "forward";
  if (/spectrum|vumeter|energy|ejection|rhythm|party|heatbeat|music/.test(t)) return "music";
  if (/stack/.test(t)) return `stack_${way}`;
  if (/rebound/.test(t)) return "rebound";
  if (/comet|meteor/.test(t)) return `comet_${way}`;
  if (/twinkle/.test(t)) return "twinkle";
  if (/fire/.test(t)) return "twinkle_fade";
  if (/strobe/.test(t)) return "full_strobe";
  if (/jump/.test(t)) return "jump";
  if (/fade|breath|pulse/.test(t)) return "fade";
  if (/chase/.test(t)) return `chase_${way}`;
  if (/wave|gradual/.test(t)) return `wave_${way}`;
  if (/snake|segment|dot/.test(t)) return `chase_${way}`;
  return "static";
}

const noise = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

function rgbOf(colour) {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour);
  if (hex) return [0, 2, 4].map((k) => parseInt(hex[1].slice(k, k + 2), 16));
  const rgb = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(colour);
  return rgb ? rgb.slice(1).map(Number) : [255, 255, 255];
}

function mixColour(a, b, f) {
  const [x, y] = [rgbOf(a), rgbOf(b)];
  return `rgb(${x.map((v, k) => Math.round(v + (y[k] - v) * f)).join(",")})`;
}

/* One light's colour and level (0–1) at time t, in tenths of a second, for light i of n. */
function ledColour(look, i, t, n) {
  if (look.off) return [null, 0];
  const colors = look.colors;
  const dots = look.dots;
  const total = dots.reduce((a, b) => a + b, 0) || 1;
  const sec = t / 10;
  // Chase filmed at full, about half and lowest speed: one light every 0.123 s, 0.139 s and 0.253 s, so speed matters little
  // until the low end.
  const k = 1 / (1 + 1.06 * (1 - Math.max(0, Math.min(255, look.speed || 0)) / 255) ** 3);
  // Filmed near full speed: Comet and Wave move one light every 43 ms, and Twinkle fade jumps one 5-light block every 1.5 s.
  // Modes not filmed yet borrow these timings.
  const beat = 1.5 / k;
  const tick = 0.0434 / k;
  const chaseTick = 0.123 / k;
  const bright = Math.max(0.15, look.brightness / 255);
  const at = (k) => {
    let rest = ((k % total) + total) % total;
    for (let j = 0; j < colors.length; j++) {
      if (rest < dots[j]) return { colour: colors[j], p: rest, len: dots[j], j };
      rest -= dots[j];
    }
    return { colour: colors[colors.length - 1], p: 0, len: 1, j: colors.length - 1 };
  };
  const show = (colour, level) => (colour && level > 0 ? [colour, bright * Math.min(1, level)] : [null, 0]);
  const blendAt = (x) => {
    const pos = ((x % total) + total) % total;
    const width = Math.min(3, Math.min(...dots) * 0.6);
    let from = 0;
    let j = 0;
    while (j < dots.length - 1 && pos >= from + dots[j]) from += dots[j++];
    const to = from + dots[j];
    const m = colors.length;
    const [a, b, u] = pos > to - width / 2 ? [colors[j], colors[(j + 1) % m], (pos - (to - width / 2)) / width]
      : pos < from + width / 2 ? [colors[(j - 1 + m) % m], colors[j], (pos - (from - width / 2)) / width] : [colors[j], colors[j], 0];
    const w = u * u * (3 - 2 * u);
    if (a && b) return [a === b ? a : mixColour(a, b, w), 1];
    return a ? [a, 1 - w] : b ? [b, w] : [null, 0];
  };
  const real = colors.filter(Boolean);
  const mode = look.motion || "static";
  const [kind] = mode.split("_");
  const way = mode.slice(kind.length + 1);
  // Filmed on a real roof: middle to out and out to middle turn round every pattern length, not once at the middle of the string.
  const inPair = ((i % (2 * total)) + 2 * total) % (2 * total);
  const fromMiddle = inPair < total ? total - 1 - inPair : inPair - total;
  const steps = Math.floor(sec / (kind === "chase" ? chaseTick : tick));
  const travel = { forward: i - steps, backward: i + steps, middle_to_out: fromMiddle - steps, out_to_middle: fromMiddle + steps }[way];

  if (kind === "chase") return show(at(travel).colour, 1);
  if (mode === "inside_out") {
    // Filmed on a real roof: the pattern stays in place while each colour in turn grows from the middle of its own blocks, a light
    // either side per Chase step, until it covers the string.
    const per = Math.ceil(total / 2);
    const step = Math.floor(sec / chaseTick);
    const c = Math.floor(step / per) % colors.length;
    const centre = dots.slice(0, c).reduce((a, b) => a + b, 0) + dots[c] / 2;
    const d = (((i - centre) % total) + total) % total;
    return show(Math.min(d, total - d) < (step % per) + 1 ? colors[c] : colors[(c - 1 + colors.length) % colors.length], 1);
  }
  if (kind === "comet") {
    const b = at(travel);
    const fromBack = way === "forward" || way === "middle_to_out" ? b.p : b.len - 1 - b.p;
    return show(b.colour, b.len < 2 ? 1 : fromBack === 0 ? (b.len < 4 ? 0.6 : 0.5) : fromBack === 1 && b.len >= 4 ? 0.85 : 1);
  }
  if (kind === "wave") {
    const b = at(travel);
    return show(b.colour, 0.08 + 0.92 * Math.sin((Math.PI * (b.p + 0.5)) / b.len) ** 2);
  }
  if (mode === "twinkle_fade") {
    if (!real.length) return [null, 0];
    // Filmed on a real roof at speed 231: neighbouring colours blend into each other and the pattern jumps along by one
    // colour block per beat, while each light is on for about 1.7 s and off for about 0.9 s at a time, switching within a fifth of a second.
    const phase = sec / beat;
    const into = phase - Math.floor(phase);
    const slide = Math.floor(phase) + (into < 0.7 ? 0 : ((into - 0.7) / 0.3) ** 2 * (3 - (2 * (into - 0.7)) / 0.3));
    const [colour, level] = blendAt(i - (slide * total) / colors.length);
    const slot = (0.75 / k) * (0.75 + 0.5 * noise(i, 4));
    const t0 = sec / slot + noise(i, 5) * 9;
    const n0 = Math.floor(t0);
    const lit = (m) => (noise(i, m) < 0.58 ? 1 : 0);
    const ramp = Math.min(1, ((t0 - n0) * slot) / 0.15);
    return show(colour, level * (lit(n0 - 1) + (lit(n0) - lit(n0 - 1)) * ramp));
  }
  if (mode === "twinkle") {
    // Filmed on a real roof at full speed: each light fades in or out over about 1.5 s, stays lit or dark for a few seconds, and
    // takes one of the colours at random; about half are lit at a time.
    if (!real.length) return [null, 0];
    const slot = (2 / k) * (0.8 + 0.4 * noise(i, 4));
    const u = sec / slot + noise(i, 5) * 9;
    const m = Math.floor(u);
    const colourAt = (j) => (noise(i, j) < 0.55 ? real[Math.floor(noise(j, i + 17) * real.length)] : null);
    const [a, b] = [colourAt(m - 1), colourAt(m)];
    const f = Math.min(1, ((u - m) * slot) / (1.5 / k));
    const w = f * f * (3 - 2 * f);
    if (a && b) return show(a === b ? a : mixColour(a, b, w), 1);
    return a ? show(a, 1 - w) : show(b, w);
  }
  if (mode === "juggle") {
    // Filmed on a real roof, likely at about half speed: each colour is a short group of lights swinging along the string and back,
    // the first colour every 8.6 s and the second every 7.5 s, so the groups keep crossing in new places.
    let best = [null, 0];
    real.forEach((colour, j) => {
      const swing = ((60 / (7 + j)) * 0.884) / k;
      const pos = ((n - 1) / 2) * (1 + Math.sin((2 * Math.PI * sec) / swing + j * Math.PI));
      const level = 1 - Math.abs(i - pos) / 1.5;
      if (level > best[1]) best = [colour, level];
    });
    return show(best[0], best[1]);
  }
  if (mode === "dissolve") {
    if (!real.length) return [null, 0];
    // Filmed on a real roof, likely at about half speed: patches of the next colour start at random and spread until they cover
    // the string after about 2 s; it stays whole for half a second, then the next colour starts.
    const each = (2.5 * 0.884) / k;
    const spread = (2 * 0.884) / k;
    const round = Math.floor(sec / each);
    const zone = 12;
    let flip = spread;
    for (let z = Math.floor(i / zone) - 2; z <= Math.floor(i / zone) + 2; z++) {
      const seed = (z + noise(z, round)) * zone;
      flip = Math.min(flip, noise(z, round + 0.5) * 0.6 * spread + (Math.abs(i - seed) * 0.884) / (8 * k));
    }
    const m = real.length;
    const [before, after] = [real[(((round - 1) % m) + m) % m], real[round % m]];
    const w = Math.min(1, Math.max(0, (sec - round * each - flip) / 0.12));
    return show(w >= 1 ? after : w <= 0 ? before : mixColour(before, after, w), 1);
  }
  if (mode === "firework") {
    if (!real.length) return [null, 0];
    // Filmed on a real roof: in any 60 lights a burst starts about once a beat. It flashes white while it widens for a fifth
    // of a second, turns one of the colours, then breaks into sparks that fly outwards, slow down and fade within about 1.5 s.
    const zone = 60;
    let best = [null, 0];
    for (let z = Math.floor((i - 40) / zone); z <= Math.floor((i + 40) / zone); z++) {
      for (let b = Math.floor(sec / beat) - 2; b <= Math.floor(sec / beat); b++) {
        const age = sec - (b + 0.8 * noise(b, z + 11)) * beat;
        if (age < 0 || age > 2.2) continue;
        const centre = (z + noise(b, z + 12)) * zone;
        const size = 5 + noise(b, z + 13) * 16;
        if (age < 0.2) {
          if (Math.abs(i - centre) <= size * (0.35 + (0.65 * age) / 0.2) && best[1] < 1) best = ["#ffffff", 1];
          continue;
        }
        const colour = real[Math.floor(noise(b, z + 14) * real.length)];
        const after = age - 0.2;
        const near = Math.round(i - centre);
        for (let k = Math.max(-Math.ceil(size), near - 25); k <= Math.min(Math.ceil(size), near + 25); k++) {
          const life = 0.45 + noise(k, b + z * 7) * 0.9;
          if (after > life) continue;
          const speed = k * 2 * (0.6 + 0.8 * noise(k, b + z * 7 + 1));
          const at = Math.round(centre + k + speed * 0.45 * (1 - Math.exp(-after / 0.45)));
          const level = (1 - (0.6 * after) / life) * (at === i ? 1 : at - Math.sign(k || 1) === i ? 0.45 : 0);
          if (level > best[1]) best = [colour, level];
        }
      }
    }
    return show(best[0], best[1]);
  }
  if (mode === "fade" || mode === "solid_fade") {
    // Solid fade filmed on a real roof: the whole string fades up in one colour and back down to dark over about 5 s, dark for
    // about a fifth of a second, then the next colour. Fade is taken to breathe the same way with the pattern in place.
    const phase = sec / (5.1 / k) + 0.5;
    const level = Math.max(0, 1.06 * Math.sin(Math.PI * (phase - Math.floor(phase))) - 0.06);
    if (mode === "fade") return show(at(i).colour, level);
    return real.length ? show(real[Math.floor(phase) % real.length], level) : [null, 0];
  }
  if (mode === "jump") return real.length ? show(real[Math.floor(sec / (2 * beat)) % real.length], 1) : [null, 0];
  if (mode === "strobe" || mode === "full_strobe") {
    // Both filmed on a real roof: they flash about 12 times a second, lit for two-thirds of each flash. Strobe keeps the pattern
    // in place; Full strobe lights the whole string in one colour and changes colour every 3.5 flashes, so with two colours one
    // gets 4 flashes and the other 3.
    // Unless the real speed is asked for, the preview holds flashing to 3 a second, the safe limit for screens: faster
    // flashing can trigger seizures in people with photosensitive epilepsy.
    const flash = sec / (look.realFlash ? 0.084 / k : Math.max(0.084 / k, 1 / 3));
    if (flash % 1 >= 0.67) return [null, 0];
    if (mode === "strobe") return show(at(i).colour, 1);
    return real.length ? show(real[Math.floor(Math.floor(flash) / 3.5) % real.length], 1) : [null, 0];
  }
  if (kind === "stack") {
    const fill = (sec / tick) % (n + 10);
    return show(at(i).colour, (way === "backward" ? n - 1 - i : i) < fill ? 1 : 0);
  }
  if (mode === "rebound") {
    const len = Math.min(n, Math.max(6, total));
    const span = Math.max(1, n - len);
    const pos = Math.floor(span - Math.abs(((sec / tick) % (2 * span)) - span));
    return i >= pos && i < pos + len ? show(at(i - pos).colour, 1) : [null, 0];
  }
  if (mode === "music") {
    const h = 0.5 + 0.5 * Math.sin(t * 0.7 + Math.sin(t * 0.23) * 3);
    return show(at(i).colour, i / n < h ? 1 : 0.05);
  }
  return show(at(i).colour, 1);
}

const TABS = [["live", "Live"], ["schedule", "Schedule"], ["scenes", "Scenes"], ["effects", "Effects"], ["music", "Music"], ["device", "Device"]];
/* Every month and day a schedule covers, from its first night to its last; an end before the start runs past New Year. */
function runDays(start, end) {
  const days = [];
  const day = new Date(2000, start[0] - 1, start[1]);
  for (let n = 0; n < 366; n += 1) {
    days.push([day.getMonth() + 1, day.getDate()]);
    if (day.getMonth() + 1 === end[0] && day.getDate() === end[1]) break;
    day.setDate(day.getDate() + 1);
  }
  return days;
}

const NAME_FILLER = new Set(["day", "eve", "the", "of", "and", "st"]);
const nameWords = (text) => text.toLowerCase().replace(/['’]s\b/g, "").split(/[^a-z0-9]+/).filter((w) => w && !NAME_FILLER.has(w));
const sameWord = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

/* The scene named after a holiday: the same words first, else the scene whose words are all in the holiday's name, the most of them and the earliest. */
function sceneForHoliday(holiday, names) {
  const want = nameWords(holiday);
  let best = null;
  let bestScore = 0;
  for (const name of names) {
    const have = nameWords(name);
    if (!have.length || !have.every((w) => want.some((x) => sameWord(w, x)))) continue;
    const exact = want.every((x) => have.some((w) => sameWord(w, x)));
    const first = want.findIndex((x) => have.some((w) => sameWord(w, x)));
    const score = exact ? 1000 : 100 + have.length * 10 - first;
    if (score > bestScore) {
      best = name;
      bestScore = score;
    }
  }
  return best;
}

const HOUSE_HELP = "https://github.com/ayomomor/ha-trimlight-local#your-own-house-in-the-preview";
const MODE_BUTTONS = [["off", "Off", "mode-off"], ["manual", "Manual", "mode-on"], ["schedule", "Schedule", "mode-schedule"]];

const ICON = {
  menu: "M4 6h16M4 12h16M4 18h16",
  roof: "M3 13 12 5l9 8M6 16.5h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01M18 16.5h.01",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z",
  palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z",
  cal: "M3 4h18v17H3zM3 9h18M8 2v4M16 2v4",
  next: "M5 5v14l9-7zM17 5v14",
  wifi: "M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01",
  power: "M12 3v8M6.3 7.3a8 8 0 1 0 11.4 0",
  hand: "M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.2-2.3L4 15a1.6 1.6 0 0 1 2.6-1.8L8 15",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  snow: "M12 2v20M4.9 6.5l14.2 11M4.9 17.5l14.2-11M9 4l3 2 3-2M9 20l3-2 3 2",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  mode: "M4 6h16M4 12h10M4 18h6",
  chevron: "m6 9 6 6 6-6",
  back: "M19 12H5M12 19l-7-7 7-7",
  pencil: "M5 19l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18z",
  sensor: "M12 3v4M12 17v4M3 12h4M17 12h4",
};
const svg = (path, size = 20, width = 2) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"></path></svg>`;
const MORE = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"></circle><circle cx="12" cy="12" r="2"></circle><circle cx="12" cy="19" r="2"></circle></svg>';

function deviceEntities(hass, light) {
  const device = hass.entities && hass.entities[light] && hass.entities[light].device_id;
  return device ? Object.values(hass.entities).filter((e) => e.device_id === device).map((e) => e.entity_id) : [light];
}

/* The design's house, drawn when the browser can't show the 3D one: a gabled house and a garage, in percent of the stage. */
const PTS = (() => {
  const out = [];
  [[4, 62, 30, 14, 16, false], [30, 14, 56, 62, 16, true], [58, 58, 96, 58, 24, false]].forEach(([x1, y1, x2, y2, n, skip]) => {
    for (let k = 0; k < n; k++) {
      const t = skip ? (k + 1) / n : k / (n - 1);
      out.push([+(x1 + (x2 - x1) * t).toFixed(2), +(y1 + (y2 - y1) * t).toFixed(2)]);
    }
  });
  return out;
})();
const EDGE = 'stroke="#1C2230" stroke-width="1" vector-effect="non-scaling-stroke"';
const HOUSE = `<svg aria-hidden="true" class="house" viewBox="0 0 100 100" preserveAspectRatio="none">
  <rect x="57" y="58" width="37" height="42" fill="#0F131A" ${EDGE}></rect><rect x="62" y="70" width="27" height="30" fill="#0B0E14" ${EDGE}></rect>
  <path d="M8 62 L30 21 L52 62 L52 100 L8 100 Z" fill="#0F131A" ${EDGE}></path>
  <rect x="14" y="70" width="8" height="11" fill="#1B1710"></rect><rect x="38" y="70" width="8" height="11" fill="#1B1710"></rect>
  <rect x="26" y="80" width="6" height="20" fill="#0B0E14" ${EDGE}></rect></svg>${PTS.map(([x, y]) => `<span class="led" style="left:${x}%;top:${y}%"></span>`).join("")}`;

/* Saved patterns and effects, each with the dates of the next schedule that shows it. */
function scenesOf(data) {
  const today = new Date();
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return (data.effects || []).map((effect) => {
    const ranges = (data.calendar || []).filter((s) => s.effect === effect.name).map((s) => {
      const wraps = s.end[0] * 100 + s.end[1] < s.start[0] * 100 + s.start[1];
      for (const year of [midnight.getFullYear() - 1, midnight.getFullYear(), midnight.getFullYear() + 1]) {
        const from = new Date(year, s.start[0] - 1, s.start[1]);
        const to = new Date(wraps ? year + 1 : year, s.end[0] - 1, s.end[1]);
        if (to >= midnight) return [from, to];
      }
      return null;
    }).filter(Boolean).sort((a, b) => a[0] - b[0]);
    const next = ranges[0] || null;
    return { effect, nights: next, now: !!next && next[0] <= midnight && midnight <= next[1] };
  });
}

function nightsText(nights) {
  if (!nights) return "Not scheduled";
  const [a, b] = nights;
  if (a.getTime() === b.getTime()) return `${MONTHS[a.getMonth()]} ${a.getDate()}`;
  if (a.getMonth() === b.getMonth()) return `${MONTHS[a.getMonth()]} ${a.getDate()} – ${b.getDate()}`;
  return `${MONTHS[a.getMonth()]} ${a.getDate()} – ${MONTHS[b.getMonth()]} ${b.getDate()}`;
}

/* A day's place in the year, 0 to 1, in a year without February 29. */
const yearFraction = (month, day) => (new Date(2001, month - 1, Math.min(day, new Date(2001, month, 0).getDate())) - new Date(2001, 0, 1)) / (365 * 86400000);
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const STYLE = `
:host {
  --tl-bg: var(--primary-background-color, #111111); --tl-card: var(--card-background-color, #1C1C1C); --tl-sidebar: var(--sidebar-background-color, #1C1C1C);
  --tl-divider: var(--divider-color, #2F2F2F); --tl-border-strong: var(--outline-color, #474747); --tl-track: var(--secondary-background-color, #2A2A2A);
  --tl-text: var(--primary-text-color, #E1E1E1); --tl-text-2: var(--secondary-text-color, #A0A0A0);
  --tl-disabled: var(--disabled-text-color, #7A7A7A); --tl-primary: var(--primary-color, #03A9F4); --tl-primary-text: #4FC3F7; --tl-primary-fill: #03A9F4; --tl-on-primary: #00263A;
  --tl-primary-tint: rgba(3, 169, 244, 0.16); --tl-primary-tint-2: rgba(3, 169, 244, 0.38); --tl-amber: var(--state-light-active-color, #FFC107); --tl-on-amber: #2E2300;
  --tl-amber-tint: rgba(255, 193, 7, 0.16); --tl-amber-icon: #FFC107; --tl-amber-bd: rgba(255, 193, 7, 0.35); --tl-ok: var(--success-color, #66BB6A); --tl-ok-text: #81C784;
  --tl-error: var(--error-color, #DB4437); --tl-error-text: #EF9A9A; --tl-switch-off-track: #5C5C5C; --tl-switch-off-thumb: #BDBDBD; --tl-idle-icon-bg: #2A2A2A; --tl-idle-icon: #A0A0A0;
  --tl-font: var(--ha-font-family-body, Roboto, system-ui, sans-serif); --tl-mono: var(--code-font-family, "Roboto Mono", ui-monospace, monospace);
  --accent: var(--tl-primary);
  display: block; min-height: 100vh; background: var(--tl-bg); color: var(--tl-text); font-family: var(--tl-font); font-size: 14px; line-height: 1.45;
}
:host([theme="light"]) {
  --tl-primary-text: #0277BD; --tl-primary-fill: #0277BD; --tl-on-primary: #FFFFFF; --tl-primary-tint: rgba(3, 169, 244, 0.12); --tl-primary-tint-2: rgba(3, 169, 244, 0.30);
  --tl-amber-tint: rgba(255, 193, 7, 0.22); --tl-amber-icon: #8A6100; --tl-amber-bd: rgba(200, 140, 0, 0.45); --tl-ok-text: #2E7D32; --tl-error-text: #C62828;
  --tl-switch-off-track: #BDBDBD; --tl-switch-off-thumb: #FFFFFF; --tl-idle-icon-bg: #EEEEEE; --tl-idle-icon: #666666;
}
* { box-sizing: border-box; }
button { font: inherit; cursor: pointer; color: inherit; }
button:disabled, .btn:disabled { cursor: default; opacity: 0.5; }
h1, h2, h3 { margin: 0; font-weight: 500; }
h2 { font-size: 18px; }
h3 { font-size: 14px; }
p { margin: 0; }
.i { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.grow { flex: 1; }
.muted, .sub, .note { color: var(--tl-text-2); }
.sub { font-size: 13px; }
.note { font-size: 12.5px; }
.flash-row { margin-top: 10px; }
.mono { font-family: var(--tl-mono); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.stack { display: flex; flex-direction: column; gap: 8px; }
.empty { padding: 40px 20px; text-align: center; color: var(--tl-text-2); }

/* Top bar, tabs */
.top { background: var(--tl-sidebar); border-bottom: 1px solid var(--tl-divider); }
.topbar { min-height: 56px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 12px 6px 24px; }
:host([narrow]) .topbar { padding-left: 4px; }
.menu-btn { display: none; width: 44px; height: 44px; border-radius: 50%; border: none; background: transparent; color: var(--tl-text-2); align-items: center; justify-content: center; }
:host([narrow]) .menu-btn { display: flex; }
.title { font-size: 20px; }
.picker { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 18px; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-text); font-weight: 500; }
button.picker { padding-right: 10px; }
.dot-ok { width: 8px; height: 8px; border-radius: 50%; background: var(--tl-ok); flex: none; }
.dot-ok.down { background: var(--tl-disabled); }
.sync { font-size: 12px; color: var(--tl-text-2); }
.seg { display: inline-flex; flex-wrap: wrap; padding: 3px; gap: 2px; border-radius: 20px; border: 1px solid var(--tl-border-strong); }
.seg button { min-height: 32px; padding: 0 14px; border-radius: 16px; border: none; background: transparent; color: var(--tl-text-2); font-weight: 500; display: flex; align-items: center; justify-content: center; gap: 6px; }
.seg button[aria-pressed="true"] { background: var(--tl-primary-tint); color: var(--tl-primary-text); }
:host([narrow]) .topbar .modes { order: 1; flex: 1 0 100%; }
:host([narrow]) .topbar .modes button { flex: 1; }
.icon-btn { width: 44px; height: 44px; border-radius: 50%; border: none; background: transparent; color: var(--tl-text-2); display: flex; align-items: center; justify-content: center; flex: none; }
.more-wrap { position: relative; }
.more-menu { position: absolute; right: 0; top: 46px; z-index: 6; min-width: 230px; background: var(--tl-card); border: 1px solid var(--tl-divider); border-radius: 12px; padding: 6px; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25); display: flex; flex-direction: column; }
.more-menu button, .more-menu a { text-align: left; min-height: 40px; padding: 0 12px; border-radius: 8px; border: none; background: transparent; color: var(--tl-text); text-decoration: none; display: flex; align-items: center; gap: 10px; }
.more-menu button:hover, .more-menu a:hover { background: var(--tl-primary-tint); }
.more-menu.left { right: auto; left: 0; top: 42px; }
.more-menu [aria-checked="true"] { color: var(--tl-primary-text); font-weight: 500; }
.tabs { display: flex; padding: 0 12px; overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tabs button { flex: none; height: 48px; padding: 0 18px; border: none; border-bottom: 2px solid transparent; background: transparent; color: var(--tl-text-2); font-weight: 500; }
.tabs button[aria-selected="true"] { border-bottom-color: var(--tl-primary); color: var(--tl-primary-text); }
main { width: 100%; max-width: 1280px; margin: 0 auto; padding: 24px; display: flex; flex-direction: column; gap: 20px; }
:host([narrow]) main { padding: 16px; }
.notes:empty, .banner-host:empty { display: none; }
.notes { display: flex; flex-direction: column; gap: 12px; }
.content { display: flex; flex-direction: column; gap: 20px; }

/* Status banner and notes */
.banner { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px 12px 10px 16px; border-radius: 12px; border: 1px solid transparent; }
.banner.schedule { background: var(--tl-primary-tint); }
.banner.schedule .b-icon { color: var(--tl-primary-text); }
.banner.manual, .banner.music { background: var(--tl-amber-tint); border-color: var(--tl-amber-bd); }
.banner.manual .b-icon, .banner.music .b-icon { color: var(--tl-amber-icon); }
.banner.off { background: var(--tl-track); }
.banner.off .b-icon { color: var(--tl-text-2); }
.banner .b-icon { display: flex; flex: none; }
.banner .b-text { flex: 1 1 200px; min-width: 0; }
.banner strong { font-weight: 500; }
.banner .left { font-family: var(--tl-mono); font-size: 13px; white-space: nowrap; }
.banner .busy-note { flex: 1 0 100%; font-size: 13px; color: var(--tl-text-2); }
.warn-box { padding: 12px 14px; border-radius: 12px; border: 1px solid var(--tl-amber-bd); background: var(--tl-amber-tint); display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.warn-box > span, .warn-box > b, .warn-box > p { flex: 1 1 100%; }
.warn-box > .i + span { flex: 1 1 200px; }
.warn-box > b + span { margin-top: -6px; }
.warn-box .row { flex: 1 1 100%; }
.warn-box .i { color: var(--tl-amber-icon); }
.copy-error { color: var(--tl-error-text); }
.unreachable { gap: 12px; }
.address-buttons { margin-top: 4px; }

/* Cards and controls */
.card { background: var(--tl-card); border: 1px solid var(--tl-divider); border-radius: var(--ha-card-border-radius, 12px); padding: 16px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
.row-wrap { display: flex; flex-wrap: wrap; gap: 16px; align-items: stretch; }
.btn { min-height: 40px; padding: 0 18px; border-radius: 20px; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-primary-text); font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 8px; text-decoration: none; }
.btn.primary { border-color: transparent; background: var(--tl-primary-fill); color: var(--tl-on-primary); }
.btn.tonal { border-color: transparent; background: var(--tl-primary-tint); color: var(--tl-primary-text); }
.btn.ghost { border-color: transparent; padding: 0 12px; }
.btn.danger { color: var(--tl-error-text); }
.link-btn { min-height: 36px; padding: 0 14px; border-radius: 18px; border: none; background: transparent; color: var(--tl-primary-text); font-weight: 500; }
.replace-list { margin: 0 0 12px; padding-left: 20px; display: grid; gap: 6px; }
.text-link { color: var(--tl-primary-text); font-weight: 500; }
.plain-link { border: none; background: transparent; padding: 8px 0; color: var(--tl-primary-text); font-weight: 500; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.label, .field-label { font-weight: 500; font-size: 13px; }
.input, .select { min-height: 44px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-text); font: inherit; min-width: 0; }
.select option, .select optgroup { background: var(--tl-card); color: var(--tl-text); }
.input:focus, .select:focus { outline: 2px solid var(--tl-primary); outline-offset: -1px; }
.input.num { width: 84px; }
input[type="color"] { width: 44px; height: 36px; border: 1px solid var(--tl-border-strong); border-radius: 8px; background: none; padding: 2px; cursor: pointer; }
.search { position: relative; display: flex; align-items: center; }
.search .i { position: absolute; left: 12px; color: var(--tl-text-2); pointer-events: none; }
.search .input { width: 100%; padding-left: 40px; border-radius: 22px; }
.filters, .chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { min-height: 36px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-text); font-weight: 500; display: inline-flex; align-items: center; gap: 8px; }
.chip[aria-pressed="true"] { background: var(--tl-primary-tint); border-color: var(--tl-primary); color: var(--tl-primary-text); }
.chip .count { color: var(--tl-text-2); font-weight: 400; }
.dot { width: 14px; height: 14px; border-radius: 50%; display: inline-block; flex: none; }
.dot.rgbw { background: conic-gradient(#ff2a2a 0 25%, #22e05a 0 50%, #2f5bff 0 75%, #f4f1ea 0); }
.switch { width: 40px; height: 24px; flex: none; border-radius: 12px; border: none; background: var(--tl-switch-off-track); position: relative; padding: 0; }
.switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--tl-switch-off-thumb); transition: left 0.15s; }
.switch[aria-checked="true"] { background: var(--tl-primary-tint-2); }
.switch[aria-checked="true"]::after { left: 19px; background: var(--tl-primary); }
.slider { position: relative; display: block; height: 40px; border-radius: 10px; background: var(--tl-track); overflow: hidden; }
.slider .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--tl-primary-tint-2); }
.slider.amber .fill { background: var(--tl-amber); }
.slider.amber.off .fill { background: var(--tl-switch-off-track); }
.slider .value { position: absolute; left: 12px; top: 0; bottom: 0; display: flex; align-items: center; gap: 5px; font-weight: 500; pointer-events: none; }
.slider.amber:not(.off) .value { color: var(--tl-on-amber); }
.slider input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.slider input:disabled { cursor: default; }
.slider input:disabled ~ .value { opacity: 0.5; }
.slider:has(input:disabled) .fill { opacity: 0.4; }
.slider input:focus-visible + .ring { position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 2px var(--tl-primary); pointer-events: none; }
.live-chip { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; padding: 4px 10px; border-radius: 14px; background: var(--tl-amber-tint); color: var(--tl-amber-icon); }
.badge { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 10px; background: var(--tl-amber); color: var(--tl-on-amber); white-space: nowrap; }
.badge.plain { background: transparent; border: 1px solid var(--tl-border-strong); color: var(--tl-text-2); }

/* The preview */
.stage { position: relative; aspect-ratio: 16 / 7; border-radius: 10px; background: #07090D; overflow: hidden; flex: none; }
.stage .house { position: absolute; inset: 0; width: 100%; height: 100%; }
.stage .led { position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: #1F2430; }
.stage .three-host { position: absolute; inset: 0; }
.stage .three-host canvas { width: 100%; height: 100%; display: block; touch-action: pan-y; cursor: grab; }
.stage .three-host canvas:active { cursor: grabbing; }
.stage .turn { position: absolute; top: 10px; left: 10px; display: flex; gap: 6px; }
.stage .turn button { height: 32px; padding: 0 12px; border-radius: 16px; border: 1px solid rgba(154, 163, 178, 0.35); background: rgba(7, 9, 13, 0.6); color: #C9D1DD; font-size: 12px; font-weight: 500; }
.stage .turn button[aria-pressed="true"] { background: rgba(3, 169, 244, 0.28); border-color: #4FC3F7; color: #E1F3FD; }
.stage .edit-house { position: absolute; top: 10px; right: 10px; width: 32px; height: 32px; padding: 0; display: grid; place-items: center; border-radius: 16px; border: 1px solid rgba(154, 163, 178, 0.35); background: rgba(7, 9, 13, 0.6); color: #C9D1DD; }
.stage .edit-house:hover { border-color: #4FC3F7; color: #E1F3FD; }
.stage .hint { position: absolute; right: 54px; top: 16px; font-family: var(--tl-mono); font-size: 11px; letter-spacing: 0.08em; color: #9AA3B2; text-transform: uppercase; pointer-events: none; }
@media (max-width: 600px) { .stage .hint { display: none; } }
.stage .caption { position: absolute; left: 14px; bottom: 10px; font-family: var(--tl-mono); font-size: 11px; letter-spacing: 0.08em; color: #9AA3B2; text-transform: uppercase; pointer-events: none; }

/* Live */
.preview-card { flex: 3 1 520px; }
.controls-card { flex: 1 1 300px; gap: 16px; }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.light-icon { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; background: var(--tl-idle-icon-bg); color: var(--tl-idle-icon); }
.light-icon.on { background: var(--tl-amber-tint); color: var(--tl-amber-icon); }
.head-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.head-text h1 { font-size: 20px; line-height: 1.3; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.effect-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--tl-divider); }
.effect-row .small { font-size: 12px; color: var(--tl-text-2); }
.live-actions { display: flex; gap: 8px; margin-top: auto; }
.controls-card { position: relative; }
.lock-cover { position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; padding: 20px; border-radius: inherit;
  background: color-mix(in srgb, var(--tl-card) 82%, transparent); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.lock-box { max-width: 300px; display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.lock-box svg { color: var(--tl-text-2); }
.lock-box b { font-size: 16px; font-weight: 500; }
.lock-box p { margin: 0 0 6px; color: var(--tl-text-2); }
.live-actions .btn { flex: 1; }
.section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.scene-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.scene-tile { text-align: left; padding: 10px; border-radius: 12px; border: 1px solid var(--tl-divider); background: var(--tl-card); display: flex; flex-direction: column; gap: 10px; }
.scene-tile[aria-pressed="true"] { border-color: var(--tl-primary); background: var(--tl-primary-tint); }
.swatch { display: flex; height: 40px; border-radius: 8px; overflow: hidden; width: 100%; flex: none; }
.swatch span { flex: 1; display: block; }
.swatch.small { width: 36px; height: 28px; border-radius: 6px; }
.tile-name { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 0 2px; }
.tile-name b { font-weight: 500; }
.tile-dates { font-size: 12px; color: var(--tl-text-2); padding: 0 2px; }
.tonight { flex: 1 1 340px; gap: 0; align-self: flex-start; }
.entities { flex: 1 1 420px; gap: 0; }
.kv { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 0; border-top: 1px solid var(--tl-divider); }
.kv b { font-weight: 500; text-align: right; }
.entity-list { max-height: 250px; overflow-y: auto; margin: 0 -8px; }
.entity { display: flex; align-items: center; gap: 12px; width: 100%; margin: 0; padding: 6px 8px; border: none; border-top: 1px solid var(--tl-divider); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.entity:hover { background: var(--tl-primary-tint); }
.entity .e-icon { width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; background: var(--tl-idle-icon-bg); color: var(--tl-idle-icon); }
.entity .e-icon.on { background: var(--tl-amber-tint); color: var(--tl-amber-icon); }
.entity .e-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.entity .e-text b { font-weight: 500; }
.entity .e-id { font-family: var(--tl-mono); font-size: 12px; color: var(--tl-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.entity .e-state { text-align: right; white-space: nowrap; }

/* Effects */
.fx-layout { display: grid; grid-template-columns: 230px minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
@media (max-width: 1100px) { .fx-layout { grid-template-columns: 220px minmax(0, 1fr); } .fx-layout .fx-detail { grid-column: 1 / -1; order: -1; } }
@media (max-width: 700px) { .fx-layout { grid-template-columns: minmax(0, 1fr); } }
.fx-cats { padding: 10px; gap: 8px; }
.fx-cats .cats { display: flex; flex-direction: column; gap: 2px; }
.fx-cats .cats button { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 10px; border-radius: 8px; border: none; background: transparent; color: var(--tl-text); text-align: left; }
.fx-cats .cats button[aria-pressed="true"] { background: var(--tl-primary-tint); color: var(--tl-primary-text); font-weight: 500; }
.fx-cats .cats .n { margin-left: auto; color: var(--tl-text-2); font-size: 12px; }
@media (max-width: 700px) { .fx-cats .cats { flex-direction: row; flex-wrap: wrap; } }
.fx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.fx { position: relative; text-align: left; padding: 8px; border-radius: 10px; border: 1px solid var(--tl-divider); background: var(--tl-card); display: flex; flex-direction: column; gap: 6px; cursor: pointer; }
.fx[aria-pressed="true"] { border-color: var(--tl-primary); background: var(--tl-primary-tint); }
.fx:focus-visible { outline: 2px solid var(--tl-primary); }
.strip { display: flex; align-items: center; justify-content: space-around; gap: 3px; height: 26px; padding: 0 8px; border-radius: 6px; background: #07090D; }
.strip i { width: 7px; height: 7px; border-radius: 50%; }
.fx .kind { font-family: var(--tl-mono); font-size: 11px; color: var(--tl-text-2); }
.fx .name { font-weight: 500; padding-right: 26px; }
.star { position: absolute; right: 4px; bottom: 4px; width: 32px; height: 32px; border-radius: 50%; border: none; background: transparent; color: var(--tl-text-2); display: flex; align-items: center; justify-content: center; }
.star.on { color: var(--tl-amber); }
.star.on .i { fill: currentColor; }
.fx-detail .nav { display: flex; align-items: center; gap: 10px; }
.fx-detail .nav .head-text { align-items: center; text-align: center; }
.round-btn { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-text); display: flex; align-items: center; justify-content: center; flex: none; }
.count-line, .hint { color: var(--tl-text-2); font-size: 13px; }

/* Music */
.music-layout { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(300px, 1fr); gap: 16px; align-items: start; }
@media (max-width: 900px) { .music-layout { grid-template-columns: minmax(0, 1fr); } }
.eq { display: flex; align-items: flex-end; gap: 4px; height: 40px; }
.eq i { flex: 1; border-radius: 2px 2px 0 0; }
.mx-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.mx { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 10px; border-radius: 8px; border: 1px solid var(--tl-divider); background: transparent; color: var(--tl-text); text-align: left; }
.mx .n { font-family: var(--tl-mono); font-size: 11px; color: var(--tl-text-2); min-width: 16px; }
.mx[aria-pressed="true"] { border-color: var(--tl-primary); background: var(--tl-primary-tint); color: var(--tl-primary-text); }
.follow { display: flex; flex-direction: column; gap: 10px; }
.follow-status { font-size: 13px; }

/* Scenes */
.scenes-top { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.scenes-top .search { flex: 1 1 300px; }
.month-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; align-items: start; }
.month-card { gap: 4px; padding: 12px; }
.month-card.now { border-color: var(--tl-primary); }
.month-card .card-head { padding: 0 4px 6px; }
.month-card .card-head .now-tag { color: var(--tl-primary-text); font-size: 12px; font-weight: 500; }
.scene-row { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 10px; border: none; background: transparent; color: var(--tl-text); text-align: left; width: 100%; }
.scene-row:hover { background: var(--tl-primary-tint); }
.scene-row.current { background: var(--tl-primary-tint); }
.scene-row .what { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.scene-row .what b { font-weight: 500; }
.scene-row .what small { font-size: 12px; color: var(--tl-text-2); }
.scene-row .pen { color: var(--tl-text-2); display: flex; }
.editor-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.editor-head h1 { font-size: 20px; }
.editor-grid { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr); gap: 16px; align-items: start; }
@media (max-width: 900px) { .editor-grid { grid-template-columns: minmax(0, 1fr); } }
.editor-grid > .col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.anim-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.anim-grid button { min-height: 36px; border-radius: 8px; border: 1px solid var(--tl-border-strong); background: transparent; color: var(--tl-text); font-size: 13px; }
.anim-grid button[aria-pressed="true"] { border-color: var(--tl-primary); background: var(--tl-primary-tint); color: var(--tl-primary-text); font-weight: 500; }
.colors { display: flex; flex-wrap: wrap; gap: 8px; }
.colors .tile { position: relative; display: flex; align-items: center; gap: 6px; padding: 4px 6px 4px 4px; border-radius: 22px; border: 1px solid var(--tl-border-strong); background: var(--tl-card); cursor: grab; touch-action: none; user-select: none; }
.colors .tile.sel { border-color: var(--tl-primary); box-shadow: 0 0 0 1px var(--tl-primary); }
.colors .tile .num { position: absolute; top: -7px; left: -4px; font-size: 10px; font-family: var(--tl-mono); background: var(--tl-card); color: var(--tl-text-2); border-radius: 6px; padding: 0 3px; }
.colors .sw, .palette .sw { width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(128, 128, 128, 0.45); flex: none; padding: 0; }
.sw.unlit { background: repeating-linear-gradient(45deg, transparent 0 4px, rgba(128, 128, 128, 0.5) 4px 6px); }
.colors .dots { display: flex; align-items: center; gap: 2px; }
.colors .dots button { width: 28px; height: 28px; border-radius: 50%; border: none; background: var(--tl-track); color: var(--tl-text); }
.colors .dots input { width: 40px; text-align: center; border: none; background: transparent; color: var(--tl-text); font: inherit; -moz-appearance: textfield; }
.colors .dots input::-webkit-inner-spin-button { -webkit-appearance: none; }
.add-tile { width: 40px; height: 40px; border-radius: 50%; border: 1px dashed var(--tl-border-strong); background: transparent; color: var(--tl-text-2); display: flex; align-items: center; justify-content: center; }
.palette { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.palette .sw { cursor: grab; touch-action: none; }
.drag-ghost { position: fixed; z-index: 30; pointer-events: none; opacity: 0.85; }
.dragging { opacity: 0.35; }
.drop-before { box-shadow: -3px 0 0 var(--tl-primary) !important; }
.drop-after { box-shadow: 3px 0 0 var(--tl-primary) !important; }
.drop-on { box-shadow: 0 0 0 3px var(--tl-primary) !important; }

/* Schedule */
.sch-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.sch-head .muted { flex: 1 1 300px; }
.sch-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; align-items: start; }
.daily-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--tl-divider); }
.daily-row .what { flex: 1; min-width: 0; display: flex; flex-direction: column; border: none; background: transparent; color: var(--tl-text); text-align: left; padding: 0; }
.daily-row .what small { color: var(--tl-text-2); font-size: 12px; }
.daily-edit { display: grid; gap: 14px; padding: 4px 0 14px; }
.day24 { position: relative; height: 10px; border-radius: 5px; background: var(--tl-track); overflow: hidden; }
.day24 i { position: absolute; top: 0; bottom: 0; background: var(--tl-primary); }
.hours { display: flex; justify-content: space-between; font-family: var(--tl-mono); font-size: 10px; color: var(--tl-text-2); margin-top: 2px; }
.combo { display: flex; flex-direction: column; gap: 6px; }
.combo .item { display: flex; align-items: center; gap: 10px; padding: 4px 4px 4px 10px; border-radius: 8px; border: 1px solid var(--tl-divider); }
.combo .item > span:nth-child(2) { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.bar { display: flex; height: 6px; border-radius: 3px; overflow: hidden; max-width: 160px; }
.bar i { flex: 1; }
.timeline { display: flex; height: 28px; border-radius: 6px; overflow: hidden; }
.timeline i { flex: 1; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 11px; color: #fff; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6); }
.timeset { display: flex; flex-direction: column; gap: 6px; }
.gantt { display: flex; flex-direction: column; }
.gantt-row { display: grid; grid-template-columns: minmax(150px, 220px) minmax(0, 1fr); align-items: center; min-height: 44px; border-top: 1px solid var(--tl-divider); }
.gantt-row.head { min-height: 28px; border-top: none; font-size: 12px; color: var(--tl-text-2); }
.gantt-row .who { display: flex; flex-direction: column; align-items: flex-start; gap: 0; padding: 4px 8px 4px 2px; border: none; background: transparent; color: var(--tl-text); text-align: left; min-width: 0; }
.gantt-row .who b { font-weight: 500; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gantt-row .who small { color: var(--tl-text-2); font-size: 12px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gantt-row button.who:hover b { color: var(--tl-primary-text); }
.track { position: relative; height: 100%; min-height: 44px; display: grid; grid-template-columns: ${DAYS_IN_MONTH.map((d) => `${d}fr`).join(" ")}; }
.track > span { border-left: 1px solid var(--tl-divider); }
.gantt-row.head .track { min-height: 28px; }
.gantt-row.head .track > span { border-left: none; padding-left: 4px; display: flex; align-items: center; }
.track .span { position: absolute; top: 14px; bottom: 14px; border-radius: 5px; border: none; padding: 0; min-width: 5px; }
.track .span.waiting { opacity: 0.55; outline: 1px dashed var(--tl-text-2); }
.track .today { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--tl-primary); pointer-events: none; }
.gantt-row.saving { opacity: 0.6; }
@media (max-width: 700px) { .gantt-row { grid-template-columns: 110px minmax(0, 1fr); } }
.month { display: flex; flex-direction: column; gap: 2px; }
.month .dow, .month .week > span:not(.bars) { text-align: left; }
.month .dow { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); font-size: 12px; color: var(--tl-text-2); padding: 0 6px; }
.month .week { position: relative; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); min-height: 84px; border-top: 1px solid var(--tl-divider); }
.month .week > span { padding: 4px 6px; border-left: 1px solid var(--tl-divider); cursor: pointer; }
.month .week > span.out { color: var(--tl-disabled); }
.month .week > span.today b { background: var(--tl-primary); color: var(--tl-on-primary); border-radius: 10px; padding: 0 6px; }
.month .week b { font-weight: 500; font-size: 12px; }
.month .bars { position: absolute; left: 0; right: 0; top: 26px; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; pointer-events: none; }
.month .bars button { pointer-events: auto; min-height: 20px; margin: 0 2px; border-radius: 4px; border: none; color: #fff; font-size: 11px; text-align: left; padding: 0 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6); }
.list { display: flex; flex-direction: column; }
.list > button, .waiting { display: grid; grid-template-columns: 14px minmax(140px, 1.3fr) minmax(120px, 1fr) minmax(120px, 1fr) auto; align-items: center; gap: 12px; min-height: 48px; padding: 6px 8px; border: none; border-top: 1px solid var(--tl-divider); background: transparent; color: var(--tl-text); text-align: left; width: 100%; }
.list > button > i, .waiting > i { width: 12px; height: 12px; border-radius: 50%; }
.list > button:hover, .waiting:hover { background: var(--tl-primary-tint); }
@media (max-width: 700px) { .list > button, .waiting { grid-template-columns: 14px minmax(0, 1fr) auto; } .list > button > span:nth-child(4), .waiting > span:nth-child(4), .list > button > .note, .waiting > .note { display: none; } }
.drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 15; width: min(440px, 100vw); overflow: auto; background: var(--tl-card); border-left: 1px solid var(--tl-divider); box-shadow: -8px 0 32px rgba(0, 0, 0, 0.3); padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.dates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.dates.stacked { grid-template-columns: minmax(0, 1fr); }
.years { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
.years li { display: flex; flex-wrap: wrap; gap: 4px 10px; }
.clash { color: var(--tl-error-text); }

/* Device */
.device-layout { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 2fr); gap: 16px; align-items: start; }
@media (max-width: 900px) { .device-layout { grid-template-columns: minmax(0, 1fr); } }
.device-layout > .col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.small-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.controller { display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: 10px; border: 1px solid var(--tl-divider); background: transparent; color: var(--tl-text); text-align: left; width: 100%; }
.controller[aria-current="true"] { border-color: var(--tl-primary); background: var(--tl-primary-tint); }
.controller .what { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.controller .what small { font-family: var(--tl-mono); font-size: 12px; color: var(--tl-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.controller .state { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--tl-text-2); }
.big-value { font-size: 26px; font-family: var(--tl-mono); }
.facts { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 16px; }
.facts dt { color: var(--tl-text-2); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.led-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
.led-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.session { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 12px; background: var(--tl-amber-tint); border: 1px solid var(--tl-amber-bd); }
.session small { display: block; color: var(--tl-text-2); }
.table-wrap { overflow-x: auto; }
.ports { border-collapse: collapse; width: 100%; }
.ports th { text-align: left; font-size: 12px; font-weight: 500; color: var(--tl-text-2); padding: 0 12px 6px 0; }
.ports td { padding: 4px 12px 4px 0; }
.ports tr.bad .input { border-color: var(--tl-error); }
.wizard { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; border: 1px solid var(--tl-divider); }
.wizard .actions .btn { color: var(--tl-text); }

/* Sheets, help, walkthrough, toast */
.chooser { position: fixed; inset: 0; z-index: 25; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; padding: 16px; }
.sheet { width: min(480px, 100%); max-height: calc(100vh - 32px); overflow: auto; background: var(--tl-card); color: var(--tl-text); border-radius: 16px; padding: 22px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4); }
.sheet:focus { outline: none; }
.sheet.help { width: min(620px, 100%); }
.sheet.help h3 { margin-top: 6px; }
.opts { display: flex; flex-direction: column; gap: 6px; }
.opt { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 12px; min-height: 48px; padding: 8px 14px; border-radius: 10px; border: 1px solid var(--tl-divider); background: transparent; color: var(--tl-text); text-align: left; font-weight: 500; }
.opt:hover { border-color: var(--tl-primary); background: var(--tl-primary-tint); }
.opt .when { color: var(--tl-text-2); font-weight: 400; font-size: 13px; }
.opt .why { grid-column: 1 / -1; color: var(--tl-text-2); font-weight: 400; font-size: 12.5px; }
.foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.tour { position: fixed; inset: 0; z-index: 26; }
.tour .spot { position: fixed; border-radius: 12px; box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.55); pointer-events: none; }
.tour .tip { position: fixed; background: var(--tl-card); color: var(--tl-text); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4); }
.tour .tip:focus { outline: none; }
.tour .count { font-size: 12px; color: var(--tl-text-2); }
.toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 40; max-width: min(560px, calc(100vw - 32px)); padding: 12px 16px; border-radius: 10px; background: var(--tl-text); color: var(--tl-bg); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.3); }
.toast.error { background: var(--tl-error); color: #fff; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

class TrimlightPanel extends HTMLElement {
  constructor() {
    super();
    const today = new Date();
    this._s = {
      tab: "live", source: null, draft: null, selected: 0, live: null, chooser: null, picked: null, editing: false,
      fxQuery: "", fxMotion: "All", fxColour: "All", fx: null, fxSpeed: 100, fxLength: 30, fxReverse: false, fxBright: 255, fxName: "",
      music: null, musicColour: "#ff0000", musicLength: 70, musicSens: 13, musicSource: null,
      view: "year", month: new Date(today.getFullYear(), today.getMonth(), 1), drawer: null,
      daily: null, combined: null, dailyOpen: null,
      led: null, ports: null, ctlName: null,
      liveDraft: null, side: "front", playing: true, menu: false, picker: false, sceneQuery: "", sceneFilter: "all",
    };
    this._busy = false;
    this._t = 0;
  }

  set narrow(value) {
    this.toggleAttribute("narrow", !!value);
  }

  set panel(value) {
    this._panel = value;
  }

  set route(value) {
    this._route = value;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._host) this._setup();
    this.setAttribute("theme", hass.themes && hass.themes.darkMode ? "dark" : "light");
    const lights = trimlightLights(hass);
    if (!lights.includes(this._entity)) this._entity = lights[0];
    this._lights = lights;
    if (!this._entity) {
      this._content.innerHTML = `<div class="empty">No Trimlight controller is set up yet. Add the Trimlight Edge (Local) integration first.</div>`;
      return;
    }
    if (this._data) {
      // Home Assistant hands over a new state object on every change anywhere; redrawing only on this controller's changes keeps clicks from being lost.
      const light = hass.states[this._data.entities.light];
      const mode = hass.states[this._data.entities.mode];
      const key = `${light && light.last_updated}|${mode && mode.state}`;
      if (key !== this._nowKey) {
        this._nowKey = key;
        this._renderNow();
      }
    }
    this._host.update(hass, this._entity);
  }

  connectedCallback() {
    this._animate = true;
    this._leaving = false;
    requestAnimationFrame((t) => this._frame(t));
    this._ledTimer();
    if (this._data) {
      this._pickWhatIsOn();
      this._safeRender();
    }
  }

  disconnectedCallback() {
    this._animate = false;
    this._ledTimer();
    if (!this._leaving && this._shouldRemind()) this._toastStillOn();
  }

  _setup() {
    loadHaControls().then((ok) => {
      if (!ok) return;
      this._haControls = true;
      this._safeRender();
    });
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style>
      <div class="page">
        <header class="top"></header>
        <main><div class="notes"></div><div class="banner-host"></div><div class="content"><div class="empty">Loading…</div></div></main>
        <div class="chooser-host"></div>
        <div class="tour-host"></div>
      </div>`;
    this._pageEl = root.querySelector(".page");
    this._topEl = root.querySelector(".top");
    this._notesEl = root.querySelector(".notes");
    this._bannerEl = root.querySelector(".banner-host");
    this._content = root.querySelector(".content");
    this._chooserEl = root.querySelector(".chooser-host");
    this._tourEl = root.querySelector(".tour-host");
    root.addEventListener("click", (ev) => this._onClick(ev));
    root.addEventListener("pointerdown", (ev) => this._dragStart(ev));
    this._onDragMove = (ev) => this._dragMove(ev);
    this._onDragEnd = (ev) => this._dragEnd(ev);
    root.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (this._tourStep != null) this._endTour();
      this._s.chooser = null;
      this._helpOpen = false;
      this._renderChooser();
      if (this._s.menu || this._s.picker) {
        this._s.menu = false;
        this._s.picker = false;
        this._renderTop();
      }
    });
    window.addEventListener("resize", () => { if (this._tourStep != null) this._renderTour(); });
    window.addEventListener("beforeunload", (ev) => {
      if (this._shouldRemind()) {
        ev.preventDefault();
        ev.returnValue = "";
      }
    });
    window.addEventListener("click", (ev) => this._guardLeave(ev), true);
    root.addEventListener("input", (ev) => this._onInput(ev));
    root.addEventListener("change", (ev) => this._onChange(ev));
    root.addEventListener("focusout", () => setTimeout(() => this._flushPending(), 0));
    root.addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches('[role="button"]')) {
        ev.preventDefault();
        ev.target.click();
      }
    });
    this._host = new StateHost((data) => this._onData(data), (error) => this._toast(error, true));
  }

  _frame(time) {
    if (!this._animate) return;
    if (this._data && !document.hidden && this.offsetParent !== null) {
      if (this._s.playing && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) this._t = time / 100;
      this._paintStage();
      const left = this.shadowRoot.querySelector(".left");
      if (left && time - (this._tickedAt || 0) >= 1000) {
        this._tickedAt = time;
        left.textContent = countdown(left.dataset.until);
      }
    }
    requestAnimationFrame((t) => this._frame(t));
  }

  _loadHouse() {
    const entity = this._entity;
    this._houseFor = entity;
    this._houseInfo = undefined;
    this._houseFailed = false;
    const module = import(`/${DOMAIN}/trimlight-house3d.js?v=${PAGE_VERSION}`);
    const info = this._hass.callWS({ type: `${DOMAIN}/house`, entity_id: entity }).catch(() => null);
    info.then((found) => {
      if (this._houseFor !== entity) return;
      this._houseInfo = found;
      this._refreshHouse();
    });
    Promise.all([module, info])
      .then(async ([three, found]) => {
        let model = null;
        if (found) {
          try {
            const response = await this._hass.fetchWithAuth(`/api/${DOMAIN}/house/${entity}?v=${encodeURIComponent(found.uploaded)}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            model = await three.loadModel(await response.arrayBuffer());
          } catch (err) {
            this._houseFailed = true;
          }
        }
        if (this._houseFor !== entity) return;
        const before = this._house3d;
        this._house3d = three.createHouse3d(model);
        if (before) before.dispose();
        if (this._data) this._safeRender();
        this._refreshHouse();
      })
      .catch(() => { this._house3d = null; });
  }

  _onData(data) {
    // A copy onto the controller, and a controller that stays out of reach, change no entity, which is what normally tells the page to read the state again.
    clearTimeout(this._copyPoll);
    if (data.unreachable) {
      this._data = null;
      this._unreachable = data.unreachable;
      this._renderUnreachable();
      this._copyPoll = setTimeout(() => this._host.reload(), 30000);
      return;
    }
    if (this._houseFor !== this._entity) this._loadHouse();
    this._unreachable = null;
    const first = !this._data;
    this._data = data;
    if (data.copying) this._copyPoll = setTimeout(() => this._host.reload(), 2000);
    if (data.control && data.control.by === "schedule") this._tookOver = false;
    if (first) this._pickWhatIsOn(true);
    const s = this._s;
    if (first) {
      if (data.music) {
        s.musicColour = data.music.color || s.musicColour;
        s.musicLength = data.music.length || s.musicLength;
        s.musicSens = data.music.sensitivity || s.musicSens;
      }
      if (data.current && data.current.kind === "music") s.music = data.music.effects.indexOf(data.current.effect);
      if (data.current && data.current.kind === "builtin") {
        Object.assign(s, { fxSpeed: data.current.speed, fxLength: data.current.length || 30, fxReverse: data.current.reverse, fxBright: data.current.brightness });
      }
      this._maybeTour();
    }
    if (typeof s.source === "number" && !this._effect(s.source)) Object.assign(s, { source: null, draft: null, live: null, editing: false });
    if (!this._data.control || this._data.control.by !== "you") this._showingName = null;
    if (!s.daily || !s.daily.some((d) => d.dirty)) s.daily = data.daily.map((d) => this._dailyDraft(d));
    if (!s.combined || !s.combined.dirty) s.combined = this._combinedDraft();
    if (!s.ports || !s.ports.dirty) s.ports = this._portsDraft(data.device);
    const session = data.device && data.device.led_session;
    if (session) this._ledDeadline = Date.now() + session.seconds_left * 1000;
    else if (!this._busy) s.led = null;
    this._ledTimer();
    // A reload after every light update must not rebuild the page under someone typing or dragging a slider.
    const active = this.shadowRoot.activeElement;
    if (!first && (this._drag || (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)))) this._pending = true;
    else this.render();
  }

  _flushPending() {
    const active = this.shadowRoot.activeElement;
    if (this._pending && !(active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName))) {
      this._pending = false;
      this.render();
    }
  }

  _effect(id) {
    return this._data.effects.find((e) => e.id === id);
  }

  _effectByName(name) {
    return this._data.effects.find((e) => e.name === name);
  }

  _colourOf(name) {
    const effect = this._effectByName(name === this._data.combined_name && this._data.combined ? this._data.combined.effects[0] : name);
    if (effect && effect.kind === "pattern") {
      const lit = effect.colors.find((c) => c.color && c.color !== "#000000");
      if (lit) return lit.color === "#ffffff" ? "#c9c3b4" : lit.color;
    }
    if (effect && effect.kind === "builtin") return describeBuiltin(effect.effect).colours[0];
    return "var(--accent)";
  }

  /* ---------- Rendering ---------- */

  render() {
    if (!this._data) return;
    const s = this._s;
    this._renderNow();
    this._notesEl.innerHTML = this._reloadNote() + this._contentsNote();
    const views = { live: this._live, effects: this._effects, music: this._music, scenes: this._scenes, schedule: this._schedules, device: this._device };
    this._content.innerHTML = (views[s.tab] || this._live).call(this);
    const drawer = this.shadowRoot.querySelector(".drawer");
    if (drawer) drawer.remove();
    if (s.tab === "schedule" && s.drawer) this._pageEl.insertAdjacentHTML("beforeend", this._drawerView());
    this._mountHaControls();
    if (this._house3d) this._house3d.attach(this._content.querySelector(".three-host"));
    this._paintedKey = null;
    this._paintStage();
  }

  /* The top bar and the status line, which follow the light's state between reloads. */
  _renderNow() {
    if (!this._data) return;
    this._renderTop();
    this._bannerEl.innerHTML = this._banner();
  }

  _renderTop() {
    const s = this._s;
    const data = this._data;
    const hass = this._hass;
    const nameOf = (id) => (hass.states[id] && hass.states[id].attributes.friendly_name) || id;
    const up = (id) => hass.states[id] && hass.states[id].state !== "unavailable";
    const lights = this._lights || [];
    const name = (data.device && data.device.name) || nameOf(this._entity);
    const picker = lights.length < 2
      ? `<span class="picker"><span class="dot-ok ${up(this._entity) ? "" : "down"}" aria-hidden="true"></span>${esc(name)}</span>`
      : `<div class="more-wrap"><button class="picker" type="button" data-act="picker" aria-haspopup="menu" aria-expanded="${s.picker}" aria-label="Controller: ${esc(name)}">
          <span class="dot-ok ${up(this._entity) ? "" : "down"}" aria-hidden="true"></span>${esc(name)}${svg(ICON.chevron, 18)}</button>
        ${s.picker ? `<div class="more-menu left" role="menu">${lights.map((id) => `<button type="button" role="menuitemradio" aria-checked="${id === this._entity}" data-act="controller" data-key="${esc(id)}"><span class="dot-ok ${up(id) ? "" : "down"}" aria-hidden="true"></span>${esc(id === this._entity ? name : nameOf(id))}</button>`).join("")}</div>` : ""}</div>`;
    const mode = this._modeKey();
    const sync = this._topEl.querySelector(".sync");
    this._topEl.innerHTML = `<div class="topbar">
        <button class="menu-btn" type="button" data-act="menu" aria-label="Open the sidebar">${svg(ICON.menu, 22)}</button>
        <span class="title">Trimlight</span>${picker}<span class="sync" role="status" ${sync && !sync.hidden ? "" : "hidden"}>Saving…</span><span class="grow"></span>
        <div class="seg modes" role="group" aria-label="Off, Manual or Schedule">${MODE_BUTTONS.map(([key, label, act]) => `<button type="button" data-act="${act}" data-key="${key}" aria-pressed="${mode === key}">${svg({ off: ICON.power, manual: ICON.hand, schedule: ICON.clock }[key], 16)}${label}</button>`).join("")}</div>
        <div class="more-wrap"><button class="icon-btn more-btn" type="button" data-act="more" aria-label="More options" aria-haspopup="menu" aria-expanded="${s.menu}">${MORE}</button>
          ${s.menu ? `<div class="more-menu" role="menu"><button type="button" role="menuitem" data-act="help">Help</button><button type="button" role="menuitem" data-act="tab" data-key="device">Device settings</button><a role="menuitem" href="/config/integrations/integration/${DOMAIN}">Trimlight in Home Assistant</a></div>` : ""}</div>
      </div>
      <div class="tabs" role="tablist" aria-label="Trimlight">${TABS.map(([key, label]) => `<button type="button" role="tab" data-act="tab" data-key="${key}" aria-selected="${s.tab === key}">${label}</button>`).join("")}</div>`;
  }

  /* Which of Off, Manual and Schedule matches what the lights are doing. */
  _modeKey() {
    const c = this._data.control || {};
    if (c.by === "schedule") return "schedule";
    if (c.by === "music") return "music";
    return this._litState() ? "manual" : "off";
  }

  _banner() {
    const c = this._data.control || {};
    const status = this._status();
    const light = this._hass.states[this._data.entities.light];
    const busy = light && light.attributes.controller_busy;
    const lit = this._litState();
    let kind = status.kind === "hold" ? (lit ? "manual" : "off") : status.kind;
    let title;
    let action;
    if (status.kind === "schedule") {
      title = "Schedule is running.";
      action = this._s.tab === "schedule" ? null : ["View schedule", "tab", "schedule"];
    } else if (status.kind === "music") {
      title = "Following music.";
      action = this._s.tab === "music" ? null : ["Open music", "tab", "music"];
    } else {
      title = !lit ? "Lights are off." : c.by === "app" ? "Changed in the Trimlight app." : "Manual.";
      action = ["Resume schedule", "resume", ""];
    }
    if (kind === "hold") kind = "manual";
    const path = { schedule: ICON.clock, manual: ICON.hand, off: ICON.power, music: ICON.music }[kind];
    const left = status.until ? ` <span class="left" data-until="${esc(status.until)}">${countdown(status.until)}</span>` : "";
    return `<div class="banner ${kind}" role="status"><span class="b-icon">${svg(path, 20)}</span>
      <span class="b-text"><strong>${esc(title)}</strong> <span class="muted">${esc(status.detail)}</span>${left}</span>
      ${action ? `<button class="link-btn" type="button" data-act="${action[1]}" data-key="${action[2]}">${action[0]}</button>` : ""}
      ${busy ? `<span class="busy-note">${esc(BUSY_TEXT)}</span>` : ""}</div>`;
  }

  /* A different controller after an address change, a copy onto the controller under way, or one that failed. */
  _renderUnreachable() {
    const u = this._unreachable;
    const since = u.since ? `, and hasn't had an answer since ${new Date(u.since).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "";
    this._topEl.innerHTML = `<div class="topbar"><button class="menu-btn" type="button" data-act="menu" aria-label="Open the sidebar">${svg(ICON.menu, 22)}</button><span class="title">Trimlight</span></div>`;
    this._notesEl.innerHTML = "";
    this._bannerEl.innerHTML = "";
    this._content.innerHTML = `<div class="card unreachable"><h2>Home Assistant can't reach the Trimlight controller</h2>
      <p class="sub">It's trying ${esc(u.name)} at ${esc(u.host)}${since}.</p>
      <p>If the controller's address changed, or it was replaced with a new one, change the address. Otherwise check that the controller has power and is on your network.</p>
      ${this._addressButtons(u.repair)}</div>`;
  }

  _addressButtons(repair) {
    return `<div class="row address-buttons">${repair ? `<button class="btn primary" type="button" data-act="go" data-key="/config/repairs">Fix it in Repairs</button>` : ""}
      <button class="btn ${repair ? "" : "primary"}" type="button" data-act="go" data-key="/config/integrations/integration/${DOMAIN}">Change the address</button></div>
      <p class="note">Change the address opens the integration in Home Assistant's settings. Use ⋮, then Reconfigure.</p>`;
  }

  _contentsNote() {
    const data = this._data;
    if (data.reachable === false) {
      const since = data.unreachable_since ? ` since ${new Date(data.unreachable_since).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "";
      return `<div class="warn-box contents-note"><b>Home Assistant can't reach the controller at ${esc((data.device || {}).host)}${since}.</b>
        <span>What's shown here is what it last read. If the controller's address changed, or it was replaced with a new one, change the address.</span>${this._addressButtons(data.repair)}</div>`;
    }
    const copying = data.copying;
    if (copying) {
      return `<div class="warn-box copy-note" role="status"><b>Copying onto the controller: ${copying.done} of ${copying.total}.</b><span>${esc(copying.step)}. Each schedule takes about 15 seconds while the controller saves it. You can leave this page; the copy carries on.</span></div>`;
    }
    const contents = data.contents;
    const failed = data.copy_error ? `<span class="copy-error">The last copy stopped: ${esc(data.copy_error)}</span>` : "";
    if (!contents) return failed ? `<div class="warn-box">${failed}</div>` : "";
    if (!contents.differences) {
      return `<div class="warn-box contents-note"><b>This is a different controller.</b>
        <span>Home Assistant has no copy of your setup.</span>${failed}
        <span class="row"><button class="btn primary" type="button" data-act="restore-file">Restore from a file…</button><button class="btn ghost" type="button" data-act="contents-keep">Keep as is</button></span></div>`;
    }
    const saved = contents.saved ? ` Home Assistant's copy is from ${new Date(contents.saved).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.` : "";
    return `<div class="warn-box contents-note"><b>This controller doesn't have your setup.</b>
      ${saved ? `<span>${saved.trim()}</span>` : ""}${failed}
      <span class="row"><button class="btn primary" type="button" data-act="contents-copy">Copy</button><button class="btn ghost" type="button" data-act="contents-keep">Keep as is</button><button class="btn ghost" type="button" data-act="restore-file">Restore from a file…</button></span></div>`;
  }


  async _downloadBackup() {
    try {
      const backup = await this._hass.callWS({ type: `${DOMAIN}/backup`, entity_id: this._entity });
      const name = (backup.name || "trimlight").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: "application/json" }));
      a.download = `${name}-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (err) {
      this._toast(err.message || String(err), true);
    }
  }

  _pickRestoreFile() {
    let input = this.shadowRoot.querySelector('[data-in="restore-file"]');
    if (!input) {
      input = document.createElement("input");
      Object.assign(input, { type: "file", accept: ".json,application/json", hidden: true });
      input.dataset.in = "restore-file";
      this._chooserEl.append(input);
    }
    input.value = "";
    input.click();
  }

  async _previewRestore(file) {
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch (err) {
      this._toast("This file isn't a Trimlight backup", true);
      return;
    }
    try {
      const preview = await this._hass.callWS({ type: `${DOMAIN}/restore`, entity_id: this._entity, backup, preview: true });
      this._s.chooser = { kind: "restore", backup, preview };
      this._renderChooser();
    } catch (err) {
      this._toast(err.message || String(err), true);
    }
  }

  _reloadNote() {
    const version = this._data.version;
    return version && version !== PAGE_VERSION
      ? `<div class="warn-box"><b>Version ${esc(version)} is installed.</b><span>This page is still version ${PAGE_VERSION}. Reload it to use the new version.</span><button class="btn tonal" type="button" data-act="reload-page">Reload</button></div>`
      : "";
  }

  _modeState() {
    const entity = this._data.entities.mode;
    const state = (entity && this._hass.states[entity] && this._hass.states[entity].state) || this._data.switch_state;
    if (this._modeShown === state) this._modeShown = null;
    return this._modeShown || state;
  }

  _litState() {
    const light = this._hass.states[this._data.entities.light];
    const state = light ? light.state === "on" : !!(this._data.control && this._data.control.lit);
    if (this._litShown === state) this._litShown = null;
    return this._litShown === null || this._litShown === undefined ? state : this._litShown;
  }

  _heldByYou(until) {
    const minutes = this._data.control.hold_minutes;
    return { by: "you", until: until !== undefined ? until : minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null, window: null };
  }

  _windowAt(iso) {
    const t = new Date(iso).getTime();
    const lit = (this._data.control.windows || []).filter((w) => new Date(w.start).getTime() <= t && t < new Date(w.end).getTime());
    return lit.find((w) => w.kind === "calendar") || lit[0] || null;
  }

  _nextChange() {
    const now = Date.now();
    const times = (this._data.control.windows || []).flatMap((w) => [w.start, w.end]).map((x) => new Date(x).getTime()).filter((x) => x > now);
    return times.length ? new Date(Math.min(...times)).toISOString() : null;
  }

  _thenText(iso) {
    const w = this._windowAt(iso);
    return w ? `your schedule shows ${w.effect || "a saved effect"}` : "your schedule turns the lights off";
  }

  _disabled() {
    const c = this._data.control || {};
    return c.by === "you" && !c.until && !this._litState();
  }

  _status() {
    const c = this._data.control || {};
    if (c.by === "music") {
      const id = c.music && c.music.speaker;
      const speaker = (id && this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || "a speaker";
      return { kind: "music", pill: "Following music", detail: `Following the music on ${speaker}. When it stops, the lights go back to what they showed.` };
    }
    if (c.by === "schedule") {
      if (c.window) return { kind: "schedule", pill: "On schedule", detail: c.window.all_day ? "On all day." : `On until ${clockTime(c.window.end)}, then ${this._thenText(c.window.end)}.` };
      const next = (c.windows || []).find((w) => new Date(w.start).getTime() > Date.now());
      if (next) return { kind: "schedule", pill: "On schedule", detail: next.all_day ? `Next on ${dayWord(next.start)}, all day: ${next.effect || "a saved effect"}.` : `Next on ${dayWord(next.start)} at ${clockTime(next.start)}: ${next.effect || "a saved effect"}.` };
      const later = this._nextSchedule();
      return { kind: "schedule", pill: "On schedule", detail: later.startsWith("next: ") ? `Next on ${later.slice(6)}.` : `${later.charAt(0).toUpperCase()}${later.slice(1)}.` };
    }
    if (this._disabled()) return { kind: "off", pill: "Disabled", detail: "The lights stay off and your schedules are paused until you select Manual or Schedule." };
    const who = c.by === "app" ? "Changed in the Trimlight app" : this._litState() ? "On" : "Off";
    if (!c.until) return { kind: "hold", pill: `${who} · until you change it`, detail: "Your schedules are paused until you select Schedule." };
    return { kind: "hold", pill: who, until: c.until, detail: `Until ${clockTime(c.until)}, then ${this._thenText(c.until)}.` };
  }

  _holdOptions() {
    const now = Date.now();
    const change = this._nextChange();
    const options = HOLD_LENGTHS.map((m) => {
      const end = new Date(now + m * 60000).toISOString();
      return { length: String(m), label: HOLD_LABELS[m], when: `until ${clockTime(end)}`, end };
    });
    if (change) options.push({ length: "schedule", label: "Until the schedule changes", when: `at ${clockTime(change)}`, why: `Then ${this._thenText(change)}.`, end: change });
    options.push({ length: "forever", label: "Until I change it", when: "", why: "Your schedules stay paused until you select Schedule.", end: null });
    return options;
  }

  _choose(title, go) {
    this._s.chooser = { title, go };
    this._renderChooser();
  }

  _renderChooser() {
    const chooser = this._s.chooser;
    if (!chooser) {
      if (!this._helpOpen) this._chooserEl.innerHTML = "";
      return;
    }
    this._helpOpen = false;
    if (chooser.kind === "house" || chooser.kind === "replace") {
      this._chooserEl.innerHTML = chooser.kind === "house" ? this._houseSheet() : this._replaceSheet();
      this._chooserEl.querySelector(".sheet").focus();
      return;
    }
    if (chooser.kind === "restore") {
      const { preview } = chooser;
      const from = [preview.name, preview.saved ? new Date(preview.saved).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : null].filter(Boolean).join(", ");
      this._chooserEl.innerHTML = `<div class="chooser" data-act="choose-cancel"><div class="sheet restore-sheet" role="dialog" aria-modal="true" aria-labelledby="choose-title" data-act="noop" tabindex="-1">
          <h2 id="choose-title">Copy this backup onto the controller?</h2>
          <p class="sub">${from ? `Backup of ${esc(from)}. ` : ""}${preview.differences.length ? "Copying replaces the controller's schedules with the backup's." : "The controller already matches this backup."}${preview.settings ? " Home Assistant's settings in the backup are copied too." : ""}</p>
          <div class="foot"><button class="btn ghost" type="button" data-act="choose-cancel">Cancel</button><button class="btn primary" type="button" data-act="restore-go">Copy to this controller</button></div>
        </div></div>`;
      this._chooserEl.querySelector(".sheet").focus();
      return;
    }
    this._chooserEl.innerHTML = `<div class="chooser" data-act="choose-cancel"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="choose-title" data-act="noop" tabindex="-1">
        <h2 id="choose-title">${esc(chooser.title)}</h2>
        <p class="sub">Then your schedules take over again. Until then, anything else you pick shows straight away.</p>
        <div class="opts">${this._holdOptions().map((o) => `<button type="button" class="opt" data-act="choose" data-key="${o.length}">
          <span>${esc(o.label)}</span><span class="when">${esc(o.when)}</span>${o.why ? `<span class="why">${esc(o.why)}</span>` : ""}</button>`).join("")}</div>
        <div class="foot"><button class="btn ghost" type="button" data-act="choose-cancel">Cancel</button></div>
      </div></div>`;
    this._chooserEl.querySelector(".sheet").focus();
  }

  _takeOver(title, send) {
    const c = this._data.control;
    const fromSchedule = c.by === "schedule";
    this._choose(title, (length, end) => this._thenHold(send(end), length).then((ok) => { if (ok && fromSchedule) this._tookOver = true; }));
  }

  _thenHold(request, length) {
    return request.then((ok) => ok && this._ws("hold_for", { length: length === "schedule" || length === "forever" ? length : Number(length) }, null, { quiet: true }));
  }

  _keepEnd(request) {
    const until = this._data.control.until;
    return request.then((ok) => ok && this._ws("hold_for", until ? { until } : { length: "forever" }, null, { quiet: true, reload: false }));
  }

  _isOn() {
    return this._data.control.by === "you" && this._litState();
  }

  _patternSender(effect) {
    const s = this._s;
    const c = this._data.control;
    const before = { ...c };
    return (end) => {
      s.live = "pattern";
      const apply = () => { this._litShown = true; this._showingName = effect ? effect.name : null; s.liveDraft = null; Object.assign(c, this._heldByYou(end)); };
      const undo = () => { s.live = null; this._litShown = null; this._showingName = null; Object.assign(c, before); };
      return effect
        ? this._call(DOMAIN, "show_saved_effect", { effect_id: effect.id }, null, null, { apply, undo })
        : this._call(DOMAIN, "show_pattern", this._patternData(), null, null, { reload: false, apply, undo });
    };
  }

  _fxSender(index) {
    const s = this._s;
    const data = this._data;
    const c = data.control;
    const before = { ...c };
    return (end) => {
      s.live = "effect";
      return this._call(DOMAIN, "show_effect", this._effectData(), null, null, {
        reload: false,
        apply: () => { this._litShown = true; this._showingName = data.builtins[index]; s.liveDraft = null; Object.assign(c, this._heldByYou(end)); },
        undo: () => { s.live = null; this._litShown = null; this._showingName = null; Object.assign(c, before); },
      });
    };
  }

  _showIfOn(send) {
    if (this._isOn()) this._keepEnd(send(this._data.control.until));
  }

  _shouldRemind() {
    const c = this._data && this._data.control;
    return !!(this._tookOver && c && c.by === "you" && this._litState() && (!c.until || new Date(c.until) > Date.now()));
  }

  _stillOnText() {
    const c = this._data.control;
    const name = this._showingName || (this._hass.states[this._data.entities.light] || { attributes: {} }).attributes.effect || "Your pick";
    return c.until ? `${name} is on until ${clockTime(c.until)}. Your schedules are paused until then.` : `${name} is on until you select Schedule. Your schedules are paused until then.`;
  }

  _guardLeave(ev) {
    if (!this.isConnected || this._leaving || !this._shouldRemind() || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const anchor = ev.composedPath().find((n) => n.tagName === "A");
    if (!anchor || anchor.target || anchor.hasAttribute("download") || anchor.getAttribute("rel") === "external") return;
    let url;
    try {
      url = new URL(anchor.href);
    } catch (err) {
      return;
    }
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    this._remind(url.pathname + url.search + url.hash);
  }

  _remind(path) {
    this._s.chooser = null;
    this._helpOpen = true;
    this._leaveTo = path;
    this._chooserEl.innerHTML = `<div class="chooser" data-act="leave-stay"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="leave-title" data-act="noop" tabindex="-1">
        <h2 id="leave-title">Your lights are still on</h2>
        <p class="sub">${esc(this._stillOnText())}</p>
        <div class="opts">
          <button type="button" class="opt" data-act="leave-resume"><span>Back to schedule, then leave</span></button>
          <button type="button" class="opt" data-act="leave-on"><span>Leave them on</span></button>
        </div>
        <div class="foot"><button class="btn ghost" type="button" data-act="leave-stay">Stay here</button></div>
      </div></div>`;
    this._chooserEl.querySelector(".sheet").focus();
  }

  _leave() {
    this._leaving = true;
    this._helpOpen = false;
    this._chooserEl.innerHTML = "";
    window.history.pushState(null, "", this._leaveTo);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _toastStillOn() {
    const root = document.querySelector("home-assistant");
    if (!root) return;
    const entity = this._data.entities.light;
    const hass = this._hass;
    root.dispatchEvent(new CustomEvent("hass-notification", {
      detail: {
        message: `Trimlight: ${this._stillOnText()}`,
        duration: 15000,
        action: { text: "Back to schedule", action: () => hass.callService(DOMAIN, "resume_schedule", {}, { entity_id: entity }) },
      },
    }));
  }

  _pickWhatIsOn(opening = false) {
    const s = this._s;
    const data = this._data;
    if (!data || !this._isOn() || !data.current) return;
    const current = data.current;
    if (current.kind === "builtin" && data.builtins.indexOf(current.effect) >= 0) {
      Object.assign(s, { fx: data.builtins.indexOf(current.effect), picked: "effect", live: "effect" });
      if (!opening && s.tab === "scenes") s.tab = "effects";
    } else if (current.kind === "pattern") {
      const saved = this._savedMatch(current);
      this._openPattern(saved ? saved.id : "current");
      Object.assign(s, { picked: "pattern", live: "pattern" });
      if (!opening && s.tab === "effects") s.tab = "scenes";
      if (s.tab === "scenes") s.editing = true;
    }
  }

  _help() {
    this._s.chooser = null;
    this._helpOpen = true;
    this._chooserEl.innerHTML = `<div class="chooser" data-act="help-close"><div class="sheet help" role="dialog" aria-modal="true" aria-labelledby="help-title" data-act="noop" tabindex="-1">
        <h2 id="help-title">Help</h2>
        <h3>Off, Manual and Schedule</h3>
        <p><b>Schedule</b>: the lights follow your schedules (Schedule tab).</p>
        <p><b>Manual</b>: the lights show the scene or effect you pick, for the time you choose. The time left is shown at the top of the page. When it ends, the lights return to the schedule. Select <b>Schedule</b> to return earlier.</p>
        <p><b>Off</b>: the lights stay off and your schedules are paused, for example while you're away, until you select Manual or Schedule.</p>
        <h3>Scenes and effects</h3>
        <p>When the lights are in Manual, selecting a scene or effect shows it immediately, and changes are shown as you make them. When the lights follow the schedule or are off, nothing changes on the lights until you choose how long: selecting a scene on the Live tab asks, and so do Show on lights and Manual.</p>
        <p>In a scene, drag a colour to move it along the lights, or drag a colour from the palette onto one to change it.</p>
        <h3>Sunset and sunrise</h3>
        <p>A schedule can start or end at sunset or sunrise, with an optional offset. The controller only stores fixed times, so Home Assistant calculates the time and updates the controller every day. If the time is changed in the Trimlight app, the schedule keeps that fixed time, shows a warning, and Home Assistant sends a notification.</p>
        <h3>Where settings are stored</h3>
        <p>Schedules and saved scenes are stored on the controller, which runs them even when Home Assistant is off. Sunset, sunrise and holiday settings are stored in Home Assistant and included in its backups, and in a backup file from the Device tab.</p>
        <h3>Trimlight app and automations</h3>
        <p>Changes made in the Trimlight app or by an automation last for the time set on the Device tab.</p>
        <h3>Preview</h3>
        <p>The preview is an approximation and can differ from what the lights show.</p>
        <div class="foot"><button class="btn" type="button" data-act="tour">Start walkthrough</button><span class="grow"></span><button class="btn primary" type="button" data-act="help-close">Close</button></div>
      </div></div>`;
    this._chooserEl.querySelector(".sheet").focus();
  }

  async _maybeTour() {
    if (this._tourChecked) return;
    this._tourChecked = true;
    let seen = false;
    try {
      seen = !!(await this._hass.callWS({ type: "frontend/get_user_data", key: TOUR_KEY })).value;
    } catch (err) {
      try {
        seen = localStorage.getItem(TOUR_KEY) === "1";
      } catch (err2) {}
    }
    if (!seen) setTimeout(() => this._startTour(), 400);
  }

  _startTour() {
    this._helpOpen = false;
    this._s.chooser = null;
    this._renderChooser();
    this._tourStep = 0;
    this._renderTour();
  }

  _endTour() {
    this._tourStep = null;
    this._renderTour();
    this._hass.callWS({ type: "frontend/set_user_data", key: TOUR_KEY, value: true }).catch(() => {
      try {
        localStorage.setItem(TOUR_KEY, "1");
      } catch (err) {}
    });
  }

  _renderTour() {
    if (this._tourStep == null) {
      this._tourEl.innerHTML = "";
      return;
    }
    const step = TOUR[this._tourStep];
    const target = this.shadowRoot.querySelector(step.target);
    if (!target) {
      this._tourStep = this._tourStep + 1 < TOUR.length ? this._tourStep + 1 : null;
      if (this._tourStep == null) this._endTour();
      else this._renderTour();
      return;
    }
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
    const r = target.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 32);
    const left = Math.min(Math.max(16, r.left), window.innerWidth - width - 16);
    const place = r.bottom + 200 < window.innerHeight ? `top:${r.bottom + 14}px` : `bottom:${window.innerHeight - r.top + 14}px`;
    const last = this._tourStep === TOUR.length - 1;
    this._tourEl.innerHTML = `<div class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
        <div class="spot" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>
        <div class="tip" style="left:${left}px;width:${width}px;${place}" tabindex="-1">
          <span class="count">${this._tourStep + 1} of ${TOUR.length}</span>
          <h2 id="tour-title">${esc(step.title)}</h2>
          <p>${esc(step.text)}</p>
          <div class="row"><button class="btn ghost" type="button" data-act="tour-end">Skip</button><span class="grow"></span>
            ${this._tourStep ? '<button class="btn" type="button" data-act="tour-back">Back</button>' : ""}
            <button class="btn primary" type="button" data-act="${last ? "tour-end" : "tour-next"}">${last ? "Done" : "Next"}</button></div>
        </div></div>`;
    this._tourEl.querySelector(".tip").focus();
  }

  _nextSchedule() {
    const data = this._data;
    const now = new Date();
    for (let n = 0; n < 367; n++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
      const schedule = data.calendar.find((s) => covers(s, day.getMonth() + 1, day.getDate()));
      if (schedule) {
        const [h, m] = schedule.on.split(":").map(Number);
        if (n > 0 || h * 60 + m > now.getHours() * 60 + now.getMinutes()) {
          const when = schedule.on_sun ? sunLabel(schedule.on_sun).toLowerCase() : schedule.on;
          return `next: ${n === 0 ? "today" : n === 1 ? "tomorrow" : shortDay([day.getMonth() + 1, day.getDate()])}, ${schedule.effect || "a saved effect"} at ${when}`;
        }
      }
    }
    return data.daily.some((d) => d.enabled) ? "daily schedules only" : "no schedule ahead";
  }

  /* ---------- The preview ---------- */

  _stageHtml() {
    const ports = ((this._data.device && this._data.device.ports) || []).map((p, i) => ({ ...p, n: i + 1 })).filter((p) => p.enabled !== false && p.end >= p.start && p.start > 0);
    const leds = ports.reduce((sum, p) => sum + p.end - p.start + 1, 0);
    const caption = ports.length ? `Preview · port ${ports.map((p) => p.n).join(" + ")} · ${leds} LEDs` : "Preview";
    const flash = /strobe/.test(this._stageLook().motion) ? `<div class="row flash-row"><span class="label">Real flash speed</span><span class="grow"></span>
        <button class="switch" type="button" role="switch" data-act="real-flash" aria-checked="${!!this._s.realFlash}" aria-label="Real flash speed"></button></div>
      <p class="note flash-note" ${this._s.realFlash ? "hidden" : ""}>Slowed to 3 flashes a second. Faster flashing can trigger seizures in people with photosensitive epilepsy.</p>` : "";
    if (this._house3d) {
      const side = this._s.side === "back" ? "back" : "front";
      return `<div class="stage is-3d" role="group" aria-label="Approximate preview of the lights on the house"><div class="three-host"></div>
        <div class="turn" role="group" aria-label="Side of the house">${["front", "back"].map((key) => `<button type="button" data-act="turn" data-key="${key}" aria-pressed="${side === key}">${key === "front" ? "Front" : "Back"}</button>`).join("")}</div>
        ${this._canChangeHouse() ? `<button type="button" class="edit-house" data-act="house-edit" aria-label="Change the house" title="Change the house">${svg(ICON.pencil, 16)}</button>` : ""}
        <span class="hint">Drag to turn</span><span class="caption">${esc(caption)}</span></div>${flash}`;
    }
    return `<div class="stage" role="img" aria-label="Approximate preview of the lights on the roofline">${HOUSE}<span class="caption">${esc(caption)}</span></div>${flash}`;
  }

  /* What the preview on the current tab shows, in the shape ledColour takes. */
  _stageLook() {
    const s = this._s;
    const data = this._data;
    const off = { off: true, colors: [], dots: [], motion: "static", speed: 0, brightness: 0 };
    if (s.tab === "effects") return s.fx !== null && s.fx >= 0 ? this._previewOf({ kind: "builtin", effect: data.builtins[s.fx], reverse: s.fxReverse, length: s.fxLength }, s.fxSpeed, s.fxBright) : off;
    if (s.tab === "scenes") {
      const d = s.draft;
      return d ? { colors: d.colors.map((c) => c.color), dots: d.colors.map((c) => c.dots), motion: motionOf(d.mode), speed: d.speed, brightness: d.brightness } : off;
    }
    if (s.tab === "music") {
      const effect = s.music !== null && s.music >= 0 ? data.music.effects[s.music] : null;
      const colors = effect && effect.startsWith("Single") ? [s.musicColour] : RAINBOW;
      return { colors, dots: colors.map(() => 3), motion: "music", speed: 160, brightness: 255 };
    }
    const src = this._liveSource();
    if (src.off) return off;
    const item = this._liveItem(src);
    const d = this._liveDraft();
    if (item) return this._previewOf({ ...item, length: d.length }, d.speed, d.brightness);
    if (src.music) return { colors: RAINBOW, dots: RAINBOW.map(() => 3), motion: "music", speed: 160, brightness: 255 };
    if (src.combined) {
      const first = this._effectByName((data.combined && data.combined.effects[0]) || "");
      return first ? this._previewOf(first, first.speed, first.brightness) : off;
    }
    const light = this._hass.states[data.entities.light];
    const rgb = light && light.attributes.rgb_color;
    return { colors: [rgb ? `rgb(${rgb.join(",")})` : "#f4f1ea"], dots: [1], motion: "static", speed: 0, brightness: (data.current && data.current.brightness) || 255 };
  }

  _previewOf(item, speed, brightness) {
    if (item.kind === "pattern") return { colors: item.colors.map((x) => x.color), dots: item.colors.map((x) => x.dots), motion: motionOf(item.mode), speed, brightness };
    const d = describeBuiltin(item.effect || "");
    const colors = d.gap ? d.colours.flatMap((x) => [x, null]) : d.colours;
    const run = Math.max(1, Math.round((item.length || 30) / 3));
    return { colors, dots: colors.map(() => run), motion: motionOf(item.effect, !!item.reverse), speed, brightness };
  }

  _paintStage() {
    const stage = this._content.querySelector(".stage");
    if (!stage) return;
    const look = { ...this._stageLook(), realFlash: !!this._s.realFlash };
    const t = this._t;
    const key = `${JSON.stringify(look)}|${t}`;
    if (key === this._paintedKey && stage === this._paintedStage) return;
    this._paintedKey = key;
    this._paintedStage = stage;
    const three = this._house3d && stage.classList.contains("is-3d") ? this._house3d : null;
    const dots = three ? null : [...stage.querySelectorAll(".led")];
    const n = three ? three.count : dots.length;
    const lights = Array.from({ length: n }, (_, i) => ledColour(look, i, t, n));
    if (three) {
      three.paint(lights.map(([colour, level]) => (colour && level >= 0.02 ? [colour, Math.min(1, level)] : null)));
      return;
    }
    dots.forEach((el, i) => {
      const [colour, level] = lights[i];
      const lit = colour && level >= 0.02;
      el.style.background = lit ? colour : "";
      el.style.opacity = lit ? String(Math.max(0.1, Math.min(1, level))) : "";
      el.style.boxShadow = lit ? `0 0 ${Math.round(4 + 8 * level)}px ${colour}` : "";
    });
  }

  /* ---------- Live ---------- */

  _liveSource() {
    const data = this._data;
    const c = data.control || {};
    if (!this._litState()) return { off: true, name: "Lights off", from: "off" };
    const shown = this._showingName && this._effectByName(this._showingName);
    if (shown) return { effect: shown, name: shown.name, from: "hand" };
    if (c.by === "schedule" && c.window) {
      if (c.window.effect_id === COMBINED_ID) return { combined: true, name: data.combined_name, from: "schedule" };
      const effect = this._effect(c.window.effect_id);
      if (effect) return { effect, name: effect.name, from: "schedule" };
    }
    const current = data.current;
    const light = this._hass.states[data.entities.light];
    if (current && current.kind === "pattern") {
      const saved = this._savedMatch(current);
      return saved ? { effect: saved, name: saved.name, from: "hand" } : { current, name: "Unsaved pattern", from: "hand" };
    }
    if (current && current.kind === "builtin") return { current, name: current.effect, from: "hand" };
    if (current && current.kind === "music") return { music: true, name: current.effect || "Music", from: "hand" };
    return { color: true, name: (light && light.attributes.effect) || "Solid colour", from: "hand" };
  }

  _liveItem(src) {
    const item = src.effect || src.current;
    return item && (item.kind === "pattern" || item.kind === "builtin") ? item : null;
  }

  /* Brightness, speed and segment size on the Live tab, for the look it shows; changing the look starts them afresh. */
  _liveDraft() {
    const s = this._s;
    const src = this._liveSource();
    const item = this._liveItem(src);
    const key = src.effect ? `e${src.effect.id}` : `${src.name}|${item ? JSON.stringify(item) : ""}`;
    if (!s.liveDraft || s.liveDraft.key !== key) {
      const base = item || this._data.current || {};
      s.liveDraft = { key, speed: base.speed ?? 128, brightness: base.brightness ?? 255, length: base.length || 30, dirty: false };
    }
    return s.liveDraft;
  }

  _slider(key, value, min, max, label, text, cls = "", disabled = false, step = 1) {
    const pct = ((value - min) / (max - min)) * 100;
    return `<label class="slider ${cls}"><span class="fill" style="width:${pct}%"></span><span class="value">${esc(label)} <output>${esc(text)}</output></span>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-in="${key}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}><span class="ring"></span></label>`;
  }

  _live() {
    const s = this._s;
    const data = this._data;
    const src = this._liveSource();
    const item = this._liveItem(src);
    const d = this._liveDraft();
    const lit = this._litState();
    const on = this._isOn();
    const kindText = item ? (item.kind === "pattern" ? modeLabel(item.mode) : "Effect") : src.music ? "Music" : src.combined ? "Combined effect" : "";
    const stateLine = src.off ? "Off" : `${[kindText, percent(d.brightness)].filter(Boolean).join(" · ")} · ${src.from === "schedule" ? "from the schedule" : "set by hand"}`;
    const colours = item && item.kind === "pattern" ? new Set(item.colors.map((x) => x.color)).size : 0;
    const effectName = item ? (item.kind === "pattern" ? `${modeLabel(item.mode)} · ${colours} ${colours === 1 ? "colour" : "colours"}` : item.effect) : src.music ? src.name : src.combined ? data.combined_name : src.off ? "Nothing on the lights" : src.name;
    const overlayFor = src.effect && src.effect.kind === "pattern" ? src.effect : null;
    const scenes = scenesOf(data);
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const dated = scenes.filter((x) => x.nights).sort((a, b) => a.nights[0] - b.nights[0]);
    const thisMonth = dated.filter((x) => x.nights[0] <= end && x.nights[1] >= start);
    const tiles = [...thisMonth, ...dated.filter((x) => !thisMonth.includes(x)), ...scenes.filter((x) => !x.nights)].slice(0, 6);
    const segOk = item && item.kind === "builtin";
    return `<section class="row-wrap">
        <div class="card preview-card">
          <div class="head"><span class="light-icon ${lit ? "on" : ""}" aria-hidden="true">${svg(ICON.roof, 22)}</span>
            <div class="head-text"><h1>${esc(src.name)}</h1><span class="muted">${esc(stateLine)}</span></div>
            <button class="btn" type="button" data-act="play" aria-pressed="${s.playing}">${s.playing ? "Pause preview" : "Play preview"}</button></div>
          ${this._stageHtml()}
        </div>
        <div class="card controls-card">${on ? "" : this._lockCover()}
          <div class="stack"><span class="field-label">Brightness</span>${this._slider("live-bri", d.brightness, 0, 255, "Brightness", percent(d.brightness), `amber ${lit ? "" : "off"}`, !item || !on)}</div>
          <div class="pair">
            <div class="stack"><span class="field-label">Speed</span>${this._slider("live-speed", d.speed, 0, 255, "Speed", String(d.speed), "", !item || !on)}</div>
            <div class="stack"><span class="field-label">Segment size</span>${this._slider("live-len", d.length, 1, 90, "Segment size", `${d.length} LEDs`, "", !segOk || !on)}</div>
          </div>
          <div class="effect-row"><div class="head-text"><span class="small">Effect</span><b>${esc(effectName)}</b></div><button class="link-btn" type="button" data-act="tab" data-key="effects">Browse effects</button></div>
          <div class="stack"><span class="field-label">Overlays</span><div class="chips">
            ${[["snow", "Snowflake", ICON.snow], ["lightning", "Lightning", ICON.bolt]].map(([key, label, path]) => {
              const pressed = !!overlayFor && overlayFor.overlay === key;
              return `<button class="chip" type="button" data-act="overlay" data-key="${key}" data-effect="${overlayFor ? overlayFor.id : ""}" aria-pressed="${pressed}" ${!overlayFor ? 'disabled title="Overlays are for saved patterns"' : on ? "" : "disabled"}>${svg(path, 18)}${label}</button>`;
            }).join("")}
          </div></div>
          <div class="live-actions"><button class="btn" type="button" data-act="save-live" ${item ? "" : "disabled"}>Save as scene</button></div>
        </div>
      </section>
      <section class="stack" style="gap:12px">
        <div class="section-head"><h2>This month and coming up</h2><button class="plain-link" type="button" data-act="tab" data-key="scenes">All ${data.effects.length} scenes</button></div>
        ${tiles.length ? `<div class="scene-tiles">${tiles.map((x) => this._sceneTile(x, src)).join("")}</div>` : '<p class="note">No saved scenes yet. Make one on the Scenes tab.</p>'}
      </section>
      <section class="row-wrap">
        <div class="card tonight"><div class="card-head" style="margin-bottom:8px"><h2>Tonight</h2><button class="link-btn" type="button" data-act="tab" data-key="schedule">Open schedule</button></div>
          ${this._tonight(scenes).map(([label, value]) => `<div class="kv"><span class="muted">${esc(label)}</span><b>${esc(value)}</b></div>`).join("")}</div>
        <div class="card entities"><div class="stack" style="gap:2px;margin-bottom:8px"><h2>Home Assistant entities</h2><span class="sub">Use these in automations, dashboards and voice assistants.</span></div>
          <div class="entity-list">${this._entityRows()}</div></div>
      </section>`;
  }

  /* Covers the Live controls while they can't change the lights, and says why in words for someone new to Trimlight. */
  _lockCover() {
    const c = this._data.control || {};
    const lit = this._litState();
    const back = "Your schedule takes over again when the time you choose runs out.";
    const [title, text, button, act, path] =
      c.by === "music" ? ["The lights are following music", "To change them here, stop following the music on the Music tab.", "Open Music", 'data-act="tab" data-key="music"', ICON.music]
      : c.by === "schedule" && lit ? ["Your schedule is running the lights", `To change the brightness, speed or effect yourself, switch to Manual. ${back}`, "Switch to Manual", 'data-act="mode-on"', ICON.clock]
      : c.by === "schedule" ? ["The lights are off until your schedule turns them on", `To turn them on now and change them yourself, switch to Manual. ${back}`, "Turn on now", 'data-act="mode-on"', ICON.clock]
      : !lit ? ["The lights are off", "To turn them on and change them yourself, switch to Manual.", "Turn on", 'data-act="mode-on"', ICON.power]
      : ["The lights were changed in the Trimlight app", `To change them here, switch to Manual. ${back}`, "Switch to Manual", 'data-act="mode-on"', ICON.hand];
    return `<div class="lock-cover"><div class="lock-box">${svg(path, 26)}<b>${esc(title)}</b><p>${esc(text)}</p><button class="btn primary" type="button" ${act}>${esc(button)}</button></div></div>`;
  }

  _swatches(effect) {
    const colours = !effect ? [] : effect.kind === "pattern" ? [...new Set(effect.colors.map((c) => c.color || "#1f2430"))] : effect.kind === "builtin" ? describeBuiltin(effect.effect).colours : [];
    return (colours.length ? colours : ["#f4f1ea"]).slice(0, 4);
  }

  _sceneTile(x, src) {
    const selected = !!src.effect && src.effect.id === x.effect.id;
    return `<button class="scene-tile" type="button" data-act="scene" data-key="${x.effect.id}" aria-pressed="${selected}">
      <span class="swatch" aria-hidden="true">${this._swatches(x.effect).map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</span>
      <span class="tile-name"><b>${esc(x.effect.name)}</b>${x.now ? '<span class="badge">On now</span>' : ""}</span>
      <span class="tile-dates">${esc(nightsText(x.nights))}</span></button>`;
  }

  _tonight(scenes) {
    const c = this._data.control || {};
    const now = new Date();
    const windows = (c.windows || []).filter((w) => new Date(w.end) > now);
    const tonight = windows.find((w) => new Date(w.start) - now < 18 * 3600000);
    const upcoming = scenes.filter((x) => x.nights && x.nights[0] > now).sort((a, b) => a.nights[0] - b.nights[0])[0];
    const mode = { schedule: "Schedule", manual: "Manual", off: "Off", music: "Following music" }[this._modeKey()];
    return [
      ["Mode", mode],
      ["Lights on → off", tonight ? (tonight.all_day ? "All day" : `${clockTime(tonight.start)} → ${clockTime(tonight.end)}`) : "Not tonight"],
      ["Scene", tonight ? tonight.effect || "A saved effect" : "None"],
      ["Up next", upcoming ? `${upcoming.effect.name} · ${MONTHS[upcoming.nights[0].getMonth()]} ${upcoming.nights[0].getDate()}` : this._nextSchedule().replace(/^next: /, "")],
    ];
  }

  _entityRows() {
    const hass = this._hass;
    const order = ["light.", "select.", "sensor.", "binary_sensor.", "calendar.", "switch.", "button."];
    const rank = (id) => { const k = order.findIndex((p) => id.startsWith(p)); return k < 0 ? order.length : k; };
    const ids = deviceEntities(hass, this._entity).filter((id) => hass.states[id]).sort((a, b) => rank(a) - rank(b));
    return ids.map((id) => {
      const st = hass.states[id];
      const domain = id.split(".")[0];
      const on = domain === "light" && st.state === "on";
      const state = domain === "light" ? (on ? `On · ${percent(st.attributes.brightness || 0)}` : "Off") : hass.formatEntityState ? hass.formatEntityState(st) : st.state;
      const path = { light: ICON.bulb, select: ICON.mode, sensor: ICON.next, binary_sensor: ICON.wifi, calendar: ICON.cal }[domain] || ICON.sensor;
      return `<button type="button" class="entity" data-act="more-info" data-key="${esc(id)}"><span class="e-icon ${on ? "on" : ""}" aria-hidden="true">${svg(path, 18)}</span>
        <span class="e-text"><b>${esc(st.attributes.friendly_name || id)}</b><span class="e-id">${esc(id)}</span></span><span class="e-state">${esc(state)}</span></button>`;
    }).join("");
  }

  /* The changed brightness, speed or segment size go to the lights in Manual only. A saved scene keeps its name while
     changed, so the Live tab still shows it until the controller reports what it shows. */
  _sendLive() {
    clearTimeout(this._liveTabTimer);
    if (!this._isOn()) return;
    this._liveTabTimer = setTimeout(() => {
      const src = this._liveSource();
      const item = this._liveItem(src);
      if (!item || !this._isOn()) return;
      const d = this._liveDraft();
      const c = this._data.control;
      const before = { ...c };
      const [service, fields] = item.kind === "pattern"
        ? ["show_pattern", { mode: item.mode || "static", colors: item.colors.map((x) => x.color || "none"), dots: item.colors.map((x) => x.dots), speed: d.speed, brightness: d.brightness }]
        : ["show_effect", { effect: item.effect, speed: d.speed, length: d.length, reverse: !!item.reverse, brightness: d.brightness }];
      this._keepEnd(this._call(DOMAIN, service, fields, null, null, {
        reload: false,
        quiet: true,
        apply: () => { this._showingName = src.effect ? src.effect.name : null; Object.assign(c, this._heldByYou(c.until)); },
        undo: () => { this._showingName = null; Object.assign(c, before); },
      }));
    }, LIVE_PREVIEW_DELAY_MS);
  }

  _sceneSender(effect) {
    const c = this._data.control;
    const before = { ...c };
    return (end) => this._call(DOMAIN, "show_saved_effect", { effect_id: effect.id }, null, null, {
      apply: () => { this._litShown = true; this._showingName = effect.name; this._s.liveDraft = null; Object.assign(c, this._heldByYou(end)); },
      undo: () => { this._litShown = null; this._showingName = null; Object.assign(c, before); },
    });
  }

  /* Save as scene on the Live tab opens the look where it can be named and saved: a pattern on Scenes, an effect on Effects. */
  _saveLive() {
    const s = this._s;
    const data = this._data;
    const src = this._liveSource();
    const item = this._liveItem(src);
    if (!item) return;
    const d = this._liveDraft();
    s.live = null;
    if (item.kind === "pattern") {
      this._openPattern(src.effect ? src.effect.id : "current");
      Object.assign(s.draft, { speed: d.speed, brightness: d.brightness });
      Object.assign(s, { picked: "pattern", tab: "scenes", editing: true });
      return;
    }
    Object.assign(s, {
      tab: "effects", picked: "effect", fx: data.builtins.indexOf(item.effect), fxSpeed: d.speed, fxBright: d.brightness, fxLength: d.length, fxReverse: !!item.reverse,
      fxName: src.effect ? src.effect.stored_name : "",
    });
  }

  /* Lightning or snow on a saved pattern is stored with it on the controller. */
  _setOverlay(effect, key) {
    if (!effect) return;
    const before = effect.overlay;
    const overlay = key === "none" ? null : key;
    this._call(DOMAIN, "set_overlay", { effect: effect.name, overlay: key }, null, null, {
      apply: () => { effect.overlay = overlay; },
      undo: () => { effect.overlay = before; },
      after: () => { if (overlay && this._isOn()) this._keepEnd(this._call(DOMAIN, "show_saved_effect", { effect_id: effect.id }, null, null, { reload: false })); },
    });
    if (overlay) this._toast(`${effect.name} now has ${overlay}.${this._isOn() ? " It plays on the lights once that's saved." : ""}`);
  }

  _openPattern(source) {
    const s = this._s;
    let look = NEW_PATTERN;
    let name = "";
    let overlay = "none";
    if (source === "current") look = this._data.current;
    else if (typeof source === "number") {
      const effect = this._effect(source);
      look = effect;
      name = effect.stored_name;
      overlay = effect.overlay || "none";
    }
    s.source = source;
    s.selected = 0;
    s.draft = {
      name,
      mode: look.mode || "static",
      speed: look.speed,
      brightness: look.brightness,
      overlay,
      colors: (look.colors && look.colors.length ? look.colors : NEW_PATTERN.colors).map((c) => ({ color: c.color, dots: c.dots })),
    };
  }

  _unsavedOnRoof() {
    const data = this._data;
    const current = data.current;
    if (!current || current.kind !== "pattern" || this._savedMatch(current)) return null;
    return this._litState() && !data.control.window && !this._showingName ? current : null;
  }

  _savedMatch(look) {
    if (!look || look.kind !== "pattern") return null;
    const key = (x) => JSON.stringify([x.mode, x.colors.map((c) => [c.color, c.dots])]);
    return this._data.effects.find((e) => e.kind === "pattern" && key(e) === key(look)) || null;
  }

  _patternData() {
    const d = this._s.draft;
    return { mode: d.mode, colors: d.colors.map((c) => c.color || "none"), dots: d.colors.map((c) => c.dots), speed: d.speed, brightness: d.brightness };
  }

  _draftIsSaved(saved) {
    const stored = { mode: saved.mode, colors: saved.colors.map((c) => c.color || "none"), dots: saved.colors.map((c) => c.dots), speed: saved.speed, brightness: saved.brightness };
    return JSON.stringify(this._patternData()) === JSON.stringify(stored);
  }

  /* ---------- Scenes: the controller's saved patterns and effects ---------- */

  _scenes() {
    const s = this._s;
    if (s.source === "current" && !this._unsavedOnRoof()) s.source = "new";
    if (s.editing && s.draft) return this._sceneEditor();
    const data = this._data;
    const today = new Date();
    const thisMonth = (x) => x.nights && x.nights[0].getMonth() === today.getMonth() && x.nights[0].getFullYear() === today.getFullYear();
    const q = s.sceneQuery.toLowerCase();
    const all = scenesOf(data);
    const filters = [["all", "All", () => true], ["month", "This month", (x) => !!x.nights && (thisMonth(x) || x.now)], ["scheduled", "Scheduled", (x) => !!x.nights], ["unscheduled", "Not scheduled", (x) => !x.nights]];
    const [, , keep] = filters.find(([key]) => key === s.sceneFilter) || filters[0];
    const shown = all.filter((x) => keep(x) && (!q || x.effect.name.toLowerCase().includes(q)));
    const groups = new Map();
    shown.filter((x) => x.nights).sort((a, b) => a.nights[0] - b.nights[0]).forEach((x) => {
      const first = x.now ? today : x.nights[0];
      const key = `${first.getFullYear()}-${pad(first.getMonth() + 1)}`;
      if (!groups.has(key)) groups.set(key, { title: MONTH_NAMES[first.getMonth()], year: first.getFullYear(), now: first.getMonth() === today.getMonth() && first.getFullYear() === today.getFullYear(), items: [] });
      groups.get(key).items.push(x);
    });
    const loose = shown.filter((x) => !x.nights);
    const row = (x) => {
      const e = x.effect;
      const what = e.kind === "pattern" ? `${modeLabel(e.mode)}${e.overlay ? ` · ${e.overlay === "snow" ? "Snow" : "Lightning"}` : ""}` : e.kind === "builtin" ? e.effect : "Saved effect";
      const act = e.kind === "pattern" ? "open" : e.kind === "builtin" ? "open-effect" : "noop";
      return `<button type="button" class="scene-row" data-act="${act}" data-key="${e.id}"><span class="swatch small" aria-hidden="true">${this._swatches(e).map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</span>
        <span class="what"><b>${esc(e.name)}</b><small>${esc(nightsText(x.nights))} · ${esc(what)}</small></span>${x.now ? '<span class="badge">On now</span>' : ""}
        ${act === "noop" ? "" : `<span class="pen" aria-hidden="true">${svg(ICON.pencil, 16)}</span>`}</button>`;
    };
    const card = (title, year, tag, items, now) => `<div class="card month-card ${now ? "now" : ""}"><div class="card-head"><h3>${esc(title)} <span class="muted" style="font-weight:400">${year || ""}</span></h3><span class="${now ? "now-tag" : "sub"}">${esc(tag)}</span></div>${items.map(row).join("")}</div>`;
    const unsaved = this._unsavedOnRoof();
    const on = this._isOn();
    return `<p class="hint">${on ? "Tap a scene to show it on the lights." : "Pick a scene, then select Show on lights or Manual to show it on the lights."}</p>
      <div class="scenes-top"><label class="search">${icon("search")}<input class="input" data-in="scene-query" placeholder="Search ${all.length} scenes" value="${esc(s.sceneQuery)}" aria-label="Search scenes"></label>
        <button class="btn primary" type="button" data-act="open" data-key="new">${icon("plus")}New scene</button></div>
      <div class="filters" role="group" aria-label="Show">${filters.map(([key, label, test]) => `<button type="button" class="chip" data-act="scene-filter" data-key="${key}" aria-pressed="${s.sceneFilter === key}">${label} <span class="count">${all.filter(test).length}</span></button>`).join("")}</div>
      ${unsaved ? `<div class="warn-box"><b>An unsaved pattern is on the lights.</b><span>Save it to keep it.</span><button class="btn tonal" type="button" data-act="open" data-key="current">Open it</button></div>` : ""}
      ${shown.length ? `<div class="month-cards">${[...groups.values()].map((g) => card(g.title, g.year, g.now ? "This month" : `${g.items.length} ${g.items.length === 1 ? "scene" : "scenes"}`, g.items, g.now)).join("")}
        ${loose.length ? card("Not scheduled", "", `${loose.length} ${loose.length === 1 ? "scene" : "scenes"}`, loose, false) : ""}</div>`
        : `<p class="note">${all.length ? "No scenes match." : "No saved scenes yet. Select New scene to make one."}</p>`}
      <p class="note">Scenes are the patterns and effects saved on the controller. A pattern's colours, animation and overlay are edited here; an effect opens on the Effects tab.</p>`;
  }

  _sceneEditor() {
    const s = this._s;
    const data = this._data;
    const d = s.draft;
    const editing = typeof s.source === "number" ? this._effect(s.source) : null;
    const live = s.live === "pattern" && data.control.by === "you";
    const name = d.name.trim();
    const saveLabel = editing && name && name !== editing.stored_name ? "Save as new" : "Save scene";
    const sel = d.colors[s.selected] || d.colors[0];
    const total = d.colors.reduce((sum, c) => sum + c.dots, 0);
    const title = editing ? editing.name : s.source === "current" ? "Unsaved pattern on the lights" : "New scene";
    const overlay = editing ? editing.overlay || "none" : "none";
    return `<div class="editor-head"><button class="icon-btn" type="button" data-act="close-editor" aria-label="Back to scenes">${svg(ICON.back, 22)}</button><h1>${esc(title)}</h1><span class="grow"></span>
        <button class="link-btn" type="button" data-act="close-editor">Cancel</button>
        <button class="btn" type="button" data-act="show-scene" ${live ? "disabled" : ""}>Show on lights</button>
        <button class="btn primary" type="button" data-act="save-pattern" ${name ? "" : "disabled"}>${icon("save")}<span>${saveLabel}</span></button></div>
      <div class="editor-grid">
        <div class="col">
          <div class="card">${this._stageHtml()}
            <p class="note">The pattern repeats every ${total} ${total === 1 ? "LED" : "LEDs"} along the lights.</p>
            ${live ? `<div><span class="live-chip">${icon("play")}On the lights now · edits show live</span></div>` : this._isOn() ? "" : '<p class="note">Select Show on lights or Manual to show it on the lights.</p>'}</div>
          <div class="card">
            <div class="card-head"><h2>Pattern</h2><span class="note">In order along the lights · drag to reorder · ${d.colors.length} of ${data.limits.colors}</span></div>
            <div class="colors">${d.colors.map((c, i) => `<div class="tile ${i === s.selected ? "sel" : ""}" data-act="select" data-key="${i}">
                <span class="num">${i + 1}</span>
                <span class="sw ${c.color ? "" : "unlit"}" style="${c.color ? `background:${c.color}` : ""}" title="${c.color ? c.color : "No colour: these LEDs stay unlit"}"></span>
                <span class="dots"><button type="button" data-act="dots" data-key="${i}" data-step="-1" aria-label="Fewer LEDs">−</button><input type="number" min="1" max="${data.limits.dots}" value="${c.dots}" data-in="dots" data-key="${i}" aria-label="LEDs for colour ${i + 1}"><button type="button" data-act="dots" data-key="${i}" data-step="1" aria-label="More LEDs">+</button></span>
              </div>`).join("")}
              ${d.colors.length < data.limits.colors ? `<button class="add-tile" type="button" data-act="add-colour" aria-label="Add a colour">${icon("plus")}</button>` : ""}
            </div>
            <div class="field"><span class="label">Colour ${s.selected + 1}</span>
              <div class="palette">${PALETTE.map((c) => `<button type="button" class="sw ${c ? "" : "unlit"}" data-act="pick" data-key="${c || ""}" style="${c ? `background:${c}` : ""}" title="${c || "No colour: these LEDs stay unlit"}" aria-label="${c || "No colour"}"></button>`).join("")}
                <input type="color" data-in="custom" value="${sel.color || "#000000"}" title="Any colour" aria-label="Any colour">
              </div>
              <div class="row"><span class="grow"></span>
                <button class="btn ghost" type="button" data-act="move" data-step="-1" ${s.selected === 0 ? "disabled" : ""} aria-label="Move left">${icon("left")}</button>
                <button class="btn ghost" type="button" data-act="move" data-step="1" ${s.selected === d.colors.length - 1 ? "disabled" : ""} aria-label="Move right">${icon("right")}</button>
                <button class="btn ghost danger" type="button" data-act="remove-colour" ${d.colors.length === 1 ? "disabled" : ""}>${icon("trash")}Remove</button></div>
            </div>
            <p class="note">Tap a colour above, then a swatch to change it. Drag a colour to move it along the lights, or drag a swatch onto one.</p>
          </div>
        </div>
        <div class="col">
          <div class="card">
            <label class="field"><span class="label">Scene name</span><input class="input" data-in="name" maxlength="${data.limits.name}" value="${esc(d.name)}" placeholder="e.g. Fourth of July"></label>
            <p class="note">${editing ? "Saved on the controller." : s.source === "current" ? "Copied from the lights. Give it a name and save it to keep it." : "Pick its colours, then give it a name and save it."}</p>
            ${editing ? `<div class="row"><button class="btn" type="button" data-act="rename-pattern" ${!name || name === editing.stored_name ? "disabled" : ""}>${icon("pencil")}Rename</button>
              <button class="btn ghost danger" type="button" data-act="delete-pattern" ${editing.used_by.length ? "disabled" : ""}>${icon("trash")}Delete</button></div>
              ${editing.used_by.length ? `<p class="note">Used by ${esc(editing.used_by.join(", "))}, so it can't be deleted.</p>` : ""}` : ""}
          </div>
          <div class="card">
            <h2>Animation</h2>
            <div class="anim-grid" role="group" aria-label="Animation">${data.modes.map((m) => `<button type="button" data-act="anim" data-key="${m.key}" aria-pressed="${m.key === d.mode}">${esc(m.name)}</button>`).join("")}</div>
            ${this._slider("speed", d.speed, 0, 255, "Speed", String(d.speed))}
            ${this._slider("brightness", d.brightness, 0, 255, "Brightness", percent(d.brightness), "amber")}
            <div class="stack"><span class="field-label">Overlays</span><div class="chips">
              ${[["snow", "Snowflake", ICON.snow], ["lightning", "Lightning", ICON.bolt]].map(([key, label, path]) => `<button class="chip" type="button" data-act="overlay" data-key="${key}" aria-pressed="${overlay === key}" ${editing ? "" : 'disabled title="Save the scene first"'}>${svg(path, 18)}${label}</button>`).join("")}
            </div>${editing ? "" : '<p class="note">Overlays can be added once the scene is saved.</p>'}</div>
          </div>
        </div>
      </div>`;
  }

  /* ---------- Effects: the controller's built-in effects ---------- */

  _effects() {
    const s = this._s;
    const data = this._data;
    const favourites = new Set(data.favourites);
    const q = s.fxQuery.toLowerCase();
    const all = data.builtins.map((name, index) => ({ name, index, ...describeBuiltin(name) }));
    const inGroup = (f, m) => m === "All" || (m === "Favourites" ? favourites.has(f.index) : f.motion === m);
    const colourOk = (f) => s.fxColour === "All" || (s.fxColour === "Rainbow" ? f.colours === RAINBOW : f.name.split(" ").includes(s.fxColour));
    const shown = all.filter((f) => (!q || f.name.toLowerCase().includes(q)) && inGroup(f, s.fxMotion) && colourOk(f));
    const motions = ["All", "Favourites", ...MOTIONS, "Rainbow"];
    const groupDot = (m) => (m === "All" ? "var(--tl-text-2)" : m === "Favourites" ? "var(--tl-amber)" : m === "Rainbow" ? "conic-gradient(#ff2a2a, #ffd400, #22e05a, #2f5bff, #9b3cff, #ff2a2a)" : RAINBOW[MOTIONS.indexOf(m) % RAINBOW.length]);
    const strip = (f) => {
      const colours = f.gap ? f.colours.flatMap((c) => [c, null]) : f.colours;
      return `<span class="strip" aria-hidden="true">${Array.from({ length: 10 }, (_, k) => colours[k % colours.length]).map((c) => `<i style="background:${c || "#1f2430"};${c && f.background ? "opacity:.55" : ""}"></i>`).join("")}</span>`;
    };
    const sel = s.fx !== null && s.fx >= 0 ? all[s.fx] : null;
    const live = s.live === "effect" && data.control.by === "you";
    const on = this._isOn();
    return `<div class="fx-layout">
        <div class="card fx-cats">
          <label class="search">${icon("search")}<input class="input" data-in="fx-query" placeholder="Search ${all.length} effects" value="${esc(s.fxQuery)}" aria-label="Search effects"></label>
          <select class="select" data-in="fx-colour" aria-label="Colour">${["All", "Rainbow", ...Object.keys(WORD_COLOURS)].map((c) => `<option value="${c}" ${c === s.fxColour ? "selected" : ""}>${c === "All" ? "Any colour" : c}</option>`).join("")}</select>
          <div class="cats" role="group" aria-label="Kind of effect">${motions.map((m) => `<button type="button" data-act="motion" data-key="${m}" aria-pressed="${s.fxMotion === m}"><span class="dot" style="background:${groupDot(m)}"></span>${m === "All" ? "All effects" : m}<span class="n">${all.filter((f) => inGroup(f, m)).length}</span></button>`).join("")}</div>
        </div>
        <div class="stack" style="gap:10px;min-width:0">
          <p class="hint">${on ? "Tap an effect to show it on the lights." : "Pick an effect, then select Show on lights or Manual to show it on the lights."}</p>
          <p class="count-line">${shown.length} effect${shown.length === 1 ? "" : "s"}${s.fxMotion === "Favourites" && !shown.length ? ". Star an effect to add it here." : ""}</p>
          <div class="fx-grid">${shown.map((f) => `<div class="fx" role="button" tabindex="0" data-act="fx" data-key="${f.index}" aria-pressed="${s.picked === "effect" && s.fx === f.index}">
            ${strip(f)}<span class="kind">#${f.index} · ${f.motion}</span><span class="name">${esc(f.name)}</span>
            <button type="button" class="star ${favourites.has(f.index) ? "on" : ""}" data-act="favourite" data-key="${f.index}" aria-label="${favourites.has(f.index) ? "Remove from favourites" : "Add to favourites"}">${icon("star")}</button></div>`).join("")}</div>
        </div>
        <div class="card fx-detail">${sel ? `
          ${this._stageHtml()}
          <div class="nav"><button class="round-btn" type="button" data-act="fx-step" data-step="-1" aria-label="Previous effect">${icon("left")}</button>
            <div class="head-text"><span class="kind mono muted" style="font-size:12px">#${sel.index} · ${sel.motion}</span><h2>${esc(sel.name)}</h2></div>
            <button class="round-btn" type="button" data-act="fx-step" data-step="1" aria-label="Next effect">${icon("right")}</button></div>
          ${live ? `<div><span class="live-chip">${icon("play")}On the lights now · changes show live</span></div>` : ""}
          ${this._slider("fx-bright", s.fxBright, 0, 255, "Brightness", percent(s.fxBright), "amber")}
          ${this._slider("fx-speed", s.fxSpeed, 0, 255, "Speed", String(s.fxSpeed))}
          ${this._slider("fx-length", s.fxLength, 1, 90, "Segment size", `${s.fxLength} LEDs`)}
          <div class="row"><span class="label" style="width:80px">Direction</span><div class="seg"><button type="button" data-act="reverse" data-key="0" aria-pressed="${!s.fxReverse}">Forward</button><button type="button" data-act="reverse" data-key="1" aria-pressed="${s.fxReverse}">Reverse</button></div></div>
          <label class="field"><span class="label">Name for the controller's library</span><input class="input" data-in="fx-name" maxlength="${data.limits.name}" value="${esc(s.fxName || sel.name.slice(0, data.limits.name))}"></label>
          <div class="live-actions"><button class="btn" type="button" data-act="save-effect">Save as scene</button><button class="btn primary" type="button" data-act="fx-show" ${live ? "disabled" : ""}>Show on lights</button></div>
          <p class="note">Saved effects can be scheduled and used in the combined effect.</p>` : '<p class="note">Pick an effect to see its settings.</p>'}
        </div>
      </div>`;
  }

  _effectData() {
    const s = this._s;
    return { effect: this._data.builtins[s.fx], speed: s.fxSpeed, length: s.fxLength, reverse: s.fxReverse, brightness: s.fxBright };
  }

  /* ---------- Music ---------- */

  _music() {
    const s = this._s;
    const data = this._data;
    const effects = data.music.effects;
    const sel = s.music !== null && s.music >= 0 ? effects[s.music] : null;
    const single = sel && sel.startsWith("Single");
    const follow = data.control.music;
    const source = s.musicSource || (follow.on ? "ha" : "aux");
    const speakers = Object.keys(this._hass.states).filter((id) => id.startsWith("media_player.")).map((id) => [id, this._hass.states[id].attributes.friendly_name || id]).sort((a, b) => a[1].localeCompare(b[1]));
    const repeated = new Set(speakers.map(([, name]) => name).filter((name, i, list) => list.indexOf(name) !== i));
    const colours = single ? [s.musicColour] : RAINBOW;
    const eq = Array.from({ length: 28 }, (_, k) => `<i style="height:${20 + Math.round(Math.abs(Math.sin(k * 1.7 + (s.music || 0))) * 80)}%;background:${colours[Math.floor((k / 28) * colours.length)]}"></i>`).join("");
    const action = source === "ha"
      ? (follow.on
        ? `<button class="btn" type="button" data-act="follow" data-key="off">${icon("music")}Stop following</button>`
        : `<button class="btn primary" type="button" data-act="follow" data-key="on" ${follow.speaker ? "" : "disabled"}>${icon("music")}Follow music</button>`)
      : `<button class="btn primary" type="button" data-act="start-music" ${sel ? "" : "disabled"}>${icon("music")}Start music</button>`;
    const hint = source === "ha"
      ? (follow.on ? "Changes here apply straight away. When the song stops, the lights go back to what they were showing." : follow.speaker ? "Uses this effect whenever the speaker plays a song." : "Pick a speaker first.")
      : "To stop, pick any scene or effect, or turn the lights off.";
    return `<div class="music-layout">
        <div class="card">
          ${this._stageHtml()}
          <div class="eq" aria-hidden="true">${eq}</div>
          <div class="row"><span class="label">Sound source</span><div class="seg" role="group" aria-label="Sound source">
            <button type="button" data-act="music-source" data-key="aux" aria-pressed="${source === "aux"}">AUX in</button>
            <button type="button" data-act="music-source" data-key="ha" aria-pressed="${source === "ha"}">Home Assistant</button></div></div>
          <p class="sub">${source === "aux"
            ? `The controller's audio input: a line from your amplifier, or a small microphone, plugged into the controller. It listens itself, so the lights stay in time.${data.music.source === "aux" ? " Your controller is set up this way." : ""}`
            : "The lights follow a speaker while it plays a song Home Assistant can read itself, such as a file in My media. Spotify and radio apps don't share their sound."}</p>
          ${source === "ha" ? `<div class="follow">
            ${this._haControls
              ? `<div class="field"><span class="label">Speaker</span><ha-selector data-ha="speaker" data-key="speaker" data-value="${esc(follow.speaker || "")}"></ha-selector></div>`
              : `<label class="field"><span class="label">Speaker</span><select class="select" data-in="follow-speaker"><option value="">Pick a speaker</option>${speakers.map(([id, name]) => `<option value="${esc(id)}" ${id === follow.speaker ? "selected" : ""}>${esc(repeated.has(name) ? `${name} (${id})` : name)}</option>`).join("")}</select></label>`}
            ${this._slider("follow-delay", follow.delay_ms, follow.delay_range[0], follow.delay_range[1], "Delay", `${follow.delay_ms} ms`, "", false, 50)}
            <p class="note">Raise the delay if the lights run ahead of the music, lower it if they lag behind.</p>
            <p class="follow-status" role="status">${esc(this._followText())}</p>
          </div>` : ""}
        </div>
        <div class="card">
          <h2>Music effects</h2>
          <div class="mx-grid">${effects.map((m, i) => `<button type="button" class="mx" data-act="music" data-key="${i}" aria-pressed="${s.music === i}"><span class="n">${i + 1}</span><span>${esc(m)}</span></button>`).join("")}</div>
          ${sel ? `
            ${this._slider("music-sens", s.musicSens, 1, 16, "Sensitivity", String(s.musicSens))}
            ${this._slider("music-length", s.musicLength, 1, 150, "Length", String(s.musicLength))}
            <div class="row"><span class="label" style="width:80px">Base colour</span><input type="color" data-in="music-colour" value="${s.musicColour}" ${single ? "" : "disabled"} aria-label="Base colour">${single ? "" : '<span class="note">Only for single-colour effects</span>'}</div>
            <div class="live-actions">${action}</div>
            <p class="note">${hint}</p>` : '<p class="note">Pick a music effect.</p>'}
        </div>
      </div>`;
  }

  _followText() {
    const f = this._data.control.music;
    const name = (id) => (id && this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || id || "the speaker";
    const speaker = name(f.speaker);
    if (!f.on) return f.speaker ? `Not following ${speaker}.` : "Pick the speaker that plays your music.";
    if (f.status === "following") return `Following ${speaker}${f.title ? `: ${f.title}` : ""}.`;
    if (f.status === "loading") return `Getting the song on ${speaker} ready…`;
    if (f.status === "unsupported") return `${speaker} is playing something the lights can't follow. ${f.detail || ""}`.trim();
    if (f.status === "error") return `Stopped following: ${f.detail || "the controller didn't answer"}.`;
    return f.detail ? `${f.detail}.` : `Waiting for ${speaker} to play a song.`;
  }

  _musicLook() {
    const s = this._s;
    const look = { length: s.musicLength, sensitivity: s.musicSens, color: [1, 3, 5].map((n) => parseInt(s.musicColour.slice(n, n + 2), 16)) };
    if (s.music !== null && s.music >= 0) look.effect = s.music;
    return look;
  }

  _sendFollow(fields) {
    const f = this._data.control.music;
    const before = { ...f };
    return this._ws("music_follow", fields, null, { quiet: true, apply: () => Object.assign(f, fields), undo: () => Object.assign(f, before) });
  }

  /* ---------- Schedule ---------- */

  _schedules() {
    const s = this._s;
    const data = this._data;
    const calendar = this._shownCalendar();
    const sorted = [...calendar].sort((a, b) => a.start[0] - b.start[0] || a.start[1] - b.start[1]);
    const range = (x) => (x.start[0] === x.end[0] && x.start[1] === x.end[1] ? shortDay(x.start) : `${shortDay(x.start)} – ${shortDay(x.end)}`);
    const onText = (x) => (x.all_day ? "All day" : x.on_sun ? sunLabel(x.on_sun) : x.on);
    const offText = (x) => (x.off_sun ? sunLabel(x.off_sun) : x.off === "00:00" ? "Midnight" : `${x.off}${!x.on_sun && x.off <= x.on ? " next day" : ""}`);
    const times = (x) => (x.all_day ? "All day" : `${onText(x)} – ${offText(x)}`);
    const headline = (x) => (x.holiday ? esc(this._holidayName(x.holiday.key)) : range(x));
    const notes = (x) => (x.saving ? "Saving…" : x.holiday && x.holiday.skips && x.holiday.skips.length ? `Skips ${x.holiday.skips.map((k) => k.year).join(", ")}` : "");
    const sunWarning = data.sun && data.sun.location_ok === false
      ? `<div class="warn-box"><b>Check the home location.</b><span>Home Assistant's home location doesn't match its time zone, so sunset and sunrise times would come out wrong. Set it under Settings → System → Home information before using them.</span></div>` : "";
    const waiting = data.waiting || [];
    const stuck = [...data.calendar, ...waiting].filter((x) => x.holiday && x.holiday.problem)
      .map((x) => `<div class="warn-box"><b>${typeof x.id === "number" ? `Schedule ${x.id} didn't move.` : `The waiting ${esc(this._holidayName(x.holiday.key))} schedule is stuck.`}</b><span>${esc(x.holiday.problem)}</span><button class="btn tonal" type="button" data-act="edit" data-key="${x.id}">Open it</button></div>`).join("");
    const waitingRow = (w) => `<button type="button" class="waiting" data-act="edit" data-key="${w.id}"><i style="background:${this._colourOf(w.effect)}"></i><span><b>${esc(this._holidayName(w.holiday.key))}</b></span><span class="mono">${esc(times(w))}</span><span>${esc(w.effect || "Unknown effect")}</span><span class="note">${esc(this._waitingText(w))}</span></button>`;
    const c = data.control || {};
    const paused = c.by === "schedule" ? "" : `<div class="warn-box">${icon("clock")}<span><b>Schedules are paused</b> while ${c.by === "app" ? "a change made in the Trimlight app" : c.by === "music" ? "the lights follow music" : "your change"} is showing. ${c.until ? `They take over again at ${clockTime(c.until)}.` : "It stays until you change it."}</span>
        <button class="btn tonal" type="button" data-act="resume">Back to schedule</button></div>`;
    const head = `${sunWarning}${stuck}${paused}
      <div class="sch-head"><p class="muted">Each schedule repeats every year on its dates, or follows a holiday such as Easter or Thanksgiving and moves with it. Nights without one can use a daily schedule.</p>
        <div class="seg" role="group" aria-label="View">${[["year", "Year"], ["month", "Month"], ["list", "List"]].map(([k, l]) => `<button type="button" data-act="view" data-key="${k}" aria-pressed="${s.view === k}">${l}</button>`).join("")}</div>
        <button class="btn primary" type="button" data-act="new-schedule" ${data.entities.calendar ? "" : "disabled"}>${icon("plus")}Add schedule</button></div>`;
    let body;
    if (s.view === "month") {
      const today = new Date();
      const m = s.month;
      const first = new Date(m);
      first.setDate(1 - m.getDay());
      const weeks = Math.ceil((m.getDay() + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7);
      let rows = "";
      for (let w = 0; w < weeks; w++) {
        const days = Array.from({ length: 7 }, (_, k) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + w * 7 + k));
        const cells = days.map((d) => `<span class="${d.getMonth() !== m.getMonth() ? "out" : ""} ${d.toDateString() === today.toDateString() ? "today" : ""}" data-act="day" data-key="${d.getMonth() + 1}-${d.getDate()}"><b>${d.getDate()}</b></span>`).join("");
        const bars = [];
        let k = 0;
        while (k < 7) {
          const x = [...calendar, ...waiting].find((y) => this._coversOn(y, days[k]));
          if (!x) { k++; continue; }
          let e = k;
          while (e + 1 < 7 && this._coversOn(x, days[e + 1])) e++;
          bars.push(`<button type="button" ${x.saving ? "disabled" : `data-act="edit" data-key="${x.id}"`} style="grid-column:${k + 1} / ${e + 2};background:${this._colourOf(x.effect)}" title="${esc(x.effect || "")}, ${esc(times(x))}">${esc(onText(x))} ${esc(x.effect || "")}</button>`);
          k = e + 1;
        }
        data.daily.forEach((d, i) => {
          if (!d.enabled || d.repeat === "today_only") return;
          const runs = days.map((day) => d.repeat === "every_day" || (d.repeat === "weekend") === (day.getDay() === 0 || day.getDay() === 6));
          runs.forEach((on, col) => { if (on) bars.push(`<button type="button" class="daily" data-act="daily-open" data-key="${i}" style="grid-column:${col + 1};background:${this._colourOf(d.effect)}" title="Daily schedule ${i + 1}">${esc(d.on_sun ? sunLabel(d.on_sun) : d.on)} daily</button>`); });
        });
        rows += `<div class="week">${cells}<div class="bars">${bars.join("")}</div></div>`;
      }
      body = `<div class="card"><div class="card-head"><div class="row"><button class="round-btn" type="button" data-act="step" data-step="-1" aria-label="Previous month">${icon("left")}</button>
          <h2>${MONTH_NAMES[m.getMonth()]} ${m.getFullYear()}</h2><button class="round-btn" type="button" data-act="step" data-step="1" aria-label="Next month">${icon("right")}</button></div><span class="note">Select a day to add a schedule there.</span></div>
        <div class="month"><div class="dow">${WEEKDAYS.map((d) => `<span>${d}</span>`).join("")}</div>${rows}</div></div>`;
    } else if (s.view === "list") {
      body = `<div class="card"><h2>All schedules</h2><div class="list">${sorted.length ? sorted.map((x) => `<button type="button" ${x.saving ? 'class="saving" disabled' : `data-act="edit" data-key="${x.id}"`}><i style="background:${this._colourOf(x.effect)}"></i><span><b>${headline(x)}</b>${x.holiday ? `<small class="note" style="display:block">${range(x)}</small>` : ""}</span><span class="mono">${esc(times(x))}</span><span>${esc(x.effect || "Unknown effect")}</span><span class="note">${notes(x)}</span></button>`).join("") : '<p class="note">No schedules yet.</p>'}${waiting.map(waitingRow).join("")}</div></div>`;
    } else {
      body = this._yearGlance(sorted, waiting, range, times);
    }
    return `${head}
      <div class="sch-cards">${this._dailyCard()}${this._combinedCard()}</div>
      ${body}
      <p class="note">Times can follow sunset or sunrise; Home Assistant keeps them up to date. Saving carries on in the background: ${SCHEDULE_PAUSE}.</p>`;
  }

  /* Every schedule on one year, as bars across the months. */
  _yearGlance(sorted, waiting, range, times) {
    const today = new Date();
    const todayAt = yearFraction(today.getMonth() + 1, today.getDate());
    const spans = (x) => {
      const from = yearFraction(...x.start);
      const to = yearFraction(...x.end) + 1 / 365;
      return to > from ? [[from, to]] : [[from, 1], [0, to]];
    };
    const row = (x, key, name, when, cls) => `<div class="gantt-row ${x.saving ? "saving" : ""}">
        <button type="button" class="who" ${x.saving ? "disabled" : `data-act="edit" data-key="${key}"`} title="${esc(times(x))}"><b>${name}</b><small>${esc(when)}</small></button>
        <div class="track">${MONTHS.map(() => "<span></span>").join("")}
          ${spans(x).map(([a, b]) => `<button type="button" class="span ${cls}" ${x.saving ? "disabled" : `data-act="edit" data-key="${key}"`} style="left:${(a * 100).toFixed(2)}%;width:${((b - a) * 100).toFixed(2)}%;background:${this._colourOf(x.effect)}" aria-label="${esc(x.effect || "Schedule")}, ${esc(range(x))}"></button>`).join("")}
          <span class="today" style="left:${(todayAt * 100).toFixed(2)}%"></span></div></div>`;
    const rows = [
      ...sorted.map((x) => row(x, x.id, esc(x.holiday ? this._holidayName(x.holiday.key) : x.effect || "Unknown effect"), x.holiday ? `${range(x)} · ${x.effect || ""}` : range(x), "")),
      ...waiting.filter((w) => w.next).map((w) => {
        const [first, last] = w.next.map((iso) => iso.split("-").map(Number));
        const next = { ...w, start: [first[1], first[2]], end: [last[1], last[2]] };
        return row(next, w.id, esc(this._holidayName(w.holiday.key)), `waiting · next in ${first[0]} · ${w.effect || ""}`, "waiting");
      }),
    ];
    return `<div class="card"><div class="card-head"><h2>Year at a glance</h2><span class="note">Every year · today ${MONTHS[today.getMonth()]} ${today.getDate()}</span></div>
      ${rows.length ? `<div class="gantt"><div class="gantt-row head"><span>Schedule</span><div class="track">${MONTHS.map((m) => `<span>${m}</span>`).join("")}</div></div>${rows.join("")}</div>` : '<p class="note">No schedules yet. Select Add schedule to make one.</p>'}</div>`;
  }

  _dailyCard() {
    const data = this._data;
    const s = this._s;
    if (!data.daily.length) return '<div class="card"><h2>Daily schedules</h2><p class="note">The controller did not report its daily schedules.</p></div>';
    const names = [...data.effects.map((e) => e.name), data.combined_name];
    const timeText = (t) => (t.mode === "time" ? (t.clock === "00:00" ? "Midnight" : t.clock) : sunLabel({ event: t.mode, offset: t.offset }));
    const repeatText = (key) => (REPEAT_CHIPS.find(([k]) => k === key) || [, key])[1];
    const minutes = (t) => {
      const clock = t.mode === "time" ? t.clock : data.sun && data.sun[t.mode] ? shiftClock(data.sun[t.mode], t.offset) : t.clock;
      const [h, m] = clock.split(":").map(Number);
      return h * 60 + m;
    };
    return `<div class="card"><h2>Daily schedules</h2>${s.daily.map((d, i) => {
      const open = s.dailyOpen === i;
      const on = minutes(d.on);
      const off = minutes(d.off);
      const spans = off > on ? [[on, off]] : [[on, 1440], [0, off]];
      return `<div class="daily-row"><button type="button" class="what" data-act="daily-open" data-key="${i}" aria-expanded="${open}"><b>Daily schedule ${i + 1}${d.dirty ? " · not saved" : ""}</b>
          <small>${esc(timeText(d.on))} → ${esc(timeText(d.off))} · ${esc(repeatText(d.repeat))} · ${esc(d.effect || "No effect")}</small></button>
          <button class="switch" type="button" role="switch" data-act="daily-enabled" data-key="${i}" aria-checked="${d.enabled}" aria-label="Use daily schedule ${i + 1}"></button></div>
        ${open ? `<div class="daily-edit">
          <div><div class="day24">${spans.map(([a, b]) => `<i style="left:${(a / 1440) * 100}%;width:${((b - a) / 1440) * 100}%;opacity:${d.enabled ? 0.85 : 0.3}"></i>`).join("")}</div><div class="hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>
          <label class="field"><span class="label">Effect</span><select class="select" data-in="daily-effect" data-key="${i}">${d.effect ? "" : '<option value="" selected disabled>Choose an effect</option>'}${names.map((n) => `<option ${n === d.effect ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
          <div class="field"><span class="label">Repeat</span><div class="filters">${REPEAT_CHIPS.map(([k, l]) => `<button type="button" class="chip" data-act="daily-repeat" data-key="${i}" data-mode="${k}" aria-pressed="${d.repeat === k}">${l}</button>`).join("")}</div></div>
          ${this._sunStopped((data.daily[i] || {}).sun_stopped)}
          <div class="two">${this._timeSet("On", d.on, `daily${i}on`)}${this._timeSet("Off", d.off, `daily${i}off`)}</div>
          ${this._sunNote(d.on, d.off)}
          <div class="actions"><span class="grow"></span><button class="btn ghost" type="button" data-act="daily-revert" data-key="${i}" ${d.dirty ? "" : "disabled"}>Revert</button><button class="btn primary" type="button" data-act="daily-save" data-key="${i}" ${d.dirty && d.effect ? "" : "disabled"}>${icon("save")}Save</button></div>
        </div>` : ""}`;
    }).join("")}
      <p class="note">Select one to change it; a change is kept once it's saved. The two can't overlap on a day they share. Daily schedules run while the lights are on Schedule, and saving takes about 8 seconds.</p></div>`;
  }

  _combinedCard() {
    const data = this._data;
    const draft = this._s.combined;
    const users = [
      ...data.calendar.filter((x) => x.effect === data.combined_name).map((x) => `the ${shortDay(x.start)} schedule`),
      ...data.daily.map((d, i) => (d.effect === data.combined_name ? `daily schedule ${i + 1}` : null)).filter(Boolean),
    ];
    const bar = (name) => {
      const effect = this._effectByName(name);
      return effect && effect.colors ? `<span class="bar">${effect.colors.map((c) => `<i style="background:${c.color || "transparent"}"></i>`).join("")}</span>` : "";
    };
    return `<div class="card"><h2>${esc(data.combined_name)}</h2><p class="sub">The lights play these saved scenes in turn, ${draft.effects.length * draft.interval} minutes for one round, then start again.</p>
      <div class="combo">${draft.effects.length ? draft.effects.map((name, i) => `<div class="item"><span class="mono note">${i + 1}</span><span>${esc(name)}${bar(name)}</span>
        <span class="row"><button class="btn ghost" type="button" data-act="combined-up" data-key="${i}" ${i === 0 ? "disabled" : ""} aria-label="Move up">${icon("up")}</button><button class="btn ghost" type="button" data-act="combined-remove" data-key="${i}" aria-label="Remove">${icon("close")}</button></span></div>`).join("") : '<p class="note">Add at least one saved scene.</p>'}</div>
      <div class="row"><select class="select" style="flex:1" data-in="combined-pick" aria-label="Scene to add">${data.effects.map((e) => `<option>${esc(e.name)}</option>`).join("")}</select><button class="btn tonal" type="button" data-act="combined-add">${icon("plus")}Add</button></div>
      ${this._slider("combined-interval", draft.interval, 1, 10, "Each plays", `${draft.interval} min`)}
      ${draft.effects.length ? `<div class="timeline">${draft.effects.map((name) => `<i style="background:${this._colourOf(name)}">${draft.interval}m</i>`).join("")}</div>` : ""}
      <p class="note">Used by ${users.length ? esc(users.join(", ")) : "no schedule yet"}. Pick "${esc(data.combined_name)}" as a schedule's effect to use it.</p>
      <div class="actions"><span class="grow"></span><button class="btn ghost" type="button" data-act="combined-revert" ${draft.dirty ? "" : "disabled"}>Revert</button><button class="btn primary" type="button" data-act="combined-save" ${draft.dirty && draft.effects.length ? "" : "disabled"}>${icon("save")}Save</button></div></div>`;
  }

  _timeSet(label, setting, key) {
    return `<div class="timeset"><span class="label">${label}</span>
      <div class="seg" role="group" aria-label="${label}">${[["time", "Time"], ["sunset", "Sunset"], ["sunrise", "Sunrise"]].map(([k, l]) => `<button type="button" data-act="time-mode" data-key="${key}" data-mode="${k}" aria-pressed="${setting.mode === k}">${l}</button>`).join("")}</div>
      <div class="row">${setting.mode === "time"
        ? this._haControls
          ? `<ha-selector data-ha="time" data-key="${key}" data-value="${setting.clock}"></ha-selector>`
          : `<input class="input mono" type="time" value="${setting.clock}" data-in="clock" data-key="${key}" aria-label="${label} time">`
        : `${this._haControls
          ? `<ha-selector data-ha="offset" data-key="${key}" data-value="${setting.offset}" data-label="Offset" data-helper="Up to 4 hours before or after ${setting.mode}."></ha-selector>`
          : `<input class="input mono" type="number" step="5" min="-240" max="240" value="${setting.offset}" data-in="offset" data-key="${key}" aria-label="Minutes after; negative is before" style="width:90px"><span class="note">min</span>`}`}</div></div>`;
  }

  _mountHaControls() {
    if (!this._haControls || !this.shadowRoot) return;
    for (const node of this.shadowRoot.querySelectorAll("ha-selector[data-ha]")) {
      node.hass = this._hass;
      if (node.dataset.mounted) continue;
      node.dataset.mounted = "1";
      const key = node.dataset.key;
      if (node.dataset.label) node.label = node.dataset.label;
      if (node.dataset.helper) node.helper = node.dataset.helper;
      if (node.dataset.ha === "speaker") {
        node.selector = { entity: { filter: { domain: "media_player" } } };
        node.required = false;
        node.value = node.dataset.value || undefined;
        node.addEventListener("value-changed", (ev) => {
          const speaker = ev.detail.value || null;
          this._sendFollow({ speaker, ...(speaker ? {} : { on: false }) });
        });
      } else if (node.dataset.ha === "time") {
        node.selector = { time: { no_second: true } };
        node.value = node.dataset.value;
        node.addEventListener("value-changed", (ev) => {
          if (!ev.detail.value) return;
          this._timeTarget(key).clock = String(ev.detail.value).slice(0, 5);
          this._markDaily(key);
        });
      } else if (node.dataset.ha === "offset") {
        const minutes = Number(node.dataset.value) || 0;
        node.selector = { duration: { mode: "offset", enable_second: false } };
        node.value = { hours: Math.trunc(minutes / 60), minutes: minutes % 60 };
        node.addEventListener("value-changed", (ev) => {
          const d = ev.detail.value || {};
          const target = this._timeTarget(key);
          target.offset = clamp(Math.round((d.days || 0) * 1440 + (d.hours || 0) * 60 + (d.minutes || 0) + (d.seconds || 0) / 60), -240, 240);
          this._markDaily(key);
        });
      } else if (node.dataset.ha === "date") {
        node.selector = { date: {} };
        node.value = node.dataset.value;
        node.addEventListener("value-changed", (ev) => {
          if (!ev.detail.value) return;
          const [, month, day] = String(ev.detail.value).split("-").map(Number);
          this._s.drawer[key] = [month, day];
          this._refreshDateClash();
        });
      }
    }
  }

  _sunNote(on, off) {
    return on.mode !== "time" || off.mode !== "time"
      ? '<p class="note">The controller only stores fixed times. Home Assistant updates this time every day.</p>'
      : "";
  }

  _sunStopped(stopped) {
    if (!stopped) return "";
    const event = stopped.event === "sunrise" ? "Sunrise" : "Sunset";
    const [, month, day] = stopped.date.split("-").map(Number);
    return `<div class="warn-box">${icon("clock")}<span><b>No longer follows ${event.toLowerCase()}.</b> The time was changed in the Trimlight app (detected ${shortDay([month, day])}). To follow ${event.toLowerCase()} again, select ${event} and save.</span></div>`;
  }

  _timeTarget(key) {
    return key.startsWith("daily") ? this._s.daily[Number(key.slice(5, 6))][key.slice(6)] : this._s.drawer[key];
  }

  _drawerView() {
    const dr = this._s.drawer;
    const data = this._data;
    const names = [...data.effects.map((e) => e.name), data.combined_name];
    const monthSel = (key) => `<select class="select" data-in="drawer-month" data-key="${key}">${MONTHS.map((m, i) => `<option value="${i + 1}" ${i + 1 === dr[key][0] ? "selected" : ""}>${m}</option>`).join("")}</select>`;
    const existing = dr.id !== null ? data.calendar.find((c) => c.id === dr.id) : dr.waiting ? (data.waiting || []).find((w) => w.id === dr.waiting) : null;
    return `<aside class="drawer" aria-label="Schedule">
      <div class="row"><h2>${dr.waiting ? "Waiting schedule" : dr.id === null ? "New schedule" : `Schedule ${dr.id}`}</h2><span class="grow"></span><button class="btn ghost" type="button" data-act="close-drawer" aria-label="Close">${icon("close")}</button></div>
      ${dr.waiting && existing ? `<div class="warn-box">${icon("clock")}<span>${esc(this._waitingText(existing))}. Home Assistant holds it off the controller until then, because the controller repeats a schedule's dates every year and would light it on the wrong night.</span></div>` : ""}
      ${data.holidays && data.holidays.length ? `<div class="field"><span class="label">Dates</span><div class="seg" role="group" aria-label="Dates">${[["fixed", "Same every year"], ["holiday", "Follow a holiday"]].map(([k, l]) => `<button type="button" data-act="date-mode" data-key="${k}" aria-pressed="${dr.dateMode === k}">${l}</button>`).join("")}</div></div>` : ""}
      ${dr.dateMode === "holiday" ? this._holidayFields() : this._haControls ? this._dateFields() : `<div class="dates"><label class="field"><span class="label">From</span><span class="row">${monthSel("start")}<input class="input mono" style="width:64px" type="number" min="1" max="31" value="${dr.start[1]}" data-in="drawer-day" data-key="start"></span></label>
        <label class="field"><span class="label">To</span><span class="row">${monthSel("end")}<input class="input mono" style="width:64px" type="number" min="1" max="31" value="${dr.end[1]}" data-in="drawer-day" data-key="end"></span></label></div>`}
      <label class="field"><span class="label">Effect</span><select class="select" data-in="drawer-effect">${names.map((n) => `<option ${n === dr.effect ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      ${existing && existing.sun_stopped ? this._sunStopped(existing.sun_stopped) : ""}
      <div class="row"><span class="label">All day</span><span class="grow"></span><button class="switch" type="button" role="switch" data-act="all-day" aria-checked="${dr.allDay}" aria-label="All day"></button></div>
      ${dr.allDay ? "" : `${this._timeSet("On", dr.on, "on")}${this._timeSet("Off", dr.off, "off")}
      ${this._sunNote(dr.on, dr.off)}
      <p class="note">An off time earlier than the on time is on the next day, so 12:00 AM is midnight.</p>`}
      ${existing && existing.holiday && existing.holiday.problem ? `<div class="warn-box"><b>${dr.waiting ? "It's stuck." : "It didn't move."}</b><span>${esc(existing.holiday.problem)}</span></div>` : ""}
      <div class="actions"><button class="btn primary" type="button" data-act="save-schedule" ${this._saveBlocked() ? "disabled" : ""}>${icon("save")}Save</button>${existing ? `<button class="btn ghost danger" type="button" data-act="delete-schedule">${icon("trash")}Delete</button>` : ""}</div>
    </aside>`;
  }

  _dateFields() {
    const [start, end] = nextDates(this._s.drawer.start, this._s.drawer.end);
    const field = (key, label, value) => `<div class="field"><span class="label">${label}</span><ha-selector data-ha="date" data-key="${key}" data-value="${value}"></ha-selector></div>`;
    return `<div class="dates stacked">${field("start", "From", start)}${field("end", "To", end)}</div>
      <p class="note">The dates repeat every year. The year shown is the next time the schedule runs.</p>`;
  }

  _holidayFields() {
    const dr = this._s.drawer;
    const groups = [...new Set(this._data.holidays.map((h) => h.group))];
    const options = groups.map((g) => `<optgroup label="${esc(g)}">${this._data.holidays.filter((h) => h.group === g).map((h) => `<option value="${h.key}" ${h.key === dr.holiday ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</optgroup>`).join("");
    const offset = (key, label) => `<label class="field"><span class="label">${label}</span><span class="row"><input class="input mono" style="width:72px" type="number" min="-60" max="60" value="${dr[key]}" data-in="drawer-hoff" data-key="${key}"><span class="note">days</span></span></label>`;
    return `<label class="field"><span class="label">Holiday</span><select class="select" data-in="drawer-holiday">${options}</select></label>
      <div class="dates">${offset("from", "First night")}${offset("to", "Last night")}</div>
      <p class="note">Days from the holiday: −2 is two days before it, 0 is the day itself.</p>
      <div class="field"><span class="label">Coming years</span><ul class="years">${this._holidayPreview()}</ul></div>`;
  }

  _holidayPreview() {
    const dr = this._s.drawer;
    const holiday = this._data.holidays.find((h) => h.key === dr.holiday);
    if (dr.from > dr.to) return '<li class="clash">The last night can\'t come before the first.</li>';
    const windows = holidayWindows(holiday, dr.from, dr.to, 3);
    if (!windows.length) return "<li>Home Assistant doesn't know this holiday's coming dates.</li>";
    const others = [...this._data.calendar.filter((x) => x.id !== dr.id), ...(this._data.waiting || []).filter((w) => w.id !== dr.waiting)];
    const rank = (key) => (key === null ? 0 : (this._data.holidays.find((h) => h.key === key) || {}).group === "US holidays" ? 1 : 2);
    const label = (x) => (typeof x.id === "number" ? `schedule ${x.id}${x.effect ? ` (${x.effect})` : ""}` : `the waiting ${this._holidayName(x.holiday.key)} schedule`);
    return `<li><span>${esc(aroundText(holiday.name, dr.from, dr.to))}:</span></li>` + windows.map(([year, first, last]) => {
      let keeps = null;
      let takes = null;
      for (const day = new Date(first); day <= last && !keeps; day.setDate(day.getDate() + 1)) {
        for (const x of others.filter((o) => this._coversOn(o, day))) {
          if (rank(x.holiday ? x.holiday.key : null) <= rank(dr.holiday)) keeps = x;
          else takes = takes || x;
        }
      }
      const span = first.getTime() === last.getTime() ? dayName(first) : `${dayName(first)} – ${dayName(last)}`;
      const note = keeps ? `skipped: ${esc(label(keeps))} keeps those nights` : takes ? `takes those nights from ${esc(label(takes))}` : "";
      return `<li class="${keeps ? "clash" : ""}"><b>${year}</b><span>${span}</span>${note ? `<span>${note}</span>` : ""}</li>`;
    }).join("");
  }

  _refreshHolidayPreview() {
    const list = this.shadowRoot.querySelector(".drawer .years");
    if (list) list.innerHTML = this._holidayPreview();
    const save = this.shadowRoot.querySelector('.drawer [data-act="save-schedule"]');
    if (save) save.disabled = this._saveBlocked();
  }

  _saveBlocked() {
    const dr = this._s.drawer;
    return dr.dateMode === "holiday" && dr.from > dr.to;
  }

  /* The schedules on the controller that already have some of the new dates; holiday dates aren't checked here, as their own rules decide those. */
  _dateClashes() {
    const dr = this._s.drawer;
    if (!dr || dr.dateMode === "holiday") return [];
    const days = runDays(dr.start, dr.end);
    return this._data.calendar.filter((x) => x.id !== dr.id && days.some(([m, d]) => covers(x, m, d)));
  }

  _replaceSheet() {
    const dr = this._s.drawer;
    const taken = new Set(runDays(dr.start, dr.end).map(([m, d]) => `${m}-${d}`));
    const span = (a, b) => (a[0] === b[0] && a[1] === b[1] ? shortDay(a) : `${shortDay(a)} – ${shortDay(b)}`);
    let changes = 0;
    const lines = this._dateClashes().map((x) => {
      const name = `${esc(x.effect || `Schedule ${x.id}`)} (${span(x.start, x.end)})`;
      if (x.holiday) {
        changes += 1;
        const rule = (this._data.holidays || []).find((h) => h.key === x.holiday.key);
        const [next] = rule ? holidayWindows(rule, x.holiday.start_offset, x.holiday.end_offset, 1) : [];
        return `<li>${name} follows ${esc(this._holidayName(x.holiday.key))}. It skips ${next ? next[0] : "those nights"} and lights again the next year its nights are free.</li>`;
      }
      const pieces = [];
      for (const day of runDays(x.start, x.end)) {
        if (taken.has(`${day[0]}-${day[1]}`)) pieces.push(null);
        else if (pieces.length && pieces.at(-1)) pieces.at(-1)[1] = day;
        else pieces.push([day, day]);
      }
      const kept = pieces.filter(Boolean);
      changes += Math.max(1, kept.length);
      return `<li>${name} ${kept.length ? `becomes ${kept.map(([a, b]) => span(a, b)).join(" and ")}` : "is deleted"}.</li>`;
    });
    const seconds = (changes + 1) * 15;
    const takes = seconds < 60 ? `${seconds} seconds` : seconds < 90 ? "a minute" : `${Math.round(seconds / 60)} minutes`;
    return `<div class="chooser" data-act="choose-cancel"><div class="sheet replace-sheet" role="dialog" aria-modal="true" aria-labelledby="choose-title" data-act="noop" tabindex="-1">
        <h2 id="choose-title">Overwrite ${lines.length === 1 ? "1 schedule" : `${lines.length} schedules`}?</h2>
        <p class="sub">Your change will overwrite ${lines.length === 1 ? "this schedule" : `these ${lines.length} schedules`}, because Trimlight only supports one schedule per day:</p>
        <ul class="replace-list">${lines.join("")}</ul>
        <p class="sub">Saving takes about ${takes}, since the controller pauses after each schedule change.</p>
        <div class="foot"><button class="btn ghost" type="button" data-act="choose-cancel">Cancel</button><button class="btn primary" type="button" data-act="replace-go">Overwrite</button></div>
      </div></div>`;
  }

  /* Picks the saved scene named after the chosen holiday, unless an effect was picked by hand. */
  _matchScene() {
    const dr = this._s.drawer;
    if (!dr || dr.effectPicked) return;
    const holiday = (this._data.holidays || []).find((h) => h.key === dr.holiday);
    const found = holiday && sceneForHoliday(holiday.name, [...this._data.effects.map((e) => e.name), this._data.combined_name]);
    if (!found) return;
    dr.effect = found;
    const select = this.shadowRoot.querySelector('.drawer [data-in="drawer-effect"]');
    if (select) select.value = found;
  }

  _refreshDateClash() {
    const save = this.shadowRoot.querySelector('.drawer [data-act="save-schedule"]');
    if (save) save.disabled = this._saveBlocked();
  }

  _holidayName(key) {
    const holiday = (this._data.holidays || []).find((h) => h.key === key);
    return holiday ? holiday.name : key;
  }

  _coversOn(x, day) {
    if (x.holiday) {
      const holiday = (this._data.holidays || []).find((h) => h.key === x.holiday.key);
      const skipped = new Set((x.holiday.skips || []).map((k) => k.year));
      let known = false;
      for (const year of [day.getFullYear() - 1, day.getFullYear(), day.getFullYear() + 1]) {
        const w = holidayWindow(holiday, year, x.holiday.start_offset, x.holiday.end_offset);
        if (!w) continue;
        known = known || year === day.getFullYear();
        if (day >= w[0] && day <= w[1]) return !skipped.has(w[0].getFullYear());
      }
      if (known || !x.start) return false;
    }
    return covers(x, day.getMonth() + 1, day.getDate());
  }

  _waitingText(w) {
    const parse = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
    const name = this._holidayName(w.holiday.key);
    if (!w.next) return `Follows ${name}; its next dates aren't known`;
    const next = parse(w.next[0]);
    const from = parse(w.from);
    const skips = (w.holiday.skips || []).map((k) => k.year);
    return `Follows ${name}${skips.length ? `, skips ${skips.join(", ")}` : ""}. Next on ${dayName(next)}, ${next.getFullYear()}; on the controller from ${MONTHS[from.getMonth()]} ${from.getDate()}, ${from.getFullYear()}`;
  }

  _nextHoliday() {
    const holidays = this._data.holidays || [];
    const coming = holidays.map((h) => [h.key, (holidayWindows(h, 0, 0, 1)[0] || [])[1]]).filter(([, d]) => d);
    coming.sort((a, b) => a[1] - b[1]);
    return coming.length ? coming[0][0] : holidays.length ? holidays[0].key : null;
  }

  _openSchedule(id, day = null) {
    const data = this._data;
    const names = [...data.effects.map((e) => e.name), data.combined_name];
    const setting = (clock, sun) => (sun ? { mode: sun.event, offset: sun.offset, clock } : { mode: "time", offset: 0, clock });
    if (typeof id === "string") {
      const w = (data.waiting || []).find((x) => x.id === id);
      const h = w.holiday;
      this._s.drawer = { id: null, waiting: w.id, effect: w.effect || names[0], start: [12, 1], end: [12, 1], on: setting(w.on || "18:00", w.on_sun), off: setting(w.off || "23:00", w.off_sun),
        allDay: !!w.all_day, dateMode: "holiday", holiday: h.key, from: h.start_offset, to: h.end_offset };
    } else if (id !== null) {
      const x = data.calendar.find((c) => c.id === id);
      const h = x.holiday;
      this._s.drawer = { id: x.id, effect: x.effect || names[0], start: [...x.start], end: [...x.end], on: setting(x.on, x.on_sun), off: setting(x.off, x.off_sun),
        allDay: !!x.all_day, dateMode: h ? "holiday" : "fixed", holiday: h ? h.key : this._nextHoliday(), from: h ? h.start_offset : 0, to: h ? h.end_offset : 0 };
    } else {
      const start = day || [12, 1];
      this._s.drawer = { id: null, effect: names[0], start: [...start], end: day ? [...start] : [12, 31], on: { mode: "sunset", offset: 0, clock: "17:00" }, off: { mode: "time", offset: 0, clock: "00:00" },
        allDay: false, dateMode: "fixed", holiday: this._nextHoliday(), from: 0, to: 0 };
    }
  }

  _dailyDraft(d) {
    const setting = (clock, sun) => (sun ? { mode: sun.event, offset: sun.offset, clock } : { mode: "time", offset: 0, clock });
    return { enabled: d.enabled, effect: d.effect, repeat: d.repeat, on: setting(d.on, d.on_sun), off: setting(d.off, d.off_sun), dirty: false };
  }

  _combinedDraft() {
    const combined = this._data.combined || { effects: [], interval: 3 };
    return { effects: [...combined.effects], interval: combined.interval || 3, dirty: false };
  }

  /* ---------- Device ---------- */

  _device() {
    const data = this._data;
    const hass = this._hass;
    const device = data.device || {};
    const name = this._s.ctlName ?? device.name ?? "";
    const ports = (device.ports || []).filter((p) => p.enabled !== false && p.end >= p.start && p.start > 0);
    const leds = ports.reduce((sum, p) => sum + p.end - p.start + 1, 0);
    const controllers = (this._lights || []).map((id) => {
      const st = hass.states[id];
      const up = st && st.state !== "unavailable";
      const current = id === this._entity;
      return `<button type="button" class="controller" data-act="controller" data-key="${esc(id)}" aria-current="${current}"><span class="light-icon ${st && st.state === "on" ? "on" : ""}" aria-hidden="true">${svg(ICON.roof, 20)}</span>
        <span class="what"><b>${esc(current ? device.name || id : (st && st.attributes.friendly_name) || id)}</b><small>${esc(current ? `${device.host || ""} · ${ports.length} ${ports.length === 1 ? "port" : "ports"} · ${leds} LEDs` : id)}</small></span>
        <span class="state"><span class="dot-ok ${up ? "" : "down"}" aria-hidden="true"></span>${up ? "Online" : "Offline"}</span></button>`;
    }).join("");
    const fact = (label, value) => `<dt>${label}</dt><dd>${esc(value ?? "Not reported")}</dd>`;
    const saved = data.saved_copy;
    return `<div class="device-layout">
        <div class="col">
          <div class="card"><h2>Controllers</h2>${controllers}<p class="note">New controllers are added in Home Assistant's settings, under Devices &amp; services.</p></div>
          <div class="card entities"><div class="stack" style="gap:2px;margin-bottom:8px"><h2>Home Assistant entities</h2><span class="sub">Use these in automations, dashboards and voice assistants.</span></div>${this._entityRows()}</div>
        </div>
        <div class="col">
          <div class="card"><div class="card-head"><h2>${esc(device.name || "Controller")} setup</h2><span class="mono muted">${esc(device.host || "")}</span></div>
            <div class="field"><span class="label">Name</span>
              <div class="row"><input class="input" style="flex:1" data-in="ctl-name" maxlength="25" value="${esc(name)}" aria-label="Controller name"><button class="btn" type="button" data-act="rename-controller" ${this._nameChanged() ? "" : "disabled"}>${icon("pencil")}Rename</button></div>
              <p class="note">The name the phone app shows: up to 25 letters, digits, spaces, - and _.</p></div>
          </div>
          ${this._ledCard(device)}
          <div class="small-cards">
            <div class="card"><h2>Controller clock</h2><span class="big-value">${esc(device.clock ? device.clock.replace("T", " ").slice(0, 16) : "Not reported")}</span>
              <p class="note">${device.time_sync === "auto" ? "Automatic: Home Assistant sets it on every update." : device.time_sync === "manual" ? "Set by hand." : ""}</p></div>
            <div class="card backup-card"><h2>Backup</h2>
              <p class="sub">Home Assistant keeps a copy of this controller's setup and updates it whenever something changes${saved && saved.saved ? `, last on ${esc(new Date(saved.saved).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}` : ""}. A backup file also holds the settings Home Assistant keeps: sunset and sunrise times, holidays, favourites, how long changes last and music.</p>
              <div class="row"><button class="btn" type="button" data-act="restore-file">Restore from a file…</button><button class="btn primary" type="button" data-act="backup-download">${icon("save")}Download a backup</button></div>
              <input type="file" accept=".json,application/json" data-in="restore-file" hidden></div>
            ${this._houseCard()}
            <div class="card"><h2>Firmware</h2><dl class="facts">${fact("Firmware", device.firmware)}${fact("MCU firmware", device.mcu_version)}${fact("Integration version", data.version)}</dl>
              <p class="note">Firmware updates come from the Trimlight app.</p></div>
            <div class="card"><h2>Address</h2><span class="big-value">${esc(device.host || "Not reported")}</span>
              <div class="row address-row"><button class="btn" type="button" data-act="go" data-key="/config/integrations/integration/${DOMAIN}">Change the address</button>
                <span class="note">The address is set in the integration, in Home Assistant's settings: use ⋮, then Reconfigure.</span></div></div>
          </div>
          <div class="card"><h2>Changes from the phone app and automations</h2><p class="sub">Your schedules normally run the lights. On this page you choose how long each change lasts. A change made in the Trimlight phone app or by an automation can't ask, so it lasts this long. Then your schedule takes over again.</p>
            <div class="seg" role="group" aria-label="Changes last">${(data.control.hold_choices || []).map((m) => `<button type="button" data-act="hold" data-key="${m ?? "keep"}" aria-pressed="${data.control.hold_minutes === m}">${holdLabel(m)}</button>`).join("")}</div></div>
        </div>
      </div>`;
  }

  _canChangeHouse() {
    return !this._hass.user || this._hass.user.is_admin;
  }

  _houseCard() {
    return `<div class="card house-card"><h2>House preview</h2>${this._houseBody()}</div>`;
  }

  _houseSheet() {
    return `<div class="chooser" data-act="choose-cancel"><div class="sheet house-sheet" role="dialog" aria-modal="true" aria-labelledby="choose-title" data-act="noop" tabindex="-1">
        <h2 id="choose-title">House preview</h2>
        ${this._houseBody()}
        <div class="foot"><button class="btn ghost" type="button" data-act="choose-cancel">Close</button></div>
      </div></div>`;
  }

  _refreshHouse() {
    if (this._s.chooser && this._s.chooser.kind === "house") this._renderChooser();
    if (this._data && this._s.tab === "device") this._safeRender();
  }

  _houseBody() {
    const info = this._houseInfo;
    const s = this._s;
    const admin = this._canChangeHouse();
    const ports = this._house3d && this._house3d.ports;
    let shown = "The preview shows a plain house. Upload a 3D model of your own house to see your lights on it.";
    if (info) {
      shown = `The preview shows ${esc(info.name)}, uploaded ${esc(new Date(info.uploaded).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}.`;
      if (this._houseFailed) shown += " It couldn't be shown, so the plain house is used.";
      else if (ports && ports.length) shown += ` Lights on ${ports.length === 1 ? "port" : "ports"} ${ports.length === 1 ? ports[0] : `${ports.slice(0, -1).join(", ")} and ${ports[ports.length - 1]}`}.`;
      else if (ports) shown += " It has no lines named port 1, port 2 and so on, so no lights show.";
    }
    const buttons = admin
      ? `<div class="row"><button class="btn primary" type="button" data-act="house-upload" ${s.houseBusy ? "disabled" : ""}>${s.houseBusy ? "Uploading…" : "Upload a 3D model…"}</button>${info ? `<button class="btn" type="button" data-act="house-plain" ${s.houseBusy ? "disabled" : ""}>Use the plain house</button>` : ""}</div>
        <input type="file" accept=".glb,model/gltf-binary" data-in="house-file" hidden>`
      : `<p class="note">Only an administrator can change it.</p>`;
    return `<p class="sub">${shown}</p>
      <p class="note">A .glb file up to 50 MB, with a line along each run of lights named port 1, port 2 and so on. <a class="text-link" href="${HOUSE_HELP}" target="_blank" rel="noreferrer">How to make one with Blender or an AI assistant</a></p>
      ${buttons}`;
  }

  async _uploadHouse(file) {
    const s = this._s;
    if (!/\.glb$/i.test(file.name)) {
      this._toast("Choose a .glb 3D model file", true);
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      this._toast("The model is larger than 50 MB", true);
      return;
    }
    s.houseBusy = true;
    this._refreshHouse();
    try {
      const response = await this._hass.fetchWithAuth(`/api/${DOMAIN}/house/${this._entity}?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "Content-Type": "model/gltf-binary" } });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error((body && body.message) || `The upload failed (${response.status})`);
      }
      this._toast(`Uploaded ${file.name}.`);
    } catch (err) {
      this._toast(err.message || String(err), true);
    }
    s.houseBusy = false;
    this._loadHouse();
    this._refreshHouse();
  }

  async _usePlainHouse() {
    try {
      const response = await this._hass.fetchWithAuth(`/api/${DOMAIN}/house/${this._entity}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Couldn't remove the model (${response.status})`);
    } catch (err) {
      this._toast(err.message || String(err), true);
    }
    this._loadHouse();
    this._refreshHouse();
  }

  _ledCard(device) {
    const s = this._s;
    const session = device.led_session;
    const max = device.max_port_dot || 2700;
    const swatch = (colour) => `<i class="dot" style="background:${colour}"></i>`;
    const banner = !session ? "" : `<div class="session" role="status">
        <span class="grow"><b>${session.changed ? "Trying new LED settings" : "Showing a test"}</b>
          <small>${session.changed ? "They're undone" : "What was on before comes back"} in <span class="countdown">${this._ledSecondsLeft()}</span> s${session.changed ? " unless you keep them" : ""}. Every test or change restarts the countdown.</small></span>
        ${session.changed
          ? `<button class="btn" type="button" data-act="led-end" data-key="undo">Undo</button><button class="btn primary" type="button" data-act="led-end" data-key="keep">${icon("save")}Keep</button>`
          : `<button class="btn" type="button" data-act="led-end" data-key="undo">Done</button>`}
      </div>`;
    const tests = `<div class="field"><span class="label">Test colours</span>
        <div class="filters">${["Red", "Green", "Blue", "White"].map((c) => `<button type="button" class="chip" data-act="led-test" data-key="${c.toLowerCase()}">${swatch(WORD_COLOURS[c])}${c}</button>`).join("")}<button type="button" class="chip" data-act="led-test" data-key="pattern"><i class="dot rgbw"></i>All four in blocks</button></div>
        <p class="note">Shows a test on every light, then puts back what was on.</p></div>`;
    const chips = `<div class="field"><span class="label">LED chip</span>
        <div class="filters" role="group" aria-label="LED chip">${(device.ic_types || []).map((c) => `<button type="button" class="chip" data-act="led-chip" data-key="${c.value}" aria-pressed="${device.ic_type_value === c.value}">${esc(c.name)}</button>`).join("")}</div>
        <p class="note">Flickering or random colours mean the chip type is wrong. Tap another one to try it.</p></div>`;
    const orders = `<div class="field"><span class="label">Colour order</span>
        <div class="filters" role="group" aria-label="Colour order">${(device.channel_orders || []).map((o) => `<button type="button" class="chip mono" data-act="led-order" data-key="${o.value}" aria-pressed="${device.channel_order_value === o.value}">${esc(o.name)}</button>`).join("")}</div>
        ${s.led ? this._ledWizard(device) : `<div class="row"><button class="btn tonal" type="button" data-act="led-wizard" data-key="start">${icon("bulb")}Find the right order</button><span class="note">Red showing as green or blue? Two questions fix it.</span></div>`}</div>`;
    const rows = s.ports.rows.map((p, i) => {
      const ok = portOk(p, max);
      return `<tr data-port="${i}" class="${ok ? "" : "bad"}"><td>Port ${i + 1}</td>
        <td><input class="input num" type="number" min="1" max="${max}" value="${Number.isFinite(p.start) ? p.start : ""}" data-in="port-start" data-key="${i}" aria-label="Port ${i + 1} first dot"></td>
        <td><input class="input num" type="number" min="1" max="${max}" value="${Number.isFinite(p.end) ? p.end : ""}" data-in="port-end" data-key="${i}" aria-label="Port ${i + 1} last dot"></td>
        <td class="mono count">${ok ? p.end - p.start + 1 : "–"}</td>
        <td><input type="checkbox" data-in="port-on" data-key="${i}" ${p.enabled ? "checked" : ""} aria-label="Use port ${i + 1}"></td></tr>`;
    }).join("");
    const ports = `<div class="field"><span class="label">Ports</span>
        <div class="table-wrap"><table class="ports"><thead><tr><th>Output</th><th>First dot</th><th>Last dot</th><th>Dots</th><th>On</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="note">Dots past a port's last dot stay dark. Each port can use dots 1 to ${max}.</p>
        <div class="actions"><span class="grow"></span><button class="btn ghost" type="button" data-act="ports-revert" ${s.ports.dirty ? "" : "disabled"}>Revert</button><button class="btn primary" type="button" data-act="ports-try" ${this._portsReady() ? "" : "disabled"}>${icon("play")}Try</button></div></div>`;
    return `<div class="card led"><h2>LED setup</h2><p class="sub">How the controller drives the lights. A change is tried for a minute and undone unless you keep it.</p>
      ${banner}
      <div class="led-grid"><div class="led-col">${tests}${chips}${orders}</div><div class="led-col">${ports}</div></div></div>`;
  }

  _ledWizard(device) {
    const w = this._s.led;
    const answer = (key, label, colour) => `<button class="btn" type="button" data-act="led-wizard" data-key="${key}">${colour ? `<i class="dot" style="background:${colour}"></i>` : ""}${label}</button>`;
    const colours = ["Red", "Green", "Blue"].map((c) => answer(c[0], c, WORD_COLOURS[c])).join("") + answer("X", "Something else");
    const steps = {
      red: `<p><b>1 of 2.</b> Every light should be red now. What colour are they?</p><div class="actions">${colours}</div>`,
      green: `<p><b>2 of 2.</b> Now they should be green. What colour are they?</p><div class="actions">${colours}</div>`,
      check: `<p>The colour order is now <b>${esc(w.name)}</b>, so the lights should be red. Are they?</p><div class="actions">${answer("yes", "Yes, keep it")}${answer("no", "No")}</div>`,
      chip: "<p>The colour order can't fix that. The LED chip type is probably wrong: try the others above until every light shows one steady colour, then find the order again.</p>",
      failed: "<p>That didn't fix it. Undo puts back the settings from before.</p>",
    };
    const done = w.step === "chip" || w.step === "failed";
    return `<div class="wizard">${steps[w.step]}<div class="row"><span class="grow"></span><button class="btn ghost" type="button" data-act="led-wizard" data-key="stop">${done ? "Close" : "Stop"}</button></div></div>`;
  }

  _portsDraft(device) {
    return { dirty: false, rows: ((device && device.ports) || []).map((p) => ({ start: p.start, end: p.end, enabled: p.enabled !== false })) };
  }

  _portsReady() {
    const { dirty, rows } = this._s.ports;
    return dirty && rows.length === 4 && rows.every((p) => portOk(p, this._data.device.max_port_dot));
  }

  _nameChanged() {
    const name = (this._s.ctlName ?? "").trim();
    return CONTROLLER_NAME.test(name) && name !== (this._data.device || {}).name;
  }

  /* ---------- Events ---------- */

  _dragStart(ev) {
    const s = this._s;
    if (this._drag || s.tab !== "scenes" || !s.draft || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    const tile = ev.target.closest(".colors .tile");
    const swatch = ev.target.closest(".palette .sw");
    if ((!tile && !swatch) || (tile && ev.target.closest("button, input"))) return;
    this._drag = { from: tile ? Number(tile.dataset.key) : null, colour: swatch ? swatch.dataset.key || null : null, source: tile || swatch, x: ev.clientX, y: ev.clientY, started: false, to: null };
    window.addEventListener("pointermove", this._onDragMove);
    window.addEventListener("pointerup", this._onDragEnd);
    window.addEventListener("pointercancel", this._onDragEnd);
  }

  _dragMove(ev) {
    const d = this._drag;
    if (!d) return;
    if (!d.started) {
      if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
      d.started = true;
      const rect = d.source.getBoundingClientRect();
      d.dx = d.x - rect.left;
      d.dy = d.y - rect.top;
      d.ghost = d.source.cloneNode(true);
      d.ghost.className = `${d.source.className} drag-ghost`;
      d.ghost.style.width = `${rect.width}px`;
      d.ghost.style.height = `${rect.height}px`;
      this._pageEl.append(d.ghost);
      d.source.classList.add("dragging");
    }
    ev.preventDefault();
    d.ghost.style.left = `${ev.clientX - d.dx}px`;
    d.ghost.style.top = `${ev.clientY - d.dy}px`;
    this.shadowRoot.querySelectorAll(".colors .tile.drop-before, .colors .tile.drop-after, .colors .tile.drop-on").forEach((t) => t.classList.remove("drop-before", "drop-after", "drop-on"));
    const over = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY);
    const tile = over && over.closest(".colors .tile");
    if (!tile) {
      d.to = null;
      return;
    }
    const index = Number(tile.dataset.key);
    if (d.from === null) {
      tile.classList.add("drop-on");
      d.to = { index };
    } else {
      const rect = tile.getBoundingClientRect();
      const after = ev.clientX > rect.left + rect.width / 2;
      tile.classList.add(after ? "drop-after" : "drop-before");
      d.to = { index, after };
    }
  }

  _dragEnd(ev) {
    const d = this._drag;
    this._drag = null;
    window.removeEventListener("pointermove", this._onDragMove);
    window.removeEventListener("pointerup", this._onDragEnd);
    window.removeEventListener("pointercancel", this._onDragEnd);
    if (!d || !d.started) {
      this._flushPending();
      return;
    }
    d.ghost.remove();
    this._pending = false;
    this._dragged = true;
    setTimeout(() => { this._dragged = false; }, 0);
    if (ev.type === "pointercancel" || !d.to) {
      this.render();
      return;
    }
    const s = this._s;
    const colors = s.draft.colors;
    if (d.from === null) {
      colors[d.to.index].color = d.colour;
      s.selected = d.to.index;
    } else {
      let to = d.to.index + (d.to.after ? 1 : 0);
      if (to > d.from) to -= 1;
      const [moved] = colors.splice(d.from, 1);
      colors.splice(to, 0, moved);
      s.selected = to;
    }
    this._livePreview();
    this.render();
  }

  _onClick(ev) {
    if (this._dragged) {
      this._dragged = false;
      return;
    }
    const s = this._s;
    const target = ev.target.closest("[data-act]");
    if (!target || target.disabled) {
      if (s.menu || s.picker) {
        s.menu = false;
        s.picker = false;
        this._renderTop();
      }
      return;
    }
    const act = target.dataset.act;
    const key = target.dataset.key;
    const data = this._data;
    if (act === "favourite") ev.stopPropagation();
    if ((s.menu || s.picker) && act !== "more" && act !== "picker") {
      s.menu = false;
      s.picker = false;
      this._renderTop();
    }
    switch (act) {
      case "menu": this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true })); return;
      case "more": s.menu = !s.menu; s.picker = false; this._renderTop(); return;
      case "picker": s.picker = !s.picker; s.menu = false; this._renderTop(); return;
      case "controller":
        if (key === this._entity) return;
        this._entity = key;
        this._data = null;
        Object.assign(s, { liveDraft: null, source: null, draft: null, editing: false, live: null, drawer: null, ports: null, ctlName: null });
        this._host.update(this._hass, this._entity);
        return;
      case "tab": if (key !== s.tab) s.live = null; s.tab = key; s.drawer = null; break;
      case "noop": return;
      case "choose-cancel": s.chooser = null; this._renderChooser(); return;
      case "choose": {
        const chooser = s.chooser;
        const option = this._holdOptions().find((o) => o.length === key);
        s.chooser = null;
        this._renderChooser();
        if (chooser && option) chooser.go(key, option.end);
        return;
      }
      case "help": this._help(); return;
      case "reload-page": location.reload(); return;
      case "go":
        history.pushState(null, "", key);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        return;
      case "backup-download": this._downloadBackup(); return;
      case "restore-file": this._pickRestoreFile(); return;
      case "house-upload": { const input = this.shadowRoot.querySelector('[data-in="house-file"]'); if (input) input.click(); return; }
      case "house-plain": this._usePlainHouse(); return;
      case "more-info": this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: key }, bubbles: true, composed: true })); return;
      case "house-edit": s.chooser = { kind: "house" }; this._renderChooser(); return;
      case "restore-go": {
        const backup = s.chooser && s.chooser.backup;
        s.chooser = null;
        this._renderChooser();
        if (backup) this._ws("restore", { backup });
        return;
      }
      case "contents-copy": this._ws("contents", { action: "copy" }); return;
      case "contents-keep": this._ws("contents", { action: "keep" }, "This controller is kept as it is."); return;
      case "leave-stay": this._helpOpen = false; this._chooserEl.innerHTML = ""; return;
      case "leave-on": this._leave(); return;
      case "leave-resume": {
        const c = data.control;
        this._tookOver = false;
        this._call(DOMAIN, "resume_schedule", {}, null, null, { reload: false, apply: () => { Object.assign(c, { by: "schedule", until: null }); this._litShown = null; } }).then(() => this._leave());
        return;
      }
      case "help-close": this._helpOpen = false; this._chooserEl.innerHTML = ""; return;
      case "tour":
        // The walkthrough starts at the preview, which only Live and a few other tabs show.
        if (s.tab !== "live") {
          Object.assign(s, { tab: "live", drawer: null, live: null });
          this.render();
        }
        this._startTour();
        return;
      case "tour-next": this._tourStep += 1; this._renderTour(); return;
      case "tour-back": this._tourStep -= 1; this._renderTour(); return;
      case "tour-end": this._endTour(); return;
      case "mode-on": {
        if (data.control.by === "you" && this._litState()) return;
        if (s.tab !== "live" && s.picked === "effect" && s.fx !== null && s.fx >= 0) {
          this._takeOver(`Turn on ${data.builtins[s.fx]} for how long?`, this._fxSender(s.fx));
          return;
        }
        if (s.tab !== "live" && s.picked === "pattern" && s.draft) {
          const effect = typeof s.source === "number" ? this._effect(s.source) : null;
          this._takeOver(`Turn on ${effect ? effect.name : s.draft.name.trim() || "your pattern"} for how long?`, this._patternSender(effect));
          return;
        }
        const c = data.control;
        const before = { ...c };
        if (c.by === "schedule" && this._litState()) {
          const shown = c.window && this._effect(c.window.effect_id);
          this._takeOver("Switch to Manual for how long?", shown ? this._sceneSender(shown) : (end) => this._call("select", "select_option", { option: "manual" }, { entity_id: data.entities.mode }, null, {
            apply: () => Object.assign(c, this._heldByYou(end)),
            undo: () => Object.assign(c, before),
          }));
          return;
        }
        this._takeOver("Turn the lights on for how long?", (end) => {
          s.live = null;
          return this._call("light", "turn_on", {}, { entity_id: data.entities.light }, null, {
            apply: () => { this._litShown = true; Object.assign(c, this._heldByYou(end)); },
            undo: () => { this._litShown = null; Object.assign(c, before); },
          });
        });
        return;
      }
      case "mode-off": case "disable": {
        if (this._disabled()) return;
        const c = data.control;
        const before = { ...c };
        s.live = null;
        this._thenHold(this._call("light", "turn_off", {}, { entity_id: data.entities.light }, null, {
          apply: () => { this._litShown = false; Object.assign(c, this._heldByYou(null)); },
          undo: () => { this._litShown = null; Object.assign(c, before); },
        }), "forever");
        return;
      }
      case "mode-schedule": case "enable": case "resume": {
        if (act === "mode-schedule" && data.control.by === "schedule") return;
        this._tookOver = false;
        const c = data.control;
        const before = { ...c };
        s.live = null;
        this._call(DOMAIN, "resume_schedule", {}, null, null, { apply: () => { Object.assign(c, { by: "schedule", until: null }); this._litShown = null; }, undo: () => Object.assign(c, before) });
        return;
      }
      case "hold": {
        const c = data.control;
        const before = c.hold_minutes;
        const minutes = key === "keep" ? null : Number(key);
        this._ws("hold_minutes", { minutes }, null, { apply: () => { c.hold_minutes = minutes; }, undo: () => { c.hold_minutes = before; } });
        return;
      }
      case "mode":
        this._call("select", "select_option", { option: key }, { entity_id: data.entities.mode }, null, {
          apply: () => { this._modeShown = key; },
          undo: () => { this._modeShown = null; },
        });
        return;
      case "play": {
        s.playing = !s.playing;
        target.setAttribute("aria-pressed", String(s.playing));
        target.textContent = s.playing ? "Pause preview" : "Play preview";
        return;
      }
      case "real-flash":
        s.realFlash = !s.realFlash;
        target.setAttribute("aria-checked", String(s.realFlash));
        this._content.querySelectorAll(".flash-note").forEach((note) => { note.hidden = s.realFlash; });
        this._paintedKey = null;
        return;
      case "turn":
        s.side = key;
        if (this._house3d) this._house3d.face(key);
        this._content.querySelectorAll('[data-act="turn"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === key)));
        return;
      case "scene": {
        const effect = this._effect(Number(key));
        if (!effect) return;
        if (this._isOn()) this._keepEnd(this._sceneSender(effect)(data.control.until));
        else this._takeOver(`Show ${effect.name} for how long?`, this._sceneSender(effect));
        return;
      }
      case "save-live": this._saveLive(); break;
      case "open": {
        s.live = null;
        const source = key === "new" || key === "current" ? key : Number(key);
        this._openPattern(source);
        s.picked = "pattern";
        s.editing = true;
        s.tab = "scenes";
        if (source !== "current") this._showIfOn(this._patternSender(typeof source === "number" ? this._effect(source) : null));
        break;
      }
      case "open-effect": {
        const effect = this._effect(Number(key));
        if (!effect || effect.kind !== "builtin") return;
        s.live = null;
        Object.assign(s, {
          tab: "effects", picked: "effect", fx: data.builtins.indexOf(effect.effect), fxSpeed: effect.speed, fxBright: effect.brightness, fxLength: effect.length || 30,
          fxReverse: !!effect.reverse, fxName: effect.stored_name,
        });
        if (this._isOn()) this._keepEnd(this._call(DOMAIN, "show_saved_effect", { effect_id: effect.id }, null, null, { reload: false }));
        break;
      }
      case "close-editor": s.editing = false; s.live = null; break;
      case "scene-filter": s.sceneFilter = key; break;
      case "select": if (!ev.target.closest("button, input")) s.selected = Number(key); else return; break;
      case "dots": { const c = s.draft.colors[Number(key)]; c.dots = clamp(c.dots + Number(target.dataset.step), 1, data.limits.dots); this._livePreview(); break; }
      case "add-colour": { const used = new Set(s.draft.colors.map((c) => c.color)); s.draft.colors.push({ color: PALETTE.find((c) => c && !used.has(c)) || "#ffffff", dots: s.draft.colors[s.draft.colors.length - 1].dots }); s.selected = s.draft.colors.length - 1; this._livePreview(); break; }
      case "pick": s.draft.colors[s.selected].color = key || null; this._livePreview(); break;
      case "move": { const i = s.selected; const j = i + Number(target.dataset.step); [s.draft.colors[i], s.draft.colors[j]] = [s.draft.colors[j], s.draft.colors[i]]; s.selected = j; this._livePreview(); break; }
      case "remove-colour": s.draft.colors.splice(s.selected, 1); s.selected = clamp(s.selected, 0, s.draft.colors.length - 1); this._livePreview(); break;
      case "anim": s.draft.mode = key; this._livePreview(); break;
      case "overlay": this._setOverlay(this._effect(target.dataset.effect ? Number(target.dataset.effect) : s.source), target.getAttribute("aria-pressed") === "true" ? "none" : key); return;
      case "show-scene": {
        const effect = typeof s.source === "number" ? this._effect(s.source) : null;
        const saved = effect && this._draftIsSaved(effect) ? effect : null;
        if (this._isOn()) {
          s.live = "pattern";
          this._keepEnd(this._patternSender(saved)(data.control.until));
        } else {
          this._takeOver(`Turn on ${effect ? effect.name : s.draft.name.trim() || "your pattern"} for how long?`, this._patternSender(saved));
        }
        return;
      }
      case "show-pattern": {
        const saved = typeof s.source === "number" ? this._effect(s.source) : null;
        // A saved effect played from the controller's memory shows its lightning or snow; a pattern sent as a preview doesn't.
        if (saved && this._draftIsSaved(saved)) this._call(DOMAIN, "show_saved_effect", { effect_id: saved.id }, null, null, { reload: false });
        else this._call(DOMAIN, "show_pattern", this._patternData(), null, null, { reload: false });
        return;
      }
      case "save-pattern": this._savePattern(); return;
      case "rename-pattern": { const effect = this._effect(s.source); const name = s.draft.name.trim(); this._call(DOMAIN, "rename_saved_effect", { effect: effect.name, new_name: name }, null, `Renamed to ${name}.`); return; }
      case "delete-pattern": {
        const effect = this._effect(s.source);
        if (!window.confirm(`Delete ${effect.name} from the controller?`)) return;
        this._openPattern("new");
        s.editing = false;
        this._call(DOMAIN, "delete_saved_effect", { effect: effect.name }, null, `Deleted ${effect.name}.`);
        break;
      }
      case "motion": s.fxMotion = key; break;
      case "fx": s.live = null; s.picked = "effect"; s.fx = Number(key); s.fxName = ""; this._showIfOn(this._fxSender(s.fx)); break;
      case "fx-step": {
        const order = [...this._content.querySelectorAll('.fx[data-act="fx"]')].map((el) => Number(el.dataset.key));
        const list = order.length ? order : data.builtins.map((_, i) => i);
        const at = list.indexOf(s.fx);
        s.fx = list[((at < 0 ? 0 : at + Number(target.dataset.step)) + list.length) % list.length];
        s.live = null;
        s.picked = "effect";
        s.fxName = "";
        this._showIfOn(this._fxSender(s.fx));
        break;
      }
      case "fx-show":
        if (this._isOn()) this._keepEnd(this._fxSender(s.fx)(data.control.until));
        else this._takeOver(`Turn on ${data.builtins[s.fx]} for how long?`, this._fxSender(s.fx));
        return;
      case "favourite": {
        const index = Number(key);
        const favourites = data.favourites.includes(index) ? data.favourites.filter((i) => i !== index) : [...data.favourites, index];
        data.favourites = favourites;
        this._hass.callWS({ type: `${DOMAIN}/favourites`, entity_id: this._entity, favourites }).catch((err) => this._toast(err.message || String(err), true));
        break;
      }
      case "reverse": s.fxReverse = key === "1"; this._fxLive(); break;
      case "save-effect": this._saveEffect(); return;
      case "music": s.music = Number(key); if (data.control.music.on && (s.musicSource || "ha") === "ha") this._sendFollow(this._musicLook()); break;
      case "music-source": s.musicSource = key; break;
      case "follow": this._sendFollow({ ...this._musicLook(), on: key === "on" }); return;
      case "start-music": {
        const effect = data.music.effects[s.music];
        const fields = { effect, length: s.musicLength, sensitivity: s.musicSens };
        if (effect.startsWith("Single")) fields.color = [1, 3, 5].map((n) => parseInt(s.musicColour.slice(n, n + 2), 16));
        this._call(DOMAIN, "start_music", fields, null, `Music: ${effect}. The lights follow the controller's audio input.`);
        return;
      }
      case "view": s.view = key; break;
      case "step": s.month = new Date(s.month.getFullYear(), s.month.getMonth() + Number(target.dataset.step), 1); break;
      case "day": {
        const [month, day] = key.split("-").map(Number);
        const own = data.calendar.find((x) => covers(x, month, day));
        this._openSchedule(own ? own.id : null, own ? null : [month, day]);
        break;
      }
      case "edit": this._openSchedule(/^\d+$/.test(key) ? Number(key) : key); break;
      case "new-schedule": this._openSchedule(null); break;
      case "close-drawer": s.drawer = null; break;
      case "date-mode": s.drawer.dateMode = key; if (key === "holiday") this._matchScene(); break;
      case "time-mode": { const t = this._timeTarget(key); t.mode = target.dataset.mode; if (key.startsWith("daily")) s.daily[Number(key.slice(5, 6))].dirty = true; break; }
      case "save-schedule":
        if (this._dateClashes().length) {
          s.chooser = { kind: "replace" };
          this._renderChooser();
        } else this._saveSchedule();
        return;
      case "replace-go": s.chooser = null; this._renderChooser(); this._saveSchedule(true); return;
      case "delete-schedule": {
        const drawer = s.drawer;
        const keep = { apply: () => { s.drawer = null; }, undo: () => { s.drawer = drawer; }, confirm: true };
        if (drawer.waiting) {
          if (!window.confirm("Delete this waiting schedule?")) return;
          this._ws("waiting_delete", { waiting_id: drawer.waiting }, "Waiting schedule deleted.", keep);
          return;
        }
        if (!window.confirm(`Delete schedule ${drawer.id}?`)) return;
        this._call(DOMAIN, "delete_schedule", { schedule_id: drawer.id }, { entity_id: data.entities.calendar }, `Schedule ${drawer.id} deleted.`, keep);
        return;
      }
      case "daily-open": s.tab = "schedule"; s.dailyOpen = s.dailyOpen === Number(key) ? null : Number(key); break;
      case "daily-enabled": { const d = s.daily[Number(key)]; d.enabled = !d.enabled; d.dirty = true; s.dailyOpen = Number(key); break; }
      case "all-day": s.drawer.allDay = !s.drawer.allDay; break;
      case "daily-repeat": { const d = s.daily[Number(key)]; d.repeat = target.dataset.mode; d.dirty = true; break; }
      case "daily-revert": s.daily[Number(key)] = this._dailyDraft(data.daily[Number(key)]); break;
      case "daily-save": this._saveDaily(Number(key)); return;
      case "combined-up": { const e = s.combined.effects; const i = Number(key); [e[i - 1], e[i]] = [e[i], e[i - 1]]; s.combined.dirty = true; break; }
      case "combined-remove": s.combined.effects.splice(Number(key), 1); s.combined.dirty = true; break;
      case "combined-add": s.combined.effects.push(this.shadowRoot.querySelector('[data-in="combined-pick"]').value); s.combined.dirty = true; break;
      case "combined-revert": s.combined = this._combinedDraft(); break;
      case "combined-save": this._call(DOMAIN, "set_combined_effect", { effects: s.combined.effects, interval: s.combined.interval }, null, "Combined effect saved.", { after: () => { s.combined = this._combinedDraft(); } }); return;
      case "led-test": this._ws("led_test", { show: key }, null); return;
      case "led-chip": case "led-order": {
        if (target.getAttribute("aria-pressed") === "true") return;
        const field = act === "led-chip" ? "ic_type" : "channel_order";
        this._ws("led_setup", { [field]: Number(key) }, `Trying ${target.textContent.trim()}. Keep it if the colours look right.`, { confirm: true });
        return;
      }
      case "led-wizard": this._ledWizardStep(key); return;
      case "led-end": {
        const keep = key === "keep";
        this._ws("led_session_end", { keep }, keep ? "LED settings kept." : "Back to how it was.", { confirm: true, after: () => { s.led = null; } });
        return;
      }
      case "ports-revert": s.ports = this._portsDraft(data.device); break;
      case "ports-try":
        this._ws("led_setup", { ports: s.ports.rows }, "Trying the new ports. Keep them if the right lights are on.", { confirm: true, after: () => { s.ports = this._portsDraft(this._data.device); } });
        return;
      case "rename-controller": {
        if (!this._nameChanged()) return;
        const name = s.ctlName.trim();
        this._ws("rename", { name }, `The controller is now called ${name}.`, { after: () => { s.ctlName = null; } });
        return;
      }
      default: return;
    }
    this.render();
  }

  _onInput(ev) {
    const t = ev.target;
    const field = t.dataset.in;
    if (!field) return;
    const s = this._s;
    const out = t.parentElement && t.parentElement.querySelector("output");
    const fill = t.parentElement && t.parentElement.querySelector(".fill");
    if (fill && t.type === "range") fill.style.width = `${((Number(t.value) - Number(t.min)) / (Number(t.max) - Number(t.min))) * 100}%`;
    const number = () => Number(t.value);
    switch (field) {
      case "live-bri": case "live-speed": case "live-len": {
        const d = this._liveDraft();
        const prop = { "live-bri": "brightness", "live-speed": "speed", "live-len": "length" }[field];
        d[prop] = number();
        d.dirty = true;
        out.textContent = field === "live-bri" ? percent(number()) : field === "live-len" ? `${t.value} LEDs` : t.value;
        this._sendLive();
        return;
      }
      case "scene-query": { s.sceneQuery = t.value; const pos = t.selectionStart; this.render(); const q = this.shadowRoot.querySelector('[data-in="scene-query"]'); q.focus(); q.setSelectionRange(pos, pos); return; }
      case "name": s.draft.name = t.value; this._refreshPatternButtons(); return;
      case "dots": { const n = parseInt(t.value, 10); if (n >= 1) { s.draft.colors[Number(t.dataset.key)].dots = clamp(n, 1, this._data.limits.dots); this._livePreview(); } return; }
      case "custom": s.draft.colors[s.selected].color = t.value; this._livePreview(); return;
      case "speed": s.draft.speed = number(); out.textContent = t.value; this._livePreview(); return;
      case "brightness": s.draft.brightness = number(); out.textContent = percent(number()); this._livePreview(); return;
      case "fx-query": { s.fxQuery = t.value; const pos = t.selectionStart; this.render(); const q = this.shadowRoot.querySelector('[data-in="fx-query"]'); q.focus(); q.setSelectionRange(pos, pos); return; }
      case "fx-speed": s.fxSpeed = number(); out.textContent = t.value; return;
      case "fx-length": s.fxLength = number(); out.textContent = `${t.value} LEDs`; return;
      case "fx-bright": s.fxBright = number(); out.textContent = percent(number()); return;
      case "fx-name": s.fxName = t.value; return;
      case "music-length": s.musicLength = number(); out.textContent = t.value; return;
      case "music-sens": s.musicSens = number(); out.textContent = t.value; return;
      case "follow-delay": out.textContent = `${t.value} ms`; return;
      case "combined-interval": s.combined.interval = number(); s.combined.dirty = true; out.textContent = `${t.value} min`; return;
      case "clock": { this._timeTarget(t.dataset.key).clock = t.value; this._markDaily(t.dataset.key); return; }
      case "offset": {
        const target = this._timeTarget(t.dataset.key);
        target.offset = clamp(parseInt(t.value, 10) || 0, -240, 240);
        this._markDaily(t.dataset.key);
        return;
      }
      case "drawer-day": s.drawer[t.dataset.key][1] = clamp(parseInt(t.value, 10) || 1, 1, 31); this._refreshDateClash(); return;
      case "drawer-hoff": s.drawer[t.dataset.key] = clamp(parseInt(t.value, 10) || 0, -60, 60); this._refreshHolidayPreview(); return;
      case "ctl-name": {
        s.ctlName = t.value;
        const rename = this.shadowRoot.querySelector('[data-act="rename-controller"]');
        if (rename) rename.disabled = !this._nameChanged();
        return;
      }
      case "port-start": case "port-end":
        s.ports.rows[Number(t.dataset.key)][field === "port-start" ? "start" : "end"] = t.value === "" ? NaN : Number(t.value);
        s.ports.dirty = true;
        this._refreshPorts();
        return;
      default:
    }
  }

  _onChange(ev) {
    const t = ev.target;
    const field = t.dataset.in;
    if (!field) return;
    const s = this._s;
    if (field === "restore-file") {
      if (t.files && t.files[0]) this._previewRestore(t.files[0]);
      return;
    }
    if (field === "house-file") {
      const file = t.files && t.files[0];
      t.value = "";
      if (file) this._uploadHouse(file);
      return;
    }
    switch (field) {
      case "mode": s.draft.mode = t.value; this._livePreview(); return;
      case "fx-colour": s.fxColour = t.value; break;
      case "fx-speed": case "fx-length": case "fx-bright": this._fxLive(); return;
      case "music-colour": s.musicColour = t.value; if (this._data.control.music.on) this._sendFollow(this._musicLook()); break;
      case "music-length": case "music-sens": if (this._data.control.music.on) this._sendFollow(this._musicLook()); return;
      case "follow-speaker": this._sendFollow({ speaker: t.value || null, ...(t.value ? {} : { on: false }) }); break;
      case "follow-delay": this._sendFollow({ delay_ms: Number(t.value) }); return;
      case "drawer-effect": s.drawer.effect = t.value; s.drawer.effectPicked = true; return;
      case "drawer-holiday": s.drawer.holiday = t.value; this._matchScene(); this._refreshHolidayPreview(); return;
      case "drawer-month": s.drawer[t.dataset.key][0] = Number(t.value); this._refreshDateClash(); return;
      case "daily-effect": { const d = s.daily[Number(t.dataset.key)]; d.effect = t.value; d.dirty = true; break; }
      case "port-on": s.ports.rows[Number(t.dataset.key)].enabled = t.checked; s.ports.dirty = true; this._refreshPorts(); return;
      case "live-bri": case "live-speed": case "live-len": this._renderNow(); return;
      case "dots": case "clock": case "offset": case "combined-interval": break;
      default: return;
    }
    this.render();
  }

  _markDaily(key) {
    if (key.startsWith("daily")) this._s.daily[Number(key.slice(5, 6))].dirty = true;
  }

  _refreshPatternButtons() {
    const s = this._s;
    const editing = typeof s.source === "number" ? this._effect(s.source) : null;
    const name = s.draft.name.trim();
    const save = this.shadowRoot.querySelector('[data-act="save-pattern"]');
    const rename = this.shadowRoot.querySelector('[data-act="rename-pattern"]');
    if (save) {
      save.disabled = !name;
      save.lastChild.textContent = editing && name && name !== editing.stored_name ? "Save as new" : "Save scene";
    }
    if (rename) rename.disabled = !name || name === editing.stored_name;
    this._renderNow();
  }

  _refreshPorts() {
    const max = this._data.device.max_port_dot;
    this._s.ports.rows.forEach((p, i) => {
      const row = this.shadowRoot.querySelector(`tr[data-port="${i}"]`);
      if (!row) return;
      row.classList.toggle("bad", !portOk(p, max));
      row.querySelector(".count").textContent = portOk(p, max) ? p.end - p.start + 1 : "–";
    });
    const enable = (act, on) => {
      const button = this.shadowRoot.querySelector(`[data-act="${act}"]`);
      if (button) button.disabled = !on;
    };
    enable("ports-try", this._portsReady());
    enable("ports-revert", this._s.ports.dirty);
  }

  _ledSecondsLeft() {
    return Math.max(0, Math.ceil(((this._ledDeadline || 0) - Date.now()) / 1000));
  }

  _ledTimer() {
    const session = this._animate && this._data && this._data.device && this._data.device.led_session;
    if (!session) {
      clearInterval(this._ledTick);
      this._ledTick = null;
      return;
    }
    if (this._ledTick) return;
    this._ledTick = setInterval(() => {
      const left = this._ledSecondsLeft();
      for (const node of this.shadowRoot.querySelectorAll(".countdown")) node.textContent = left;
      // Home Assistant undoes the test on its own when the time is up; this picks up the result.
      if (left === 0 && !this._busy && Date.now() - (this._ledPolled || 0) > 3000) {
        this._ledPolled = Date.now();
        this._host.reload();
      }
    }, 1000);
  }

  _livePreview() {
    if (this._s.live !== "pattern" || !this._data || this._data.control.by !== "you") return;
    clearTimeout(this._liveTimer);
    this._liveTimer = setTimeout(() => this._keepEnd(this._call(DOMAIN, "show_pattern", this._patternData(), null, null, { reload: false, quiet: true })), LIVE_PREVIEW_DELAY_MS);
  }

  _fxLive() {
    if (this._s.live !== "effect" || !this._data || this._data.control.by !== "you") return;
    clearTimeout(this._liveTimer);
    this._liveTimer = setTimeout(() => this._keepEnd(this._call(DOMAIN, "show_effect", this._effectData(), null, null, { reload: false, quiet: true })), LIVE_PREVIEW_DELAY_MS);
  }

  /* ---------- Actions ---------- */

  _savePattern() {
    const s = this._s;
    const name = s.draft.name.trim();
    const editing = typeof s.source === "number" ? this._effect(s.source) : null;
    const existing = this._data.effects.find((e) => e.stored_name === name);
    if (existing && existing !== editing && !window.confirm(`Replace the saved effect ${existing.name}?`)) return;
    this._call(DOMAIN, "save_effect", { name, ...this._patternData() }, null, `Saved ${name} on the controller.`, {
      after: () => {
        const saved = this._data.effects.find((e) => e.stored_name === name);
        if (saved) this._openPattern(saved.id);
      },
    });
  }

  async _saveEffect() {
    const s = this._s;
    const name = (s.fxName || this._data.builtins[s.fx].slice(0, this._data.limits.name)).trim();
    if (!name) return;
    const existing = this._data.effects.find((e) => e.stored_name === name);
    if (existing && !window.confirm(`Replace the saved effect ${existing.name}?`)) return;
    // Save effect stores whatever the lights show, so the effect is shown first.
    const onSchedule = this._data.control.by === "schedule";
    if (await this._call(DOMAIN, "show_effect", this._effectData(), null, "", { reload: false, quiet: true })) {
      await this._call(DOMAIN, "save_effect", { name }, null, `Saved ${name}. Schedules and the combined effect can use it now.`);
      if (onSchedule) await this._call(DOMAIN, "resume_schedule", {}, null, null, { quiet: true });
    }
  }

  _saveSchedule(replace = false) {
    const dr = this._s.drawer;
    const date = ([month, day]) => `2000-${pad(month)}-${pad(day)}`;
    const time = (prefix, t) => (dr.allDay ? { [`${prefix}_time`]: prefix === "on" ? "00:00" : "23:59" } : t.mode === "time" ? { [`${prefix}_time`]: t.clock } : { [`${prefix}_sun`]: t.mode, [`${prefix}_offset`]: t.offset });
    const dates = dr.dateMode === "holiday"
      ? { holiday: dr.holiday, holiday_start_offset: dr.from, holiday_end_offset: dr.to }
      : { start_date: date(dr.start), end_date: date(dr.end) };
    const fields = { effect: dr.effect, ...dates, ...time("on", dr.on), ...time("off", dr.off) };
    if (dr.id !== null) fields.schedule_id = dr.id;
    if (dr.waiting) fields.waiting_id = dr.waiting;
    if (replace) fields.replace = true;
    const pending = this._pendingSchedule(dr);
    this._call(DOMAIN, "set_schedule", fields, { entity_id: this._data.entities.calendar }, dr.id === null ? "Schedule saved." : `Schedule ${dr.id} saved.`, {
      apply: () => {
        this._s.drawer = null;
        if (pending) this._s.saving = [...(this._s.saving || []), pending];
      },
      undo: () => {
        this._s.drawer = dr;
        this._dropSaving(pending);
      },
      after: () => this._dropSaving(pending),
      confirm: true,
    });
  }

  _pendingSchedule(dr) {
    if (dr.waiting) return null;
    let start = dr.start;
    let end = dr.end;
    let holiday = null;
    if (dr.dateMode === "holiday") {
      const rule = this._data.holidays.find((h) => h.key === dr.holiday);
      const [w] = rule ? holidayWindows(rule, dr.from, dr.to, 1) : [];
      if (!w) return null;
      start = [w[1].getMonth() + 1, w[1].getDate()];
      end = [w[2].getMonth() + 1, w[2].getDate()];
      holiday = { key: dr.holiday, start_offset: dr.from, end_offset: dr.to, skips: [] };
    }
    const sun = (t) => (dr.allDay || t.mode === "time" ? null : { event: t.mode, offset: t.offset });
    const clock = (t, allDay) => (dr.allDay ? allDay : t.mode === "time" ? t.clock : null);
    return {
      id: dr.id,
      item: { id: dr.id === null ? `saving-${Date.now()}` : dr.id, effect: dr.effect, start: [...start], end: [...end], on: clock(dr.on, "00:00"), off: clock(dr.off, "23:59"),
        on_sun: sun(dr.on), off_sun: sun(dr.off), all_day: dr.allDay, holiday, saving: true },
    };
  }

  _dropSaving(pending) {
    if (pending) this._s.saving = (this._s.saving || []).filter((p) => p !== pending);
  }

  _shownCalendar() {
    const saving = this._s.saving || [];
    const shown = this._data.calendar.map((c) => (saving.find((p) => p.id === c.id) || { item: c }).item);
    return [...shown, ...saving.filter((p) => p.id === null).map((p) => p.item)];
  }

  _saveDaily(index) {
    const d = this._s.daily[index];
    const time = (prefix, t) => (t.mode === "time" ? { [`${prefix}_time`]: t.clock } : { [`${prefix}_sun`]: t.mode, [`${prefix}_offset`]: t.offset });
    this._call(DOMAIN, "set_daily_schedule", { schedule: index + 1, enabled: d.enabled, effect: d.effect, repeat: d.repeat, ...time("on", d.on), ...time("off", d.off) }, null,
      `Daily schedule ${index + 1} saved.`, { confirm: true, after: () => { this._s.daily[index] = this._dailyDraft(this._data.daily[index]); } });
  }

  async _ledWizardStep(answer) {
    const s = this._s;
    const w = s.led || {};
    const orders = this._data.device.channel_orders;
    const showRed = async (name, next) => {
      const order = orders.find((o) => o.name === name).value;
      if ((await this._ws("led_setup", { channel_order: order }, null)) && (await this._ws("led_test", { show: "red" }, null, { quiet: true }))) s.led = next;
    };
    if (answer === "stop") s.led = null;
    else if (answer === "start") await showRed("RGB", { step: "red" });
    else if (answer === "X") s.led = { step: "chip" };
    else if (w.step === "red") {
      if (await this._ws("led_test", { show: "green" }, null, { quiet: true })) s.led = { step: "green", red: answer };
    } else if (w.step === "green") {
      // Sent as RGB, red lands on the strip's first channel and green on its second, so the two answers spell the strip's own order.
      const name = w.red + answer + "RGB".replace(w.red, "").replace(answer, "");
      if (answer === w.red) s.led = { step: "chip" };
      else await showRed(name, { step: "check", name });
    } else if (w.step === "check") {
      // GBR and BRG are each other's reverse, and which way round the controller reads them is untested.
      const other = { GBR: "BRG", BRG: "GBR" }[w.name];
      if (answer === "yes") {
        if (await this._ws("led_session_end", { keep: true }, `Colour order ${w.name} kept.`, { confirm: true })) s.led = null;
      } else if (other && !w.swapped) await showRed(other, { step: "check", name: other, swapped: true });
      else s.led = { step: "failed" };
    }
    this.render();
  }

  _call(domain, service, data, target, success, options) {
    return this._run(() => this._hass.callService(domain, service, data, target || { entity_id: this._entity }, false), success, options);
  }

  _ws(command, fields, success, options) {
    return this._run(() => this._hass.callWS({ type: `${DOMAIN}/${command}`, entity_id: this._entity, ...fields }), success, options);
  }

  _run(send, success, { reload = true, after = null, quiet = false, apply = null, undo = null, confirm = false } = {}) {
    if (apply) {
      apply();
      this._safeRender();
    }
    const started = Date.now();
    this._inflight = (this._inflight || 0) + 1;
    this._busy = true;
    clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => this._showSync(), SYNC_HINT_DELAY_MS);
    let request;
    try {
      request = Promise.resolve(send());
    } catch (err) {
      request = Promise.reject(err);
    }
    return request.then(
      async () => {
        if (reload) await this._host.reload();
        if (after) after();
        if (success && !quiet && (confirm || Date.now() - started > SLOW_CHANGE_MS)) this._toast(success);
        return true;
      },
      async (err) => {
        if (undo) undo();
        this._toast(err.message || String(err), true);
        await this._host.reload();
        return false;
      },
    ).finally(() => {
      this._inflight -= 1;
      this._busy = this._inflight > 0;
      this._showSync();
      this._safeRender();
    });
  }

  _showSync() {
    const hint = this.shadowRoot && this.shadowRoot.querySelector(".sync");
    if (hint) hint.hidden = !(this._inflight > 0);
  }

  _safeRender() {
    const active = this.shadowRoot.activeElement;
    if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) this._pending = true;
    else this.render();
  }

  _clearToast() {
    clearTimeout(this._toastTimer);
    const box = this.shadowRoot.querySelector(".toast");
    if (box) box.remove();
  }

  _toast(text, error = false, duration = error ? 7000 : 3200) {
    clearTimeout(this._toastTimer);
    let box = this.shadowRoot.querySelector(".toast");
    if (!box) {
      box = document.createElement("div");
      box.setAttribute("role", "status");
      this._pageEl.append(box);
    }
    box.className = error ? "toast error" : "toast";
    box.textContent = text;
    if (duration) this._toastTimer = setTimeout(() => box.remove(), duration);
  }
}

if (!customElements.get("trimlight-panel")) customElements.define("trimlight-panel", TrimlightPanel);
