'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { MATCHMAKING_TIPS, CU_DEPARTMENTS, DepartmentType } from '../lib/constants';
import { QueueFilter } from '../lib/types';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { ModalShell } from './ModalShell';
import {
  X,
  Check,
  Target,
  HelpCircle,
  Globe,
  GraduationCap,
  Shuffle,
  Laptop,
  Cog,
  HeartPulse,
  Microscope,
  Briefcase,
  BookOpen,
  Shield,
  Palette,
  Anchor,
  Building2,
} from 'lucide-react';

const getDepartmentIcon = (dept: DepartmentType, className = 'w-4 h-4') => {
  switch (dept) {
    case 'College of Computer Studies':
      return <Laptop className={className} />;
    case 'College of Engineering':
      return <Cog className={className} />;
    case 'College of Nursing':
      return <HeartPulse className={className} />;
    case 'College of Medical Technology':
      return <Microscope className={className} />;
    case 'College of Business Administration':
      return <Briefcase className={className} />;
    case 'College of Education':
      return <BookOpen className={className} />;
    case 'College of Criminology':
      return <Shield className={className} />;
    case 'College of Arts and Sciences':
      return <Palette className={className} />;
    case 'College of Maritime Education':
      return <Anchor className={className} />;
    case 'Senior High School':
      return <GraduationCap className={className} />;
    default:
      return <Building2 className={className} />;
  }
};

const getPreferenceIconElement = (filter: QueueFilter, className = 'w-4 h-4') => {
  if (filter === 'anyone') return <Globe className={className} />;
  if (filter === 'same') return <GraduationCap className={className} />;
  if (filter === 'different') return <Shuffle className={className} />;
  return getDepartmentIcon(filter as DepartmentType, className);
};

const getPreferenceTitle = (filter: QueueFilter, myDept?: string) => {
  if (filter === 'anyone') return 'Anyone (Any Department)';
  if (filter === 'same') return `Same Department (${myDept ? myDept.replace('College of ', '') : 'My Dept'})`;
  if (filter === 'different') return 'Different Department';
  return filter.replace('College of ', '');
};

const getPreferenceSubtitle = (filter: QueueFilter, myDept?: string) => {
  if (filter === 'anyone') return 'Open to all students';
  if (filter === 'same') return `Match within ${myDept ? myDept.replace('College of ', '') : 'your college'}`;
  if (filter === 'different') return `Match outside ${myDept ? myDept.replace('College of ', '') : 'your college'}`;
  return 'Match with this college';
};

