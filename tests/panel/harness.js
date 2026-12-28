// A simulated Home Assistant, answering like the integration's trimlight_local/state command.
const MODES = ["static", "chase_forward", "chase_backward", "chase_middle_to_out", "chase_out_to_middle", "twinkle_fade", "fade",
  "comet_forward", "comet_backward", "comet_middle_to_out", "comet_out_to_middle", "wave_forward", "wave_backward",
  "wave_middle_to_out", "wave_out_to_middle", "strobe", "solid_fade", "full_strobe", "twinkle", "firework", "inside_out", "dissolve", "juggle"];
const BUILTINS = ["Rainbow Gradual Chase", "Rainbow Comet", "Rainbow Segment", "Rainbow Wave", "Rainbow Meteor", "Rainbow Gradual", "Rainbow Jump", "Rainbow Twinkle", "Rainbow Fade In Out", "Rainbow Rebound", "Red Stacking", "Green Stacking", "Blue Stacking", "Yellow Stacking", "Cyan Stacking", "Purple Stacking", "White Stacking", "Full Color Stack", "Red to Green Stack", "Green to Blue Stack", "Blue to Yellow Stack", "Yellow to Cyan Stack", "Cyan to Purple Stack", "Purple to White Stack", "Red Comet", "Green Comet", "Blue Comet", "Yellow Comet", "Cyan Comet", "Purple Comet", "White Comet", "Red Meteor", "Green Meteor", "Blue Meteor", "Yellow Meteor", "Cyan Meteor", "Purple Meteor", "White Meteor", "Red Wave", "Green Wave", "Blue Wave", "Yellow Wave", "Cyan Wave", "Purple Wave", "White Wave", "Red Green Wave", "Red Blue Wave", "Red Yellow Wave", "Red Cyan Wave", "Red Purple Wave", "Red White Wave", "Green Blue Wave", "Green Yellow Wave", "Green Cyan Wave", "Green Purple Wave", "Green White Wave", "Blue Yellow Wave", "Blue Cyan Wave", "Blue Purple Wave", "Blue White Wave", "Yellow Cyan Wave", "Yellow Purple Wave", "Yellow White Wave", "Cyan Purple Wave", "Cyan White Wave", "Purple White Wave", "Red Dot Pulse", "Green Dot Pulse", "Blue Dot Pulse", "Yellow Dot Pulse", "Cyan Dot Pulse", "Purple Dot Pulse", "White Dot Pulse", "Red Green Blank Pulse", "Green Blue Blank Pulse", "Blue Yellow Blank Pulse", "Yellow Cyan Blank Pulse", "Cyan Purple Blank Pulse", "Purple White Blank Pulse", "Red with Purple Pulse", "Green with Cyan Pulse", "Blue with Yellow Pulse", "Yellow with Blue Pulse", "Cyan with Green Pulse", "Purple with Purple Pulse", "Red Comet Rebound", "Green Comet Rebound", "Blue Comet Rebound", "Yellow Comet Rebound", "Cyan Comet Rebound", "Purple Comet Rebound", "White Comet Rebound", "Red Dot Rebound", "Green Dot Rebound", "Blue Dot Rebound", "Yellow Dot Rebound", "Cyan Dot Rebound", "Purple Dot Rebound", "White Dot Rebound", "Red Segment Rebound", "Green Segment Rebound", "Blue Segment Rebound", "Yellow Segment Rebound", "Cyan Segment Rebound", "Purple Segment Rebound", "White Segment Rebound", "Red Green Gradual Snake", "Red Blue Gradual Snake", "Red Yellow Gradual Snake", "Red Cyan Gradual Snake", "Red Purple Gradual Snake", "Red White Gradual Snake", "Green Blue Gradual Snake", "Green Yellow Gradual Snake", "Green Cyan Gradual Snake", "Green Purple Gradual Snake", "Green White Gradual Snake", "Blue Yellow Gradual Snake", "Blue Cyan Gradual Snake", "Blue Purple Gradual Snake", "Blue White Gradual Snake", "Yellow Cyan Gradual Snake", "Yellow Purple Gradual Snake", "Yellow White Gradual Snake", "Cyan Purple Gradual Snake", "Cyan White Gradual Snake", "Purple White Gradual Snake", "Red White Blank Snake", "Green White Blank Snake", "Blue White Blank Snake", "Yellow White Blank Snake", "Cyan White Blank Snake", "Purple White Blank Snake", "Green Yellow White Snake", "Red Green White Snake", "Red Yellow Snake", "Red White Snake", "Green White Snake", "Red Twinkle", "Green Twinkle", "Blue Twinkle", "Yellow Twinkle", "Cyan Twinkle", "Purple Twinkle", "White Twinkle", "Red Background Twinkle", "Green Background Twinkle", "Blue Background Twinkle", "Yellow Background Twinkle", "Cyan Background Twinkle", "Purple Background Twinkle", "Red White Background Twinkle", "Green White Background Twinkle", "Blue White Background Twinkle", "Yellow White Background Twinkle", "Cyan White Background Twinkle", "Purple White Background Twinkle", "White White Background Twinkle", "Red Breath", "Green Breath", "Blue Breath", "Yellow Breath", "Cyan Breath", "Purple Breath", "White Breath", "Red Yellow Fire", "Red Purple Fire", "Green Yellow Fire", "Green Cyan Fire", "Blue Purple Fire", "Blue Cyan Fire", "Red Strobe", "Green Strobe", "Blue Strobe", "Yellow Strobe", "Cyan Strobe", "Purple Strobe", "White Strobe", "Red Blue White Strobe", "Full Color Strobe"];
const inHours = (hours) => new Date(Date.now() + hours * 3600000).toISOString();
const STATE = {
  version: PAGE_VERSION,
  entities: { light: "light.porch", mode: "select.porch_mode", calendar: "calendar.porch_schedules" },
  switch_state: "off",
  control: { lit: false, by: "schedule", until: null, window: null, windows: [{ start: inHours(3), end: inHours(7), effect: "CHRISTMAS", kind: "calendar" }],
    hold_minutes: 60, hold_choices: [30, 60, 120, 240, null],
    music: { on: false, speaker: null, delay_ms: 0, effect: 0, color: [255, 0, 0], length: 30, sensitivity: 13, status: "off", detail: null, title: null, delay_range: [-1000, 3000] } },
  modes: MODES.map((key) => ({ key, name: key.charAt(0).toUpperCase() + key.slice(1).replaceAll("_", " ") })),
  repeats: ["today_only", "every_day", "weekdays", "weekend"],
  combined_name: "Combined effect",
  limits: { colors: 30, dots: 90, name: 25 },
  effects: [
    { id: 6, name: "CANADA DAY", stored_name: "CANADA DAY", kind: "pattern", mode: "static", speed: 127, brightness: 255, overlay: null, used_by: [],
      colors: [{ color: "#ff0000", dots: 5 }, { color: "#ffffff", dots: 5 }, { color: "#000000", dots: 5 }] },
    { id: 7, name: "HALLOWEEN", stored_name: "HALLOWEEN", kind: "pattern", mode: "chase_forward", speed: 1, brightness: 255, overlay: "lightning",
      used_by: ["calendar schedule 5", "calendar schedule 7"], colors: [{ color: "#ff2600", dots: 5 }, { color: "#7700ff", dots: 5 }, { color: "#7800ff", dots: 5 }] },
    { id: 9, name: "CHRISTMAS", stored_name: "CHRISTMAS", kind: "pattern", mode: "twinkle_fade", speed: 49, brightness: 184, overlay: null, used_by: ["calendar schedule 6"],
      colors: [{ color: "#ff0000", dots: 5 }, { color: "#00ff00", dots: 5 }] },
    { id: 18, name: "Rainbow Wave (saved 18)", stored_name: "Rainbow Wave", kind: "builtin", effect: "Rainbow Wave", length: 30, reverse: false, speed: 100, brightness: 255, overlay: null, used_by: [] },
  ],
  current: { kind: "pattern", mode: "static", speed: 127, brightness: 255, colors: [{ color: "#ff0000", dots: 5 }, { color: "#ffffff", dots: 5 }, { color: "#000000", dots: 5 }] },
  calendar: [
    { id: 6, effect: "CHRISTMAS", start: [12, 1], end: [12, 27], on: "16:22", off: "07:06", on_sun: { event: "sunset", offset: -15 }, off_sun: null },
    { id: 5, effect: "HALLOWEEN", start: [10, 31], end: [10, 31], on: "16:00", off: "00:00", on_sun: null, off_sun: null, sun_stopped: { event: "sunset", date: "2026-11-20" } },
    { id: 4, effect: "Combined effect", start: [6, 19], end: [6, 19], on: "17:30", off: "23:59", on_sun: null, off_sun: null },
    { id: 2, effect: "CANADA DAY", start: [7, 4], end: [7, 4], on: "00:00", off: "23:59", on_sun: null, off_sun: null, all_day: true },
    { id: 10, effect: "CANADA DAY", start: [11, 24], end: [11, 30], on: "16:27", off: "06:51", on_sun: null, off_sun: null, holiday: { key: "thanksgiving", start_offset: -2, end_offset: 4, problem: null, skips: [] } },
  ],
  waiting: [
    { id: "w1", effect: "HALLOWEEN", on: "18:00", off: "23:00", on_sun: null, off_sun: null, next: ["2028-10-17", "2028-10-17"], from: "2027-10-18",
      holiday: { key: "diwali", start_offset: 0, end_offset: 0, problem: null, skips: [{ year: 2027, to: "schedule 7 (HALLOWEEN)" }] } },
  ],
  holidays: [
    { key: "easter", name: "Easter", group: "Christian", dates: { 2025: "2025-04-20", 2026: "2026-04-05", 2027: "2027-03-28", 2028: "2028-04-16", 2029: "2029-04-01" } },
    { key: "thanksgiving", name: "Thanksgiving", group: "US holidays", dates: { 2025: "2025-11-27", 2026: "2026-11-26", 2027: "2027-11-25", 2028: "2028-11-23", 2029: "2029-11-22" } },
    { key: "diwali", name: "Diwali", group: "Hindu, Sikh and Buddhist", dates: { 2025: "2025-10-20", 2026: "2026-11-08", 2027: "2027-10-29", 2028: "2028-10-17", 2029: "2029-11-05" } },
  ],
  daily: [
    { enabled: false, effect: "CANADA DAY", repeat: "today_only", on: "16:25", off: "00:00", on_sun: null, off_sun: null, sun_stopped: { event: "sunrise", date: "2026-11-21" } },
    { enabled: true, effect: "Combined effect", repeat: "weekend", on: "18:00", off: "22:00", on_sun: null, off_sun: null },
  ],
  combined: { effects: ["CHRISTMAS"], interval: 5 },
  sun: { sunrise: "06:40", sunset: "16:45", location_ok: true },
  builtins: BUILTINS,
  favourites: [0],
  music: { effects: ["Full Color Rhythm Spectrum", "Single Color Rhythm Spectrum", "Full Color Rhythm Twinkle", "Single Color Rhythm Twinkle", "Gradient Energy", "Single Color Energy",
    "Gradient Pulse", "Single Color Pulse", "Full Color Ejection Forward", "Single Color Ejection Forward", "Full Color Ejection Backward", "Single Color Ejection Backward",
    "Full Color VuMeter", "Single Color VuMeter", "Independence Day", "Christmas", "HeatBeat", "Party"], source: "aux", color: "#ff0000", length: 70, sensitivity: 13 },
  device: { name: "Porch", host: "192.168.1.50", firmware: "1.11", mcu_version: "0x1042", ic_type: "UCS1903", channel_order: "RGB",
    ic_type_value: 0, channel_order_value: 0, led_session: null, max_port_dot: 2700,
    ic_types: ["UCS1903", "DMX512", "UCS5603"].map((name, value) => ({ value, name })),
    channel_orders: ["RGB", "RBG", "GRB", "GBR", "BRG", "BGR"].map((name, value) => ({ value, name })),
    ports: [{ start: 1, end: 200, enabled: true }, { start: 1, end: 600, enabled: true }, { start: 1, end: 600, enabled: true }, { start: 1, end: 600, enabled: true }], clock: "2026-11-09T19:50", time_sync: "auto" },
};
const LED_KEYS = ["ic_type", "ic_type_value", "channel_order", "channel_order_value", "ports"];
let ledBefore = null;
// Answers the LED commands the way the integration does: a test session that remembers the settings from before it began.
function ledCommand(msg) {
  const device = STATE.device;
  const setup = () => JSON.stringify(LED_KEYS.map((k) => device[k]));
  if (msg.type === "trimlight_local/rename") {
    device.name = msg.name;
    return;
  }
  if (msg.type === "trimlight_local/led_session_end") {
    if (!msg.keep && ledBefore) LED_KEYS.forEach((k, i) => { device[k] = JSON.parse(ledBefore)[i]; });
    device.led_session = null;
    ledBefore = null;
    return;
  }
  if (!ledBefore) ledBefore = setup();
  if (msg.ic_type !== undefined) Object.assign(device, { ic_type_value: msg.ic_type, ic_type: device.ic_types[msg.ic_type].name });
  if (msg.channel_order !== undefined) Object.assign(device, { channel_order_value: msg.channel_order, channel_order: device.channel_orders[msg.channel_order].name });
  if (msg.ports) device.ports = msg.ports;
  device.led_session = { seconds_left: 60, changed: setup() !== ledBefore };
}

