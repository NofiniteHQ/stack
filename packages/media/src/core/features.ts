/**
 * DOM-level playback features shared by the vanilla core and the React wrappers.
 * Strict-CSP safe: no inline style attributes and no injected style elements.
 */

export interface MediaWatermarkOptions {
  text: string;
  subtext?: string;
  /** Reposition interval in milliseconds (default 8000, minimum 1000). */
  intervalMs?: number;
}

export interface MediaQuality {
  index: number;
  id: string;
  width: number;
  height: number;
  bitrate?: number;
  codec?: string;
  selected: boolean;
}

export interface PlayerFeatureOptions {
  keyboardShortcuts?: boolean;
  protectVideo?: boolean;
  watermark?: MediaWatermarkOptions;
}

const WATERMARK_POSITIONS = 9;
// A stride coprime with 9 visits every position while jumping across the frame.
const WATERMARK_STRIDE = 4;
const DEFAULT_WATERMARK_INTERVAL = 8000;
const MIN_WATERMARK_INTERVAL = 1000;

const SHORTCUT_KEYS = new Set([
  ' ',
  'k',
  'j',
  'l',
  'm',
  'f',
  'arrowleft',
  'arrowright',
]);

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function getMediaDuration(media: any): number {
  return Math.max(0, finite(media?.duration ?? media?.state?.duration));
}

export function getMediaCurrentTime(media: any): number {
  return Math.max(0, finite(media?.currentTime ?? media?.state?.currentTime));
}

/** Seeks to `seconds`, clamped to the media duration when it is known. */
export function seekMedia(media: any, seconds: number): void {
  if (!media || typeof seconds !== 'number' || !Number.isFinite(seconds))
    return;
  const duration = getMediaDuration(media);
  const target = Math.max(0, seconds);
  media.currentTime = duration > 0 ? Math.min(target, duration) : target;
}

export function getMediaQualities(media: any): MediaQuality[] {
  const list = media?.qualities;
  if (!list) return [];
  return Array.from(list as ArrayLike<any>, (quality, index) => ({
    index,
    id: String(quality.id ?? index),
    width: quality.width,
    height: quality.height,
    bitrate: quality.bitrate ?? undefined,
    codec: quality.codec ?? undefined,
    selected: Boolean(quality.selected),
  }));
}

export function setMediaQuality(media: any, quality: number | 'auto'): void {
  const list = media?.qualities;
  if (!list || list.readonly) return;
  if (quality === 'auto') {
    list.autoSelect?.();
  } else if (Number.isInteger(quality) && list[quality]) {
    list[quality].selected = true;
  }
}

function isEditableTarget(target: Element): boolean {
  if (target.closest('input, textarea, select')) return true;
  // The nearest contenteditable ancestor decides; "false" opts back out.
  const editable = target.closest('[contenteditable]');
  return !!editable && editable.getAttribute('contenteditable') !== 'false';
}

function shortcutFor(event: KeyboardEvent): string | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const key = event.key?.toLowerCase();
  if (!key || !SHORTCUT_KEYS.has(key)) return null;

  const target = event.composedPath()[0];
  if (!(target instanceof Element)) return key;
  if (isEditableTarget(target)) return null;
  if (target.closest('[role^="menu"], [role="radio"], [role="radiogroup"]')) {
    return null;
  }
  // Focused controls keep their own activation and arrow-key behaviour.
  if (key === ' ' && target.closest('button, [role="button"]')) return null;
  if (
    (key === ' ' || key.startsWith('arrow')) &&
    target.closest('[role="slider"]')
  ) {
    return null;
  }
  return key;
}

function settle(result: unknown): void {
  // Playback and fullscreen requests may reject (autoplay policy, not ready).
  (result as Promise<unknown> | undefined)?.catch?.(() => undefined);
}

function runShortcut(key: string, media: any, repeat: boolean): void {
  const seekBy = (delta: number) =>
    seekMedia(media, getMediaCurrentTime(media) + delta);

  switch (key) {
    case 'j':
      return seekBy(-10);
    case 'l':
      return seekBy(10);
    case 'arrowleft':
      return seekBy(-5);
    case 'arrowright':
      return seekBy(5);
  }

  // Toggles ignore key auto-repeat.
  if (repeat) return;

  if (key === ' ' || key === 'k') {
    const paused = media.paused ?? media.state?.paused ?? true;
    settle(paused ? media.play?.() : media.pause?.());
  } else if (key === 'm') {
    media.muted = !media.muted;
  } else if (key === 'f') {
    const active = media.state?.fullscreen ?? !!document.fullscreenElement;
    settle(active ? media.exitFullscreen?.() : media.enterFullscreen?.());
  }
}

