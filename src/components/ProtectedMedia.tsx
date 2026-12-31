import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MediaAsset } from '../types.ts';

interface ProtectedMediaProps {
  media: MediaAsset | null | undefined;
  alt: string;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  className?: string;
  aspectClass?: string;
  mode?: 'preview' | 'interactive-video';
  hoverPlay?: boolean;
  autoPlay?: boolean;
  allowAudioToggle?: boolean;
  priority?: boolean;
  objectFit?: 'cover' | 'contain';
}

interface WebkitVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const ProtectedMedia: React.FC<ProtectedMediaProps> = ({
  media,
  alt,
  watermarkEnabled = true,
  watermarkText = 'THEDIT.STUDIO',
  className = '',
  aspectClass = 'aspect-[16/10]',
  mode = 'preview',
  hoverPlay = true,
  autoPlay = false,
  allowAudioToggle = false,
  priority = false,
  objectFit = 'cover',
}) => {
  const [failed, setFailed] = useState(false);
  const isInteractive = mode === 'interactive-video';
  const showPlayerControls = isInteractive || allowAudioToggle;

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(isInteractive ? false : autoPlay || mode === 'preview');
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<WebkitVideoElement | null>(null);

  // Imperatively sync muted & volume properties to avoid React DOM attribute sync quirks
  useEffect(() => {
    const video = videoRef.current;
    if (!video || media?.kind !== 'video') return;
    video.muted = isMuted;
    video.volume = volume;
  }, [isMuted, volume, media?.kind]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Reset state if media source changes
  useEffect(() => {
    setFailed(false);
    setCurrentTime(0);
    setDuration(0);
  }, [media?.id, media?.previewUrl]);

  const unmuteAndSetVolume = (video: HTMLVideoElement) => {
    const targetVolume = volume > 0 ? volume : 1;
    video.muted = false;
    video.volume = targetVolume;
    setIsMuted(false);
    if (volume === 0) setVolume(1);
  };

  const handlePlayPause = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const video = videoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      // On manual Play (including first tap on a muted autoplay preview), enable sound automatically
      unmuteAndSetVolume(video);
      setHasUserInteracted(true);
      video.play().catch(() => {
        // Fallback if a strict browser policy blocks unmuted playback
        video.muted = true;
        setIsMuted(true);
        video.play().catch(() => undefined);
      });
    } else if (!hasUserInteracted && isMuted && allowAudioToggle && !isInteractive) {
      // First tap on a muted autoplay preview turns on sound instead of pausing it
      unmuteAndSetVolume(video);
      setHasUserInteracted(true);
    } else {
      video.pause();
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    setHasUserInteracted(true);

    if (isMuted || video.muted) {
      unmuteAndSetVolume(video);
      if (video.paused) {
        video.play().catch(() => undefined);
      }
    } else {
      video.muted = true;
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const nextVol = Number(e.target.value);
    const video = videoRef.current;
    setHasUserInteracted(true);
    setVolume(nextVol);
    const nextMuted = nextVol === 0;
    setIsMuted(nextMuted);
    if (video) {
      video.volume = nextVol;
      video.muted = nextMuted;
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const nextTime = Number(e.target.value);
    const video = videoRef.current;
    setCurrentTime(nextTime);
    if (video && Number.isFinite(nextTime)) {
      video.currentTime = nextTime;
    }
  };

  const handleToggleFullscreen = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const wrapper = containerRef.current;
    const video = videoRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (wrapper?.requestFullscreen) {
        await wrapper.requestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        // iOS Safari native fullscreen fallback
        video.webkitEnterFullscreen();
      }
    } catch {
      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    }
  };

  const handleMouseEnter = () => {
    if (hoverPlay && media?.kind === 'video' && !showPlayerControls && videoRef.current) {
      videoRef.current.play().catch(() => undefined);
    }
  };

  const handleMouseLeave = () => {
    if (hoverPlay && media?.kind === 'video' && !showPlayerControls && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  if (!media || failed) {
    return (
      <div
        className={`protected-media relative flex flex-col items-center justify-center overflow-hidden bg-[#0E0E10] text-zinc-500 ${aspectClass} ${className}`}
      >
        <div className="absolute inset-0 studio-grain opacity-60" />
        <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
          {media?.kind === 'video' ? (
            <Film className="h-6 w-6 text-zinc-600" strokeWidth={1.3} />
          ) : (
            <ImageIcon className="h-6 w-6 text-zinc-600" strokeWidth={1.3} />
          )}
          <span className="max-w-[20ch] truncate text-xs text-zinc-500">{alt}</span>
        </div>
      </div>
    );
  }

  const fitClass = objectFit === 'contain' ? 'object-contain' : 'object-cover';
  const imageSrc = watermarkEnabled ? media.watermarkedUrl : media.previewUrl;

  if (media.kind === 'video') {
    const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    return (
      <div
        ref={containerRef}
        className={`protected-media group/player relative overflow-hidden bg-[#050505] ${
          isFullscreen ? 'h-screen w-screen' : aspectClass
        } ${className}`}
        onContextMenu={(e) => e.preventDefault()}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <video
          ref={videoRef}
          src={media.previewUrl}
          className={`h-full w-full ${fitClass} transition-transform duration-700 ease-out`}
          controls={false}
          controlsList="nodownload noplaybackrate"
          disablePictureInPicture
          playsInline
          autoPlay={autoPlay && !isInteractive}
          muted={isMuted}
          loop={mode === 'preview' || autoPlay}
          preload={isInteractive ? 'auto' : 'metadata'}
          onClick={showPlayerControls ? handlePlayPause : undefined}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
          onVolumeChange={(e) => {
            setIsMuted(e.currentTarget.muted || e.currentTarget.volume === 0);
            if (!e.currentTarget.muted) setVolume(e.currentTarget.volume);
          }}
          onContextMenu={(e) => e.preventDefault()}
          onError={() => setFailed(true)}
        />

        {/* Subtle watermark overlay */}
        {watermarkEnabled && (
          <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center opacity-15">
              <span className="-rotate-12 font-display text-lg font-semibold tracking-[0.28em] text-white sm:text-2xl">
                {watermarkText}
              </span>
            </div>
            <span
              className={`absolute right-3 font-display text-[10px] font-semibold tracking-[0.22em] text-white/60 ${
                showPlayerControls ? 'bottom-16' : 'bottom-3'
              }`}
            >
              {watermarkText}
            </span>
          </div>
        )}

        {/* Center Play CTA when paused on interactive player */}
        {showPlayerControls && !isPlaying && (
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label="Play video with sound"
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/35"
          >
            <span className="flex h-16 w-16 items-center justify-center border border-white/80 bg-[#050505]/75 text-white backdrop-blur-sm transition-transform duration-200 hover:scale-105">
              <Play className="ml-0.5 h-6 w-6 fill-current" strokeWidth={1.6} />
            </span>
          </button>
        )}

        {/* Tap-for-sound pill prompt while autoplaying muted preview */}
        {allowAudioToggle && !isInteractive && isPlaying && isMuted && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label="Enable video sound"
            className="absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 border border-white/40 bg-[#050505]/80 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-[#050505]"
          >
            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Tap for Sound</span>
          </button>
        )}

        {/* Custom Protected Control Bar: Play/Pause, Seek, Mute/Unmute, Volume, Fullscreen (no download) */}
        {showPlayerControls && (
          <div
            className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-8 sm:px-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Seek Bar */}
            <div className="mb-2 flex items-center gap-2.5">
              <span className="w-9 shrink-0 font-mono-tabular text-[10px] text-zinc-300">
                {formatTime(currentTime)}
              </span>
              <div className="relative flex flex-1 items-center">
                <div className="pointer-events-none h-1 w-full bg-zinc-700/80">
                  <div className="h-full bg-white" style={{ width: `${progressPct}%` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={Math.min(currentTime, duration || 0)}
                  onChange={handleSeek}
                  aria-label="Seek video timeline"
                  className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
                />
              </div>
              <span className="w-9 shrink-0 text-right font-mono-tabular text-[10px] text-zinc-400">
                {formatTime(duration)}
              </span>
            </div>

            {/* Primary Controls Row */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handlePlayPause}
                  aria-label={isPlaying ? 'Pause video' : 'Play video with sound'}
                  className="flex h-8 w-8 items-center justify-center text-white transition-colors hover:text-zinc-300"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" strokeWidth={1.6} />
                  ) : (
                    <Play className="h-4 w-4 fill-current" strokeWidth={1.6} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                  className="flex h-8 w-8 items-center justify-center text-white transition-colors hover:text-zinc-300"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.6} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.6} />
                  )}
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Adjust volume"
                  className="h-1 w-16 cursor-pointer appearance-none bg-zinc-700 accent-white sm:w-20"
                />
              </div>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="flex h-8 w-8 items-center justify-center text-white transition-colors hover:text-zinc-300"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Maximize2 className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`protected-media relative overflow-hidden bg-[#0B0B0D] ${aspectClass} ${className}`}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <img
        src={imageSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onError={() => setFailed(true)}
        className={`h-full w-full ${fitClass} select-none transition-transform duration-700 ease-out`}
      />
      {/* Transparent shield blocks direct save/drag gestures over rendered artwork */}
      <div
        className="absolute inset-0 z-10 select-none bg-transparent"
        aria-hidden="true"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      />
    </div>
  );
};