// Events as Home Assistant's calendar API returns them for the Trimlight calendar: one per schedule night, plus enabled daily schedules.
function calendarEvents(path) {
  const query = new URLSearchParams(path.split("?")[1]);
  const events = [];
  for (let day = new Date(query.get("start")); day < new Date(query.get("end")); day.setDate(day.getDate() + 1)) {
    const md = [day.getMonth() + 1, day.getDate()];
    const iso = `${day.getFullYear()}-${String(md[0]).padStart(2, "0")}-${String(md[1]).padStart(2, "0")}`;
    for (const s of STATE.calendar) {
      const after = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1]);
      if (after(md, s.start) && after(s.end, md)) {
        events.push({ uid: `${s.id}-${iso}`, summary: s.effect, start: { dateTime: `${iso}T${s.on}:00` }, end: { dateTime: `${iso}T23:59:00` } });
      }
    }
    if ([0, 6].includes(day.getDay())) {
      events.push({ uid: `daily2-${iso}`, summary: "Combined effect (daily)", start: { dateTime: `${iso}T18:00:00` }, end: { dateTime: `${iso}T22:00:00` } });
    }
  }
  return events;
}

const calls = [];
let unreachable = null;
let heldService = null;
let tourSeen = true;
const wsCalls = [];
const fetches = [];
let houseInfo = null;
const stamp = (id) => ({ entity_id: id, state: "on", last_updated: "1", attributes: {} });
const hass = {
  states: {
    "light.porch": { ...stamp("light.porch"), state: "off", attributes: { effect: "CANADA DAY", controller_busy: false, friendly_name: "Porch" } },
    "select.porch_mode": { ...stamp("select.porch_mode"), state: "off" },
    "calendar.porch_schedules": stamp("calendar.porch_schedules"),
    "media_player.kitchen": { ...stamp("media_player.kitchen"), state: "idle", attributes: { friendly_name: "Kitchen" } },
    "media_player.playroom_receiver": { ...stamp("media_player.playroom_receiver"), state: "idle", attributes: { friendly_name: "Playroom Receiver" } },
    "media_player.playroom_receiver_2": { ...stamp("media_player.playroom_receiver_2"), state: "idle", attributes: { friendly_name: "Playroom Receiver" } },
  },
  entities: Object.fromEntries(["light.porch", "select.porch_mode", "calendar.porch_schedules"].map((id) => [id, { entity_id: id, platform: "trimlight_local", device_id: "dev1" }])),
  callWS: async (msg) => {
    if (msg.type === "trimlight_local/backup") {
      wsCalls.push(msg);
      return { format: "trimlight_local backup", version: 1, saved: "2026-12-23T12:00:00", name: "Porch", controller: { effects: [], calendar: [] }, settings: {} };
    }
    if (msg.type === "trimlight_local/restore") {
      wsCalls.push(msg);
      if (!msg.backup.effects && msg.backup.format !== "trimlight_local backup") throw new Error("This file isn't a Trimlight backup");
      if (!msg.preview) STATE.copying = { done: 0, total: 3, step: "Saving Simple" };
      return { name: "Porch", saved: "2026-12-20T09:30:00", settings: true, differences: [{ what: "Saved patterns and effects not on this controller", items: ["Simple", "Nigeria"] }] };
    }
    if (msg.type === "trimlight_local/contents") {
      wsCalls.push(msg);
      if (msg.action === "keep") STATE.contents = null;
      else STATE.copying = { done: 1, total: 30, step: "Saving schedule 3" };
      return {};
    }
    if (msg.type === "trimlight_local/favourites") {
      wsCalls.push(msg);
      return { favourites: msg.favourites };
    }
    if (msg.type === "trimlight_local/waiting_delete") {
      wsCalls.push(msg);
      STATE.waiting = STATE.waiting.filter((w) => w.id !== msg.waiting_id);
      return {};
    }
    if (msg.type === "trimlight_local/hold_for") {
      wsCalls.push(msg);
      const length = msg.length;
      STATE.control.until = msg.until || (length === "forever" ? null : length === "schedule" ? STATE.control.windows[0].start : inHours(length / 60));
      return {};
    }
    if (msg.type === "trimlight_local/house" && msg.entity_id === "light.porch") return houseInfo;
    if (msg.type === "frontend/get_user_data") return { value: tourSeen };
    if (msg.type === "frontend/set_user_data") {
      wsCalls.push(msg);
      return {};
    }
    if (/^trimlight_local\/(hold_minutes|music_follow)$/.test(msg.type)) {
      wsCalls.push(msg);
      if (msg.type === "trimlight_local/music_follow") {
        const { type, entity_id, ...changes } = msg;
        Object.assign(STATE.control.music, changes);
      }
      return {};
    }
    if (/^trimlight_local\/(led_test|led_setup|led_session_end|rename)$/.test(msg.type)) {
      wsCalls.push(msg);
      ledCommand(msg);
      return {};
    }
    if (msg.type !== "trimlight_local/state" || msg.entity_id !== "light.porch") throw new Error(`unexpected ${JSON.stringify(msg)}`);
    if (unreachable) return { unreachable: { ...unreachable }, version: STATE.version };
    return JSON.parse(JSON.stringify(STATE));
  },
  callService: async (domain, service, data, target) => {
    calls.push({ domain, service, data, target });
    if (heldService && heldService.service === service) await new Promise((resolve) => { heldService.release = resolve; });
    // Like the integration: every change made by you starts a hold of the default length, and the schedule takes back over on request.
    if ((domain === "light" && service === "turn_on") || ["show_saved_effect", "show_effect", "show_pattern"].includes(service)) Object.assign(STATE.control, { by: "you", lit: true, until: inHours(1) });
    if (domain === "light" && service === "turn_off") Object.assign(STATE.control, { by: "you", lit: false, until: inHours(1) });
    if (service === "resume_schedule") Object.assign(STATE.control, { by: "schedule", lit: false, until: null });
    if (service === "set_overlay") STATE.effects.find((e) => e.name === data.effect).overlay = data.overlay === "none" ? null : data.overlay;
  },
  fetchWithAuth: async (path, init = {}) => {
    fetches.push({ path, method: init.method || "GET", body: init.body });
    return { ok: true, status: 200, json: async () => ({}) };
  },
  callApi: async (method, path) => {
    if (method !== "GET" || !path.startsWith("calendars/calendar.porch_schedules?")) throw new Error(`unexpected ${method} ${path}`);
    return calendarEvents(path);
  },
  locale: { first_weekday: "sunday" },
};
window.confirm = () => true;

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));
const results = [];
const check = (label, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${label}${ok ? "" : `  ${detail}`}`);
const inside = (root) => ({
  $: (selector) => root.shadowRoot.querySelector(selector),
  $$: (selector) => [...root.shadowRoot.querySelectorAll(selector)],
  button: (text) => [...root.shadowRoot.querySelectorAll("button")].find((b) => b.textContent === text),
});
async function choose(select, value) {
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
}
async function type(input, value) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
}

async function testUnreachable() {
  const went = [];
  const realPush = history.pushState;
  history.pushState = (state, title, url) => went.push(url);
  const setup = "/config/integrations/integration/trimlight_local";
  unreachable = { name: "Porch", host: "192.168.1.50", since: "2026-12-23T20:34:47+00:00", repair: false };
  const page = makePage();
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const card = $(".unreachable");
  const go = (key) => $$('[data-act="go"]').find((b) => b.dataset.key === key);
  const touch = async (stamp) => {
    page.hass = { ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], last_updated: stamp } } };
    await tick();
    await tick();
  };
  check("unreachable: the page says Home Assistant can't reach the controller, where it's trying, and what to do", !!card
    && /^Home Assistant can't reach the Trimlight controller/.test(card.textContent) && /It's trying Porch at 192\.168\.1\.50, and hasn't had an answer since /.test(card.textContent)
    && /If the controller's address changed, or it was replaced with a new one, change the address\./.test(card.textContent) && $$(".tabs button").length === 0, card ? card.textContent : $(".content").textContent);
  check("unreachable: before the repair exists, Change the address opens the integration and says to use Reconfigure", !!go(setup) && go(setup).classList.contains("primary")
    && !go("/config/repairs") && /Use ⋮, then Reconfigure\./.test(card.textContent));
  go(setup).click();
  await tick();
  check("unreachable: Change the address goes to the integration's page", went.at(-1) === setup, JSON.stringify(went));

  unreachable = { ...unreachable, repair: true };
  await touch("unreachable-2");
  check("unreachable: once there's a repair, Fix it in Repairs comes first", !!go("/config/repairs") && go("/config/repairs").classList.contains("primary") && !!go(setup) && !go(setup).classList.contains("primary"));
  go("/config/repairs").click();
  await tick();
  check("unreachable: Fix it in Repairs goes to Repairs", went.at(-1) === "/config/repairs", JSON.stringify(went));

  unreachable = null;
  Object.assign(STATE, { reachable: false, unreachable_since: "2026-12-23T20:34:47+00:00", repair: false, contents: null, copying: null, copy_error: null });
  await touch("unreachable-3");
  const line = $(".contents-note");
  check("unreachable: when it stops answering while the page is open, the page keeps what it last read and says so above it", !!line && $$(".tabs button").length > 0
    && /^Home Assistant can't reach the controller at \S+ since /.test(line.textContent.trim()) && /What's shown here is what it last read\./.test(line.textContent) && !!go(setup), line ? line.textContent : "none");

  Object.assign(STATE, { reachable: true, unreachable_since: null });
  await touch("unreachable-4");
  check("unreachable: the line goes when it answers again", !$(".contents-note"));
  $$('[data-act="tab"]').find((b) => b.dataset.key === "device").click();
  await tick();
  const facts = $(".address-row");
  check("unreachable: Device has Change the address next to the address, saying it's set in the integration with Reconfigure", !!facts && !!facts.querySelector(`[data-key="${setup}"]`)
    && /The address is set in the integration, in Home Assistant's settings: use ⋮, then Reconfigure\./.test(facts.textContent), facts ? facts.textContent : "none");
  history.pushState = realPush;
  page.parentNode.removeChild(page);
}

function makePage() {
  const page = document.createElement("trimlight-panel");
  const narrow = location.hash.endsWith("-narrow");
  const dark = location.hash.includes("-dark");
  document.body.className = dark ? "dark" : "light";
  hass.themes = { darkMode: dark };
  page.narrow = narrow;
  // Headless Chrome will not make its window narrower than about 500 px, so a phone-sized width is set on the container instead.
  if (narrow) document.getElementById("page").style.width = "390px";
  document.getElementById("page").append(page);
  page.hass = hass;
  return page;
}

async function testPage() {
  const page = makePage();
  await tick();
  const { $, $$ } = inside(page);
  const act = (name, key) => $$(`[data-act="${name}"]`).find((b) => key === undefined || b.dataset.key === String(key));
  const tab = async (key) => { act("tab", key).click(); await tick(); };
  const last = () => calls.at(-1);
  const bannerText = () => ($(".banner .b-text .muted") || {}).textContent || "";
  const title = () => ($(".editor-head h1") || {}).textContent || "";
  // Month view opens on the current month; this steps forward to the month holding the day.
  const day = async (key) => {
    if (act("view", "month").getAttribute("aria-pressed") !== "true") { act("view", "month").click(); await tick(); }
    const find = () => $$('.month [data-act="day"]').find((d) => d.dataset.key === key && !d.classList.contains("out"));
    for (let i = 0; i < 13 && !find(); i++) { $$('[data-act="step"]').find((b) => b.dataset.step === "1").click(); await tick(); }
    find().click();
    await tick();
  };

  check("page: six tabs in the order Live, Schedule, Scenes, Effects, Music, Device", $$('[role="tab"]').map((t) => t.textContent).join() === "Live,Schedule,Scenes,Effects,Music,Device", $$('[role="tab"]').map((t) => t.textContent).join());
  check("page: opens on Live, with the preview", $('[data-act="tab"][aria-selected="true"]').dataset.key === "live" && !!$(".stage"));
  const withLight = (state, stamp) => ({ ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], state, last_updated: stamp } } });
  check("page: the top says the lights are on schedule, and what comes next",
    $(".banner strong").textContent === "Schedule is running." && $(".preview-card h1").textContent === "Lights off" && /^Next on (today|tomorrow) at .*CHRISTMAS/.test(bannerText()), $(".banner").textContent);
  check("page: Off, Manual and Schedule, with Schedule pressed, and no Turn off, Keep or Change how long",
    act("mode-schedule").getAttribute("aria-pressed") === "true" && act("mode-on").getAttribute("aria-pressed") === "false" && act("mode-off").getAttribute("aria-pressed") === "false"
    && !act("power") && !act("keep") && !act("change-time"));
  check("page: the preview is dark while off", $$(".stage .led").length > 0 && $$(".stage .led").every((d) => !d.style.background), $$(".stage .led").map((d) => d.style.background).join());
  check("page: no walkthrough for someone who has seen it", !$(".tour"));

  // Scenes: the saved patterns and effects
  await tab("scenes");
  check("scenes: nothing is open when the page opens, and every saved pattern is listed", $$('[data-act="open"]').map((b) => b.dataset.key).sort().join() === "6,7,9,new" && !!act("open-effect", 18) && !$(".editor-grid"),
    $$('[data-act="open"]').map((b) => b.dataset.key).join());
  check("scenes: no play buttons, and no Try on the lights", !act("show-saved") && !act("play-draft") && !$('[data-in="try"]'));
  const plain = STATE.current;
  STATE.current = { ...plain, colors: [{ color: "#ff0000", dots: 5 }, { color: "#ff3300", dots: 5 }] };
  Object.assign(STATE.control, { lit: true, window: { effect: "CHRISTMAS", effect_id: 9, end: inHours(2), all_day: false } });
  page.hass = withLight("on", "unsaved-1");
  await tick();
  await tick();
  check("scenes: while a schedule lights the roof, no unsaved pattern is listed", !act("open", "current") && page._liveSource().name === "CHRISTMAS", page._liveSource().name);
  Object.assign(STATE.control, { by: "you", until: inHours(1), window: null });
  page.hass = withLight("on", "unsaved-2");
  await tick();
  await tick();
  check("scenes: when Manual shows a pattern that matches no saved one, it is listed as unsaved", !!act("open", "current"));
  act("open", "current").click();
  await tick();
  Object.assign(STATE.control, { by: "schedule", until: null, lit: false });
  page.hass = withLight("off", "unsaved-3");
  await tick();
  await tick();
  check("scenes: with the lights off what was copied stays open as a new scene", title() === "New scene" && $$(".tile").length === 2, title());
  act("close-editor").click();
  await tick();
  check("scenes: and the unsaved pattern is gone from the list", !act("open", "current"));
  STATE.current = plain;
  act("open", "new").click();
  await tick();
  act("close-editor").click();
  await tick();
  const quiet = calls.length;
  act("open", 7).click();
  await tick();
  check("scenes: picking a scene while on schedule only opens it", calls.length === quiet && !$(".chooser") && title() === "HALLOWEEN"
    && $$(".editor-grid .note").some((n) => n.textContent.includes("Select Show on lights or Manual")), JSON.stringify(calls.slice(quiet)));
  check("scenes: HALLOWEEN opens with its name, animation and colours", $('[data-in="name"]').value === "HALLOWEEN"
    && $$('[data-act="anim"]').find((b) => b.getAttribute("aria-pressed") === "true").dataset.key === "chase_forward" && $$(".tile").length === 3);
  check("scenes: overlay shows lightning, delete is blocked", act("overlay", "lightning").getAttribute("aria-pressed") === "true" && act("delete-pattern").disabled);
  act("mode-on").click();
  await tick();
  const offered = $$(".chooser .opt").map((o) => o.dataset.key).join();
  check("page: Manual asks how long for the pick, with nothing chosen for you", $(".chooser h2").textContent === "Turn on HALLOWEEN for how long?" && offered === "30,60,120,240,schedule,forever" && !$('.chooser .opt[aria-current="true"]'), offered);
  act("choose", "60").click();
  await tick();
  await tick();
  check("page: choosing 1 hour shows the pick from the controller's memory, then sets how long",
    JSON.stringify(calls.slice(quiet).map((c) => [c.service, c.data])) === JSON.stringify([["show_saved_effect", { effect_id: 7 }]])
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: 60 }), JSON.stringify([calls.slice(quiet), wsCalls.at(-1)]));
  page.hass = withLight("on", "on1");
  await tick();
  check("page: Manual counts down, and says what happens after", act("mode-on").getAttribute("aria-pressed") === "true" && /^(59:\d\d|1:00:00) left$/.test($(".banner .left").textContent.trim()) && bannerText().includes("then your schedule"),
    `${$(".banner").textContent}`);
  const before = calls.length;
  act("overlay", "snow").click();
  check("scenes: Snowflake shows as chosen at once", act("overlay", "snow").getAttribute("aria-pressed") === "true");
  await tick();
  await tick();
  check("scenes: Snowflake is saved, then the effect plays so it can be seen",
    JSON.stringify(calls.slice(before).map((c) => [c.service, c.data])) === JSON.stringify([["set_overlay", { effect: "HALLOWEEN", overlay: "snow" }], ["show_saved_effect", { effect_id: 7 }]]),
    JSON.stringify(calls.slice(before)));
  act("overlay", "snow").click();
  await tick();
  await tick();
  check("scenes: selecting it again takes it off", JSON.stringify(calls.at(-1).data) === JSON.stringify({ effect: "HALLOWEEN", overlay: "none" }) && act("overlay", "snow").getAttribute("aria-pressed") === "false", JSON.stringify(calls.at(-1)));
  act("pick", "").click();
  await tick();
  check("scenes: the no-colour swatch leaves LEDs unlit", $$(".tile")[0].querySelector(".sw.unlit") !== null);
  $('[data-act="move"][data-step="1"]').click();
  await tick();
  check("scenes: move right swaps colours", $$(".tile")[1].querySelector(".sw.unlit") !== null);
  await new Promise((resolve) => setTimeout(resolve, 800));
  check("scenes: in Manual, edits show on the lights and keep the time",
    JSON.stringify(last().data) === JSON.stringify({ mode: "chase_forward", colors: ["#7700ff", "none", "#7800ff"], dots: [5, 5, 5], speed: 1, brightness: 255 })
    && !!wsCalls.at(-1).until && !!$(".live-chip"), JSON.stringify([last(), wsCalls.at(-1)]));
  const name = $('[data-in="name"]');
  name.value = "Spooky";
  name.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 800));
  check("scenes: a new name offers Save as new and Rename", act("save-pattern").textContent.trim() === "Save as new" && !act("rename-pattern").disabled);
  act("save-pattern").click();
  await tick();
  check("scenes: Save as new saves under the new name", last().service === "save_effect" && last().data.name === "Spooky" && last().data.colors[1] === "none", JSON.stringify(last()));
  const centre = (el, dx = 0) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 + dx, y: r.top + r.height / 2 }; };
  const drag = async (from, onto, dx = 0) => {
    const a = centre(from);
    const b = centre(onto, dx);
    const at = (x, y) => ({ bubbles: true, composed: true, clientX: x, clientY: y, pointerType: "mouse", button: 0, pointerId: 1 });
    from.dispatchEvent(new PointerEvent("pointerdown", at(a.x, a.y)));
    window.dispatchEvent(new PointerEvent("pointermove", at(a.x + 12, a.y)));
    window.dispatchEvent(new PointerEvent("pointermove", at(b.x, b.y)));
    window.dispatchEvent(new PointerEvent("pointerup", at(b.x, b.y)));
    await tick();
  };
  const titles = () => $$(".tile .sw").map((sw) => sw.title).join("|");
  await drag($$(".tile .sw")[2], $$(".tile")[0], -$$(".tile")[0].getBoundingClientRect().width / 4);
  check("scenes: dragging the third colour before the first moves it there", titles() === "#7800ff|#7700ff|No colour: these LEDs stay unlit" && $$(".tile")[0].classList.contains("sel") && !$(".drag-ghost"), titles());
  await drag(act("pick", "#00ff00"), $$(".tile")[2]);
  check("scenes: dragging a palette colour onto a colour changes it", titles() === "#7800ff|#7700ff|#00ff00" && $$(".tile")[2].classList.contains("sel"), titles());
  act("select", 1).click();
  await tick();
  check("scenes: a click after dragging still works", $$(".tile")[1].classList.contains("sel"));
  await new Promise((resolve) => setTimeout(resolve, 800));
  act("close-editor").click();
  await tick();
  const onAlready = calls.length;
  act("open", 6).click();
  await tick();
  await tick();
  check("scenes: in Manual, picking shows at once without asking, and keeps the time",
    !$(".chooser") && JSON.stringify(calls.slice(onAlready).map((c) => [c.service, c.data])) === JSON.stringify([["show_saved_effect", { effect_id: 6 }]]) && !!wsCalls.at(-1).until,
    JSON.stringify([calls.slice(onAlready), wsCalls.at(-1)]));
  act("mode-schedule").click();
  check("page: Schedule hands back at once", $(".banner strong").textContent === "Schedule is running." && act("mode-schedule").getAttribute("aria-pressed") === "true", $(".banner").textContent);
  await tick();
  check("page: Schedule calls its service", last().service === "resume_schedule" && last().domain === "trimlight_local", JSON.stringify(last()));
  page.hass = hass;
  await tick();

  // Effects
  await tab("effects");
  check("effects: all 180 are listed", $(".count-line").textContent.startsWith("180 effects"), $(".count-line").textContent);
  act("motion", "Snake").click();
  await tick();
  check("effects: the Snake filter narrows the list", $$(".fx").length > 10 && $$(".fx").every((f) => f.querySelector(".name").textContent.includes("Snake")), $$(".fx").length);
  act("motion", "All").click();
  await tick();
  const search = $('[data-in="fx-query"]');
  search.value = "rainbow wave";
  search.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  check("effects: search finds Rainbow Wave", $$(".fx").length === 1 && $(".fx .name").textContent === "Rainbow Wave");
  const fxQuiet = calls.length;
  $(".fx").click();
  await tick();
  check("effects: tapping a card while on schedule only picks it", calls.length === fxQuiet && $(".fx").getAttribute("aria-pressed") === "true" && $(".hint").textContent.includes("select Show on lights or Manual"), JSON.stringify(calls.slice(fxQuiet)));
  act("mode-on").click();
  await tick();
  check("effects: Manual starts with the picked effect", $(".chooser h2").textContent === "Turn on Rainbow Wave for how long?", $(".chooser h2") && $(".chooser h2").textContent);
  act("choose", "forever").click();
  await tick();
  await tick();
  check("effects: it shows with its settings, until you change it",
    JSON.stringify(calls.at(-1)) === JSON.stringify({ domain: "trimlight_local", service: "show_effect", data: { effect: "Rainbow Wave", speed: 100, length: 30, reverse: false, brightness: 255 }, target: { entity_id: "light.porch" } })
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: "forever" })
    && $(".banner strong").textContent === "Manual." && bannerText() === "Your schedules are paused until you select Schedule.", JSON.stringify([calls.at(-1), wsCalls.at(-1), $(".banner").textContent]));
  act("favourite", 3).click();
  await tick();
  check("effects: the star saves favourites in Home Assistant", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/favourites", entity_id: "light.porch", favourites: [0, 3] }), JSON.stringify(wsCalls.at(-1)));
  act("save-effect").click();
  await tick();
  await tick();
  check("effects: Save shows the effect, then saves it by name", calls.at(-2).service === "show_effect" && last().service === "save_effect" && last().data.name === "Rainbow Wave", JSON.stringify(calls.slice(-2)));
  page.hass = withLight("on", "fx-on");
  await tick();
  const outside = document.createElement("a");
  outside.href = "/config";
  outside.textContent = "Settings";
  document.body.append(outside);
  const here = location.href;
  const stopLeaving = (ev) => ev.preventDefault();
  document.addEventListener("click", stopLeaving, true);
  outside.click();
  document.removeEventListener("click", stopLeaving, true);
  outside.remove();
  await tick();
  check("page: leaving while still in Manual after switching from Schedule asks first", location.href === here && $(".chooser h2").textContent === "Your lights are still on"
    && $(".chooser").textContent.includes("Leave them on"), $(".chooser h2") && $(".chooser h2").textContent);
  act("leave-stay").click();
  await tick();
  check("page: Stay here keeps you on the page", !$(".chooser"));
  page.remove();
  document.getElementById("page").append(page);
  await tick();
  check("page: coming back in Manual opens what is still on", $('[data-act="tab"][aria-selected="true"]').dataset.key === "scenes" && title() === "CANADA DAY",
    `${$('[data-act="tab"][aria-selected="true"]').dataset.key} ${title()}`);
  const openedWhileOn = makePage();
  openedWhileOn.hass = withLight("on", "opened-while-on");
  await tick();
  await tick();
  check("page: opening the page in Manual shows the pattern that is on, on Live",
    inside(openedWhileOn).$('[data-act="tab"][aria-selected="true"]').dataset.key === "live" && inside(openedWhileOn).$(".preview-card h1").textContent === "CANADA DAY",
    inside(openedWhileOn).$(".preview-card h1").textContent);
  openedWhileOn.remove();
  act("mode-schedule").click();
  await tick();
  await tab("effects");
  act("save-effect").click();
  await tick();
  await tick();
  await tick();
  check("effects: saving while on schedule hands the lights back afterwards", JSON.stringify(calls.slice(-3).map((c) => c.service)) === JSON.stringify(["show_effect", "save_effect", "resume_schedule"]), JSON.stringify(calls.slice(-3)));
  page.hass = hass;
  await tick();

  // Music
  await tab("music");
  check("music: 18 effects and the AUX source", $$(".mx").length === 18 && $(".music-layout").textContent.includes("Your controller is set up this way"));
  check("music: two sources, AUX chosen, nothing marked as coming", $$('[data-act="music-source"]').length === 2 && !$(".music-layout .badge") && act("music-source", "aux").getAttribute("aria-pressed") === "true");
  const withBusy = (busy, stamp) => ({ ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], last_updated: stamp, attributes: { ...hass.states["light.porch"].attributes, controller_busy: busy } } } });
  page.hass = withBusy(true, "busy");
  await tick();
  check("page: a busy controller explains the wait", !!$(".banner .busy-note") && $(".banner .busy-note").textContent.includes("up to 30 seconds") && $(".banner .busy-note").textContent.includes("Trimlight app"), $(".banner").textContent);
  page.hass = withBusy(false, "free");
  await tick();
  check("page: the warning goes once the controller is free", !$(".banner .busy-note"));
  page.hass = hass;
  await tick();
  act("music", 7).click();
  await tick();
  check("music: a single-colour effect enables the colour", !$('[data-in="music-colour"]').disabled);
  act("start-music").click();
  await tick();
  check("music: Start sends the effect and settings",
    JSON.stringify(last().data) === JSON.stringify({ effect: "Single Color Pulse", length: 70, sensitivity: 13, color: [255, 0, 0] }), JSON.stringify(last()));
  act("music-source", "ha").click();
  await tick();
  check("music: Home Assistant music asks for a speaker first", !!$('[data-in="follow-speaker"]') && [...$('[data-in="follow-speaker"]').options].some((o) => o.value === "media_player.kitchen" && o.textContent === "Kitchen") && act("follow", "on").disabled && $(".follow-status").textContent === "Pick the speaker that plays your music.");
  check("music: speakers with the same name are told apart", [...$('[data-in="follow-speaker"]').options].map((o) => o.textContent).filter((t) => t.startsWith("Playroom")).join("|") === "Playroom Receiver (media_player.playroom_receiver)|Playroom Receiver (media_player.playroom_receiver_2)",
    [...$('[data-in="follow-speaker"]').options].map((o) => o.textContent).join("|"));
  await choose($('[data-in="follow-speaker"]'), "media_player.kitchen");
  check("music: picking a speaker saves it", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/music_follow", entity_id: "light.porch", speaker: "media_player.kitchen" }), JSON.stringify(wsCalls.at(-1)));
  STATE.control.music.speaker = "media_player.kitchen";
  act("follow", "on").click();
  await tick();
  check("music: Follow music sends the effect, its settings and on", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/music_follow", entity_id: "light.porch", length: 70, sensitivity: 13, color: [255, 0, 0], effect: 7, on: true }), JSON.stringify(wsCalls.at(-1)));
  STATE.control.music = { ...STATE.control.music, on: true, status: "following", title: "Jingle Bells" };
  STATE.control.by = "music";
  page.hass = { ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], last_updated: "music" } } };
  await tick();
  await tick();
  check("music: it says what it follows, and the top too", $(".follow-status").textContent === "Following Kitchen: Jingle Bells." && bannerText().startsWith("Following the music on Kitchen") && !!act("follow", "off"), $(".follow-status").textContent + " | " + bannerText());
  STATE.control.music = { ...STATE.control.music, on: false, status: "off", title: null };
  Object.assign(STATE.control, { by: "you", until: inHours(1) });
  page.hass = hass;
  await tick();

  // Schedules
  await tab("schedule");
  check("schedules: opens on the year view, a row for each schedule, waiting ones too", act("view", "year").getAttribute("aria-pressed") === "true" && $$(".gantt-row:not(.head)").length === 6, $$(".gantt-row:not(.head)").length);
  const pausedBox = $$(".warn-box").find((b) => b.textContent.includes("Schedules are paused"));
  check("schedules: says they are paused by your change, with a way back", !!pausedBox && pausedBox.textContent.includes("take over again at") && !!pausedBox.querySelector('[data-act="resume"]'), pausedBox ? pausedBox.textContent : "none");
  const christmasBar = $$('.gantt .span[data-key="6"]');
  check("schedules: Dec 1-27 is a bar coloured like CHRISTMAS", christmasBar.length === 1 && christmasBar[0].style.background === "rgb(255, 0, 0)" && Math.abs(parseFloat(christmasBar[0].style.left) - (334 / 365) * 100) < 0.2,
    christmasBar.map((b) => b.getAttribute("style")).join());
  await day("12-10");
  let drawer = $(".drawer");
  check("schedules: a day with a schedule opens it", drawer && drawer.querySelector("h2").textContent === "Schedule 6");
  check("schedules: its sunset time opens as sunset - 15", act("time-mode", "on") && $$('[data-act="time-mode"][data-key="on"]').find((b) => b.getAttribute("aria-pressed") === "true").dataset.mode === "sunset" && $('[data-in="offset"][data-key="on"]').value === "-15");
  check("schedules: a sunset time doesn't show what it comes to", !drawer.querySelector(".hint") && !drawer.textContent.includes("today "), drawer.textContent.slice(0, 300));
  check("schedules: a sunset time says Home Assistant moves it every day", [...drawer.querySelectorAll(".note")].some((n) => n.textContent.includes("Home Assistant updates this time every day")));
  check("schedules: no Time, Sunset or Sunrise icons", $$('[data-act="time-mode"]').every((b) => !b.querySelector("svg")));
  act("save-schedule").click();
  await tick();
  check("schedules: Save sends the schedule with its sun time",
    JSON.stringify(last()) === JSON.stringify({ domain: "trimlight_local", service: "set_schedule",
      data: { effect: "CHRISTMAS", start_date: "2000-12-01", end_date: "2000-12-27", on_sun: "sunset", on_offset: -15, off_time: "07:06", schedule_id: 6 }, target: { entity_id: "calendar.porch_schedules" } }), JSON.stringify(last()));
  await day("3-15");
  drawer = $(".drawer");
  check("schedules: a free day starts a new schedule there", drawer.querySelector("h2").textContent === "New schedule" && $('[data-in="drawer-month"][data-key="start"]').value === "3" && $('[data-in="drawer-day"][data-key="start"]').value === "15");
  check("schedules: the editor has no note about built-in effects", !drawer.textContent.includes("Built-in effects"));
  const labels = [...drawer.querySelectorAll(".label")].map((l) => l.textContent);
  check("schedules: the editor asks for the dates before the effect", labels.indexOf("Dates") >= 0 && labels.indexOf("Dates") < labels.indexOf("Effect"), labels.join("|"));
  const offClock = $('[data-in="clock"][data-key="off"]');
  check("schedules: a new schedule ends at midnight", !!offClock && offClock.value === "00:00", offClock ? offClock.value : "no off time");
  check("schedules: free dates save straight away", !$(".drawer .date-clash") && !act("save-schedule").disabled);
  await choose($('[data-in="drawer-month"][data-key="end"]'), "12");
  await type($('[data-in="drawer-day"][data-key="end"]'), "5");
  check("schedules: dates that run into other schedules show nothing in the editor, and Save stays on", !$(".drawer .date-clash") && !$(".drawer .clash") && !act("save-schedule").disabled,
    $(".drawer").textContent.slice(0, 200));
  const callsBeforeReplace = calls.length;
  act("save-schedule").click();
  await tick();
  let sheet = $(".replace-sheet");
  check("schedules: Save then asks first, saying what happens to each schedule in the way", !!sheet && calls.length === callsBeforeReplace
    && sheet.querySelector("h2").textContent === "Overwrite 5 schedules?" && /Your change will overwrite these 5 schedules, because Trimlight only supports one schedule per day:/.test(sheet.textContent)
    && /CHRISTMAS \(Dec 1 – Dec 27\) becomes Dec 6 – Dec 27\./.test(sheet.textContent) && /CANADA DAY \(Jul 4\) is deleted\./.test(sheet.textContent)
    && /CANADA DAY \(Nov 24 – Nov 30\) follows Thanksgiving\. It skips \d{4} and lights again the next year its nights are free\./.test(sheet.textContent)
    && /about 2 minutes/.test(sheet.textContent), sheet ? sheet.textContent : "no dialog");
  act("choose-cancel").click();
  await tick();
  check("schedules: Cancel goes back to the editor without saving", !$(".replace-sheet") && !!$(".drawer") && calls.length === callsBeforeReplace);
  await choose($('[data-in="drawer-month"][data-key="start"]'), "12");
  await type($('[data-in="drawer-day"][data-key="start"]'), "20");
  await type($('[data-in="drawer-day"][data-key="end"]'), "22");
  act("save-schedule").click();
  await tick();
  sheet = $(".replace-sheet");
  check("schedules: dates in the middle of a schedule split it in two", !!sheet && sheet.querySelector("h2").textContent === "Overwrite 1 schedule?" && /Your change will overwrite this schedule,/.test(sheet.textContent) && act("replace-go").textContent === "Overwrite"
    && /CHRISTMAS \(Dec 1 – Dec 27\) becomes Dec 1 – Dec 19 and Dec 23 – Dec 27\./.test(sheet.textContent) && /about 45 seconds/.test(sheet.textContent), sheet ? sheet.textContent : "no dialog");
  act("replace-go").click();
  await tick();
  check("schedules: Overwrite saves with replace on", !$(".replace-sheet") && last().service === "set_schedule" && last().data.replace === true
    && last().data.start_date === "2000-12-20" && last().data.end_date === "2000-12-22", JSON.stringify(last()));
  await tick();
  await tick();
  await day("3-15");
  heldService = { service: "set_schedule" };
  act("save-schedule").click();
  await tick();
  act("view", "list").click();
  await tick();
  const saving = $(".list button.saving");
  check("schedules: a saved schedule is listed at once, marked Saving", !!saving && saving.querySelector("b").textContent === "Mar 15" && saving.lastElementChild.textContent === "Saving…" && saving.disabled,
    saving ? saving.textContent : "none");
  heldService.release();
  heldService = null;
  await tick();
  await tick();
  await tick();
  check("schedules: once the controller confirms, the Saving mark goes", !$(".list button.saving"));
  act("view", "year").click();
  await tick();
  const diwaliRow = $$(".gantt-row").find((r) => (r.querySelector(".who b") || {}).textContent === "Diwali");
  check("schedules: the year view shows a waiting holiday schedule at its next nights, dashed", !!diwaliRow && !!diwaliRow.querySelector(".span.waiting")
    && /next in 2028/.test(diwaliRow.querySelector(".who small").textContent), diwaliRow ? diwaliRow.textContent : $$(".gantt-row .who b").map((b) => b.textContent).join("|"));
  check("schedules: the new schedule starts at sunset and ends at midnight", JSON.stringify(last().data) === JSON.stringify({ effect: "CANADA DAY", start_date: "2000-03-15", end_date: "2000-03-15", on_sun: "sunset", on_offset: 0, off_time: "00:00" }), JSON.stringify(last()));
  act("view", "month").click();
  await tick();
  check("schedules: the month view has a week grid", $$(".month .week").length >= 4);
  act("view", "list").click();
  await tick();
  const rows = $$(".list button:not(.waiting)");
  check("schedules: the list leads with the holiday, or the dates when there is none", rows.map((r) => r.querySelector("b").textContent).join("|") === "Jun 19|Jul 4|Oct 31|Thanksgiving|Dec 1 – Dec 27"
    && rows[3].querySelector("small").textContent === "Nov 24 – Nov 30", rows.map((r) => r.querySelector("b").textContent).join("|"));
  check("schedules: the list shows times, All day, and the effect", rows[4].querySelector(".mono").textContent === "Sunset − 15 min – 07:06" && rows[1].querySelector(".mono").textContent === "All day"
    && rows[1].children[3].textContent === "CANADA DAY" && rows[1].lastElementChild.textContent === "", rows.map((r) => r.querySelector(".mono").textContent).join("|"));
  rows[1].click();
  await tick();
  check("schedules: an all-day schedule opens with All day on and no times", act("all-day").getAttribute("aria-checked") === "true" && !act("time-mode", "on"));
  act("save-schedule").click();
  await tick();
  check("schedules: All day saves as 00:00 to 23:59, the way the phone app stores it", JSON.stringify(last().data) === JSON.stringify({ effect: "CANADA DAY", start_date: "2000-07-04", end_date: "2000-07-04", on_time: "00:00", off_time: "23:59", schedule_id: 2 }), JSON.stringify(last().data));
  $('.list [data-act="edit"][data-key="4"]').click();
  await tick();
  check("schedules: other schedules open with All day off and their times", act("all-day").getAttribute("aria-checked") === "false" && !!act("time-mode", "on"));
  act("all-day").click();
  await tick();
  check("schedules: turning All day on hides the times", act("all-day").getAttribute("aria-checked") === "true" && !act("time-mode", "on"));
  act("close-drawer").click();
  await tick();

  // Holidays
  const held = $(".list button.waiting");
  check("holidays: the waiting schedule leads with its holiday", held.querySelector("b").textContent === "Diwali", held.querySelector("b").textContent);
  check("holidays: the waiting Diwali schedule says when it lights and when it goes back on",
    held.lastElementChild.textContent === "Follows Diwali, skips 2027. Next on Tue Oct 17, 2028; on the controller from Oct 18, 2027" && !held.querySelector("small"), held.lastElementChild.textContent);
  held.click();
  await tick();
  check("holidays: it opens as a waiting schedule following Diwali", $(".drawer h2").textContent === "Waiting schedule" && $('[data-in="drawer-holiday"]').value === "diwali"
    && act("date-mode", "holiday").getAttribute("aria-pressed") === "true" && act("delete-schedule") !== undefined);
  act("save-schedule").click();
  check("holidays: Save closes the editor at once", !$(".drawer"));
  await tick();
  check("holidays: saving it replaces the waiting one", JSON.stringify(last().data) === JSON.stringify({ effect: "HALLOWEEN", holiday: "diwali", holiday_start_offset: 0, holiday_end_offset: 0, on_time: "18:00", off_time: "23:00", waiting_id: "w1" }),
    JSON.stringify(last().data));
  $(".list button.waiting").click();
  await tick();
  act("delete-schedule").click();
  await tick();
  check("holidays: Delete removes the waiting schedule", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/waiting_delete", entity_id: "light.porch", waiting_id: "w1" }) && !$(".list button.waiting"),
    JSON.stringify(wsCalls.at(-1)));
  const thanksgivingWeek = $$(".list button").find((b) => b.dataset.key === "10");
  check("holidays: schedule 10 is listed as Thanksgiving, with its dates", thanksgivingWeek.querySelector("b").textContent === "Thanksgiving" && thanksgivingWeek.querySelector("small").textContent === "Nov 24 – Nov 30", thanksgivingWeek.textContent);
  thanksgivingWeek.click();
  await tick();
  const years = () => $$(".drawer .years li").map((li) => li.textContent.trim());
  const offsetIn = (key) => $(`[data-in="drawer-hoff"][data-key="${key}"]`);
  check("holidays: it opens following Thanksgiving, from 2 days before to 4 after", act("date-mode", "holiday").getAttribute("aria-pressed") === "true"
    && $('[data-in="drawer-holiday"]').value === "thanksgiving" && offsetIn("from").value === "-2" && offsetIn("to").value === "4");
  check("holidays: the preview names the days and lists coming years", years()[0] === "2 days before to 4 days after Thanksgiving:" && years().includes("2027Tue Nov 23 – Mon Nov 29") && years().length === 4, years().join(" | "));
  await type(offsetIn("to"), "6");
  check("holidays: running into December shows CHRISTMAS keeps its nights", years().some((y) => y.endsWith("skipped: schedule 6 (CHRISTMAS) keeps those nights")) && $(".drawer .years .clash") !== null, years().join(" | "));
  await type(offsetIn("from"), "7");
  check("holidays: a first night after the last can't be saved", act("save-schedule").disabled && years()[0].includes("can't come before"), years().join(" | "));
  await type(offsetIn("from"), "-2");
  await type(offsetIn("to"), "4");
  STATE.calendar.find((x) => x.id === 10).holiday.problem = "Thanksgiving 2027 would overlap schedule 6, so this schedule stays on its old dates.";
  act("save-schedule").click();
  await tick();
  check("holidays: Save sends the holiday and its days instead of dates",
    JSON.stringify(last().data) === JSON.stringify({ effect: "CANADA DAY", holiday: "thanksgiving", holiday_start_offset: -2, holiday_end_offset: 4, on_time: "16:27", off_time: "06:51", schedule_id: 10 }), JSON.stringify(last().data));
  check("holidays: a schedule that couldn't move is flagged", $$(".warn-box b").some((b) => b.textContent === "Schedule 10 didn't move."));
  STATE.calendar.find((x) => x.id === 10).holiday.problem = null;
  act("new-schedule").click();
  await tick();
  check("holidays: a new schedule starts with dates, not a holiday", act("date-mode", "fixed").getAttribute("aria-pressed") === "true" && !$('[data-in="drawer-holiday"]'));
  act("date-mode", "holiday").click();
  await tick();
  check("holidays: Follow a holiday picks one", ["easter", "thanksgiving", "diwali"].includes($('[data-in="drawer-holiday"]').value));
  await choose($('[data-in="drawer-holiday"]'), "easter");
  check("holidays: picking Easter previews its dates", years().includes("2027Sun Mar 28"), years().join(" | "));
  act("save-schedule").click();
  await tick();
  check("holidays: a new holiday schedule sends no dates",
    JSON.stringify(last().data) === JSON.stringify({ effect: "CANADA DAY", holiday: "easter", holiday_start_offset: 0, holiday_end_offset: 0, on_sun: "sunset", on_offset: 0, off_time: "00:00" }), JSON.stringify(last().data));
  act("view", "month").click();
  await tick();
  const thisMonth = new Date();
  const shown = $(".month").closest(".card").querySelector("h2").textContent;
  const [shownName, shownYear] = shown.split(" ");
  for (let n = (2027 - Number(shownYear)) * 12 + 10 - MONTH_NAMES.indexOf(shownName); n > 0; n--) {
    $$('[data-act="step"]').find((b) => b.dataset.step === "1").click();
    await tick();
  }
  const bars = $$('.month .bars button[data-key="10"]').map((b) => b.style.gridColumn);
  check("holidays: November 2027 shows that year's Thanksgiving week, Tue 23 to Mon 29", JSON.stringify(bars) === JSON.stringify(["3 / 8", "1 / 3"]), JSON.stringify(bars) + " " + thisMonth.toDateString());
  act("view", "year").click();
  await tick();

  await tab("schedule");
  act("view", "list").click();
  await tick();
  $('.list [data-act="edit"][data-key="5"]').click();
  await tick();
  const stopped = $(".drawer .warn-box");
  check("schedules: a schedule that stopped following sunset says so, and how to fix it", !!stopped && stopped.textContent.includes("No longer follows sunset") && stopped.textContent.includes("detected Nov 20")
    && stopped.textContent.includes("select Sunset and save"), stopped && stopped.textContent);
  act("close-drawer").click();
  await tick();
  act("view", "list").click();
  await tick();
  const halloween = $('.list [data-act="edit"][data-key="5"]');
  check("schedules: an off time of 00:00 shows as Midnight", !!halloween && halloween.textContent.includes("16:00 – Midnight"), halloween && halloween.textContent);
  act("view", "year").click();
  await tick();

  // Daily schedules, on the Schedule tab
  check("daily: both are listed, closed", $$(".daily-row").length === 2 && !$(".daily-edit"));
  act("daily-open", 0).click();
  await tick();
  check("daily: opening one shows its editor, Save starts disabled", $$(".daily-edit").length === 1 && act("daily-save", 0).disabled);
  check("daily: a schedule that stopped following sunrise says so", $(".daily-edit .warn-box").textContent.includes("No longer follows sunrise")
    && $(".daily-edit .warn-box").textContent.includes("detected Nov 21"), $(".daily-edit").textContent.slice(0, 200));
  act("daily-enabled", 0).click();
  await tick();
  $$('[data-act="time-mode"][data-key="daily0on"]').find((b) => b.dataset.mode === "sunset").click();
  await tick();
  act("daily-save", 0).click();
  await tick();
  check("daily: Save sends the schedule with a sunset time",
    JSON.stringify(last().data) === JSON.stringify({ schedule: 1, enabled: true, effect: "CANADA DAY", repeat: "today_only", on_sun: "sunset", on_offset: 0, off_time: "00:00" }), JSON.stringify(last()));
  act("view", "month").click();
  await tick();
  const dailyBar = $(".month .bars button.daily");
  check("daily: an enabled daily schedule shows in the month and opens its editor", !!dailyBar && dailyBar.dataset.act === "daily-open" && dailyBar.dataset.key === "1");
  act("view", "year").click();
  await tick();

  // Combined effect, on the Schedule tab
  const combinedCard = $$(".card").find((c) => c.querySelector(".combo"));
  check("combined: shows its effect and users", $$(".combo .item").length === 1 && [...combinedCard.querySelectorAll(".note")].some((n) => n.textContent.includes("the Jun 19 schedule")));
  const pick = $('[data-in="combined-pick"]');
  pick.value = "HALLOWEEN";
  act("combined-add").click();
  await tick();
  act("combined-up", 1).click();
  await tick();
  const interval = $('[data-in="combined-interval"]');
  interval.value = "7";
  interval.dispatchEvent(new Event("input", { bubbles: true }));
  act("combined-save").click();
  await tick();
  check("combined: Save sends the order and interval", JSON.stringify(last().data) === JSON.stringify({ effects: ["HALLOWEEN", "CHRISTMAS"], interval: 7 }), JSON.stringify(last()));

  // Device
  await tab("device");
  const facts = () => Object.fromEntries($$(".facts dt").map((dt) => [dt.textContent, dt.nextElementSibling.textContent]));
  check("device: shows the integration version", facts()["Integration version"] === PAGE_VERSION && !act("reload-page"), JSON.stringify(facts()));
  STATE.version = "9.9.9";
  page.hass = withLight("off", "newer-version");
  await tick();
  await tick();
  const newer = $$(".warn-box").find((b) => b.textContent.includes("Version 9.9.9 is installed."));
  check("device: a page older than the installed version says to reload it", !!newer && newer.textContent.includes(`This page is still version ${PAGE_VERSION}.`) && !!act("reload-page"), newer ? newer.textContent : "none");
  STATE.version = PAGE_VERSION;
  page.hass = withLight("off", "same-version");
  await tick();
  await tick();
  const pressed = (name) => $$(`[data-act="${name}"]`).filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent.trim()).join();
  const lastWs = () => wsCalls.at(-1);
  const sent = (n) => JSON.stringify(wsCalls.slice(-n).map(({ type, entity_id, ...rest }) => [type.split("/")[1], rest]));
  act("mode-off").click();
  await tick();
  await tick();
  check("page: Off turns the lights off until Manual or Schedule", JSON.stringify(last()) === JSON.stringify({ domain: "light", service: "turn_off", data: {}, target: { entity_id: "light.porch" } })
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: "forever" })
    && $(".banner strong").textContent === "Lights are off." && bannerText() === "The lights stay off and your schedules are paused until you select Manual or Schedule."
    && act("mode-off").getAttribute("aria-pressed") === "true", JSON.stringify([last(), wsCalls.at(-1), $(".banner").textContent]));
  const offCalls = calls.length;
  act("mode-off").click();
  await tick();
  check("page: Off again changes nothing", calls.length === offCalls);
  act("mode-schedule").click();
  await tick();
  check("page: Schedule hands the lights back to the schedule", last().service === "resume_schedule" && $(".banner strong").textContent === "Schedule is running.", JSON.stringify(last()));
  check("device: shows the firmware, chip, colour order and four ports", $(".facts").textContent.includes("1.11") && pressed("led-chip") === "UCS1903" && pressed("led-order") === "RGB"
    && $$(".ports tbody tr").length === 4 && $('[data-in="port-end"][data-key="0"]').value === "200", `${pressed("led-chip")} ${pressed("led-order")}`);
  check("device: no test banner before a test", !$(".session"));
  act("led-test", "red").click();
  await tick();
  check("device: a test colour shows red and a Done banner", sent(1) === '[["led_test",{"show":"red"}]]' && $(".session b").textContent === "Showing a test" && act("led-end", "undo").textContent === "Done", sent(1));
  act("led-chip", 1).click();
  await tick();
  check("device: tapping a chip type tries it with Keep and Undo", sent(1) === '[["led_setup",{"ic_type":1}]]' && pressed("led-chip") === "DMX512" && $(".session b").textContent === "Trying new LED settings"
    && act("led-end", "keep") && $(".countdown").textContent === "60", sent(1));
  act("led-end", "undo").click();
  await tick();
  check("device: Undo ends the test and the old chip type is back", sent(1) === '[["led_session_end",{"keep":false}]]' && pressed("led-chip") === "UCS1903" && !$(".session"), sent(1));

  act("led-wizard", "start").click();
  await tick();
  check("device: finding the order starts from RGB and shows red", sent(2) === '[["led_setup",{"channel_order":0}],["led_test",{"show":"red"}]]' && $(".wizard p").textContent.startsWith("1 of 2"), sent(2));
  act("led-wizard", "G").click();
  await tick();
  check("device: then it shows green", sent(1) === '[["led_test",{"show":"green"}]]' && $(".wizard p").textContent.startsWith("2 of 2"), sent(1));
  act("led-wizard", "B").click();
  await tick();
  check("device: red seen as green and green as blue tries GBR", sent(2) === '[["led_setup",{"channel_order":3}],["led_test",{"show":"red"}]]' && $(".wizard b").textContent === "GBR" && pressed("led-order") === "GBR", sent(2));
  act("led-wizard", "no").click();
  await tick();
  check("device: if red is still wrong it tries BRG", sent(2) === '[["led_setup",{"channel_order":4}],["led_test",{"show":"red"}]]' && $(".wizard b").textContent === "BRG", sent(2));
  act("led-wizard", "yes").click();
  await tick();
  check("device: Yes keeps it and closes the questions", sent(1) === '[["led_session_end",{"keep":true}]]' && pressed("led-order") === "BRG" && !$(".wizard") && !$(".session"), sent(1));
  act("led-wizard", "start").click();
  await tick();
  act("led-wizard", "X").click();
  await tick();
  check("device: Something else points at the chip type", $(".wizard p").textContent.includes("chip type is probably wrong"));
  act("led-end", "undo").click();
  await tick();
  check("device: undoing the test closes the questions and puts BRG back", !$(".wizard") && pressed("led-order") === "BRG");

  const portInput = (field, i) => $(`[data-in="port-${field}"][data-key="${i}"]`);
  check("device: Try starts disabled", act("ports-try").disabled && act("ports-revert").disabled);
  await type(portInput("end", 1), "450");
  check("device: a new last dot updates the count and enables Try", $$(".ports .count")[1].textContent === "450" && !act("ports-try").disabled);
  await type(portInput("start", 1), "500");
  check("device: a first dot after the last one is refused", $$(".ports tbody tr")[1].classList.contains("bad") && act("ports-try").disabled && $$(".ports .count")[1].textContent === "–");
  await type(portInput("start", 1), "1");
  portInput("on", 2).click();
  await tick();
  act("ports-try").click();
  await tick();
  check("device: Try sends all four ports", sent(1) === JSON.stringify([["led_setup", { ports: [{ start: 1, end: 200, enabled: true }, { start: 1, end: 450, enabled: true }, { start: 1, end: 600, enabled: false }, { start: 1, end: 600, enabled: true }] }]])
    && $(".session b").textContent === "Trying new LED settings" && act("ports-try").disabled, sent(1));
  act("led-end", "keep").click();
  await tick();
  check("device: Keep keeps the ports", sent(1) === '[["led_session_end",{"keep":true}]]' && portInput("end", 1).value === "450" && !portInput("on", 2).checked, sent(1));

  check("device: changes last 1 hour by default, with the usual choices", pressed("hold") === "1 hour" && $$('[data-act="hold"]').map((b) => b.textContent.trim()).join() === "30 minutes,1 hour,2 hours,4 hours,Until changed", pressed("hold"));
  act("hold", "keep").click();
  check("device: Until changed is chosen at once", pressed("hold") === "Until changed", pressed("hold"));
  await tick();
  check("device: the choice is sent to Home Assistant", sent(1) === '[["hold_minutes",{"minutes":null}]]', sent(1));
  const nameInput = $('[data-in="ctl-name"]');
  check("device: the name shows with Rename disabled", nameInput.value === "Porch" && act("rename-controller").disabled);
  await type(nameInput, "Roof/line");
  check("device: a name with a slash is refused", act("rename-controller").disabled);
  await type(nameInput, "Roofline ");
  act("rename-controller").click();
  await tick();
  check("device: Rename sends the trimmed name", sent(1) === '[["rename",{"name":"Roofline"}]]' && $('[data-in="ctl-name"]').value === "Roofline" && act("rename-controller").disabled, sent(1));

  // Help and the walkthrough
  act("more").click();
  await tick();
  check("menu: More options has Help, Device settings and the integration", !!act("help") && !!$('.more-menu [data-act="tab"][data-key="device"]') && !!$('.more-menu a[href="/config/integrations/integration/trimlight_local"]'));
  act("help").click();
  await tick();
  check("help: Help opens from the menu", $(".chooser .help h2").textContent === "Help" && !$(".more-menu") && $(".chooser .help").textContent.includes("Off, Manual and Schedule") && $(".chooser .help").textContent.includes("Where settings are stored"));
  act("tour").click();
  await tick();
  check("help: Start walkthrough starts it", !$(".chooser") && $(".tour h2").textContent === "Preview" && $(".tour .count").textContent === "1 of 5", $(".tour") && $(".tour").textContent);
  act("tour-next").click();
  await tick();
  check("help: the second step is Status", $(".tour h2").textContent === "Status", $(".tour h2").textContent);
  act("tour-end").click();
  await tick();
  check("help: Skip ends it and remembers that for this user", !$(".tour") && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "frontend/set_user_data", key: "trimlight_local_tour", value: true }), JSON.stringify(wsCalls.at(-1)));
  page.remove();
  tourSeen = false;
  const fresh = makePage();
  await new Promise((resolve) => setTimeout(resolve, 600));
  check("help: someone new gets the walkthrough by themselves", !!fresh.shadowRoot.querySelector(".tour"));
  fresh.remove();
}

async function testHaControls() {
  customElements.define("ha-selector", class extends HTMLElement {});
  tourSeen = true;
  const page = makePage();
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const act = (name, key) => $$(`[data-act="${name}"]`).find((b) => key === undefined || b.dataset.key === String(key));
  act("tab", "schedule").click();
  await tick();
  act("view", "list").click();
  await tick();
  $('.list [data-act="edit"][data-key="6"]').click();
  await tick();
  const node = (kind, key) => $(`ha-selector[data-ha="${kind}"][data-key="${key}"]`);
  check("ha controls: dates, the sunset offset and the clock time use Home Assistant's controls",
    $$("ha-selector[data-ha]").map((n) => `${n.dataset.ha}:${n.dataset.key}`).join() === "date:start,date:end,offset:on,time:off" && !$('[data-in="clock"]') && !$('[data-in="offset"]'),
    $$("ha-selector[data-ha]").map((n) => `${n.dataset.ha}:${n.dataset.key}`).join());
  check("ha controls: each gets its selector and value", node("offset", "on").selector.duration.mode === "offset" && node("offset", "on").value.minutes === -15
    && node("offset", "on").label === "Offset" && node("offset", "on").helper === "Up to 4 hours before or after sunset."
    && node("time", "off").selector.time.no_second === true && node("time", "off").value === "07:06" && /^\d{4}-12-01$/.test(node("date", "start").value) && !!node("date", "start").hass,
    JSON.stringify([node("offset", "on").value, node("time", "off").value, node("date", "start").value]));
  const change = (n, value) => n.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  change(node("offset", "on"), { hours: 0, minutes: -20 });
  change(node("time", "off"), "07:30");
  change(node("date", "start"), "2026-12-03");
  act("save-schedule").click();
  await tick();
  const data = calls.at(-1).data;
  check("ha controls: Save sends what was picked", data.on_sun === "sunset" && data.on_offset === -20 && data.off_time === "07:30" && data.start_date === "2000-12-03" && data.end_date === "2000-12-27", JSON.stringify(data));
  act("tab", "schedule").click();
  await tick();
  act("daily-open", 0).click();
  await tick();
  check("ha controls: the daily schedules use them too", !!$('ha-selector[data-ha="time"][data-key="daily0on"]') && !$('[data-in="clock"]'));
  act("tab", "music").click();
  await tick();
  act("music-source", "ha").click();
  await tick();
  const speaker = $('ha-selector[data-ha="speaker"]');
  check("ha controls: the speaker uses Home Assistant's entity picker for media players", !!speaker && speaker.selector.entity.filter.domain === "media_player" && speaker.required === false && !$('[data-in="follow-speaker"]'));
  const asked = wsCalls.length;
  change(speaker, "media_player.kitchen");
  await tick();
  check("ha controls: picking a speaker there saves it", wsCalls.length === asked + 1 && wsCalls.at(-1).speaker === "media_player.kitchen", JSON.stringify(wsCalls.slice(asked)));
  page.remove();
}

async function testEntities() {
  const page = makePage();
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const opened = [];
  page.addEventListener("hass-more-info", (ev) => opened.push(ev.detail.entityId));
  for (const tab of ["live", "device"]) {
    $(`[data-act="tab"][data-key="${tab}"]`).click();
    await tick();
    const rows = $$('.entity[data-act="more-info"]');
    const light = rows.find((r) => r.dataset.key === "light.porch");
    if (light) light.click();
    check(`entities: on ${tab === "live" ? "Live" : "Device"}, each entity opens Home Assistant's details for it`, rows.length >= 3 && rows.every((r) => r.tagName === "BUTTON") && opened.at(-1) === "light.porch",
      `${rows.length} rows, opened ${JSON.stringify(opened)}`);
  }
}

