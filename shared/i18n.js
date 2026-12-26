const WEATHER_LABELS = {
  en: {
    clear_day: 'Clear',
    clear_night: 'Clear',
    cloudy_day: 'Cloudy',
    cloudy_night: 'Cloudy',
    light_rain_day: 'Light rain',
    light_rain_night: 'Light rain',
    heavy_rain_day: 'Heavy rain',
    heavy_rain_night: 'Heavy rain',
    snow_day: 'Snow',
    snow_night: 'Snow',
    thunder_day: 'Thunderstorm',
    thunder_night: 'Thunderstorm',
  },
  zh: {
    clear_day: '晴',
    clear_night: '晴',
    cloudy_day: '多云',
    cloudy_night: '多云',
    light_rain_day: '小雨',
    light_rain_night: '小雨',
    heavy_rain_day: '大雨',
    heavy_rain_night: '大雨',
    snow_day: '雪',
    snow_night: '雪',
    thunder_day: '雷阵雨',
    thunder_night: '雷阵雨',
  },
};

const WINDOW_STATES = {
  en: {
    tiling: 'tiling',
    floating: 'floating',
    minimized: 'minimized',
    fullscreen: 'fullscreen',
  },
  zh: {
    tiling: '平铺',
    floating: '浮动',
    minimized: '最小化',
    fullscreen: '全屏',
  },
};

const BATTERY_STATES = {
  en: {
    charging: 'Charging',
    discharging: 'Discharging',
    full: 'Full',
    empty: 'Empty',
    unknown: 'Unknown',
  },
  zh: {
    charging: '充电中',
    discharging: '放电中',
    full: '已充满',
    empty: '电量耗尽',
    unknown: '未知',
  },
};

export const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
};

