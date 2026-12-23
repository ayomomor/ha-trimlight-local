// A simulated Home Assistant, answering like the integration's trimlight_local/state command.
const MODES = ["static", "chase_forward", "chase_backward", "chase_middle_to_out", "chase_out_to_middle", "twinkle_fade", "fade",
  "comet_forward", "comet_backward", "comet_middle_to_out", "comet_out_to_middle", "wave_forward", "wave_backward",
  "wave_middle_to_out", "wave_out_to_middle", "strobe", "solid_fade", "full_strobe", "twinkle", "firework", "inside_out"];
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
  $$('[data-act="tab"]').find((b) => b.dataset.key === "settings").click();
  await tick();
  const facts = $(".address-row");
  check("unreachable: Settings has Change the address next to the address, saying it's set in the integration with Reconfigure", !!facts && !!facts.querySelector(`[data-key="${setup}"]`)
    && /The address is set in the integration, in Home Assistant's settings: use ⋮, then Reconfigure\./.test(facts.textContent), facts ? facts.textContent : "none");
  history.pushState = realPush;
  page.parentNode.removeChild(page);
}

function makePage() {
  const page = document.createElement("trimlight-panel");
  const narrow = location.hash.endsWith("-narrow");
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

  check("page: seven tabs, Schedules first", $$(".tab").map((t) => t.textContent).join() === "Schedules,Patterns,Effects,Combined effect,Music,Daily,Settings", $$(".tab").map((t) => t.textContent).join());
  check("page: opens on Schedules while the lights are on schedule", $('[data-act="tab"][aria-selected="true"]').dataset.key === "schedules" && $$(".mini").length === 12);
  const withLight = (state, stamp) => ({ ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], state, last_updated: stamp } } });
  check("page: the top says the lights are on schedule, and what comes next",
    $(".now .status").textContent.trim() === "On schedule" && $(".now b").textContent === "Lights off" && /^Next on (today|tomorrow) at .*CHRISTMAS/.test($(".now small").textContent), $(".now").textContent);
  check("page: On schedule or On, with no Turn off, Keep or Change how long",
    act("mode-schedule").getAttribute("aria-pressed") === "true" && act("mode-on").getAttribute("aria-pressed") === "false" && !act("power") && !act("keep") && !act("change-time"));
  check("page: the roofline shows the roof, dark while off", $(".hero .tag").textContent === "Lights off", $(".hero .tag").textContent);
  check("page: no walkthrough for someone who has seen it", !$(".tour"));

  // Patterns
  await tab("patterns");
  check("patterns: nothing is picked when the page opens", $$('[data-act="open"]').map((b) => b.dataset.key).join() === "new,6,7,9" && !$('.rail [aria-current="true"]') && $(".editor h2").textContent === "Nothing picked yet",
    $(".editor h2") ? $(".editor h2").textContent : "");
  check("patterns: no play buttons, and no Try on the lights", !act("show-saved") && !act("play-draft") && !$('[data-in="try"]'));
  const plain = STATE.current;
  STATE.current = { ...plain, colors: [{ color: "#ff0000", dots: 5 }, { color: "#ff3300", dots: 5 }] };
  Object.assign(STATE.control, { lit: true, window: { effect: "CHRISTMAS", effect_id: 9, end: inHours(2), all_day: false } });
  page.hass = withLight("on", "unsaved-1");
  await tick();
  await tick();
  check("patterns: while a schedule lights the roof, no unsaved pattern is listed", !act("open", "current") && $(".now b").textContent === "CHRISTMAS", $(".now b").textContent);
  Object.assign(STATE.control, { by: "you", until: inHours(1), window: null });
  page.hass = withLight("on", "unsaved-2");
  await tick();
  await tick();
  check("patterns: when On shows a pattern that matches no saved one, it is listed as unsaved", !!act("open", "current"));
  act("open", "current").click();
  await tick();
  Object.assign(STATE.control, { by: "schedule", until: null, lit: false });
  page.hass = withLight("off", "unsaved-3");
  await tick();
  await tick();
  check("patterns: with the lights off it is gone, and what was copied stays open as a new pattern", !act("open", "current") && $(".editor h2").textContent === "New pattern" && $$(".tile").length === 2, $(".editor h2").textContent);
  STATE.current = plain;
  act("open", "new").click();
  await tick();
  const quiet = calls.length;
  act("open", 7).click();
  await tick();
  check("patterns: picking a pattern while on schedule only picks it", calls.length === quiet && !$(".chooser") && act("open", 7).getAttribute("aria-current") === "true" && $(".hint").textContent.includes("tap On"), JSON.stringify(calls.slice(quiet)));
  check("patterns: HALLOWEEN opens with its name, mode and colours", $('[data-in="name"]').value === "HALLOWEEN" && $('[data-in="mode"]').value === "chase_forward" && $$(".tile").length === 3);
  check("patterns: overlay shows lightning, delete is blocked", act("overlay", "lightning").getAttribute("aria-pressed") === "true" && act("delete-pattern").disabled);
  act("mode-on").click();
  await tick();
  const offered = $$(".chooser .opt").map((o) => o.dataset.key).join();
  check("page: On asks how long for the pick, with nothing chosen for you", $(".chooser h2").textContent === "Turn on HALLOWEEN for how long?" && offered === "30,60,120,240,schedule,forever" && !$('.chooser .opt[aria-current="true"]'), offered);
  act("choose", "60").click();
  await tick();
  await tick();
  check("page: choosing 1 hour shows the pick from the controller's memory, then sets how long",
    JSON.stringify(calls.slice(quiet).map((c) => [c.service, c.data])) === JSON.stringify([["show_saved_effect", { effect_id: 7 }]])
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: 60 }), JSON.stringify([calls.slice(quiet), wsCalls.at(-1)]));
  page.hass = withLight("on", "on1");
  await tick();
  check("page: On counts down, and says what happens after", act("mode-on").getAttribute("aria-pressed") === "true" && /^On · (59:\d\d|1:00:00) left$/.test($(".now .status").textContent.trim()) && $(".now small").textContent.includes("then your schedule"),
    `${$(".now .status").textContent} | ${$(".now small").textContent}`);
  const before = calls.length;
  act("overlay", "snow").click();
  check("patterns: Snow shows as chosen at once", act("overlay", "snow").getAttribute("aria-pressed") === "true");
  await tick();
  await tick();
  check("patterns: Snow is saved, then the effect plays so it can be seen",
    JSON.stringify(calls.slice(before).map((c) => [c.service, c.data])) === JSON.stringify([["set_overlay", { effect: "HALLOWEEN", overlay: "snow" }], ["show_saved_effect", { effect_id: 7 }]]),
    JSON.stringify(calls.slice(before)));
  act("pick", "").click();
  await tick();
  check("patterns: the no-colour swatch leaves dots unlit", $$(".tile")[0].querySelector(".sw.unlit") !== null);
  $('[data-act="move"][data-step="1"]').click();
  await tick();
  check("patterns: move right swaps colours", $$(".tile")[1].querySelector(".sw.unlit") !== null);
  await new Promise((resolve) => setTimeout(resolve, 800));
  check("patterns: while On, edits show on the lights and keep the time",
    JSON.stringify(last().data) === JSON.stringify({ mode: "chase_forward", colors: ["#7700ff", "none", "#7800ff"], dots: [5, 5, 5], speed: 1, brightness: 255 })
    && !!wsCalls.at(-1).until && !!$(".live-chip"), JSON.stringify([last(), wsCalls.at(-1)]));
  const name = $('[data-in="name"]');
  name.value = "Spooky";
  name.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 800));
  check("patterns: a new name offers Save as new and Rename", act("save-pattern").textContent.trim() === "Save as new" && !act("rename-pattern").disabled);
  act("save-pattern").click();
  await tick();
  check("patterns: Save as new saves under the new name", last().service === "save_effect" && last().data.name === "Spooky" && last().data.colors[1] === "none", JSON.stringify(last()));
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
  check("patterns: dragging the third colour before the first moves it there", titles() === "#7800ff|#7700ff|No colour: these dots stay unlit" && $$(".tile")[0].classList.contains("sel") && !$(".drag-ghost"), titles());
  await drag(act("pick", "#00ff00"), $$(".tile")[2]);
  check("patterns: dragging a palette colour onto a colour changes it", titles() === "#7800ff|#7700ff|#00ff00" && $$(".tile")[2].classList.contains("sel"), titles());
  act("select", 1).click();
  await tick();
  check("patterns: a click after dragging still works", $$(".tile")[1].classList.contains("sel"));
  const onAlready = calls.length;
  act("open", 6).click();
  await tick();
  await tick();
  check("patterns: while On, picking shows at once without asking, and keeps the time",
    !$(".chooser") && JSON.stringify(calls.slice(onAlready).map((c) => [c.service, c.data])) === JSON.stringify([["show_saved_effect", { effect_id: 6 }]]) && !!wsCalls.at(-1).until,
    JSON.stringify([calls.slice(onAlready), wsCalls.at(-1)]));
  act("mode-schedule").click();
  check("page: On schedule hands back at once", $(".now .status").textContent.trim() === "On schedule", $(".now .status").textContent);
  await tick();
  check("page: On schedule calls its service", last().service === "resume_schedule" && last().domain === "trimlight_local", JSON.stringify(last()));
  page.hass = hass;
  await tick();

  // Effects
  await tab("effects");
  check("effects: all 180 are listed", $(".count").textContent.startsWith("180 effects"), $(".count").textContent);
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
  check("effects: tapping a card while on schedule only picks it", calls.length === fxQuiet && $(".fx").getAttribute("aria-pressed") === "true" && $(".hint").textContent.includes("tap On"), JSON.stringify(calls.slice(fxQuiet)));
  act("mode-on").click();
  await tick();
  check("effects: On starts with the picked effect", $(".chooser h2").textContent === "Turn on Rainbow Wave for how long?", $(".chooser h2") && $(".chooser h2").textContent);
  act("choose", "forever").click();
  await tick();
  await tick();
  check("effects: it shows with its settings, until you change it",
    JSON.stringify(calls.at(-1)) === JSON.stringify({ domain: "trimlight_local", service: "show_effect", data: { effect: "Rainbow Wave", speed: 100, length: 30, reverse: false, brightness: 255 }, target: { entity_id: "light.porch" } })
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: "forever" })
    && $(".now .status").textContent.trim() === "On · until you change it", JSON.stringify([calls.at(-1), wsCalls.at(-1), $(".now .status").textContent]));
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
  check("page: leaving while still On after switching from On schedule asks first", location.href === here && $(".chooser h2").textContent === "Your lights are still On", $(".chooser h2") && $(".chooser h2").textContent);
  act("leave-stay").click();
  await tick();
  check("page: Stay here keeps you on the page", !$(".chooser"));
  page.remove();
  document.getElementById("page").append(page);
  await tick();
  check("page: coming back while On picks what is still on", $('[data-act="tab"][aria-selected="true"]').dataset.key === "patterns" && act("open", 6).getAttribute("aria-current") === "true",
    $('[data-act="tab"][aria-selected="true"]').dataset.key);
  const openedWhileOn = makePage();
  openedWhileOn.hass = withLight("on", "opened-while-on");
  await tick();
  await tick();
  check("page: opening the page while On starts on the pattern that is showing",
    inside(openedWhileOn).$('[data-act="tab"][aria-selected="true"]').dataset.key === "patterns" && inside(openedWhileOn).$('[data-act="open"][data-key="6"]').getAttribute("aria-current") === "true",
    inside(openedWhileOn).$('[data-act="tab"][aria-selected="true"]').dataset.key);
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
  check("music: 18 effects and the AUX source", $$(".mx").length === 18 && $(".source label").textContent.includes("Your controller is set up this way"));
  check("music: two sources, AUX chosen, nothing marked as coming", $$(".source label").length === 2 && !$(".source .badge") && act("music-source", "aux").getAttribute("aria-pressed") === "true");
  const withBusy = (busy, stamp) => ({ ...hass, states: { ...hass.states, "light.porch": { ...hass.states["light.porch"], last_updated: stamp, attributes: { ...hass.states["light.porch"].attributes, controller_busy: busy } } } });
  page.hass = withBusy(true, "busy");
  await tick();
  check("page: a busy controller explains the wait", !!$(".now .busy-note") && $(".now .busy-note").textContent.includes("up to 30 seconds") && $(".now .busy-note").textContent.includes("Trimlight app"), $(".now").textContent);
  page.hass = withBusy(false, "free");
  await tick();
  check("page: the warning goes once the controller is free", !$(".now .busy-note"));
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
  check("music: it says what it follows, and the header too", $(".follow-status").textContent === "Following Kitchen: Jingle Bells." && $(".now small").textContent.startsWith("Following the music on Kitchen") && !!act("follow", "off"), $(".follow-status").textContent + " | " + $(".now small").textContent);
  STATE.control.music = { ...STATE.control.music, on: false, status: "off", title: null };
  Object.assign(STATE.control, { by: "you", until: inHours(1) });
  page.hass = hass;
  await tick();

  // Schedules
  await tab("schedules");
  check("schedules: opens on the year view with 12 months", $$(".mini").length === 12);
  const pausedBox = $$(".warn-box").find((b) => b.textContent.includes("Schedules are paused"));
  check("schedules: says they are paused by your change, with a way back", !!pausedBox && pausedBox.textContent.includes("take over again at") && !!pausedBox.querySelector('[data-act="resume"]'), pausedBox ? pausedBox.textContent : "none");
  check("schedules: Dec 1-27 is coloured like CHRISTMAS", $$(".mini")[11].querySelectorAll(".g span.on").length === 27);
  check("schedules: the year view shows the months only", !$(".legend") && !$(".year button[data-act=\"edit\"]"));
  $$(".mini")[11].querySelectorAll('.g span[data-act="day"]')[9].click();
  await tick();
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
  $$(".mini")[2].querySelectorAll('.g span[data-act="day"]')[14].click();
  await tick();
  drawer = $(".drawer");
  check("schedules: a free day starts a new schedule there", drawer.querySelector("h2").textContent === "New schedule" && $('[data-in="drawer-month"][data-key="start"]').value === "3" && $('[data-in="drawer-day"][data-key="start"]').value === "15");
  check("schedules: the editor has no note about built-in effects", !drawer.textContent.includes("Built-in effects"));
  const labels = [...drawer.querySelectorAll(".label")].map((l) => l.textContent);
  check("schedules: the editor asks for the dates before the effect", labels.indexOf("Dates") >= 0 && labels.indexOf("Dates") < labels.indexOf("Effect"), labels.join("|"));
  const offClock = $('[data-in="clock"][data-key="off"]');
  check("schedules: a new schedule ends at midnight", !!offClock && offClock.value === "00:00", offClock ? offClock.value : "no off time");
  check("schedules: free dates show no clash", $(".drawer .date-clash").textContent === "" && !act("save-schedule").disabled);
  await choose($('[data-in="drawer-month"][data-key="end"]'), "12");
  await type($('[data-in="drawer-day"][data-key="end"]'), "5");
  check("schedules: dates that run into another schedule say so, and Save stays off",
    $(".drawer .date-clash").textContent === "Schedule 6 (CHRISTMAS) already runs on Dec 1 – Dec 27, and the controller allows one schedule per date." && act("save-schedule").disabled, $(".drawer .date-clash").textContent);
  await choose($('[data-in="drawer-month"][data-key="end"]'), "3");
  await type($('[data-in="drawer-day"][data-key="end"]'), "15");
  check("schedules: moving them clear of it clears the clash", $(".drawer .date-clash").textContent === "" && !act("save-schedule").disabled);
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
  check("schedules: once the controller confirms, the Saving mark goes", !$(".list button.saving"));
  act("view", "year").click();
  await tick();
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
  for (let n = (2027 - thisMonth.getFullYear()) * 12 + 10 - thisMonth.getMonth(); n > 0; n--) {
    $$('[data-act="step"]').find((b) => b.dataset.step === "1").click();
    await tick();
  }
  const bars = $$('.month .bars button[data-key="10"]').map((b) => b.style.gridColumn);
  check("holidays: November 2027 shows that year's Thanksgiving week, Tue 23 to Mon 29", JSON.stringify(bars) === JSON.stringify(["3 / 8", "1 / 3"]), JSON.stringify(bars));
  act("view", "year").click();
  await tick();

  await tab("schedules");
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

  // Daily
  await tab("daily");
  check("daily: two cards, Save starts disabled", $$(".daily .card").length === 2 && act("daily-save", 0).disabled);
  check("daily: a schedule that stopped following sunrise says so", $$(".daily .card")[0].querySelector(".warn-box").textContent.includes("No longer follows sunrise")
    && $$(".daily .card")[0].querySelector(".warn-box").textContent.includes("detected Nov 21"), $$(".daily .card")[0].textContent.slice(0, 200));
  act("daily-enabled", 0).click();
  await tick();
  $$('[data-act="time-mode"][data-key="daily0on"]').find((b) => b.dataset.mode === "sunset").click();
  await tick();
  act("daily-save", 0).click();
  await tick();
  check("daily: Save sends the schedule with a sunset time",
    JSON.stringify(last().data) === JSON.stringify({ schedule: 1, enabled: true, effect: "CANADA DAY", repeat: "today_only", on_sun: "sunset", on_offset: 0, off_time: "00:00" }), JSON.stringify(last()));

  // Combined effect
  await tab("combined");
  check("combined: shows its effect and users", $$(".combo .item").length === 1 && $(".card:last-child .note").textContent.includes("the Jun 19 schedule"));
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

  // Settings
  await tab("settings");
  const facts = () => Object.fromEntries($$(".facts dt").map((dt) => [dt.textContent, dt.nextElementSibling.textContent]));
  check("settings: shows the integration version", facts()["Integration version"] === PAGE_VERSION && !act("reload-page"), JSON.stringify(facts()));
  STATE.version = "9.9.9";
  page.hass = withLight("off", "newer-version");
  await tick();
  await tick();
  const newer = $$(".warn-box").find((b) => b.textContent.includes("Version 9.9.9 is installed."));
  check("settings: a page older than the installed version says to reload it", !!newer && newer.textContent.includes(`This page is still version ${PAGE_VERSION}.`) && !!act("reload-page"), newer ? newer.textContent : "none");
  STATE.version = PAGE_VERSION;
  page.hass = withLight("off", "same-version");
  await tick();
  await tick();
  const pressed = (name) => $$(`[data-act="${name}"]`).filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent.trim()).join();
  const lastWs = () => wsCalls.at(-1);
  const sent = (n) => JSON.stringify(wsCalls.slice(-n).map(({ type, entity_id, ...rest }) => [type.split("/")[1], rest]));
  check("settings: Disable the lights comes first", $(".card h2").textContent === "Disable the lights" && !!act("disable"));
  act("disable").click();
  await tick();
  await tick();
  check("settings: Disable turns the lights off until enabled", JSON.stringify(last()) === JSON.stringify({ domain: "light", service: "turn_off", data: {}, target: { entity_id: "light.porch" } })
    && JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/hold_for", entity_id: "light.porch", length: "forever" })
    && $(".now .status").textContent.trim() === "Disabled" && !!act("enable") && !$(".now .modes"), JSON.stringify([last(), wsCalls.at(-1), $(".now .status").textContent]));
  act("enable").click();
  await tick();
  check("settings: Enable hands the lights back to the schedule", last().service === "resume_schedule" && $(".now .status").textContent.trim() === "On schedule", JSON.stringify(last()));
  check("settings: shows the firmware, chip, colour order and four ports", $(".facts").textContent.includes("1.11") && pressed("led-chip") === "UCS1903" && pressed("led-order") === "RGB"
    && $$(".ports tbody tr").length === 4 && $('[data-in="port-end"][data-key="0"]').value === "200", `${pressed("led-chip")} ${pressed("led-order")}`);
  check("settings: no test banner before a test", !$(".session"));
  act("led-test", "red").click();
  await tick();
  check("settings: a test colour shows red and a Done banner", sent(1) === '[["led_test",{"show":"red"}]]' && $(".session b").textContent === "Showing a test" && act("led-end", "undo").textContent === "Done", sent(1));
  act("led-chip", 1).click();
  await tick();
  check("settings: tapping a chip type tries it with Keep and Undo", sent(1) === '[["led_setup",{"ic_type":1}]]' && pressed("led-chip") === "DMX512" && $(".session b").textContent === "Trying new LED settings"
    && act("led-end", "keep") && $(".countdown").textContent === "60", sent(1));
  act("led-end", "undo").click();
  await tick();
  check("settings: Undo ends the test and the old chip type is back", sent(1) === '[["led_session_end",{"keep":false}]]' && pressed("led-chip") === "UCS1903" && !$(".session"), sent(1));

  act("led-wizard", "start").click();
  await tick();
  check("settings: finding the order starts from RGB and shows red", sent(2) === '[["led_setup",{"channel_order":0}],["led_test",{"show":"red"}]]' && $(".wizard p").textContent.startsWith("1 of 2"), sent(2));
  act("led-wizard", "G").click();
  await tick();
  check("settings: then it shows green", sent(1) === '[["led_test",{"show":"green"}]]' && $(".wizard p").textContent.startsWith("2 of 2"), sent(1));
  act("led-wizard", "B").click();
  await tick();
  check("settings: red seen as green and green as blue tries GBR", sent(2) === '[["led_setup",{"channel_order":3}],["led_test",{"show":"red"}]]' && $(".wizard b").textContent === "GBR" && pressed("led-order") === "GBR", sent(2));
  act("led-wizard", "no").click();
  await tick();
  check("settings: if red is still wrong it tries BRG", sent(2) === '[["led_setup",{"channel_order":4}],["led_test",{"show":"red"}]]' && $(".wizard b").textContent === "BRG", sent(2));
  act("led-wizard", "yes").click();
  await tick();
  check("settings: Yes keeps it and closes the questions", sent(1) === '[["led_session_end",{"keep":true}]]' && pressed("led-order") === "BRG" && !$(".wizard") && !$(".session"), sent(1));
  act("led-wizard", "start").click();
  await tick();
  act("led-wizard", "X").click();
  await tick();
  check("settings: Something else points at the chip type", $(".wizard p").textContent.includes("chip type is probably wrong"));
  act("led-end", "undo").click();
  await tick();
  check("settings: undoing the test closes the questions and puts BRG back", !$(".wizard") && pressed("led-order") === "BRG");

  const portInput = (field, i) => $(`[data-in="port-${field}"][data-key="${i}"]`);
  check("settings: Try starts disabled", act("ports-try").disabled && act("ports-revert").disabled);
  await type(portInput("end", 1), "450");
  check("settings: a new last dot updates the count and enables Try", $$(".ports .count")[1].textContent === "450" && !act("ports-try").disabled);
  await type(portInput("start", 1), "500");
  check("settings: a first dot after the last one is refused", $$(".ports tbody tr")[1].classList.contains("bad") && act("ports-try").disabled && $$(".ports .count")[1].textContent === "–");
  await type(portInput("start", 1), "1");
  portInput("on", 2).click();
  await tick();
  act("ports-try").click();
  await tick();
  check("settings: Try sends all four ports", sent(1) === JSON.stringify([["led_setup", { ports: [{ start: 1, end: 200, enabled: true }, { start: 1, end: 450, enabled: true }, { start: 1, end: 600, enabled: false }, { start: 1, end: 600, enabled: true }] }]])
    && $(".session b").textContent === "Trying new LED settings" && act("ports-try").disabled, sent(1));
  act("led-end", "keep").click();
  await tick();
  check("settings: Keep keeps the ports", sent(1) === '[["led_session_end",{"keep":true}]]' && portInput("end", 1).value === "450" && !portInput("on", 2).checked, sent(1));

  check("settings: changes last 1 hour by default, with Ecobee-style choices", pressed("hold") === "1 hour" && $$('[data-act="hold"]').map((b) => b.textContent.trim()).join() === "30 minutes,1 hour,2 hours,4 hours,Until changed", pressed("hold"));
  act("hold", "keep").click();
  check("settings: Until changed is chosen at once", pressed("hold") === "Until changed", pressed("hold"));
  await tick();
  check("settings: the choice is sent to Home Assistant", sent(1) === '[["hold_minutes",{"minutes":null}]]', sent(1));
  const nameInput = $('[data-in="ctl-name"]');
  check("settings: the name shows with Rename disabled", nameInput.value === "Porch" && act("rename-controller").disabled);
  await type(nameInput, "Roof/line");
  check("settings: a name with a slash is refused", act("rename-controller").disabled);
  await type(nameInput, "Roofline ");
  act("rename-controller").click();
  await tick();
  check("settings: Rename sends the trimmed name", sent(1) === '[["rename",{"name":"Roofline"}]]' && $('[data-in="ctl-name"]').value === "Roofline" && act("rename-controller").disabled, sent(1));

  // Help and the walkthrough
  act("help").click();
  await tick();
  check("help: the ? opens help", $(".chooser .help h2").textContent === "Help" && $(".chooser .help").textContent.includes("On starts with the pattern or effect you selected") && $(".chooser .help").textContent.includes("Where settings are stored"));
  act("tour").click();
  await tick();
  check("help: Start walkthrough starts it", !$(".chooser") && $(".tour h2").textContent === "Preview" && $(".tour .count").textContent === "1 of 6");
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
  act("tab", "schedules").click();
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
  act("tab", "daily").click();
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
  act("tab", "settings").click();
  await tick();
  const card = $(".backup-card");
  check("backup: Settings has a Backup card saying when Home Assistant's copy was last updated", !!card && /updates it whenever something changes, last on /.test(card.textContent)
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
  check("backup: restoring a file first shows what it would change", wsCalls.at(-1).type === "trimlight_local/restore" && wsCalls.at(-1).preview === true && !!sheet
    && sheet.querySelector("h2").textContent === "Copy this backup onto the controller?" && /Simple, Nigeria/.test(sheet.textContent) && /settings in the backup are copied too/.test(sheet.textContent), sheet ? sheet.textContent : "no dialog");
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
  check("contents: a controller missing the setup says what's missing, with Copy and Keep", !!note && note.querySelector("b").textContent === "This controller doesn't have your setup."
    && /Simple, Nigeria/.test(note.textContent) && !!act("contents-copy") && !!act("contents-keep"), note ? note.textContent : "none");
  act("contents-copy").click();
  await tick();
  check("contents: Copy to this controller copies Home Assistant's copy", JSON.stringify(wsCalls.at(-1)) === JSON.stringify({ type: "trimlight_local/contents", entity_id: "light.porch", action: "copy" }));
  STATE.copying = null;
  STATE.contents = { saved: null, differences: null };
  await reload("nocopy");
  const nocopy = $(".contents-note");
  check("contents: with no copy in Home Assistant, it offers a backup file or keeping the controller", !!nocopy && nocopy.querySelector("b").textContent === "This is a different controller."
    && !act("contents-copy") && !!act("restore-file") && !!act("contents-keep"), nocopy ? nocopy.textContent : "none");
  act("contents-keep").click();
  await tick();
  await reload("kept");
  check("contents: Keep this controller as it is clears the question", wsCalls.at(-1).action === "keep" && !$(".contents-note"));
  page.remove();
}

