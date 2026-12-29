import type { ReactNode } from 'react'
import { NOTCH_PATH_HEIGHT, NOTCH_PATH_WIDTH, type notchSize } from './config'

const NOTCH_PATH = 'M0 0C14 0 17 9 22 25A20.84 20.84 0 0 0 62 25C67 9 70 0 84 0Z'

/** Keep the frosted bezel aligned with the edge while the artwork rotates independently. */
export function Droplet({ children, playing, size }: {
  children: ReactNode
  playing: boolean
  size: ReturnType<typeof notchSize>
}) {
  return (
    <>
      <span
        className="li-notch"
        aria-hidden="true"
        style={{ transform: `translate(-50%, -50%) rotate(var(--li-angle)) scale(${size.span / NOTCH_PATH_WIDTH}, ${size.depth / NOTCH_PATH_HEIGHT})` }}
      >
        <svg width="100%" height="100%" fill="none">
          <path d={NOTCH_PATH} stroke="rgba(255,255,255,.32)" strokeWidth="1.5" />
        </svg>
      </span>
      <span className="li-notch-cover" data-playing={playing} style={{ width: size.cover, height: size.cover }}>
        {children}
      </span>
    </>
  )
}

export const COMPACT_CSS = `
.li-ctl.li-fold { margin-left: 3px; color: #fff; background: rgba(255,255,255,.09); }
.li-ctl.li-fold:hover { background: rgba(255,255,255,.24); }
.li-ctl:focus-visible, .li-compact:focus-visible { outline: 2px solid white; outline-offset: -3px; }
.li-root[data-edge="left"] { --li-angle: -90deg; --li-origin: left center; }
.li-root[data-edge="right"] { --li-angle: 90deg; --li-origin: right center; }
.li-root[data-edge="bottom"] { --li-angle: 180deg; --li-origin: bottom center; }
.li-root[data-edge="top"] { --li-angle: 0deg; --li-origin: top center; }
.li-compact {
  appearance: none; border: 0; padding: 0; margin: 0; background: none;
  position: relative; width: 100%; height: 100%; display: grid; place-items: center;
  pointer-events: auto; touch-action: none; cursor: pointer; color: white;
  transform-origin: var(--li-origin, center);
  transition: filter .18s ease, transform .36s cubic-bezier(.2,1.6,.4,1);
}
.li-artwork:hover, .li-drop:hover .li-notch-cover { filter: brightness(1.1); }
.li-compact:active { cursor: grabbing; }
.li-artwork:active { transform: scale(.94); }
.li-compact > * { pointer-events: none; }
.li-notch {
  position: absolute; top: 50%; left: 50%; width: ${NOTCH_PATH_WIDTH}px; height: ${NOTCH_PATH_HEIGHT}px;
  clip-path: path('${NOTCH_PATH}');
}
.li-notch, .li-ball::before {
  background: linear-gradient(175deg, rgba(255,255,255,.20), rgba(255,255,255,.05) 65%),
    rgba(18,22,31,.42);
  backdrop-filter: blur(16px) saturate(1.35);
  -webkit-backdrop-filter: blur(16px) saturate(1.35);
}
.li-notch svg { display: block; }
.li-ball .li-notch { display: none; }
.li-ball::before {
  content: ''; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
  width: var(--li-ball-size); height: var(--li-ball-size); border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.35), 0 2px 5px rgba(0,0,0,.22);
}
.li-notch-cover {
  position: relative; display: grid; place-items: center;
  overflow: hidden; border-radius: 50%; background: rgba(0,0,0,.22);
  box-shadow: 0 0 0 1px rgba(255,255,255,.24), 0 1px 3px rgba(0,0,0,.25);
}
.li-notch-cover img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
@keyframes li-record-turn { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: no-preference) {
  .li-notch-cover img { animation: li-record-turn 20s linear infinite paused; }
  .li-notch-cover[data-playing="true"] img { animation-play-state: running; }
}
.li-notch-cover svg { width: 55%; height: 55%; }
.li-drop:focus-visible { outline: none; }
.li-drop:focus-visible .li-notch-cover { box-shadow: 0 0 0 2px white; }
.li-artwork {
  border-radius: 22%; overflow: hidden;
  background: linear-gradient(145deg,#436481,#192c43 75%);
  box-shadow: 0 1px 4px #02091555, inset 0 0 0 1px #ffffff44;
}
.li-artwork img { display: block; width: 100%; height: 100%; object-fit: cover; }
.li-artwork svg { width: 55%; height: 55%; }
.li-root.li-attached::before {
  content: ''; position: absolute; width: 54px; height: 6px;
  left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(var(--li-angle));
  clip-path: path('M0 0H54C36 2 38 4 51 6H3C16 4 18 2 0 0Z');
  background: linear-gradient(#9cbed9ae,#38465bc9);
}
.li-attached[data-edge="left"]::before { left: 3px; }
.li-attached[data-edge="right"]::before { left: calc(100% - 3px); }
.li-attached[data-edge="top"]::before { top: 3px; }
.li-attached[data-edge="bottom"]::before { top: calc(100% - 3px); }
.li-attached .li-capsule { transform-origin: var(--li-origin); }
.li-attached[data-edge="left"] .li-capsule { border-radius: 15px 60px 60px 15px; }
.li-attached[data-edge="right"] .li-capsule { border-radius: 60px 15px 15px 60px; }
@keyframes li-settle {
  0% { scale: .85 1.05; }
  50% { scale: 1.025 .96; }
  100% { scale: 1; }
}
@media (prefers-reduced-motion: no-preference) {
  .li-drop:not(.li-ball) .li-notch { animation: li-dock .16s ease-out; }
  .li-root:not(.li-moving) .li-artwork, .li-attached .li-capsule { animation: li-settle .42s ease-out; }
  .li-capsule { transition-property: transform, background, border-color, box-shadow, border-radius; }
}
@keyframes li-dock { from { opacity: .35; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .li-compact, .li-capsule.li-dragging { transition: none; }
}
`
