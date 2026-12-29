export type IslandMode = 'island' | 'taskbar'
export type TaskbarSide = 'left' | 'center' | 'right' | 'custom'
export type ThemeMode = 'dark' | 'light' | 'auto'
export type IslandAnchor = 'left' | 'center' | 'right'

export interface IslandSettings {
  enabled: boolean
  collapsed: boolean
  mode: IslandMode
  taskbarSide: TaskbarSide
  width: number
  fontSize: number
  showCover: boolean
  showTranslation: boolean
  clickThrough: boolean
  theme: ThemeMode
}

export interface Placement {
  islandX?: number
  islandY?: number
  islandAnchor?: IslandAnchor
  taskbarX?: number
  drop?: DropDock | FreeDrop
}

/** Normalized position within the travel available to the floating cover. */
export interface FreeDrop {
  edge: 'free'
  x: number
  y: number
}

export interface DropDock {
  edge: SnapEdge
  /** Fraction of the usable travel along this edge. */
  fraction: number
}

export interface RuntimeBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface RuntimeInfo {
  trackKey: string
  title: string
  artist: string
  lineCount: number
  activeIndex: number
  text: string
  translation: string
  positionMs: number
  status: string
  offsetMs: number
  mode: IslandMode | ''
  loading: boolean
  error: string
  bounds: RuntimeBounds | null
  updatedAt: number
}

export const SETTINGS_KEY = 'settings'
export const PLACEMENT_KEY = 'placement'
export const RUNTIME_KEY = 'runtime'

/**
 * Geometry model (measured on Windows at 96 DPI with Tauri 2):
 *
 *  - `windows.update({x,y,width,height})` positions the *outer* window. The
 *    webview client area starts at (x + 8, y + 1) and is exactly `width` x
 *    `height`; the outer window is 16px wider and 9px taller (invisible resize
 *    frame / shadow).
 *  - The page root leaves `WINDOW_PAD` transparent pixels around the capsule so
 *    the glass capsule can render a soft edge, bounce and droplet stretch
 *    without being clipped by the webview.
 *  - `settings.width` is the visible capsule width; `islandHeight()` is the
 *    visible capsule height. The requested window size therefore adds
 *    `WINDOW_PAD * 2` on both axes.
 *
 * All placement values (islandX / islandY / taskbarX) store outer-window
 * coordinates, exactly what `windows.update` takes and what `runtime.bounds`
 * reports. `computeLayout` accepts those stored values and returns the final
 * outer-window rectangle.
 */
export const FRAME_X = 8
export const FRAME_Y = 1
export const WINDOW_PAD = 5

/** Outer-window point -> visible capsule point. */
export const VISUAL_X = FRAME_X + WINDOW_PAD
export const VISUAL_Y = FRAME_Y + WINDOW_PAD

/** Window size for a capsule of `capsuleW` x `capsuleH`. */
export function windowWidth(capsuleW: number): number {
  return Math.round(capsuleW) + WINDOW_PAD * 2
}

export function windowHeight(capsuleH: number): number {
  return Math.round(capsuleH) + WINDOW_PAD * 2
}

/** Visible capsule width for a requested window width. */
export function capsuleWidth(windowW: number): number {
  return Math.max(1, Math.round(windowW) - WINDOW_PAD * 2)
}

/** Visible capsule height for a requested window height. */
export function capsuleHeight(windowH: number): number {
  return Math.max(1, Math.round(windowH) - WINDOW_PAD * 2)
}

/** Visible capsule width requested by the user. */
export const ISLAND_CAPSULE_HEIGHT = 60
export const MIN_WIDTH = 280
export const MAX_WIDTH = 1200
export const MIN_FONT_SIZE = 11
export const MAX_FONT_SIZE = 26

export const SNAP_THRESHOLD = 40
export const EDGE_MARGIN = WINDOW_PAD
export const BOTTOM_GAP = EDGE_MARGIN
// Coordinates of the original outline in Droplet.tsx, before scaling.
export const NOTCH_PATH_WIDTH = 84
export const NOTCH_PATH_HEIGHT = 40

export const DEFAULT_SETTINGS: IslandSettings = {
  enabled: true,
  collapsed: false,
  mode: 'taskbar',
  taskbarSide: 'left',
  width: 350,
  fontSize: 15,
  showCover: true,
  showTranslation: true,
  clickThrough: false,
  theme: 'dark'
}