async function run() {
  const hash = location.hash.slice(1);
  if (hash.startsWith("page-")) {
    const page = makePage();
    await tick();
    const key = hash.slice(5).replace("-narrow", "");
    const view = { month: "schedules", list: "schedules", drawer: "schedules", allday: "schedules", clash: "schedules", saving: "schedules", holiday: "schedules", drag: "patterns", "settings-test": "settings" }[key] || key;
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
      inside(page).$$('[data-act="open"]').find((b) => b.textContent.includes("CANADA DAY")).click();
      await tick();
      const tiles = inside(page).$$(".colors .tile");
      const from = tiles[0].querySelector(".sw").getBoundingClientRect();
      const onto = tiles[tiles.length - 1].getBoundingClientRect();
      const at = (x, y) => ({ bubbles: true, composed: true, clientX: x, clientY: y, pointerType: "mouse", button: 0, pointerId: 1 });
      tiles[0].querySelector(".sw").dispatchEvent(new PointerEvent("pointerdown", at(from.left + 19, from.top + 19)));
      window.dispatchEvent(new PointerEvent("pointermove", at(from.left + 40, from.top + 19)));
      window.dispatchEvent(new PointerEvent("pointermove", at(onto.right - 20, onto.top + 30)));
    }
    if (key === "clash" || key === "saving") {
      inside(page).$$(".mini")[2].querySelectorAll('.g span[data-act="day"]')[14].click();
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
    if (key === "allday") {
      inside(page).$$(".mini")[6].querySelectorAll('.g span[data-act="day"]')[3].click();
      await tick();
    }
    if (key === "drawer") {
      inside(page).$$(".mini")[11].querySelectorAll('.g span[data-act="day"]')[9].click();
      await tick();
    }
    if (key === "effects") {
      inside(page).$('[data-act="fx"][data-key="3"]').click();
      await tick();
    }
    if (key === "settings-test") {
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
    await testUnreachable();
  }
}

run().catch((err) => check("harness ran without errors", false, err.stack)).finally(() => {
  if (results.length) document.getElementById("results").textContent = results.join("\n") + `\nDONE ${results.filter((r) => r.startsWith("FAIL")).length} failed of ${results.length}`;
});
