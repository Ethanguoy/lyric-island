import assert from 'node:assert/strict'
import test from 'node:test'
import {
  lineIndexAt, matchAuxiliary, offsetLyrics, parseLyrics, wordScanProgress
} from '../frontend/lyrics.ts'

const lrc = {
  source: 'local',
  format: 'lrc',
  content: '[00:01.00]A\n[00:02.00]B\n[00:03.00]C',
  translation: '[00:01.00]甲\n[00:02.05]乙\n[00:02.95]丙',
  romanization: '[00:00.95]a\n[00:02.00]b\n[00:03.04]c'
}

test('mixed exact and shifted LRC translations and romanizations', () => {
  const lines = parseLyrics(lrc, 5000)
  assert.deepEqual(lines.map(line => line.translatedLyric), ['甲', '乙', '丙'])
  assert.deepEqual(lines.map(line => line.romanLyric), ['a', 'b', 'c'])
})

test('exact matches take priority, including duplicates in unsorted input', () => {
  const result = matchAuxiliary([2000, 1000, 1000, 950], [
    { start: 1000, text: 'A' },
    { start: 2010, text: 'B' },
    { start: 940, text: 'C' },
    { start: 1000, text: 'D' }
  ])
  assert.deepEqual(result, ['B', 'A', 'D', 'C'])
})

test('inclusive tolerance, closest wins, stable ties and no reuse', () => {
  const result = matchAuxiliary([1000, 1100, 2000, 3000, 4000, 4200], [
    { start: 1080, text: 'nearest' },
    { start: 2500, text: 'edge' },
    { start: 4100, text: 'tie' },
    { start: 4701, text: 'outside' }
  ])
  assert.deepEqual([...result], [undefined, 'nearest', 'edge', undefined, 'tie', undefined])
})

test('last LRC line scans through the remaining song duration', () => {
  const lines = parseLyrics(lrc, 5000)
  assert.equal(lines[2].endTime, 5000)
  assert.equal(wordScanProgress(lines[2], 4000), 0.5)
  assert.equal(wordScanProgress(lines[2], 5000), 1)
})

test('CUE boundaries use absolute time before shifting the line and its words', () => {
  const lines = parseLyrics(lrc, 2000, { startMs: 2000, endMs: 4000 })
  assert.deepEqual(lines.map(line => [line.startTime, line.endTime]), [[0, 1000], [1000, 2000]])
  assert.equal(wordScanProgress(lines[1], 1500), 0.5)
})

test('seek before the first line and across offset boundaries', () => {
  const lines = offsetLyrics(parseLyrics(lrc, 5000), 250)
  assert.equal(lineIndexAt(lines, 1249), -1)
  assert.equal(lineIndexAt(lines, 3250), 2)
  assert.equal(lineIndexAt(lines, 1250), 0)
  assert.equal(wordScanProgress(lines[0], 1750), 0.5)
})

test('word progress holds across a gap between timed words', () => {
  const line = { startTime: 1000, words: [
    { startTime: 1000, endTime: 1500, word: 'AB' },
    { startTime: 2000, endTime: 3000, word: 'CD' }
  ] }
  assert.equal(wordScanProgress(line, 1000), 0)
  assert.equal(wordScanProgress(line, 1700), 0.5)
  assert.equal(wordScanProgress(line, 2500), 0.75)
})
