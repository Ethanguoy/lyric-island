# 歌词灵动岛 & 任务栏歌词 · NonsPlayer 插件

给 [NonsPlayer](https://github.com/Miaoyww/Nons) 用的毛玻璃歌词胶囊：既能悬浮在桌面上像「灵动岛」一样吸附屏幕边缘，也能直接嵌进 Windows 任务栏里显示同步歌词。

> 这是独立的社区插件，与 NonsPlayer 项目没有隶属或官方背书关系；"NonsPlayer" / "Nons" 仅用于说明兼容目标。

![任务栏模式演示](docs/screenshots/demo-taskbar.gif)

![灵动岛拖拽吸附演示](docs/screenshots/demo-island.gif)

![任务栏模式](docs/screenshots/taskbar.png)

![悬停模式](docs/screenshots/island.png)

## 功能

- **毛玻璃胶囊**：透明独立窗口 + 半透明深色渐变 + 背景模糊，胶囊后面的桌面、窗口内容会被实时模糊。不调用系统 Acrylic，纯 CSS 实现。
- **任务栏模式**：把歌词条放进 Windows 任务栏空白区（左 / 中 / 右 / 自定义位置），真正位于任务栏带内，而不是悬在任务栏上方。
- **灵动岛模式**：可拖到屏幕任意位置，靠近边缘或四角时胶囊会像水滴一样被拉出一点形变，松手带回弹动画吸附到边缘；吸附位置和自由坐标都会记住。
- **同步歌词**：逐字高亮扫描、翻译 / 歌手副行、长歌词自动水平循环滚动，短歌词保持静止。
- **播放控制**：胶囊右侧有上一首 / 播放暂停 / 下一首三个按钮，播放中显示暂停图标，未播放时显示播放图标；点按钮不会误触拖动。
- **可调外观**：宽度（默认 350px）、字号（默认 15px）、显示封面、显示翻译、鼠标穿透、显示开关。
- **任务栏置顶保活**：Windows 任务栏本身是 topmost，点击任务栏后会把胶囊压到下面。插件用一个隐藏的 PowerShell 助手，在检测到胶囊被任务栏遮住时把它重新置顶，所以点击任务栏后胶囊很快会回到最上层。
- 设置页在 Nons 的「工具」里：`歌词灵动岛 · 任务栏歌词`。

![设置页](docs/screenshots/settings.png)

![外观设置](docs/screenshots/settings-appearance.png)

## 安装

1. 下载本仓库 [Releases](../../releases) 里的 `lyric-island-1.0.0.zip`。
2. 打开 Nons → 设置 → 插件 → 安装，选择这个 ZIP（也可以直接拖进去）。
3. 启用插件并按提示确认权限。
4. 打开 工具 → `歌词灵动岛 · 任务栏歌词`，选择显示模式。

首次安装默认是**任务栏模式 · 左侧**，宽度 350px，字号 15px，显示封面和翻译。

### 从源码构建

```bash
pnpm install
pnpm build
```

`pnpm build` 会做 TypeScript 检查与打包，输出 `dist/` 和 `lyric-island-<版本>.zip`。

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `player:read` | 读取当前歌曲、播放状态、进度和歌词 |
| `player:control` | 上一首 / 播放暂停 / 下一首 |
| `storage` | 保存设置、窗口位置等插件配置 |
| `ui` | 在 Nons 工具页提供设置界面、在主窗口挂载自动启动组件 |
| `window:manage` | 创建并控制独立歌词窗口 |
| `process:spawn` | **仅任务栏模式**：启动隐藏的 PowerShell 置顶助手 |

`process:spawn` 是敏感权限：助手脚本以 UTF-16LE + Base64 通过 `-EncodedCommand` 传入，只做「检测胶囊是否被任务栏盖住，是则重新置顶」这一件事，不写入文件、不联网。如果系统禁用 PowerShell 或你不愿授予该权限，灵动岛模式仍然完全可用；任务栏模式下胶囊也能显示和控制播放，只是点击任务栏后可能需要切换一下窗口才会重新置顶。

## 已知限制

- 仅支持 Windows（任务栏模式和置顶助手都是 Windows 专属）。在其他平台 `process:spawn` 和 `window:manage` 会被宿主拒绝。
- 毛玻璃是 CSS `backdrop-filter`，需要 Nons 透明插件窗口能正常模糊背景；部分显卡 / 系统设置下系统会关闭背景模糊，此时胶囊会退化为半透明背景。
- 任务栏模式请把胶囊放在任务栏左侧空白区或调窄宽度，避免遮住系统托盘图标。如果和 Nons 内置桌面歌词重叠，可在 Nons 设置 → 外观 / 歌词中关闭内置桌面歌词。
- 极端低权限账号或音源返回受限时，Nons 本身可能无法播放某些歌曲（例如选 Hi-Res 又关闭「允许音质降级」），这与插件无关。

## 开发

```
frontend/
  index.tsx      入口导出：ControllerWindow / LyricIslandPage / AutoStart
  Island.tsx     独立窗口：毛玻璃胶囊、歌词渲染、拖动吸附、播放按钮
  IslandPage.tsx 设置页：显示模式、宽度、字号、开关
  config.ts      几何计算：屏幕指标、任务栏带、吸附、持久化格式
  guard.ts       任务栏置顶助手（process:spawn）
  useLyrics.ts   播放状态 / 歌词 / 封面订阅
  lyrics.ts      AMLL 歌词解析（LRC / QRC / TTML / YRC）
  window.ts      创建 / 更新 / 关闭独立窗口
  AutoStart.tsx  主窗口里的自动启动组件
```

依赖：`@nonsplayer/plugin-sdk@3.0.0`、`@applemusic-like-lyrics/lyric@1.1.0`、`@tauri-apps/api`。

### 与宿主内部命令的关系

当前公开的 Nons 插件 API 不提供歌词时间轴，本插件在独立歌词窗口中通过 Tauri `invoke` 读取宿主内部命令/事件（`player_snapshot`、`track_lyrics`、`local_track_lyrics`、`lyric_correction`、`lyric_sources`、`lyric_global_offset` 及 `lyrics-updated` 等事件）来同步歌词。这些命令不是 Nons 承诺稳定的公开插件接口，Nons 升级后如调整内部命令，插件可能需要相应更新。如果你的插件环境不允许读取这些命令，请使用 Nons 内置桌面歌词。

## 许可证

[AGPL-3.0-only](LICENSE)。

打包进产物的 `@applemusic-like-lyrics/lyric` / `@applemusic-like-lyrics/ttml` 使用 AGPL-3.0-only，因此本插件整体按 AGPL-3.0-only 发布；此外还包含 `pako`（MIT AND Zlib）和 `@tauri-apps/api`（Apache-2.0 OR MIT）。

`frontend/lyrics.ts` 中部分歌词解析逻辑改编自 NonsPlayer（GPL-3.0，Copyright Miaoyww 2026），按 GPL-3.0 / AGPL-3.0 兼容方式署名并继续以 AGPL-3.0-only 分发。完整第三方声明见 [`NOTICE.md`](NOTICE.md)，许可证文本在 [`LICENSES/`](LICENSES/)；构建出的 ZIP 内 `assets/` 也附带 `LICENSE.txt`、`LICENSE-GPL-3.0.txt` 和 `NOTICE.md`。
