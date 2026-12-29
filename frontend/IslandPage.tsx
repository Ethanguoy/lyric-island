import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MusicPageHeader,
  reportCaughtError,
  usePluginStorage,
  usePluginWindows
} from '@nonsplayer/plugin-sdk'
import {
  DEFAULT_SETTINGS,
  ISLAND_PRESETS,
  MIN_FONT_SIZE,
  MAX_FONT_SIZE,
  MIN_WIDTH,
  MAX_WIDTH,
  RUNTIME_KEY,
  SETTINGS_KEY,
  PLACEMENT_KEY,
  defaultPlacement,
  EDGE_MARGIN,
  errorMessage,
  islandHeight,
  moveIsland,
  notchSize,
  normalizeRuntime,
  normalizeSettings,
  presetPlacement,
  readPlacement,
  readSettings,
  toOuterY,
  writePlacement,
  type IslandPreset,
  type IslandSettings,
  type Placement,
  type RuntimeInfo,
  type TaskbarSide
} from './config'
import { applyController, closeController, updateController, WINDOW_ID } from './window'

const CSS = `
.li-page { display: flex; flex-direction: column; gap: 18px; max-width: 880px; color: var(--foreground, #eee); }
.li-page * { box-sizing: border-box; }
.li-card {
  border: 1px solid var(--border, rgba(255,255,255,.12));
  border-radius: 16px;
  padding: 16px 18px;
  background: var(--card, rgba(255,255,255,.04));
  display: flex; flex-direction: column; gap: 14px;
}
.li-card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.li-card-title { font-size: 15px; font-weight: 700; letter-spacing: .01em; }
.li-card-sub { font-size: 12.5px; color: var(--muted-foreground, #9a9a9a); line-height: 1.55; }
.li-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.li-row-label { display: flex; flex-direction: column; gap: 2px; min-width: 120px; }
.li-row-title { font-size: 13.5px; font-weight: 600; }
.li-row-hint { font-size: 12px; color: var(--muted-foreground, #9a9a9a); line-height: 1.5; }
.li-switch {
  position: relative; flex: none; width: 48px; height: 28px; padding: 0; border-radius: 999px;
  border: 1px solid var(--border, rgba(255,255,255,.18)); background: var(--muted, rgba(255,255,255,.10));
  cursor: pointer; transition: background .18s ease, border-color .18s ease;
}
.li-switch[data-on="true"] { background: var(--primary, #f2f2f2); border-color: transparent; }
.li-switch span {
  position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%;
  background: var(--foreground, #fff); transition: transform .18s ease, background .18s ease;
  box-shadow: 0 1px 3px rgba(0,0,0,.35);
}
.li-switch[data-on="true"] span { transform: translateX(20px); background: var(--primary-foreground, #111); }
.li-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 12px; background: var(--muted, rgba(255,255,255,.08)); border: 1px solid var(--border, rgba(255,255,255,.10)); flex-wrap: wrap; }
.li-seg button {
  border: 0; background: transparent; color: var(--muted-foreground, #aaa); font: inherit; font-size: 12.5px;
  padding: 7px 12px; border-radius: 9px; cursor: pointer; transition: background .15s ease, color .15s ease;
  white-space: nowrap;
}
.li-seg button:hover { color: var(--foreground, #fff); }
.li-seg button:disabled { opacity: .5; cursor: default; }
.li-seg button[data-active="true"] { background: var(--background, #111); color: var(--foreground, #fff); box-shadow: 0 1px 4px rgba(0,0,0,.25); }
.li-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 8px; }
.li-preset {
  border: 1px solid var(--border, rgba(255,255,255,.12)); background: var(--muted, rgba(255,255,255,.05));
  color: var(--foreground, #eee); font: inherit; font-size: 12.5px; padding: 10px 8px; border-radius: 11px;
  cursor: pointer; transition: background .15s ease, border-color .15s ease, transform .1s ease;
}
.li-preset:hover { background: var(--accent, rgba(255,255,255,.10)); }
.li-preset[data-active="true"] { border-color: var(--primary, #fff); background: var(--accent, rgba(255,255,255,.12)); font-weight: 600; }
.li-slider { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 220px; max-width: 420px; }
.li-slider input[type="range"] { flex: 1; min-width: 0; accent-color: var(--primary, #f2f2f2); height: 22px; cursor: pointer; }
.li-value { font-variant-numeric: tabular-nums; font-size: 12.5px; color: var(--muted-foreground, #9a9a9a); min-width: 56px; text-align: right; }
.li-status { display: flex; flex-direction: column; gap: 8px; }
.li-status-line { display: flex; gap: 10px; align-items: baseline; font-size: 13px; }
.li-status-key { color: var(--muted-foreground, #9a9a9a); flex: none; width: 76px; font-size: 12px; }
.li-status-val { min-width: 0; overflow-wrap: anywhere; line-height: 1.5; }
.li-status-val.li-mono { font-variant-numeric: tabular-nums; }
.li-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 6px; background: #888; vertical-align: 1px; }
.li-dot[data-state="on"] { background: #35c26b; }
.li-dot[data-state="err"] { background: #e5484d; }
.li-dot[data-state="wait"] { background: #f5a524; }
.li-note {
  font-size: 12px; line-height: 1.6; color: var(--muted-foreground, #9a9a9a);
  border-left: 2px solid var(--border, rgba(255,255,255,.18)); padding-left: 10px;
}
.li-error {
  font-size: 12.5px; color: #ff8589; background: rgba(229,72,77,.10); border: 1px solid rgba(229,72,77,.28);
  border-radius: 10px; padding: 9px 12px; overflow-wrap: anywhere;
}
.li-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.li-btn {
  border: 1px solid var(--border, rgba(255,255,255,.14)); background: var(--muted, rgba(255,255,255,.06));
  color: var(--foreground, #eee); font: inherit; font-size: 12.5px; padding: 8px 14px; border-radius: 10px; cursor: pointer;
  transition: background .15s ease;
}
.li-btn:hover { background: var(--accent, rgba(255,255,255,.12)); }
.li-btn:disabled { opacity: .5; cursor: default; }
`

