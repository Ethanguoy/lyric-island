import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_SETTINGS, SNAP_THRESHOLD, ballLayout, placeBall, notchSize, capsuleHeight, capsuleWidth, computeLayout,
  dropLayout, moveIsland, nearestDock, normalizePlacement, normalizeSettings,
  toOuterX, toOuterY, toVisualX, toVisualY, windowHeight, windowWidth
} from '../frontend/config.ts'

const screen = { width: 1920, height: 1080, availWidth: 1920, availHeight: 1040 }
const island = { ...DEFAULT_SETTINGS, mode: 'island' }
const compact = { ...island, collapsed: true }
const size = notchSize(compact, screen)

test('detaching from any edge shrinks the window around the same cover centre', () => {
  for (const edge of ['top', 'bottom', 'left', 'right']) {
    const dock = dropLayout({ edge, fraction: 0.3 }, screen, size)
    const ball = ballLayout(dock, size.depth)
    assert.equal(capsuleWidth(ball.width), size.depth)
    assert.equal(capsuleHeight(ball.height), size.depth)
    assert.equal(ball.x + ball.width / 2, dock.x + dock.width / 2)
    assert.equal(ball.y + ball.height / 2, dock.y + dock.height / 2)
  }
})

test('a ball snaps only within the threshold measured from its visible rim', () => {
  for (const gap of [0, SNAP_THRESHOLD, SNAP_THRESHOLD + 1]) {
    for (const [edge, x, y] of [
      ['top', 500, gap], ['bottom', 500, screen.availHeight - size.depth - gap],
      ['left', gap, 300], ['right', screen.width - size.depth - gap, 300]
    ]) {
      const ball = { x: toOuterX(x), y: toOuterY(y), width: windowWidth(size.depth), height: windowHeight(size.depth) }
      const drop = placeBall(ball, screen, size.span)
      assert.equal(drop.edge, gap <= SNAP_THRESHOLD ? edge : 'free')
      const saved = normalizePlacement({ drop })
      const next = computeLayout(compact, saved, screen)
      if (drop.edge === 'free') assert.deepEqual(next, ball)
      else if (edge === 'top' || edge === 'bottom') assert.equal(next.x + next.width / 2, ball.x + ball.width / 2)
      else assert.equal(next.y + next.height / 2, ball.y + ball.height / 2)
    }
  }
})

test('a free ball keeps its relative position independently of expanded and taskbar layouts', () => {
  const original = { islandX: 451, islandY: 220, taskbarX: 342 }
  const saved = normalizePlacement({ ...original, drop: { edge: 'free', x: 0.5, y: 0.5 } })
  assert.deepEqual(computeLayout(island, saved, screen), computeLayout(island, original, screen))
  assert.equal(saved.taskbarX, 342)
  const metrics = { width: 1280, height: 720, availWidth: 1280, availHeight: 680 }
  const ball = computeLayout({ ...compact, width: 500, fontSize: 20 }, saved, metrics)
  assert.equal(toVisualX(ball.x) + capsuleWidth(ball.width) / 2, 640)
  assert.equal(toVisualY(ball.y) + capsuleHeight(ball.height) / 2, 340)
  assert.deepEqual(normalizePlacement({ drop: { edge: 'free', x: NaN, y: 0.5 } }), {})
  assert.equal(moveIsland(saved, { islandAnchor: 'right' }).drop, undefined)
})

test('default notch matches the expanded capsule height and leaves a glass rim', () => {
  const full = computeLayout(island, {}, screen)
  assert.equal(size.depth, capsuleHeight(full.height))
  assert.deepEqual(size, { span: 126, depth: 60, cover: 48 })
})

test('width and font size scale the cover with a cap on very wide capsules', () => {
  const narrow = notchSize({ ...island, width: 280 }, screen)
  const wide = notchSize({ ...island, width: 500 }, screen)
  const tall = notchSize({ ...island, width: 500, fontSize: 20 }, screen)
  assert.ok(narrow.cover < size.cover && size.cover < wide.cover && wide.cover < tall.cover)
  assert.deepEqual(tall, { span: 176, depth: 84, cover: 67 })
  assert.equal(notchSize({ ...island, width: 1200 }, screen).depth, 72)
})

