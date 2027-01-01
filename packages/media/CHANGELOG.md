# @nofinite/media

## 1.2.0

### Minor Changes

- d4f386a: Wave 5 playback upgrades:

  - Fix HLS: `hlsEngine` and the new `hlsConfig` are now applied to the HLS provider, so a supplied engine is never replaced by the CDN copy. `dashEngine` had the same defect and is fixed. The React components now honour these props.
  - Add `startTime`, `keyboardShortcuts` (on by default: arrows now seek 5s, `j`/`l` 10s), `protectVideo`, a self-restoring `watermark`, and `cspNonce`.
  - Add `getQualities`, `setQuality`, `getCurrentTime` and `getDuration`; the core player now honours `playbackRates`.
  - `formatMediaTime` renders one hour or more as `H:MM:SS`.

  The watermark needs the matching `@nofinite/nuicss` release for its styles.

## 1.1.0

### Minor Changes

- a0021b4: Enforced strict TypeScript & Nx module boundaries, isolated declaration (`out-tsc/lib`) builds, and npm provenance publishing metadata (`publishConfig.provenance`).

## 1.0.0

### Major Changes

- Initial public release of Nofinite Media:
  - Universal audio and video streaming suite powered by W3C Custom Elements and Vidstack.
  - Streaming support for HLS (`.m3u8`), DASH (`.mpd`), MP4, WebM, MP3, WAV, and audio tracks.
  - Framework-agnostic DOM player factory (`createMediaPlayer`) and React adapters (`VideoPlayer`, `AudioPlayer`).
  - OKLCH design token alignment with `@nofinite/nuicss` (`--color-primary`, `--bg-surface`, `--media-brand`).
  - Native caption/subtitle tracks, custom layout slots, playback rate controls, and thumbnail previews.
