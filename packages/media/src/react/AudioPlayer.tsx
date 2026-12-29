'use client';

import { forwardRef } from 'react';
import {
  MediaPlayer,
  MediaProvider,
  Track,
  type MediaPlayerInstance,
} from '@vidstack/react';
import {
  defaultLayoutIcons,
  DefaultAudioLayout,
} from '@vidstack/react/player/layouts/default';
import clsx from 'clsx';
import { isValidMediaUrl, type MediaTrack, type MediaTheme } from '../core';
import type { MediaWatermarkOptions } from '../core/features';
import { usePlayerFeatures } from './usePlayerFeatures';

export interface AudioPlayerProps {
  src?: string;
  url?: string;
  title?: string;
  artist?: string;
  artwork?: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  controls?: boolean;
  theme?: MediaTheme;
  className?: string;
  style?: React.CSSProperties;
  tracks?: MediaTrack[];
  playbackRates?: number[] | { min: number; max: number; step: number };
  seekStep?: number;
  crossOrigin?: 'anonymous' | 'use-credentials' | boolean;
  load?: 'eager' | 'idle' | 'visible' | 'play' | 'custom';
  preload?: 'none' | 'metadata' | 'auto';
  slots?: any;
  hlsEngine?: any;
  dashEngine?: any;
  hlsConfig?: Record<string, unknown>;
  cspNonce?: string;
  startTime?: number;
  keyboardShortcuts?: boolean;
  protectVideo?: boolean;
  watermark?: MediaWatermarkOptions;
  // Event Callbacks
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onTimeUpdate?: (detail: { currentTime: number; duration: number }) => void;
  onVolumeChange?: (detail: { volume: number; muted: boolean }) => void;
  onError?: (error: any) => void;
  onSeeked?: (time: number) => void;
  onLoadedMetadata?: (detail: { duration: number }) => void;
}

export const AudioPlayer = forwardRef<MediaPlayerInstance, AudioPlayerProps>(
  (
    {
      src,
      url,
      title,
      artist,
      artwork,
      autoPlay = false,
      loop = false,
      muted = false,
      controls = true,
      theme = 'auto',
      className,
      style,
      tracks,
      playbackRates,
      seekStep,
      crossOrigin = 'anonymous',
      load,
      preload,
      slots,
      hlsEngine,
      dashEngine,
      hlsConfig,
      cspNonce,
      startTime,
      keyboardShortcuts = true,
      protectVideo,
      watermark,
      onPlay,
      onPause,
      onEnded,
      onTimeUpdate,
      onVolumeChange,
      onError,
      onSeeked,
      onLoadedMetadata,
    },
    ref
  ) => {
    const candidate = src || url;
    const mediaSrc =
      candidate && isValidMediaUrl(candidate) ? candidate : undefined;
    const features = usePlayerFeatures(ref, {
      mediaSrc,
      startTime,
      keyboardShortcuts,
      protectVideo,
      watermark,
      hlsEngine,
      hlsConfig,
      dashEngine,
      cspNonce,
    });
    if (!mediaSrc) return null;

    const safeArtwork =
      artwork && isValidMediaUrl(artwork) ? artwork : undefined;
    const safeTracks = tracks?.filter((t) => isValidMediaUrl(t.src));

    const colorScheme = theme === 'auto' ? undefined : theme;
    const resolvedCrossOrigin =
      crossOrigin === false
        ? undefined
        : crossOrigin === true
        ? 'anonymous'
        : crossOrigin;

    return (
      <div
        ref={features.wrapperRef}
        className={clsx(
          'w-full rounded-xl border border-default shadow-sm bg-surface backdrop-blur-sm p-3 relative select-none',
          className
        )}
        style={style}
        contentEditable={false}
      >
        {(title || artist || safeArtwork) && (
          <div className="flex items-center gap-3 mb-2 px-1">
            {safeArtwork && (
              <img
                src={safeArtwork}
                alt={title || 'Audio artwork'}
                className="w-10 h-10 rounded-lg object-cover border border-default flex-shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              {title && (
                <div className="text-sm font-semibold text-primary truncate">
                  {title}
                </div>
              )}
              {artist && (
                <div className="text-xs text-muted truncate">{artist}</div>
              )}
            </div>
          </div>
        )}

        <MediaPlayer
          ref={features.playerRef}
          src={mediaSrc}
          keyDisabled={!keyboardShortcuts}
          onProviderChange={features.onProviderChange}
          onCanPlay={features.onCanPlay}
          title={title}
          artist={artist}
          autoplay={autoPlay}
          loop={loop}
          muted={muted}
          viewType="audio"
          load={load ?? (autoPlay ? 'eager' : 'visible')}
          preload={preload}
          crossorigin={resolvedCrossOrigin}
          className={clsx(
            'w-full nui-vidstack-audio-player',
            colorScheme === 'dark'
              ? 'dark'
              : colorScheme === 'light'
              ? 'light'
              : ''
          )}
          data-color-scheme={colorScheme}
          onPlay={() => onPlay?.()}
          onPause={() => onPause?.()}
          onEnded={() => onEnded?.()}
          onTimeUpdate={(e: any) => {
            if (onTimeUpdate) {
              const currentTime =
                typeof e?.currentTime === 'number'
                  ? e.currentTime
                  : e?.detail?.currentTime ?? 0;
              const duration =
                typeof e?.duration === 'number'
                  ? e.duration
                  : e?.detail?.duration ?? 0;
              onTimeUpdate({ currentTime, duration });
            }
          }}
          onVolumeChange={(e: any) => {
            if (onVolumeChange) {
              const volume =
                typeof e?.volume === 'number'
                  ? e.volume
                  : e?.detail?.volume ?? 1;
              const isMuted =
                typeof e?.muted === 'boolean'
                  ? e.muted
                  : e?.detail?.muted ?? false;
              onVolumeChange({ volume, muted: isMuted });
            }
          }}
          onError={(e: any) => onError?.(e)}
          onSeeked={(e: any) => {
            if (onSeeked) {
              const time =
                typeof e === 'number'
                  ? e
                  : typeof e?.currentTime === 'number'
                  ? e.currentTime
                  : e?.detail ?? 0;
              onSeeked(time);
            }
          }}
          onLoadedMetadata={(e: any) => {
            if (onLoadedMetadata) {
              const duration =
                typeof e?.duration === 'number'
                  ? e.duration
                  : e?.detail?.duration ?? 0;
              onLoadedMetadata({ duration });
            }
          }}
        >
          <MediaProvider>
            {safeTracks?.map((track) => (
              <Track
                key={track.src}
                src={track.src}
                label={
                  track.label?.toLowerCase()
                    ? track.label
                    : track.label ?? 'unknown'
                }
                lang={track.language || 'en'}
                kind={track.kind || 'subtitles'}
                default={track.default}
              />
            ))}
          </MediaProvider>
          {controls && (
            <DefaultAudioLayout
              icons={defaultLayoutIcons}
              playbackRates={playbackRates}
              seekStep={seekStep}
              slots={slots}
            />
          )}
        </MediaPlayer>
      </div>
    );
  }
);

AudioPlayer.displayName = 'AudioPlayer';
