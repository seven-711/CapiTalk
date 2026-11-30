'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { playLoudspeakerChime } from '../lib/utils/audioChime';
import { isColorDark } from '../lib/utils';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { Megaphone, Music, X } from 'lucide-react';

const seenSplashBroadcastIds = new Set<string>();

export const LoudspeakerLiveBanner: React.FC<{ inChatRoomOnly?: boolean }> = ({ inChatRoomOnly = false }) => {
  const {
    activeLoudspeaker,
    loudspeakerBookings,
    systemAnnouncement,
    reactToLoudspeaker,
    loudspeakerReactionBursts,
    setShowLoudspeakerModal,
  } = useChatStore();

  const [showSplashAnimation, setShowSplashAnimation] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(0);

  // Active 1-second ticker to re-evaluate real-time airtime and countdown every second
  useEffect(() => {
    const timer = setInterval(() => {
      setClockTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Calculate whether there is a broadcast currently on air
  const currentBroadcast = useMemo(() => {
    const now = Date.now();

    // 1. Direct activeLoudspeaker from store
    if (activeLoudspeaker) {
      const schedTime = new Date(activeLoudspeaker.scheduled_at).getTime();
      const durMs = (activeLoudspeaker.duration_seconds || 30) * 1000;
      if ((schedTime + durMs) > now && activeLoudspeaker.status !== 'cancelled' && activeLoudspeaker.status !== 'completed') {
        return activeLoudspeaker;
      }
    }

    // 2. Direct timetable evaluation from loudspeakerBookings
    const dueBooking = (loudspeakerBookings || []).find((b) => {
      if (b.status === 'cancelled' || b.status === 'completed' || b.id === 'ls_sample_1') return false;
      const schedTime = new Date(b.scheduled_at).getTime();
      const durMs = (b.duration_seconds || 30) * 1000;
      return (schedTime - 1000) <= now && (schedTime + durMs) > now;
    });

    if (dueBooking) {
      return { ...dueBooking, status: 'live' as const };
    }

    // 3. System Announcement
    if (systemAnnouncement) {
      const schedTime = new Date(systemAnnouncement.timestamp).getTime();
      const durMs = 30 * 1000;
      if ((schedTime + durMs) > now) {
        return {
          id: systemAnnouncement.id,
          user_id: 'admin_sys',
          author_alias: 'CapiTalk Admin',
          department: 'Campus Administration',
          message: systemAnnouncement.message,
          theme_color: '#701a31',
          scheduled_at: systemAnnouncement.timestamp,
          duration_seconds: 30,
          status: 'live' as const,
          reaction_counts: { fire: 15, heart: 28, clap: 12, horn: 7 },
          created_at: systemAnnouncement.timestamp,
        };
      }
    }

    return null;
  }, [activeLoudspeaker, loudspeakerBookings, systemAnnouncement, clockTick]);

  // Compute live remaining duration in seconds
  const secondsRemaining = useMemo(() => {
    if (!currentBroadcast) return 0;
    const schedTime = new Date(currentBroadcast.scheduled_at).getTime();
    const durMs = (currentBroadcast.duration_seconds || 30) * 1000;
    const rem = Math.max(0, Math.ceil((schedTime + durMs - Date.now()) / 1000));
    return rem;
  }, [currentBroadcast, clockTick]);

  // Synchronize store and trigger splash animation on newly started broadcast
  useEffect(() => {
    if (!currentBroadcast) return;

    // Sync activeLoudspeaker into Zustand store if not already set
    if (!activeLoudspeaker || activeLoudspeaker.id !== currentBroadcast.id) {
      useChatStore.setState({ activeLoudspeaker: currentBroadcast });
    }

    const schedTime = new Date(currentBroadcast.scheduled_at).getTime();
    const elapsedMs = Date.now() - schedTime;

    // Trigger splash only for brand-new live broadcasts (< 4s elapsed)
    if (!seenSplashBroadcastIds.has(currentBroadcast.id) && elapsedMs >= -1500 && elapsedMs < 4000) {
      seenSplashBroadcastIds.add(currentBroadcast.id);
      try { playLoudspeakerChime(); } catch (e) {}
      setShowSplashAnimation(true);
      setIsFadingOut(false);

      const fadeTimer = setTimeout(() => {
        setIsFadingOut(true);
      }, 3000);

      const splashTimer = setTimeout(() => {
        setShowSplashAnimation(false);
        setIsFadingOut(false);
      }, 3400);

      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(splashTimer);
      };
    } else {
      seenSplashBroadcastIds.add(currentBroadcast.id);
    }
  }, [currentBroadcast?.id]);

  const isDismissed = Boolean(currentBroadcast && dismissedId === currentBroadcast.id);
  const isLive = Boolean(currentBroadcast && !isDismissed && secondsRemaining > 0);

  // Default in-chatroom loudspeaker prompt banner below partner name
  if (!isLive) {
    if (!inChatRoomOnly) return null;

    return (
      <div className="w-full px-3 sm:px-5 py-2.5 bg-[var(--surface-card)] border-b border-[var(--border-hairline)] text-[var(--text-ink)] flex items-center justify-between gap-3 transition-colors shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[12px] bg-[#8ed462]/15 text-[var(--text-ink)] border border-[#8ed462]/40 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-medium text-[var(--text-ink)] leading-tight">
                Megaphone
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-sandstone)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                Visible to everyone
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] truncate mt-0.5 font-normal">
              Book a short announcement for the chat room.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowLoudspeakerModal(true)}
          className="btn-pill-grass px-4 py-1.5 text-xs shrink-0 cursor-pointer"
        >
          Book
        </button>
      </div>
    );
  }

  const themeHex = currentBroadcast?.theme_color || '#701a31';
  const darkBannerBg = isColorDark(themeHex);
  const bannerInkClass = darkBannerBg ? 'text-white' : 'text-[#2c2e2a]';
  const softPillClass = darkBannerBg
    ? 'bg-white/15 hover:bg-white/25 text-white'
    : 'bg-black/[0.08] hover:bg-black/[0.14] text-[#2c2e2a]';
  const softSurfaceClass = darkBannerBg ? 'bg-white/12 text-white' : 'bg-black/[0.07] text-[#2c2e2a]';

  const reactions = [
    { key: 'fire' as const, emoji: '🔥', title: 'Send Fire Reaction' },
    { key: 'heart' as const, emoji: '❤️', title: 'Send Heart Reaction' },
    { key: 'clap' as const, emoji: '👏', title: 'Send Clap Reaction' },
    { key: 'horn' as const, emoji: '📢', title: 'Send Megaphone Reaction' },
  ];

  return (
    <>
      {/* ── 1. Splash Megaphone Entrance Indicator ── */}
      {showSplashAnimation && (
        <div
          className={`fixed inset-0 z-50 bg-black/10 flex flex-col items-center justify-center pointer-events-none transition-all ${
            isFadingOut
              ? 'opacity-0 scale-95 fade-out zoom-in-95 scale-0 animate-out'
              : 'opacity-100 scale-100 animate-in fade-in'
          }`}
        >
          <div className="relative flex flex-col items-center justify-center">
            <div className="w-40 h-40 sm:w-48 sm:h-48 relative z-10">
              <DotLottieReact
                src="/animated-assets/megaphone.lottie"
                loop={false}
                autoplay={true}
                mode="bounce"
                speed={1.0}
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── 2. Top Live Loudspeaker Banner ─────── */}
      <div className="w-full relative z-30 animate-in slide-in-from-top duration-300">
        <div
          style={{ backgroundColor: themeHex }}
          className={`w-full px-3 sm:px-6 py-3 sm:py-3.5 ${bannerInkClass} transition-colors duration-300`}
        >
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-5">
            {/* Left: Megaphone Icon + Hierarchy (Meta Eyebrow -> Emphasized Message) */}
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div className={`hidden sm:flex w-10 h-10 rounded-full items-center justify-center shrink-0 ${softSurfaceClass}`}>
                <Megaphone className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                {/* Secondary Meta Row */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] leading-none">
                  <span className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full ${softSurfaceClass}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff705d] animate-ping inline-block" />
                    Live
                  </span>
                  <span className="font-medium opacity-80 truncate">
                    {currentBroadcast?.department} · @{currentBroadcast?.author_alias}
                  </span>
                  {currentBroadcast?.song_title && (
                    <span className={`inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full ${softSurfaceClass}`}>
                      <Music className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate max-w-[180px]">
                        {currentBroadcast.song_title}
                        {currentBroadcast.song_artist ? ` · ${currentBroadcast.song_artist}` : ''}
                      </span>
                    </span>
                  )}
                </div>

                {/* Primary Emphasized Broadcast Message */}
                <p className="text-[15px] sm:text-[17px] font-semibold leading-snug tracking-tight line-clamp-2">
                  {currentBroadcast?.message}
                </p>
              </div>
            </div>

            {/* Right: Emphasized Borderless Reactions + Countdown + Dismiss */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <div className={`flex items-center gap-0.5 px-1.5 py-1 rounded-full ${softSurfaceClass}`}>
                {reactions.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => reactToLoudspeaker(r.key)}
                    className={`px-2.5 py-1 rounded-full transition-transform active:scale-90 hover:scale-105 flex items-center gap-1.5 cursor-pointer ${
                      darkBannerBg ? 'hover:bg-white/15' : 'hover:bg-black/10'
                    }`}
                    title={r.title}
                  >
                    <span className="text-base sm:text-[17px] leading-none">{r.emoji}</span>
                    <span className="text-xs font-semibold tabular-nums leading-none">
                      {currentBroadcast?.reaction_counts?.[r.key] || 0}
                    </span>
                  </button>
                ))}
              </div>

              {/* Countdown */}
              <div className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold tracking-wider font-mono tabular-nums ${softSurfaceClass}`}>
                00:{secondsRemaining.toString().padStart(2, '0')}
              </div>

              {/* Dismiss */}
              <button
                type="button"
                onClick={() => {
                  if (currentBroadcast) setDismissedId(currentBroadcast.id);
                }}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${softPillClass}`}
                aria-label="Dismiss banner"
                title="Dismiss for this broadcast"
              >
                <X className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Floating Reaction Bursts (live floating bubbles across screen) ── */}
      {loudspeakerReactionBursts && loudspeakerReactionBursts.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {loudspeakerReactionBursts.slice(-10).map((burst, idx) => {
            const emojis: Record<string, string> = {
              fire: '🔥',
              heart: '❤️',
              clap: '👏',
              horn: '📢',
            };
            const emojiChar = emojis[burst.emoji] || '🔥';
            const randomLeft = 20 + ((burst.timestamp + idx * 17) % 60);

            return (
              <div
                key={burst.id}
                style={{ left: `${randomLeft}%` }}
                className="absolute bottom-20 text-2xl sm:text-3xl animate-in fade-in slide-in-from-bottom-12 duration-1000 -translate-y-24 opacity-0 transition-opacity"
              >
                <div className="p-2 rounded-full bg-[var(--surface-card)] transform -rotate-6 scale-110">
                  {emojiChar}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};
