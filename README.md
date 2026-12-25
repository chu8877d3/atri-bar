# atri-bar

A floating pill top bar for **Windows 11 + Zebar v3** (optional **GlazeWM** support for workspaces and open windows).

[简体中文](./README.zh-CN.md) · [Contributing](./CONTRIBUTING.md)

![Themes & Density Showcase](./resources/showcase-themes.png)

## Features

- **Local Assets & Bundled SDK**: Uses inline SVG icons (no Nerd Font required) and bundles `zebar@3.3.1` locally in `vendor/zebar.mjs`, so the bar starts without external CDN requests (only the weather widget fetches data over the network).
- **4 Switchable Themes**: `CLOUD`, `SAKURA`, `MATCHA`, and `MIDNIGHT` — soft shadows without heavy borders, synced between the top bar and the tray popover.
- **Process-Based App Identification**: Resolves apps by `(processName, className)` (reading window titles only for UWP hosts) so switching browser tabs or tracks does not mix up labels or icons. Unlisted apps fall back to Windows `.exe` `FileVersionInfo` via `probe-apps.ps1` (cached for 7 days) and render a simple monogram badge.
- **Two System Tray Modes**:
  - **Floating Popover (`popover`, default)**: A Win11-style icon grid kept in a pre-warmed window to reduce open latency. Window size and position are computed in physical pixels to help avoid clipping under custom Windows DPI scaling (currently verified on a single 150% display; other scales and multi-monitor setups still need testing). Icon bitmaps are cached locally, brief empty notification frames hold the previous icon, and icon order is remembered.
  - **Inline Drawer (`inline`)**: Right-click the tray chevron (`⌄`) anytime to switch between the floating popover and an in-bar horizontal drawer. Middle-click any tray icon to pin up to 4 items to the top bar.
- **Regular & Compact Layouts**: Supports both **Regular (`54px` bar / `34px` island, monospace numerals)** and **Compact (`46px` bar / `28px` island, sans-serif numerals)** in the same codebase via `user-config.json`.
- **Hardware & Media Modules**:
  - **MEM**: 5-segment usage bar; click to switch between `%` (`81%`) and used `GB` (`25.0G`).
  - **CPU & GPU**: Simple sparklines. NVIDIA GPU stats are read via `nvidia-smi` (`3s` on AC, `15s` by default on battery), auto-hide after 3 consecutive failures on non-NVIDIA systems, and can be paused or resumed with right-click.
  - **Media**: Supports Windows SMTC controls, plus a window-title fallback for players that do not expose SMTC (such as NetEase Cloud Music, QQ Music, Kugou, MusicBee, and foobar2000) — clicking the title jumps to the player's workspace and window.
- **Auto Locale (`zh` / `en`)**: Follows the system language for weekdays, common system app names, and tooltips, or can be set manually in `user-config.json`.

![System Tray Showcase](./resources/showcase-tray.png)

## Installation

### Prerequisites

- [Zebar v3](https://github.com/glzr-io/zebar) (`v3.3+` recommended)
- [GlazeWM](https://github.com/glzr-io/glazewm) (optional, enables workspace switcher and window list)

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### Install via Git

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

Because `user-config.json` is gitignored, you can pull updates without overwriting your local settings:

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### Enable in Zebar

Open Zebar settings -> **My widgets** -> enable `atri-bar` (`main-bar`), using preset:
- `default` (`54px`) for Regular density
- `compact` (`46px`) for 80% Compact density

## Configuration (`user-config.json`)

Copy `user-config.example.json` to `user-config.json` inside your `atri-bar` folder:

```json
{
  "locale": "auto",
  "density": "regular",
  "font": "mono",
  "trayMode": "popover",
  "trayShowCount": false,
  "trayHideSystemIcons": false,
  "memoryDisplay": "pct",
  "gpuBatteryPollSec": 15,
  "apps": {
    "my-player": {
      "name": "My Player",
      "icon": "media",
      "isPlayer": true
    }
  }
}
```

| Field | Options | Default | Description |
| :--- | :--- | :--- | :--- |
| `locale` | `"auto"` \| `"en"` \| `"zh"` | `"auto"` | UI language for weekdays, built-in system app names, and tooltips |
| `density` | `"regular"` \| `"compact"` | `"regular"` | `regular` (100%, 34px island) or `compact` (80%, 28px island) |
| `font` | `"mono"` \| `"sans"` | `"mono"` | Monospace or system sans-serif numerals (both use `tabular-nums`) |
| `trayMode` | `"popover"` \| `"inline"` | `"popover"` | Floating icon grid or horizontal in-bar drawer (also right-clickable) |
| `trayShowCount` | `true` \| `false` | `false` | Show overflow icon count next to the tray chevron |
| `trayHideSystemIcons` | `true` \| `false` | `false` | Hide duplicate Windows volume/battery/network tray icons |
| `memoryDisplay` | `"pct"` \| `"gb"` | `"pct"` | Default memory readout (`%` or used `G`; also clickable on the bar) |
| `gpuBatteryPollSec` | `3`–`120` | `15` | `nvidia-smi` polling interval (seconds) when running on battery |
| `apps` | object | `{}` | Per-process display name, `icon`, or `isPlayer` override |

Available `icon` keys: `ai`, `code`, `terminal`, `browser`, `chat`, `folder`, `media`, `game`, `doc`, `shield`, `creative`, `settings`, `default`.

### GlazeWM Top Gap Alignment

`atri-bar` does not modify your GlazeWM keybindings or binding modes. To keep tiled windows evenly spaced below the floating pills, set `gaps.outer_gap.top` in `%USERPROFILE%\.glzr\glazewm\config.yaml` (then run `glazewm command wm-reload-config` instead of killing `glazewm.exe`):

| Density | Zebar Preset | Widget Height | Island Height | Formula (`G` = side/bottom outer gap) |
| :--- | :--- | :--- | :--- | :--- |
| `regular` | `default` | `54px` | `34px` | `7 + 34 + G` (e.g. `54px`–`60px`) |
| `compact` | `compact` | `46px` | `28px` | `7 + 28 + G` (e.g. `50px` when `G = 15px`) |

Without GlazeWM, set `dockToEdge.enabled: true` and `edge: "top"` in `zpack.json`.

## Controls

- **Left Windows Icon**: Click to cycle themes (`CLOUD` / `SAKURA` / `MATCHA` / `MIDNIGHT`).
- **Workspaces**: Click to focus, mouse wheel to switch active workspaces.
- **Window Strip**: Left-click focus/minimize, middle-click close, right-click toggle centered floating.
- **Media & Clock**: Click clock to toggle seconds; click fallback music title to jump to the player's workspace and window.
- **System Tray (`⌄`)**: Left-click to open/close, **right-click `⌄`** to switch between floating popover and inline drawer; middle-click any tray icon to pin/unpin (up to 4).
- **Audio**: Click to mute, mouse wheel to adjust volume.
- **Memory (`MEM`)**: Click to toggle `%` vs used `GB`.
- **GPU**: Click to toggle temperature, **right-click** to pause/resume GPU polling.

## Shell Command Permissions

`zpack.json` declares two scoped, read-only shell commands:
1. `nvidia-smi --query-gpu=... --format=csv,noheader,nounits`: reads GPU load, VRAM, and temperature.
2. `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File <pack-dir>\probe-apps.ps1 <names>`: restricted by regex to the installed Zebar pack directory (`\.glzr\zebar\` or `AppData\Roaming\zebar\downloads\`, without path traversal), reading `FileVersionInfo` for unrecognized process names on demand.

## License

[MIT](./LICENSE)
