'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { flushSync } from 'react-dom';
import { useChatStore } from '../lib/store/useChatStore';
import { Navbar } from '../components/Navbar';
import { CoinMascot } from '../components/CoinMascot';
import { LoudspeakerLiveBanner } from '../components/LoudspeakerLiveBanner';
import { HeroPaperCutScene, CommunityPaperCutScene, FacebookIcon } from '../components/PaperCutArt';
import { TocPromoVideoModal, type TocPromoVideoModalHandle } from '../components/TocPromoVideoModal';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

const ViewFallback = () => (
  <div className="flex-1 flex items-center justify-center py-16 text-xs font-medium text-[var(--text-muted)]">
    Loading…
  </div>
);

const RegistrationModal = dynamic(() => import('../components/RegistrationModal').then((m) => m.RegistrationModal), { loading: ViewFallback });
const MatchmakingScreen = dynamic(() => import('../components/MatchmakingScreen').then((m) => m.MatchmakingScreen), { loading: ViewFallback });
const ChatRoom = dynamic(() => import('../components/ChatRoom').then((m) => m.ChatRoom), { loading: ViewFallback });
const AdminDashboard = dynamic(() => import('../components/AdminDashboard').then((m) => m.AdminDashboard), { loading: ViewFallback });
const FreedomWall = dynamic(() => import('../components/FreedomWall').then((m) => m.FreedomWall), { loading: ViewFallback });
const PostNotePage = dynamic(() => import('../components/PostNotePage').then((m) => m.PostNotePage), { loading: ViewFallback });
const MusicWall = dynamic(() => import('../components/MusicWall').then((m) => m.MusicWall), { loading: ViewFallback });
const BannedScreen = dynamic(() => import('../components/BannedScreen').then((m) => m.BannedScreen), { loading: ViewFallback });
const PrivacyPolicy = dynamic(() => import('../components/PrivacyPolicy').then((m) => m.PrivacyPolicy), { loading: ViewFallback });
const TermsOfConduct = dynamic(() => import('../components/TermsOfConduct').then((m) => m.TermsOfConduct), { loading: ViewFallback });
const BlockedUsersPage = dynamic(() => import('../components/BlockedUsersPage').then((m) => m.BlockedUsersPage), { loading: ViewFallback });
const MidtermSzn = dynamic(() => import('../components/MidtermSzn').then((m) => m.MidtermSzn), { loading: ViewFallback });
const KeptConnectionsPage = dynamic(() => import('../components/KeptConnectionsPage').then((m) => m.KeptConnectionsPage), { loading: ViewFallback });
const DedicateSongPage = dynamic(() => import('../components/DedicateSongPage').then((m) => m.DedicateSongPage), { loading: ViewFallback });
const StreakModal = dynamic(() => import('../components/StreakModal').then((m) => m.StreakModal), { ssr: false });
const LoudspeakerModal = dynamic(() => import('../components/LoudspeakerModal').then((m) => m.LoudspeakerModal), { ssr: false });
import {
  ShieldCheck,
  Users,
  MessageSquare,
  X,
  Radio,
  ExternalLink,
  Music,
  ArrowRight,
} from 'lucide-react';

