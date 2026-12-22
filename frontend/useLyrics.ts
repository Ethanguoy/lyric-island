/*
 * Playback state and lyric loading for the capsule.
 *
 * The lyric source fallback loop in `fetchLyrics` is adapted from NonsPlayer's
 * `app/src/features/lyrics/load-lyrics.ts`, Copyright Miaoyww 2026, licensed
 * under GPL-3.0-or-later (see NOTICE.md).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { reportCaughtError, usePlayer } from '@nonsplayer/plugin-sdk'
import type { CoverInput } from '@nonsplayer/plugin-sdk'
import {
  EmptyLyricsError,
  offsetLyrics,
  parseLyrics,
  type Cue,
  type LyricCorrection,
  type LyricLine,
  type LyricSources,
  type NativeLyrics
} from './lyrics'
import { errorMessage } from './config'

export interface RichTrack {
  key: string
  title: string
  artist: string
  album: string
  durationMs: number
  cover?: CoverInput
  source: { kind: 'local' | 'online'; cue?: Cue }
}

interface SnapshotTrack {
  key?: string
  title?: string
  artist?: string
  album?: string
  durationMs?: number
  cover?: CoverInput
  source?: {
    kind?: string
    cue?: Cue
  }
}

interface PlayerBootstrap {
  state?: { index?: number | null }
  queue?: { queue?: SnapshotTrack[] }
}

function toRichTrack(raw: SnapshotTrack | undefined): RichTrack | null {
  if (!raw || typeof raw.key !== 'string' || !raw.key) return null
  const kind = raw.source?.kind === 'local' ? 'local' : 'online'
  return {
    key: raw.key,
    title: raw.title ?? '',
    artist: raw.artist ?? '',
    album: raw.album ?? '',
    durationMs: typeof raw.durationMs === 'number' ? raw.durationMs : 0,
    cover: raw.cover,
    source: { kind, cue: raw.source?.cue }
  }
}

const DEFAULT_SOURCES: LyricSources = { localSource: 'online', amll: true, qq: true }

export interface NowPlaying {
  player: ReturnType<typeof usePlayer>
  track: RichTrack | null
}

/**
 * The SDK's player view lacks the track key, so the full current track comes from
 * `player_snapshot` when its metadata changes. Lyrics, cue ranges and covers all
 * depend on that snapshot.
 */
export function useNowPlaying(): NowPlaying {
  const player = usePlayer()
  const basic = player.track
  const signature = basic
    ? JSON.stringify([basic.title, basic.artist, basic.album, basic.durationMs, basic.cover])
    : ''
  const [track, setTrack] = useState<RichTrack | null>(null)

  useEffect(() => {
    if (!basic) {
      setTrack(null)
      return
    }
    let disposed = false
    invoke<PlayerBootstrap>('player_snapshot')
      .then((bootstrap) => {
        if (disposed) return
        const index = bootstrap?.state?.index
        const queue = bootstrap?.queue?.queue
        const raw =
          typeof index === 'number' && Array.isArray(queue) ? queue[index] : undefined
        const next = toRichTrack(raw)
        if (!next) {
          setTrack(null)
          return
        }
        // Guard against an outdated snapshot arriving after a fast track change.
        const matches =
          next.title === basic.title &&
          next.artist === basic.artist &&
          next.album === basic.album
        setTrack(matches ? next : null)
      })
      .catch((cause) => {
        reportCaughtError('lyric-island.playerSnapshot', cause)
        if (!disposed) setTrack(null)
      })
    return () => {
      disposed = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return { player, track }
}

async function fetchLyrics(
  track: RichTrack,
  refresh: boolean,
  sources: LyricSources,
  isCurrent: () => boolean,
  manual: boolean,
  selectedSource: 'qq' | 'netease' | null,
  parse: (value: NativeLyrics | null) => LyricLine[]
): Promise<LyricLine[]> {
  manual ||= !!selectedSource
  if (!manual && track.source.kind === 'local' && sources.localSource === 'local') {
    let skipEmbedded = false
    let skipTtml = false
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!isCurrent()) return []
      const lyrics = await invoke<NativeLyrics | null>('local_track_lyrics', {
        key: track.key,
        skipEmbedded,
        skipTtml
      })
      if (!isCurrent()) return []
      try {
        return parse(lyrics)
      } catch (cause) {
        if (attempt === 2) throw cause
        if (lyrics?.format === 'ttml') {
          skipTtml = true
          skipEmbedded = true
        } else if (lyrics?.format === 'lrc' && !skipEmbedded) {
          skipEmbedded = true
        } else throw cause
      }
    }
    return []
  }
  let skipAmll = !!selectedSource || !sources.amll
  let skipQq = selectedSource ? selectedSource !== 'qq' : !sources.qq
  let skipQrc = false
  let skipNetease = selectedSource === 'qq'
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!isCurrent()) return []
    const lyrics = await invoke<NativeLyrics | null>('track_lyrics', {
      key: track.key,
      refresh: attempt === 0 && refresh,
      skipAmll,
      skipQq,
      skipQrc,
      skipNetease
    })
    if (!isCurrent()) return []
    try {
      return parse(lyrics)
    } catch (cause) {
      if (manual && !(lyrics?.source === 'qq' && lyrics.format === 'qrc' && !skipQrc)) throw cause
      if (lyrics?.source === 'amll') skipAmll = true
      else if (lyrics?.source === 'qq' && lyrics.format === 'qrc' && !skipQrc) skipQrc = true
      else if (lyrics?.source === 'qq') skipQq = true
      else if (track.source.kind === 'local' && lyrics?.source === 'netease') skipNetease = true
      else throw cause
    }
  }
  return []
}

