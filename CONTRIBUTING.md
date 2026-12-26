# Contributing

Thanks for helping improve `atri-bar`. A few practical conventions keep the repository easy to share across machines with different screens and preferences.

## 1. Directory Layout & Local Config Isolation

- The repository root maps directly to `%USERPROFILE%\.glzr\zebar\atri-bar`, so you can clone straight into that folder and run it without copying files.
- Keep the two entry points at the root. `app.js` loads the main bar from `bar/` and `tray-popover.js` loads the panels from `popover/`. Put code they both use in `shared/`, which should not import either UI.
- `user-config.example.json` is the tracked template for defaults. Whenever you add a new option, add its default value there too.
- `user-config.json` and `user-apps.json` are listed in `.gitignore` and should stay local.
- Host-specific settings outside this folder (such as choosing `default` vs `compact` in `%USERPROFILE%\.glzr\zebar\settings.json`, or `outer_gap.top` in GlazeWM's `config.yaml`) are kept out of the repository.

## 2. Branches, Pull Requests & Configurability

- Keep `main` runnable. Create a branch (for example `feat/...` or `fix/...`), test your changes locally, and open a PR.
- Run `node --test tests/*.test.mjs` with Node 22 or newer. After moving a file, check that the widget's `includeFiles` in `zpack.json` still covers it.
- If a change affects personal preference or layout (sizing, fonts, default units, toggles, polling intervals), expose it as an option in `user-config.json` with a sensible default instead of hardcoding it over existing behavior.

## 3. Pulling Updates & Restarting Zebar

After changes are merged into `main`, pull in your local Zebar pack folder (gitignored `user-config.json` stays untouched):

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

Restart Zebar to apply changes. Stop the old process and wait 2 seconds so Windows releases the tray hook before relaunching (if you use GlazeWM, launch via `glazewm command shell-exec zebar` so it stays detached from your terminal):

```powershell
Get-Process zebar -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
glazewm command shell-exec zebar
```

Note: **Do not force-kill `glazewm.exe`**. GlazeWM hides windows on inactive workspaces with DWM cloaking, and force-killing it can leave those windows stuck hidden. Reload `config.yaml` with `glazewm command wm-reload-config` instead.

---

# 协作与开发约定（中文）

欢迎提交修复和改进。为了方便不同设备和习惯的人共用同一套代码，开发时按下面几条约定来就行。

## 1. 目录和本地配置隔离

- 仓库根目录直接对应 `%USERPROFILE%\.glzr\zebar\atri-bar`，直接 `git clone` 到这个目录就能运行，不需要额外拷贝文件。
- 两个入口都留在根目录。`app.js` 从 `bar/` 加载主栏，`tray-popover.js` 从 `popover/` 加载各个面板。两边共用的代码放进 `shared/`，这里的模块不引用主栏或浮窗。
- `user-config.example.json` 是默认配置模板，新增配置项时顺手把默认值也补进去。
- `user-config.json` 和 `user-apps.json` 已经加进 `.gitignore`，只在本地保存个人设置，不要提交到仓库。
- 仓库外面的本机配置（比如 `%USERPROFILE%\.glzr\zebar\settings.json` 选 `default` 还是 `compact` 预设，以及 GlazeWM 的 `outer_gap.top`）各改各的，不放进仓库。

## 2. 分支、PR 与可配置化

- `main` 分支保持随时可用，改动先从 `main` 切新分支（比如 `feat/xxx`、`fix/xxx`），本地验证没问题再提 PR。
- 用 Node 22 或更高版本跑 `node --test tests/*.test.mjs`。移动文件后，记得检查 `zpack.json` 里对应组件的 `includeFiles` 是否包含新路径。
- 涉及界面尺寸、字体、默认单位、开关或轮询间隔这类偏个人习惯的改动，尽量做成 `user-config.json` 里的配置项并给好默认值，不要直接写死覆盖原来的习惯。

## 3. 拉更新与重启 Zebar

PR 合并后，直接在本地目录拉最新代码即可（本地未追踪的 `user-config.json` 不会被覆盖）：

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

拉完后重启 Zebar 生效：先结束旧的 `zebar.exe`，等 2 秒让 Windows 释放旧的托盘钩子，再重新拉起（用 GlazeWM 的话优先走 `glazewm command shell-exec zebar`，避免随终端关闭退出）：

```powershell
Get-Process zebar -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
glazewm command shell-exec zebar
```

注意：**不要直接强杀 `glazewm.exe`**（GlazeWM 用 DWM cloak 隐藏非当前工作区的窗口，强杀可能导致这些窗口卡在隐藏状态，改了 `config.yaml` 用 `glazewm command wm-reload-config` 热重载就行）。
