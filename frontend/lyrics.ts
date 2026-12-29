/*
 * Lyric parsing for the capsule.
 *
 * Portions of this file (netease metadata stripping, inline / same-time
 * translation handling, parseLyricsContent, parseLyrics, offsetLyrics,
 * lineIndexAt and wordScanProgress) are adapted from NonsPlayer
 * (https://github.com/Miaoyww/Nons), Copyright Miaoyww 2026, licensed under
 * GPL-3.0-or-later. NonsPlayer is distributed under GPL-3.0 and this plugin is
 * distributed under AGPL-3.0-only; see LICENSES/ and NOTICE.md for details.
 */
import { parseLrc, parseQrc, parseTTML, parseYrc } from '@applemusic-like-lyrics/lyric'

export interface LyricWord {
  startTime: number
  endTime: number
  word: string
  romanWord?: string
}

export interface LyricLine {
  words: LyricWord[]
  translatedLyric: string
  romanLyric: string
  isBG: boolean
  isDuet: boolean
  startTime: number
  endTime: number
}

export interface NativeLyrics {
  source: 'amll' | 'qq' | 'netease' | 'local'
  format: 'ttml' | 'yrc' | 'qrc' | 'lrc'
  content: string
  translation: string | null
  romanization: string | null
}

export interface LyricSources {
  localSource: 'online' | 'local'
  amll: boolean
  qq: boolean
}

export interface LyricCorrection {
  source: 'qq' | 'netease' | null
  candidate: unknown
  localTtml: unknown
  offsetMs: number | null
}

export class EmptyLyricsError extends Error {
  readonly code = 'emptyLyrics'
  constructor() {
    super('暂无歌词')
    this.name = 'EmptyLyricsError'
  }
}

const metadataPrefix = /^\s*(?:\[[^\]\r\n]+\]\s*)*/

function isNeteaseMetadata(line: string): boolean {
  const json = line.replace(metadataPrefix, '')
  if (!json.startsWith('{')) return false
  try {
    const value = JSON.parse(json) as { c?: { tx?: unknown }[] }
    return Array.isArray(value.c) && value.c.some((item) => typeof item?.tx === 'string')
  } catch {
    return false
  }
}

export function stripNeteaseMetadata(content: string): string {
  return content
    .split(/\r?\n/)
    .filter((line) => !isNeteaseMetadata(line))
    .join('\n')
}

function lineText(line: LyricLine): string {
  return line.words.map((word) => word.word).join('')
}

interface InlineTranslation {
  originalEnd: number
  translation: string
}

const inlineDelimiter = /\s+[/／]\s+|\s*\/\/\s*/
const slashDelimiter = /^(.*?)\s*[/／]\s*(.*?)$/
const cjk = /[\u1100-\u11ff\u3040-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/

function splitInline(value: string): InlineTranslation | null {
  const match = inlineDelimiter.exec(value)
  if (match) {
    const translation = value.slice(match.index + match[0].length).trim()
    if (value.slice(0, match.index).trim() && translation)
      return { originalEnd: match.index, translation }
  }
  const slash = slashDelimiter.exec(value)
  if (!slash) return null
  const original = slash[1].trim()
  const translation = slash[2].trim()
  if (!original || !translation || !(cjk.test(original) || cjk.test(translation))) return null
  return { originalEnd: slash[1].length, translation }
}

function withoutTranslation(line: LyricLine, end: number): LyricWord[] {
  const words: LyricWord[] = []
  let offset = 0
  for (const word of line.words) {
    if (offset >= end) break
    const remaining = end - offset
    if (word.word.length <= remaining) {
      words.push(word)
    } else {
      const kept = word.word.slice(0, remaining).trimEnd()
      if (kept) words.push({ ...word, word: kept, endTime: word.startTime })
      break
    }
    offset += word.word.length
  }
  return words.length ? words : line.words
}

function inlineTranslations(lines: LyricLine[]): LyricLine[] | null {
  const matches = lines.map((line) => splitInline(lineText(line)))
  const count = matches.filter(Boolean).length
  const detected =
    lines.length <= 2
      ? count === lines.length
      : count >= 2 && (count / lines.length >= 0.25 || count >= 6)
  if (!detected) return null
  return lines.map((line, index) => {
    const match = matches[index]
    return match
      ? {
          ...line,
          words: withoutTranslation(line, match.originalEnd),
          translatedLyric: match.translation
        }
      : line
  })
}

function sameTimeTranslations(lines: LyricLine[]): LyricLine[] {
  const groups = new Map<number, LyricLine[]>()
  for (const line of lines) {
    const group = groups.get(line.startTime)
    if (group) group.push(line)
    else groups.set(line.startTime, [line])
  }
  const found = [...groups.values()].some((group) => {
    const original = lineText(group[0]).trim()
    return group.length > 1 && group.slice(1).some((line) => lineText(line).trim() !== original)
  })
  if (!found) return lines
  return [...groups.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, group]) => {
      const original = lineText(group[0]).trim()
      const translation = group
        .slice(1)
        .map((line) => lineText(line).trim())
        .filter((line) => line && line !== original)
        .join(' / ')
      return translation ? { ...group[0], translatedLyric: translation } : group[0]
    })
}

