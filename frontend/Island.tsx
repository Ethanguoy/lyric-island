import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  reportCaughtError,
  useCoverSource,
  usePluginStorage,
  usePluginWindows
} from '@nonsplayer/plugin-sdk'
import {
  DEFAULT_SETTINGS,
  EDGE_MARGIN,
  RUNTIME_KEY,
  SNAP_THRESHOLD,
  SETTINGS_KEY,
  capsuleHeight,
  capsuleWidth,
  clamp,
  computeLayout,
  errorMessage,
  islandDragBounds,
  moveIsland,
  nearestDock,
  notchSize,
  normalizePlacement,
  readPlacement,
  readSettings,
  screenMetrics,
  snapIsland,
  snapTaskbar,
  taskbarDragBounds,
  toOuterX,
  toOuterY,
  toVisualX,
  toVisualY,
  writePlacement,
  type IslandMode,
  type IslandSettings,
  type Layout,
  type Placement,
  type RuntimeInfo
} from './config'
import { useLyrics, useLyricTimeline, useNowPlaying } from './useLyrics'
import { COMPACT_CSS, Droplet } from './Droplet'
import { WINDOW_ID, updateController } from './window'

const CSS = `
.li-root {
  position: fixed;
  inset: 0;
  padding: 5px;
  box-sizing: border-box;
  background: transparent;
  display: flex;
  align-items: stretch;
  justify-content: stretch;
  overflow: hidden;
  pointer-events: none;
  font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.li-capsule {
  position: relative;
  flex: 1;
  min-width: 0;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 9px 0 8px;
  box-sizing: border-box;
  overflow: hidden;
  color: #fff;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,.22);
  background:
    radial-gradient(120% 190% at 0% 0%, rgba(255,255,255,.22), rgba(255,255,255,0) 56%),
    linear-gradient(180deg, rgba(255,255,255,.11), rgba(255,255,255,.02) 46%, rgba(255,255,255,0) 62%),
    linear-gradient(135deg, rgba(26,30,48,.46), rgba(10,12,22,.38));
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.30),
    inset 0 -1px 0 rgba(255,255,255,.05),
    inset 0 0 18px rgba(255,255,255,.045),
    0 2px 5px rgba(0,0,0,.26);
  backdrop-filter: blur(24px) saturate(1.6);
  -webkit-backdrop-filter: blur(24px) saturate(1.6);
  transform: translate3d(calc(var(--li-pull-x, 0) * 5px), calc(var(--li-pull-y, 0) * 4px), 0)
    scale(calc(1 + var(--li-pull, 0) * .035));
  transition: transform .5s cubic-bezier(.22,1.4,.36,1), background .25s ease, border-color .25s ease, box-shadow .25s ease;
  cursor: grab;
}
.li-capsule::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(118deg, rgba(255,255,255,.16), rgba(255,255,255,0) 28%, rgba(255,255,255,0) 72%, rgba(255,255,255,.06));
  mix-blend-mode: screen;
}
.li-capsule.li-taskbar {
  border-radius: 12px;
  padding: 0 8px 0 7px;
  gap: 7px;
  background:
    radial-gradient(120% 190% at 0% 0%, rgba(255,255,255,.18), rgba(255,255,255,0) 56%),
    linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,0) 58%),
    linear-gradient(135deg, rgba(24,28,44,.46), rgba(10,12,22,.40));
  border-color: rgba(255,255,255,.18);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.24),
    inset 0 -1px 0 rgba(255,255,255,.04),
    0 1px 4px rgba(0,0,0,.22);
  backdrop-filter: blur(20px) saturate(1.5);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
  transform: translate3d(calc(var(--li-pull-x, 0) * 4px), 0, 0) scale(calc(1 + var(--li-pull, 0) * .025));
}
.li-capsule.li-dragging {
  cursor: grabbing;
  border-color: rgba(255,255,255,.36);
  transition: transform .12s ease-out, background .25s ease, border-color .25s ease, box-shadow .25s ease;
  background:
    radial-gradient(120% 190% at 0% 0%, rgba(255,255,255,.26), rgba(255,255,255,0) 56%),
    linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.02) 46%, rgba(255,255,255,0) 62%),
    linear-gradient(135deg, rgba(30,34,54,.48), rgba(12,14,26,.40));
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.34),
    inset 0 -1px 0 rgba(255,255,255,.06),
    0 3px 7px rgba(0,0,0,.34);
}
.li-cover {
  position: relative;
  flex: none;
  width: var(--li-cover);
  height: var(--li-cover);
  border-radius: 50%;
  overflow: hidden;
  background: linear-gradient(140deg, rgba(255,255,255,.22), rgba(255,255,255,.06));
  box-shadow: 0 2px 8px rgba(0,0,0,.30), 0 0 0 1px rgba(255,255,255,.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255,255,255,.74);
  transition: transform .35s ease;
}
.li-capsule.li-taskbar .li-cover { border-radius: 8px; }
.li-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.li-cover svg { width: 46%; height: 46%; }
.li-cover.li-playing { animation: li-breathe 4.5s ease-in-out infinite; }
@keyframes li-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.035); }
}
.li-text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  overflow: hidden;
  line-height: 1.25;
}
.li-main {
  position: relative;
  min-width: 0;
  overflow: hidden;
  font-size: var(--li-main-size);
  font-weight: 600;
  letter-spacing: .01em;
  height: calc(var(--li-main-size) * 1.34);
}
.li-main .li-track, .li-sub .li-track {
  display: inline-block;
  white-space: nowrap;
  max-width: none;
}
.li-main .li-layer {
  position: relative;
  display: inline-block;
  white-space: nowrap;
}
.li-main .li-base, .li-main .li-scan {
  display: block;
  white-space: nowrap;
  line-height: 1.34;
}
.li-main .li-base { color: rgba(255,255,255,.42); }
.li-main.li-no-scan .li-base { color: rgba(255,255,255,.94); }
.li-main .li-scan {
  position: absolute;
  inset: 0;
  clip-path: inset(0 var(--li-unplayed, 100%) 0 0);
  color: #fff;
  text-shadow: 0 0 14px rgba(255,255,255,.30);
  will-change: clip-path;
}
.li-sub {
  min-width: 0;
  overflow: hidden;
  font-size: var(--li-sub-size);
  line-height: 1.32;
  color: rgba(255,255,255,.58);
  height: calc(var(--li-sub-size) * 1.32);
}
.li-sub .li-base {
  display: inline-block;
  white-space: nowrap;
  line-height: 1.32;
}
.li-sub.li-translation { color: rgba(255,255,255,.76); letter-spacing: .01em; }
.li-track.li-marquee {
  animation: li-marquee var(--li-duration, 6s) ease-in-out infinite;
  will-change: transform;
}
@keyframes li-marquee {
  0%, 9% { transform: translateX(0); }
  48%, 57% { transform: translateX(var(--li-shift, 0px)); }
  100% { transform: translateX(0); }
}
.li-controls {
  flex: none;
  display: flex;
  align-items: center;
  gap: 1px;
}
.li-ctl {
  appearance: none;
  border: 0;
  margin: 0;
  padding: 0;
  background: transparent;
  color: rgba(255,255,255,.82);
  width: 23px;
  height: 23px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  transition: background .15s ease, color .15s ease, transform .12s ease;
}
.li-ctl:hover { background: rgba(255,255,255,.15); color: #fff; }
.li-ctl:active { transform: scale(.88); }
.li-ctl svg { width: 13px; height: 13px; display: block; }
.li-ctl.li-ctl-play {
  width: 27px;
  height: 27px;
  background: rgba(255,255,255,.13);
}
.li-ctl.li-ctl-play:hover { background: rgba(255,255,255,.24); }
.li-ctl.li-ctl-play svg { width: 14px; height: 14px; }
.li-eq {
  flex: none;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: calc(var(--li-main-size) * .92);
  padding: 0 2px;
}
.li-eq i {
  display: block;
  width: 2.5px;
  border-radius: 2px;
  background: linear-gradient(180deg, #fff, rgba(255,255,255,.55));
  height: 35%;
  opacity: .92;
  transform-origin: bottom;
}
.li-eq.li-live i { animation: li-eq 900ms ease-in-out infinite alternate; }
.li-eq.li-live i:nth-child(2) { animation-duration: 700ms; animation-delay: -300ms; height: 70%; }
.li-eq.li-live i:nth-child(3) { animation-duration: 1100ms; animation-delay: -150ms; height: 50%; }
.li-eq.li-live i:nth-child(4) { animation-duration: 800ms; animation-delay: -500ms; height: 85%; }
@keyframes li-eq {
  from { transform: scaleY(.3); }
  to { transform: scaleY(1); }
}
.li-eq.li-paused i { height: 22%; opacity: .45; }
@media (prefers-reduced-motion: reduce) {
  .li-cover.li-playing, .li-eq.li-live i { animation: none; }
  .li-track.li-marquee { animation: none; }
  .li-capsule { transition: none; }
}
${COMPACT_CSS}
`

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

