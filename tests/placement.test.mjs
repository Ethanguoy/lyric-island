import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_SETTINGS, capsuleHeight, capsuleWidth, computeLayout, dragLayout, dragModeAt,
  moveIsland, normalizePlacement, presetPlacement, screenMetrics, snapTaskbar, toVisualX, toVisualY
} from '../frontend/config.ts'

const island = { ...DEFAULT_SETTINGS, mode: 'island' }
const taskbar = { ...DEFAULT_SETTINGS, taskbarSide: 'custom' }
const desktop = { width: 1920, height: 1080, availWidth: 1920, availHeight: 1032 }

test('the pointer must enter the taskbar, with a buffer against boundary jitter', () => {
  assert.equal(dragModeAt('island', 1031, desktop), 'island')
  assert.equal(dragModeAt('island', 1032, desktop), 'taskbar')
  assert.equal(dragModeAt('taskbar', 1029, desktop), 'taskbar')
  assert.equal(dragModeAt('taskbar', 1021, desktop), 'island')
  const hidden = { ...desktop, availHeight: desktop.height }
  assert.equal(dragModeAt('island', 1050, hidden), 'island')
  assert.equal(dragModeAt('island', 1079, hidden), 'taskbar')
})

test('expanded lyrics can enter the taskbar and leave it at the same grab point', () => {
  const start = computeLayout(island, { islandX: 501, islandY: 350 }, desktop)
  const inBar = dragLayout(start, -100, 690, 'taskbar', island, desktop)
  assert.equal(capsuleWidth(inBar.width), island.width)
  assert.equal(capsuleHeight(inBar.height), 40)
  assert.equal(inBar.x, 401)
  assert.equal(toVisualY(inBar.y), 1036)
  assert.deepEqual(dragLayout(start, 0, 0, 'island', island, desktop), start)
  const back = dragLayout(inBar, 100, -670, 'island', taskbar, desktop)
  assert.deepEqual(back, start)
})

test('a floating ball becomes a centred square cover and returns at its original size', () => {
  const compact = { ...island, collapsed: true }
  const ball = computeLayout(compact, { drop: { edge: 'free', x: 0.5, y: 0.5 } }, desktop)
  const art = dragLayout(ball, 87, 540, 'taskbar', compact, desktop)
  assert.equal(capsuleWidth(art.width), 40)
  assert.equal(art.height, art.width)
  assert.equal(toVisualX(art.x) + 20, desktop.width / 2 + 87)
  const back = dragLayout(art, -87, -540, 'island', { ...compact, mode: 'taskbar' }, desktop)
  assert.deepEqual(back, ball)
})

test('both modes keep the window inside the screen during a cross-mode drag', () => {
  for (const collapsed of [false, true]) {
    const settings = { ...island, collapsed }
    const start = computeLayout(settings, {}, desktop)
    for (const mode of ['island', 'taskbar']) {
      const left = dragLayout(start, -3000, 2000, mode, settings, desktop)
      const right = dragLayout(start, 3000, -2000, mode, settings, desktop)
      assert.equal(toVisualX(left.x), 0)
      assert.equal(toVisualX(right.x) + capsuleWidth(right.width), desktop.width)
      assert.ok(toVisualY(left.y) + capsuleHeight(left.height) <= (mode === 'island' ? desktop.availHeight : desktop.height))
    }
  }
})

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
