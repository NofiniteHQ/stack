'use client';

import { useCallback, useEffect, useRef, type ForwardedRef } from 'react';
import type { MediaPlayerInstance } from '@vidstack/react';
import { connectStreamingProvider, type MediaPlayerOptions } from '../core';
import {
  attachPlayerFeatures,
  seekMedia,
  type PlayerFeatureOptions,
} from '../core/features';

type FeatureProps = PlayerFeatureOptions &
  Pick<
    MediaPlayerOptions,
    'startTime' | 'hlsEngine' | 'hlsConfig' | 'dashEngine' | 'cspNonce'
  > & { mediaSrc?: string };

/** Applies the core playback features to a rendered Vidstack React player. */
export function usePlayerFeatures(
  forwardedRef: ForwardedRef<MediaPlayerInstance>,
  props: FeatureProps
) {
  const { mediaSrc, keyboardShortcuts, protectVideo, watermark } = props;
  const { text, subtext, intervalMs } = watermark ?? {};

  const wrapperRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<MediaPlayerInstance | null>(null);
  const startedSrc = useRef<string | undefined>(undefined);

  const playerRef = useCallback(
    (instance: MediaPlayerInstance | null) => {
      instanceRef.current = instance;
      if (typeof forwardedRef === 'function') forwardedRef(instance);
      else if (forwardedRef) forwardedRef.current = instance;
    },
    [forwardedRef]
  );

  useEffect(() => {
    const host = wrapperRef.current?.querySelector<HTMLElement>(
      '[data-media-player]'
    );
    if (!host) return;
    return attachPlayerFeatures(host, () => instanceRef.current, {
      keyboardShortcuts,
      protectVideo,
      watermark: text ? { text, subtext, intervalMs } : undefined,
    });
  }, [mediaSrc, keyboardShortcuts, protectVideo, text, subtext, intervalMs]);

  const onProviderChange = (provider: unknown) =>
    connectStreamingProvider(provider, props);

  // One seek per source.
  const onCanPlay = () => {
    if (startedSrc.current === mediaSrc) return;
    startedSrc.current = mediaSrc;
    if (Number(props.startTime) > 0) {
      seekMedia(instanceRef.current, Number(props.startTime));
    }
  };

  return { wrapperRef, playerRef, onProviderChange, onCanPlay };
}
