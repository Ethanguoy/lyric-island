# 歌词灵动岛 & 任务栏歌词

在 Windows 上为 [NonsPlayer](https://github.com/Miaoyww/NonsPlayer) 显示同步歌词。展开时可以看翻译、切歌和暂停，收起后只保留当前歌曲的封面。

**[v1.1.5 更新](docs/releases/v1.1.5.md)**　拖进任务栏就能切换显示模式。收起的封面可以像圆球一样停在桌面任意位置，靠近边缘松手才变回水滴。

[安装](#安装) · [拖入任务栏](#拖入任务栏) · [调整水滴大小](#调整水滴大小) · [权限说明](#权限说明) · [从源码构建](#从源码构建)

## 拖入任务栏

按住歌词或封面向下拖，鼠标进入 Windows 底部任务栏时会预览任务栏样式。在空白处松手即可保存。向上拖出任务栏超过 10 px，就会切回灵动岛。

![将展开的歌词拖进任务栏，收起成方形封面，再拖回桌面变成圆球并吸附到顶部](docs/screenshots/demo-switch.gif)

*本页动图和截图使用插件构建产物与模拟播放器数据录制。*

拖动过程中会保留收起状态。想让圆球吸附成底部水滴，在任务栏上方松手即可。任务栏自动隐藏时，把鼠标拖到屏幕最底部 6 px 内即可进入任务栏模式。

## 收起与展开

点击最右侧的 **⌄** 收起歌词，单击封面即可重新展开。开启鼠标穿透后，请在 Nons 的「工具 → 歌词灵动岛 · 任务栏歌词」中关闭「收起歌词」。

![收起歌词后，拖动水滴变成圆球，在桌面中间停留，再拖至左边缘吸附并点击展开](docs/screenshots/demo-fold.gif)

<img src="docs/screenshots/fold-expanded.png" alt="展开时，收起按钮位于下一首按钮的右侧" width="390">

| 灵动岛贴顶 | 灵动岛贴左 | 任务栏收起 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/fold-top.png" alt="顶部磨砂水滴与旋转的圆形封面" width="220"> | <img src="docs/screenshots/fold-left.png" alt="吸附在左边缘的水滴" width="87"> | <img src="docs/screenshots/fold-cover.png" alt="任务栏上的圆角方形封面" width="95"> |

- **拖动水滴**时，磨砂外框会缩成圆球。在桌面中间松手，圆球停在原处。球的外沿距屏幕边缘 40 px 以内时松手，圆球会滑到边缘再变回水滴。底部吸附在任务栏上方。收起和展开的位置分别记忆。
- **旋转封面**每 20 秒转一圈，暂停时停在当前角度，继续播放时接着转。开启系统减少动态效果后，封面保持静止。
- **任务栏**收起后显示静止的圆角方形封面。拖到左、中、右吸附区以外的位置后，可用设置页的「自定义」回到上次拖放的位置。两种模式分别记住位置。
- **封面**在收起时始终显示，即使已关闭「展开时显示封面」。没有可用封面时显示音符。

## 调整水滴大小

在工具页调节 **宽度** 和 **字号**，水滴和封面会一起缩放。「收起歌词」下方会显示当前尺寸。为避免超宽的歌词条收起后仍占用过多屏幕，宽度带来的缩放限制在 90% 到 120% 之间。

| 展开时的设置 | 默认宽度 350 px，字号 15 px | 宽度 500 px，字号 20 px |
| --- | :---: | :---: |
| 收起效果 | <img src="docs/screenshots/fold-top.png" alt="默认尺寸" width="220"> | <img src="docs/screenshots/fold-large.png" alt="调大宽度和字号后的水滴" width="260"> |
| 水滴尺寸 | 126 × 60 px | 176 × 84 px |
| 封面直径 | 48 px | 67 px |

<details>
<summary>查看显示模式、吸附位置和尺寸设置</summary>

![工具页内的收起开关、实时尺寸提示与宽度和字号滑块](docs/screenshots/size-settings.png)

</details>

## 1.1.5 相比 1.0.0 的其他变化

- **歌词同步**修复了时间戳略有偏差时翻译或罗马音丢失、普通 LRC 最后一行高亮过慢的问题。前奏期间显示歌手，快速切歌时先隐藏上一首歌词。
- **播放性能**逐字高亮直接更新文字的显示范围，减少整窗重绘。暂停且状态不变时，跳过重复的状态写入。
- **窗口置顶**移除了 PowerShell 助手和外部进程权限。如果歌词或封面被 Windows 任务栏遮挡，在工具页点击「重新定位并置顶」。

<details>
<summary>查看早期版本的任务栏与灵动岛拖动演示</summary>

![任务栏模式演示](docs/screenshots/demo-taskbar.gif)

![灵动岛拖拽吸附演示](docs/screenshots/demo-island.gif)

</details>

## 安装

1. 从 [Releases](https://github.com/Ethanguoy/lyric-island/releases) 下载插件安装包，例如 `lyric-island-1.1.5.zip`。请勿选择 GitHub 自动生成的源码压缩包。
2. 打开 Nons → 设置 → 插件 → 安装，选择 ZIP，也可以直接拖入。
3. 启用插件并确认权限，进入「工具 → 歌词灵动岛 · 任务栏歌词」选择显示模式。

首次安装默认使用**任务栏模式 · 左侧**，宽度 350 px，字号 15 px，显示封面和翻译。

### 从源码构建

建议使用 Node.js 22.18+ 和 pnpm。测试使用 Node.js 自带的测试运行器和 TypeScript 支持。

```bash
pnpm install --frozen-lockfile
pnpm test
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

旧版使用 `process:spawn` 启动 PowerShell 置顶助手。Nons 对该权限的说明包含管理子进程的标准输入和输出。1.1.0 已移除该权限和助手，收起、展开、贴边及播放控制均不启动外部程序。

## 已知限制

- 仅支持 Windows。点击任务栏后系统有时会将任务栏置于插件上方，插件不再自动抢回置顶。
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
  Droplet.tsx    水滴屏轮廓、贴边过渡和收起后的封面样式
  useLyrics.ts   播放状态 / 歌词 / 封面订阅
  lyrics.ts      AMLL 歌词解析（LRC / QRC / TTML / YRC）
  window.ts      创建 / 更新 / 关闭独立窗口
  AutoStart.tsx  主窗口里的自动启动组件
```

依赖：`@nonsplayer/plugin-sdk@3.0.0`、`@applemusic-like-lyrics/lyric@1.1.0`、`@tauri-apps/api`。

### 与宿主内部命令的关系

本项目使用的 Nons 插件 SDK 3.0.0 不提供歌词时间轴，本插件在独立歌词窗口中通过 Tauri `invoke` 读取宿主内部命令/事件（`player_snapshot`、`track_lyrics`、`local_track_lyrics`、`lyric_correction`、`lyric_sources`、`lyric_global_offset` 及 `lyrics-updated` 等事件）来同步歌词。这些命令不是 Nons 承诺稳定的公开插件接口，Nons 升级后如调整内部命令，插件可能需要相应更新。如果你的插件环境不允许读取这些命令，请使用 Nons 内置桌面歌词。

## 许可证

这是独立的社区插件，与 NonsPlayer 项目没有隶属或官方背书关系。「NonsPlayer」和「Nons」仅用于说明兼容目标。

[AGPL-3.0-only](LICENSE)。

打包进产物的 `@applemusic-like-lyrics/lyric` / `@applemusic-like-lyrics/ttml` 使用 AGPL-3.0-only，因此本插件整体按 AGPL-3.0-only 发布；此外还包含 `pako`（MIT AND Zlib）和 `@tauri-apps/api`（Apache-2.0 OR MIT）。

`frontend/lyrics.ts` 中部分歌词解析逻辑改编自 NonsPlayer（GPL-3.0，Copyright Miaoyww 2026），按 GPL-3.0 / AGPL-3.0 兼容方式署名并继续以 AGPL-3.0-only 分发。完整第三方声明见 [`NOTICE.md`](NOTICE.md)，许可证文本在 [`LICENSES/`](LICENSES/)；构建出的 ZIP 内 `assets/` 也附带 `LICENSE.txt`、`LICENSE-GPL-3.0.txt` 和 `NOTICE.md`。