const NOTE_ICON = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M9 18V6.2l10-2v11.3M9 18a3 3 0 1 1-2-2.83M19 15.5a3 3 0 1 1-2-2.83M9 8.5l10-2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const PREV_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 6h2.2v12H7zM19 6.4v11.2L9.6 12z" />
  </svg>
)

const NEXT_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M14.8 6h2.2v12h-2.2zM5 6.4L14.4 12 5 17.6z" />
  </svg>
)

const PLAY_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.2v13.6L19.4 12z" />
  </svg>
)

const PAUSE_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7.4 5h3.2v14H7.4zM13.4 5h3.2v14h-3.2z" />
  </svg>
)

interface DragState {
  pointerId: number
  startScreenX: number
  startScreenY: number
  startX: number
  startY: number
  width: number
  height: number
  capsuleW: number
  capsuleH: number
  mode: IslandMode
  moved: boolean
}

function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

/** Measures whether a single-line text overflows its viewport and how far it needs to travel. */
function useOverflow(deps: React.DependencyList) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const [distance, setDistance] = useState(0)
  useLayoutEffect(() => {
    const measure = () => {
      const viewport = viewportRef.current
      const content = contentRef.current
      if (!viewport || !content) return
      const next = Math.max(0, Math.ceil(content.scrollWidth - viewport.clientWidth))
      setDistance((previous) => (Math.abs(previous - next) > 1 ? next : previous))
    }
    measure()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      if (viewportRef.current) observer.observe(viewportRef.current)
      if (contentRef.current) observer.observe(contentRef.current)
    }
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { viewportRef, contentRef, distance }
}