export function parseLocalLrc(content: string): LyricLine[] {
  const lines = parseLrc(content)
  if (!lines.length) return lines
  return inlineTranslations(lines) ?? sameTimeTranslations(lines)
}

export function parseLyricsContent(value: NativeLyrics): LyricLine[] {
  switch (value.format) {
    case 'ttml':
      return parseTTML(value.content).lines
    case 'yrc':
      return parseYrc(stripNeteaseMetadata(value.content)) as LyricLine[]
    case 'qrc':
      return parseQrc(value.content) as LyricLine[]
    case 'lrc':
      return (
        value.source === 'local'
          ? parseLocalLrc(stripNeteaseMetadata(value.content))
          : (parseLrc(stripNeteaseMetadata(value.content)) as LyricLine[])
      )
    default:
      throw new EmptyLyricsError()
  }
}

export interface AuxiliaryLine {
  start: number
  text: string
}

function cleanAuxiliary(text: string): string {
  return text.trim() === '//' ? '' : text
}

function auxiliary(text: string): AuxiliaryLine[] {
  const lines = /^\[\d+,\d+\]\(/m.test(text)
    ? parseYrc(text)
    : /^\[\d+,\d+\]/m.test(text)
      ? parseQrc(text)
      : parseLrc(text)
  return lines
    .map((line) => ({
      start: line.startTime,
      text: line.words
        .map((word) => word.word)
        .join('')
        .trim()
    }))
    .filter((line) => Number.isFinite(line.start) && line.text)
    .sort((left, right) => left.start - right.start)
}

interface Bucket {
  time: number
  lines: number[]
  entries: number[]
}

/**
 * Pair translation/romanization lines to lyric lines. Exact-timestamp buckets are
 * matched first, then leftovers are paired by nearest start time within `tolerance`.
 * Keep original indices when scanning the sorted buckets so that duplicate
 * timestamps and out-of-order translations retain their source ordering.
 */
export function matchAuxiliary(
  startTimes: number[],
  entries: AuxiliaryLine[],
  tolerance = 500
): (string | undefined)[] {
  const matched: (string | undefined)[] = new Array(startTimes.length)
  if (!startTimes.length || !entries.length) return matched
  const groups = new Map<number, Bucket>()
  const group = (time: number) => {
    let bucket = groups.get(time)
    if (!bucket) {
      bucket = { time, lines: [], entries: [] }
      groups.set(time, bucket)
    }
    return bucket
  }
  startTimes.forEach((time, index) => {
    if (Number.isFinite(time)) group(time).lines.push(index)
  })
  entries.forEach((entry, index) => {
    if (Number.isFinite(entry.start)) group(entry.start).entries.push(index)
  })
  const buckets = [...groups.values()].sort((a, b) => a.time - b.time)
  const pendingLines: number[] = []
  const pendingEntries: number[] = []
  for (const bucket of buckets) {
    const shared = Math.min(bucket.lines.length, bucket.entries.length)
    for (let i = 0; i < shared; i++) {
      matched[bucket.lines[i]] = entries[bucket.entries[i]].text
    }
    for (let i = shared; i < bucket.lines.length; i++) pendingLines.push(bucket.lines[i])
    for (let i = shared; i < bucket.entries.length; i++) pendingEntries.push(bucket.entries[i])
  }
  if (!pendingLines.length || !pendingEntries.length) return matched
  // Greedy nearest-neighbour pairing between leftover lines and entries.
  const usedEntries = new Set<number>()
  const candidates: { line: number; entry: number; distance: number }[] = []
  let first = 0
  for (const line of pendingLines) {
    const lineTime = startTimes[line]
    while (first < pendingEntries.length && entries[pendingEntries[first]].start < lineTime - tolerance) {
      first++
    }
    for (let i = first; i < pendingEntries.length; i++) {
      const entry = pendingEntries[i]
      const delta = entries[entry].start - lineTime
      if (delta > tolerance) break
      candidates.push({ line, entry, distance: Math.abs(delta) })
    }
  }
  candidates.sort((a, b) => a.distance - b.distance || a.line - b.line || a.entry - b.entry)
  for (const candidate of candidates) {
    if (matched[candidate.line] !== undefined || usedEntries.has(candidate.entry)) continue
    matched[candidate.line] = entries[candidate.entry].text
    usedEntries.add(candidate.entry)
  }
  return matched
}

export interface Cue {
  startMs: number
  endMs: number
}

export function parseLyrics(value: NativeLyrics, duration: number, cue?: Cue): LyricLine[] {
  const result = parseLyricsContent(value).filter((line) =>
    line.words.some((word) => word.word.trim())
  )
  if (!result.length) throw new EmptyLyricsError()
  const starts = result.map((line) => line.startTime)
  const translations = matchAuxiliary(starts, value.translation ? auxiliary(value.translation) : [])
  const romans = matchAuxiliary(starts, value.romanization ? auxiliary(value.romanization) : [])
  const nextDistinct = new Array<number | undefined>(result.length)
  let greaterStart: number | undefined
  for (let index = result.length - 1; index >= 0; index--) {
    const start = result[index].startTime
    if (greaterStart !== undefined && greaterStart > start) nextDistinct[index] = greaterStart
    if (greaterStart === undefined || start < greaterStart) greaterStart = start
  }
  const parsed: LyricLine[] = result.map((line, index) => {
    const end =
      Number.isFinite(line.endTime) && line.endTime > line.startTime
        ? line.endTime
        : (nextDistinct[index] ?? Math.max(duration, line.startTime + 5000))
    if (!Number.isFinite(line.startTime) || line.startTime < 0 || end < line.startTime)
      throw new Error('歌词时间轴无效。')
    if (line.words.some((word) => !Number.isFinite(word.startTime) || word.startTime < 0))
      throw new Error('歌词逐词时间轴无效。')
    // The LRC parser uses a far-future sentinel for the last line.
    const limit = value.source === 'local' && cue ? cue.endMs : duration
    const lineEnd = Math.max(
      value.format === 'lrc' && limit > line.startTime ? Math.min(limit, end) : end,
      ...line.words.map((word) => word.startTime)
    )
    return {
      ...line,
      endTime: lineEnd,
      words: line.words.map((word, wordIndex) => {
        const nextStart = line.words[wordIndex + 1]?.startTime
        const wordEnd =
          Number.isFinite(word.endTime) && word.endTime > word.startTime
            ? Math.min(word.endTime, lineEnd)
            : lineEnd
        const endTime =
          Number.isFinite(nextStart) && nextStart >= word.startTime && wordEnd > nextStart
            ? nextStart
            : wordEnd
        return { ...word, endTime: Math.max(word.startTime, endTime) }
      }),
      translatedLyric: cleanAuxiliary(line.translatedLyric).trim()
        ? line.translatedLyric
        : cleanAuxiliary(translations[index] ?? ''),
      romanLyric: cleanAuxiliary(line.romanLyric).trim()
        ? line.romanLyric
        : cleanAuxiliary(romans[index] ?? '')
    }
  })
  if (!cue || value.source !== 'local') return parsed
  const shifted = parsed
    .filter((line) => line.startTime >= cue.startMs && line.startTime < cue.endMs)
    .map((line) => ({
      ...line,
      startTime: line.startTime - cue.startMs,
      endTime: Math.min(line.endTime, cue.endMs) - cue.startMs,
      words: line.words.map((word) => ({
        ...word,
        startTime: Math.max(0, Math.min(word.startTime, cue.endMs) - cue.startMs),
        endTime: Math.max(0, Math.min(word.endTime, cue.endMs) - cue.startMs)
      }))
    }))
  if (!shifted.length) throw new EmptyLyricsError()
  return shifted
}

/** Shift lines and word timestamps together; never change the playback clock. */
export function offsetLyrics(lines: LyricLine[], offsetMs: number): LyricLine[] {
  if (!offsetMs) return lines
  return lines.map((line) => ({
    ...line,
    startTime: Math.max(0, line.startTime + offsetMs),
    endTime: Math.max(0, line.endTime + offsetMs),
    words: line.words.map((word) => ({
      ...word,
      startTime: Math.max(0, word.startTime + offsetMs),
      endTime: Math.max(0, word.endTime + offsetMs)
    }))
  }))
}

export function lineIndexAt(lines: readonly LyricLine[], positionMs: number): number {
  let low = 0
  let high = lines.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (lines[middle].startTime <= positionMs) low = middle + 1
    else high = middle
  }
  return low - 1
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function wordScanProgress(line: LyricLine, positionMs: number): number | null {
  const length = line.words.reduce((sum, word) => sum + word.word.length, 0)
  if (!length) return null
  let scannedTextLength = 0
  let textOffset = 0
  let hasUsableWord = false
  let lastUsableWordEnd = line.startTime
  for (const word of line.words) {
    const wordLength = word.word.length
    if (!wordLength) continue
    const start = word.startTime
    const end = word.endTime
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      textOffset += wordLength
      continue
    }
    hasUsableWord = true
    lastUsableWordEnd = Math.max(lastUsableWordEnd, end)
    if (positionMs <= start) break
    if (end <= start) {
      scannedTextLength = textOffset + wordLength
      textOffset += wordLength
      continue
    }
    const progress = clamp01((positionMs - start) / (end - start))
    scannedTextLength = textOffset + wordLength * progress
    if (progress < 1) break
    textOffset += wordLength
  }
  if (!hasUsableWord) return null
  if (positionMs >= lastUsableWordEnd) return 1
  return clamp01(scannedTextLength / length)
}
