# Trimlight Edge: local Home Assistant control

Controls a Trimlight Edge controller over your LAN, with no cloud account and no internet. The protocol is described in [PROTOCOL.md](PROTOCOL.md). It is not made by or affiliated with Trimlight.

This integration was written by Claude, an AI model made by Anthropic, under my supervision.

**Status:** tested on a real controller (2026-11-08): on/off/timer, built-in effects, solid colour, saved effects and brightness changes all work, and so does reading the state back.

## 1. Test against your controller

Use the command-line tool first. Run it from any computer that can reach the controller's IP (Python 3.10 or newer, no extra packages):

```
cd tools
python trimlight_cli.py --host 192.168.1.50 status
python trimlight_cli.py --host 192.168.1.50 off
python trimlight_cli.py --host 192.168.1.50 on
python trimlight_cli.py --host 192.168.1.50 effect "Rainbow Wave" --brightness 180
python trimlight_cli.py --host 192.168.1.50 color 255 120 0
python trimlight_cli.py --host 192.168.1.50 timer
python trimlight_cli.py effects
python trimlight_cli.py discover --broadcast 192.168.1.255
```

`discover` only works from the controller's own subnet, because it uses broadcast.

Add `-v` to any command to print every frame sent and received. If something doesn't behave as expected, that output is what's needed to fix it.

The controller talks to one app at a time. While one is connected, an app on another device gets no answer until the first lets go, so close the phone app while you test.

## 2. Install in Home Assistant