function marqueeStyle(distance: number): React.CSSProperties | undefined {
  if (distance <= 0) return undefined
  const seconds = Math.min(14, Math.max(3, 1.8 + distance / 42))
  return {
    '--li-shift': `-${distance}px`,
    '--li-duration': `${seconds.toFixed(2)}s`
  } as React.CSSProperties
}

function marqueeClass(distance: number): string {
  return distance > 0 ? 'li-track li-marquee' : 'li-track'
}

export function ControllerWindow() {
  const storage = usePluginStorage()
  const windows = usePluginWindows()
  const { player, track, snapshotPending } = useNowPlaying()
  const [settings, setSettings] = useState<IslandSettings | null>(null)
  const [placement, setPlacement] = useState<Placement>({})
  const [dragging, setDragging] = useState(false)
  const capsuleRef = useRef<HTMLDivElement | null>(null)

  const settingsRef = useRef<IslandSettings>(DEFAULT_SETTINGS)
  const placementRef = useRef<Placement>({})
  const layoutRef = useRef<Layout>({ x: 0, y: 0, width: 360, height: 70 })
  const draggingRef = useRef(false)
  const animatingRef = useRef(false)
  const animFrameRef = useRef(0)
  const lastSigRef = useRef('')
  const savingRef = useRef(0)
  const dragRef = useRef<DragState | null>(null)
  const pendingRef = useRef<Layout | null>(null)
  const frameRef = useRef(0)
  const runtimeRef = useRef<RuntimeInfo | null>(null)
  const windowsRef = useRef(windows)
  windowsRef.current = windows

  const sigOf = (s: IslandSettings, p: Placement) => JSON.stringify([s, p])
  const setLocal = useCallback((s: IslandSettings, p: Placement) => {
    settingsRef.current = s
    placementRef.current = p
    lastSigRef.current = sigOf(s, p)
    setSettings(s)
    setPlacement(p)
  }, [])

  // Poll storage so changes made in the tool page take effect without restarting.
  useEffect(() => {
    let disposed = false
    let busy = false
    const sync = async () => {
      if (disposed || busy || draggingRef.current || animatingRef.current || savingRef.current) return
      busy = true
      const previousSig = lastSigRef.current
      try {
        const [nextSettings, nextPlacement] = await Promise.all([
          readSettings(storage),
          readPlacement(storage)
        ])
        if (
          disposed || draggingRef.current || animatingRef.current || savingRef.current ||
          previousSig !== lastSigRef.current
        ) return
        const sig = sigOf(nextSettings, nextPlacement)
        if (sig === lastSigRef.current) return
        setLocal(nextSettings, nextPlacement)
        const layout = await updateController(windowsRef.current, nextSettings, nextPlacement)
        if (!disposed && !draggingRef.current && sig === lastSigRef.current) layoutRef.current = layout
      } catch (cause) {
        reportCaughtError('lyric-island.controller.sync', cause)
      } finally {
        busy = false
      }
    }
    void sync()
    const timer = window.setInterval(() => void sync(), 700)
    return () => {
      disposed = true
      window.clearInterval(timer)
    }
  }, [storage, setLocal])

  useEffect(
    () => () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    },
    []
  )

  const compact = settings?.collapsed ?? false
  const showCover = compact || settings?.showCover
  const cover = track?.cover || player.track?.cover
  const coverSource = useCoverSource(cover, !!cover && !!showCover, 'small')
  const [failedCover, setFailedCover] = useState<string>()
  const lyrics = useLyrics(settings ? track : null)
  const status = player.status
  const { activeIndex, textRef } = useLyricTimeline(lyrics.lines, player, compact)
  const activeLine = lyrics.lines[activeIndex]
  const activeText = useMemo(
    () => activeLine?.words.map((word) => word.word).join('').trim() ?? '',
    [activeLine]
  )
  const translation = activeLine?.translatedLyric?.trim() ?? ''

  const title = track?.title || player.track?.title || ''
  const artist = track?.artist || player.track?.artist || ''
  const noTrack = !player.track && !track
  const waiting = snapshotPending || lyrics.loading
  const hasLyric = !!activeText
  const mainText = hasLyric
    ? activeText
    : waiting
      ? title || '正在加载…'
      : noTrack
        ? '未在播放'
        : title || '歌词灵动岛'
  const subText = hasLyric
    ? translation && (settings?.showTranslation ?? true)
      ? translation
      : artist
    : waiting
      ? '正在加载歌词…'
      : noTrack
        ? '在 NonsPlayer 中播放歌曲后显示同步歌词'
        : lyrics.lines.length
          ? artist
          : lyrics.error || '暂无歌词'

  // Long lines scroll horizontally instead of being truncated with an ellipsis.
  const mainOverflow = useOverflow([
    compact,
    mainText,
    settings?.width,
    settings?.mode,
    settings?.showCover,
    settings?.fontSize
  ])
  const subOverflow = useOverflow([
    compact,
    subText,
    settings?.width,
    settings?.mode,
    settings?.showCover,
    settings?.fontSize,
    settings?.showTranslation
  ])

  // Publish a runtime snapshot for the tool page (throttled; failures are non-fatal).
  const runtime: RuntimeInfo = {
    trackKey: track?.key ?? '',
    title,
    artist,
    lineCount: lyrics.lines.length,
    activeIndex,
    text: hasLyric ? activeText : '',
    translation,
    positionMs: Math.round(player.positionMs),
    status,
    offsetMs: lyrics.offsetMs,
    mode: settings?.mode ?? '',
    loading: waiting,
    error: track ? lyrics.error : '',
    bounds: null,
    updatedAt: 0
  }
  runtimeRef.current = runtime
  useEffect(() => {
    let lastPublished = ''
    let publishing = false
    const flush = () => {
      const current = runtimeRef.current
      if (!current || !lastSigRef.current || publishing) return
      const mode = current.mode
      if (!mode) return
      const value: RuntimeInfo = {
        ...current,
        bounds: { ...layoutRef.current }
      }
      const signature = JSON.stringify(value)
      if (signature === lastPublished) return
      publishing = true
      void storage.set(RUNTIME_KEY, { ...value, updatedAt: Date.now() })
        .then(() => { lastPublished = signature })
        .catch((cause) => reportCaughtError('lyric-island.runtime', cause))
        .finally(() => { publishing = false })
    }
    const timer = window.setInterval(flush, 900)
    return () => window.clearInterval(timer)
  }, [storage])

  const send = useCallback((bounds: Layout) => {
    void windowsRef.current
      .update(WINDOW_ID, {
        x: Math.round(bounds.x),
        y: Math.round(bounds.y),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height)
      })
      .catch((cause) => reportCaughtError('lyric-island.drag.update', cause))
  }, [])

  const flushMove = useCallback(() => {
    frameRef.current = 0
    const pending = pendingRef.current
    pendingRef.current = null
    if (!pending) return
    layoutRef.current = { ...pending }
    send(pending)
  }, [send])

  const applyPull = useCallback((x: number, y: number, strength: number) => {
    const el = capsuleRef.current
    if (!el) return
    el.style.setProperty('--li-pull-x', x.toFixed(3))
    el.style.setProperty('--li-pull-y', y.toFixed(3))
    el.style.setProperty('--li-pull', strength.toFixed(3))
  }, [])

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || draggingRef.current || settingsRef.current.clickThrough) return
    const target = event.target as HTMLElement | null
    if (target && target.closest('.li-ctl')) return
    if (animatingRef.current) return
    const active = settingsRef.current
    const layout = layoutRef.current
    const capW = capsuleWidth(layout.width)
    const capH = capsuleHeight(layout.height)
    dragRef.current = {
      pointerId: event.pointerId,
      startScreenX: event.screenX,
      startScreenY: event.screenY,
      startX: layout.x,
      startY: layout.y,
      width: layout.width,
      height: layout.height,
      capsuleW: capW,
      capsuleH: capH,
      mode: active.mode,
      moved: false
    }
    draggingRef.current = true
    setDragging(true)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is best-effort (e.g. synthetic events).
    }
    event.preventDefault()
  }, [])

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      const metrics = screenMetrics()
      const dx = event.screenX - drag.startScreenX
      const dy = event.screenY - drag.startScreenY
      // Ignore hand jitter so a plain click never nudges the capsule.
      if (!drag.moved) {
        if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return
        drag.moved = true
      }
      const rawX = drag.startX + dx
      const rawY = drag.mode === 'island' ? drag.startY + dy : drag.startY
      let pullX = 0
      let pullY = 0
      let strength = 0
      let outerX: number
      let outerY: number

      const zone = SNAP_THRESHOLD + 28
      if (drag.mode === 'island') {
        const bounds = islandDragBounds(drag.capsuleW, drag.capsuleH, metrics)
        let vx = toVisualX(rawX)
        let vy = toVisualY(rawY)
        const maxVX = metrics.width - drag.capsuleW
        const maxVY = metrics.availHeight - drag.capsuleH

        const leftDist = Math.max(0, vx)
        const rightDist = Math.max(0, maxVX - vx)
        const topDist = Math.max(0, vy)
        const bottomDist = Math.max(0, maxVY - vy)
        if (leftDist < zone) {
          const t = clamp(1 - leftDist / zone, 0, 1)
          pullX = -t
          strength = Math.max(strength, t)
        } else if (rightDist < zone) {
          const t = clamp(1 - rightDist / zone, 0, 1)
          pullX = t
          strength = Math.max(strength, t)
        }
        if (topDist < zone) {
          const t = clamp(1 - topDist / zone, 0, 1)
          pullY = -t
          strength = Math.max(strength, t)
        } else if (bottomDist < zone) {
          const t = clamp(1 - bottomDist / zone, 0, 1)
          pullY = t
          strength = Math.max(strength, t)
        }
        outerX = Math.round(clamp(toOuterX(clamp(vx, 0, maxVX)), bounds.minX, bounds.maxX))
        outerY = Math.round(clamp(toOuterY(clamp(vy, 0, maxVY)), bounds.minY, bounds.maxY))
      } else {
        const bounds = taskbarDragBounds(drag.capsuleW, metrics)
        let vx = toVisualX(rawX)
        const maxVX = metrics.width - drag.capsuleW
        const leftDist = Math.max(0, vx)
        const rightDist = Math.max(0, maxVX - vx)
        if (leftDist < zone) {
          const t = clamp(1 - leftDist / zone, 0, 1)
          pullX = -t
          strength = t
        } else if (rightDist < zone) {
          const t = clamp(1 - rightDist / zone, 0, 1)
          pullX = t
          strength = t
        }
        outerX = Math.round(clamp(toOuterX(clamp(vx, 0, maxVX)), bounds.minX, bounds.maxX))
        outerY = drag.startY
      }
      applyPull(pullX, pullY, strength)
      pendingRef.current = {
        x: outerX,
        y: outerY,
        width: drag.width,
        height: drag.height
      }
      if (!frameRef.current) frameRef.current = requestAnimationFrame(flushMove)
    },
    [applyPull, flushMove]
  )

  const animateTo = useCallback(
    (from: Layout, to: Layout, duration: number, easing: (t: number) => number) => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      animatingRef.current = true
      const started = performance.now()
      const step = (now: number) => {
        const t = clamp((now - started) / duration, 0, 1)
        const eased = easing(t)
        const bounds: Layout = {
          x: Math.round(from.x + (to.x - from.x) * eased),
          y: Math.round(from.y + (to.y - from.y) * eased),
          width: to.width,
          height: to.height
        }
        layoutRef.current = bounds
        send(bounds)
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step)
        } else {
          animFrameRef.current = 0
          animatingRef.current = false
        }
      }
      animFrameRef.current = requestAnimationFrame(step)
    },
    [send]
  )

  const toggleCollapsed = useCallback(() => {
    if (draggingRef.current || animatingRef.current) return
    const next = { ...settingsRef.current, collapsed: !settingsRef.current.collapsed }
    const previous = layoutRef.current
    const target = computeLayout(next, placementRef.current)
    setLocal(next, placementRef.current)
    savingRef.current++
    void storage.set(SETTINGS_KEY, next)
      .catch((cause) => reportCaughtError('lyric-island.collapse', cause))
      .finally(() => { savingRef.current-- })
    if (next.collapsed && next.mode === 'island' && !reducedMotion()) {
      // Keep the cover centred as the window shrinks and moves to the edge.
      const from = {
        ...target,
        x: Math.round(previous.x + (previous.width - target.width) / 2),
        y: Math.round(previous.y + (previous.height - target.height) / 2)
      }
      layoutRef.current = from
      send(from)
      animateTo(from, target, 310, easeOutCubic)
    } else {
      layoutRef.current = target
      send(target)
    }
  }, [animateTo, send, setLocal, storage])

  const finishDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      dragRef.current = null
      draggingRef.current = false
      setDragging(false)
      applyPull(0, 0, 0)
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = 0
      }
      const pending = pendingRef.current
      pendingRef.current = null
      if (pending) {
        layoutRef.current = { ...pending }
        send(pending)
      }
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        // Ignore capture release failures.
      }
      if (!drag.moved) {
        if (settingsRef.current.collapsed && event.type === 'pointerup') toggleCollapsed()
        return
      }
      const current = layoutRef.current
      const metrics = screenMetrics()
      const activeSettings = settingsRef.current
      let nextSettings = activeSettings
      let nextPlacement: Placement
      let snapped: boolean
      const previous = placementRef.current

      if (drag.mode === 'island' && activeSettings.collapsed) {
        const { span } = notchSize(activeSettings, metrics)
        nextPlacement = { ...previous, drop: nearestDock(current, metrics, span) }
        snapped = true
      } else if (drag.mode === 'island') {
        const result = snapIsland(
          current.x,
          current.y,
          drag.capsuleW,
          drag.capsuleH,
          metrics
        )
        nextPlacement = moveIsland(previous, {
          islandAnchor: result.anchor, islandX: result.x, islandY: result.y
        })
        snapped = result.snapped
      } else {
        const result = snapTaskbar(current.x, drag.capsuleW, metrics)
        nextPlacement = result.snapped
          ? previous
          : normalizePlacement({ ...previous, taskbarX: result.x })
        nextSettings = { ...activeSettings, taskbarSide: result.side }
        snapped = result.snapped
      }

      const target = computeLayout(nextSettings, nextPlacement)
      setLocal(nextSettings, nextPlacement)
      const writes: Promise<unknown>[] = []
      if (nextSettings.taskbarSide !== activeSettings.taskbarSide) {
        writes.push(storage.set(SETTINGS_KEY, nextSettings))
      }
      if (nextPlacement !== previous) writes.push(writePlacement(storage, nextPlacement))
      savingRef.current++
      void Promise.allSettled(writes).then((results) => {
        savingRef.current--
        for (const result of results) {
          if (result.status === 'rejected') reportCaughtError('lyric-island.placement.save', result.reason)
        }
      })
      // When switching between horizontal and vertical edges, rotate the
      // footprint around the cover, not the window's upper left corner.
      const from = {
        ...target,
        x: current.x + (current.width - target.width) / 2,
        y: current.y + (current.height - target.height) / 2
      }
      const distance = Math.abs(target.x - from.x) + Math.abs(target.y - from.y)
      if (distance < 0.5 || reducedMotion()) {
        layoutRef.current = { ...target }
        send(target)
        return
      }
      const duration = snapped ? clamp(180 + distance * 1.4, 220, 420) : 180
      animateTo(from, target, duration, snapped && !activeSettings.collapsed ? easeOutBack : easeOutCubic)
    },
    [animateTo, applyPull, send, setLocal, storage, toggleCollapsed]
  )

  // Sync layout when the window is resized by the page (width/height/font changes).
  useEffect(() => {
    if (!settings) return
    const timeout = window.setTimeout(() => {
      if (draggingRef.current || animatingRef.current) return
      const layout = computeLayout(settings, placement)
      const changed =
        layout.x !== layoutRef.current.x ||
        layout.y !== layoutRef.current.y ||
        layout.width !== layoutRef.current.width ||
        layout.height !== layoutRef.current.height
      if (!changed) return
      void updateController(windowsRef.current, settings, placement)
        .then((next) => {
          if (!draggingRef.current && !animatingRef.current) layoutRef.current = next
        })
        .catch((cause) => reportCaughtError('lyric-island.layout.sync', cause))
    }, 60)
    return () => window.clearTimeout(timeout)
  }, [settings, placement])

  const control = useCallback(
    (action: 'previous' | 'pause' | 'resume' | 'next') => {
      void player.control(action).catch((cause) => reportCaughtError('lyric-island.control', cause))
    },
    [player]
  )

  if (!settings) return null

  const mode = settings.mode
  const mainSize = Math.round(settings.fontSize)
  const subSize = Math.max(11, Math.round(settings.fontSize * 0.72))
  const coverSize =
    mode === 'taskbar' ? 26 : clamp(Math.round(mainSize * 2.45), 34, 44)
  const style = {
    '--li-main-size': `${mainSize}px`,
    '--li-sub-size': `${subSize}px`,
    '--li-cover': `${coverSize}px`
  } as React.CSSProperties
  const playing = status === 'playing'
  const busy = status === 'buffering' || status === 'loading'
  const showEq = mode === 'island' && settings.width >= 520
  const mainClass = hasLyric ? 'li-main' : 'li-main li-no-scan'
  const subClass = [
    'li-sub',
    hasLyric && translation && settings.showTranslation ? 'li-translation' : ''
  ]
    .filter(Boolean)
    .join(' ')
  const mainDistance = mainOverflow.distance
  const subDistance = subOverflow.distance
  const metrics = screenMetrics()
  const layout = computeLayout(settings, placement, metrics)
  const size = notchSize(settings, metrics)
  const edge = mode === 'island'
    ? (compact && placement.drop ? placement.drop : nearestDock(layout, metrics, size.span)).edge
    : undefined
  const x = toVisualX(layout.x)
  const y = toVisualY(layout.y)
  const gap = Math.min(x, y, metrics.width - x - capsuleWidth(layout.width),
    metrics.availHeight - y - capsuleHeight(layout.height))
  const attached = edge && !compact && !dragging && gap <= EDGE_MARGIN + 1
  const artwork = coverSource && coverSource !== failedCover ? (
    <img src={coverSource} alt="" draggable={false} onError={() => setFailedCover(coverSource)} />
  ) : NOTE_ICON

  return (
    <div
      className={`li-root ${attached ? 'li-attached' : ''} ${dragging ? 'li-moving' : ''}`}
      data-edge={edge}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onContextMenu={(event) => event.preventDefault()}
    >
      <style>{CSS}</style>
      {compact ? (
        <button
          type="button"
          className={`li-compact ${mode === 'taskbar' ? 'li-artwork' : 'li-drop'}`}
          aria-label="展开歌词"
          aria-expanded={false}
          title={`${title ? title + ' · ' : ''}点击展开歌词，拖动调整位置`}
          onClick={(event) => {
            // Pointer taps are handled on release, separately from a completed drag.
            if (event.detail === 0) toggleCollapsed()
          }}
        >
          {mode === 'taskbar' ? artwork : <Droplet playing={playing} size={size}>{artwork}</Droplet>}
        </button>
      ) : (
        <div
          ref={capsuleRef}
          className={`li-capsule ${mode === 'taskbar' ? 'li-taskbar' : ''} ${dragging ? 'li-dragging' : ''}`}
          role="status"
          aria-live="off"
        >
          {settings.showCover && (
            <div className={`li-cover ${playing ? 'li-playing' : ''}`}>
              {artwork}
            </div>
          )}
          <div className="li-text" ref={textRef}>
            <div className={mainClass} ref={mainOverflow.viewportRef}>
              <div
                key={mainText}
                className={marqueeClass(mainDistance)}
                style={marqueeStyle(mainDistance)}
                ref={mainOverflow.contentRef}
              >
                <span className="li-layer">
                  <span className="li-base">{mainText}</span>
                  {hasLyric && (
                    <span className="li-scan" aria-hidden="true">
                      {mainText}
                    </span>
                  )}
                </span>
              </div>
            </div>
            <div className={subClass} ref={subOverflow.viewportRef}>
              <div
                key={subText}
                className={marqueeClass(subDistance)}
                style={marqueeStyle(subDistance)}
                ref={subOverflow.contentRef}
              >
                <span className="li-base">{subText}</span>
              </div>
            </div>
          </div>
          {showEq && (
            <div
              className={`li-eq ${playing || busy ? 'li-live' : 'li-paused'}`}
              aria-hidden="true"
            >
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
          <div className="li-controls">
            <button
              type="button"
              className="li-ctl"
              aria-label="上一首"
              title="上一首"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation()
                control('previous')
              }}
            >
              {PREV_ICON}
            </button>
            <button
              type="button"
              className="li-ctl li-ctl-play"
              aria-label={playing ? '暂停' : '播放'}
              title={playing ? '暂停' : '播放'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation()
                control(playing ? 'pause' : 'resume')
              }}
            >
              {playing ? PAUSE_ICON : PLAY_ICON}
            </button>
            <button
              type="button"
              className="li-ctl"
              aria-label="下一首"
              title="下一首"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation()
                control('next')
              }}
            >
              {NEXT_ICON}
            </button>
            <button
              type="button"
              className="li-ctl li-fold"
              aria-label="收起歌词"
              aria-expanded={true}
              title={mode === 'taskbar' ? '收起歌词，仅显示封面' : '收起歌词为贴边水滴'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={toggleCollapsed}
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Only used to keep the API surface explicit for tests/consumers. */
export { errorMessage, normalizePlacement, EDGE_MARGIN }