export interface PluginStorageLike {
  get<T = unknown>(key: string): Promise<T | null>
  set(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<void>
}

export interface ScreenMetrics {
  width: number
  height: number
  availWidth: number
  availHeight: number
}

export function screenMetrics(): ScreenMetrics {
  const screen = typeof window !== 'undefined' ? window.screen : undefined
  return {
    width: Math.round(screen?.width || 1920),
    height: Math.round(screen?.height || 1080),
    availWidth: Math.round(screen?.availWidth || 1920),
    availHeight: Math.round(screen?.availHeight || 1040)
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function numberInRange(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

export function normalizeSettings(raw: unknown): IslandSettings {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    enabled: bool(value.enabled, DEFAULT_SETTINGS.enabled),
    collapsed: bool(value.collapsed, false),
    mode: oneOf(value.mode, ['island', 'taskbar'] as const, DEFAULT_SETTINGS.mode),
    taskbarSide: oneOf(
      value.taskbarSide,
      ['left', 'center', 'right', 'custom'] as const,
      DEFAULT_SETTINGS.taskbarSide
    ),
    width: numberInRange(value.width, DEFAULT_SETTINGS.width, MIN_WIDTH, MAX_WIDTH),
    fontSize: numberInRange(value.fontSize, DEFAULT_SETTINGS.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE),
    showCover: bool(value.showCover, DEFAULT_SETTINGS.showCover),
    showTranslation: bool(value.showTranslation, DEFAULT_SETTINGS.showTranslation),
    clickThrough: bool(value.clickThrough, DEFAULT_SETTINGS.clickThrough),
    theme: oneOf(value.theme, ['dark', 'light', 'auto'] as const, DEFAULT_SETTINGS.theme)
  }
}

export function normalizePlacement(raw: unknown): Placement {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const placement: Placement = {}
  for (const key of ['islandX', 'islandY', 'taskbarX'] as const) {
    const candidate = value[key]
    if (typeof candidate === 'number' && Number.isFinite(candidate)) placement[key] = candidate
  }
  if (value.islandAnchor === 'left' || value.islandAnchor === 'center' || value.islandAnchor === 'right') {
    placement.islandAnchor = value.islandAnchor
  }
  const drop = value.drop as Placement['drop']
  if (drop?.edge === 'free' && Number.isFinite(drop.x) && Number.isFinite(drop.y)) {
    placement.drop = { edge: 'free', x: clamp(drop.x, 0, 1), y: clamp(drop.y, 0, 1) }
  } else if (
    drop && (drop.edge === 'left' || drop.edge === 'right' || drop.edge === 'top' || drop.edge === 'bottom') &&
    typeof drop.fraction === 'number' && Number.isFinite(drop.fraction)
  ) {
    placement.drop = { edge: drop.edge, fraction: clamp(drop.fraction, 0, 1) }
  }
  return placement
}

/** Replace only the active mode's coordinates. A free drag must also clear any old anchor. */
export function moveIsland(previous: Placement, position: Placement): Placement {
  return normalizePlacement({
    taskbarX: previous.taskbarX,
    islandAnchor: position.islandAnchor,
    islandX: position.islandAnchor ? undefined : position.islandX,
    islandY: position.islandY
  })
}

export function normalizeRuntime(raw: unknown): RuntimeInfo {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const bounds =
    value.bounds && typeof value.bounds === 'object'
      ? (() => {
          const b = value.bounds as Record<string, unknown>
          const x = Number(b.x)
          const y = Number(b.y)
          const width = Number(b.width)
          const height = Number(b.height)
          return [x, y, width, height].every(Number.isFinite) ? { x, y, width, height } : null
        })()
      : null
  return {
    trackKey: typeof value.trackKey === 'string' ? value.trackKey : '',
    title: typeof value.title === 'string' ? value.title : '',
    artist: typeof value.artist === 'string' ? value.artist : '',
    lineCount: typeof value.lineCount === 'number' ? value.lineCount : 0,
    activeIndex: typeof value.activeIndex === 'number' ? value.activeIndex : -1,
    text: typeof value.text === 'string' ? value.text : '',
    translation: typeof value.translation === 'string' ? value.translation : '',
    positionMs: typeof value.positionMs === 'number' ? value.positionMs : 0,
    status: typeof value.status === 'string' ? value.status : '',
    offsetMs: typeof value.offsetMs === 'number' ? value.offsetMs : 0,
    mode: oneOf(value.mode, ['island', 'taskbar', ''] as const, ''),
    loading: bool(value.loading, false),
    error: typeof value.error === 'string' ? value.error : '',
    bounds,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : 0
  }
}

export function errorMessage(cause: unknown): string {
  if (
    cause &&
    typeof cause === 'object' &&
    'message' in cause &&
    typeof (cause as { message?: unknown }).message === 'string'
  ) {
    return (cause as { message: string }).message
  }
  return String(cause ?? '未知错误')
}

export async function readSettings(storage: PluginStorageLike): Promise<IslandSettings> {
  const raw = await storage.get<unknown>(SETTINGS_KEY).catch(() => null)
  return normalizeSettings(raw)
}

export async function updateSettings(
  storage: PluginStorageLike,
  patch: Partial<IslandSettings>
): Promise<IslandSettings> {
  const current = await readSettings(storage)
  const next = normalizeSettings({ ...current, ...patch })
  await storage.set(SETTINGS_KEY, next)
  return next
}

export async function readPlacement(storage: PluginStorageLike): Promise<Placement> {
  const raw = await storage.get<unknown>(PLACEMENT_KEY).catch(() => null)
  return normalizePlacement(raw)
}

export async function writePlacement(
  storage: PluginStorageLike,
  placement: Placement
): Promise<Placement> {
  const next = normalizePlacement(placement)
  await storage.set(PLACEMENT_KEY, next)
  return next
}

export interface Layout {
  x: number
  y: number
  width: number
  height: number
}

function toOuterX(visualX: number): number {
  return Math.round(visualX - VISUAL_X)
}

function toOuterY(visualY: number): number {
  return Math.round(visualY - VISUAL_Y)
}

function toVisualX(outerX: number): number {
  return outerX + VISUAL_X
}

function toVisualY(outerY: number): number {
  return outerY + VISUAL_Y
}

/** Visible capsule height for the island mode; grows a little with the font size. */
export function islandHeight(settings: IslandSettings): number {
  const extra = Math.max(0, normalizeFont(settings.fontSize) - 15) * 1.9
  return Math.round(clamp(ISLAND_CAPSULE_HEIGHT + extra, ISLAND_CAPSULE_HEIGHT, 88))
}

function normalizeFont(value: number): number {
  return Math.round(clamp(Number.isFinite(value) ? value : DEFAULT_SETTINGS.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE))
}

export function taskbarHeight(metrics: ScreenMetrics): number {
  const gap = metrics.height - metrics.availHeight
  return gap >= 36 && gap <= 96 ? gap : 44
}

/** Visible capsule height in taskbar mode: centred inside the taskbar band. */
export function taskbarCapsuleHeight(metrics: ScreenMetrics): number {
  return Math.round(clamp(taskbarHeight(metrics) - 8, 32, 44))
}

/** Use the pointer, not the clamped window, to distinguish docking above the bar
 * from dropping into it. A little hysteresis prevents flicker on the boundary. */
export function dragModeAt(current: IslandMode, screenY: number, metrics: ScreenMetrics): IslandMode {
  const bandTop = metrics.height - taskbarHeight(metrics)
  if (current === 'taskbar') return screenY < bandTop - 10 ? 'island' : 'taskbar'
  // Auto-hidden taskbars can reserve no desktop space. Keep bottom docking available.
  const entry = metrics.height - metrics.availHeight < 6 ? metrics.height - 6 : bandTop
  return screenY >= entry ? 'taskbar' : 'island'
}

export interface IslandDragBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** Outer-window coordinates allowed while dragging (capsule stays on screen). */
export function islandDragBounds(
  capsuleW: number,
  capsuleH: number,
  metrics: ScreenMetrics
): IslandDragBounds {
  return {
    minX: toOuterX(0),
    maxX: toOuterX(Math.max(0, metrics.width - capsuleW)),
    minY: toOuterY(0),
    maxY: toOuterY(Math.max(0, metrics.availHeight - capsuleH))
  }
}

/** Keep the default notch as deep as the expanded island. Limit how much
 * extra lyric width affects the cover on very wide capsules. */
export function notchSize(settings: IslandSettings, metrics = screenMetrics()) {
  const width = Math.min(settings.width, metrics.width)
  const widthScale = clamp(Math.sqrt(width / DEFAULT_SETTINGS.width), 0.9, 1.2)
  const aspect = NOTCH_PATH_WIDTH / NOTCH_PATH_HEIGHT
  const maxDepth = Math.floor(Math.min(metrics.width, metrics.availHeight) / aspect)
  const depth = Math.min(Math.round(islandHeight(settings) * widthScale), maxDepth)
  return { depth, span: Math.round(depth * aspect), cover: Math.round(depth * 0.8) }
}

/** Choose by the visible gap, keeping the centre along the selected edge. */
export function nearestDock(layout: Layout, metrics: ScreenMetrics, span: number): DropDock {
  const x = toVisualX(layout.x)
  const y = toVisualY(layout.y)
  const w = capsuleWidth(layout.width)
  const h = capsuleHeight(layout.height)
  const right = metrics.width - x - w
  const bottom = metrics.availHeight - y - h
  const vertical = Math.min(x, right) < Math.min(y, bottom)
  const edge = vertical ? (x < right ? 'left' : 'right') : (y < bottom ? 'top' : 'bottom')
  const centre = vertical ? y + h / 2 : x + w / 2
  const travel = (vertical ? metrics.availHeight : metrics.width) - span
  return { edge, fraction: clamp((centre - span / 2) / Math.max(1, travel), 0, 1) }
}

/** Change only the window footprint, preserving the cover centre on either axis. */
export function ballLayout(layout: Layout, diameter: number): Layout {
  const width = windowWidth(diameter)
  const height = windowHeight(diameter)
  return {
    x: Math.round(layout.x + (layout.width - width) / 2),
    y: Math.round(layout.y + (layout.height - height) / 2),
    width,
    height
  }
}

export function placeBall(ball: Layout, metrics: ScreenMetrics, span: number): DropDock | FreeDrop {
  const x = toVisualX(ball.x)
  const y = toVisualY(ball.y)
  const maxX = metrics.width - capsuleWidth(ball.width)
  const maxY = metrics.availHeight - capsuleHeight(ball.height)
  if (Math.min(x, y, maxX - x, maxY - y) <= SNAP_THRESHOLD) {
    return nearestDock(ball, metrics, span)
  }
  return { edge: 'free', x: x / maxX, y: y / maxY }
}

export function dropLayout(dock: DropDock | FreeDrop, metrics: ScreenMetrics, size: ReturnType<typeof notchSize>): Layout {
  if (dock.edge === 'free') {
    return {
      x: toOuterX(dock.x * (metrics.width - size.depth)),
      y: toOuterY(dock.y * (metrics.availHeight - size.depth)),
      width: windowWidth(size.depth),
      height: windowHeight(size.depth)
    }
  }
  const { edge, fraction } = dock
  const vertical = edge === 'left' || edge === 'right'
  const width = vertical ? size.depth : size.span
  const height = vertical ? size.span : size.depth
  const maxX = Math.max(0, metrics.width - width)
  const maxY = Math.max(0, metrics.availHeight - height)
  return {
    x: toOuterX(edge === 'left' ? 0 : edge === 'right' ? maxX : fraction * maxX),
    y: toOuterY(edge === 'top' ? 0 : edge === 'bottom' ? maxY : fraction * maxY),
    width: windowWidth(width),
    height: windowHeight(height)
  }
}

/** Compute every preview from the initial grab. Crossing the boundary multiple
 * times must never accumulate offsets from resizing the window. */
export function dragLayout(
  start: Layout, dx: number, dy: number, mode: IslandMode,
  settings: IslandSettings, metrics: ScreenMetrics
): Layout {
  const taskbar = mode === 'taskbar'
  const height = taskbar ? taskbarCapsuleHeight(metrics)
    : settings.collapsed ? notchSize(settings, metrics).depth : islandHeight(settings)
  const width = settings.collapsed ? height : capsuleWidth(start.width)
  const x = start.x + dx + (start.width - windowWidth(width)) / 2
  if (taskbar) {
    return computeLayout({ ...settings, mode, taskbarSide: 'custom' }, { taskbarX: x }, metrics)
  }
  const y = start.y + dy + (start.height - windowHeight(height)) / 2
  const bounds = islandDragBounds(width, height, metrics)
  return {
    x: Math.round(clamp(x, bounds.minX, bounds.maxX)),
    y: Math.round(clamp(y, bounds.minY, bounds.maxY)),
    width: windowWidth(width),
    height: windowHeight(height)
  }
}

export function computeLayout(
  settings: IslandSettings, placement: Placement, metrics = screenMetrics()
): Layout {
  if (settings.collapsed && settings.mode === 'island') {
    const size = notchSize(settings, metrics)
    const dock = placement.drop ?? nearestDock(
      computeLayout({ ...settings, collapsed: false }, placement, metrics), metrics, size.span
    )
    return dropLayout(dock, metrics, size)
  }
  const capsuleW = settings.collapsed
    ? taskbarCapsuleHeight(metrics)
    : Math.min(metrics.width, Math.round(clamp(settings.width, MIN_WIDTH, MAX_WIDTH)))
  const width = windowWidth(capsuleW)

  if (settings.mode === 'taskbar') {
    const band = taskbarHeight(metrics)
    const capsuleH = taskbarCapsuleHeight(metrics)
    const height = windowHeight(capsuleH)
    const bandTop = metrics.height - band
    const visualY = bandTop + (band - capsuleH) / 2
    let visualX: number
    switch (settings.taskbarSide) {
      case 'center':
        visualX = (metrics.width - capsuleW) / 2
        break
      case 'right':
        visualX = metrics.width - capsuleW - 12
        break
      case 'custom': {
        const outerX = clamp(
          placement.taskbarX ?? toOuterX(12),
          toOuterX(0),
          toOuterX(metrics.width - capsuleW)
        )
        return { x: Math.round(outerX), y: toOuterY(visualY), width, height }
      }
      default:
        visualX = 12
    }
    return {
      x: toOuterX(clamp(visualX, 0, Math.max(0, metrics.width - capsuleW))),
      y: toOuterY(visualY),
      width,
      height
    }
  }

  const capsuleH = islandHeight(settings)
  const height = windowHeight(capsuleH)
  const bounds = islandDragBounds(capsuleW, capsuleH, metrics)
  let visualX: number
  if (placement.islandAnchor === 'left') visualX = EDGE_MARGIN
  else if (placement.islandAnchor === 'right') visualX = metrics.width - capsuleW - EDGE_MARGIN
  else if (placement.islandAnchor === 'center') visualX = (metrics.width - capsuleW) / 2
  else if (placement.islandX !== undefined) visualX = toVisualX(placement.islandX)
  else visualX = (metrics.width - capsuleW) / 2
  const visualY = placement.islandY !== undefined ? toVisualY(placement.islandY) : EDGE_MARGIN
  return {
    x: Math.round(clamp(toOuterX(visualX), bounds.minX, bounds.maxX)),
    y: Math.round(clamp(toOuterY(visualY), bounds.minY, bounds.maxY)),
    width,
    height
  }
}

export type IslandPreset =
  | 'top-center'
  | 'top-left'
  | 'top-right'
  | 'left-center'
  | 'right-center'
  | 'bottom-center'

export const ISLAND_PRESETS: Array<{ id: IslandPreset; label: string }> = [
  { id: 'top-center', label: '顶部居中' },
  { id: 'top-left', label: '左上角' },
  { id: 'top-right', label: '右上角' },
  { id: 'left-center', label: '左侧居中' },
  { id: 'right-center', label: '右侧居中' },
  { id: 'bottom-center', label: '任务栏上方居中' }
]

export function defaultPlacement(settings: IslandSettings): Placement {
  if (settings.mode === 'taskbar') return {}
  return { islandAnchor: 'center', islandY: toOuterY(EDGE_MARGIN) }
}

export function presetPlacement(
  preset: IslandPreset,
  _width: number,
  height: number = ISLAND_CAPSULE_HEIGHT
): Placement {
  const metrics = screenMetrics()
  const capsuleH = Math.round(
    clamp(height, ISLAND_CAPSULE_HEIGHT, Math.max(ISLAND_CAPSULE_HEIGHT, metrics.availHeight))
  )
  switch (preset) {
    case 'top-left':
      return { islandAnchor: 'left', islandY: toOuterY(EDGE_MARGIN) }
    case 'top-right':
      return { islandAnchor: 'right', islandY: toOuterY(EDGE_MARGIN) }
    case 'left-center':
      return {
        islandAnchor: 'left',
        islandY: toOuterY(Math.round((metrics.availHeight - capsuleH) / 2))
      }
    case 'right-center':
      return {
        islandAnchor: 'right',
        islandY: toOuterY(Math.round((metrics.availHeight - capsuleH) / 2))
      }
    case 'bottom-center':
      return {
        islandAnchor: 'center',
        islandY: toOuterY(Math.round(metrics.availHeight - capsuleH - BOTTOM_GAP))
      }
    default:
      return { islandAnchor: 'center', islandY: toOuterY(EDGE_MARGIN) }
  }
}

export type SnapEdge = 'left' | 'right' | 'top' | 'bottom'

export interface SnapResult {
  x: number
  y: number
  /** 仅在真正吸附到贴边/居中位置时给出；自由位置留空以便保留拖拽坐标。 */
  anchor?: IslandAnchor
  /** 吸附到哪一侧，用于松手时的水滴回弹动画。 */
  edge?: SnapEdge
  /** 是否发生了吸附。 */
  snapped: boolean
}

/**
 * 松手时把灵动岛吸附到最近的屏幕边缘（四边 + 四角 + 顶部/底部居中）。
 * 输入输出都是外框坐标；内部按可见胶囊边缘计算，吸附后胶囊与屏幕边缘保持
 * EDGE_MARGIN 的间距。
 */
export function snapIsland(
  x: number,
  y: number,
  capsuleW: number,
  capsuleH: number,
  metrics: ScreenMetrics
): SnapResult {
  const maxVisualX = Math.max(0, metrics.width - capsuleW)
  const maxVisualY = Math.max(0, metrics.availHeight - capsuleH)
  let vx = clamp(toVisualX(x), 0, maxVisualX)
  let vy = clamp(toVisualY(y), 0, maxVisualY)
  const left = vx
  const right = metrics.width - (vx + capsuleW)
  const top = vy
  const bottom = metrics.availHeight - (vy + capsuleH)
  const snapLeft = left <= SNAP_THRESHOLD
  const snapRight = right <= SNAP_THRESHOLD
  const snapTop = top <= SNAP_THRESHOLD
  const snapBottom = bottom <= SNAP_THRESHOLD
  let anchor: IslandAnchor | undefined
  let edge: SnapEdge | undefined
  let snapped = false

  if (snapLeft && snapRight) {
    vx = Math.round(maxVisualX / 2)
    anchor = 'center'
    snapped = true
  } else if (snapLeft) {
    vx = EDGE_MARGIN
    anchor = 'left'
    edge = 'left'
    snapped = true
  } else if (snapRight) {
    vx = maxVisualX - EDGE_MARGIN
    anchor = 'right'
    edge = 'right'
    snapped = true
  } else if (
    (snapTop || snapBottom) &&
    Math.abs(vx + capsuleW / 2 - metrics.width / 2) <= metrics.width * 0.18
  ) {
    // Horizontal middle: snap to top/bottom centre.
    vx = Math.round(maxVisualX / 2)
    anchor = 'center'
    snapped = true
  }

  if (snapTop && snapBottom) {
    vy = Math.round(maxVisualY / 2)
    snapped = true
  } else if (snapTop) {
    vy = EDGE_MARGIN
    edge = edge ?? 'top'
    snapped = true
  } else if (snapBottom) {
    vy = maxVisualY - EDGE_MARGIN
    edge = edge ?? 'bottom'
    snapped = true
  } else if (
    (anchor === 'left' || anchor === 'right') &&
    Math.abs(vy + capsuleH / 2 - metrics.availHeight / 2) <= metrics.availHeight * 0.16
  ) {
    vy = Math.round((metrics.availHeight - capsuleH) / 2)
    snapped = true
  }

  return {
    x: toOuterX(clamp(vx, 0, maxVisualX)),
    y: toOuterY(clamp(vy, 0, maxVisualY)),
    anchor,
    edge,
    snapped
  }
}

export interface TaskbarSnapResult {
  x: number
  side: TaskbarSide
  snapped: boolean
}

/** 任务栏模式下松手水平吸附到左侧 / 居中 / 右侧，返回外框 x。 */
export function snapTaskbar(
  x: number,
  capsuleW: number,
  metrics: ScreenMetrics
): TaskbarSnapResult {
  const maxVisualX = Math.max(0, metrics.width - capsuleW)
  const vx = clamp(toVisualX(x), 0, maxVisualX)
  const left = 12
  const right = Math.max(left, maxVisualX - 12)
  const center = Math.round(maxVisualX / 2)
  if (Math.abs(vx - center) <= 56) return { x: toOuterX(center), side: 'center', snapped: true }
  if (Math.abs(vx - left) <= 48) return { x: toOuterX(left), side: 'left', snapped: true }
  if (Math.abs(vx - right) <= 48) return { x: toOuterX(right), side: 'right', snapped: true }
  return { x, side: 'custom', snapped: false }
}

/** Export for tests. */
export { toOuterX, toOuterY, toVisualX, toVisualY }
