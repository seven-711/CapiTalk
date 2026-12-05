'use client';

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';

export interface TocPromoVideoModalHandle {
  playFromGesture: () => void;
}

interface TocPromoVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PROMO_VIDEO_SRC = '/videos/capitalk-fb-promo.mp4';

/** Minimal frameless modal playing the promo reel on TOC acceptance with a close button only. */
export const TocPromoVideoModal = React.forwardRef<TocPromoVideoModalHandle, TocPromoVideoModalProps>(
  function TocPromoVideoModal({ isOpen, onClose }, ref) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const onCloseRef = useRef(onClose);
    const playAttemptedRef = useRef(false);

    const [autoplayBlocked, setAutoplayBlocked] = useState(false);

    useEffect(() => {
      onCloseRef.current = onClose;
    }, [onClose]);

    const startPlayback = useCallback(async () => {
      const video = videoRef.current;
      if (!video) return;

      playAttemptedRef.current = true;
      setAutoplayBlocked(false);
      video.currentTime = 0;
      video.muted = false;

      try {
        await video.play();
      } catch {
        // Fall back to muted playback so strict autoplay policies never stall the video.
        video.muted = true;
        try {
          await video.play();
        } catch {
          setAutoplayBlocked(true);
        }
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        playFromGesture: () => {
          void startPlayback();
        },
      }),
      [startPlayback]
    );

    useEffect(() => {
      if (!isOpen) {
        playAttemptedRef.current = false;
        setAutoplayBlocked(false);
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = 0;
        }
        return;
      }

      const previousFocus = document.activeElement as HTMLElement | null;
      panelRef.current?.focus({ preventScroll: true });

      if (!playAttemptedRef.current) {
        void startPlayback();
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onCloseRef.current();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        previousFocus?.focus?.({ preventScroll: true });
      };
    }, [isOpen, startPlayback]);

    const handleManualPlay = () => {
      const video = videoRef.current;
      if (!video) return;
      void video.play().then(() => setAutoplayBlocked(false)).catch(() => {});
    };

    if (!isOpen) return null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="CapiTalk Promo Video"
        onClick={() => onCloseRef.current()}
        className="fixed inset-0 z-[1000] bg-[#2c2e2a]/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className="outline-none w-full max-w-[min(90vw,76dvh,520px)] flex flex-col items-end gap-2.5 animate-in zoom-in-95 duration-200"
        >
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] border border-[var(--border-hairline)] flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative w-full aspect-square rounded-[28px] sm:rounded-[34px] overflow-hidden border border-[var(--border-hairline)] bg-[#f5f1e4]">
            <video
              ref={videoRef}
              src={PROMO_VIDEO_SRC}
              playsInline
              preload="auto"
              controls
              aria-label="CapiTalk Promo Video"
              onPlay={() => setAutoplayBlocked(false)}
              onEnded={() => onCloseRef.current()}
              onError={() => onCloseRef.current()}
              className="w-full h-full object-cover block"
            />

            {autoplayBlocked && (
              <button
                type="button"
                onClick={handleManualPlay}
                aria-label="Play"
                className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-[var(--accent-grass)] text-[#2c2e2a] border border-[#2c2e2a]/20 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              >
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
);
