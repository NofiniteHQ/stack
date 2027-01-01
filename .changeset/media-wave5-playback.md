---
'@nofinite/media': minor
---

Wave 5 playback upgrades:

- Fix HLS: `hlsEngine` and the new `hlsConfig` are now applied to the HLS provider, so a supplied engine is never replaced by the CDN copy. `dashEngine` had the same defect and is fixed. The React components now honour these props.
- Add `startTime`, `keyboardShortcuts` (on by default: arrows now seek 5s, `j`/`l` 10s), `protectVideo`, a self-restoring `watermark`, and `cspNonce`.
- Add `getQualities`, `setQuality`, `getCurrentTime` and `getDuration`; the core player now honours `playbackRates`.
- `formatMediaTime` renders one hour or more as `H:MM:SS`.

The watermark needs the matching `@nofinite/nuicss` release for its styles.
