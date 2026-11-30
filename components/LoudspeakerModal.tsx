'use client';

import React, { useState, useMemo, useRef } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { CU_DEPARTMENTS, DepartmentType } from '../lib/constants';
import { validateLoudspeakerContent } from '../lib/utils/loudspeakerValidation';
import { isColorDark } from '../lib/utils';
import { ModalShell } from './ModalShell';
import {
  Megaphone,
  X,
  Clock,
  Music,
  Radio,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Eye,
  Trash2,
  Send,
  Zap,
  ArrowRight,
  ChevronRight,
  Lock,
} from 'lucide-react';

const THEME_OPTIONS = [
  { id: 'maroon', name: 'Maroon', hex: '#701a31', textHex: '#ffffff' },
  { id: 'yellow', name: 'Yellow', hex: '#f5e211', textHex: '#2c2e2a' },
  { id: 'coral', name: 'Coral', hex: '#ff705d', textHex: '#2c2e2a' },
  { id: 'grass', name: 'Grass', hex: '#8ed462', textHex: '#2c2e2a' },
  { id: 'sky', name: 'Sky Blue', hex: '#2ba0ff', textHex: '#2c2e2a' },
  { id: 'charcoal', name: 'Charcoal', hex: '#171815', textHex: '#f7f8f6' },
];

const cleanSlotLabel = (label?: string) => {
  if (!label) return 'Scheduled Slot';
  return label.replace(/[\u{1F300}-\u{1FAFF}]|[\u{2600}-\u{27BF}]|⚡|📢|🔴|★|🔒|📅/gu, '').trim() || 'Scheduled Slot';
};

