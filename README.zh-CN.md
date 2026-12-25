# atri-bar（Zebar v3 悬浮胶囊顶栏）

一套给 **Windows 11 + Zebar v3** 用的悬浮胶囊顶栏，配合 **GlazeWM** 用最顺手（单独装 Zebar 也能跑，只是左边不会显示工作区和窗口列表）。

[English](./README.md) · [协作约定](./CONTRIBUTING.md)

![四套主题与双尺寸预览](./resources/showcase-themes.png)

## 做了哪些东西

- **全内联 SVG + 本地离线 SDK**：不用装 Nerd Font，不会出现图标变方框；`vendor/zebar.mjs` 已经把 `zebar@3.3.1` 打包在本地，断网也能直接跑（不用依赖外网 CDN）。
- **4 套无描边配色**：`CLOUD`、`SAKURA`、`MATCHA`、`MIDNIGHT`，靠色块和轻阴影区分层级，点最左边的 Windows 图标轮换，顶栏和托盘面板会一起切。
- **应用识别与兜底**：只看进程名和窗口类名来认应用（只有 UWP 宿主进程才读窗口标题），这样切网页或者切歌的时候，应用名和图标不会被标题带偏。遇到没收录的冷门软件，会按需跑一次 `probe-apps.ps1` 去读 `.exe` 自带的产品描述（本地缓存 7 天），图标自动画成首字母单色徽章。
- **两种系统托盘模式**：
  - **悬浮纯图标网格（`popover`，默认）**：按 Win11 原生托盘的思路做的纯图标小方格，后台先预热藏好，点开大概 50ms 就能出来。坐标和窗口大小直接按真实物理像素算，125%、134%、150% 这类非标准缩放或者多屏下也不会偏位、切边。图标位图由自己单独缓存，遇到聊天软件消息闪烁发的空帧会先留住上一帧，排序也会记住，不会裂图或乱跳。
  - **顶栏内横向抽屉（`inline`）**：右键点顶栏上的 `⌄` 按钮就能直接切回顶栏内横向展开；对任意托盘图标按中键可以置顶到顶栏（最多 4 个）。
- **标准版和 80% 紧凑版共用一套代码**：同一份代码同时兼容标准尺寸（54px 顶栏 / 34px 岛高）和 80% 紧凑尺寸（46px 顶栏 / 28px 岛高），字体也支持等宽数字和全局无衬线黑体，各自写在本地 `user-config.json` 里就行，拉更新不会打架。
- **内存、显卡和音乐细节**：
  - **内存（MEM）**：点一下就能在百分比（`81%`）和已用内存（`25.0G`）之间切换。
  - **显卡（GPU）**：调 `nvidia-smi` 读 NVIDIA 独显负载和温度，插电 3 秒刷一次，离电默认降到 15 秒减少唤醒独显耗电；右键点一下能手动暂停或恢复轮询（没有 N 卡的话连续失败 3 次就自动停掉隐藏）。
  - **音乐胶囊**：接入系统 SMTC 的播放器直接带切歌和暂停；没接 SMTC 的播放器（比如网易云音乐 3.x、QQ 音乐、酷狗、汽水音乐）内置了窗口标题兜底，点歌名会自动切去对应的工作区并聚焦窗口。
- **中英文自动切换**：默认按系统语言决定星期、系统软件名和提示文案，也可以在配置里手动固定成 `zh` 或 `en`。

![系统托盘双模式预览](./resources/showcase-tray.png)

## 安装和更新

### 需要先装什么

