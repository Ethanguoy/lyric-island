# Third-party notices

This repository is licensed under AGPL-3.0-only (see [`LICENSE`](LICENSE)).
It contains or depends on the following third-party works.

## Adapted source code

Parts of `frontend/lyrics.ts` and `frontend/useLyrics.ts` are adapted from **NonsPlayer**:

- Project: NonsPlayer — https://github.com/Miaoyww/Nons
- Copyright: Miaoyww 2026
- License: GPL-3.0 (full text in [`LICENSES/GPL-3.0-only.txt`](LICENSES/GPL-3.0-only.txt))
- Adapted parts (`lyrics.ts`): NetEase metadata stripping (`stripNeteaseMetadata`, `isNeteaseMetadata`),
  inline / same-time translation handling (`splitInline`, `withoutTranslation`,
  `inlineTranslations`, `sameTimeTranslations`, `parseLocalLrc`), `parseLyricsContent`,
  `parseLyrics`, `offsetLyrics`, `lineIndexAt` and `wordScanProgress`.
  `matchAuxiliary` is a simplified re-implementation of the host's
  nearest-timestamp pairing.
- Adapted parts (`useLyrics.ts`): the lyric source fallback loop in `fetchLyrics`
  (`skipAmll` / `skipQq` / `skipQrc` / `skipNetease`, attempt limits and the
  per-source retry rules).

The adapted code is distributed under AGPL-3.0-only; the original NonsPlayer code
remains available under GPL-3.0 at the project link above.

## Bundled dependencies

The built `ui.mjs` bundles the following packages:

| Package | Version | License | Copyright |
| --- | --- | --- | --- |
| `@applemusic-like-lyrics/lyric` | 1.1.0 | AGPL-3.0-only | amll-dev / Steve-xmh contributors |
| `@applemusic-like-lyrics/ttml` | 1.0.1 | AGPL-3.0-only | amll-dev / Steve-xmh contributors |
| `pako` | 3.0.3 | MIT AND Zlib | Vitaly Puzrin and Andrei Tuputcyn |
| `@tauri-apps/api` (event.js / core.js) | 2.13.0 | Apache-2.0 OR MIT | Tauri Apps Contributors |

License texts are in [`LICENSES/`](LICENSES/):

- `GPL-3.0-only.txt` — GPL-3.0, for the adapted NonsPlayer code
- `pako-MIT-Zlib.txt` — MIT / Zlib, for pako
- `Tauri-MIT.txt` and `Tauri-Apache-2.0.txt` — for `@tauri-apps/api`
- `@applemusic-like-lyrics/lyric` and `@applemusic-like-lyrics/ttml` are AGPL-3.0-only;
  the repository's root [`LICENSE`](LICENSE) is the AGPL-3.0 text.

## Development / runtime dependencies (not bundled)

| Package | Version | License |
| --- | --- | --- |
| `@nonsplayer/plugin-sdk` | 3.0.0 | GPL-3.0-only |
| `react` | 19.3.1 | MIT |
| `@types/react` | 19.x | MIT |
| `typescript` | 6.0.3 | Apache-2.0 |

## NonsPlayer name and compatibility

This is an independent community plugin. It is not affiliated with, endorsed by, or
maintained by the NonsPlayer project. "NonsPlayer" and "Nons" are used only to
describe compatibility with the application this plugin is built for.
