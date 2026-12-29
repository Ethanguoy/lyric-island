import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_SETTINGS, capsuleWidth, computeLayout, moveIsland, normalizePlacement,
  presetPlacement, screenMetrics, snapTaskbar, toVisualX
} from '../frontend/config.ts'

const island = { ...DEFAULT_SETTINGS, mode: 'island' }
const taskbar = { ...DEFAULT_SETTINGS, taskbarSide: 'custom' }

test('free dragging clears the anchor and keeps the custom taskbar position', () => {
  const previous = { taskbarX: 410, islandAnchor: 'left', islandY: 0 }
  const moved = moveIsland(previous, { islandX: 540, islandY: 255 })
  assert.deepEqual(moved, { taskbarX: 410, islandX: 540, islandY: 255 })
  assert.equal(computeLayout(island, moved).x, 540)
  assert.equal(computeLayout(taskbar, moved).x, 410)
})

test('taskbar drag and island presets restore independent positions', () => {
  const preset = presetPlacement('top-right', island.width)
  const drag = snapTaskbar(390, taskbar.width, screenMetrics())
  assert.equal(drag.side, 'custom')
  const saved = normalizePlacement({ ...preset, taskbarX: drag.x })
  assert.deepEqual(computeLayout(island, saved), computeLayout(island, preset))
  const moved = moveIsland(saved, presetPlacement('left-center', island.width))
  assert.equal(computeLayout(taskbar, moved).x, drag.x)
})

test('snapping and layout agree on visible width, including window padding', () => {
  for (const side of ['left', 'center', 'right']) {
    const settings = { ...taskbar, taskbarSide: side }
    const layout = computeLayout(settings, {})
    const width = capsuleWidth(layout.width)
    assert.equal(width, settings.width)
    assert.deepEqual(snapTaskbar(layout.x + 10, width, screenMetrics()), {
      x: layout.x, side, snapped: true
    })
  }
})

test('even a very narrow screen keeps the entire capsule visible', (t) => {
  globalThis.window = { screen: { width: 260, height: 720, availHeight: 680 } }
  t.after(() => { delete globalThis.window })
  for (const mode of [taskbar, island]) {
    const layout = computeLayout(mode, {})
    assert.equal(toVisualX(layout.x), 0)
    assert.equal(capsuleWidth(layout.width), 260)
  }
})