async function testLive() {
  const kept = JSON.parse(JSON.stringify(STATE.control));
  Object.assign(STATE.control, { by: "schedule", lit: true, until: null, window: { effect: "CHRISTMAS", effect_id: 9, end: inHours(2), all_day: false } });
  const page = makePage();
  page.hass = { ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], state: "on", last_updated: "live-1" } } };
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const act = (name, key) => $$(`[data-act="${name}"]`).find((b) => key === undefined || b.dataset.key === String(key));
  const heading = () => $(".preview-card h1").textContent;
  const stateLine = () => $(".preview-card .muted").textContent;
  const sliders = () => $$('.controls-card input[type="range"]');
  const manualButton = () => $('.lock-cover [data-act="mode-on"]');
  const cover = () => $(".lock-cover");
  check("live: on Schedule it shows what the schedule shows, under a cover that says why it can't be changed",
    heading() === "CHRISTMAS" && /from the schedule/.test(stateLine()) && sliders().every((x) => x.disabled) && $$('.controls-card [data-act="overlay"]').every((b) => b.disabled)
    && cover().querySelector("b").textContent === "Your schedule is running the lights" && /switch to Manual\. Your schedule takes over again/.test(cover().textContent)
    && !act("apply") && manualButton().textContent === "Switch to Manual",
    cover() ? cover().textContent : "no cover");
  const cardBox = $(".controls-card").getBoundingClientRect();
  const coverBox = cover().getBoundingClientRect();
  check("live: the cover lies over the whole card", Math.abs(cardBox.top - coverBox.top) <= 1 && Math.abs(cardBox.bottom - coverBox.bottom) <= 1 && Math.abs(cardBox.width - coverBox.width) <= 2,
    `${JSON.stringify(cardBox)} ${JSON.stringify(coverBox)}`);
  manualButton().click();
  await tick();
  check("live: Switch to Manual asks how long", $(".sheet h2").textContent === "Switch to Manual for how long?", $(".sheet h2") ? $(".sheet h2").textContent : "no question");
  const beforeManual = calls.length;
  act("choose", "60").click();
  await tick();
  await tick();
  check("live: Switch to Manual keeps the schedule's scene on, now in Manual, and the cover goes",
    calls.slice(beforeManual).some((x) => x.service === "show_saved_effect" && x.data.effect_id === 9) && heading() === "CHRISTMAS" && /set by hand/.test(stateLine()) && !cover() && !sliders()[0].disabled,
    `${JSON.stringify(calls.slice(beforeManual))} ${heading()} ${stateLine()}`);
  act("mode-schedule").click();
  await tick();
  await tick();
  STATE.control.window = { effect: "CHRISTMAS", effect_id: 9, end: inHours(2), all_day: false };
  STATE.control.lit = true;
  page.hass = { ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], state: "on", last_updated: "live-2" } } };
  await tick();
  await tick();
  const sent = calls.length;
  act("scene", 7).click();
  await tick();
  check("live: a scene on Schedule asks how long first, and the preview stays on what the lights show",
    $(".sheet h2").textContent === "Show HALLOWEEN for how long?" && calls.length === sent && heading() === "CHRISTMAS", `${$(".sheet h2") ? $(".sheet h2").textContent : "no question"} ${heading()}`);
  act("choose", "60").click();
  await tick();
  await tick();
  check("live: choosing how long shows the scene on the lights", calls.slice(sent).some((x) => x.service === "show_saved_effect" && x.data.effect_id === 7) && heading() === "HALLOWEEN" && /set by hand/.test(stateLine()),
    `${JSON.stringify(calls.slice(sent))} ${heading()} ${stateLine()}`);
  check("live: in Manual the controls work, with no cover", !sliders()[0].disabled && !cover());
  const beforeSlide = calls.length;
  await type(sliders()[0], "100");
  await new Promise((resolve) => setTimeout(resolve, 800));
  const slid = calls.slice(beforeSlide).find((x) => x.service === "show_pattern");
  check("live: in Manual, moving brightness changes the lights, and the scene keeps its name", !!slid && slid.data.brightness === 100 && heading() === "HALLOWEEN",
    `${JSON.stringify(calls.slice(beforeSlide))} ${heading()}`);
  act("tab", "scenes").click();
  await tick();
  act("open", 7).click();
  await tick();
  await tick();
  const fromScenes = calls.at(-1);
  act("tab", "live").click();
  await tick();
  check("live: after a scene is shown from the Scenes tab, Live shows that scene's own brightness again, not the earlier change",
    fromScenes.service === "show_saved_effect" && fromScenes.data.effect_id === 7 && heading() === "HALLOWEEN" && sliders()[0].value !== "100",
    `${JSON.stringify(fromScenes)} ${heading()} ${sliders()[0].value}`);
  act("scene", 9).click();
  await tick();
  await tick();
  check("live: in Manual a scene shows straight away", !$(".sheet") && calls.at(-1).service === "show_saved_effect" && calls.at(-1).data.effect_id === 9 && heading() === "CHRISTMAS",
    `${JSON.stringify(calls.at(-1))} ${heading()}`);
  act("mode-schedule").click();
  await tick();
  await tick();
  check("live: back on Schedule, it shows what the schedule shows again", heading() === "CHRISTMAS" && /from the schedule/.test(stateLine()) && sliders()[0].disabled && !!cover(), `${heading()} ${stateLine()}`);
  const listStyle = getComputedStyle($(".entity-list"));
  check("live: the entity list stops at 250 pixels and scrolls past that", listStyle.maxHeight === "250px" && listStyle.overflowY === "auto", `${listStyle.maxHeight} ${listStyle.overflowY}`);
  STATE.control = kept;
}

