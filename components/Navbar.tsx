import React, { useState, useRef } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { CoinMascot } from './CoinMascot';
import { ModalShell } from './ModalShell';
import { FacebookIcon } from './PaperCutArt';
import { formatRelativeTime } from '../lib/utils/formatRelativeTime';
import {
  UserCheck,
  Bell,
  X,
  Menu,
  UserX,
  Home,
  Search,
  Sparkles,
  UserMinus,
  MessageSquareText,
  Music,
  Sun,
  Moon,
  Megaphone,
  ArrowRight,
  User,
} from 'lucide-react';
import { FeedbackModal } from './FeedbackModal';
import { useOnlineCount } from '../lib/hooks/useOnlineCount';
import { getAvatarForPseudonym } from '../lib/constants';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    viewState,
    setViewState,
    freedomPosts,
    readFreedomPostIds,
    readMusicPostIds,
    markFreedomPostsAsRead,
    markMusicPostsAsRead,
    wallNotifications,
    markWallNotificationsAsRead,
    markSingleNotificationAsRead,
    clearWallNotifications,
    setTargetPostId,
    blockedUserIds,
    keptConnection,
    hasNewConnectionNotif,
    setHasNewConnectionNotif,
    pendingIncomingRequests,
    acceptPendingRequest,
    declinePendingRequest,
    keepPartner,
    removeKeptConnection,
    setActionToast,
    streakCount,
    isStreakTriggeredToday,
    setShowStreakCelebrationModal,
    showLoudspeakerModal,
    setShowLoudspeakerModal,
    activeLoudspeaker,
    themeMode,
    toggleThemeMode,
  } = useChatStore();

  const [mounted, setMounted] = useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const activeUser = mounted ? currentUser : null;
  const isDarkMode = mounted ? themeMode === 1 : false;

  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const onlineCount = useOnlineCount();

  const approvedNotes = React.useMemo(() => {
    return (freedomPosts || []).filter(
      (p) => (!p.dedicated_to || p.message) && (p.status === 'approved' || !p.status || p.is_admin)
    );
  }, [freedomPosts]);

  const approvedSongs = React.useMemo(() => {
    return (freedomPosts || []).filter(
      (p) => (Boolean(p.dedicated_to) || (Boolean(p.song_title) && !p.message)) && (p.status === 'approved' || !p.status || p.is_admin)
    );
  }, [freedomPosts]);

  const readFreedomSet = React.useMemo(() => new Set(readFreedomPostIds || []), [readFreedomPostIds]);
  const readMusicSet = React.useMemo(() => new Set(readMusicPostIds || []), [readMusicPostIds]);

  const unreadFreedomNotesCount = React.useMemo(() => {
    if (!mounted) return 0;
    if (viewState === 'freedom_wall' || viewState === 'add_note') return 0;
    if (readFreedomSet.size === 0 && approvedNotes.length > 0) {
      return Math.min(approvedNotes.length, 3);
    }
    return approvedNotes.filter((p) => !readFreedomSet.has(p.id)).length;
  }, [approvedNotes, readFreedomSet, viewState, mounted]);

  const unreadMusicNotesCount = React.useMemo(() => {
    if (viewState === 'music_wall' || viewState === 'dedicate_song') return 0;
    if (readMusicSet.size === 0 && approvedSongs.length > 0) {
      return Math.min(approvedSongs.length, 3);
    }
    return approvedSongs.filter((p) => !readMusicSet.has(p.id)).length;
  }, [approvedSongs, readMusicSet, viewState]);

  React.useEffect(() => {
    if (viewState === 'freedom_wall' || viewState === 'add_note') {
      markFreedomPostsAsRead();
    } else if (viewState === 'music_wall' || viewState === 'dedicate_song') {
      markMusicPostsAsRead();
    }
  }, [viewState, markFreedomPostsAsRead, markMusicPostsAsRead]);

  const displayNotifications = React.useMemo(() => {
    const seenSignatures = new Set<string>();
    const deduped: typeof wallNotifications = [];

    for (const notif of wallNotifications) {
      if (['friend_add', 'friend_remove', 'friend_request', 'friend_request_pending', 'friend_accept', 'dm'].includes(notif.type)) {
        continue;
      }
      const actor = (notif.actor_username || notif.actor_alias || '').replace(/^@/, '').trim().toLowerCase();
      const postId = (notif.post_id || '').trim();
      const type = notif.type;
      let sigKey = `${type}_${postId}_${actor}`;

      if (type === 'comment') {
        const textSnippet = (notif.comment_text || notif.message_snippet || '').trim().slice(0, 30).toLowerCase();
        sigKey = `comment_${postId}_${actor}_${textSnippet}`;
      }

      const dedupeKey = notif.id ? `id_${notif.id}` : sigKey;
      if (!seenSignatures.has(dedupeKey) && !seenSignatures.has(sigKey)) {
        seenSignatures.add(dedupeKey);
        seenSignatures.add(sigKey);
        deduped.push(notif);
      }
    }

    return deduped;
  }, [wallNotifications]);

  const unreadNotifs = displayNotifications.filter((n) => !n.read);
  const unreadCount = unreadNotifs.length;

  // Secret admin access: tap the logo 5 times within 2 seconds
  const logoTapCount = useRef(0);
  const logoTapTimer = useRef<NodeJS.Timeout | null>(null);
  const handleLogoTap = () => {
    logoTapCount.current += 1;
    if (logoTapTimer.current) clearTimeout(logoTapTimer.current);
    if (logoTapCount.current >= 5) {
      logoTapCount.current = 0;
      setViewState('admin');
      return;
    }
    logoTapTimer.current = setTimeout(() => {
      logoTapCount.current = 0;
    }, 2000);
    if (logoTapCount.current === 1) setViewState('landing');
  };

  if (viewState === 'chat' || viewState === 'kept_connections') {
    return null;
  }

  return (
    <>
      {/* ── Floating Pill Top Navigation Bar ───────────────────────────────── */}
      <header className="w-full px-3 sm:px-6 pt-3 sm:pt-4 sticky top-0 z-40 pointer-events-none">
        <div className="pointer-events-auto max-w-[1200px] mx-auto bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[50px] px-2.5 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-1.5 sm:gap-3 transition-colors duration-200">
          {/* Brand Logo Container & Wordmark */}
          <button
            type="button"
            onClick={handleLogoTap}
            className="flex items-center gap-2 cursor-pointer shrink-0 group text-left"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-[12px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
              <CoinMascot size={22} tiltAngle={-6} />
            </span>
            <span className="hidden sm:inline font-medium text-[15px] sm:text-[17px] tracking-tight text-[var(--text-ink)]">
              CapiTalk
            </span>
          </button>

          {/* Live Online Count Pill */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--color-success-bg)] text-[var(--color-success-ink)] font-medium text-xs rounded-full shrink-0 select-none"
            title={`${onlineCount} active ${onlineCount === 1 ? 'student' : 'students'} online right now`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent-grass)] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--accent-grass)]" />
            </span>
            <span>{onlineCount}</span>
            <span className="hidden lg:inline">{onlineCount === 1 ? 'Student' : 'Students'}</span>
            <span className="hidden sm:inline">Online</span>
          </div>

          {/* Primary Desktop Nav Links */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                markFreedomPostsAsRead();
                setViewState('freedom_wall');
              }}
              className={`text-[15px] font-medium flex items-center gap-1.5 px-3.5 py-1.5 rounded-[50px] transition-colors cursor-pointer ${
                viewState === 'freedom_wall' || viewState === 'add_note'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
              title="Campus Freedom Wall"
            >
              <span>Wall</span>
              {unreadFreedomNotesCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-medium bg-[var(--color-danger-fill)] text-white">
                  {unreadFreedomNotesCount > 9 ? '9+' : unreadFreedomNotesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                markMusicPostsAsRead();
                setViewState('music_wall');
              }}
              className={`text-[15px] font-medium flex items-center gap-1.5 px-3.5 py-1.5 rounded-[50px] transition-colors cursor-pointer ${
                viewState === 'music_wall' || viewState === 'dedicate_song'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
              title="Campus Music Dedications"
            >
              <span>Music</span>
              {unreadMusicNotesCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-medium bg-[var(--color-danger-fill)] text-white">
                  {unreadMusicNotesCount > 9 ? '9+' : unreadMusicNotesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowLoudspeakerModal(true)}
              className={`text-[15px] font-medium flex items-center gap-1.5 px-3.5 py-1.5 rounded-[50px] transition-colors cursor-pointer ${
                activeLoudspeaker
                  ? 'bg-[var(--color-sunshine-pop)] text-[#2c2e2a]'
                  : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
              title="Campus Loudspeaker (PA Broadcast)"
            >
              <Megaphone className="w-4 h-4" />
              <span className="hidden lg:inline">Loudspeaker</span>
              {activeLoudspeaker && (
                <span className="w-2 h-2 rounded-full bg-[var(--color-danger-fill)] animate-ping inline-block" />
              )}
            </button>
          </nav>

          {/* Right Controls: Streak, Bell, Theme Toggle, Profile/Join, Green Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowStreakCelebrationModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] rounded-[50px] transition-colors cursor-pointer select-none"
              title={`Daily Streak: ${streakCount} ${streakCount === 1 ? 'day' : 'days'}`}
            >
              <div className="w-7 h-5 flex items-center justify-center shrink-0 pointer-events-none">
                <DotLottieReact
                  key={`streak-nav-${isStreakTriggeredToday ? 'triggered' : 'untriggered'}-${streakCount}`}
                  src={isStreakTriggeredToday ? '/animated-assets/triggeredStreak.lottie' : '/animated-assets/untriggeredStreak.lottie'}
                  loop
                  autoplay
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-xs font-medium text-[var(--text-ink)]">{streakCount}</span>
            </button>

            {/* Desktop Notification Bell */}
            <button
              type="button"
              onClick={() => setShowNotifPopover(!showNotifPopover)}
              className={`hidden md:inline-flex p-2 rounded-full transition-colors cursor-pointer relative ${
                showNotifPopover
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex rounded-full h-4 min-w-[16px] px-1 bg-[var(--color-danger-fill)] text-[10px] font-medium text-white items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              onClick={(e) => toggleThemeMode(e)}
              suppressHydrationWarning
              className="w-8 h-8 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-[var(--color-sunshine-pop)]" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--text-ink)]" />
              )}
            </button>

            {/* Active Profile Chip (sm+) or Ghost Join CTA */}
            {activeUser ? (
              <button
                type="button"
                onClick={() => setViewState('register')}
                className="hidden sm:inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-sandstone)] rounded-[50px] px-3 py-1.5 text-xs font-medium text-[var(--text-ink)] transition-colors cursor-pointer"
                title="Edit Profile"
              >
                <span className="w-2 h-2 rounded-full bg-[var(--accent-grass)] shrink-0" />
                <span className="truncate max-w-[88px]">{activeUser.username}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setViewState('register')}
                className="hidden md:inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] rounded-[50px] pl-3.5 pr-1.5 py-1 text-[15px] font-medium text-[var(--text-ink)] transition-colors cursor-pointer"
              >
                <span>Join</span>
                <span className="w-6 h-6 rounded-full bg-[var(--color-sky-pop)] text-[#2c2e2a] flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            )}

            {/* Circular Green Menu Toggle Button (DESIGN.md spec) */}
            <button
              type="button"
              onClick={() => setShowMenuDrawer(true)}
              aria-label="Open navigation menu"
              aria-expanded={showMenuDrawer}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--accent-grass)] text-[#2c2e2a] flex items-center justify-center shrink-0 hover:brightness-95 active:scale-95 transition-all cursor-pointer"
              title="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile Floating Pill Bottom Dock ──────────────────────────────── */}
      <nav
        aria-label="Mobile Navigation Bar"
        className="fixed bottom-3 left-3 right-3 z-40 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[50px] px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around md:hidden transition-colors duration-200"
      >
        <button
          type="button"
          onClick={() => {
            setShowNotifPopover(false);
            setViewState('landing');
          }}
          className={`p-2.5 rounded-full transition-colors cursor-pointer ${
            viewState === 'landing' && !showNotifPopover
              ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Home"
        >
          <Home className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowNotifPopover(false);
            setViewState('queue');
          }}
          className={`p-2.5 rounded-full transition-colors cursor-pointer ${
            viewState === 'queue' && !showNotifPopover
              ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Search and Matchmaking"
        >
          <Search className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowNotifPopover(false);
            markFreedomPostsAsRead();
            setViewState('freedom_wall');
          }}
          className={`p-2.5 rounded-full transition-colors cursor-pointer relative ${
            (viewState === 'freedom_wall' || viewState === 'add_note') && !showNotifPopover
              ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Freedom Wall"
        >
          <MessageSquareText className="w-5 h-5" />
          {unreadFreedomNotesCount > 0 && (
            <span className="absolute top-1 right-1 inline-flex rounded-full h-3.5 min-w-[14px] px-1 bg-[var(--color-danger-fill)] text-[9px] text-white font-medium items-center justify-center">
              {unreadFreedomNotesCount > 9 ? '9+' : unreadFreedomNotesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowNotifPopover(false);
            markMusicPostsAsRead();
            setViewState('music_wall');
          }}
          className={`p-2.5 rounded-full transition-colors cursor-pointer relative ${
            (viewState === 'music_wall' || viewState === 'dedicate_song') && !showNotifPopover
              ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Music Wall"
        >
          <Music className="w-5 h-5" />
          {unreadMusicNotesCount > 0 && (
            <span className="absolute top-1 right-1 inline-flex rounded-full h-3.5 min-w-[14px] px-1 bg-[var(--color-danger-fill)] text-[9px] text-white font-medium items-center justify-center">
              {unreadMusicNotesCount > 9 ? '9+' : unreadMusicNotesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowLoudspeakerModal(true)}
          className={`p-2.5 rounded-full transition-colors cursor-pointer relative ${
            showLoudspeakerModal || activeLoudspeaker
              ? 'bg-[var(--color-sunshine-pop)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Campus Loudspeaker"
        >
          <Megaphone className="w-5 h-5" />
          {activeLoudspeaker && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--color-danger-fill)] animate-ping" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowNotifPopover(!showNotifPopover)}
          className={`p-2.5 rounded-full transition-colors cursor-pointer relative ${
            showNotifPopover
              ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
              : 'text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
          }`}
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 inline-flex rounded-full h-3.5 min-w-[14px] px-1 bg-[var(--color-danger-fill)] text-[9px] text-white font-medium items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </nav>

      {/* ── Real-Time Notifications Popover Sheet ─────────────────────────── */}
      <ModalShell
        isOpen={showNotifPopover}
        onClose={() => setShowNotifPopover(false)}
        ariaLabel="Notifications"
        variant="popover"
      >
        <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[var(--accent-grass)] text-[#2c2e2a] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-medium text-[var(--text-ink)]">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="text-[11px] font-medium px-2 py-0.5 bg-[var(--color-sunshine-pop)] text-[#2c2e2a] rounded-full">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">Campus wall reactions</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  markWallNotificationsAsRead();
                  setHasNewConnectionNotif(false);
                }}
                className="text-xs font-medium text-[var(--accent-maroon-ink)] underline underline-offset-4 cursor-pointer"
              >
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowNotifPopover(false)}
              className="p-1.5 rounded-full bg-[var(--surface-canvas)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)] transition-colors cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-2.5 max-h-[60vh]">
          {displayNotifications.length > 0 ? (
            displayNotifications.map((item) => {
              const rawUsername =
                item.actor_username ||
                (item.actor_alias?.startsWith('@')
                  ? item.actor_alias.slice(1)
                  : item.actor_alias?.startsWith('Someone from')
                  ? ''
                  : item.actor_alias) ||
                'Student';
              const displayName = item.actor_username
                ? item.actor_username.startsWith('@')
                  ? item.actor_username
                  : `@${item.actor_username}`
                : item.actor_alias && !item.actor_alias.startsWith('Someone from')
                ? item.actor_alias.startsWith('@')
                  ? item.actor_alias
                  : `@${item.actor_alias}`
                : '@Student';
              const avatarUrl =
                item.actor_avatar ||
                (item.type === 'admin_remark' ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(rawUsername));

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    markSingleNotificationAsRead(item.id);
                    setShowNotifPopover(false);
                    if (item.post_id?.includes('midterm')) {
                      setViewState('midterm_szn');
                    } else {
                      setTargetPostId(item.post_id);
                      setViewState('freedom_wall');
                    }
                  }}
                  className={`p-3.5 rounded-[20px] transition-colors cursor-pointer border border-[var(--border-hairline)] ${
                    item.read
                      ? 'bg-[var(--surface-canvas)] text-[var(--text-muted)] opacity-85 hover:opacity-100'
                      : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="relative shrink-0">
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-9 h-9 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-sandstone)]"
                        onError={(e) => {
                          (e.target as HTMLElement).setAttribute('src', getAvatarForPseudonym(rawUsername));
                        }}
                      />
                      <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[9px]">
                        {item.type === 'like' && '💖'}
                        {item.type === 'comment' && '💬'}
                        {item.type === 'friend_add' && '👥'}
                        {(item.type === 'friend_request_pending' || item.type === 'friend_request') && '🤝'}
                        {item.type === 'friend_accept' && '✨'}
                        {item.type === 'friend_remove' && '💔'}
                        {item.type === 'dm' && '💌'}
                        {item.type === 'admin_remark' && '👑'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5 mb-0.5">
                        <p className="text-xs font-medium truncate text-[var(--text-ink)]">
                          {item.type === 'like' && `${displayName} reacted`}
                          {item.type === 'comment' && `${displayName} commented`}
                          {item.type === 'friend_add' && `${displayName} added you`}
                          {(item.type === 'friend_request_pending' || item.type === 'friend_request') && `${displayName} sent a friend request`}
                          {item.type === 'friend_accept' && `${displayName} accepted your friend request`}
                          {item.type === 'friend_remove' && `${displayName} unfriended you`}
                          {item.type === 'dm' && `Message from ${displayName}`}
                          {item.type === 'admin_remark' && 'CapiTalk Admin'}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!item.read && (
                            <span className="text-[10px] font-medium text-[#2c2e2a] bg-[var(--accent-grass)] px-1.5 py-0.5 rounded-[10px]">
                              New
                            </span>
                          )}
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {formatRelativeTime(item.created_at, Date.now(), { lowercaseJustNow: true, maxUnit: 'days' })}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-0.5">
                        {item.comment_text || item.admin_remark || item.message_snippet}
                      </p>

                      {(item.type === 'friend_request_pending' || item.type === 'friend_request') && (
                        <div className="pt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const targetReq =
                                pendingIncomingRequests.find(
                                  (r) => r.sender_username?.toLowerCase() === rawUsername.toLowerCase() || r.id === item.post_id
                                ) || pendingIncomingRequests[0];

                              if (targetReq) {
                                acceptPendingRequest(targetReq.id);
                              } else if (item.actor_username) {
                                keepPartner(
                                  {
                                    id: item.actor_username,
                                    username: item.actor_username,
                                    department: (item.actor_department as any) || 'General',
                                    avatar_url: item.actor_avatar,
                                    status: 'online',
                                  },
                                  true
                                );
                              }
                              markSingleNotificationAsRead(item.id);
                              setActionToast({ type: 'info', message: `Connected with ${displayName}` });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-[var(--accent-grass)] text-[#2c2e2a] text-xs font-medium rounded-full cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{keptConnection ? `Switch to ${displayName}` : `Accept ${displayName}`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const targetReq =
                                pendingIncomingRequests.find(
                                  (r) => r.sender_username?.toLowerCase() === rawUsername.toLowerCase() || r.id === item.post_id
                                ) || pendingIncomingRequests[0];
                              if (targetReq) declinePendingRequest(targetReq.id);
                              markSingleNotificationAsRead(item.id);
                              setActionToast({ type: 'info', message: `Declined request from ${displayName}` });
                            }}
                            className="inline-flex items-center px-3 py-1 bg-[var(--surface-sandstone)] text-[var(--text-ink)] text-xs font-medium rounded-full cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      )}

                      {item.type === 'friend_remove' && (
                        <div className="pt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeKeptConnection();
                              markSingleNotificationAsRead(item.id);
                              setActionToast({ type: 'info', message: `Unfriended ${displayName}` });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] text-xs font-medium rounded-full cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>Unfriend back</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowNotifPopover(false);
                              setViewState('queue');
                            }}
                            className="inline-flex items-center px-2.5 py-1 bg-[var(--accent-grass)] text-[#2c2e2a] text-xs font-medium rounded-full cursor-pointer"
                          >
                            Find someone
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : !hasNewConnectionNotif ? (
            <div className="py-10 text-center flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-full bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-center">
                <Bell className="w-5 h-5 text-[var(--text-muted)]" />
              </div>
              <p className="text-sm font-medium text-[var(--text-ink)]">No notifications yet</p>
              <p className="text-xs text-[var(--text-muted)] max-w-xs">
                When someone reacts to your confession on the Freedom Wall, updates show up here.
              </p>
            </div>
          ) : null}
        </div>

        {displayNotifications.length > 0 && (
          <div className="p-3.5 border-t border-[var(--border-hairline)] flex items-center justify-between">
            <button
              type="button"
              onClick={clearWallNotifications}
              className="text-xs text-[var(--color-danger-ink)] font-medium hover:underline cursor-pointer"
            >
              Clear all notifications
            </button>
            <button
              type="button"
              onClick={() => setShowNotifPopover(false)}
              className="px-4 py-1.5 bg-[var(--surface-sandstone)] text-[var(--text-ink)] text-xs font-medium rounded-full cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </ModalShell>

      {/* ── Slide-Out Navigation Drawer (Activated via Green Circle Menu) ── */}
      <ModalShell
        isOpen={showMenuDrawer}
        onClose={() => setShowMenuDrawer(false)}
        ariaLabel="Navigation Menu"
        variant="drawer"
        className="p-5 sm:p-6 justify-between animate-in slide-in-from-right duration-200"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)] mb-5">
            <div className="flex items-center gap-2.5">
              <CoinMascot size={26} tiltAngle={-6} />
              <div>
                <h3 className="text-lg font-medium text-[var(--text-ink)] leading-tight">CapiTalk Menu</h3>
                <p className="text-xs text-[var(--color-success-ink)] flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-grass)] inline-block" />
                  {onlineCount} Online Now
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowMenuDrawer(false)}
              className="p-2 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)] transition-colors cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeUser && (
            <div className="mb-4 p-3.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-grass)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-ink)] truncate">@{activeUser.username}</p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {activeUser.department.replace('College of ', '')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewState('register');
                  setShowMenuDrawer(false);
                }}
                className="text-xs font-medium text-[var(--accent-maroon-ink)] underline underline-offset-4 shrink-0 cursor-pointer"
              >
                Edit Profile
              </button>
            </div>
          )}

          <div className="space-y-2">
            {/* Mobile-only quick destinations (already visible in desktop pill) */}
            <div className="md:hidden space-y-2 pb-2 border-b border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  markFreedomPostsAsRead();
                  setViewState('freedom_wall');
                  setShowMenuDrawer(false);
                }}
                className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between transition-colors cursor-pointer border border-[var(--border-hairline)] ${
                  viewState === 'freedom_wall' || viewState === 'add_note'
                    ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                    : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
                }`}
              >
                <span>Freedom Wall</span>
                <span className="text-xs opacity-75">Confessions</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  markMusicPostsAsRead();
                  setViewState('music_wall');
                  setShowMenuDrawer(false);
                }}
                className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between transition-colors cursor-pointer border border-[var(--border-hairline)] ${
                  viewState === 'music_wall' || viewState === 'dedicate_song'
                    ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                    : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
                }`}
              >
                <span>Music Wall</span>
                <span className="text-xs opacity-75">Dedications</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewState('queue');
                  setShowMenuDrawer(false);
                }}
                className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between transition-colors cursor-pointer border border-[var(--border-hairline)] ${
                  viewState === 'queue'
                    ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                    : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
                }`}
              >
                <span>Random Anonymous Chat</span>
                <span className="text-xs opacity-75">Matchmaking</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMenuDrawer(false);
                  setShowLoudspeakerModal(true);
                }}
                className="w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between bg-[var(--surface-card)] text-[var(--text-ink)] border border-[var(--border-hairline)] cursor-pointer"
              >
                <span>Campus Loudspeaker</span>
                <span className="text-xs text-[var(--text-muted)]">{activeLoudspeaker ? 'Live Now' : 'Schedule'}</span>
              </button>
            </div>

            {/* Utility, Safety & Legal Links */}
            <button
              type="button"
              onClick={() => {
                setViewState('register');
                setShowMenuDrawer(false);
              }}
              className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between border border-[var(--border-hairline)] transition-colors cursor-pointer ${
                viewState === 'register'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'bg-[var(--surface-card)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
            >
              <span className="flex items-center gap-2">
                <User className="w-4 h-4" />
                {currentUser ? 'Edit Profile' : 'Create Profile'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewState('blocked_users');
                setShowMenuDrawer(false);
              }}
              className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-sm flex items-center justify-between border border-[var(--border-hairline)] transition-colors cursor-pointer ${
                viewState === 'blocked_users'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'bg-[var(--surface-card)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
            >
              <span className="flex items-center gap-2">
                <UserX className="w-4 h-4 text-[var(--color-danger-ink)]" />
                <span>Blocked Users</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-sandstone)] text-[var(--text-ink)]">
                {blockedUserIds.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewState('terms');
                setShowMenuDrawer(false);
              }}
              className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-xs flex items-center justify-between border border-[var(--border-hairline)] transition-colors cursor-pointer ${
                viewState === 'terms'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'bg-[var(--surface-card)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
            >
              <span>Terms and Conditions</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewState('privacy');
                setShowMenuDrawer(false);
              }}
              className={`w-full px-4 py-3 rounded-[20px] text-left font-medium text-xs flex items-center justify-between border border-[var(--border-hairline)] transition-colors cursor-pointer ${
                viewState === 'privacy'
                  ? 'bg-[var(--accent-grass)] text-[#2c2e2a]'
                  : 'bg-[var(--surface-card)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
              }`}
            >
              <span>Privacy &amp; Data Policy</span>
              <span className="text-[11px] text-[var(--text-muted)]">Zero-log</span>
            </button>

            <a
              href="https://www.facebook.com/share/17PF9MvuSC/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShowMenuDrawer(false)}
              className="w-full px-4 py-3 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--color-coral-pop)] text-[#2c2e2a] font-medium text-xs flex items-center justify-between transition-all hover:brightness-95"
            >
              <span className="flex items-center gap-2">
                <FacebookIcon className="w-4 h-4" />
                <span>Official Facebook Page</span>
              </span>
              <span className="px-2 py-0.5 bg-white text-[#2c2e2a] rounded-full text-[11px]">Follow</span>
            </a>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-1 text-center">
          <p className="text-xs font-medium text-[var(--text-ink)]">
            CapiTalk — Capitol University Student Community
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Independent student platform • Not affiliated with Capitol University
          </p>
        </div>
      </ModalShell>

      <FeedbackModal />
    </>
  );
};