- [Zebar v3](https://github.com/glzr-io/zebar)（建议 `v3.3+`）
- [GlazeWM](https://github.com/glzr-io/glazewm)（可选，装了才有工作区和窗口列表）

```powershell
winget install glzr-io.zebar
winget install glzr-io.glazewm
```

### 方式一：Git 直接克隆到 Zebar 目录（推荐）

```powershell
git clone https://github.com/chu8877d3/atri-bar.git "$env:USERPROFILE\.glzr\zebar\atri-bar"
```

`user-config.json` 已经在 `.gitignore` 里排除了，后面更新直接拉代码就行，不会冲掉本地设置：

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

### 方式二：Zebar 官方市场

打开 Zebar 设置 -> **Marketplace** -> 搜 `atri-bar` 直接装。

### 在 Zebar 里启用

打开 Zebar 设置 -> **My widgets** -> 启用 `atri-bar` 里的 `main-bar`：
- 标准尺寸选 `default`（54px）
- 80% 紧凑尺寸选 `compact`（46px）

## 本地配置（`user-config.json`）

在 `atri-bar` 目录下把 `user-config.example.json` 复制一份改成 `user-config.json`，改完重启 Zebar 生效：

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
- `font`：`"mono"`（等宽数字）或 `"sans"`（全局无衬线黑体，保留等宽数字对齐，数值变化时不会左右晃）。
- `trayMode`：`"popover"`（悬浮纯图标网格）或 `"inline"`（顶栏内横向抽屉），右键点顶栏上的托盘按钮也可以随时切。
- `trayShowCount`：要不要在托盘按钮旁边显示数量（默认 `false`）。
- `trayHideSystemIcons`：要不要隐藏系统自带的音量、电池、网络重复图标（默认 `false`）。
- `memoryDisplay`：内存默认显 `"pct"`（百分比）还是 `"gb"`（已用 G），点顶栏 `MEM` 也能直接切。
- `gpuBatteryPollSec`：笔记本离电时 `nvidia-smi` 的轮询间隔秒数（默认 `15`）。
- `apps`：按进程名（不带 `.exe`）覆盖显示名称、单色图标（`ai`/`code`/`terminal`/`browser`/`chat`/`folder`/`media`/`game`/`doc`/`shield`/`creative`/`settings`/`default`）或者 `isPlayer` 音乐兜底标记。

### GlazeWM 顶部间距对照

这套皮肤不会动你的 GlazeWM 快捷键和自定义模式。如果想让平铺窗口和顶栏之间保持均匀间距，按下面公式改 `%USERPROFILE%\.glzr\glazewm\config.yaml` 里的 `gaps.outer_gap.top`（改完跑 `glazewm command wm-reload-config` 热重载，别直接杀 `glazewm.exe`）：

| 档位 | Zebar 预设 | 窗口高度 | 岛高 | 推荐 `outer_gap.top`（`G` 为左右/下边距） |
| :--- | :--- | :--- | :--- | :--- |
| 标准版（`regular`） | `default` | `54px` | `34px` | `7 + 34 + G`（比如 `54px`～`60px`） |
| 紧凑版（`compact`） | `compact` | `46px` | `28px` | `7 + 28 + G`（比如 `G=15px` 时正好配 `50px`） |

没装 GlazeWM 的话，把 `zpack.json` 里对应预设的 `dockToEdge.enabled` 改成 `true`、`edge` 改成 `"top"` 就行。

## 常用操作

- **最左侧 Windows 图标**：点击切换 4 套配色。
- **工作区**：点击切换，鼠标放上去滚轮翻切工作区。
- **窗口列表**：左键聚焦或最小化，中键关闭，右键居中浮动。
- **时钟与音乐**：点时钟开关秒数；点无 SMTC 播放器的歌名会自动切到对应工作区并聚焦窗口。
- **系统托盘（`⌄`）**：左键展开或收起，**右键 `⌄`** 在悬浮面板和顶栏内抽屉之间切换；对图标左键打开、右键弹原生菜单、中键置顶到顶栏（最多 4 个）。
- **音量**：左键静音，滚轮调音量。
- **内存（MEM）**：点击切换 `%` 和 `G`。
- **GPU**：左键开关温度显示，**右键**暂停或恢复独显轮询。

## 只读命令权限说明

`zpack.json` 里只放行了两条只读命令：
1. `nvidia-smi --query-gpu=...`：只读显卡负载、显存和温度。
2. `powershell ... -File <安装目录>\probe-apps.ps1 <进程名>`：正则写死了只允许执行 Zebar 本地包目录或市场下载目录里的 `probe-apps.ps1`（不接受路径穿越），只在遇到不认识的进程时读一次 `.exe` 元数据。

## 开源协议

[MIT](./LICENSE)