async function testAnimations() {
  const page = makePage();
  page.hass = hass;
  await tick();
  await tick();
  const { $$ } = inside(page);
  $$('[data-act="tab"]').find((b) => b.dataset.key === "scenes").click();
  await tick();
  $$('[data-act="open"]').find((b) => b.dataset.key === "new").click();
  await tick();
  page._s.playing = false;
  Object.assign(page._s.draft, { speed: 255, brightness: 255, colors: [{ color: "#ff0000", dots: 3 }, { color: "#00ff00", dots: 3 }, { color: "#0000ff", dots: 3 }] });
  const frame = (mode, t) => {
    page._s.draft.mode = mode;
    page._t = t;
    page._paintedKey = null;
    page._paintStage();
    return $$(".stage .led").map((d) => `${d.style.background}|${d.style.opacity}`);
  };
  const times = [0, 17, 33, 61, 97, 150, 230];
  const looks = MODES.map((mode) => times.map((t) => frame(mode, t).join(",")).join("/"));
  check("animation: each of the 23 pattern modes moves differently", MODES.length === 23 && new Set(looks).size === 23,
    MODES.filter((m, k) => looks.indexOf(looks[k]) !== k).join());
  const nextStep = (mode) => {
    const first = frame(mode, 10);
    let t = 10;
    while (frame(mode, t).join() === first.join() && t < 300) t += 0.1;
    return [first, frame(mode, t)];
  };
  const [f1, f2] = nextStep("chase_forward");
  check("animation: Chase forward moves the pattern one light towards the end", f2.slice(1).join() === f1.slice(0, -1).join());
  const [b1, b2] = nextStep("chase_backward");
  check("animation: Chase backward moves it one light towards the start", b2.slice(0, -1).join() === b1.slice(1).join());
  check("animation: middle to out and out to middle turn round every pattern length, so every two lengths are a mirror image",
    ["chase_middle_to_out", "comet_middle_to_out", "wave_out_to_middle"].every((mode) => {
      const f = frame(mode, 23);
      return f.slice(0, 18).join() === f.slice(0, 18).reverse().join() && f.slice(18, 36).join() === f.slice(0, 18).join() && f.slice(0, 9).join() !== f.slice(9, 18).join();
    }));
  const stepTime = (speed) => {
    page._s.draft.speed = speed;
    const changeAfter = (t) => { const now = frame("chase_forward", t).join(); while (frame("chase_forward", t).join() === now && t < 300) t += 0.02; return t; };
    const t1 = changeAfter(10);
    return (changeAfter(t1) - t1) / 10;
  };
  const [fastStep, slowStep] = [stepTime(255), stepTime(0)];
  page._s.draft.speed = 255;
  check("animation: Chase steps one light about every 0.12 s at full speed and 0.25 s at the lowest, as filmed",
    Math.abs(fastStep - 0.123) < 0.01 && Math.abs(slowStep - 0.253) < 0.015, `${fastStep} ${slowStep}`);
  const insideAt = (step) => frame("inside_out", (step + 0.5) * 1.23).map((x) => x.split("|")[0]);
  const [allRed, firstGreen] = [insideAt(4), insideAt(5)];
  const greenAt = firstGreen.map((x, i) => (x.startsWith("rgb(0, 255, 0)") ? i % 9 : -1)).filter((x) => x >= 0);
  check("animation: Inside out keeps the pattern in place and grows each colour from the middle of its blocks until it covers the string",
    allRed.every((x) => x.startsWith("rgb(255, 0, 0)")) && greenAt.length >= 10 && greenAt.every((x) => x === 4 || x === 5)
      && firstGreen.filter((x) => x.startsWith("rgb(255, 0, 0)")).length === 56 - greenAt.length, greenAt.join());
  const juggling = Array.from({ length: 200 }, (_, k) => frame("juggle", k));
  const groups = juggling.map((f) => ["255, 0, 0", "0, 255, 0", "0, 0, 255"].map((c) => f.map((x, i) => (x.startsWith(`rgb(${c})`) ? i : -1)).filter((i) => i >= 0)));
  const atEnd = (c) => juggling.map((_, t) => t).filter((t) => groups[t][c].some((i) => i >= 54) && !groups[t - 1]?.[c].some((i) => i >= 54));
  const [redEnds, greenEnds] = [atEnd(0), atEnd(1)];
  check("animation: Juggle swings one short group of lights per colour along the string and back, each colour at its own pace",
    groups.every((g) => g.every((lit) => lit.length <= 3 && (lit.length === 0 || lit.at(-1) - lit[0] <= 2))) && redEnds.length >= 2 && greenEnds.length >= 2
      && redEnds[1] - redEnds[0] > greenEnds[1] - greenEnds[0] + 3, `${redEnds} / ${greenEnds}`);
  const dissolving = Array.from({ length: 160 }, (_, k) => frame("dissolve", k * 0.5).map((x) => x.split("|")[0]));
  const whole = dissolving.map((f) => (f.every((x) => x === f[0]) ? f[0] : null));
  const wholeOrder = whole.filter((x, k) => x && x !== whole[k - 1]).map((x) => ({ "rgb(255, 0, 0)": "R", "rgb(0, 255, 0)": "G", "rgb(0, 0, 255)": "B" })[x] || "?").join("");
  const patchy = dissolving.filter((f, k) => !whole[k]).map((f) => { const runs = f.filter((x, i) => x !== f[i - 1]).length; return f.length / runs; });
  check("animation: Dissolve turns the whole string into each colour in turn, the next colour spreading in patches",
    /RGB|GBR|BRG/.test(wholeOrder) && patchy.length > 20 && patchy.reduce((a, b) => a + b, 0) / patchy.length >= 4, `${wholeOrder} ${patchy.length}`);
  const twinkling = Array.from({ length: 300 }, (_, k) => frame("twinkle", k * 2));
  const twinkleLevels = twinkling.flat().map((x) => Number(x.split("|")[1]) || 0);
  const twinkleLitShare = twinkleLevels.filter((v) => v > 0.5).length / twinkleLevels.length;
  const twinkleFading = twinkleLevels.filter((v) => v > 0.1 && v < 0.9).length / twinkleLevels.length;
  const coloursSeen = Array.from({ length: 56 }, (_, i) => new Set(twinkling.map((f) => f[i].split("|")[0]).filter((c) => /^rgb\((255, 0, 0|0, 255, 0|0, 0, 255)\)$/.test(c))).size);
  check("animation: Twinkle fades lights slowly in and out at random, about half lit at a time, each taking different colours over a minute",
    twinkleLitShare > 0.4 && twinkleLitShare < 0.65 && twinkleFading > 0.1 && coloursSeen.every((c) => c >= 2), `${twinkleLitShare.toFixed(2)} ${twinkleFading.toFixed(2)} ${Math.min(...coloursSeen)}`);
  const fades = Array.from({ length: 121 }, (_, k) => Math.max(...frame("fade", k).map((x) => Number(x.split("|")[1]) || 0)));
  check("animation: Fade dims the lights all the way to dark and back up", Math.min(...fades) === 0 && Math.max(...fades) >= 0.9, fades.join());
  check("animation: Static stands still", frame("static", 0).join() === frame("static", 77).join());
  const twinkles = Array.from({ length: 40 }, (_, k) => frame("twinkle_fade", k * 10));
  const offShare = twinkles.flat().filter((x) => x.startsWith("|")).length / twinkles.flat().length;
  const blended = twinkles.flat().some((x) => { const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(x); return m && [m[1], m[2], m[3]].filter((v) => Number(v) > 60).length >= 2; });
  check("animation: Twinkle fade blinks lights fully off and on, about a third off at a time, while colours blend into each other",
    offShare > 0.2 && offShare < 0.5 && blended && twinkles[0].some((_, i) => twinkles.some((f) => f[i].startsWith("|")) && twinkles.some((f) => f[i].endsWith("|1"))), `${offShare} ${blended}`);
  const bursts = Array.from({ length: 100 }, (_, k) => frame("firework", k));
  const litShare = bursts.flat().filter((x) => !x.startsWith("|")).length / bursts.flat().length;
  const flashThenColour = bursts[0].some((_, i) => bursts.some((f, k) => f[i].startsWith("rgb(255, 255, 255)")
    && bursts.slice(k + 1, k + 6).some((g) => /^rgb\((255, 0, 0|0, 255, 0|0, 0, 255)\)/.test(g[i]))));
  check("animation: Firework flashes white, then the burst takes a colour and fades out in sparks", flashThenColour && litShare > 0.15 && litShare < 0.55,
    `${litShare} ${flashThenColour}`);
  $$('[data-act="anim"]').find((b) => b.dataset.key === "full_strobe").click();
  await tick();
  const flashSwitch = () => $$('[data-act="real-flash"]')[0];
  const flashNote = () => $$(".flash-note")[0];
  const strobeRun = () => {
    const states = Array.from({ length: 100 }, (_, k) => frame("full_strobe", k * 0.1))
      .map((f) => (!f.every((x) => x === f[0]) ? "mixed" : f[0].startsWith("|") ? "." : f[0].split("|")[0]));
    return { states, flashes: states.filter((x, k) => x !== "." && (k === 0 || states[k - 1] === ".")).length };
  };
  const slow = strobeRun();
  check("animation: by default the preview slows a strobe to 3 flashes a second and says why, with a switch for the real speed",
    !!flashSwitch() && flashSwitch().getAttribute("aria-checked") === "false" && !flashNote().hidden && /seizures/.test(flashNote().textContent) && slow.flashes <= 3,
    `${flashSwitch() ? flashSwitch().getAttribute("aria-checked") : "no switch"} ${slow.flashes}`);
  flashSwitch().click();
  await tick();
  const real = strobeRun();
  check("animation: with Real flash speed on, Full strobe flashes the whole string in one colour about 12 times a second, changing colour every few flashes",
    flashNote().hidden && !real.states.includes("mixed") && real.flashes >= 11 && real.flashes <= 15 && new Set(real.states.filter((x) => x !== ".")).size >= 2,
    `${real.flashes} ${[...new Set(real.states)].join(" ")}`);
  $$('[data-act="anim"]').find((b) => b.dataset.key === "static").click();
  await tick();
  check("animation: the flash speed switch only shows for strobes", !flashSwitch() && !flashNote());
  const comet = frame("comet_forward", 23).map((x) => { const [c, o] = x.split("|"); return { c, o: Number(o) }; });
  const fullComet = Math.max(...comet.map((x) => x.o));
  const backs = comet.map((x, i) => (x.o < fullComet ? i : -1)).filter((i) => i >= 0 && i < comet.length - 2);
  check("animation: Comet forward lights each colour fully except its last light, which trails behind dimmer",
    backs.length >= 5 && backs.every((i) => [1, 2].every((d) => comet[i + d].c === comet[i].c && comet[i + d].o === fullComet)), JSON.stringify(comet.slice(0, 9)));
  const solids = Array.from({ length: 121 }, (_, k) => frame("solid_fade", k));
  const solidColours = new Set(solids.map((f) => f[0].split("|")[0]).filter(Boolean));
  check("animation: Solid fade lights the whole string in one colour, fading out to dark before the next colour",
    solids.every((f) => f.every((x) => x === f[0])) && solids[0][0].startsWith("rgb(255, 0, 0)") && solidColours.size >= 2 && solids.some((f) => f[0].startsWith("|")),
    [...solidColours].join(" "));
}