function attachKeyboardShortcuts(
  host: HTMLElement,
  getMedia: () => any
): () => void {
  if (!host.hasAttribute('tabindex')) host.setAttribute('tabindex', '0');

  const onKey = (event: Event) => {
    const keyboard = event as KeyboardEvent;
    const key = shortcutFor(keyboard);
    if (!key) return;
    // Claim both phases so the engine's built-in shortcuts do not also fire.
    keyboard.preventDefault();
    keyboard.stopImmediatePropagation();
    const media = getMedia();
    if (media && keyboard.type === 'keydown') {
      runShortcut(key, media, keyboard.repeat);
    }
  };

  host.addEventListener('keydown', onKey, true);
  host.addEventListener('keyup', onKey, true);
  return () => {
    host.removeEventListener('keydown', onKey, true);
    host.removeEventListener('keyup', onKey, true);
  };
}

function attachVideoProtection(host: HTMLElement): () => void {
  const block = (event: Event) => event.preventDefault();
  const harden = () => {
    host.querySelectorAll('video').forEach((video) => {
      video.setAttribute('controlslist', 'nodownload');
      video.setAttribute('disablepictureinpicture', '');
      video.disablePictureInPicture = true;
    });
  };

  host.addEventListener('contextmenu', block, true);
  // The video element is created later by the provider and can be replaced.
  const observer = new MutationObserver(harden);
  observer.observe(host, { childList: true, subtree: true });
  harden();

  return () => {
    observer.disconnect();
    host.removeEventListener('contextmenu', block, true);
  };
}

function attachWatermark(
  host: HTMLElement,
  options: MediaWatermarkOptions
): () => void {
  const { text, subtext } = options;
  const interval = Math.max(
    MIN_WATERMARK_INTERVAL,
    options.intervalMs || DEFAULT_WATERMARK_INTERVAL
  );
  let position = 0;
  let node: HTMLElement;
  let expected = '';

  const classFor = () => `nf-media-wm nf-media-wm-pos-${position}`;

  const build = (): HTMLElement => {
    const el = document.createElement('div');
    el.className = classFor();
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-nf-media-wm', '');
    for (const [name, value] of [
      ['nf-media-wm-text', text],
      ['nf-media-wm-subtext', subtext],
    ]) {
      if (!value) continue;
      const line = document.createElement('span');
      line.className = name as string;
      line.textContent = value;
      el.appendChild(line);
    }
    return el;
  };

  const observer = new MutationObserver(() => {
    if (node.parentNode !== host || node.outerHTML !== expected) mount();
  });

  const watch = () => {
    observer.observe(host, { childList: true });
    observer.observe(node, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  };

  const mount = () => {
    observer.disconnect();
    node?.remove();
    node = build();
    expected = node.outerHTML;
    host.appendChild(node);
    watch();
  };

  mount();

  const timer = setInterval(() => {
    position = (position + WATERMARK_STRIDE) % WATERMARK_POSITIONS;
    node.className = classFor();
    const fresh = build().outerHTML;
    expected = fresh;
    // Repair anything else that changed before the observer could run.
    if (node.parentNode !== host || node.outerHTML !== fresh) mount();
  }, interval);

  return () => {
    clearInterval(timer);
    observer.disconnect();
    node.remove();
  };
}

/**
 * Wires keyboard shortcuts, video protection and the watermark onto the
 * fullscreen-capable player element. Returns a cleanup function.
 */
export function attachPlayerFeatures(
  host: HTMLElement,
  getMedia: () => any,
  options: PlayerFeatureOptions
): () => void {
  const cleanups: Array<() => void> = [];
  if (options.keyboardShortcuts !== false) {
    cleanups.push(attachKeyboardShortcuts(host, getMedia));
  }
  if (options.protectVideo) {
    cleanups.push(attachVideoProtection(host));
  }
  if (options.watermark?.text) {
    cleanups.push(attachWatermark(host, options.watermark));
  }
  return () => {
    for (const cleanup of cleanups.splice(0)) cleanup();
  };
}
