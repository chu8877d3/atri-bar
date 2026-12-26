# atri-bar

一个基于 **Zebar v3** 的 Windows 11 悬浮顶栏。可以单独使用，也可以配合 **GlazeWM** 显示工作区和窗口列表。

[English](./README.md) · [协作约定](./CONTRIBUTING.md)

![主题与布局预览](./resources/showcase-themes.png)

## 功能

- **6 套主题与 2 种布局尺寸**：内置 3 套浅色（`CLOUD`、`SAKURA`、`MATCHA`）与 3 套深色（`MIDNIGHT`、`TWILIGHT`、`OBSIDIAN`）配色，支持自定义轮换列表、跟随系统深浅色切换及自定义左侧标识；布局密度（`regular` / `compact`）与数字字体（`mono` / `sans`）可独立配置。
- **单浮窗多面板**：复用同一枚预热悬浮窗口（不额外增加 WebView2 进程），所有带浮卡的模块统一左键打开——左上角图标（主题选择）、时钟（月历与专注计时）、托盘按钮 `⌄`（悬浮托盘）与音量（音频与麦克风混音）；右键负责不弹面板的高频快捷切换。
- **系统状态监控**：显示 CPU、内存（点击 `MEM` 切换百分比与已用 `GB`）、NVIDIA 显卡（通过 `nvidia-smi` 读取，无独显时自动隐藏，右键可暂停轮询）、电池、网络及天气。
- **媒体控制**：基于 Windows SMTC 提供可选播放控制键（`mediaShowControls`），长歌名悬停滚动显示，左键聚焦来源窗口（需配合 GlazeWM 且匹配到对应窗口），中键播放/暂停，右键或滚轮在多个播放源间切换（若播放器未显示，请确认已在播放器设置中开启 SMTC）。
- **中英文与自定义应用**：跟随系统语言切换星期、常见系统应用名称和提示文案，并支持按进程名自定义显示名称与图标。
- **本地图标与 SDK**：使用内置 SVG 图标（无需安装 Nerd Font）及本地打包的 `zebar@3.3.1` SDK，启动不依赖外网 CDN（天气数据仍需联网获取）。

> 说明：目前在 Windows 11 单屏 150% 缩放环境下实盘使用，100% / 125% / 150% / 200% 缩放下的布局预览均已验证；物理多屏环境尚未实机测试。

![悬浮面板与系统托盘预览](./resources/showcase-popovers.png)

## 安装与更新

### 环境依赖

