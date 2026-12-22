import type { PluginWindows } from '@nonsplayer/plugin-sdk'
import { computeLayout, type IslandSettings, type Layout, type Placement } from './config'

export const WINDOW_ID = 'controller'
export const WINDOW_TITLE = '歌词灵动岛'

/** Open (or show) the controller window and always apply the current geometry afterwards. */
export async function applyController(
  windows: PluginWindows,
  settings: IslandSettings,
  placement: Placement
): Promise<Layout> {
  const layout = computeLayout(settings, placement)
  await windows.open(WINDOW_ID, {
    title: WINDOW_TITLE,
    width: layout.width,
    height: layout.height,
    x: layout.x,
    y: layout.y,
    transparent: true,
    decorations: false,
    alwaysOnTop: true,
    visible: true,
    ignoreCursorEvents: settings.clickThrough
  })
  // `open` only shows an existing window; geometry and click-through must be updated explicitly.
  await windows.update(WINDOW_ID, {
    title: WINDOW_TITLE,
    width: layout.width,
    height: layout.height,
    x: layout.x,
    y: layout.y,
    alwaysOnTop: true,
    ignoreCursorEvents: settings.clickThrough
  })
  return layout
}

/** Best-effort update for an already-open window (no-op failures are reported by callers). */
export async function updateController(
  windows: PluginWindows,
  settings: IslandSettings,
  placement: Placement
): Promise<Layout> {
  const layout = computeLayout(settings, placement)
  await windows.update(WINDOW_ID, {
    title: WINDOW_TITLE,
    width: layout.width,
    height: layout.height,
    x: layout.x,
    y: layout.y,
    alwaysOnTop: true,
    ignoreCursorEvents: settings.clickThrough
  })
  return layout
}

export async function closeController(windows: PluginWindows): Promise<void> {
  await windows.close(WINDOW_ID)
}
