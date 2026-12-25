# 协作与开发约定

这个仓库主要用来同步 `atri-bar` 的代码，两边共用同一套源码，各自的尺寸、字体和显示习惯全部通过本地配置隔开（省得每次改完样式都来回发 zip 手动合并）。

## 1. 目录和配置隔离

- 仓库根目录直接对应 `%USERPROFILE%\.glzr\zebar\atri-bar`，直接 `git clone` 到这个目录就能跑，不用再额外复制文件。
- `user-config.example.json` 放在仓库里当默认模板，新增配置项时顺手把默认值也补到这里。
- `user-config.json` 和 `user-apps.json` 已经加进 `.gitignore`，只在本地保存个人设置，不要提交到仓库。
- 仓库外面的本机配置（`%USERPROFILE%\.glzr\zebar\settings.json` 选 `default` 还是 `compact` 预设，以及 GlazeWM 的 `outer_gap.top`）各改各的，不进这个仓库。

## 2. 分支与提 PR

- `main` 分支保持随时可用，不直接往上面推没验证过的改动。
- 改功能、修 Bug 或者调样式时，先从 `main` 切一条新分支（比如 `feat/xxx`、`fix/xxx`），验证没问题再提 PR，另一方看一眼没冲突就合进去。
- 涉及审美观或个人习惯的改动（比如高度、字体、默认展示格式、开关、轮询间隔），优先做成 `user-config.json` 里的配置项，不要直接写死把另一边的习惯盖掉。

## 3. 拉更新与重启 Zebar

PR 合并到 `main` 之后，本地直接拉最新代码就行（本地未追踪的 `user-config.json` 不会被覆盖）：

```powershell
git -C "$env:USERPROFILE\.glzr\zebar\atri-bar" pull
```

拉完后重启 Zebar 生效：先结束旧的 `zebar.exe`，等 2 秒让 Windows 释放掉旧的托盘钩子，再重新拉起（用 GlazeWM 的话优先走 `glazewm command shell-exec zebar`，避免随终端关闭退出）：

```powershell
Get-Process zebar -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
glazewm command shell-exec zebar
```

注意：**不要直接强杀 `glazewm.exe`**（GlazeWM 用 DWM cloak 隐藏其他工作区的窗口，强杀会导致非当前工作区的窗口全部卡在隐藏状态，改了 `config.yaml` 用 `glazewm command wm-reload-config` 热重载就行）。