- [Zebar v3](https://github.com/glzr-io/zebar)（建议 `v3.3+`）
- [GlazeWM](https://github.com/glzr-io/glazewm)（可选，用于显示工作区与窗口列表）

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### 通过 Git 安装

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

`user-config.json` 已加入 `.gitignore`，后续更新时保留本地配置：

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### 在 Zebar 中启用

打开 Zebar 设置 -> **My widgets** -> 启用 `atri-bar` 中的 `main-bar`：
- 配合 GlazeWM：`regular` 布局选 `default`（54px），`compact` 布局选 `compact`（46px）
- 单独使用 Zebar：选 `standalone`（54px）或 `standalone-compact`（46px），自动为顶部预留工作区

## 本地配置（`user-config.json`）

将目录下的 `user-config.example.json` 复制为 `user-config.json`，修改后重启 Zebar 生效：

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
  "apps": {}
}
```

- `locale`：`"auto"`（跟随系统语言）、`"zh"` 或 `"en"`，用于控制星期、内置应用名及提示文案。
- `density`：`"regular"`（标准尺寸，34px 岛高）或 `"compact"`（紧凑尺寸，28px 岛高），与 `font` 相互独立。
- `font`：`"mono"`（等宽数字）或 `"sans"`（无衬线黑体，保留等宽数字对齐）。
- `fontFamily`：可选，自定义界面字体名（如 `"MiSans"`、`"Inter, HarmonyOS Sans SC"`），留空走默认字体栈。
- `monoFontFamily`：可选，自定义数字/等宽字体名（如 `"Maple Mono"`、`"Fira Code"`），留空跟随 `font` 设置。
- `brandIcon`：左侧按钮图标，可选内置名（`windows`/`sparkle`/`cat`/`cherry`/`terminal`/`prism`）、1～2 个自定义字符，或放在本目录下的本地图标文件（如 `"./user-brand.svg"` / `"./user-logo.png"`，命名需以 `user-` 开头，已自动加入 `.gitignore`）。
- `themeCycle`：左键/滚轮轮换的主题列表（留空则轮换全部 6 套）。
- `autoTheme`：`enabled: true` 时跟随 Windows 深浅色自动切换 `light` / `dark` 主题；这两个主题同时也作为右键昼夜互切的目标。
- `trayMode`：`"popover"`（悬浮面板）或 `"inline"`（顶栏内展开），右键托盘按钮也可切换。
- `trayShowCount`：是否在托盘按钮旁显示隐藏图标数量（默认 `false`）。
- `trayHideSystemIcons`：是否隐藏系统自带的音量、电池、网络重复图标（默认 `false`）。
- `memoryDisplay`：内存默认显示 `"pct"`（百分比）或 `"gb"`（已用 GB），点击顶栏 `MEM` 也可切换。
- `mediaShowControls`：是否在媒体胶囊显示上一首/播放/下一首按钮（默认 `true`，隐藏后仍可中键播放/暂停）。
- `showAdjacentWorkspaces`：是否在当前数字工作区左右显示紧邻的空工作区（默认 `true`）。
- `windowListPush` 默认开启。展开窗口标题时，时钟和右侧状态栏会向右移，空间不足时可能移出屏幕。设为 `false` 可以让它们留在原位。
- `gpuBatteryPollSec`：离电状态下 `nvidia-smi` 的轮询间隔秒数（默认 `15`）。
- `weather`：透传给 Zebar 天气模块的设置（`enabled` 控制开关；`latitude`/`longitude` 留 `null` 走默认 IP 定位，填写数字坐标可避免代理导致位置漂移）。
- `modules`：按模块控制显隐（`workspaces` / `windowList` / `media` / `clock` / `systray` / `audio` / `network` / `memory` / `cpu` / `gpu` / `battery` / `weather` 默认开启，`keyboard` 键盘布局默认关闭）。
- `apps`：按进程名（不含 `.exe`）自定义显示名称和图标（可选：`ai`/`code`/`terminal`/`browser`/`chat`/`folder`/`media`/`game`/`doc`/`shield`/`creative`/`settings`/`default`）。

`name` 和 `icon` 可以单独设置。只改图标时，顶栏会保留内置名称。遇到没收录的应用，顶栏会尝试读取程序的文件描述和产品名。读不到就用进程名，连进程名也没有时再显示一段窗口标题。

如需微调样式或覆盖主题变量，可在 `atri-bar` 目录下新建 `user-custom.css`（已加入 `.gitignore`，更新仓库不会覆盖）。

### GlazeWM 顶部间距

本主题不会修改 GlazeWM 的快捷键或模式配置。如需让平铺窗口与顶栏保持均匀间距，可调整 `%USERPROFILE%\.glzr\glazewm\config.yaml` 中的 `gaps.outer_gap.top`，修改后执行 `glazewm command wm-reload-config` 重载配置（不建议直接结束 `glazewm.exe` 进程）：

| 布局 | Zebar 预设 | 窗口高度 | 岛高 | 参考 `outer_gap.top`（`G` 为左右/下边距） |
| :--- | :--- | :--- | :--- | :--- |
| `regular` | `default` | `54px` | `34px` | `7 + 34 + G`（如 `54px`～`60px`） |
| `compact` | `compact` | `46px` | `28px` | `7 + 28 + G`（如 `G=15px` 时配 `50px`） |

如单独使用 Zebar，直接在 Zebar 预设中选择 `standalone` 或 `standalone-compact`，无需修改 `zpack.json`。

## 交互说明

全栏遵循同一套键位规则：**左键**打开面板（或主切换），**右键**执行快捷切换，**中键**直达开关或关闭，**滚轮**前后翻页或连续调节。

- **左侧标识图标**：左键打开主题选择器；右键昼夜互切；滚轮前后翻切主题。
- **工作区** 左键或滚轮切换工作区。`+N` 表示还有多少个应用没单独显示图标。比如 Chrome、Edge 和 Firefox 一起打开时，会显示一个浏览器图标和 `+2`。
- **窗口列表** 左键聚焦或最小化，右键切换居中浮动，中键关闭。窗口放不下时，用滚轮左右翻看，或点 `›` 查看完整标题。切换工作区后自动收起。
- **媒体与时钟** 左键点时钟打开日历和专注计时，右键开关秒数，中键开始或暂停计时。能确定播放窗口时，左键点歌名就能切过去。鼠标悬停时长歌名会自动滚动，右键或滚轮切换播放源，中键播放或暂停。
- **系统托盘（`⌄`）**：左键展开或收起；右键 `⌄` 切换悬浮面板与顶栏内展开；对图标左键打开、右键弹出原生菜单、中键固定到顶栏（最多 4 个）。
- **音量**：左键打开多设备与麦克风混音面板；右键静音输出；中键静音默认麦克风；滚轮调节音量。
- **网络**：左键在下载速率、上下行速率与局域网 IP 之间切换。
- **内存（MEM）**：左键切换 `%` 与已用 `GB`。
- **GPU**：左键开关温度显示；右键暂停或恢复轮询。

## 命令权限说明

`zpack.json` 仅声明了两条只读命令权限：
1. `nvidia-smi --query-gpu=...`：读取显卡负载、显存与温度。
2. `powershell ... -File <安装目录>\probe-apps.ps1 <进程名>`：通过正则限制仅允许调用 Zebar 本地目录或市场下载目录中的 `probe-apps.ps1`（不允许路径穿越），在遇到未收录进程时按需读取 `.exe` 版本元数据。

## 开源协议

[GPL-3.0](./LICENSE)（与内置的 `zebar@3.3.1` 客户端 SDK 协议保持一致，详见 [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)）。
