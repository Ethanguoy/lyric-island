import { useEffect, useRef } from 'react'
import { reportCaughtError, usePluginStorage, usePluginWindows } from '@nonsplayer/plugin-sdk'
import {
  defaultPlacement,
  normalizePlacement,
  readPlacement,
  readSettings,
  type IslandSettings
} from './config'
import { applyController, closeController } from './window'

/**
 * Mounted once in the host's `main.overlay` slot. It only starts or stops the
 * controller window; all rendering and position handling lives in ControllerWindow.
 */
export function AutoStart() {
  const storage = usePluginStorage()
  const windows = usePluginWindows()
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    let disposed = false
    const start = async () => {
      const [settings, placement] = await Promise.all([
        readSettings(storage),
        readPlacement(storage)
      ])
      if (disposed) return
      // A cancelled read (including Strict Mode's first mount) must not suppress the next start.
      ran.current = true
      if (!settings.enabled) {
        await closeController(windows).catch(() => {
          // "关闭" when the window was never opened is expected to fail (not open yet).
        })
        return
      }
      if (settings.mode === 'island' && !placement.islandAnchor && placement.islandX === undefined) {
        // First run: top-center capsule (converted from the visible edge margin).
        Object.assign(placement, normalizePlacement(defaultPlacement(settings)))
      }
      await applyController(windows, settings, placement)
    }
    void start().catch((cause) => reportCaughtError('lyric-island.autostart', cause))
    return () => {
      disposed = true
    }
  }, [storage, windows])

  return null
}

/** Exported for tests. */
export type { IslandSettings }
