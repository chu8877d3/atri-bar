# atri-bar（Zebar v3 悬浮胶囊顶栏）

一套给 **Windows 11 + Zebar v3** 用的无描边悬浮胶囊顶栏，配合 **GlazeWM** 平铺窗口管理器最顺手（单独装 Zebar 也能跑，只是左侧不会显示工作区和窗口列表）。

[English](./README.md)

![四套主题与双尺寸预览](./resources/showcase-themes.png)

## 特点

- **全内联 SVG + 本地离线 SDK**：不用装 Nerd Font，不会出现图标变方框；已本地打包 `vendor/zebar.mjs`（`zebar@3.3.1`），断网环境也能直接启动。
- **4 套无描边配色**：`CLOUD` / `SAKURA` / `MATCHA` / `MIDNIGHT`，靠色块层级和轻阴影做区分，顶栏和托盘面板实时同步切换。
- **应用识别单一事实源 + 原生兜底**：只按 `(processName, className)` 识别软件（仅 UWP 宿主进程读标题），切网页或切歌不会污染应用名和图标；遇到未收录软件时按需调 `probe-apps.ps1` 读 `.exe` 自带的 `FileVersionInfo`（本地缓存 7 天），图标自动生成单色首字母徽章。
- **双形态系统托盘（防闪烁、防裂图、自定义缩放精准对齐）**：
  - **Win11 风格纯图标悬浮面板（`popover`，默认）**：后台预热，点开约 50ms 秒出；用物理像素坐标精准对齐（已适配 125% / 134% / 150% 等非标缩放与多屏）；自有位图缓存 + 防闪烁锁存 + 持久化固定排序，不再裂图或乱跳位。
  - **顶栏内横向抽屉（`inline`）**：右键点击顶栏上的托盘箭头按钮随时切形态；对任意托盘图标按中键可置顶到顶栏（最多 4 个）。
- **标准版与 80% 紧凑版同库共存**：一份代码同时支持标准尺寸（`54px` 顶栏 / `34px` 岛高）和 80% 紧凑尺寸（`46px` 顶栏 / `28px` 岛高），字体支持等宽数字与全局无衬线黑体，直接写进 `user-config.json` 就生效，拉更新不会冲突。
- **硬件与媒体细节**：
  - **内存（MEM）**：点击胶囊直接切百分比（`81%`）和已用 GB（`25.0G`）。
  - **GPU**：读 NVIDIA 独显占用与温度，插电 3 秒刷一次、离电自动降频到 15 秒省电，右键暂停/恢复轮询；无 N 卡机器自动停询隐藏。
  - **音乐兜底**：支持 Windows SMTC 切歌暂停，也内置了网易云音乐 3.x / QQ 音乐 / 酷狗 / 汽水等无 SMTC 播放器的窗口标题兜底，点击歌名自动跨工作区切过去聚焦。
- **中英文自动适配**：默认按系统语言自动切换星期、常用系统软件名和提示语，也可在配置里手动指定 `zh` 或 `en`。

![系统托盘双模式预览](./resources/showcase-tray.png)

## 安装方式

### 前置依赖