async function testSceneMatch() {
  const page = makePage();
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const act = (name, key) => $$(`[data-act="${name}"]`).find((b) => key === undefined || b.dataset.key === String(key));
  const year = new Date().getFullYear();
  const dates = (month, day) => Object.fromEntries([0, 1, 2, 3].map((n) => [year + n, `${year + n}-${month}-${day}`]));
  page._data.holidays = [...page._data.holidays,
    { key: "christmas_eve", name: "Christmas Eve", group: "US holidays", dates: dates("12", "24") },
    { key: "halloween", name: "Halloween", group: "US holidays", dates: dates("10", "31") },
    { key: "canada_day", name: "Canada Day", group: "Other days", dates: dates("07", "01") }];
  act("tab", "schedule").click();
  await tick();
  act("new-schedule").click();
  await tick();
  act("date-mode", "holiday").click();
  await tick();
  const effect = () => $('[data-in="drawer-effect"]').value;
  await choose($('[data-in="drawer-holiday"]'), "halloween");
  check("schedule match: choosing a holiday picks the scene with its name", effect() === "HALLOWEEN", effect());
  await choose($('[data-in="drawer-holiday"]'), "christmas_eve");
  check("schedule match: a scene named after part of the holiday counts too", effect() === "CHRISTMAS", effect());
  await choose($('[data-in="drawer-holiday"]'), "easter");
  check("schedule match: a holiday without a scene leaves the effect as it is", effect() === "CHRISTMAS", effect());
  await choose($('[data-in="drawer-effect"]'), "HALLOWEEN");
  await choose($('[data-in="drawer-holiday"]'), "canada_day");
  check("schedule match: an effect picked by hand stays", effect() === "HALLOWEEN", effect());
  act("save-schedule").click();
  await tick();
  check("schedule match: the picked effect is what's saved", calls.at(-1).data.effect === "HALLOWEEN" && calls.at(-1).data.holiday === "canada_day", JSON.stringify(calls.at(-1)));
}