export const MatchmakingScreen: React.FC = () => {
  const {
    currentUser,
    isSearching,
    searchingTimeSeconds,
    searchStartedAtMs,
    queueFilter,
    setQueueFilter,
    startSearch,
    cancelSearch,
    setViewState,
    showQueueTimeoutModal,
    setShowQueueTimeoutModal,
  } = useChatStore();

  const [tipIndex, setTipIndex] = useState(0);
  const [showPreferenceModal, setShowPreferenceModal] = useState(false);
  const preloaderLabelId = useId();
  const isFallbackReady = searchingTimeSeconds >= 3;
  const preloaderDelayMs = useMemo(() => {
    if (!isSearching || !searchStartedAtMs) return 0;
    return Math.max(0, Date.now() - searchStartedAtMs);
  }, [isSearching, searchStartedAtMs]);

  useEffect(() => {
    const tipInterval = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % MATCHMAKING_TIPS.length);
    }, 4500);
    return () => clearInterval(tipInterval);
  }, []);

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleSelectPreference = (filter: QueueFilter) => {
    setQueueFilter(filter);
    setShowPreferenceModal(false);
  };

  const isTimedOut = showQueueTimeoutModal || (!isSearching && searchingTimeSeconds >= 35);

  // ═══════════════════════════════════════════════════════════════════════════
  // STATE 1: TIMEOUT / NOBODY ONLINE
  // ═══════════════════════════════════════════════════════════════════════════
  if (isTimedOut) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-4 text-center max-w-sm mx-auto animate-in fade-in duration-300 font-sans text-[var(--text-ink)]">
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
          <div className="absolute inset-2 sm:inset-3 rounded-full bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] pointer-events-none" />
          <DotLottieReact
            src="/animated-assets/nobodyOnline.lottie"
            loop={true}
            autoplay={true}
            className="w-full h-full relative z-10"
          />
        </div>

        <h2 className="text-lg font-medium text-[var(--text-ink)] mt-2">
          No Match Found
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs leading-relaxed">
          No students are currently active in this queue. Try broadening your filter or check back in a few moments.
        </p>

        <div className="mt-5 flex items-center gap-2 w-full justify-center">
          <button
            type="button"
            onClick={() => {
              setShowQueueTimeoutModal(false);
              startSearch();
            }}
            className="btn-pill-grass flex-1 py-2.5 text-xs cursor-pointer"
          >
            Try Again
          </button>

          <button
            type="button"
            onClick={() => {
              setShowQueueTimeoutModal(false);
              setViewState('freedom_wall');
            }}
            className="btn-pill-ghost px-4 py-2.5 text-xs cursor-pointer"
          >
            Campus Wall
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowPreferenceModal(true)}
          className="mt-3 text-xs font-medium text-[var(--accent-maroon-ink)] hover:underline cursor-pointer"
        >
          Change match filter
        </button>

        {renderPreferenceModal()}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STATE 2: SEARCHING / WAITING
  // ═══════════════════════════════════════════════════════════════════════════
  if (isSearching) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-4 text-center max-w-sm mx-auto animate-in fade-in duration-300 font-sans text-[var(--text-ink)]">
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
          <div className="absolute inset-2 sm:inset-3 rounded-full bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] pointer-events-none" />
          <DotLottieReact
            src="/animated-assets/waiting.lottie"
            loop={true}
            autoplay={true}
            className="w-full h-full relative z-10"
          />
        </div>

        <h2 className="text-lg font-medium text-[var(--text-ink)] mt-2">
          Finding a match...
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          {queueFilter === 'anyone'
            ? 'Matching with any student'
            : queueFilter === 'same'
            ? `Matching within ${currentUser?.department.replace('College of ', '') || 'your department'}`
            : queueFilter === 'different'
            ? 'Matching outside your department'
            : `Matching with ${queueFilter.replace('College of ', '')}`}
        </p>

        <span className="mt-2 text-xs font-mono font-medium text-[var(--text-muted)]">
          {formatSeconds(searchingTimeSeconds)}
        </span>

        <div className="w-full max-w-[220px] mt-3 space-y-1.5">
          <progress
            key={searchStartedAtMs ?? 'searching'}
            max={3}
            value={Math.min(searchingTimeSeconds, 3)}
            aria-labelledby={preloaderLabelId}
            aria-valuetext={
              isFallbackReady
                ? '100%, searching all active students'
                : `${Math.min(99, Math.round((searchingTimeSeconds / 3) * 100))}%, finding fresh matches`
            }
            style={{ '--preloader-delay': `-${preloaderDelayMs}ms` } as React.CSSProperties}
            className="matchmaking-preloader w-full block"
          />
          <p id={preloaderLabelId} className="text-[11px] text-[var(--text-muted)]">
            {isFallbackReady ? 'Searching all active students…' : 'Finding fresh matches…'}
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2 w-full max-w-xs">
          <button
            type="button"
            onClick={cancelSearch}
            className="btn-pill-ghost w-full py-2.5 text-xs cursor-pointer"
          >
            Cancel Search
          </button>

          <button
            type="button"
            onClick={() => setViewState('freedom_wall')}
            className="w-full py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-ink)] font-medium transition-colors cursor-pointer"
          >
            Campus Wall
          </button>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STATE 3: CLEAN MODERN MATCHMAKING LOBBY
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="w-full max-w-lg mx-auto py-2 sm:py-6 px-3 sm:px-4 font-sans text-[var(--text-ink)]">
      <div className="bg-[var(--surface-card)] border-y sm:border border-[var(--border-hairline)] sm:rounded-[20px] p-4 sm:p-6 space-y-5">
        {/* User Identity Chip */}
        {currentUser && (
          <div className="flex items-center justify-between gap-3 p-2.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentUser.avatar_url}
                alt={currentUser.username}
                className="w-9 h-9 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-card)] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-xs sm:text-sm text-[var(--text-ink)] truncate">
                    @{currentUser.username}
                  </span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] font-normal">Ready to match</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setViewState('register')}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] px-2.5 py-1 rounded-full hover:bg-[var(--surface-card)] transition-colors shrink-0 cursor-pointer"
            >
              Edit
            </button>
          </div>
        )}

        {/* Match Filter Selector Card */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide flex items-center gap-1">
              <span>Matching with</span>
            </label>
          </div>

          <button
            type="button"
            disabled={isSearching}
            onClick={() => setShowPreferenceModal(true)}
            className="w-full bg-[var(--surface-sandstone)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[16px] p-3 text-left transition-colors flex items-center justify-between gap-2.5 cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-[12px] bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] border border-[#701a31]/20 flex items-center justify-center shrink-0">
                {getPreferenceIconElement(queueFilter, 'w-4 h-4 text-[var(--accent-maroon-ink)]')}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-[var(--text-ink)] truncate">
                  {getPreferenceTitle(queueFilter, currentUser?.department)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-normal truncate">
                  {getPreferenceSubtitle(queueFilter, currentUser?.department)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-medium text-[var(--accent-maroon-ink)] shrink-0">
              <span>Change</span>
            </div>
          </button>
        </div>

        {/* Hero CTA Block */}
        <div className="pt-2 text-center space-y-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-medium text-[var(--text-ink)]">
              Anonymous Matchmaking
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto leading-relaxed">
              Meet fellow Capitolians anonymously in real time.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-1 flex flex-col sm:flex-row items-center gap-2">
            <button
              type="button"
              onClick={startSearch}
              className="btn-pill-grass w-full sm:flex-1 py-3 px-6 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Start Matching</span>
            </button>

            <button
              type="button"
              onClick={() => setViewState('freedom_wall')}
              className="btn-pill-ghost w-full sm:w-auto px-5 py-3 text-xs sm:text-sm cursor-pointer"
            >
              Campus Wall
            </button>
          </div>
        </div>

        {/* Tip Row */}
        <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-center gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
          <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="font-normal truncate">{MATCHMAKING_TIPS[tipIndex]}</span>
        </div>
      </div>

      {/* Match Preference Selection Modal */}
      {renderPreferenceModal()}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // MODAL HELPER: PREFERENCE MODAL
  // ═══════════════════════════════════════════════════════════════════════════
  function renderPreferenceModal() {
    return (
      <ModalShell
        isOpen={showPreferenceModal}
        onClose={() => setShowPreferenceModal(false)}
        ariaLabel="Match Preferences"
        variant="center"
        className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-w-md w-full p-4 sm:p-5 max-h-[85vh] flex flex-col overflow-hidden text-left font-sans text-[var(--text-ink)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[10px] bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] flex items-center justify-center border border-[#701a31]/20">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)]">
                Match Preferences
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] font-normal">Choose who you want to connect with in chat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPreferenceModal(false)}
            className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
            aria-label="Close match preferences"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Preference Options */}
        <div className="overflow-y-auto py-3 space-y-4 custom-scrollbar pr-1 flex-1">
          {/* General Scope */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider block px-1">
              General Scope
            </span>

            {/* Anyone */}
            <button
              type="button"
              onClick={() => handleSelectPreference('anyone')}
              className={`w-full p-2.5 rounded-[14px] border transition-colors flex items-center justify-between text-left cursor-pointer ${
                queueFilter === 'anyone'
                  ? 'bg-[#8ed462]/15 border-[#8ed462] text-[var(--text-ink)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
                  queueFilter === 'anyone' ? 'bg-[#8ed462] text-[#2c2e2a]' : 'bg-[var(--surface-sandstone)] text-[var(--text-muted)]'
                }`}>
                  <Globe className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">Anyone (All Departments)</p>
                  <p className="text-[10px] text-[var(--text-muted)] font-normal">Open to all active students</p>
                </div>
              </div>
              {queueFilter === 'anyone' && <Check className="w-4 h-4 text-[#8ed462] stroke-[2.5]" />}
            </button>

            {/* Same Department */}
            <button
              type="button"
              onClick={() => handleSelectPreference('same')}
              className={`w-full p-2.5 rounded-[14px] border transition-colors flex items-center justify-between text-left cursor-pointer ${
                queueFilter === 'same'
                  ? 'bg-[#8ed462]/15 border-[#8ed462] text-[var(--text-ink)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
                  queueFilter === 'same' ? 'bg-[#8ed462] text-[#2c2e2a]' : 'bg-[var(--surface-sandstone)] text-[var(--text-muted)]'
                }`}>
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">
                    Same Department ({currentUser?.department.replace('College of ', '') || 'My College'})
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] font-normal">Match only within your college</p>
                </div>
              </div>
              {queueFilter === 'same' && <Check className="w-4 h-4 text-[#8ed462] stroke-[2.5]" />}
            </button>

            {/* Different Department */}
            <button
              type="button"
              onClick={() => handleSelectPreference('different')}
              className={`w-full p-2.5 rounded-[14px] border transition-colors flex items-center justify-between text-left cursor-pointer ${
                queueFilter === 'different'
                  ? 'bg-[#8ed462]/15 border-[#8ed462] text-[var(--text-ink)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
                  queueFilter === 'different' ? 'bg-[#8ed462] text-[#2c2e2a]' : 'bg-[var(--surface-sandstone)] text-[var(--text-muted)]'
                }`}>
                  <Shuffle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">Different Department</p>
                  <p className="text-[10px] text-[var(--text-muted)] font-normal">
                    Match outside {currentUser?.department.replace('College of ', '') || 'your college'}
                  </p>
                </div>
              </div>
              {queueFilter === 'different' && <Check className="w-4 h-4 text-[#8ed462] stroke-[2.5]" />}
            </button>
          </div>

          {/* Specific College Section */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider block px-1">
              Filter by College
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CU_DEPARTMENTS.map((dept) => {
                const isSelected = queueFilter === dept;
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => handleSelectPreference(dept)}
                    className={`p-2 rounded-[14px] border transition-colors flex items-center justify-between text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462] font-medium'
                        : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)] font-normal'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ${
                        isSelected ? 'text-[#2c2e2a]' : 'text-[var(--accent-maroon-ink)]'
                      }`}>
                        {getDepartmentIcon(dept, 'w-3.5 h-3.5')}
                      </div>
                      <span className="text-xs truncate">{dept.replace('College of ', '')}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="pt-3 border-t border-[var(--border-hairline)] flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => setShowPreferenceModal(false)}
            className="btn-pill-grass px-5 py-2 text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </ModalShell>
    );
  }
};