export interface LyricsResult {
  lines: LyricLine[]
  loading: boolean
  error: string
  empty: boolean
  offsetMs: number
}

/**
 * Loads lyrics for the current track with the same source selection and correction
 * semantics as the built-in desktop lyrics, then applies global + per-track offsets.
 */
export function useLyrics(track: RichTrack | null): LyricsResult {
  const [sources, setSources] = useState<LyricSources>(DEFAULT_SOURCES)
  const [sourcesReady, setSourcesReady] = useState(false)
  const [globalOffset, setGlobalOffset] = useState(0)
  const [correctionOffset, setCorrectionOffset] = useState(0)
  const [rawLines, setRawLines] = useState<LyricLine[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const keyRef = useRef('')

  useEffect(() => {
    let disposed = false
    const cleanups: (() => void)[] = []
    const retain = (cleanup: () => void) => {
      if (disposed) cleanup()
      else cleanups.push(cleanup)
    }
    void invoke<LyricSources>('lyric_sources')
      .then((value) => {
        if (disposed) return
        if (value && typeof value === 'object') setSources({ ...DEFAULT_SOURCES, ...value })
        setSourcesReady(true)
      })
      .catch((cause) => {
        reportCaughtError('lyric-island.lyricSources', cause)
        if (!disposed) setSourcesReady(true)
      })
    void invoke<number>('lyric_global_offset', { legacyOffsetMs: null })
      .then((value) => {
        if (!disposed && typeof value === 'number' && Number.isFinite(value)) setGlobalOffset(value)
      })
      .catch((cause) => reportCaughtError('lyric-island.globalOffset', cause))
    void listen<LyricSources>('lyric-sources-changed', ({ payload }) => {
      if (!disposed && payload && typeof payload === 'object')
        setSources({ ...DEFAULT_SOURCES, ...payload })
    })
      .then(retain)
      .catch((cause) => reportCaughtError('lyric-island.sourcesEvent', cause))
    void listen<number>('lyric-global-offset-changed', ({ payload }) => {
      if (!disposed && typeof payload === 'number' && Number.isFinite(payload))
        setGlobalOffset(payload)
    })
      .then(retain)
      .catch((cause) => reportCaughtError('lyric-island.globalOffsetEvent', cause))
    return () => {
      disposed = true
      cleanups.splice(0).forEach((cleanup) => cleanup())
    }
  }, [])

  useEffect(() => {
    keyRef.current = track?.key ?? ''
  }, [track?.key])

  useEffect(() => {
    const key = track?.key ?? ''
    if (!key) return
    let disposed = false
    const cleanups: (() => void)[] = []
    const bind = async () => {
      for (const event of ['lyrics-updated', 'lyric-correction-changed', 'lyric-offset-changed']) {
        const cleanup = await listen<{ key?: string } | string>(event, ({ payload }) => {
          const eventKey = typeof payload === 'string' ? payload : payload?.key
          if (!disposed && eventKey === key) setRevision((value) => value + 1)
        })
        if (disposed) cleanup()
        else cleanups.push(cleanup)
      }
    }
    void bind().catch((cause) => reportCaughtError('lyric-island.lyricEvents', cause))
    return () => {
      disposed = true
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [track?.key])

  useEffect(() => {
    if (!track) {
      setRawLines([])
      setLoading(false)
      setError('')
      setCorrectionOffset(0)
      return
    }
    if (!sourcesReady) {
      setLoading(true)
      return
    }
    let disposed = false
    const isCurrent = () => !disposed
    setLoading(true)
    setError('')
    const { key, durationMs, source } = track
    const cue = source.kind === 'local' ? source.cue : undefined
    void invoke<LyricCorrection>('lyric_correction', { key })
      .catch(() => null)
      .then((correction) => {
        if (disposed) return null
        setCorrectionOffset(correction?.offsetMs ?? 0)
        const manual = !!(correction?.candidate || correction?.localTtml || correction?.source)
        return fetchLyrics(
          track,
          !!correction?.localTtml,
          sources,
          isCurrent,
          manual,
          correction?.source ?? null,
          (value) =>
            value ? parseLyrics(value, durationMs, cue) : ([] as LyricLine[])
        )
      })
      .then((lines) => {
        if (disposed) return
        if (lines && lines.length) {
          setRawLines(lines)
          setError('')
        } else {
          setRawLines([])
          setError('暂无歌词')
        }
      })
      .catch((cause) => {
        if (disposed) return
        setRawLines([])
        if (cause instanceof EmptyLyricsError) setError('暂无歌词')
        else {
          reportCaughtError('lyric-island.loadLyrics', cause)
          setError(errorMessage(cause))
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false)
      })
    return () => {
      disposed = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.key, track?.durationMs, track?.source?.kind, track?.source?.cue?.startMs, sourcesReady, revision, sources])

  const offsetMs = globalOffset + correctionOffset
  const lines = useMemo(() => offsetLyrics(rawLines, offsetMs), [rawLines, offsetMs])

  return {
    lines,
    loading,
    error,
    empty: !loading && !error && !lines.length,
    offsetMs
  }
}

/** Extrapolates the 250ms progress tick to per-frame smoothness while playing. */
export function useSmoothPosition(positionMs: number, status: string, durationMs: number): number {
  const [position, setPosition] = useState(positionMs)
  const base = useRef({ positionMs, status, at: performance.now() })
  useEffect(() => {
    base.current = { positionMs, status, at: performance.now() }
    setPosition(positionMs)
    if (status !== 'playing') return
    let frame = 0
    const tick = () => {
      const elapsed = performance.now() - base.current.at
      const raw = base.current.positionMs + elapsed
      setPosition(durationMs > 0 ? Math.min(durationMs, raw) : raw)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [positionMs, status, durationMs])
  return position
}