async function testHouse() {
  houseInfo = null;
  const page = makePage();
  await tick();
  await tick();
  const { $ } = inside(page);
  const act = (name) => $(`[data-act="${name}"]`);
  $('[data-act="tab"][data-key="device"]').click();
  await tick();
  const card = $(".house-card");
  check("house: Device has a House preview card showing the plain house, with an upload", !!card && /The preview shows a plain house/.test(card.textContent) && !!act("house-upload") && !act("house-plain"), card ? card.textContent : "none");
  const help = card && card.querySelector("a.text-link");
  check("house: it links to how to make a model with Blender or an AI assistant", !!help && help.href.endsWith("#your-own-house-in-the-preview") && help.target === "_blank", help ? help.outerHTML : "none");

  const input = $('[data-in="house-file"]');
  let opened = false;
  input.click = () => { opened = true; };
  act("house-upload").click();
  check("house: Upload a 3D model… opens a file picker for .glb files", opened && input.accept.includes(".glb"), input.accept);

  const pick = async (file) => {
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    await tick();
  };
  fetches.length = 0;
  await pick(new File(["x"], "house.json"));
  check("house: a file that isn't .glb isn't sent", fetches.length === 0 && /Choose a \.glb 3D model file/.test(inside(page).$(".toast") ? inside(page).$(".toast").textContent : ""));

  const file = new File([new Uint8Array([0x67, 0x6c, 0x54, 0x46])], "My House.glb");
  houseInfo = { name: "My House.glb", uploaded: "2026-12-24T02:00:00+00:00", size: 4 };
  await pick(file);
  check("house: picking a .glb file uploads it for this controller", fetches.length === 1 && fetches[0].method === "POST" && fetches[0].path === "/api/trimlight_local/house/light.porch?name=My%20House.glb" && fetches[0].body === file,
    JSON.stringify(fetches.map((f) => [f.method, f.path])));
  check("house: the card then names the model and offers the plain house again", /The preview shows My House\.glb, uploaded /.test($(".house-card").textContent) && !!act("house-plain"), $(".house-card").textContent);

  fetches.length = 0;
  houseInfo = null;
  act("house-plain").click();
  await tick();
  await tick();
  check("house: Use the plain house removes the model", fetches.length === 1 && fetches[0].method === "DELETE" && fetches[0].path === "/api/trimlight_local/house/light.porch"
    && /The preview shows a plain house/.test($(".house-card").textContent) && !act("house-plain"), JSON.stringify(fetches.map((f) => [f.method, f.path])));

  page._house3d = { count: 0, ports: [1, 2, 3], attach() {}, paint() {}, face() {}, dispose() {} };
  $('[data-act="tab"][data-key="live"]').click();
  await tick();
  const pencil = $('.stage [data-act="house-edit"]');
  check("house: the 3D preview has a pencil to change the house", !!pencil && pencil.getAttribute("aria-label") === "Change the house");
  pencil.click();
  await tick();
  const sheet = $(".house-sheet");
  check("house: the pencil opens House preview with the upload and the how-to link", !!sheet && sheet.querySelector("h2").textContent === "House preview" && !!sheet.querySelector('[data-act="house-upload"]')
    && !!sheet.querySelector("a.text-link") && /plain house/.test(sheet.textContent), sheet ? sheet.textContent : "none");
  houseInfo = { name: "My House.glb", uploaded: "2026-12-24T02:00:00+00:00", size: 4 };
  fetches.length = 0;
  const sheetInput = sheet.querySelector('[data-in="house-file"]');
  Object.defineProperty(sheetInput, "files", { value: [new File([new Uint8Array([0x67, 0x6c, 0x54, 0x46])], "My House.glb")], configurable: true });
  sheetInput.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
  await tick();
  check("house: uploading from there sends the file and the window then names it", fetches.length === 1 && fetches[0].method === "POST" && /The preview shows My House\.glb/.test($(".house-sheet").textContent), $(".house-sheet") ? $(".house-sheet").textContent : "closed");
  $('.house-sheet [data-act="choose-cancel"]').click();
  await tick();
  check("house: Close closes it", !$(".house-sheet"));

  page.hass = { ...hass, user: { is_admin: false } };
  await tick();
  page._house3d = { count: 0, ports: [1, 2, 3], attach() {}, paint() {}, face() {}, dispose() {} };
  $('[data-act="tab"][data-key="scenes"]').click();
  await tick();
  $('[data-act="tab"][data-key="live"]').click();
  await tick();
  check("house: someone who isn't an administrator gets no pencil", !!$(".stage.is-3d") && !$('[data-act="house-edit"]'));
  $('[data-act="tab"][data-key="live"]').click();
  await tick();
  $('[data-act="tab"][data-key="device"]').click();
  await tick();
  check("house: someone who isn't an administrator sees the card but can't change it", !act("house-upload") && /Only an administrator can change it/.test($(".house-card").textContent), $(".house-card").textContent);
}