const MODES: { value: 'island' | 'taskbar'; label: string }[] = [
  { value: 'island', label: '灵动岛胶囊' },
  { value: 'taskbar', label: '任务栏歌词' }
]

const TASKBAR_SIDES: { value: TaskbarSide; label: string }[] = [
  { value: 'left', label: '左侧' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右侧' },
  { value: 'custom', label: '自定义' }
]

export function LyricIslandPage() {
  const storage = usePluginStorage()
  const windows = usePluginWindows()
  const [settings, setSettings] = useState<IslandSettings | null>(null)
  const [placement, setPlacement] = useState<Placement>({})
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const settingsRef = useRef<IslandSettings | null>(null)
  const placementRef = useRef<Placement>({})
  const dirtyRef = useRef(false)

  const apply = useCallback((next: IslandSettings, nextPlacement: Placement) => {
    settingsRef.current = next
    placementRef.current = nextPlacement
    setSettings(next)
    setPlacement(nextPlacement)
  }, [])

  useEffect(() => {
    let disposed = false
    void Promise.all([readSettings(storage), readPlacement(storage)])
      .then(([loadedSettings, loadedPlacement]) => {
        if (disposed) return
        apply(loadedSettings, loadedPlacement)
      })
      .catch((cause) => {
        if (!disposed) setError(errorMessage(cause))
      })
    return () => {
      disposed = true
    }
  }, [storage, apply])

  // Refresh when the controller window saves a new placement (after dragging) or settings.
  useEffect(() => {
    let disposed = false
    let busyPoll = false
    const poll = async () => {
      if (disposed || busyPoll || busy || dirtyRef.current) return
      busyPoll = true
      try {
        const [nextSettings, nextPlacement] = await Promise.all([
          readSettings(storage),
          readPlacement(storage)
        ])
        if (disposed || dirtyRef.current) return
        const current = settingsRef.current
        const nextSig = JSON.stringify([nextSettings, nextPlacement])
        const currentSig = JSON.stringify([current ?? DEFAULT_SETTINGS, placementRef.current])
        if (nextSig !== currentSig) apply(nextSettings, nextPlacement)
      } catch {
        // Transient storage failures are non-fatal for polling.
      } finally {
        busyPoll = false
      }
    }
    const timer = window.setInterval(() => void poll(), 1000)
    return () => {
      disposed = true
      window.clearInterval(timer)
    }
  }, [storage, apply, busy])

  useEffect(() => {
    let disposed = false
    let busyPoll = false
    const poll = async () => {
      if (disposed || busyPoll) return
      busyPoll = true
      try {
        const raw = await storage.get<unknown>(RUNTIME_KEY)
        if (!disposed) setRuntime(raw ? normalizeRuntime(raw) : null)
      } catch {
        // Runtime telemetry is optional.
      } finally {
        busyPoll = false
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 1000)
    return () => {
      disposed = true
      window.clearInterval(timer)
    }
  }, [storage])

  const safe = (fn: () => Promise<void>) => {
    void fn().catch((cause) => {
      reportCaughtError('lyric-island.page', cause)
      setError(errorMessage(cause))
    })
  }

  const syncWindow = useCallback(
    async (next: IslandSettings, nextPlacement: Placement) => {
      if (!next.enabled) {
        await closeController(windows).catch(() => {
          // The window may already be closed.
        })
        return
      }
      try {
        await updateController(windows, next, nextPlacement)
      } catch {
        // The window may not exist yet (e.g. after a host restart): open then position it.
        await applyController(windows, next, nextPlacement)
      }
    },
    [windows]
  )

  const save = useCallback(
    async (next: IslandSettings, nextPlacement: Placement = placementRef.current) => {
      dirtyRef.current = true
      try {
        await storage.set(SETTINGS_KEY, next)
        if (nextPlacement !== placementRef.current) await writePlacement(storage, nextPlacement)
        apply(next, nextPlacement)
        await syncWindow(next, nextPlacement)
        setError('')
      } finally {
        dirtyRef.current = false
      }
    },
    [storage, apply, syncWindow]
  )

  const update = (patch: Partial<IslandSettings>) => {
    if (!settingsRef.current || busy) return
    const next = normalizeSettings({ ...settingsRef.current, ...patch })
    setBusy(true)
    safe(async () => {
      try {
        await save(next)
      } finally {
        setBusy(false)
      }
    })
  }

  const selectPreset = (preset: IslandPreset) => {
    if (!settingsRef.current || busy) return
    const next = normalizeSettings(settingsRef.current)
    const nextPlacement = moveIsland(
      placementRef.current,
      presetPlacement(preset, next.width, islandHeight(next))
    )
    setBusy(true)
    safe(async () => {
      try {
        await save(next, nextPlacement)
      } finally {
        setBusy(false)
      }
    })
  }

  const toggleEnabled = () => {
    if (!settingsRef.current || busy) return
    update({ enabled: !settingsRef.current.enabled })
  }

  const reset = () => {
    if (busy) return
    const next = normalizeSettings({ ...DEFAULT_SETTINGS, enabled: settingsRef.current?.enabled ?? true })
    const nextPlacement: Placement = defaultPlacement(next)
    setBusy(true)
    safe(async () => {
      try {
        await save(next, nextPlacement)
      } finally {
        setBusy(false)
      }
    })
  }

  if (!settings) {
    return (
      <div className="li-page">
        <style>{CSS}</style>
        <MusicPageHeader title="歌词灵动岛 · 任务栏歌词" />
        <p className="li-card-sub">正在读取插件设置…</p>
      </div>
    )
  }

  const anchor = placement.islandAnchor ?? (placement.islandX === undefined ? 'center' : undefined)
  const activePreset = settings.mode === 'island' && !(settings.collapsed && placement.drop) && ISLAND_PRESETS.find(({ id }) => {
    const preset = presetPlacement(id, settings.width, islandHeight(settings))
    return preset.islandAnchor === anchor && preset.islandY === (placement.islandY ?? toOuterY(EDGE_MARGIN))
  })?.id
  const runtimeOn = settings.enabled
  const size = notchSize(settings)
  const noLyrics = runtime?.error === '暂无歌词'
  const state = !runtimeOn
    ? 'off'
    : runtime?.error && !noLyrics
      ? 'err'
      : runtime?.loading
        ? 'wait'
        : 'on'
  const stateText =
    state === 'off'
      ? '未启用'
      : state === 'err'
        ? '已启用 · 歌词加载异常'
        : state === 'wait'
          ? '已启用 · 正在加载'
          : '已启用 · 正在显示'
  const windowMode = settings.mode === 'taskbar'
    ? settings.collapsed ? '任务栏封面' : '任务栏歌词'
    : settings.collapsed ? (placement.drop?.edge === 'free' ? '悬浮圆球' : '贴边水滴') : '灵动岛胶囊'

  return (
    <div className="li-page">
      <style>{CSS}</style>
      <MusicPageHeader title="歌词灵动岛 · 任务栏歌词" />

      <div className="li-card">
        <div className="li-card-head">
          <div>
            <div className="li-card-title">显示开关</div>
            <div className="li-card-sub">
              开启后会在桌面上显示独立歌词窗口；关闭后窗口立即隐藏，设置保留。
            </div>
          </div>
          <button
            className="li-switch"
            data-on={settings.enabled}
            role="switch"
            aria-checked={settings.enabled}
            aria-label="启用歌词灵动岛"
            disabled={busy}
            onClick={toggleEnabled}
          >
            <span />
          </button>
        </div>
        <div className="li-status">
          <div className="li-status-line">
            <span className="li-status-key">当前状态</span>
            <span className="li-status-val">
              <span className="li-dot" data-state={state} />
              {stateText}
            </span>
          </div>
          <div className="li-status-line">
            <span className="li-status-key">窗口样式</span>
            <span className="li-status-val">{windowMode}</span>
          </div>
          {runtimeOn && runtime && (runtime.title || runtime.text) ? (
            <>
              <div className="li-status-line">
                <span className="li-status-key">正在播放</span>
                <span className="li-status-val">
                  {runtime.title || '—'}
                  {runtime.artist ? ` — ${runtime.artist}` : ''}
                </span>
              </div>
              <div className="li-status-line">
                <span className="li-status-key">当前歌词</span>
                <span className="li-status-val">{runtime.text || (noLyrics ? runtime.error : '—')}</span>
              </div>
              {runtime.translation ? (
                <div className="li-status-line">
                  <span className="li-status-key">翻译</span>
                  <span className="li-status-val">{runtime.translation}</span>
                </div>
              ) : null}
              <div className="li-status-line">
                <span className="li-status-key">进度</span>
                <span className="li-status-val li-mono">
                  {runtime.activeIndex + 1 > 0 ? `第 ${runtime.activeIndex + 1} / ${runtime.lineCount} 行` : `${runtime.lineCount} 行歌词`}
                  {' · '}
                  {Math.floor(runtime.positionMs / 1000)} 秒
                </span>
              </div>
              {runtime.bounds ? (
                <div className="li-status-line">
                  <span className="li-status-key">窗口位置</span>
                  <span className="li-status-val li-mono">
                    x {runtime.bounds.x} · y {runtime.bounds.y} · {runtime.bounds.width} × {runtime.bounds.height}
                  </span>
                </div>
              ) : null}
            </>
          ) : null}
          {state === 'err' && <div className="li-error">{runtime?.error}</div>}
        </div>
        {error ? <div className="li-error">{error}</div> : null}
      </div>

      <div className="li-card">
        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">显示模式</div>
            <div className="li-row-hint">
              把歌词或封面拖入底部任务栏，松手即可切换到任务栏模式。向上拖回桌面即可恢复灵动岛。
            </div>
          </div>
          <div className="li-seg" role="tablist" aria-label="显示模式">
            {MODES.map((mode) => (
              <button
                key={mode.value}
                role="tab"
                aria-selected={settings.mode === mode.value}
                data-active={settings.mode === mode.value}
                disabled={busy}
                onClick={() => update({ mode: mode.value })}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">收起歌词</div>
            <div className="li-row-hint">
              {settings.mode === 'island'
                ? `拖动时变为直径 ${size.depth} px 的圆球，靠近边缘松手后吸附为 ${size.span} × ${size.depth} px 的水滴。封面直径 ${size.cover} px。`
                : '收起后只显示当前歌曲封面。'}
              {settings.clickThrough ? '已开启鼠标穿透，请在这里展开歌词。' : '单击即可展开歌词。'}
            </div>
          </div>
          <button
            className="li-switch"
            data-on={settings.collapsed}
            role="switch"
            aria-checked={settings.collapsed}
            aria-label="收起歌词"
            disabled={busy}
            onClick={() => update({ collapsed: !settings.collapsed })}
          >
            <span />
          </button>
        </div>

        {settings.mode === 'island' ? (
          <div className="li-row" style={{ alignItems: 'flex-start' }}>
            <div className="li-row-label">
              <div className="li-row-title">吸附位置</div>
              <div className="li-row-hint">
                选择预置位置，或直接拖动。离边缘 40 px 以内松手即可吸附，在屏幕中间松手可自由放置。
              </div>
            </div>
            <div className="li-grid" style={{ flex: 1, minWidth: 260 }}>
              {ISLAND_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  className="li-preset"
                  data-active={activePreset === preset.id}
                  disabled={busy}
                  onClick={() => selectPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="li-row">
            <div className="li-row-label">
              <div className="li-row-title">任务栏位置</div>
              <div className="li-row-hint">
                拖动歌词条可吸附到左侧、居中或右侧。停在其他位置后，点「自定义」可回到上次拖放的位置。
              </div>
            </div>
            <div className="li-seg" role="tablist" aria-label="任务栏位置">
              {TASKBAR_SIDES.map((side) => (
                <button
                  key={side.value}
                  role="tab"
                  aria-selected={settings.taskbarSide === side.value}
                  data-active={settings.taskbarSide === side.value}
                  disabled={busy || (side.value === 'custom' && placement.taskbarX === undefined)}
                  onClick={() => update({ taskbarSide: side.value })}
                >
                  {side.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">宽度</div>
            <div className="li-row-hint">
              默认 350 px，可继续调窄；过宽会遮住任务栏图标。超长歌词会自动水平滚动显示。
            </div>
          </div>
          <div className="li-slider">
            <input
              type="range"
              min={MIN_WIDTH}
              max={MAX_WIDTH}
              step={10}
              value={settings.width}
              disabled={busy}
              aria-label="窗口宽度"
              onChange={(event) => update({ width: Number(event.currentTarget.value) })}
            />
            <span className="li-value">{settings.width} px</span>
          </div>
        </div>

        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">字号</div>
            <div className="li-row-hint">同时影响主歌词与翻译字号；灵动岛高度会随字号略微增高。</div>
          </div>
          <div className="li-slider">
            <input
              type="range"
              min={MIN_FONT_SIZE}
              max={MAX_FONT_SIZE}
              step={1}
              value={settings.fontSize}
              disabled={busy}
              aria-label="歌词字号"
              onChange={(event) => update({ fontSize: Number(event.currentTarget.value) })}
            />
            <span className="li-value">{settings.fontSize} px</span>
          </div>
        </div>
      </div>

      <div className="li-card">
        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">展开时显示封面</div>
            <div className="li-row-hint">在胶囊左侧显示当前歌曲封面；无封面时显示音符占位。</div>
          </div>
          <button
            className="li-switch"
            data-on={settings.showCover}
            role="switch"
            aria-checked={settings.showCover}
            aria-label="显示封面"
            disabled={busy}
            onClick={() => update({ showCover: !settings.showCover })}
          >
            <span />
          </button>
        </div>
        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">显示翻译</div>
            <div className="li-row-hint">有翻译时显示在主歌词下方；没有翻译时回退显示歌手。</div>
          </div>
          <button
            className="li-switch"
            data-on={settings.showTranslation}
            role="switch"
            aria-checked={settings.showTranslation}
            aria-label="显示翻译"
            disabled={busy}
            onClick={() => update({ showTranslation: !settings.showTranslation })}
          >
            <span />
          </button>
        </div>
        <div className="li-row">
          <div className="li-row-label">
            <div className="li-row-title">鼠标穿透</div>
            <div className="li-row-hint">
              开启后鼠标点击会穿过歌词窗口。开启期间无法在桌面上拖动它，需要回到本页关闭穿透后再拖动。
            </div>
          </div>
          <button
            className="li-switch"
            data-on={settings.clickThrough}
            role="switch"
            aria-checked={settings.clickThrough}
            aria-label="鼠标穿透"
            disabled={busy}
            onClick={() => update({ clickThrough: !settings.clickThrough })}
          >
            <span />
          </button>
        </div>
        <div className="li-actions">
          <button className="li-btn" disabled={busy} onClick={reset}>
            恢复默认设置
          </button>
          <button
            className="li-btn"
            disabled={busy || !settings.enabled}
            onClick={() =>
              safe(async () => {
                setBusy(true)
                try {
                  // Reassert topmost only on request. syncWindow also recreates a closed window.
                  await windows.update(WINDOW_ID, { alwaysOnTop: false }).catch(() => undefined)
                  await syncWindow(settings, placementRef.current)
                  setError('')
                } finally {
                  setBusy(false)
                }
              })
            }
          >
            重新定位并置顶
          </button>
        </div>
      </div>

      <div className="li-note">
        点击歌词右侧的向下箭头即可收起。任务栏模式建议选择空白区域，避免遮住系统图标。
        插件仅使用 Nons 的窗口置顶功能。如果歌词或封面被任务栏挡住，请点击「重新定位并置顶」。
      </div>
    </div>
  )
}

/** Exported for tests. */
export { PLACEMENT_KEY }