export function createStrings(locale) {
  const isZh = locale === 'zh';
  return {
    locale: isZh ? 'zh' : 'en',
    htmlLang: isZh ? 'zh-CN' : 'en',
    themeButtonTitle: isZh
      ? '左键选择主题 · 右键昼夜互切 · 滚轮翻切主题'
      : 'Left-click themes · Right-click light/dark · Scroll cycle themes',
    themeButtonAria: isZh ? '选择主题' : 'Choose theme',
    clockTitle: isZh
      ? '左键日历与计时 · 右键开关秒数 · 中键启停计时'
      : 'Left-click calendar & timer · Right-click seconds · Middle-click start/pause timer',
    timerDoneToast: isZh ? '专注计时完成' : 'Focus complete',
    timerToastStarted: isZh ? '计时：开始' : 'TIMER: STARTED',
    timerToastPaused: isZh ? '计时：已暂停' : 'TIMER: PAUSED',
    wsEmpty: name => (isZh ? `工作区 ${name}（空）` : `Workspace ${name} (Empty)`),
    wsOccupied: (name, names) =>
      isZh
        ? names
          ? `工作区 ${name}：${names}`
          : `工作区 ${name}`
        : names
          ? `Workspace ${name}: ${names}`
          : `Workspace ${name}`,
    wmResume: isZh ? '恢复 GlazeWM' : 'Resume GlazeWM',
    wmExitMode: label => (isZh ? `退出 ${label} 模式` : `Exit ${label} mode`),
    wmTilingH: isZh ? '平铺方向：水平（点击切换）' : 'Tiling: Horizontal (click to toggle)',
    wmTilingV: isZh ? '平铺方向：垂直（点击切换）' : 'Tiling: Vertical (click to toggle)',
    winState: state => (isZh ? WINDOW_STATES.zh[state] : WINDOW_STATES.en[state]) ?? state,
    winExpand: isZh ? '展开全部窗口标题' : 'Expand all window titles',
    winCollapse: isZh ? '收起窗口列表' : 'Collapse window list',
    winHints: isZh
      ? '左键聚焦/最小化 · 中键关闭 · 右键居中浮动'
      : 'Left-click focus/min · Middle-click close · Right-click float',
    mediaSource: (idx, total) => (isZh ? `播放源 ${idx}/${total}` : `Source ${idx}/${total}`),
    mediaFocusHint: isZh ? '左键聚焦' : 'Left-click focus',
    mediaSwitchHint: isZh ? '右键/滚轮切源' : 'Right-click / scroll switch',
    mediaMiddleToggleHint: isZh ? '中键播放/暂停' : 'Middle-click play/pause',
    mediaPrev: isZh ? '上一首' : 'Previous',
    mediaNext: isZh ? '下一首' : 'Next',
    mediaPlay: isZh ? '播放' : 'Play',
    mediaPause: isZh ? '暂停' : 'Pause',
    audioTip: (name, muted, vol, micMuted = false, hasMic = false) => {
      const base = isZh
        ? `${name || '音频'}：${muted ? '已静音' : `${vol}%`}`
        : `${name || 'Audio'}: ${muted ? 'Muted' : `${vol}%`}`;
      const micLine = hasMic
        ? isZh
          ? `麦克风：${micMuted ? '已静音' : '开启'}`
          : `Mic: ${micMuted ? 'Muted' : 'Active'}`
        : '';
      const hint = isZh
        ? '左键混音面板 · 右键静音输出 · 中键静音麦克风 · 滚轮调音量'
        : 'Left-click mixer · Right-click mute · Middle-click mute mic · Scroll volume';
      return [base, micLine, hint].filter(Boolean).join('\n');
    },
    micToastMuted: isZh ? '麦克风：已静音' : 'MIC: MUTED',
    micToastLive: isZh ? '麦克风：已开启' : 'MIC: ACTIVE',
    netNone: isZh ? '无网络连接' : 'No network',
    netDown: rate => (isZh ? `下载：${rate}/s` : `Down: ${rate}/s`),
    netUp: rate => (isZh ? `上传：${rate}/s` : `Up: ${rate}/s`),
    netIp: ip => `IP: ${ip}`,
    netClickHint: isZh ? '点击切换速率 / IP' : 'Click to cycle rate / IP',
    memTip: (usedGb, totalGb, pct) => {
      const base =
        usedGb && totalGb
          ? isZh
            ? `内存：${usedGb} / ${totalGb} GB (${pct}%)`
            : `RAM: ${usedGb} / ${totalGb} GB (${pct}%)`
          : isZh
            ? `内存：${pct}%`
            : `RAM: ${pct}%`;
      const hint = isZh ? '点击切换 % / GB' : 'Click to toggle % / GB';
      return `${base}\n${hint}`;
    },
    cpuTip: pct => (isZh ? `CPU 占用：${pct}%` : `CPU Usage: ${pct}%`),
    gpuLoad: pct => (isZh ? `负载：${pct}%` : `Load: ${pct}%`),
    gpuVram: (used, total) => (isZh ? `显存：${used} / ${total} GB` : `VRAM: ${used} / ${total} GB`),
    gpuTemp: temp => (isZh ? `温度：${temp}°C` : `Temp: ${temp}°C`),
    gpuPausedHint: isZh ? '轮询已暂停（右键恢复）' : 'Polling paused (right-click to resume)',
    gpuBatteryHint: sec =>
      isZh ? `电池省电模式（每 ${sec} 秒刷新）· 右键暂停` : `Battery power saver (${sec}s poll) · Right-click to pause`,
    gpuLiveHint: isZh ? '点击开关温度 · 右键暂停轮询' : 'Click toggle temp · Right-click pause polling',
    gpuPlaceholderTip: isZh ? 'GPU 轮询已暂停\n右键恢复' : 'GPU polling paused\nRight-click to resume',
    gpuToastPaused: isZh ? 'GPU：已暂停' : 'GPU: PAUSED',
    gpuToastLive: isZh ? 'GPU：已恢复' : 'GPU: LIVE',
    batteryPct: pct => (isZh ? `电量：${pct}%` : `Battery: ${pct}%`),
    batteryState: state => {
      const label = (isZh ? BATTERY_STATES.zh[state] : BATTERY_STATES.en[state]) ?? state;
      return isZh ? `状态：${label}` : `State: ${label}`;
    },
    batteryFullIn: dur => (isZh ? `充满还需：${dur}` : `Full in: ${dur}`),
    batteryRemaining: dur => (isZh ? `预计可用：${dur}` : `Remaining: ${dur}`),
    weatherTip: (status, temp) => {
      const label = (isZh ? WEATHER_LABELS.zh[status] : WEATHER_LABELS.en[status]) ?? (status || (isZh ? '未知' : 'unknown'));
      return isZh ? `天气：${label} (${temp}°C)` : `Weather: ${label} (${temp}°C)`;
    },
    keyboardTip: layout => (isZh ? `键盘布局：${layout}` : `Keyboard layout: ${layout}`),
    trayUnpinHint: isZh ? '中键取消置顶' : 'Middle-click to unpin',
    trayToggleTip: mode =>
      isZh
        ? mode === 'popover'
          ? '系统托盘（右键切换顶栏内展开）'
          : '展开/收起系统托盘（右键切换悬浮面板）'
        : mode === 'popover'
          ? 'System tray (right-click for inline drawer)'
          : 'Toggle system tray (right-click for floating popover)',
    trayToastPopover: isZh ? '托盘：悬浮面板' : 'TRAY: POPOVER',
    trayToastInline: isZh ? '托盘：顶栏展开' : 'TRAY: INLINE',
  };
}