With the Marketplace (in Settings, from Home Assistant 2026.11, which has HACS built in) or [HACS](https://hacs.xyz) on older versions:

1. Add `https://github.com/ayomomor/ha-trimlight-local` as a custom repository with the type **Integration**. The Marketplace asks you to connect a GitHub account first. In HACS it is under **⋮ → Custom repositories**.
2. Find **Trimlight Edge (Local)** and download it.
3. Restart Home Assistant.

Or by hand: copy `custom_components/trimlight_local` into your Home Assistant `config/custom_components/` folder, then restart Home Assistant.

Then:

1. Go to **Settings → Devices & services → Add integration → Trimlight Edge (Local)**.
2. Enter the controller's IP address on your home network, such as `192.168.1.50`. The form lists the controllers it found on Home Assistant's network, with their addresses; your router's list of connected devices shows it too.

The Home Assistant machine must be able to reach the controller on **TCP 8586**. Give the controller a fixed IP address (a DHCP reservation in your router). If its address changes anyway, Home Assistant finds it again by its device code, switches to the new address and tells you in a notification.

### A new address or a replacement controller

To change the address, go to **Settings → Devices & services → Trimlight Edge (Local) → ⋮ → Reconfigure** and enter the new IP address. This also works for a replacement controller.

When Home Assistant can't reach the controller, the Trimlight page says so, with a **Change the address** button that opens the integration. If it still can't reach it after 10 minutes, **Settings → Repairs** shows "Home Assistant can't reach the Trimlight controller", and its **Fix** button asks for the new address.

Home Assistant keeps a copy of the controller's setup: saved patterns and effects, schedules, daily schedules, the combined effect, lightning and snow, and the LED setup. After the address changes, and whenever a controller with different firmware answers, it compares that copy with what the controller holds. If the controller is missing any of it, the Trimlight page lists what's missing and asks whether to **Copy to this controller** or **Keep this controller as it is**, and a notification points there. Until you choose, Home Assistant keeps its copy and its sunset, sunrise and holiday settings as they are.

Copying keeps each schedule's number, so the sunset, sunrise and holiday settings Home Assistant keeps for it still apply. The controller takes about 15 seconds to save each schedule, so a copy with many schedules takes a few minutes; the page shows how far it has got.

Tested with Home Assistant 2026.10 and 2026.11.

## What you get

- **A Trimlight page in the sidebar**, installed with the integration. See below.
- **Light**
  - on/off: on means the lights are lit, in Manual mode or while a schedule runs in Schedule mode
  - brightness
  - RGB colour
  - your saved effects, by name (read from the controller's library)
  - all 180 built-in effects, with names matching the app
- **Mode select**
  - Off
  - Manual: whatever was last shown
  - Schedule: the schedules stored on the controller (the phone app calls it Timer; in automations the option is `timer`)
  - Choosing Off or Manual here is a change like any other; see [Schedule is the normal mode](#schedule-is-the-normal-mode).
- **Effect speed** (0–255) and **Effect length** (1–90 dots) sliders, and a **Reverse direction** switch.
  - They show the settings of the effect on the lights, including one started from the phone app.
  - Changing one updates the effect on the lights straight away.
  - Speed applies to every effect. Length and direction apply to built-in effects only.
  - When the lights are off or on Schedule, a change is kept and used for the next effect.
- **Schedules calendar**: the controller's schedules, one event per night, with the effect as the title and the schedule number in the description.
  - Enabled daily schedules appear too, marked "(daily)".
  - Schedules run when Mode is Schedule.
  - The calendar also shows in Home Assistant's own Calendar page.
- **Daily schedules 1 and 2**, on the device page under Configuration. Each has:
  - an on/off switch;
  - an effect;
  - a repeat setting: today only, every day, weekdays or weekend;
  - an on time and an off time.
- **Actions on the light**:
  - `show_pattern`: a custom pattern with your own colours, like the app's pattern editor. It is not saved on the controller.
  - `save_effect`: saves what the lights show now, or a pattern you give it, in the controller's library under a name. Saving under an existing name replaces that effect.
  - `rename_saved_effect`, `delete_saved_effect`.
  - `set_overlay`: lightning, snow or none over a saved effect.
  - `set_combined_effect`: the saved effects the combined effect plays in turn, and the minutes each plays.
  - `set_daily_schedule`: changes several settings of a daily schedule in one write. The controller pauses for about 8 seconds after each write.
  - `show_effect`: one of the 180 built-in effects with its speed, length, direction and brightness, in one command.
  - `start_music`: one of the 18 music effects, driven by the controller's audio input. Colour, length and sensitivity are optional and keep the controller's current settings.
  - `show_saved_effect`: shows a saved effect by its slot number (`effect_id`).
- **Follow music** switch and **Music delay** setting: see [Music played through Home Assistant](#music-played-through-home-assistant).
- **Actions on the calendar**: `set_schedule` adds a schedule, or changes one when given its `schedule_id`; `delete_schedule` deletes one. With `replace: true`, schedules that already have some of the dates make room: they are shortened, split or deleted, and one that follows a holiday skips those nights that year.
- **Light attributes**:
  - `overlays`: which saved effects have lightning or snow;
  - `combined_effect` and `combined_effect_interval`: the combined effect's contents and timing.

Example: a red, white and blue chase.

```yaml
action: trimlight_local.show_pattern
target:
  entity_id: light.roofline
data:
  mode: chase_forward
  colors: [red, white, "#0000ff"]
  dots: 5
  speed: 120
  brightness: 200
```

`mode` is one of the 21 pattern modes, for example `static`, `chase_forward`, `twinkle_fade`, `comet_middle_to_out`, `wave_backward`, `strobe`, `firework` or `inside_out`. Controllers with newer firmware also have `dissolve` and `juggle`; on older firmware these give an error.

`dots` is how many dots each colour covers. Give one number for all colours, or a list with one number per colour.

Example: save that pattern, then show it every night from Dec 1 to Dec 27, 16:30 to 23:00.

```yaml
action: trimlight_local.save_effect
target:
  entity_id: light.roofline
data:
  name: Porch flag
  mode: chase_forward
  colors: [red, white, "#0000ff"]
---
action: trimlight_local.set_schedule
target:
  entity_id: calendar.roofline_schedules
data:
  effect: Porch flag
  start_date: "2026-12-01"
  end_date: "2026-12-27"
  on_sun: sunset
  on_offset: -15
  off_time: "23:00"
```

Schedules can show saved effects and the combined effect, but not built-in effects directly; save a built-in effect first with `save_effect` while it is showing. The year in the dates is ignored: schedules repeat every year.

### Schedule is the normal mode

Schedule is the controller's normal mode: its schedules switch the lights on and off. A change made by hand is a short override, the way a thermostat holds a temperature:

- **What counts**: picking an effect, a colour, a scene or music, or turning the lights on or off, whether from the Trimlight page, Home Assistant, an automation or the Trimlight app.
- **How long**: on the Trimlight page you choose each time you select **Manual** (see below). A change made anywhere else lasts 1 hour. Then the controller goes back to Schedule, and the lights do whatever the schedules say at that moment. A schedule's own on or off time that falls inside the change is skipped: an effect turned on at 10 pm, with a schedule that switches off at 10:30 pm, stays on until 11 pm and then goes off.
- **Device → Changes from the phone app and automations** sets that length: 30 minutes, 1, 2 or 4 hours, or until changed.
- **On the page**: the line at the top says what is running, counts down the time left on a change, and says what the schedules do after that. **Schedule** hands the lights back at once.
- **In automations**: the services `trimlight_local.keep_change` and `trimlight_local.resume_schedule`, and the light's attributes `controlled_by` (`schedule`, `you` or `app`) and `back_to_schedule_at`.
- **Run by automations instead**: set the length to **Until changed**, and Home Assistant never switches the controller back to Schedule by itself.

```yaml
action: trimlight_local.keep_change
target:
  entity_id: light.roofline
```

### Music played through Home Assistant

The lights can follow a speaker, the way the phone app follows its own music player. Pick the speaker and a music effect on the Trimlight page's **Music** tab, choose **Music played through Home Assistant**, and tap **Follow music** (or turn on the **Follow music** switch).

- **What it follows**: songs Home Assistant can read itself, such as files in **My media** or a web address the speaker plays. Spotify, radio apps and other services don't share their sound, so the page says it can't follow them.
- **How**: Home Assistant decodes the song, splits it into the 16 frequency bands the phone app uses, and sends them to the controller ten times a second, in time with where the speaker says it is in the song.
- **Delay**: speakers buffer, so the lights may run ahead. Raise **Music delay** until they match; lower it if they lag.
- **When the song stops or is paused**, the lights go back to what they were showing before, schedule included.
- **Changing the lights during a song** takes over for the rest of that song; the next song is followed again.
- **The phone app** can't connect while a song is followed, because Home Assistant stays connected to stream it.

### Sunrise and sunset times

Any schedule's on or off time can follow sunset or sunrise, with an offset in minutes. Use `on_sun` / `off_sun` and `on_offset` / `off_offset` in place of `on_time` / `off_time`, or pick **Sunset** or **Sunrise** on the Trimlight page.

The controller only stores clock times. The phone app looks sunset up online once and stores that fixed time. Home Assistant does better, from its own location:

- **When you save**, it works out the clock time for the next night the schedule runs, and writes that.
- **Every day at noon**, it rewrites the time of each sun-following schedule that runs that day, since sunset moves a minute or two a day.
  - The controller pauses for about 15 seconds after each calendar-schedule change.
  - Noon is used because it is outside evening and early-morning on/off times.
- **The calendar** shows each night's own sun time.
- **If you change that schedule's time in the phone app**, Home Assistant notices at its next update and stops adjusting it, so the app's change stays. The schedule then shows a warning on the Trimlight page, and Home Assistant sends a notification. Choose sunset or sunrise again and save to follow it again.
- **Setting a clock time** for a daily schedule (for example with its time entity) stops that time following the sun.
- **A "Today only" daily schedule** gets its sun time when saved and isn't rewritten afterwards. Rewriting it would move it to the day of the rewrite.

Sun times use Home Assistant's **home location** (Settings → System → Home information), which must match its time zone. If it doesn't (for example, a location never set while the time zone is set), sunset comes out in the morning. The Trimlight page warns about that.

### Holidays that move

A schedule can follow a holiday whose date changes every year, instead of fixed dates: give `holiday` plus `holiday_start_offset` and `holiday_end_offset` (days from the holiday, negative is before) in place of `start_date` and `end_date`, or pick **Follow a holiday** on the Trimlight page.

```yaml
action: trimlight_local.set_schedule
target:
  entity_id: calendar.roofline_schedules
data:
  effect: Simple
  holiday: thanksgiving
  holiday_start_offset: -2
  holiday_end_offset: 4
  on_sun: sunset
  off_time: "23:00"
```

The page lists 57 holidays in groups:

- **US holidays**: the fixed ones (New Year's Day, Valentine's Day, St. Patrick's Day, Juneteenth, Independence Day, Halloween, Veterans Day, Christmas Eve, Christmas Day, New Year's Eve) and the moving ones (Martin Luther King Jr. Day, Presidents' Day, Mardi Gras, Good Friday, Easter, Mother's Day, Memorial Day, Father's Day, Labor Day, Grandparents Day, Columbus Day / Indigenous Peoples' Day, Election Day, Thanksgiving). Fixed dates could be an ordinary schedule too; they are listed so every holiday can be picked the same way.
- **Christian**: Ash Wednesday, Palm Sunday, Pentecost, Orthodox Christmas, Orthodox Easter.
- **Jewish**: Purim, Passover, Shavuot, Rosh Hashanah, Yom Kippur, Sukkot, Hanukkah. Jewish holidays begin at sunset the evening before, so a first night of -1 starts with that evening.
- **Islamic** (estimated: the actual day depends on the moon sighting): Eid al-Fitr, Eid al-Adha, Islamic New Year, the Prophet's Birthday.
- **Hindu, Sikh and Buddhist**: Holi, Vesak / Buddha Purnima, Raksha Bandhan, Janmashtami, Ganesh Chaturthi, Dussehra, Diwali, Guru Nanak Jayanti.
- **East Asian**: Lunar New Year, Dragon Boat Festival, Mid-Autumn Festival.
- **Other days**: Nowruz, Cinco de Mayo, Canada Day, Nigerian Independence Day, Day of the Dead, Boxing Day, Kwanzaa.

US and Christian dates are worked out by rule, for any year. The Jewish, Islamic, Hindu, Sikh, Buddhist, East Asian dates and Nowruz come from the holidays library that ships with Home Assistant, whose lunar calendars reach about ten years ahead (Indian holidays to 2035). Past that, the schedule stays where it is and the page says so.

The controller allows one schedule per night, so when two schedules want the same nights:

1. **Schedules with fixed dates always keep them.** Halloween on Oct 26-30 wins over Diwali when Diwali falls on Oct 29.
2. **US holidays win over every other holiday.** Thanksgiving week wins over Guru Nanak Jayanti when that falls on Nov 24.
3. **Otherwise the holiday that starts first wins.**

The schedule that loses skips that year and lights again the next year it gets its nights. If a US holiday needs nights another holiday's schedule is holding on the controller, that schedule is taken off first.

The controller only stores a month and day, and repeats them every year. So Home Assistant:

- **When you save**, writes the dates of the next nights the schedule gets, or the current ones while they are running.
- **Every day at noon**, moves each schedule on once its last night has passed.
- **Only writes dates once they can't come round early.** Diwali on Oct 17, 2028 can't be written in November 2026, or the controller would light it on Oct 17, 2027 too. Until it can, the schedule keeps its old dates if those can't come round either. Otherwise Home Assistant takes it off the controller and holds it. A held schedule shows on the Schedule tab with a dashed outline, saying when it next lights and when it goes back on.
- **The calendar** shows each year's own nights, without the years a schedule skips.
- **If you change its dates in the phone app**, stops moving it, as with sun times.

Example automation action. The examples here use a controller named Roofline; entity IDs follow your controller's name, so change `roofline` to match yours:

```yaml
action: light.turn_on
target:
  entity_id: light.roofline
data:
  effect: Red Green White Snake
  brightness: 200
```

### Where settings are stored

Schedules, saved effects, the combined effect and the LED setup are stored on the controller, which runs them even when Home Assistant is off. The controller only stores fixed times and dates, so the following are stored in Home Assistant, per controller, in its config folder:

- `.storage/trimlight_local.<id>.sun`: sunset and sunrise settings, and schedules that no longer follow them.
- `.storage/trimlight_local.<id>.holidays`: holiday settings, and schedules waiting for their dates.
- `.storage/trimlight_local.<id>.page`: Trimlight page settings (favourites, how long changes from the Trimlight app and automations last, when the current Manual change ends, and music settings).
- `.storage/trimlight_local.<id>.backup`: a copy of the controller's setup, updated whenever it changes, for copying onto a replacement controller.
- `trimlight_local/house-<id>.glb`: the 3D model of your house, if you uploaded one for the page's preview.

The Trimlight page's Device tab can also download a backup file with the controller's setup and the settings above, and restore one onto a controller. It asks before copying a file onto the controller.

These files are included in Home Assistant backups. When Home Assistant is off, the controller keeps the times and dates it was last sent; they are updated when Home Assistant starts. After moving to a new Home Assistant installation, or removing and adding the integration again, set the sunset, sunrise and holiday settings again on the affected schedules; the schedules stay on the controller with their last fixed times and dates. Removing the integration deletes these files.

## The Trimlight page

The integration adds **Trimlight** to the sidebar, a local stand-in for the phone app. There is nothing else to install. It uses Home Assistant's theme, light or dark.

- **At the top**:
  - **Off**, **Manual** and **Schedule**.
    - **Off** turns the lights off and pauses the schedules, for example while you're away, until you select Manual or Schedule.
    - **Manual** asks how long: 30 minutes, 1, 2 or 4 hours, until the schedule changes, or until you change it. On Effects and Scenes it starts with the effect or scene you picked, if any; on Live it keeps what is showing. A timed choice runs its full length, even past a schedule's own on or off time.
    - **Schedule** hands the lights back to the schedules.
  - The tabs: **Live**, **Effects**, **Music**, **Scenes**, **Schedule** and **Device**.
  - **⋮** has **Help**, which can start the walkthrough again, and links to the Device tab and to the integration. A short walkthrough shows the first time each Home Assistant user opens the page.
  - A line under the tabs says what is running: the schedule, a Manual change with a countdown of the time left, music, the lights being off, or a change made in the Trimlight app, with a button to the schedule or music, or back to the schedule.
  - If Home Assistant has been updated since the page was opened, a note at the top says to reload it.
  - Leaving the page while the lights are on Manual, after you switched them from Schedule, asks first: back to schedule, leave them on, or stay. Closing the tab gets the browser's own question, and the browser's back button a reminder afterwards with **Back to schedule**.
- **The preview** shows the house at night with the lights as they are now, dark when they are off. Drag it to turn the house, or use **Front** and **Back**. It is approximate: the pattern animations are timed from real lights, except Fade, which is a close guess, as are the built-in effects. The pencil changes the house (see [Your own house in the preview](#your-own-house-in-the-preview)).
- **Live**, where the page opens: the preview and what the lights are showing now, with its brightness, speed and segment size, **Browse effects**, lightning or snow, and **Save as scene**.
  - On Manual, everything changes the lights straight away: the sliders, lightning or snow, and a scene below.
  - On Schedule or Off, nothing here changes the lights. A cover over the settings says why, with **Switch to Manual** (or **Turn on**), which asks how long first and keeps the schedule's scene on. Selecting a scene below also asks how long, then shows it. While the lights follow music, the cover points to the Music tab.
  - Below: this month's and the coming scenes, tonight's schedule, and the controller's Home Assistant entities in a short list that scrolls; select one to open its details.
- **Schedule**:
  - **Daily schedules**: both daily schedules; select one to change it, with a 24-hour bar showing when it is on.
  - **Combined effect**: the saved effects it plays in turn, the minutes each plays, and a one-cycle timeline.
  - Views: **Year** (each schedule as a bar across the year, coloured like its scene; a waiting holiday schedule is dashed, at its next nights), **Month** (multi-day bars) and **List**. The list shows each schedule under its holiday, or its dates when it doesn't follow one, with its times, effect and any notes, such as the years a holiday schedule skips.
  - Select a schedule to change it, or a day in the Month view to open its schedule or add one starting that day. **Add schedule** adds one too. The editor opens at the side. A new schedule starts at sunset and ends at midnight.
  - On and off times can be clock times or follow sunset or sunrise, with an offset before or after. Times, dates and offsets use Home Assistant's own time, date and offset controls.
  - **All day** runs a schedule from midnight at the start of its first date to midnight at the end of its last date. The controller stores it as 00:00 to 23:59, as the Trimlight app does, so the lights are off for the last minute of each day. Home Assistant's calendar shows these as all-day events.
  - Dates can be the same every year, or follow a holiday such as Easter or Thanksgiving. Choosing a holiday picks the scene with its name, if there is one and no effect was picked yet. The editor previews the coming three years and flags any that would overlap another schedule.
  - The controller allows one schedule per date. Saving dates another schedule already has asks before overwriting it, and says what happens to it: it's shortened, split in two or deleted, or, if it follows a holiday, it skips that year.
- **Scenes**: the patterns and effects saved on the controller.
  - Search, filter by this month, scheduled or not scheduled, and see them by the month their schedule runs. A pattern on the lights that isn't saved is offered for saving.
  - Tapping a pattern opens it. While the lights are on Manual, it also shows on the lights straight away and your edits show live; while they are on Schedule, **Show on lights** or **Manual** shows it.
  - Colours are tiles, with dot counts, a palette, any custom colour, and "no colour" for unlit dots. Drag a tile to move it along the lights, or drag a palette colour onto a tile to change it; on a phone, drag by the colour circle.
  - Also here: animation, speed, brightness, lightning or snow, **New scene**, **Save**, rename and delete.
  - Lightning and snow belong to a saved effect, so they only show when the controller plays that effect from its memory. Tapping a saved pattern plays it that way, and so does turning one on with Manual. Live edits are sent as a preview, which shows without its lightning or snow.
- **Effects**: all 180 built-in effects.
  - Search, filter by motion (snake, wave, comet…) or colour, and star favourites; favourites are kept in Home Assistant.
  - Tapping one picks it, and shows it on the lights while they are on Manual. Speed, length, brightness and direction sit beside it. **Save as scene** puts it in the controller's library so schedules can use it. The controller saves whatever is showing, so saving shows the effect; lights that were on Schedule go back to it afterwards.
- **Music**: the 18 music effects, with colour, length and sensitivity, driven by the controller's own audio (AUX) input or by a speaker playing music through Home Assistant.
- **Device**:
  - The controllers, and this controller's Home Assistant entities.
  - The controller's name (the name the phone app shows).
  - **LED setup**, for when lights are added or replaced. Every change here is a trial: the lights switch to Manual, and the change is undone after a minute unless you tap **Keep**. **Undo** puts it back straight away. Either way, the effect and mode from before come back.
    - **Test colours**: red, green, blue, white, or blocks of all four, on every light.
    - **LED chip**: tap a chip type to try it. Flickering or random colours mean the chip type is wrong.
    - **Colour order**: tap one to try it, or use **Find the right order**: it shows red, then green, and asks what colour you see each time. It works out the order from your two answers, then asks you to check it.
    - **Ports**: each output's first and last dot, and whether it is used. **Try** sends all four.
  - The controller's clock, firmware and address, the integration version, and **Change the address**, which opens the integration, where **⋮ → Reconfigure** changes it.
  - **Backup**: when Home Assistant's copy of the controller's setup was last updated, **Download a backup**, and **Restore from a file…**, which asks before copying the file onto the controller.
  - **House preview**: the house the preview shows.
  - **Changes from the phone app and automations**: how long those last, since they can't ask.

With more than one controller, a picker appears in the header. On a phone, the menu button at the top left opens the sidebar.

### Your own house in the preview

The preview shows a plain house. To see your lights on your own house, upload a 3D model of it on the Device tab, under **House preview**. Each controller has its own. Only administrators can upload or remove one.

The model needs to be:

- a `.glb` file, up to 50 MB.
- life-size in metres, with the front of the house facing forward.
- drawn with a line along each run of lights, named after the port it's plugged into: `port 1`, `port 2` and so on.

The preview shows the house at night. Materials named `wall`, `roof`, `trim`, `glass`, `lamp` or `drive` get the plain house's night colours; other materials are darkened.

There are two ways to make one.

#### With an AI assistant

Paste this into an AI assistant that can make files or web pages, and attach photos of the front and back of your house:

```text
Please make a 3D model of my house for the Trimlight page in Home Assistant, which shows my roofline lights on it. I've attached photos of the front and back.

Give me a .glb file. If you can't make files, make one web page that builds the model with three.js and has a "Download .glb" button that saves it with three.js's GLTFExporter (binary: true).

The model must follow these rules:
- glTF 2.0 binary (.glb), under 50 MB.
- Life-size in metres, Y up, the ground at y = 0, and the front of the house facing +Z. Left and right always mean as seen from the street.
- Simple shapes are enough: walls, roofs, windows, doors, the garage door, the porch and the driveway. No textures.
- Name the materials: wall, roof, trim (doors, garage door, fascia), glass (windows), lamp (outdoor lights) and drive (driveway and paths).
- For each run of lights, add a line (a three.js Line, or a mesh with LINE_STRIP mode) along the roof edge where the lights are, 5 cm out from the edge so the roof doesn't hide it. Name it after the controller port the lights are plugged into: "port 1", "port 2" and so on. Put its points in the order the lights run, starting where the strip starts. A line can turn corners, for example up one side of a gable and down the other. Only when the lights jump to an edge that isn't connected, add another line named "port 1 b", "port 1 c" and so on, in order.

Before you start, ask me what you need: the size of the house (width, depth, number of floors), the roof shapes, which roof edges have lights, which port each run is on, and where each run starts.
```

Then upload the `.glb` file it gives you.

#### With Blender

1. Build or import your house. Blender works in metres; keep it life-size.
2. Turn it so the front of the house faces you in Blender's Front view.
3. For each run of lights, make an object with just that edge:
   - Select the house, press Tab, and select the roof edges where the lights are.
   - Press Shift+D, then right-click to leave the copy in place, then P → **Selection**.
   - Press Tab again, and in the Outliner, rename the new object `port 1` (or the port it's plugged into).
   - Where the house has no edge to copy, draw one: **Add → Mesh → Plane**, Tab, A, M → **At Center**, then Ctrl+right-click along the roof to add points.
4. **File → Export → glTF 2.0**. Choose **glTF Binary (.glb)**, and under **Data → Mesh**, turn on **Loose Edges**.

Lights on a copied edge may run either way in the preview; on a drawn one, they run in the order you drew it.

## Example dashboard

The Trimlight page does everything above. If you'd also like the light and the schedules on a dashboard, a separate Trimlight dashboard is easiest, and it gets its own place in the sidebar. (Recent Home Assistant versions start with an auto-generated dashboard, Home and Areas, which only takes extra cards after **Take control**, and that stops it updating itself.)

1. Go to **Settings → Dashboards → Add dashboard → New dashboard from scratch**.
2. Title it "Trimlight" and tick **Add to sidebar**.
3. Open it. To get the ready-made layout, choose **pencil → ⋮ → Raw configuration editor** and replace everything with [dashboard.yaml](dashboard.yaml). That layout has:
   - the light, Mode and effect controls;
   - the schedules calendar and both daily schedules.

## Limitations

- Home Assistant shows the effect and brightness the controller reports, including changes made from the phone app or by schedules (within one 30 s poll). For a solid colour the controller doesn't report the colour, so Home Assistant shows the last colour it set.
- The controller doesn't acknowledge commands and occasionally ignores one. For a change to its memory, Home Assistant notices and sends it again (see below). For anything else, it corrects its display at the next poll; turning the light on again resends the command.
- The Trimlight page works like the phone app: a tap shows its result at once and the command goes out in the background. A small "Saving" sign in the header shows while changes are still being confirmed, and a message appears only if one fails.
- A solid colour has no separate brightness on the controller, so brightness is applied by scaling the colour.
- A saved effect at its stored brightness is shown as saved. At any other brightness, its pattern is re-sent with the new brightness; the copy saved on the controller is not changed.
- The controller talks to one app at a time and ignores other devices while one is connected. So Home Assistant connects only while it needs to, and the phone app can get in the rest of the time:
  - **Polls**: connect, read the state and hang up, about 1–2 s every 30 s.
  - **Changes**: the connection stays open for 10 s after the last one, so several quick changes share it.
  - **While another app has the controller** (normally the Trimlight app on a phone), polls keep the last known state, the light's `controller_busy` attribute is true, and the Trimlight page shows a warning.
  - **A change made in Home Assistant meanwhile** waits up to 30 s for the app to let go, then fails with a message saying so. The daily schedule update tries again 10 minutes later.
- Home Assistant polls every 30 s. Each poll also sets the controller's clock, using Home Assistant's timezone, as the app does when it connects.
- Changes to the controller's memory are checked the same way:
  - **Covered**: saved effects, schedules, overlays and the combined effect.
  - **How**: the controller never confirms a change, so Home Assistant reads it back straight after. If the change isn't there, it sends it again, up to three times, before reporting an error.
  - **Any mode**: the phone app only makes these changes in Manual mode, but the controller accepts them in any mode (tested), so changing schedules doesn't turn the lights on.
  - **Schedule changes are slow to confirm**: after one, the controller ignores everything for 10–20 seconds, so the action takes that long to finish.
- The app's checks are applied here too:
  - at most 60 saved effects and 60 calendar schedules;
  - one calendar schedule per date;
  - the two daily schedules can't overlap;
  - an effect used by a schedule or the combined effect can't be deleted.
- Following music played through Home Assistant needs the song itself, so it can't follow Spotify, radio apps or other streaming services.
- Changing the colour order and renaming the controller have been tested on a real controller. Changing the chip type or the ports follows the app's byte layout, but hasn't been tried on one yet. The one-minute trial is there so a wrong setting puts itself back.
- Not included:
  - Wi-Fi setup;
  - firmware updates.

## Debug logging

```yaml
logger:
  logs:
    custom_components.trimlight_local: debug
```

## Tests

- **Client and protocol**: `python -m unittest discover -s tests` (no dependencies).
- **Home Assistant integration**: `pip install pytest-homeassistant-custom-component holidays numpy`, then `pytest` from this folder. Run the client tests separately: Home Assistant's test plugin blocks the local socket they use.
- **Page**: open `tests/panel/harness.html#test` in a browser. It clicks through every tab of the page against a simulated Home Assistant, and lists PASS/FAIL lines.
  - `#page-schedule` (or `live`, `effects`, `music`, `scenes`, `device`) shows a tab.
  - Add `-dark` for the dark theme and `-narrow` for the phone layout.
