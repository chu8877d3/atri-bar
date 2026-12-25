# atri-bar

A floating top bar for Windows 11, built with **Zebar v3**. Works standalone, or with **GlazeWM** to show workspaces and open windows.

[简体中文](./README.zh-CN.md) · [Contributing](./CONTRIBUTING.md)

![Themes & Layouts](./resources/showcase-themes.png)

## Features

- **4 themes & 2 layouts**: `CLOUD`, `SAKURA`, `MATCHA`, and `MIDNIGHT`, with independent layout density (`regular` / `compact`) and numeral font (`mono` / `sans`) options.
- **Dual-mode system tray**: Switch between a floating icon grid and an in-bar horizontal drawer by right-clicking the tray button (`⌄`). Middle-click any tray icon to pin up to 4 icons to the bar.
- **System monitors**: CPU, memory (click `MEM` to toggle `%` and used `GB`), NVIDIA GPU via `nvidia-smi` (auto-hides if unavailable; right-click to pause), battery, network, and weather.
- **Media controls**: Reads Windows SMTC sessions with playback controls, left-click to focus the source window (when using GlazeWM and a matching window is found), and right-click to cycle between active media sources. Make sure SMTC is enabled in your media player.
- **Localization & custom apps**: Follows system language (`zh` / `en`) for weekdays, common built-in app names, and tooltips; supports per-process display name and icon overrides in `user-config.json`.
- **Bundled assets**: Inline SVG icons (no Nerd Font required) and locally bundled `zebar@3.3.1` SDK so the bar starts without external CDN requests (weather data still requires network access).

> Note: Currently tested on Windows 11 with a single display at 150% scaling. Other DPI scales and multi-monitor setups have not been tested yet.

![System Tray](./resources/showcase-tray.png)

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
  "trayMode": "popover",
  "trayShowCount": false,
  "trayHideSystemIcons": false,
  "memoryDisplay": "pct",
  "showAdjacentWorkspaces": true,
  "gpuBatteryPollSec": 15,
  "weather": {
    "enabled": true,
    "latitude": null,
    "longitude": null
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
| `font` | `"mono"` \| `"sans"` | `"mono"` | Monospace or system sans-serif numerals (both use `tabular-nums`) |
| `trayMode` | `"popover"` \| `"inline"` | `"popover"` | Floating icon grid or in-bar drawer (also toggleable via right-click) |
| `trayShowCount` | `true` \| `false` | `false` | Show overflow icon count next to the tray button |
| `trayHideSystemIcons` | `true` \| `false` | `false` | Hide duplicate Windows volume, battery, and network tray icons |
| `memoryDisplay` | `"pct"` \| `"gb"` | `"pct"` | Default memory unit (`%` or used `GB`; also clickable on the bar) |
| `showAdjacentWorkspaces` | `true` \| `false` | `true` | Show immediate empty neighbor workspaces (`N - 1`, `N + 1`) for mouse-only navigation |
| `gpuBatteryPollSec` | `3`–`120` | `15` | `nvidia-smi` polling interval in seconds while on battery |
| `weather` | object | `{ enabled: true, latitude: null, longitude: null }` | Pass optional fixed coordinates directly to Zebar's weather provider (leave `null` for IP geolocation, or set `enabled: false` to disable) |
| `apps` | object | `{}` | Per-process display name and `icon` override |

Available `icon` keys: `ai`, `code`, `terminal`, `browser`, `chat`, `folder`, `media`, `game`, `doc`, `shield`, `creative`, `settings`, `default`.

### GlazeWM Top Gap

`atri-bar` does not modify your GlazeWM keybindings or binding modes. To align tiled windows below the floating bar, set `gaps.outer_gap.top` in `%USERPROFILE%\.glzr\glazewm\config.yaml` and run `glazewm command wm-reload-config` (avoid force-killing `glazewm.exe`):

| Density | Zebar Preset | Widget Height | Island Height | Formula (`G` = side/bottom outer gap) |
| :--- | :--- | :--- | :--- | :--- |
| `regular` | `default` | `54px` | `34px` | `7 + 34 + G` (e.g. `54px`–`60px`) |
| `compact` | `compact` | `46px` | `28px` | `7 + 28 + G` (e.g. `50px` when `G = 15px`) |

Without GlazeWM, select the `standalone` or `standalone-compact` preset in Zebar instead of editing `zpack.json`.

## Controls

- **Windows icon (left)**: Click to cycle themes (`CLOUD` / `SAKURA` / `MATCHA` / `MIDNIGHT`).
- **Workspaces**: Click to focus; scroll wheel to switch active workspaces.
- **Window list**: Left-click to focus or minimize; middle-click to close; right-click to toggle centered floating.
- **Media & clock**: Click clock to toggle seconds; click media title to focus its source window; right-click the media capsule to switch between active SMTC sources.
- **System tray (`⌄`)**: Left-click to toggle; right-click `⌄` to switch between floating popover and inline drawer; middle-click any tray icon to pin/unpin (up to 4).
- **Audio**: Click to mute; scroll wheel to adjust volume.
- **Memory (`MEM`)**: Click to toggle `%` and used `GB`.
- **GPU**: Click to toggle temperature; right-click to pause or resume polling.

## Shell Command Permissions

`zpack.json` allows two scoped, read-only shell commands:
1. `nvidia-smi --query-gpu=... --format=csv,noheader,nounits`: reads GPU utilization, VRAM, and temperature.
2. `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File <pack-dir>\probe-apps.ps1 <names>`: restricted by regex to the installed Zebar pack directory (`\.glzr\zebar\` or `AppData\Roaming\zebar\downloads\`, without path traversal), reading `.exe` `FileVersionInfo` for unrecognized processes on demand.

## License

[MIT](./LICENSE)
