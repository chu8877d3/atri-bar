# atri-bar

A floating top bar for Windows 11, built with **Zebar v3**. Works standalone, or with **GlazeWM** to show workspaces and open windows.

[简体中文](https://github.com/chu8877d3/atri-bar/blob/main/README.zh-CN.md) · [Contributing](https://github.com/chu8877d3/atri-bar/blob/main/CONTRIBUTING.md)

![Themes & Layouts](https://raw.githubusercontent.com/chu8877d3/atri-bar/main/resources/showcase-themes.png)

## Features

- **6 themes & 2 layouts**: 3 light (`CLOUD`, `SAKURA`, `MATCHA`) and 3 dark (`MIDNIGHT`, `TWILIGHT`, `OBSIDIAN`) themes, optional custom `themeCycle`, `autoTheme` following Windows light/dark mode, customizable left `brandIcon`, and independent layout density (`regular` / `compact`) and numeral font (`mono` / `sans`) options.
- **Shared popover panels**: Reuses a single pre-warmed popover window (zero extra WebView2 processes) across four left-click runtime panels — theme picker (left brand icon), month calendar + focus timer (clock), floating system tray (`⌄`), and audio/microphone mixer (volume). Right-click handles quick toggles without opening a panel, and middle-click pins up to 4 tray icons.
- **System monitors**: CPU, memory (click `MEM` to toggle `%` and used `GB`), NVIDIA GPU via `nvidia-smi` (auto-hides if unavailable; right-click to pause), battery, network, and weather.
- **Media controls**: Reads Windows SMTC sessions with optional playback buttons (`mediaShowControls`), hover marquee for long track titles, left-click to focus the source window (when using GlazeWM and a matching window is found), middle-click to play/pause, and right-click or scroll wheel to cycle between active media sources. Make sure SMTC is enabled in your media player.
- **Localization & custom apps**: Follows system language (`zh` / `en`) for weekdays, common built-in app names, and tooltips; supports per-process display name and icon overrides in `user-config.json`.
- **Bundled assets**: Inline SVG icons (no Nerd Font required) and locally bundled `zebar@3.3.1` SDK so the bar starts without external CDN requests (weather data still requires network access).

> Note: Live-tested on Windows 11 with a single display at 150% scaling; layout previews have also been checked at 100%, 125%, 150%, and 200% scaling. Multi-monitor setups have not been tested on physical hardware yet.

![Popovers & System Tray](https://raw.githubusercontent.com/chu8877d3/atri-bar/main/resources/showcase-popovers.png)

## Installation

### Prerequisites

- [Zebar v3](https://github.com/glzr-io/zebar) (`v3.3+` recommended)
- [GlazeWM](https://github.com/glzr-io/glazewm) (optional, for workspaces and open window list)

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### Install via Git

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

`user-config.json` is listed in `.gitignore`, so pulling updates keeps your local configuration intact:

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### Enable in Zebar

Open Zebar settings -> **My widgets** -> enable `atri-bar` (`main-bar`):
- With GlazeWM: `default` (`54px`) for `regular` density, or `compact` (`46px`) for `compact` density
- Standalone (without GlazeWM): `standalone` (`54px`) or `standalone-compact` (`46px`) — docks to top edge automatically

## Configuration (`user-config.json`)

Copy `user-config.example.json` to `user-config.json` in the `atri-bar` directory and restart Zebar:

```json
{
  "locale": "auto",
  "density": "regular",
  "font": "mono",
  "fontFamily": "",
  "monoFontFamily": "",
  "brandIcon": "windows",
  "themeCycle": [],
  "autoTheme": {
    "enabled": false,
    "light": "cloud",
    "dark": "midnight"
  },
  "trayMode": "popover",
  "trayShowCount": false,
  "trayHideSystemIcons": false,
  "memoryDisplay": "pct",
  "mediaShowControls": true,
  "showAdjacentWorkspaces": true,
  "windowListPush": true,
  "gpuBatteryPollSec": 15,
  "weather": {
    "enabled": true,
    "latitude": null,
    "longitude": null
  },
  "modules": {
    "keyboard": false
  },
  "apps": {
    "my-app": {
      "name": "My App",
      "icon": "code"
    }
  }
}
```

| Field | Options | Default | Description |
| :--- | :--- | :--- | :--- |
| `locale` | `"auto"` \| `"en"` \| `"zh"` | `"auto"` | Language for weekdays, built-in app names, and tooltips |
| `density` | `"regular"` \| `"compact"` | `"regular"` | `regular` (34px island) or `compact` (28px island), independent of `font` |
| `font` | `"mono"` \| `"sans"` | `"mono"` | Default numeric font style (`mono` or UI `sans`, both with `tabular-nums`) |
| `fontFamily` | string | `""` | Optional custom UI font family name(s), e.g. `"Inter, MiSans"` |
| `monoFontFamily` | string | `""` | Optional custom monospace/numeric font family, e.g. `"Maple Mono"` |
| `brandIcon` | string | `"windows"` | Left button icon: built-in (`windows`, `sparkle`, `cat`, `cherry`, `terminal`, `prism`), 1–2 characters, or a local `./user-*.svg` / `./user-*.png` file |
| `themeCycle` | string[] | `[]` | Subset of themes to cycle through (empty cycles all 6 themes) |
| `autoTheme` | object | `{ enabled: false, light: "cloud", dark: "midnight" }` | Follow Windows light/dark mode; `light`/`dark` also set right-click toggle targets |
| `trayMode` | `"popover"` \| `"inline"` | `"popover"` | Floating icon grid or in-bar drawer (also toggleable via right-click) |
| `trayShowCount` | `true` \| `false` | `false` | Show overflow icon count next to the tray button |
| `trayHideSystemIcons` | `true` \| `false` | `false` | Hide duplicate Windows volume, battery, and network tray icons |
| `memoryDisplay` | `"pct"` \| `"gb"` | `"pct"` | Default memory unit (`%` or used `GB`; also clickable on the bar) |
| `mediaShowControls` | `true` \| `false` | `true` | Show prev/play/next buttons on the media capsule (middle-click still toggles play/pause when hidden) |
| `showAdjacentWorkspaces` | `true` \| `false` | `true` | Show immediate empty neighbor workspaces (`N - 1`, `N + 1`) for mouse-only navigation |
| `windowListPush` | `true` \| `false` | `true` | Let expanded window titles push the clock and status indicators to the right, possibly off screen. Set to `false` to keep them in place. |
| `gpuBatteryPollSec` | `3`–`120` | `15` | `nvidia-smi` polling interval in seconds while on battery |
| `weather` | object | `{ enabled: true, latitude: null, longitude: null }` | Pass optional fixed coordinates directly to Zebar's weather provider (leave `null` for IP geolocation, or set `enabled: false` to disable) |
| `modules` | object | all `true` except `keyboard: false` | Toggle individual modules (`workspaces`, `windowList`, `media`, `clock`, `systray`, `audio`, `network`, `memory`, `cpu`, `gpu`, `battery`, `weather`, `keyboard`) |
| `apps` | object | `{}` | Per-process display name and `icon` override |

Available `icon` keys: `ai`, `code`, `terminal`, `browser`, `chat`, `folder`, `media`, `game`, `doc`, `shield`, `creative`, `settings`, `default`.

You can set `name` and `icon` independently. If you only set an icon, the bar keeps the built-in name or checks the executable's description and product name. When that information is unavailable, it uses the process name. If the process name is missing too, it shows a short window title.

You can also add a gitignored `user-custom.css` file in the `atri-bar` directory to override CSS variables or styles locally without conflicting with updates.

### GlazeWM Top Gap

`atri-bar` does not modify your GlazeWM keybindings or binding modes. To align tiled windows below the floating bar, set `gaps.outer_gap.top` in `%USERPROFILE%\.glzr\glazewm\config.yaml` and run `glazewm command wm-reload-config` (avoid force-killing `glazewm.exe`):

| Density | Zebar Preset | Widget Height | Island Height | Formula (`G` = side/bottom outer gap) |
| :--- | :--- | :--- | :--- | :--- |
| `regular` | `default` | `54px` | `34px` | `7 + 34 + G` (e.g. `54px`–`60px`) |
| `compact` | `compact` | `46px` | `28px` | `7 + 28 + G` (e.g. `50px` when `G = 15px`) |

Without GlazeWM, select the `standalone` or `standalone-compact` preset in Zebar instead of editing `zpack.json`.

## Controls

All modules follow one interaction grammar: **left-click** opens a panel (or primary action), **right-click** runs a quick toggle, **middle-click** triggers a direct power shortcut, and **scroll wheel** adjusts or steps through values.

- **Left brand icon**: Left-click opens the theme picker; right-click toggles `light` / `dark`; scroll wheel cycles themes.
- **Workspaces** Left-click to focus or scroll to switch workspaces. The `+N` badge counts additional apps, including those that share an icon.
- **Window list**: Left-click to focus or minimize; right-click to toggle centered floating; middle-click to close.
  When the list overflows, scroll with the wheel or click `›` to show full titles. Switching workspaces collapses the list.
- **Media & clock** Left-click the clock for the calendar and focus timer, right-click to toggle seconds, or middle-click to start or pause the timer. Click a media title to focus its source when one window can be identified. Hover to scroll long titles, right-click or scroll to switch sources, or middle-click to play or pause.
- **System tray (`⌄`)**: Left-click to open/close; right-click `⌄` to switch between floating popover and inline drawer; middle-click any tray icon to pin/unpin (up to 4).
- **Audio**: Left-click opens the audio & microphone mixer; right-click mutes playback; middle-click mutes the default microphone; scroll wheel adjusts volume.
- **Network**: Left-click to cycle between download rate, download + upload rate, and local IPv4 address.
- **Memory (`MEM`)**: Left-click to toggle `%` and used `GB`.
- **GPU**: Left-click to toggle temperature; right-click to pause or resume polling.

## Shell Command Permissions

`zpack.json` allows two scoped, read-only shell commands:
1. `nvidia-smi --query-gpu=... --format=csv,noheader,nounits`: reads GPU utilization, VRAM, and temperature.
2. `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File <pack-dir>\probe-apps.ps1 <names>`: restricted by regex to the installed Zebar pack directory (`\.glzr\zebar\` or `AppData\Roaming\zebar\downloads\`, without path traversal), reading `.exe` `FileVersionInfo` for unrecognized processes on demand.

## License

[GPL-3.0](https://github.com/chu8877d3/atri-bar/blob/main/LICENSE) (aligned with the bundled `zebar@3.3.1` client SDK; see [THIRD_PARTY_LICENSES.md](https://github.com/chu8877d3/atri-bar/blob/main/THIRD_PARTY_LICENSES.md)).
