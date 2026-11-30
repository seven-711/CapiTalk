'use client';

import React, { useState, useEffect } from 'react';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { X, Flame, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';

interface StreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  streakCount: number;
}

export const StreakModal: React.FC<StreakModalProps> = ({
  isOpen,
  onClose,
  streakCount,
}) => {
  const [isExiting, setIsExiting] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsMounted(true);
      setIsExiting(false);
    } else {
      setIsMounted(false);
      setIsExiting(false);
    }
  }, [isOpen]);

  const handleExit = () => {
    if (isExiting) return;
    setIsExiting(true);
    setTimeout(() => {
      setIsMounted(false);
      setIsExiting(false);
      onClose();
    }, 450);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleExit();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExiting]);

  if (!isOpen && !isMounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily Check-In Streak"
      className={`fixed inset-0 z-[99999] bg-[var(--surface-canvas)] text-[var(--text-ink)] h-[100dvh] max-h-[100dvh] w-screen flex flex-col justify-between items-center px-4 sm:px-6 py-6 sm:py-10 select-none overflow-hidden transition-all duration-[450ms] ease-in-out ${
        isExiting
          ? 'scale-0 opacity-0 translate-y-[-45%] translate-x-[40%] rounded-[3rem] pointer-events-none'
          : 'scale-100 opacity-100 translate-y-0 translate-x-0 rounded-none'
      }`}
      style={{
        transformOrigin: 'top right',
      }}
      onClick={handleExit}
    >
      {/* ── Screen-Filling Flame Transition Layer (Occupies 100% Width & Height) ── */}
      <div className="absolute inset-0 w-full h-full min-h-[100dvh] pointer-events-none flex items-center justify-center overflow-hidden">
        <DotLottieReact
          src="/animated-assets/flamefire.lottie"
          loop={false}
          autoplay={true}
          layout={{
            fit: 'cover',
            align: [0.5, 0.5],
          }}
          className="w-full h-full min-w-[100vw] min-h-[100dvh] object-cover scale-110 sm:scale-100"
          style={{
            width: '100vw',
            height: '100dvh',
          }}
        />
      </div>

      {/* Main Center Content: Giant Streak Counter & Typography */}
      <div
        className="w-full max-w-md flex flex-col items-center justify-center text-center my-auto py-4 space-y-3 relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 sm:p-8 rounded-[20px] space-y-3 animate-in fade-in duration-500">
          {/* Triggered Streak Animation with Fade-In */}
          <div className="w-44 h-24 sm:w-28 sm:h-28 mx-auto flex items-center justify-center animate-in fade-in zoom-in-75 duration-2000 pointer-events-none">
            <DotLottieReact
              src="/animated-assets/triggeredStreak.lottie"
              loop={true}
              autoplay={true}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="flex items-baseline justify-center gap-3">
            <span className="text-6xl sm:text-7xl font-medium text-[var(--text-ink)] tracking-tight">
              {streakCount}
            </span>
            <span className="text-3xl sm:text-4xl font-medium text-[var(--accent-maroon-ink)] tracking-tight">
              {streakCount === 1 ? 'Day' : 'Days'}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-medium text-[var(--text-ink)] tracking-tight">
            {streakCount === 1 ? 'Streak Ignited!' : 'You’re on Fire!'}
          </h1>

          <p className="text-xs sm:text-sm text-[var(--text-muted)] font-normal max-w-xs sm:max-w-sm mx-auto leading-relaxed">
            {streakCount === 1
              ? "You've opened CapiTalk today. Keep visiting every day to build your streak!"
              : `You've checked into CapiTalk ${streakCount} consecutive days. Keep the momentum going!`}
          </p>
        </div>
      </div>

      {/* Bottom Action Button */}
      <div
        className="w-full max-w-sm shrink-0 pt-4 relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleExit}
          className="w-full py-3.5 sm:py-4 bg-[#f5e211] hover:bg-[#e5d20e] text-[#2c2e2a] font-medium text-sm sm:text-base rounded-full border border-[#d4be0e] transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <span>Keep It Burning!</span>
        </button>
      </div>
    </div>
  );
};
