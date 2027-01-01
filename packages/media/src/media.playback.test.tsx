// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMediaPlayer, type MediaPlayerOptions } from './core/player';
import { VideoPlayer } from './react/VideoPlayer';

const SRC = 'https://example.com/lesson.mp4';
const mounted: Array<{ destroy: () => void }> = [];

/** A player in the document whose media members are plain test doubles. */
function setup(options: Partial<MediaPlayerOptions> = {}) {
  const player = createMediaPlayer({ src: SRC, ...options });
  const el = player.playerElement as any;
  const media = {
    currentTime: 100,
    duration: 600,
    paused: true,
    muted: false,
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn().mockResolvedValue(undefined),
    enterFullscreen: vi.fn().mockResolvedValue(undefined),
  };
  for (const [name, value] of Object.entries(media)) {
    Object.defineProperty(el, name, {
      value,
      writable: true,
      configurable: true,
    });
  }
  document.body.appendChild(player.element);
  mounted.push(player);
  return { player, el };
}

function press(
  target: Element,
  key: string,
  init: KeyboardEventInit = {}
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const watermarks = (host: Element) =>
  host.querySelectorAll('[data-nf-media-wm]');

afterEach(() => {
  for (const player of mounted.splice(0)) player.destroy();
  vi.useRealTimers();
});

describe('startTime', () => {
  it('seeks exactly once when media can first play', () => {
    const { el } = setup({ startTime: 42 });
    el.dispatchEvent(new Event('can-play'));
    expect(el.currentTime).toBe(42);

    el.currentTime = 90;
    el.dispatchEvent(new Event('can-play'));
    expect(el.currentTime).toBe(90);
  });

  it('clamps to the duration', () => {
    const { el } = setup({ startTime: 9999 });
    el.dispatchEvent(new Event('can-play'));
    expect(el.currentTime).toBe(600);
  });

  it('is dropped when the source changes first', () => {
    const { player, el } = setup({ startTime: 42 });
    player.setSrc('https://example.com/next.mp4');
    el.dispatchEvent(new Event('can-play'));
    expect(el.currentTime).toBe(100);
  });
});

describe('keyboard shortcuts', () => {
  it('handles the transport keys', () => {
    const { el } = setup();
    press(el, 'l');
    expect(el.currentTime).toBe(110);
    press(el, 'j');
    expect(el.currentTime).toBe(100);
    press(el, 'ArrowRight');
    expect(el.currentTime).toBe(105);
    press(el, 'ArrowLeft');
    expect(el.currentTime).toBe(100);
    press(el, 'm');
    expect(el.muted).toBe(true);
    press(el, 'f');
    expect(el.enterFullscreen).toHaveBeenCalledTimes(1);
    press(el, ' ');
    press(el, 'k');
    expect(el.play).toHaveBeenCalledTimes(2);
    el.paused = false;
    press(el, 'k');
    expect(el.pause).toHaveBeenCalledTimes(1);
  });

  it.each([
    '<textarea></textarea>',
    '<div contenteditable="true"><p></p></div>',
    '<input>',
    '<select></select>',
  ])('ignores typing inside %s', (markup) => {
    const { el } = setup();
    const box = document.createElement('div');
    box.innerHTML = markup;
    el.appendChild(box);
    const target = box.querySelector('p') ?? box.firstElementChild!;

    for (const key of [' ', 'k', 'j', 'l', 'm', 'f', 'ArrowLeft']) {
      expect(press(target, key).defaultPrevented).toBe(false);
    }
    expect(el.play).not.toHaveBeenCalled();
    expect(el.currentTime).toBe(100);
    expect(el.muted).toBe(false);
  });

  it('works inside a contenteditable="false" island', () => {
    const { player, el } = setup();
    player.element.setAttribute('contenteditable', 'false');
    press(el, 'l');
    expect(el.currentTime).toBe(110);
  });

  it('leaves modified keys and button activation alone', () => {
    const { el } = setup();
    const button = document.createElement('button');
    el.appendChild(button);
    press(button, ' ');
    press(el, 'f', { ctrlKey: true });
    expect(el.play).not.toHaveBeenCalled();
    expect(el.enterFullscreen).not.toHaveBeenCalled();
  });

  it('can be disabled, including the engine shortcuts', () => {
    const { el } = setup({ keyboardShortcuts: false });
    press(el, 'l');
    expect(el.currentTime).toBe(100);
    expect(el.hasAttribute('key-disabled')).toBe(true);
  });
});

describe('protectVideo', () => {
  const contextMenu = (el: Element) => {
    const event = new Event('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it('blocks the context menu and hardens late video elements', async () => {
    const { el } = setup({ protectVideo: true });
    expect(contextMenu(el)).toBe(true);

    const video = document.createElement('video');
    el.appendChild(video);
    await flush();
    expect(video.getAttribute('controlslist')).toBe('nodownload');
    expect(video.disablePictureInPicture).toBe(true);
  });

  it('is off by default', () => {
    const { el } = setup();
    expect(contextMenu(el)).toBe(false);
  });
});

describe('watermark', () => {
  const options = {
    watermark: {
      text: 'student@example.com',
      subtext: 'ID 7',
      intervalMs: 1000,
    },
  };

  it('renders as text inside the fullscreen element without inline styles', () => {
    const { el } = setup({ watermark: { text: '<img src=x>' } });
    const [node] = watermarks(el);
    expect(node.parentElement).toBe(el);
    expect(node.textContent).toBe('<img src=x>');
    expect(node.querySelector('img')).toBeNull();
    expect(node.hasAttribute('style')).toBe(false);
  });

  it('cycles through all nine position classes', () => {
    vi.useFakeTimers();
    const { el } = setup(options);
    const seen = new Set<string>();
    for (let i = 0; i < 9; i++) {
      seen.add(watermarks(el)[0].className);
      vi.advanceTimersByTime(1000);
    }
    expect(seen.size).toBe(9);
    for (const name of seen) {
      expect(name).toMatch(/^nf-media-wm nf-media-wm-pos-[0-8]$/);
    }
  });

  it.each([
    ['removal', (node: Element) => node.remove()],
    ['hidden attribute', (node: Element) => node.setAttribute('hidden', '')],
    ['class swap', (node: Element) => (node.className = 'hidden')],
    ['style mutation', (node: Element) => node.setAttribute('style', 'x:y')],
    ['text edit', (node: Element) => (node.firstChild!.textContent = '')],
    ['child removal', (node: Element) => (node.innerHTML = '')],
  ])('self-heals after %s', async (_label, tamper) => {
    const { el } = setup(options);
    const original = watermarks(el)[0].outerHTML;
    tamper(watermarks(el)[0]);
    await flush();
    expect(watermarks(el)).toHaveLength(1);
    expect(watermarks(el)[0].outerHTML).toBe(original);
  });

  it('tears down completely on destroy', async () => {
    vi.useFakeTimers();
    const { player, el } = setup(options);
    player.destroy();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
    await flush();
    expect(watermarks(el)).toHaveLength(0);
  });
});

describe('quality, rates and time accessors', () => {
  it('passes playbackRates to the default layout', () => {
    const { el } = setup({ playbackRates: [1, 1.5, -1] });
    expect(el.querySelector('media-video-layout').playbackRates).toEqual([
      1, 1.5,
    ]);
  });

  it('lists and selects qualities', () => {
    const { player, el } = setup();
    const list: any = [
      { id: 'a', width: 640, height: 360, selected: true },
      { id: 'b', width: 1280, height: 720, selected: false },
    ];
    list.autoSelect = vi.fn();
    Object.defineProperty(el, 'qualities', { value: list });

    expect(player.getQualities().map((q) => q.height)).toEqual([360, 720]);
    player.setQuality(1);
    expect(list[1].selected).toBe(true);
    player.setQuality(5);
    player.setQuality('auto');
    expect(list.autoSelect).toHaveBeenCalledTimes(1);
  });

  it('reads time and clamps seek', () => {
    const { player, el } = setup();
    expect(player.getCurrentTime()).toBe(100);
    expect(player.getDuration()).toBe(600);
    player.seek(-5);
    expect(el.currentTime).toBe(0);
    player.seek(700);
    expect(el.currentTime).toBe(600);
  });
});

describe('VideoPlayer features', () => {
  it('mounts protection and watermark on the player and cleans up', () => {
    const view = render(
      <VideoPlayer
        src={SRC}
        protectVideo
        watermark={{ text: 'student@example.com' }}
      />
    );
    const host = view.container.querySelector('[data-media-player]')!;
    expect(watermarks(host)).toHaveLength(1);

    const event = new Event('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    host.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    view.unmount();
    expect(watermarks(host)).toHaveLength(0);
  });
});
