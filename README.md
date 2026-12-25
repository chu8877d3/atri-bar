# atri-bar

An Apple-inspired, borderless floating pill top bar for **Windows 11 + Zebar v3** (best paired with **GlazeWM**, also works standalone).

[简体中文](./README.zh-CN.md)

![Themes & Density Showcase](./resources/showcase-themes.png)

## Highlights

- **Zero External Fonts, Zero Runtime CDN**: 100% inline monochrome SVG icons (no Nerd Font required) and a locally bundled `zebar@3.3.1` client (`vendor/zebar.mjs`) — works completely offline.
- **4 Switchable Tonal Themes**: `CLOUD`, `SAKURA`, `MATCHA`, and `MIDNIGHT` — soft shadows, zero harsh borders, synced live across the top bar and tray popover.
- **SSOT App Identity & Native Fallback**: Identifies apps strictly by `(processName, className)` so changing browser tabs or music tracks never corrupts app names or icons. Unknown apps automatically query Windows `.exe` `FileVersionInfo` (cached 7 days) and render matching monochrome monogram badges.
- **Dual System Tray Modes (Instant & Flicker-Free)**:
  - **Floating Pure-Icon Popover (`popover`, default)**: Pre-warmed Win11-style icon grid (~50ms open), DPI-invariant physical positioning (tested across 134% / 150% custom DPI), anti-blink latch for messaging apps, owned icon bitmaps (zero broken images), and persistent icon ordering.
  - **Inline Drawer (`inline`)**: Right-click the tray chevron anytime to toggle between floating popover and horizontal in-bar drawer. Middle-click any tray icon to pin up to 4 favorites to the top bar.
- **Dual Density & Font Presets**: Ships with both **Regular (`54px` bar / `34px` island, monospace numerals)** and **Compact (`46px` bar / `28px` island, sans-serif numerals)** in one codebase via `user-config.json`.
- **Smart Hardware Telemetry**:
  - **MEM**: 5-segment gauge + click to toggle `%` (`81%`) vs used GB (`25.0G`).
  - **CPU & GPU**: Live sparklines; NVIDIA GPU via read-only `nvidia-smi` with automatic battery backoff (`15s` on battery, `3s` on AC), auto-disable after 3 failures on non-NVIDIA machines, and right-click pause/resume.
- **Media Capsule with Non-SMTC Fallback**: Native Windows SMTC controls + automatic window-title fallback for players without SMTC (NetEase Cloud Music, QQ Music, Kugou, MusicBee, foobar2000, etc.) with cross-workspace jump on click.
- **Auto Locale (`zh` / `en`)**: Automatically adapts weekdays, system app labels, and tooltips to Chinese or English based on system locale (or override in `user-config.json`).

![System Tray Showcase](./resources/showcase-tray.png)

## Installation

### Prerequisites

- [Zebar v3](https://github.com/glzr-io/zebar) (`v3.3+` recommended)
- [GlazeWM](https://github.com/glzr-io/glazewm) (optional, enables workspace switcher & window strip)

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### Option 1: Install via Git (Recommended — easy `git pull` updates)

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

Because `user-config.json` is gitignored, future updates are simply:

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### Option 2: Zebar Marketplace

Open Zebar settings -> **Marketplace** -> search for `atri-bar` and install directly.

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
| `trayMode` | `"popover"` \| `"inline"` | `"popover"` | Floating pure-icon grid or horizontal in-bar drawer (also right-clickable) |
| `trayShowCount` | `true` \| `false` | `false` | Show overflow icon count next to tray chevron |
| `trayHideSystemIcons` | `true` \| `false` | `false` | Hide duplicate Windows volume/battery/network tray icons |
| `memoryDisplay` | `"pct"` \| `"gb"` | `"pct"` | Default memory readout (`%` or used `G`; also clickable on the bar) |
| `gpuBatteryPollSec` | `3`–`120` | `15` | `nvidia-smi` polling interval (seconds) when running on battery |
| `apps` | object | `{}` | Per-process display name, monochrome `icon`, or `isPlayer` override |

Available `icon` keys: `ai`, `code`, `terminal`, `browser`, `chat`, `folder`, `media`, `game`, `doc`, `shield`, `creative`, `settings`, `default`.

### GlazeWM Top Gap Alignment

`atri-bar` never modifies your GlazeWM keybindings or binding modes. To keep tiled windows cleanly spaced below the floating pills, set `gaps.outer_gap.top` in `%USERPROFILE%\.glzr\glazewm\config.yaml`:

| Density | Zebar Preset | Widget Height | Island Height | Formula (`G` = side/bottom outer gap) |
| :--- | :--- | :--- | :--- | :--- |
| `regular` | `default` | `54px` | `34px` | `7 + 34 + G` (e.g. `54px`–`60px`) |
| `compact` | `compact` | `46px` | `28px` | `7 + 28 + G` (e.g. `50px` when `G = 15px`) |

Without GlazeWM, set `dockToEdge.enabled: true` and `edge: "top"` in `zpack.json`.

## Controls

- **Left Windows Icon**: Click to cycle themes (`CLOUD` / `SAKURA` / `MATCHA` / `MIDNIGHT`).
- **Workspaces**: Click to focus, mouse wheel to switch active workspaces.
- **Window Strip**: Left-click focus/minimize, middle-click close, right-click toggle centered floating.
- **Media & Clock**: Click clock to toggle seconds; click fallback music title to jump straight to the player's workspace & window.
- **System Tray (`⌄`)**: Left-click to open/close, **right-click `⌄`** to switch between floating popover and inline drawer; middle-click any tray icon to pin/unpin (up to 4).
- **Audio**: Click to mute, mouse wheel to adjust volume.
- **Memory (`MEM`)**: Click to toggle `%` vs used `GB`.
- **GPU**: Click to toggle temperature, **right-click** to pause/resume GPU polling.

## Shell Command Permissions (Security Transparency)

`zpack.json` declares two strictly scoped, read-only shell commands:
1. `nvidia-smi --query-gpu=... --format=csv,noheader,nounits`: reads GPU load, VRAM, and temperature.
2. `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File <pack-dir>\probe-apps.ps1 <names>`: strictly anchored by regex to the installed Zebar pack directory (`\.glzr\zebar\` or `AppData\Roaming\zebar\downloads\`, no path traversal), reads `FileVersionInfo` for unrecognized process names on demand.

## License

[MIT](./LICENSE)