export const LoudspeakerModal: React.FC = () => {
  const {
    showLoudspeakerModal,
    setShowLoudspeakerModal,
    loudspeakerBookings,
    activeLoudspeaker,
    currentUser,
    bookLoudspeakerSlot,
    cancelLoudspeakerBooking,
  } = useChatStore();

  const [activeTab, setActiveTab] = useState<'schedule' | 'compose' | 'my_bookings'>('schedule');

  // Swipe-down-to-hide gesture state on mobile bottom sheet
  const [modalDragY, setModalDragY] = useState<number>(0);
  const [isModalDragging, setIsModalDragging] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    dragStartYRef.current = e.touches[0].clientY;
    setIsModalDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null) return;
    const currentY = e.touches[0].clientY;
    const deltaY = currentY - dragStartYRef.current;
    if (deltaY > 0) {
      setModalDragY(deltaY);
    } else {
      setModalDragY(0);
    }
  };

  const handleTouchEnd = () => {
    if (modalDragY > 75) {
      setShowLoudspeakerModal(false);
    }
    setModalDragY(0);
    setIsModalDragging(false);
    dragStartYRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartYRef.current = e.clientY;
    setIsModalDragging(true);
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch (err) {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isModalDragging || dragStartYRef.current === null) return;
    const deltaY = e.clientY - dragStartYRef.current;
    if (deltaY > 0) {
      setModalDragY(deltaY);
    } else {
      setModalDragY(0);
    }
  };

  const handlePointerUp = () => {
    if (modalDragY > 75) {
      setShowLoudspeakerModal(false);
    }
    setModalDragY(0);
    setIsModalDragging(false);
    dragStartYRef.current = null;
  };

  // Composer Form State
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>('instant');
  const [selectedSlotLabel, setSelectedSlotLabel] = useState<string>('Instant Broadcast');
  const [message, setMessage] = useState<string>('');
  const [alias, setAlias] = useState<string>(currentUser?.username || 'Anonymous Student');
  const [department, setDepartment] = useState<DepartmentType>(
    currentUser?.department || 'College of Arts and Sciences'
  );
  const [selectedThemeHex, setSelectedThemeHex] = useState<string>('#701a31');
  const [songTitle, setSongTitle] = useState<string>('');
  const [songArtist, setSongArtist] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Real-time derogatory and profanity content moderation analysis
  const contentValidation = useMemo(() => {
    if (!message.trim()) return { isValid: true };
    return validateLoudspeakerContent(message);
  }, [message]);

  // Check if another broadcast is currently live on air
  const isCurrentlyBroadcastingLive = useMemo(() => {
    if (!activeLoudspeaker) return false;
    const schedTime = new Date(activeLoudspeaker.scheduled_at).getTime();
    const durMs = (activeLoudspeaker.duration_seconds || 30) * 1000;
    return schedTime <= Date.now() && (schedTime + durMs) > Date.now();
  }, [activeLoudspeaker]);

  // Generate 15-minute time slots for today starting from current hour
  const timeSlots = useMemo(() => {
    const slots = [];
    const now = new Date();
    const currentHour = now.getHours();

    // Instant Slot first
    slots.push({
      id: 'slot_instant',
      timeISO: 'instant',
      label: 'Instant Broadcast',
      isInstant: true,
    });

    for (let h = currentHour; h <= Math.min(23, currentHour + 6); h++) {
      for (const m of [0, 15, 30, 45]) {
        const slotDate = new Date();
        slotDate.setHours(h, m, 0, 0);

        if (slotDate.getTime() > now.getTime() + 60000) {
          const hour12 = h % 12 === 0 ? 12 : h % 12;
          const ampm = h >= 12 ? 'PM' : 'AM';
          const minStr = m.toString().padStart(2, '0');
          const timeString = `${hour12}:${minStr} ${ampm}`;

          slots.push({
            id: `slot_${h}_${m}`,
            timeISO: slotDate.toISOString(),
            label: `${timeString} Slot`,
            isInstant: false,
          });
        }
      }
    }
    return slots;
  }, [showLoudspeakerModal]);

  // User's own bookings
  const myBookings = useMemo(() => {
    if (!currentUser) return [];
    return (loudspeakerBookings || []).filter(
      (b) => b.user_id === currentUser.id || b.author_alias === currentUser.username
    );
  }, [loudspeakerBookings, currentUser]);

  const handleSelectSlot = (slot: { timeISO: string; label: string; isInstant?: boolean }) => {
    // Prevent selecting already booked slot
    const isAlreadyBooked = (loudspeakerBookings || []).some(
      (b) =>
        b.status !== 'cancelled' &&
        b.status !== 'completed' &&
        b.scheduled_at === slot.timeISO
    );

    if (isAlreadyBooked) {
      setErrorMessage('This time slot is already reserved. Please select an available slot.');
      return;
    }

    if (slot.isInstant && isCurrentlyBroadcastingLive) {
      setErrorMessage('A broadcast is currently live on air. Please wait 30 seconds or choose a scheduled slot.');
      return;
    }

    setErrorMessage(null);
    setSelectedSlotTime(slot.timeISO);
    setSelectedSlotLabel(slot.label);
    setActiveTab('compose');
  };

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedMsg = message.trim();
    if (!trimmedMsg) {
      setErrorMessage('Please enter an announcement message.');
      return;
    }

    // Strict Derogatory and Profanity Content Validation
    const validation = validateLoudspeakerContent(trimmedMsg);
    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Derogatory content detected. Please keep announcements respectful.');
      return;
    }

    // Verify slot is not already reserved
    if (selectedSlotTime !== 'instant') {
      const isSlotTaken = (loudspeakerBookings || []).some(
        (b) =>
          b.status !== 'cancelled' &&
          b.status !== 'completed' &&
          b.scheduled_at === selectedSlotTime
      );
      if (isSlotTaken) {
        setErrorMessage('This time slot has already been reserved by another user. Please choose an available slot.');
        return;
      }
    } else if (isCurrentlyBroadcastingLive) {
      setErrorMessage('Another broadcast is currently transmitting live. Please wait 30 seconds or book a future slot.');
      return;
    }

    bookLoudspeakerSlot({
      user_id: currentUser?.id || 'anon_user_' + Date.now(),
      author_alias: alias.trim() || 'Anonymous Student',
      department,
      message: trimmedMsg,
      theme_color: selectedThemeHex,
      song_title: songTitle.trim() || undefined,
      song_artist: songArtist.trim() || undefined,
      scheduled_at: selectedSlotTime,
      slot_label: cleanSlotLabel(selectedSlotLabel),
      duration_seconds: 30,
    });

    // Reset form
    setMessage('');
    setSongTitle('');
    setSongArtist('');
    setActiveTab('schedule');
  };

  const previewDarkBg = isColorDark(selectedThemeHex);
  const previewInkClass = previewDarkBg ? 'text-white' : 'text-[#2c2e2a]';
  const previewChipClass = previewDarkBg
    ? 'bg-white/15 border-white/25 text-white'
    : 'bg-black/10 border-black/15 text-[#2c2e2a]';

  return (
    <ModalShell
      isOpen={showLoudspeakerModal}
      onClose={() => setShowLoudspeakerModal(false)}
      ariaLabel="Campus Megaphone"
      variant="sheet"
      className="w-full max-w-2xl bg-transparent border-none p-0 max-h-[92dvh] sm:max-h-[88vh] overflow-visible"
    >
      <div
        style={{
          transform: `translateY(${modalDragY}px)`,
          transition: isModalDragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="w-full bg-[var(--surface-card)] border-t sm:border border-[var(--border-hairline)] rounded-t-[20px] sm:rounded-[20px] flex flex-col overflow-hidden text-[var(--text-ink)] max-h-[92dvh] sm:max-h-[88vh] h-[92dvh] sm:h-auto font-sans"
      >
        {/* Mobile Drag Indicator Bar */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="pt-3 pb-1.5 flex flex-col items-center justify-center touch-none cursor-grab active:cursor-grabbing select-none bg-[var(--surface-sandstone)] sm:hidden shrink-0 border-b border-[var(--border-hairline)]"
        >
          <div className="w-12 h-1.5 bg-[var(--border-hairline)] rounded-full" />
        </div>

        {/* Header (also swipeable down on touch) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="p-4 sm:p-6 bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)] flex items-center justify-between touch-none select-none sm:select-auto shrink-0"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[14px] bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] border border-[#701a31]/20 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-medium tracking-tight text-[var(--text-ink)] leading-snug">
                Campus Megaphone
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 font-normal">
                Broadcast announcements live to all active chatrooms in real time.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowLoudspeakerModal(false)}
            className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Broadcast Ticker Banner (if currently active) */}
        {activeLoudspeaker && (
          <div className="bg-[#701a31] text-white px-5 py-2.5 border-b border-[#501323] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 text-xs font-normal truncate">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ff705d] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#ff705d]"></span>
              </span>
              <span className="font-medium text-[#f5e211] text-[11px] uppercase tracking-wider">Live On Air:</span>
              <span className="truncate opacity-95">"{activeLoudspeaker.message}" — @{activeLoudspeaker.author_alias}</span>
            </div>
            <span className="text-[10px] font-medium bg-white/15 px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0">
              Active Broadcast
            </span>
          </div>
        )}

        {/* Segmented Pill Tabs */}
        <div className="px-4 sm:px-5 pt-3 sm:pt-4 shrink-0">
          <div className="p-1 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-full grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`py-2 px-3 text-xs font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'schedule'
                  ? 'bg-[#8ed462] text-[#2c2e2a]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Schedule</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('compose')}
              className={`py-2 px-3 text-xs font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'compose'
                  ? 'bg-[#8ed462] text-[#2c2e2a]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Compose</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('my_bookings')}
              className={`py-2 px-3 text-xs font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'my_bookings'
                  ? 'bg-[#8ed462] text-[#2c2e2a]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Reservations</span>
              {myBookings.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#701a31] text-white text-[10px] font-medium flex items-center justify-center">
                  {myBookings.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Tab 1: Timetable Schedule */}
        {activeTab === 'schedule' && (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* Heads-up & Community Standards Notice */}
            <div className="p-3.5 sm:p-4 bg-[#f5e211]/15 border border-[#d4be0e]/40 rounded-[16px] flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-[var(--accent-maroon-ink)] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-medium text-[var(--text-ink)]">
                  Campus Broadcast Guidelines &amp; Conduct
                </p>
                <p className="text-[var(--text-muted)] mt-0.5 leading-relaxed font-normal">
                  Broadcasts transmit live to all active chatrooms. Derogatory remarks, hate speech, harassment, vulgarity, or sexually explicit content are strictly prohibited and will result in an immediate permanent account ban.
                </p>
              </div>
            </div>

            {/* Instant Broadcast Hero Card */}
            <div className="p-4 sm:p-5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#f5e211] text-[#2c2e2a] border border-[#d4be0e] flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-medium text-[var(--text-ink)]">
                      Instant Broadcast
                    </h3>
                    {isCurrentlyBroadcastingLive ? (
                      <span className="text-[10px] font-medium uppercase px-2 py-0.5 rounded-full bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border border-[var(--color-danger-border)]">
                        On Air (Occupied)
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium uppercase px-2 py-0.5 rounded-full bg-[#8ed462]/20 text-[var(--text-ink)] border border-[#8ed462]/40">
                        Available Now
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed font-normal">
                    {isCurrentlyBroadcastingLive
                      ? 'Another broadcast is currently on air. Wait 30 seconds or reserve an upcoming time slot.'
                      : 'Transmit your message immediately across all active chatrooms with zero delay.'}
                  </p>
                </div>
              </div>

              {isCurrentlyBroadcastingLive ? (
                <button
                  type="button"
                  disabled
                  className="px-4 py-2.5 bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] font-medium text-xs rounded-full cursor-not-allowed pointer-events-none shrink-0"
                >
                  In Use (Wait 30s)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSelectSlot({ timeISO: 'instant', label: 'Instant Broadcast', isInstant: true })}
                  className="btn-pill-grass px-4 py-2.5 text-xs cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                >
                  <span>Broadcast Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Slots Grid */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Time Slot Schedule
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Reserved slots are disabled
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {timeSlots.map((slot) => {
                  const existingBooking = (loudspeakerBookings || []).find(
                    (b) =>
                      b.status !== 'cancelled' &&
                      b.status !== 'completed' &&
                      (b.scheduled_at === slot.timeISO ||
                        (slot.isInstant && b.status === 'live'))
                  );

                  const isMyBooking =
                    existingBooking &&
                    currentUser &&
                    (existingBooking.user_id === currentUser.id ||
                      existingBooking.author_alias === currentUser.username);

                  const isBooked = Boolean(existingBooking);

                  return (
                    <div
                      key={slot.id}
                      className={`p-3.5 rounded-[16px] border transition-colors flex flex-col justify-between gap-3 ${
                        isBooked
                          ? 'bg-[var(--surface-sandstone)] border-[var(--border-hairline)] opacity-70'
                          : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-[10px] flex items-center justify-center border ${
                              isBooked
                                ? 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                                : slot.isInstant
                                ? 'bg-[#f5e211]/20 text-[var(--text-ink)] border-[#d4be0e]/40'
                                : 'bg-[#2ba0ff]/15 text-[var(--text-ink)] border-[#2ba0ff]/35'
                            }`}
                          >
                            {isBooked ? (
                              <Lock className="w-4 h-4" />
                            ) : slot.isInstant ? (
                              <Zap className="w-4 h-4" />
                            ) : (
                              <Clock className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-[var(--text-ink)]">
                              {slot.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              30s duration
                            </p>
                          </div>
                        </div>

                        {/* Status Chip */}
                        {isBooked ? (
                          <span
                            className={`text-[10px] font-medium uppercase px-2.5 py-0.5 rounded-full border ${
                              isMyBooking
                                ? 'bg-[#2ba0ff]/15 text-[var(--text-ink)] border-[#2ba0ff]/35'
                                : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                            }`}
                          >
                            {isMyBooking ? 'Your Slot' : 'Reserved'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium uppercase px-2.5 py-0.5 rounded-full bg-[#8ed462]/20 text-[var(--text-ink)] border border-[#8ed462]/40">
                            Available
                          </span>
                        )}
                      </div>

                      {/* Info / Action */}
                      <div className="pt-2 flex items-center justify-between border-t border-[var(--border-hairline)] text-xs">
                        {isBooked ? (
                          <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[170px]">
                            {existingBooking?.author_alias} ({existingBooking?.department})
                          </p>
                        ) : (
                          <p className="text-[11px] text-[var(--text-muted)] font-normal">
                            Ready to reserve
                          </p>
                        )}

                        {isBooked ? (
                          <button
                            type="button"
                            disabled
                            className="px-3 py-1 bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] text-xs font-medium rounded-full cursor-not-allowed pointer-events-none"
                          >
                            Reserved
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectSlot(slot)}
                            className="btn-pill-grass px-3.5 py-1 text-xs cursor-pointer"
                          >
                            Select
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Composer & Live Preview */}
        {activeTab === 'compose' && (
          <form onSubmit={handleBookSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* Conduct & Content Warning Banner */}
            <div className="p-3 bg-[#f5e211]/15 border border-[#d4be0e]/40 rounded-[14px] flex items-start gap-2.5 text-xs text-[var(--text-ink)]">
              <ShieldAlert className="w-4 h-4 shrink-0 text-[var(--accent-maroon-ink)] mt-0.5" />
              <div>
                <p className="font-medium">Content Conduct Requirement</p>
                <p className="text-[var(--text-muted)] mt-0.5 leading-relaxed font-normal">
                  Derogatory remarks, hate speech, harassment, profanity, and explicit content are strictly prohibited. Violations will result in an immediate permanent ban.
                </p>
              </div>
            </div>

            {/* Slot Mode Selector */}
            <div className="p-3.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-medium tracking-wider text-[var(--text-muted)]">
                  Broadcast Timing
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="text-xs font-medium text-[var(--accent-maroon-ink)] hover:underline cursor-pointer flex items-center gap-1"
                >
                  <span>View All Slots</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSlotTime('instant');
                    setSelectedSlotLabel('Instant Broadcast');
                  }}
                  className={`p-2.5 rounded-full border text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    selectedSlotTime === 'instant'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
                      : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Instant</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className={`p-2.5 rounded-full border text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    selectedSlotTime !== 'instant'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
                      : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="truncate">{selectedSlotTime !== 'instant' ? cleanSlotLabel(selectedSlotLabel) : 'Scheduled Slot'}</span>
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-[14px] flex items-center gap-2.5 text-[var(--color-danger-ink)] text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Announcement Message Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[var(--text-ink)]">
                  Announcement Message
                </label>
                <span
                  className={`text-[11px] font-medium ${
                    message.length > 130 ? 'text-[var(--color-danger-ink)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {message.length}/140
                </span>
              </div>
              <textarea
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Type your announcement message to the campus..."
                rows={3}
                maxLength={140}
                className={`ui-input w-full p-3 rounded-[16px] text-xs sm:text-sm font-normal resize-none ${
                  !contentValidation.isValid
                    ? 'border-[var(--color-danger-border)] bg-[var(--color-danger-bg)]'
                    : ''
                }`}
              />

              {/* Direct Content Moderation Indicator */}
              {!contentValidation.isValid ? (
                <div className="mt-1.5 p-2.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-[12px] flex items-center gap-2 text-[var(--color-danger-ink)] text-xs font-medium">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{contentValidation.error}</span>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Direct announcements are transmitted live across all campus chatrooms for 30 seconds.
                </p>
              )}
            </div>

            {/* Department & Author Alias */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-ink)] mb-1.5">
                  Pseudonym / Alias
                </label>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Anonymous Student"
                  maxLength={25}
                  className="ui-input w-full p-2.5 text-xs font-normal"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-ink)] mb-1.5">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as DepartmentType)}
                  className="ui-input w-full p-2.5 text-xs font-normal cursor-pointer"
                >
                  {CU_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Accent Theme Picker */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-ink)] mb-2">
                Banner Color Theme
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {THEME_OPTIONS.map((theme) => {
                  const isSelected = selectedThemeHex === theme.hex;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setSelectedThemeHex(theme.hex)}
                      style={{ backgroundColor: theme.hex, color: theme.textHex }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-opacity cursor-pointer flex items-center gap-1.5 border ${
                        isSelected
                          ? 'border-[var(--text-ink)] ring-1 ring-[var(--text-ink)]'
                          : 'border-[var(--border-hairline)] opacity-85 hover:opacity-100'
                      }`}
                    >
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{theme.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Interactive Preview Card */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Live Chatroom Preview</span>
              </div>

              <div
                style={{ backgroundColor: selectedThemeHex }}
                className={`p-4 rounded-[20px] border border-[var(--border-hairline)] ${previewInkClass} transition-colors duration-300`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-medium tracking-wider uppercase px-2.5 py-0.5 rounded-full border ${previewChipClass}`}>
                      LIVE
                    </span>
                    <span className="text-xs font-medium opacity-90 truncate max-w-[130px]">
                      {department}
                    </span>
                  </div>
                  <span className={`text-[10px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${previewChipClass}`}>
                    00:30
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-medium leading-snug">
                  {message.trim() || 'Your broadcast message preview will appear right here in real time...'}
                </p>

                <div className="mt-2.5 pt-2 border-t border-current/20 flex items-center justify-between text-[11px]">
                  <span className="font-normal opacity-90">Broadcasted by @{alias || 'Anonymous Student'}</span>
                  {songTitle && (
                    <span className={`inline-flex items-center gap-1 font-normal px-2 py-0.5 rounded-full border ${previewChipClass}`}>
                      <Music className="w-3 h-3" />
                      {songTitle} {songArtist ? `• ${songArtist}` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={!contentValidation.isValid || !message.trim()}
                className={`w-full py-3.5 px-5 font-medium text-sm sm:text-base rounded-full transition-colors flex items-center justify-center gap-2 ${
                  !contentValidation.isValid || !message.trim()
                    ? 'bg-[var(--surface-sandstone)] text-[var(--text-muted)] border border-[var(--border-hairline)] cursor-not-allowed opacity-60'
                    : 'btn-pill-grass cursor-pointer'
                }`}
              >
                {selectedSlotTime === 'instant' ? (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>Broadcast Live Now</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Confirm Reservation</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: My Reservations */}
        {activeTab === 'my_bookings' && (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
            {myBookings.length === 0 ? (
              <div className="py-14 text-center flex flex-col items-center justify-center gap-2.5 text-[var(--text-muted)]">
                <div className="w-12 h-12 rounded-[16px] bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)]">
                  <Clock className="w-6 h-6 stroke-[1.5]" />
                </div>
                <p className="text-sm font-medium text-[var(--text-ink)]">No active reservations</p>
                <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
                  Select a time slot from the schedule tab to reserve a campus-wide broadcast.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="btn-pill-grass mt-2 px-5 py-2 text-xs cursor-pointer"
                >
                  Browse Schedule
                </button>
              </div>
            ) : (
              myBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        style={{ backgroundColor: b.theme_color || '#701a31' }}
                        className="w-2.5 h-2.5 rounded-full"
                      />
                      <span className="text-xs font-medium text-[var(--text-ink)]">
                        {cleanSlotLabel(b.slot_label)}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-medium uppercase px-2.5 py-0.5 rounded-full border ${
                        b.status === 'live'
                          ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)]'
                          : b.status === 'scheduled'
                          ? 'bg-[#f5e211]/20 text-[var(--text-ink)] border-[#d4be0e]/40'
                          : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {b.status === 'live' ? 'Live Now' : b.status}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-normal text-[var(--text-ink)]">
                    "{b.message}"
                  </p>

                  <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Department: {b.department}
                    </span>

                    {b.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => cancelLoudspeakerBooking(b.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-danger-ink)] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