test('resizing a docked notch keeps it on screen at both ends of every edge', () => {
  const small = { width: 320, height: 200, availWidth: 320, availHeight: 160 }
  for (const metrics of [screen, small]) {
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      for (const fraction of [0, 0.5, 1]) {
        const layout = computeLayout({ ...compact, width: 1200, fontSize: 26 }, { drop: { edge, fraction } }, metrics)
        const x = toVisualX(layout.x)
        const y = toVisualY(layout.y)
        const right = metrics.width - x - capsuleWidth(layout.width)
        const bottom = metrics.availHeight - y - capsuleHeight(layout.height)
        assert.ok(Math.min(x, y, right, bottom) >= 0)
        assert.equal({ left: x, top: y, right, bottom }[edge], 0)
      }
    }
  }
})

test('existing settings start expanded, with invalid drop data ignored', () => {
  assert.equal(normalizeSettings({ mode: 'island' }).collapsed, false)
  assert.deepEqual(normalizePlacement({ drop: { edge: 'x', fraction: 0.4 } }), {})
  assert.deepEqual(normalizePlacement({ drop: { edge: 'top', fraction: Infinity } }), {})
  assert.deepEqual(normalizePlacement({ drop: { edge: 'bottom', fraction: 2 } }).drop,
    { edge: 'bottom', fraction: 1 })
})

test('a free capsule folds to the nearest edge and restores its original position', () => {
  const position = { islandX: toOuterX(420), islandY: toOuterY(70) }
  const full = computeLayout(island, position, screen)
  const drop = computeLayout(compact, position, screen)
  assert.equal(toVisualY(drop.y), 0)
  assert.equal(drop.x + drop.width / 2, full.x + full.width / 2)
  assert.equal(capsuleWidth(drop.width), size.span)
  assert.equal(capsuleHeight(drop.height), size.depth)
  const moved = { ...position, drop: { edge: 'right', fraction: 0.25 } }
  assert.deepEqual(computeLayout(island, moved, screen), full)
  assert.equal(toVisualX(computeLayout(compact, moved, screen).x), screen.width - size.depth)
  assert.equal(moveIsland(moved, { islandX: 300, islandY: 300 }).drop, undefined)
})

test('the notch swaps dimensions without shifting the cover along the edge', () => {
  for (const [x, y, edge, left, top] of [
    [121, 540, 'left', 0, 507],
    [1800, 600, 'right', 1860, 567],
    [800, 450, 'top', 800, 0],
    [800, 650, 'bottom', 800, 980]
  ]) {
    const layout = { x: toOuterX(x), y: toOuterY(y), width: windowWidth(size.span), height: windowHeight(size.depth) }
    const dock = nearestDock(layout, screen, size.span)
    assert.equal(dock.edge, edge)
    const target = dropLayout(dock, screen, size)
    const side = edge === 'left' || edge === 'right'
    assert.equal(capsuleWidth(target.width), side ? size.depth : size.span)
    assert.equal(capsuleHeight(target.height), side ? size.span : size.depth)
    assert.deepEqual([toVisualX(target.x), toVisualY(target.y)], [left, top])
  }
})

test('saved edge fraction survives resizing the display', () => {
  const metrics = { width: 1366, height: 768, availWidth: 1366, availHeight: 720 }
  const layout = computeLayout(compact, { drop: { edge: 'right', fraction: 0.5 } }, metrics)
  assert.equal(toVisualX(layout.x) + size.depth, metrics.width)
  assert.equal(toVisualY(layout.y) + size.span / 2, metrics.availHeight / 2)
})

test('collapsed taskbar uses a square at each side and honours the custom location', () => {
  for (const [taskbarSide, expected] of [['left', 12], ['center', 944], ['right', 1876], ['custom', 700]]) {
    const settings = { ...DEFAULT_SETTINGS, taskbarSide, collapsed: true, showCover: false }
    const layout = computeLayout(settings, { taskbarX: toOuterX(700) }, screen)
    assert.equal(layout.width, layout.height)
    assert.equal(toVisualX(layout.x), expected)
    assert.equal(toVisualY(layout.y), 1044)
  }
})

test('the manifest needs window management without access to child processes', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'))
  assert.ok(manifest.permissions.includes('window:manage'))
  assert.ok(!manifest.permissions.includes('process:spawn'))
})