export default function Home() {
  const {
    currentUser,
    viewState,
    setViewState,
    initSession,
    sendGlobalPresenceHeartbeat,
    queryPartnerPresence,
    isSearching,
    searchingTimeSeconds,
    showQueueTimeoutModal,
    activeRoom,
    partnerLeft,
    actionToast,
    clearToast,
    freedomPosts,
    totalActiveFreedomPostsCount,
    cancelSearch,
    isMatchTransitioning,
    setIsMatchTransitioning,
    streakCount,
    showStreakCelebrationModal,
    setShowStreakCelebrationModal,
    checkAndTriggerStreak,
  } = useChatStore();

  const [transitionPhase, setTransitionPhase] = React.useState<'idle' | 'in' | 'out'>('idle');
  const dotLottieRef = React.useRef<any>(null);

  const approvedLoadedNotesCount = React.useMemo(
    () =>
      (freedomPosts || []).filter(
        (p) => (!p.dedicated_to || p.message) && p.status !== 'pending' && p.status !== 'rejected'
      ).length,
    [freedomPosts]
  );
  const displayFreedomWallCount = Math.max(approvedLoadedNotesCount, totalActiveFreedomPostsCount);

  const isMatchmakingTimedOut = showQueueTimeoutModal || (viewState === 'queue' && !isSearching && searchingTimeSeconds >= 35);
  const shouldHideNavAndFooter = viewState === 'chat' || (viewState === 'queue' && isSearching) || isMatchmakingTimedOut || viewState === 'midterm_szn' || transitionPhase !== 'idle';

  React.useEffect(() => {
    if (viewState === 'kept_connections') {
      setViewState('landing');
    }
  }, [viewState, setViewState]);

  const [hasAcceptedToc, setHasAcceptedToc] = React.useState<boolean | null>(null);
  const [showTocPromoModal, setShowTocPromoModal] = React.useState(false);
  const promoModalRef = React.useRef<TocPromoVideoModalHandle | null>(null);
  const pendingStreakAfterPromoRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const accepted =
        localStorage.getItem('capitalk_toc_accepted_v1') === 'true' ||
        sessionStorage.getItem('capitalk_toc_accepted_session') === 'true';
      setHasAcceptedToc(accepted);
      if (accepted) {
        checkAndTriggerStreak();
      }
    }
  }, [checkAndTriggerStreak]);

  const handleAcceptToc = () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('capitalk_toc_accepted_v1', 'true');
        sessionStorage.setItem('capitalk_toc_accepted_session', 'true');
      } catch (e) {}
    }
    pendingStreakAfterPromoRef.current = true;
    flushSync(() => {
      setHasAcceptedToc(true);
      setShowTocPromoModal(true);
      if (viewState === 'terms') {
        setViewState('landing');
      }
    });
    promoModalRef.current?.playFromGesture();
  };

  const handleCloseTocPromo = React.useCallback(() => {
    setShowTocPromoModal(false);
    if (pendingStreakAfterPromoRef.current) {
      pendingStreakAfterPromoRef.current = false;
      checkAndTriggerStreak(true);
    }
  }, [checkAndTriggerStreak]);

  // Match Preloader Transition Trigger (green_splash_transition.lottie)
  React.useEffect(() => {
    if (isMatchTransitioning) {
      if (dotLottieRef.current) {
        try {
          dotLottieRef.current.stop();
          dotLottieRef.current.play();
        } catch (e) {}
      }
      setTransitionPhase('in');

      const timer1 = setTimeout(() => {
        setTransitionPhase('out');
      }, 1000);

      const timer2 = setTimeout(() => {
        setTransitionPhase('idle');
        setIsMatchTransitioning(false);
      }, 1350);

      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    }
  }, [isMatchTransitioning, setIsMatchTransitioning]);

  React.useEffect(() => {
    if (actionToast) {
      const timer = setTimeout(() => {
        clearToast();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [actionToast, clearToast]);

  React.useEffect(() => {
    initSession();
    sendGlobalPresenceHeartbeat();
    queryPartnerPresence();
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('capitalk_theme');
        const isDark = saved !== null
          ? saved === '1'
          : (useChatStore.getState().themeMode === 1);
        const targetMode = isDark ? 1 : 0;
        if (isDark) {
          document.documentElement.classList.add('dark');
          document.documentElement.setAttribute('data-theme', 'dark');
        } else {
          document.documentElement.classList.remove('dark');
          document.documentElement.setAttribute('data-theme', 'light');
        }
        if (useChatStore.getState().themeMode !== targetMode) {
          useChatStore.setState({ themeMode: targetMode });
        }
      } catch (e) {}
    }
  }, [initSession, sendGlobalPresenceHeartbeat, queryPartnerPresence]);

  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSearching || (activeRoom && !partnerLeft)) {
        e.preventDefault();
        e.returnValue = 'You are currently searching for or chatting with a student. Are you sure you want to reload?';
        return e.returnValue;
      }
    };

    const handleUnload = () => {
      const store = useChatStore.getState();
      if (store.currentUser && store.isSearching) {
        store.cancelSearch();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [isSearching, activeRoom, partnerLeft]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const currentView = useChatStore.getState().viewState;
    try {
      window.history.replaceState({ viewState: currentView, isAppRoot: true }, '', window.location.pathname);
    } catch (e) {}

    const handlePopState = (e: PopStateEvent) => {
      const store = useChatStore.getState();
      const targetView = e.state?.viewState;

      if (store.viewState === 'chat' && store.activeRoom && !store.partnerLeft) {
        const confirmLeave = window.confirm('Are you sure you want to leave the active chat?');
        if (!confirmLeave) {
          try {
            window.history.pushState({ viewState: 'chat' }, '', window.location.pathname);
          } catch (err) {}
          return;
        }
        store.leaveRoom();
      }

      if (targetView) {
        store.setViewState(targetView, false);
        store.popViewHistory();
      } else {
        if (store.viewHistory.length > 0) {
          store.goBack();
        } else if (store.viewState !== 'landing') {
          store.setViewState('landing', false);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  if (viewState === 'ceased') {
    return <BannedScreen />;
  }

  if (hasAcceptedToc === false && viewState !== 'privacy') {
    return <TermsOfConduct onAccept={handleAcceptToc} />;
  }

  return (
    <div
      className={`flex flex-col bg-[var(--surface-canvas)] text-[var(--text-ink)] transition-colors duration-200 ${
        viewState === 'chat' || viewState === 'kept_connections' ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* ── Preloaded Fullscreen Splash Transition Overlay ── */}
      <div
        className={`fixed inset-0 z-[9999] bg-[var(--surface-canvas)] flex items-center justify-center overflow-hidden select-none ${
          transitionPhase === 'in'
            ? 'opacity-100 pointer-events-auto'
            : transitionPhase === 'out'
            ? 'opacity-0 pointer-events-none transition-opacity duration-300 ease-out'
            : 'opacity-0 pointer-events-none'
        }`}
        style={{
          visibility: transitionPhase === 'idle' ? 'hidden' : 'visible',
        }}
      >
        <DotLottieReact
          src="/animated-assets/green_splash_transition.lottie"
          autoplay={false}
          loop={false}
          dotLottieRefCallback={(ref: any) => {
            dotLottieRef.current = ref;
          }}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Floating Action Toast Notification */}
      {actionToast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm w-[calc(100%-2rem)] animate-in fade-in slide-in-from-top-3 duration-200">
          <div
            className={`px-4 py-3 rounded-[20px] border flex items-center justify-between gap-3 text-xs font-medium ${
              actionToast.type === 'error' || actionToast.type === 'ban'
                ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)]'
                : actionToast.type === 'block' || actionToast.type === 'report'
                ? 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)]'
                : 'bg-[var(--color-sunshine-pop)] text-[#2c2e2a] border-[#2c2e2a]/20'
            }`}
          >
            <span>{actionToast.message}</span>
            <button onClick={clearToast} className="p-1 rounded-full hover:opacity-75 shrink-0 cursor-pointer" aria-label="Dismiss notification">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Campus Loudspeaker Live Banner */}
      {viewState !== 'chat' && <LoudspeakerLiveBanner />}

      {/* Floating Active Matchmaking Status Bar */}
      {isSearching && viewState !== 'queue' && viewState !== 'chat' && (
        <aside
          aria-label="Active Matchmaking Status"
          onClick={() => setViewState('queue')}
          className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-[var(--surface-card)] text-[var(--text-ink)] px-4 py-3 rounded-[20px] border border-[var(--border-hairline)] flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-grass)] animate-ping shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium truncate flex items-center gap-1.5">
                <span>Looking for match...</span>
                <span className="text-[var(--accent-maroon-ink)] font-mono text-[11px]">
                  {Math.floor(searchingTimeSeconds / 60).toString().padStart(2, '0')}:{(searchingTimeSeconds % 60).toString().padStart(2, '0')}
                </span>
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                Tap to open queue screen
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-3 py-1 bg-[var(--accent-grass)] text-[#2c2e2a] text-xs font-medium rounded-full">
              Open
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                cancelSearch();
              }}
              className="px-3 py-1 bg-[var(--surface-sandstone)] hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-ink)] text-[var(--text-ink)] text-xs font-medium rounded-full transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </aside>
      )}

      {!shouldHideNavAndFooter && <Navbar />}

      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {viewState === 'register' && <RegistrationModal />}
        {viewState === 'queue' && <MatchmakingScreen />}
        {viewState === 'chat' && <ChatRoom />}
        {viewState === 'admin' && <AdminDashboard />}
        {viewState === 'freedom_wall' && <FreedomWall />}
        {viewState === 'add_note' && <PostNotePage />}
        {viewState === 'music_wall' && <MusicWall />}
        {viewState === 'dedicate_song' && <DedicateSongPage />}
        {viewState === 'privacy' && <PrivacyPolicy />}
        {viewState === 'terms' && <TermsOfConduct onAccept={handleAcceptToc} isStandaloneView={true} />}
        {viewState === 'blocked_users' && <BlockedUsersPage />}
        {viewState === 'midterm_szn' && <MidtermSzn />}
        {viewState === 'kept_connections' && <KeptConnectionsPage />}

        {viewState === 'landing' && (
          <div className="w-full text-[var(--text-ink)] font-sans transition-colors duration-200">
            {/* ── ABOVE-THE-FOLD EDITORIAL HERO + RETENTION TRIGGERS ───────── */}
            <section className="pt-6 sm:pt-10 pb-8 sm:pb-12 px-4 sm:px-6 max-w-[1200px] mx-auto">
              <div className="text-center max-w-4xl mx-auto space-y-5 sm:space-y-7">
                <h1 className="display-hero">
                  Talk across colleges.
                </h1>

                <p className="text-[15px] sm:text-[18px] leading-[1.5] text-[var(--text-muted)] max-w-xl mx-auto font-normal">
                  Anonymous 1-on-1 chat, confessions, and song dedications built for Capitol University students.
                </p>

                {/* Ghost Primary CTA with Embedded Sky Pop Circle Indicator */}
                <div className="flex flex-col items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setViewState(currentUser ? 'queue' : 'register')}
                    className="btn-pill-ghost pl-6 pr-2.5 py-2.5 text-[15px]"
                  >
                    <span>Start Matching</span>
                    <span className="w-8 h-8 rounded-full bg-[var(--color-sky-pop)] text-[#2c2e2a] flex items-center justify-center shrink-0">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewState('privacy')}
                    className="text-xs text-[var(--text-muted)] border-b border-[#80827f] hover:text-[var(--text-ink)] transition-colors cursor-pointer pb-0.5"
                  >
                    No student IDs or logins • Read Privacy Guarantee
                  </button>
                </div>

                {/* 3 Uniform Quick-Jump Retention Cards (20px radius on 360px mobile; 50px on sm+) */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-2xl mx-auto w-full pt-2">
                  <button
                    type="button"
                    onClick={() => setViewState(currentUser ? 'queue' : 'register')}
                    className="relative p-3 sm:p-5 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] sm:rounded-[50px] flex flex-col items-center gap-2 transition-colors text-center cursor-pointer"
                  >
                    <span className="absolute top-3 right-3 sm:top-4 sm:right-5 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent-grass)] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--accent-grass)]" />
                    </span>
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-grass)] text-[#2c2e2a] flex items-center justify-center">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 w-full">
                      <span className="block text-[11px] sm:text-[15px] font-medium text-[var(--text-ink)] leading-snug">
                        1-on-1 Chat
                      </span>
                      <span className="inline-block text-[10px] sm:text-[11px] text-[var(--color-success-ink)] font-normal mt-0.5">
                        Live Match
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewState('freedom_wall')}
                    className="relative p-2.5 sm:p-5 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] sm:rounded-[50px] flex flex-col items-center gap-2 transition-colors text-center cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--color-sunshine-pop)] text-[#2c2e2a] flex items-center justify-center">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 w-full">
                      <span className="block text-[11px] sm:text-[15px] font-medium text-[var(--text-ink)] leading-snug">
                        Freedom Wall
                      </span>
                      <span className="inline-block text-[10px] sm:text-[11px] text-[var(--accent-maroon-ink)] font-normal mt-0.5">
                        {displayFreedomWallCount > 0 ? `${displayFreedomWallCount} Notes` : 'Campus Notes'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewState('music_wall')}
                    className="relative p-2.5 sm:p-5 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] sm:rounded-[50px] flex flex-col items-center gap-2 transition-colors text-center cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--color-coral-pop)] text-[#2c2e2a] flex items-center justify-center">
                      <Music className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 w-full">
                      <span className="block text-[11px] sm:text-[15px] font-medium text-[var(--text-ink)] leading-snug">
                        Music Wall
                      </span>
                      <span className="inline-block text-[10px] sm:text-[11px] text-[var(--text-muted)] font-normal mt-0.5">
                        Dedications
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Paper-Cut Character Art Sitting Directly on Cream Canvas */}
              <div className="mt-8 sm:mt-12">
                <HeroPaperCutScene />
              </div>
            </section>

            {/* ── FEATURES SECTION ──────────────────────────────────────────── */}
            <section id="features" className="py-14 sm:py-20 px-4 sm:px-6 max-w-[1200px] mx-auto border-t border-[var(--border-hairline)]">
              <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14 space-y-3">
                <span className="bg-[var(--accent-grass)] text-[#2c2e2a] text-xs font-medium px-3.5 py-1 rounded-[10px] inline-block">
                  Capitol University
                </span>
                <h2 className="text-[30px] sm:text-[53px] leading-[1.15] tracking-heading font-medium text-[var(--text-ink)]">
                  Meet students safely.
                </h2>
                <p className="text-[15px] sm:text-[17px] leading-[1.5] text-[var(--text-muted)]">
                  Discover friendships across campus departments without trading away your real identity.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
                <div className="surface-card p-6 sm:p-7 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bg-[var(--accent-grass)] text-[#2c2e2a] flex items-center justify-center">
                      <Users className="w-5 h-5" />
                    </div>
                    <h3 className="text-[20px] sm:text-[24px] leading-[1.25] font-medium text-[var(--text-ink)]">
                      Department Filters
                    </h3>
                    <p className="text-[15px] leading-[1.5] text-[var(--text-muted)]">
                      Match inside your own college or pair across Computer Studies, Engineering, Nursing, Business, CAS, Maritime, Education, and Criminology.
                    </p>
                  </div>
                </div>

                <div className="surface-card p-6 sm:p-7 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bg-[var(--color-sky-pop)] text-[#2c2e2a] flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <h3 className="text-[20px] sm:text-[24px] leading-[1.25] font-medium text-[var(--text-ink)]">
                      Ephemeral &amp; Anonymous
                    </h3>
                    <p className="text-[15px] leading-[1.5] text-[var(--text-muted)]">
                      Private chats live in temporary memory only and clear when sessions end—zero transcripts, real names, or school portal logins collected.
                    </p>
                  </div>
                </div>

                <div className="surface-card p-6 sm:p-7 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bg-[var(--color-sunshine-pop)] text-[#2c2e2a] flex items-center justify-center">
                      <Radio className="w-5 h-5" />
                    </div>
                    <h3 className="text-[20px] sm:text-[24px] leading-[1.25] font-medium text-[var(--text-ink)]">
                      Freedom &amp; Music Walls
                    </h3>
                    <p className="text-[15px] leading-[1.5] text-[var(--text-muted)]">
                      Share anonymous campus notes, vote on polls, dedicate songs with synced previews, and broadcast messages via Campus Loudspeaker.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ── COMMUNITY SHOWCASE (DESIGN.md Service Card Link Pattern) ─── */}
            <section className="py-10 sm:py-16 px-4 sm:px-6 max-w-[1200px] mx-auto">
              <div className="surface-card p-6 sm:p-10">
                <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
                  <div className="flex-1 space-y-4 text-left">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[var(--surface-sandstone)] text-[var(--text-ink)] font-medium text-xs rounded-[10px]">
                      <FacebookIcon className="w-3.5 h-3.5" />
                      <span>Community Page</span>
                    </span>

                    <h2 className="text-[30px] sm:text-[53px] leading-[1.1] tracking-heading font-medium text-[var(--text-ink)]">
                      Follow CapiTalk updates.
                    </h2>

                    <p className="text-[15px] sm:text-[17px] leading-[1.5] text-[var(--text-muted)] max-w-xl">
                      Catch trending Freedom Wall highlights, campus announcements, and downtime notices on the official community page.
                    </p>

                    <div className="pt-1">
                      <a
                        href="https://www.facebook.com/share/17PF9MvuSC/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-pill-coral pl-5 pr-2.5 py-2.5"
                      >
                        <FacebookIcon className="w-4 h-4" />
                        <span>Visit Facebook Page</span>
                        <span className="w-7 h-7 rounded-full bg-white text-[#2c2e2a] flex items-center justify-center">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </span>
                      </a>
                    </div>
                  </div>

                  <div className="w-full lg:w-[340px] shrink-0 flex justify-center">
                    <CommunityPaperCutScene />
                  </div>
                </div>
              </div>
            </section>

            {/* ── STUDENT DATA GUARANTEE (Sandstone Surface + Maroon CTA) ────── */}
            <section className="py-10 sm:py-16 px-4 sm:px-6 max-w-[1200px] mx-auto">
              <div className="bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[50px] p-6 sm:p-10 text-left flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="max-w-2xl space-y-2">
                  <span className="bg-[var(--accent-maroon-fill)] text-white text-xs font-medium px-3 py-1 rounded-[10px] inline-block">
                    Capitol Student Privacy
                  </span>
                  <h3 className="text-[24px] sm:text-[30px] leading-[1.2] font-medium text-[var(--text-ink)]">
                    Zero Data Harvested &middot; Student-Led
                  </h3>
                  <p className="text-[15px] leading-[1.5] text-[var(--text-ink)]">
                    CapiTalk is an independent project for Capitol University students. No student ID numbers, portal credentials, or personal contact details are collected.
                  </p>
                  <p className="text-xs text-[var(--text-muted)] pt-1">
                    * Independent campus platform; not affiliated with Capitol University administration.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setViewState('privacy')}
                  className="btn-pill-maroon shrink-0 self-start md:self-center"
                >
                  <span>Read Privacy Policy</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>

            {/* ── COMMUNITY GUIDELINES ──────────────────────────────────────── */}
            <section className="py-12 sm:py-16 px-4 sm:px-6 max-w-[1200px] mx-auto border-t border-[var(--border-hairline)]">
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="text-[30px] leading-[1.2] font-medium text-[var(--text-ink)]">
                    Community Guidelines
                  </h2>
                  <p className="text-[15px] text-[var(--text-muted)]">
                    Simple norms that keep conversations welcoming for every student.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="surface-sheet sm:rounded-[50px] p-5 sm:p-6 space-y-1.5">
                    <h4 className="font-medium text-[15px] text-[var(--text-ink)]">Respect Every Peer</h4>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-[1.5]">
                      Bullying, hate speech, and targeted harassment lead to immediate restriction.
                    </p>
                  </div>

                  <div className="surface-sheet sm:rounded-[50px] p-5 sm:p-6 space-y-1.5">
                    <h4 className="font-medium text-[15px] text-[var(--text-ink)]">Protect Your Privacy</h4>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-[1.5]">
                      Never share passwords, personal phone numbers, home addresses, or ID credentials.
                    </p>
                  </div>

                  <div className="surface-sheet sm:rounded-[50px] p-5 sm:p-6 space-y-1.5">
                    <h4 className="font-medium text-[15px] text-[var(--text-ink)]">Clean Wall Content</h4>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-[1.5]">
                      Explicit media, spam links, and abusive submissions are filtered and moderated.
                    </p>
                  </div>

                  <div className="surface-sheet sm:rounded-[50px] p-5 sm:p-6 space-y-1.5">
                    <h4 className="font-medium text-[15px] text-[var(--text-ink)]">Use Report &amp; Block</h4>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-[1.5]">
                      Use top chat tools anytime to flag bad behavior or prevent future re-pairing.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* ── SUNSHINE POP CLOSING FOOTER BAND ─────────────────────────────────── */}
      {!shouldHideNavAndFooter && (
        <footer className="bg-[var(--color-sunshine-pop)] dark:bg-[var(--surface-sandstone)] text-[#2c2e2a] dark:text-[var(--text-ink)] border-t border-[var(--border-hairline)] pt-10 pb-24 sm:py-12 px-4 sm:px-8 mt-auto transition-colors duration-200">
          <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-2.5">
              <CoinMascot size={28} tiltAngle={-6} />
              <span className="font-medium text-[17px]">CapiTalk</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 text-[15px] font-normal">
              <button
                type="button"
                onClick={() => setViewState('landing')}
                className="border-b border-[#2c2e2a] dark:border-[var(--text-ink)] hover:opacity-75 transition-opacity cursor-pointer"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => setViewState('register')}
                className="border-b border-[#2c2e2a] dark:border-[var(--text-ink)] hover:opacity-75 transition-opacity cursor-pointer"
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => setViewState('freedom_wall')}
                className="border-b border-[#2c2e2a] dark:border-[var(--text-ink)] hover:opacity-75 transition-opacity cursor-pointer"
              >
                Freedom Wall
              </button>
              <button
                type="button"
                onClick={() => setViewState('terms')}
                className="border-b border-[#2c2e2a] dark:border-[var(--text-ink)] hover:opacity-75 transition-opacity cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setViewState('privacy')}
                className="border-b border-[#2c2e2a] dark:border-[var(--text-ink)] hover:opacity-75 transition-opacity cursor-pointer"
              >
                Privacy Policy
              </button>
              <a
                href="https://www.facebook.com/share/17PF9MvuSC/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white text-[#2c2e2a] border border-[#2c2e2a]/20 rounded-[50px] text-sm font-medium hover:opacity-90 transition-opacity"
              >
                <FacebookIcon className="w-3.5 h-3.5" />
                <span>Facebook Page</span>
              </a>
            </div>
          </div>
        </footer>
      )}

      <TocPromoVideoModal
        ref={promoModalRef}
        isOpen={showTocPromoModal}
        onClose={handleCloseTocPromo}
      />

      {showStreakCelebrationModal && (
        <StreakModal
          isOpen={showStreakCelebrationModal}
          onClose={() => setShowStreakCelebrationModal(false)}
          streakCount={streakCount}
        />
      )}

      <LoudspeakerModal />
    </div>
  );
}