- [Zebar v3](https://github.com/glzr-io/zebar)（推荐 `v3.3+`）
- [GlazeWM](https://github.com/glzr-io/glazewm)（可选，用于工作区和窗口列表）

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### 方式一：Git 克隆安装（推荐，后续 `git pull` 一键更新）

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

因为 `user-config.json` 已加入 `.gitignore`，后续更新直接拉代码就行，不会覆盖你的个人配置：

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### 方式二：Zebar 官方市场

打开 Zebar 设置 -> **Marketplace** -> 搜索 `atri-bar` 直接安装。

### 启用皮肤

打开 Zebar 设置 -> **My widgets** -> 打开 `atri-bar` 里的 `main-bar`：
- 标准尺寸选 `default`（54px）
- 80% 紧凑尺寸选 `compact`（46px）

## 个人配置（`user-config.json`）

在 `atri-bar` 目录里把 `user-config.example.json` 复制一份改名为 `user-config.json`，按需改就行：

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
  "apps": {}
}
```

- `locale`：`"auto"`（按系统语言自动中/英）、`"zh"` 或 `"en"`。
- `density`：`"regular"`（默认 100% 标准版）或 `"compact"`（80% 紧凑版）。
- `font`：`"mono"`（等宽数字）或 `"sans"`（全局无衬线黑体，保留 `tabular-nums` 不抖动）。
- `trayMode`：`"popover"`（悬浮纯图标网格）或 `"inline"`（顶栏内横向抽屉），也可直接右键顶栏托盘按钮在线切换。
- `trayShowCount`：是否在托盘按钮旁显示数字（默认 `false`）。
- `trayHideSystemIcons`：是否隐藏音量/电池/网络重复系统托盘图标（默认 `false`）。
- `memoryDisplay`：内存默认显示 `"pct"`（百分比）或 `"gb"`（已用 GB），点顶栏 `MEM` 胶囊也能随时切。
- `gpuBatteryPollSec`：笔记本离电时的 `nvidia-smi` 轮询间隔秒数（默认 `15`）。
- `apps`：按进程名（不含 `.exe`）自定义应用显示名、单色图标（`ai`/`code`/`terminal`/`browser`/`chat`/`folder`/`media`/`game`/`doc`/`shield`/`creative`/`settings`/`default`）或 `isPlayer` 音乐兜底开关。

### GlazeWM 顶部间距换算

本皮肤不会动你的 GlazeWM 快捷键和自定义模式。如果希望平铺窗口和顶栏之间留出均匀间距，可以按下面公式改 `%USERPROFILE%\.glzr\glazewm\config.yaml` 里的 `gaps.outer_gap.top`（改完用 `glazewm command wm-reload-config` 热重载，不要直接强杀 `glazewm.exe`）：

| 档位 | Zebar 预设 | 窗口高度 | 岛高 | 推荐 `outer_gap.top`（`G` 为左右/下边距） |
| :--- | :--- | :--- | :--- | :--- |
| 标准版（`regular`） | `default` | `54px` | `34px` | `7 + 34 + G`（如 `54px`～`60px`） |
| 紧凑版（`compact`） | `compact` | `46px` | `28px` | `7 + 28 + G`（如 `G=15px` 时配 `50px`） |

不用 GlazeWM 的话，可以把 `zpack.json` 里对应预设的 `dockToEdge.enabled` 改成 `true`、`edge` 改成 `"top"`。

## 常用交互

- **最左侧 Windows 图标**：点击轮换 4 套主题。
- **工作区**：点击切换，鼠标滚轮翻切工作区。
- **窗口列表**：左键聚焦/最小化，中键关闭，右键居中浮动。
- **时钟与音乐**：点击时钟开关秒数；点击无 SMTC 播放器歌名自动切到对应工作区并聚焦窗口。
- **系统托盘（`⌄`）**：左键展开/收起，**右键 `⌄`** 切换悬浮面板与顶栏内抽屉；图标左键打开、右键系统原生菜单、中键置顶到顶栏（最多 4 个）。
- **音量**：左键静音，滚轮微调。
- **内存（MEM）**：点击切换 `%` 和 `G`。
- **GPU**：左键开关温度显示，**右键**暂停/恢复轮询。

## 只读命令权限说明

`zpack.json` 里仅声明了两条只读命令：
1. `nvidia-smi --query-gpu=...`：读取显卡负载、显存和温度。
2. `powershell ... -File <安装目录>\probe-apps.ps1 <进程名>`：正则严格限定只能调用 Zebar 本地安装目录或市场下载目录内的 `probe-apps.ps1`（不允许路径穿越），仅在遇到未收录进程时按需读一次 `.exe` 元数据。

## 开源协议

[MIT](./LICENSE)