async function testBackup() {
  Object.assign(STATE, { contents: null, copying: null, copy_error: null, saved_copy: { saved: "2026-12-22T18:05:00" } });
  const page = makePage();
  await tick();
  await tick();
  const { $, $$ } = inside(page);
  const act = (name, key) => $$(`[data-act="${name}"]`).find((b) => key === undefined || b.dataset.key === String(key));
  const reload = async (stamp) => {
    page.hass = { ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], last_updated: stamp } } };
    await tick();
    await tick();
  };
  act("tab", "device").click();
  await tick();
  const card = $(".backup-card");
  check("backup: Device has a Backup card saying when Home Assistant's copy was last updated", !!card && /updates it whenever something changes, last on /.test(card.textContent)
    && /sunset and sunrise times, holidays, favourites/.test(card.textContent) && !!act("backup-download") && !!act("restore-file"), card ? card.textContent : "none");

  const clicked = [];
  const realClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { clicked.push(this.download); };
  act("backup-download").click();
  await tick();
  HTMLAnchorElement.prototype.click = realClick;
  check("backup: Download a backup saves a file named after the controller and the date", wsCalls.at(-1).type === "trimlight_local/backup" && /^porch-backup-\d{4}-\d{2}-\d{2}\.json$/.test(clicked[0] || ""), clicked.join());

  const pick = async (content, done) => {
    const input = $('[data-in="restore-file"]');
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(content)], "trimlight-backup.json", { type: "application/json" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    for (let i = 0; i < 200 && !done(); i++) await tick();
  };
  await pick({ effects: [], calendar: [] }, () => $(".restore-sheet"));
  const sheet = $(".restore-sheet");
  check("backup: restoring a file first asks, in one short line, before copying", wsCalls.at(-1).type === "trimlight_local/restore" && wsCalls.at(-1).preview === true && !!sheet
    && sheet.querySelector("h2").textContent === "Copy this backup onto the controller?" && !/Simple, Nigeria/.test(sheet.textContent) && /Copying replaces the controller's schedules with the backup's\. Home Assistant's settings in the backup are copied too\./.test(sheet.textContent), sheet ? sheet.textContent : "no dialog");
  act("restore-go").click();
  await tick();
  check("backup: Copy to this controller starts the copy", wsCalls.at(-1).type === "trimlight_local/restore" && !wsCalls.at(-1).preview && !$(".restore-sheet"));
  await tick();
  STATE.copying = { done: 2, total: 3, step: "Saving schedule 4" };
  for (let i = 0; i < 150 && !/2 of 3/.test($(".copy-note") ? $(".copy-note").textContent : ""); i++) await tick();
  check("backup: while copying, the page reads the progress again by itself", /^Copying onto the controller: 2 of 3\./.test($(".copy-note").textContent.trim()) && /Saving schedule 4/.test($(".copy-note").textContent),
    $(".copy-note") ? $(".copy-note").textContent : "none");
  STATE.copying = { done: 0, total: 3, step: "Saving Simple" };
  await reload("copying");
  check("backup: while copying, the page shows how far it has got", /^Copying onto the controller: 0 of 3\./.test($(".copy-note").textContent.trim()) && /Saving Simple/.test($(".copy-note").textContent), $(".copy-note") ? $(".copy-note").textContent : "none");
  STATE.copying = null;
  await pick({ hello: 1 }, () => $(".toast"));
  check("backup: a file that isn't a backup says so", !$(".restore-sheet") && /isn't a Trimlight backup/.test($(".toast") ? $(".toast").textContent : ""));

  STATE.contents = { saved: "2026-12-22T18:05:00", differences: [{ what: "Saved patterns and effects not on this controller", items: ["Simple", "Nigeria"] }, { what: "Schedules not on this controller, or different here", items: ["Simple, Jan 2 – Jan 15"] }] };
  await reload("different");
  const note = $(".contents-note");
  check("contents: a controller missing the setup says so in one line, with Copy, Keep as is and Restore from a file", !!note && note.querySelector("b").textContent === "This controller doesn't have your setup."
    && !/Simple, Nigeria/.test(note.textContent) && [...note.querySelectorAll("button")].map((b) => b.textContent).join("|") === "Copy|Keep as is|Restore from a file…", note ? note.textContent : "none");
  act("contents-copy").click();
  await tick();
  check("contents: Copy copies Home Assistant's copy", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/contents", entity_id: "light.porch", action: "copy" }));
  STATE.copying = null;
  STATE.contents = { saved: null, differences: null };
  await reload("nocopy");
  const nocopy = $(".contents-note");
  check("contents: with no copy in Home Assistant, it offers a backup file or keeping the controller", !!nocopy && nocopy.querySelector("b").textContent === "This is a different controller."
    && !act("contents-copy") && !!act("restore-file") && !!act("contents-keep"), nocopy ? nocopy.textContent : "none");
  act("contents-keep").click();
  await tick();
  await reload("kept");
  check("contents: Keep as is clears the question", wsCalls.at(-1).action === "keep" && !$(".contents-note"));
  page.remove();
}

async function run() {
  const hash = location.hash.slice(1);
  if (hash.startsWith("page-")) {
    const page = makePage();
    await tick();
    const key = hash.slice(5).replace("-narrow", "").replace("-dark", "");
    const view = { month: "schedule", list: "schedule", drawer: "schedule", allday: "schedule", clash: "schedule", saving: "schedule", holiday: "schedule", daily: "schedule", combined: "schedule", drag: "scenes", "device-test": "device" }[key] || key;
    const openDay = async (dayKey) => {
      inside(page).$('[data-act="view"][data-key="month"]').click();
      await tick();
      const find = () => inside(page).$$('.month [data-act="day"]').find((d) => d.dataset.key === dayKey && !d.classList.contains("out"));
      for (let i = 0; i < 13 && !find(); i++) { inside(page).$('[data-act="step"][data-step="1"]').click(); await tick(); }
      find().click();
      await tick();
    };
    inside(page).$(`[data-act="tab"][data-key="${view}"]`).click();
    await tick();
    if (key === "month" || key === "list") {
      inside(page).$(`[data-act="view"][data-key="${key}"]`).click();
      await tick();
    }
    if (key === "holiday") {
      inside(page).$('[data-act="view"][data-key="list"]').click();
      await tick();
      inside(page).$('.list button[data-key="10"]').click();
      await tick();
    }
    if (key === "drag") {
      inside(page).$('[data-act="open"][data-key="6"]').click();
      await tick();
      const tiles = inside(page).$$(".colors .tile");
      const from = tiles[0].querySelector(".sw").getBoundingClientRect();
      const onto = tiles[tiles.length - 1].getBoundingClientRect();
      const at = (x, y) => ({ bubbles: true, composed: true, clientX: x, clientY: y, pointerType: "mouse", button: 0, pointerId: 1 });
      tiles[0].querySelector(".sw").dispatchEvent(new PointerEvent("pointerdown", at(from.left + 19, from.top + 19)));
      window.dispatchEvent(new PointerEvent("pointermove", at(from.left + 40, from.top + 19)));
      window.dispatchEvent(new PointerEvent("pointermove", at(onto.right - 20, onto.top + 30)));
    }
    if (key === "clash" || key === "saving") await openDay("3-15");
    if (key === "daily") {
      inside(page).$('[data-act="daily-open"][data-key="0"]').click();
      await tick();
    }
    if (key === "clash") {
      await choose(inside(page).$('[data-in="drawer-month"][data-key="end"]'), "12");
      await type(inside(page).$('[data-in="drawer-day"][data-key="end"]'), "5");
    }
    if (key === "saving") {
      heldService = { service: "set_schedule" };
      inside(page).$('[data-act="save-schedule"]').click();
      await tick();
      inside(page).$('[data-act="view"][data-key="list"]').click();
      await tick();
    }
    if (key === "allday") await openDay("7-4");
    if (key === "drawer") await openDay("12-10");
    if (key === "effects") {
      inside(page).$('.fx[data-act="fx"][data-key="3"]').click();
      await tick();
    }
    if (key === "device-test") {
      for (const [act, k] of [["led-chip", 1], ["led-wizard", "start"], ["led-wizard", "G"]]) {
        inside(page).$(`[data-act="${act}"][data-key="${k}"]`).click();
        await tick();
      }
    }
    if (key === "music") {
      inside(page).$('[data-act="music"][data-key="0"]').click();
      await tick();
    }
    return;
  }
  if (hash === "test") {
    await testPage();
    await testHaControls();
    await testBackup();
    await testHouse();
    await testEntities();
    await testSceneMatch();
    await testLive();
    await testAnimations();
    await testUnreachable();
  }
}

run().catch((err) => check("harness ran without errors", false, err.stack)).finally(() => {
  if (results.length) document.getElementById("results").textContent = results.join("\n") + `\nDONE ${results.filter((r) => r.startsWith("FAIL")).length} failed of ${results.length}`;
});
