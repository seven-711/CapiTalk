'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../lib/types';
import { useChatStore } from '../lib/store/useChatStore';
import { roomManager } from '../lib/realtime/roomManager';
import { filterProfanity } from '../lib/utils/safety';
import { analyzeContentModeration } from '../lib/utils/profanityFilter';
import { ReportModal } from './ReportModal';
import { FeedbackModal } from './FeedbackModal';
import { BlockUserModal } from './BlockUserModal';
import { AnimatedReactionPicker, AnimatedReactionBadge } from './AnimatedReactionPicker';
import { CampusGamesModal, GameType } from './CampusGamesModal';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import {
  Send,
  Smile,
  Gamepad2,
  ShieldAlert,
  UserX,
  FastForward,
  CornerUpLeft,
  CornerUpRight,
  Copy,
  Check,
  X,
  Loader2,
  Lock,
  WifiOff,
  RefreshCw,
  LogOut,
  AlertTriangle,
  Hourglass,
  Sparkles,
  Palette,
  Flag,
  Flame,
  Scale,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sun,
  Moon,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import FloatingLines from './FloatingLines';
import { ThemeModal, getThemeConfig } from './ThemeModal';
import { getAvatarForPseudonym } from '../lib/constants';
import { LoudspeakerLiveBanner } from './LoudspeakerLiveBanner';

const ADMIN_LINES_GRADIENT = ['#f5e211', '#701a31', '#8ed462', '#2ba0ff'];

interface SwipeableMessageRowProps {
  msg: ChatMessage;
  isMe: boolean;
  onReply: (msg: ChatMessage) => void;
  children: React.ReactNode;
}

const SwipeableMessageRow: React.FC<SwipeableMessageRowProps> = ({
  msg,
  isMe,
  onReply,
  children,
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);
  const hasVibratedRef = useRef(false);

  const SWIPE_THRESHOLD = 35;

  const handleStart = (clientX: number, clientY: number) => {
    touchStartRef.current = { x: clientX, y: clientY };
    isHorizontalSwipeRef.current = null;
    hasVibratedRef.current = false;
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!touchStartRef.current) return;

    const deltaX = clientX - touchStartRef.current.x;
    const deltaY = clientY - touchStartRef.current.y;

    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
        isHorizontalSwipeRef.current = Math.abs(deltaX) > Math.abs(deltaY) * 1.3;
      }
    }

    if (isHorizontalSwipeRef.current) {
      // Partner text (isMe=false): Swipe Left to Right (deltaX > 0)
      // Own text (isMe=true): Swipe Right to Left (deltaX < 0)
      const directionalDelta = isMe ? -deltaX : deltaX;

      if (directionalDelta > 0) {
        const clampedOffset = Math.min(directionalDelta, 75);
        const elasticOffset =
          clampedOffset > SWIPE_THRESHOLD
            ? SWIPE_THRESHOLD + (clampedOffset - SWIPE_THRESHOLD) * 0.35
            : clampedOffset;

        setDragOffset(elasticOffset);
        setIsSwiping(true);

        if (elasticOffset >= SWIPE_THRESHOLD && !hasVibratedRef.current) {
          hasVibratedRef.current = true;
          if (typeof window !== 'undefined' && window.navigator?.vibrate) {
            window.navigator.vibrate(25);
          }
        }
      } else {
        setDragOffset(0);
      }
    }
  };

  const handleEnd = () => {
    if (dragOffset >= SWIPE_THRESHOLD) {
      onReply(msg);
    }

    setDragOffset(0);
    setIsSwiping(false);
    touchStartRef.current = null;
    isHorizontalSwipeRef.current = null;
    hasVibratedRef.current = false;
  };

  const progress = Math.min(1, dragOffset / SWIPE_THRESHOLD);
  const isTriggered = dragOffset >= SWIPE_THRESHOLD;
  const translateXVal = isMe ? -dragOffset : dragOffset;

  return (
    <div className="relative w-full overflow-visible touch-pan-y select-none">
      {/* Swipe Reply Icon Indicator */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 flex items-center justify-center transition-all pointer-events-none z-0 ${
          isMe ? 'right-2' : 'left-2'
        }`}
        style={{
          opacity: progress,
          transform: `translateY(-50%) scale(${0.4 + progress * 0.6}) rotate(${
            isMe ? (1 - progress) * -20 : (1 - progress) * 20
          }deg)`,
        }}
      >
        <div
          className={`p-2 rounded-full border border-[var(--border-hairline)] transition-transform ${
            isTriggered
              ? 'bg-[#f5e211] text-[#2c2e2a] scale-110'
              : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
          }`}
        >
          {isMe ? (
            <CornerUpLeft className="w-4 h-4 stroke-[2.2]" />
          ) : (
            <CornerUpRight className="w-4 h-4 stroke-[2.2]" />
          )}
        </div>
      </div>

      {/* Sliding Message Bubble Container */}
      <div
        onTouchStart={(e) => handleStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => handleMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={handleEnd}
        onTouchCancel={handleEnd}
        onMouseDown={(e) => handleStart(e.clientX, e.clientY)}
        onMouseMove={(e) => {
          if (touchStartRef.current) {
            handleMove(e.clientX, e.clientY);
          }
        }}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        className="relative z-10 select-none touch-pan-y"
        style={{
          transform: `translateX(${translateXVal}px)`,
          transition: isSwiping ? 'none' : 'transform 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        }}
      >
        {children}
      </div>
    </div>
  );
};

const EMOJI_PRESETS = ['😊', '😂', '😭', '👍', '🔥', '❤️', '😮', '☕', '📚', '🎉', '👋'];

export const ChatRoom: React.FC = () => {
  const {
    currentUser,
    activeRoom,
    messages,
    partnerTyping,
    partnerLeft,
    partnerLeftReason,
    sendMessage,
    updateGameInviteStatus,
    setActionToast,
    toggleReaction,
    sendTypingSignal,
    nextMatch,
    leaveRoom,
    blockPartner,
    systemAnnouncement,
    dismissAnnouncement,
    setShowFeedbackModal,
    keptConnection,
    pendingIncomingRequests,
    pendingOutgoingConnection,
    sendFriendRequest,
    keepPartner,
    acceptPendingRequest,
    declinePendingRequest,
    setViewState,
    themeMode,
    toggleThemeMode,
  } = useChatStore();

  const partner = activeRoom && currentUser
    ? (activeRoom.user_one.id === currentUser.id ? activeRoom.user_two : activeRoom.user_one)
    : null;

  const [text, setText] = useState('');

  // Dark Mode State derived from binary themeMode (1 = dark, 0 = light)
  const isDarkMode = themeMode === 1;

  // Chat Color Theme State (defaults to 'maroon' as CapiTalk brand identity)
  const [chatTheme, setChatTheme] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('capitalk_chat_theme_name');
      if (saved) return saved;
    }
    return 'maroon';
  });
  const [showThemeModal, setShowThemeModal] = useState(false);
  const activeThemeConfig = getThemeConfig(chatTheme);

  // Alive Status State: 'online' | 'idle' | 'offline'
  const [partnerStatus, setPartnerStatus] = useState<'online' | 'idle' | 'offline'>('online');
  const myStatusRef = useRef<'online' | 'idle' | 'offline'>('online');
  const myIdleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastPartnerHeartbeatRef = useRef<number>(Date.now());
  const hiddenTimerRef = useRef<NodeJS.Timeout | null>(null);

  const partnerStatusRef = useRef<'online' | 'idle' | 'offline'>('online');
  useEffect(() => {
    partnerStatusRef.current = partnerStatus;
  }, [partnerStatus]);

  // Listen to realtime theme & status sync signals from partner
  useEffect(() => {
    const unsubTheme = roomManager.onThemeChange((newTheme) => {
      setChatTheme(newTheme);
      if (typeof window !== 'undefined') {
        localStorage.setItem('capitalk_chat_theme_name', newTheme);
      }
    });

    const unsubStatus = roomManager.onStatusChange((newStatus) => {
      lastPartnerHeartbeatRef.current = Date.now();
      setPartnerStatus(newStatus);
    });

    const unsubGame = roomManager.onGameSignal((data) => {
      if (!data) return;
      if (data.action === 'GAME_INVITE_ACCEPT') {
        if (data.sessionId) {
          updateGameInviteStatus(data.sessionId, 'accepted');
        }
        if (data.game) {
          setTargetGame(data.game);
          setShowGamesModal(true);
        }
      } else if (data.action === 'GAME_INVITE_DECLINE') {
        if (data.sessionId) {
          updateGameInviteStatus(data.sessionId, 'declined');
        }
      } else if (data.action === 'GAME_UNPARTICIPATE') {
        setShowGamesModal(false);
        setTargetGame('menu');
        setActionToast({
          type: 'announcement',
          message: `🎮 ${data.username || partner?.username || 'Partner'} left the game.`,
        });
      } else if (data.action === 'AUTO_RESET_AND_CLOSE') {
        setShowGamesModal(false);
        setTargetGame('menu');
      }
    });

    const unsubFriendAdd = roomManager.onFriendAdd((partnerProfile) => {
      if (partnerProfile) {
        keepPartner(partnerProfile, true);
      }
    });

    return () => {
      unsubTheme();
      unsubStatus();
      unsubGame();
      unsubFriendAdd();
    };
  }, [partner?.username, updateGameInviteStatus, setActionToast, keepPartner]);

  // Broadcast own presence status ('online' | 'idle' | 'offline') and detect inactivity
  const broadcastMyStatus = React.useCallback((status: 'online' | 'idle' | 'offline') => {
    myStatusRef.current = status;
    roomManager.sendStatusSignal(status);
  }, []);

  useEffect(() => {
    if (partnerLeft) {
      setPartnerStatus('offline');
      return;
    }

    const isBotPartner = Boolean(
      partner?.id?.startsWith('bot_') ||
      activeRoom?.id?.startsWith('bot_')
    );

    if (isBotPartner) {
      setPartnerStatus('online');
    }

    // Immediately announce presence as online upon joining room
    myStatusRef.current = 'online';
    lastPartnerHeartbeatRef.current = Date.now();
    roomManager.sendStatusSignal('online');

    // Periodic heartbeat to keep presence alive every 4s
    const heartbeatInterval = setInterval(() => {
      if (!partnerLeft) {
        roomManager.sendStatusSignal(myStatusRef.current);
      }
    }, 4000);

    // Watchdog: If real partner has not sent any signal for > 15s, consider them offline
    const watchdogInterval = setInterval(() => {
      if (!partnerLeft && !isBotPartner) {
        const timeSinceLastHeartbeat = Date.now() - lastPartnerHeartbeatRef.current;
        if (timeSinceLastHeartbeat > 15000 && partnerStatusRef.current !== 'offline') {
          setPartnerStatus('offline');
        }
      }
    }, 2500);

    const resetIdleTimer = () => {
      if (hiddenTimerRef.current) {
        clearTimeout(hiddenTimerRef.current);
        hiddenTimerRef.current = null;
      }
      if (document.visibilityState === 'visible') {
        broadcastMyStatus('online');
      }
      if (myIdleTimerRef.current) clearTimeout(myIdleTimerRef.current);
      myIdleTimerRef.current = setTimeout(() => {
        broadcastMyStatus('idle');
      }, 25000); // 25s without interaction -> IDLE
    };

    resetIdleTimer();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Debounce slightly to allow beforeunload/pagehide to take precedence if tab is closing
        hiddenTimerRef.current = setTimeout(() => {
          if (document.hidden) {
            broadcastMyStatus('idle');
          }
        }, 1200);
      } else {
        if (hiddenTimerRef.current) {
          clearTimeout(hiddenTimerRef.current);
          hiddenTimerRef.current = null;
        }
        resetIdleTimer();
      }
    };

    const handleWindowFocus = () => {
      resetIdleTimer();
    };

    const handleUserActivity = () => {
      resetIdleTimer();
    };

    const handleUnload = () => {
      broadcastMyStatus('offline');
      roomManager.sendSkipSignal('disconnected');
    };

    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('click', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);
    window.addEventListener('scroll', handleUserActivity, true);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(heartbeatInterval);
      clearInterval(watchdogInterval);
      if (myIdleTimerRef.current) clearTimeout(myIdleTimerRef.current);
      if (hiddenTimerRef.current) clearTimeout(hiddenTimerRef.current);
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('click', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      window.removeEventListener('scroll', handleUserActivity, true);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      roomManager.sendStatusSignal('offline');
    };
  }, [partnerLeft, broadcastMyStatus, partner?.id, activeRoom?.id]);

  // When partner is typing or sends a message, ensure their status is marked as online
  useEffect(() => {
    if (partnerTyping && !partnerLeft) {
      lastPartnerHeartbeatRef.current = Date.now();
      setPartnerStatus('online');
    }
  }, [partnerTyping, partnerLeft]);

  useEffect(() => {
    if (messages.length > 0 && !partnerLeft) {
      const lastMsg = messages[messages.length - 1];
      if (
        lastMsg &&
        currentUser &&
        lastMsg.sender_id !== currentUser.id &&
        lastMsg.sender_id !== 'system' &&
        lastMsg.sender_id !== 'system_announcement'
      ) {
        lastPartnerHeartbeatRef.current = Date.now();
        setPartnerStatus('online');
      }
    }
  }, [messages, partnerLeft, currentUser]);

  // Play skip sound effect when partner leaves/skips
  const prevPartnerLeftRef = useRef(false);
  useEffect(() => {
    if (partnerLeft && !prevPartnerLeftRef.current) {
      if (typeof window !== 'undefined') {
        try {
          const audio = new Audio('/audio/skip_sfx.mp3');
          audio.volume = 0.6;
          audio.play().catch(() => {});
        } catch (e) {}
      }
    }
    prevPartnerLeftRef.current = partnerLeft;
  }, [partnerLeft]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);

    // Butter-smooth auto-resize without layout shifts
    if (textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      const targetH = Math.min(el.scrollHeight, 130);
      el.style.height = `${Math.max(40, targetH)}px`;
    }

    if (val.trim()) {
      sendTypingSignal(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        sendTypingSignal(false);
      }, 1500);
    } else {
      sendTypingSignal(false);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    setText((prev) => {
      const next = prev + emoji;
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          const targetH = Math.min(textareaRef.current.scrollHeight, 130);
          textareaRef.current.style.height = `${Math.max(40, targetH)}px`;
          textareaRef.current.focus();
        }
      }, 0);
      return next;
    });
  };

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showGamesModal, setShowGamesModal] = useState(false);
  const [targetGame, setTargetGame] = useState<GameType>('menu');
  const [showReportModal, setShowReportModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);

  const handleOpenGames = () => {
    setTargetGame('menu');
    setShowGamesModal(true);
  };

  const handleAcceptGameInvite = (msg: ChatMessage) => {
    if (!msg.game_data) return;
    const game = (msg.game_data.game_id || 'menu') as GameType;
    const sessionId = msg.game_data.session_id;

    updateGameInviteStatus(sessionId, 'accepted');

    roomManager.sendGameSignal({
      action: 'GAME_INVITE_ACCEPT',
      game,
      sessionId,
    });

    setTargetGame(game);
    setShowGamesModal(true);
  };

  const handleDeclineGameInvite = (msg: ChatMessage) => {
    if (!msg.game_data) return;
    const sessionId = msg.game_data.session_id;

    updateGameInviteStatus(sessionId, 'declined');

    roomManager.sendGameSignal({
      action: 'GAME_INVITE_DECLINE',
      game: msg.game_data.game_id,
      sessionId,
    });
  };

  const handleReopenGame = (game: GameType) => {
    setTargetGame(game);
    setShowGamesModal(true);
  };
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activePickerMsgId, setActivePickerMsgId] = useState<string | null>(null);
  const [confirmNext, setConfirmNext] = useState(false);
  const confirmNextTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleNextClick = () => {
    if (!confirmNext) {
      setConfirmNext(true);
      // Auto-reset after 3 seconds if not confirmed
      if (confirmNextTimerRef.current) clearTimeout(confirmNextTimerRef.current);
      confirmNextTimerRef.current = setTimeout(() => setConfirmNext(false), 3000);
    } else {
      if (confirmNextTimerRef.current) clearTimeout(confirmNextTimerRef.current);
      setConfirmNext(false);
      nextMatch();
    }
  };

  const [confirmExit, setConfirmExit] = useState(false);
  const confirmExitTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleExitClick = () => {
    if (!confirmExit) {
      setConfirmExit(true);
      // Auto-reset after 3 seconds if not confirmed
      if (confirmExitTimerRef.current) clearTimeout(confirmExitTimerRef.current);
      confirmExitTimerRef.current = setTimeout(() => setConfirmExit(false), 3000);
    } else {
      if (confirmExitTimerRef.current) clearTimeout(confirmExitTimerRef.current);
      setConfirmExit(false);
      leaveRoom();
    }
  };

  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const handleBubbleTouchStart = (msgId: string, e: React.TouchEvent) => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };

    longPressTimerRef.current = setTimeout(() => {
      setActivePickerMsgId(msgId);
      touchStartPosRef.current = null;
      if (typeof window !== 'undefined' && window.navigator?.vibrate) {
        window.navigator.vibrate(40);
      }
    }, 420);
  };

  const handleBubbleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);

    // Cancel long press immediately if finger moves more than 4px (e.g. scrolling, backreading)
    if (dx > 4 || dy > 4) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchStartPosRef.current = null;
    }
  };

  const handleBubbleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  // 20s Inactivity Timeout Alert state
  const [showInactivityAlert, setShowInactivityAlert] = useState(false);
  const [inactivityCountdown, setInactivityCountdown] = useState(10);
  const lastActivityRef = useRef<number>(Date.now());

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const resetInactivity = React.useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowInactivityAlert(false);
  }, []);

  // Monitor 60 seconds of user inactivity
  useEffect(() => {
    if (partnerLeft) return;

    lastActivityRef.current = Date.now();

    const interval = setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= 60000 && !showInactivityAlert) {
        setShowInactivityAlert(true);
        setInactivityCountdown(10);
      }
    }, 1000);

    const handleUserInteraction = () => {
      if (!showInactivityAlert) {
        lastActivityRef.current = Date.now();
      }
    };

    window.addEventListener('mousemove', handleUserInteraction);
    window.addEventListener('keydown', handleUserInteraction);
    window.addEventListener('click', handleUserInteraction);
    window.addEventListener('touchstart', handleUserInteraction);

    return () => {
      clearInterval(interval);
      window.removeEventListener('mousemove', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      window.removeEventListener('click', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
    };
  }, [partnerLeft, showInactivityAlert]);

  // 10-second countdown for inactivity alert modal before leaving room
  useEffect(() => {
    if (!showInactivityAlert) return;

    const timer = setInterval(() => {
      setInactivityCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => {
            roomManager.sendSkipSignal('inactivity');
            leaveRoom();
          }, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [showInactivityAlert, leaveRoom]);

  const prevTypingRef = useRef(partnerTyping);
  useEffect(() => {
    // Track typing state changes only — no auto-scroll so users can freely browse history
    prevTypingRef.current = partnerTyping;
  }, [messages, partnerTyping]);

  if (!activeRoom || !currentUser || !partner) {
    return (
      <div className="text-center py-16">
        <p className="text-[var(--text-ink)]">No active chat room found.</p>
        <button onClick={leaveRoom} className="mt-4 btn-pill-grass px-5 py-2 text-xs cursor-pointer">
          Back
        </button>
      </div>
    );
  }

  // Premium background & dark mode UI for BOTH participants whenever an Admin or bot_admin is in the room
  const isAdminRoom = Boolean(
    currentUser?.is_admin === true ||
    partner.is_admin === true ||
    partner.id === 'bot_admin'
  );

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() && !replyTo) return;

    const cleanText = text.trim() ? filterProfanity(text).cleanText : '';

    sendMessage(
      cleanText || undefined,
      undefined,
      replyTo ? { id: replyTo.id, sender_username: replyTo.sender_username, message: replyTo.message } : undefined
    );

    setText('');
    setReplyTo(null);
    setShowEmojiPicker(false);
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const copyMessageText = (msgId: string, content?: string) => {
    if (!content) return;
    navigator.clipboard.writeText(content);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className={`w-full flex-1 flex flex-col h-full min-h-0 overflow-hidden overscroll-none touch-pan-y relative ${
      isAdminRoom ? 'bg-slate-950 text-white' : ''
    }`}>
      {/* Full-Screen Floating Lines WebGL Background for Admin Chat */}
      {isAdminRoom && (
        <div className="absolute inset-0 z-0 pointer-events-none opacity-90 overflow-hidden">
          <FloatingLines
            linesGradient={ADMIN_LINES_GRADIENT}
            animationSpeed={1}
            interactive={true}
            parallax={true}
            mixBlendMode="normal"
          />
        </div>
      )}

      {/* Transparent Dim Backdrop Overlay across whole chatroom when reacting */}
      {activePickerMsgId && (
        <div
          onClick={() => setActivePickerMsgId(null)}
          className="fixed inset-0 z-30 bg-black/40 transition-opacity duration-200 cursor-pointer animate-in fade-in"
          title="Click anywhere to close reaction picker"
        />
      )}

      {/* Top Header Bar */}
      <div
        style={{
          backgroundColor: isAdminRoom || (isDarkMode && activeThemeConfig.id !== 'black') ? undefined : activeThemeConfig.headerBg,
          color: isAdminRoom || (isDarkMode && activeThemeConfig.id !== 'black') ? undefined : activeThemeConfig.headerText,
          borderColor: isAdminRoom || (isDarkMode && activeThemeConfig.id !== 'black') ? undefined : activeThemeConfig.headerBorder,
        }}
        className={`px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between shrink-0 sticky top-0 z-20 transition-all duration-300 border-b border-[var(--border-hairline)] ${
          isAdminRoom ? 'bg-[#171815]/90 border-[#3a3c37] text-white' : 'bg-[var(--surface-card)] text-[var(--text-ink)]'
        } ${activePickerMsgId ? 'pointer-events-none' : ''}`}
      >
        {/* Partner Info */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <img
              src={partner.avatar_url || getAvatarForPseudonym(partner.username)}
              alt={partner.username}
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--surface-sandstone)] border transition-colors duration-300 ${
                partnerLeft ? 'border-[var(--color-danger-border)] opacity-50 grayscale' : 'border-[var(--border-hairline)]'
              }`}
            />
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-1.5 leading-none">
              <h3
                style={{ color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerText }}
                className={`font-medium text-sm sm:text-base leading-tight transition-colors duration-300 ${
                  partnerLeft ? 'line-through opacity-70' : ''
                }`}
              >
                {partner.username}
              </h3>
              {(partner.is_admin || partner.id === 'bot_admin') && (
                <span className="px-2.5 py-0.5 bg-[#701a31] text-[#f5e211] border border-white/20 text-[11px] font-medium rounded-full uppercase tracking-wider flex items-center gap-1">
                  Admin
                </span>
              )}
            </div>

            {/* Alive Status & Department Line directly under profile name */}
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {/* Alive Status Pill */}
              <span className={`inline-flex items-center gap-1 text-[9px] sm:text-[9.5px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full border transition-colors duration-300 ${
                (partnerLeft || partnerStatus === 'offline')
                  ? isDarkMode
                    ? 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    : 'bg-zinc-100 text-zinc-600 border-zinc-300'
                  : partnerStatus === 'idle'
                  ? isDarkMode
                    ? 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                  : isDarkMode
                  ? 'bg-emerald-950/70 text-[#8ed462] border-[#8ed462]/40'
                  : 'bg-[#8ed462]/20 text-[#2c2e2a] border-[#8ed462]/60'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  (partnerLeft || partnerStatus === 'offline')
                    ? 'bg-zinc-400'
                    : partnerStatus === 'idle'
                    ? 'bg-[#f5e211]'
                    : 'bg-[#8ed462] animate-pulse'
                }`} />
                {(partnerLeft || partnerStatus === 'offline') ? 'OFFLINE' : partnerStatus === 'idle' ? 'IDLE' : 'ONLINE'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons: Theme Modal, Report, Block, Exit, Next */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Theme Chooser Modal Trigger Button */}
          <button
            type="button"
            onClick={() => setShowThemeModal(true)}
            style={{
              backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonBg,
              color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonText,
              borderColor: isAdminRoom || isDarkMode ? undefined : 'var(--border-hairline)',
            }}
            className="p-2 rounded-full border border-[var(--border-hairline)] transition-transform hover:scale-105 active:scale-95 flex items-center justify-center cursor-pointer"
            title="Choose Chat Theme"
          >
            <div className="relative flex items-center justify-center">
              <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span
                className="absolute -top-1 -right-1 w-2 h-2 rounded-full border border-[var(--border-hairline)]"
                style={{ backgroundColor: activeThemeConfig.dotColor }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            style={{
              backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonBg,
              color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonText,
              borderColor: isAdminRoom || isDarkMode ? undefined : 'var(--border-hairline)',
            }}
            className="p-2 rounded-full border border-[var(--border-hairline)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            title="Report User"
          >
            <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowBlockModal(true)}
            style={{
              backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonBg,
              color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonText,
              borderColor: isAdminRoom || isDarkMode ? undefined : 'var(--border-hairline)',
            }}
            className="p-2 rounded-full border border-[var(--border-hairline)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            title="Block User"
          >
            <UserX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={handleExitClick}
            style={{
              backgroundColor: confirmExit
                ? 'var(--color-danger-fill)'
                : isAdminRoom || isDarkMode
                ? undefined
                : activeThemeConfig.headerButtonBg,
              color: confirmExit
                ? '#ffffff'
                : isAdminRoom || isDarkMode
                ? undefined
                : activeThemeConfig.headerButtonText,
              borderColor: confirmExit
                ? 'var(--color-danger-border)'
                : isAdminRoom || isDarkMode
                ? undefined
                : 'var(--border-hairline)',
            }}
            className={`px-3 py-1.5 rounded-full border border-[var(--border-hairline)] flex items-center gap-1.5 transition-transform cursor-pointer ${
              confirmExit ? 'font-medium scale-105 animate-pulse' : 'hover:scale-105 active:scale-95'
            }`}
            title={confirmExit ? 'Click again to confirm exit' : 'Exit Chat'}
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className={`text-xs font-medium ${confirmExit ? 'inline' : 'hidden md:inline'}`}>
              {confirmExit ? 'Sure?' : 'Exit'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleNextClick}
            className={`text-xs py-1.5 px-3 sm:px-4 flex items-center gap-1.5 rounded-full font-medium transition-colors duration-200 active:scale-95 cursor-pointer ${
              confirmNext
                ? 'bg-[var(--color-danger-fill)] border border-[var(--color-danger-border)] text-white animate-pulse'
                : 'btn-pill-maroon'
            }`}
            title={confirmNext ? 'Click again to skip to next chat' : 'Skip to next chat'}
          >
            <FastForward className={`w-3.5 h-3.5 shrink-0 ${confirmNext ? 'text-white' : 'text-[#f5e211]'}`} />
            <span className={confirmNext ? 'inline' : 'hidden sm:inline'}>
              {confirmNext ? 'Sure?' : 'Next Chat'}
            </span>
          </button>
        </div>
      </div>

      {/* Campus Loudspeaker Banner (shows Book prompt by default, switches to Live broadcast when on air) */}
      <LoudspeakerLiveBanner inChatRoomOnly={true} />

      {/* Message Feed Area — flex-1 min-h-0 fills remaining space and scrolls internally */}
      <div
        onClick={() => activePickerMsgId && setActivePickerMsgId(null)}
        style={{
          backgroundColor: isAdminRoom
            ? undefined
            : isDarkMode
            ? activeThemeConfig.id === 'black'
              ? activeThemeConfig.chatFeedBg
              : 'var(--surface-canvas)'
            : activeThemeConfig.chatFeedBg || 'var(--surface-canvas)',
        }}
        className={`relative z-30 flex-1 min-h-0 p-3 sm:p-6 overflow-y-auto space-y-3 sm:space-y-4 overscroll-contain transition-colors duration-300 ${
          isAdminRoom ? 'bg-transparent text-white' : ''
        }`}
      >
        <div className="space-y-3 sm:space-y-4">
          {messages.map((msg) => {
          if (msg.reaction_update || msg.sender_id === 'system_loudspeaker' || msg.id.startsWith('msg_ls_') || (!msg.message?.trim() && !msg.image_url && !msg.game_data && !msg.id.startsWith('msg_ann_') && msg.sender_id !== 'system')) {
            return null;
          }

          const isSystem = msg.sender_id === 'system';
          const isMe = msg.sender_id === currentUser.id;

          if (isSystem || msg.sender_id === 'system_announcement' || msg.id.startsWith('msg_ann_')) {
            if (msg.message?.includes('Profanity Warning')) {
              return (
                <div key={msg.id} className={`my-3 p-4 border rounded-[20px] bg-[var(--color-danger-bg)] border-[var(--color-danger-border)] text-[var(--color-danger-ink)] animate-in fade-in zoom-in-95 duration-200 ${activePickerMsgId ? 'filter blur-[3px] opacity-30 pointer-events-none' : ''}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 bg-[var(--color-danger-fill)] text-white text-[10px] font-medium rounded-full uppercase tracking-wider">
                      ⚠️ Profanity Warning
                    </span>
                    <span className="text-[10px] font-medium text-[var(--text-muted)]">
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-relaxed">{msg.message}</p>
                </div>
              );
            }

            if (msg.message?.includes('Account Suspended')) {
              return (
                <div key={msg.id} className={`my-3 p-4 bg-[var(--color-danger-fill)] text-white border border-[var(--color-danger-border)] rounded-[20px] animate-in fade-in duration-300 ${
                  activePickerMsgId ? 'filter blur-[3px] opacity-30 pointer-events-none' : ''
                }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 bg-[#2c2e2a] text-white text-[10px] font-medium rounded-full uppercase tracking-wider">
                      ⛔ Account Banned
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-relaxed">{msg.message}</p>
                </div>
              );
            }

            return (
              <div key={msg.id} className={`text-center my-4 ${activePickerMsgId ? 'filter blur-[3px] opacity-30 pointer-events-none' : ''}`}>
                <span className="inline-block border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)] text-xs font-medium px-4 py-1.5 rounded-full">
                  {msg.message}
                </span>
              </div>
            );
          }

          const isActivePicker = activePickerMsgId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group transition-all duration-200 ${
                isActivePicker
                  ? 'relative z-50 filter-none opacity-100 scale-[1.02]'
                  : activePickerMsgId
                  ? 'filter blur-[3px] opacity-30 pointer-events-none'
                  : ''
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-medium text-[var(--text-ink)]">
                  {isMe ? 'You' : msg.sender_username}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {/* Reply Reference Bubble */}
              {msg.reply_to && (
                <div className={`mb-1 px-3 py-2 border-l-2 rounded-[14px] text-xs ${
                  isDarkMode ? 'bg-[var(--surface-card)] border-[#f5e211] text-[var(--text-ink)]' : 'bg-[var(--surface-sandstone)] border-[#701a31] text-[var(--text-ink)]'
                }`}>
                  <span className="font-medium">{msg.reply_to.sender_username}:</span> {msg.reply_to.message}
                </div>
              )}

              {/* Floating Reaction Picker */}
              {isActivePicker && (
                <div className="mb-2 relative z-50 filter-none opacity-100 animate-in fade-in slide-in-from-bottom-3 zoom-in-95 duration-200">
                  <AnimatedReactionPicker
                    onSelectReaction={(key) => {
                      toggleReaction(msg.id, key);
                      setActivePickerMsgId(null);
                    }}
                    onClose={() => setActivePickerMsgId(null)}
                  />
                </div>
              )}

              {/* Swipe-to-Reply Interactive Message Container */}
              <SwipeableMessageRow
                msg={msg}
                isMe={isMe}
                onReply={(m) => setReplyTo(m)}
              >
                <div className={`flex items-center gap-1.5 w-fit max-w-[85%] sm:max-w-[75%] ${isMe ? 'flex-row-reverse ml-auto' : 'flex-row mr-auto'}`}>
                  {/* Main Message Content — Long Press specifically on bubble */}
                  <div
                    onTouchStart={(e) => handleBubbleTouchStart(msg.id, e)}
                    onTouchMove={handleBubbleTouchMove}
                    onTouchEnd={handleBubbleTouchEnd}
                    onTouchCancel={handleBubbleTouchEnd}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setActivePickerMsgId(msg.id);
                    }}
                    style={
                      isMe && !msg.is_profane && !msg.game_data
                        ? {
                            backgroundColor: activeThemeConfig.bubbleBg,
                            color: activeThemeConfig.bubbleText,
                            borderColor: isDarkMode ? '#3a3c37' : activeThemeConfig.bubbleBorder || 'var(--border-hairline)',
                          }
                        : undefined
                    }
                    className={`p-3 sm:p-3.5 rounded-[16px] border text-sm relative cursor-pointer w-fit max-w-full min-w-0 ${
                      isActivePicker ? 'filter-none opacity-100 ring-2 ring-[#8ed462]' : ''
                    } ${
                      msg.game_data
                        ? 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)]'
                        : isMe
                        ? msg.is_profane
                          ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)] rounded-tr-none'
                          : 'rounded-tr-none font-normal'
                        : msg.is_profane
                        ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)] rounded-tl-none'
                        : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] rounded-tl-none'
                    }`}
                  >
                    {msg.game_data?.game_id === 'redgreenflag' && msg.game_data.game_state ? (() => {
                      const st = msg.game_data.game_state;
                      return (
                        <div className="space-y-3 my-0.5 w-full max-w-[340px] sm:max-w-[380px] select-text">
                          {/* Mini Header Card */}
                          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-[14px] bg-[#701a31] text-white flex items-center justify-center text-sm font-medium shrink-0">
                                🚩
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-xs font-medium tracking-tight leading-tight text-[var(--text-ink)]">
                                  Campus Vibe Report
                                </h4>
                                <span className="text-[10px] font-normal block leading-tight text-[var(--text-muted)]">
                                  Red Flag or Green Flag?
                                </span>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 bg-[#8ed462]/20 text-[var(--text-ink)] font-medium text-[11px] rounded-full border border-[#8ed462]/40 flex items-center gap-1 shrink-0">
                              <Sparkles className="w-3 h-3 text-[#8ed462]" />
                              {st.synergyScore}% Match
                            </span>
                          </div>

                          {/* Archetype Hero Spotlight */}
                          <div className="p-3 rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-sandstone)] text-[var(--text-ink)] text-center space-y-1.5 relative overflow-hidden">
                            <div className="text-sm sm:text-base font-medium tracking-tight flex items-center justify-center gap-1.5">
                              {st.archetypeTitle}
                            </div>
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2.5 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)]">
                                {st.archetypeBadge}
                              </span>
                              <span className="text-[10px] font-normal px-2 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-muted)]">
                                {st.matchCount}/{st.totalQuestions} Questions Matched
                              </span>
                            </div>

                            {/* Mini Alignment Track Bar */}
                            <div className="w-full bg-[var(--surface-card)] border border-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2 p-0.5">
                              <div
                                className="h-full rounded-full bg-[#8ed462] transition-all duration-700"
                                style={{ width: `${Math.max(5, Math.min(100, st.synergyScore))}%` }}
                              />
                            </div>
                          </div>

                          {/* Insights Grid */}
                          <div className="space-y-2 text-xs">
                            {/* Mutual Dealbreaker */}
                            {st.biggestRedFlagAlliance && (
                              <div className={`p-2.5 rounded-[14px] border ${
                                isDarkMode ? 'bg-red-950/40 border-red-800/60 text-red-100' : 'bg-rose-50 border-rose-200 text-rose-950'
                              }`}>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className="text-[10px] font-medium text-[#b42318] dark:text-rose-300 flex items-center gap-1 uppercase tracking-wide">
                                    🚩 Mutual Dealbreaker
                                  </span>
                                  <span className="text-[9px] font-medium px-1.5 py-0.2 bg-rose-200/50 dark:bg-rose-900/50 rounded-full text-rose-900 dark:text-rose-200">
                                    Both Voted Red
                                  </span>
                                </div>
                                <p className={`font-medium text-[11px] leading-snug ${isDarkMode ? 'text-zinc-100' : 'text-[#2c2e2a]'}`}>
                                  "{st.biggestRedFlagAlliance}"
                                </p>
                              </div>
                            )}

                            {/* Shared Green Flag */}
                            {st.biggestGreenFlagAlliance && (
                              <div className={`p-2.5 rounded-[14px] border ${
                                isDarkMode ? 'bg-emerald-950/40 border-[#8ed462]/40 text-emerald-100' : 'bg-[#8ed462]/15 border-[#8ed462]/50 text-[#2c2e2a]'
                              }`}>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className="text-[10px] font-medium text-[#2c2e2a] dark:text-[#8ed462] flex items-center gap-1 uppercase tracking-wide">
                                    🟢 Shared Green Flag
                                  </span>
                                  <span className="text-[9px] font-medium px-1.5 py-0.2 bg-[#8ed462]/30 rounded-full text-[#2c2e2a] dark:text-[#8ed462]">
                                    Both Voted Green
                                  </span>
                                </div>
                                <p className={`font-medium text-[11px] leading-snug ${isDarkMode ? 'text-zinc-100' : 'text-[#2c2e2a]'}`}>
                                  "{st.biggestGreenFlagAlliance}"
                                </p>
                              </div>
                            )}

                            {/* Spiciest Debate */}
                            {st.spiciestDebate && (
                              <div className={`p-2.5 rounded-[14px] border ${
                                isDarkMode ? 'bg-amber-950/40 border-[#f5e211]/40 text-amber-100' : 'bg-[#f5e211]/15 border-[#f5e211]/60 text-[#2c2e2a]'
                              }`}>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className="text-[10px] font-medium text-[#2c2e2a] dark:text-[#f5e211] flex items-center gap-1 uppercase tracking-wide">
                                    ⚡ Spiciest Debate
                                  </span>
                                  <span className="text-[9px] font-medium px-1.5 py-0.2 bg-[#f5e211]/35 rounded-full text-[#2c2e2a] dark:text-[#f5e211]">
                                    Split Verdict
                                  </span>
                                </div>
                                <p className={`font-medium text-[11px] leading-snug mb-1.5 ${isDarkMode ? 'text-zinc-100' : 'text-[#2c2e2a]'}`}>
                                  "{st.spiciestDebate.scenario}"
                                </p>
                                <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-medium">
                                  <span className="px-2 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)]">
                                    You: {st.spiciestDebate.myChoice}
                                  </span>
                                  <span className="text-[var(--text-muted)]">vs</span>
                                  <span className="px-2 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)]">
                                    Partner: {st.spiciestDebate.partnerChoice}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Standards Radar */}
                            <div className="p-2 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-sandstone)] text-[var(--text-ink)] text-[10px] font-medium flex items-center gap-2">
                              <Scale className="w-3.5 h-3.5 shrink-0 text-[#f5e211]" />
                              <span className="leading-tight">{st.strictnessVerdict}</span>
                            </div>
                          </div>

                          {/* Footer Prompt */}
                          <div className="pt-1 text-center border-t border-[var(--border-hairline)]">
                            <span className="text-[10px] font-medium inline-flex items-center gap-1 text-[var(--text-muted)]">
                              💬 Drop your takes in the chat!
                            </span>
                          </div>
                        </div>
                      );
                    })() : msg.game_data ? (() => {
                      const gd = msg.game_data;
                      const isInviter = isMe;
                      const isPending = gd.status === 'invited';
                      const isAccepted = gd.status === 'accepted';
                      const isDeclined = gd.status === 'declined';
                      const isCompleted = gd.status === 'completed';

                      return (
                        <div className="space-y-2.5 my-0.5 w-full max-w-[310px] sm:max-w-[340px] select-text">
                          {/* Mini Header Card */}
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-[10px] bg-[#f5e211] text-[#2c2e2a] border border-[var(--border-hairline)] flex items-center justify-center text-base font-medium shrink-0">
                                {gd.game_emoji || '🎮'}
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-xs font-medium tracking-tight leading-tight text-[var(--text-ink)]">
                                  {gd.game_name || 'Campus Mini-Game'}
                                </h4>
                                <span className="text-[10px] font-normal block leading-tight text-[var(--text-muted)]">
                                  {isCompleted
                                    ? 'Match Finished'
                                    : isInviter
                                    ? 'Game Invitation Sent'
                                    : `${msg.sender_username} invited you`}
                                </span>
                              </div>
                            </div>

                            {/* Status Badge */}
                            {isPending && (
                              <span className="px-2.5 py-0.5 bg-[#f5e211]/25 text-[#2c2e2a] dark:text-[#f5e211] font-medium text-[10px] rounded-full border border-[#f5e211]/50 shrink-0">
                                ⏳ Pending
                              </span>
                            )}
                            {isAccepted && (
                              <span className="px-2.5 py-0.5 bg-[#8ed462]/25 text-[#2c2e2a] dark:text-[#8ed462] font-medium text-[10px] rounded-full border border-[#8ed462]/50 shrink-0">
                                🎮 Playing
                              </span>
                            )}
                            {isDeclined && (
                              <span className="px-2.5 py-0.5 bg-[var(--surface-sandstone)] text-[var(--text-muted)] font-medium text-[10px] rounded-full border border-[var(--border-hairline)] shrink-0">
                                ✕ Declined
                              </span>
                            )}
                            {isCompleted && (
                              <span className="px-2.5 py-0.5 bg-[#8ed462]/25 text-[#2c2e2a] dark:text-[#8ed462] font-medium text-[10px] rounded-full border border-[#8ed462]/50 shrink-0">
                                🏁 Result
                              </span>
                            )}
                          </div>

                          {/* Completed Game Feedback Banner */}
                          {isCompleted && (
                            <div className="space-y-2.5">
                              <div className={`p-3 rounded-[20px] border border-[var(--border-hairline)] text-center space-y-1.5 text-[#2c2e2a] ${
                                gd.winner_id === 'draw'
                                  ? 'bg-[#f5e211]'
                                  : gd.winner_id === currentUser.id
                                  ? 'bg-[#8ed462]'
                                  : 'bg-[#ff705d]'
                              }`}>
                                <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium tracking-tight text-[#2c2e2a]">
                                  {gd.winner_id === 'draw' ? (
                                    <span>🤝 Match Ended in a Draw!</span>
                                  ) : gd.winner_id === currentUser.id ? (
                                    <span>🏆 Victory! You Won!</span>
                                  ) : (
                                    <span>🎉 {gd.game_state?.winnerName || partner.username} Won!</span>
                                  )}
                                </div>

                                {/* Connect 4 Match Result Breakdown */}
                                {gd.game_id === 'connect4' && gd.game_state?.scores && (
                                  <div className="p-2 bg-[var(--surface-sandstone)] rounded-full border border-[var(--border-hairline)] text-[11px] font-medium flex items-center justify-around gap-2 text-[var(--text-ink)]">
                                    <span className="flex items-center gap-1">
                                      <span className="w-2.5 h-2.5 rounded-full bg-[#ff705d] border border-[#2c2e2a]/20" />
                                      {gd.game_state.p1Name}: {gd.game_state.scores.p1}
                                    </span>
                                    <span className="text-[var(--text-muted)]">•</span>
                                    <span className="flex items-center gap-1">
                                      <span className="w-2.5 h-2.5 rounded-full bg-[#f5e211] border border-[#2c2e2a]/20" />
                                      {gd.game_state.p2Name}: {gd.game_state.scores.p2}
                                    </span>
                                  </div>
                                )}

                                {/* Tic-Tac-Toe Match Result Breakdown */}
                                {gd.game_id === 'tictactoe' && gd.game_state?.scores && (
                                  <div className="p-2 bg-[var(--surface-sandstone)] rounded-full border border-[var(--border-hairline)] text-[11px] font-medium flex items-center justify-around gap-2 text-[var(--text-ink)]">
                                    <span className="flex items-center gap-1 text-[var(--accent-maroon-ink)]">
                                      ✕ {gd.game_state.p1Name}: {gd.game_state.scores.p1}
                                    </span>
                                    <span className="text-[var(--text-muted)]">•</span>
                                    <span className="flex items-center gap-1 text-[var(--color-danger-ink)]">
                                      ◯ {gd.game_state.p2Name}: {gd.game_state.scores.p2}
                                    </span>
                                  </div>
                                )}

                                {/* Rock Paper Scissors Series Breakdown */}
                                {gd.game_id === 'rockpaperscissors' && (
                                  <div className="p-2 bg-[var(--surface-sandstone)] rounded-full border border-[var(--border-hairline)] text-[11px] font-medium flex items-center justify-around gap-2 text-[var(--text-ink)]">
                                    <span className="flex items-center gap-1">
                                      ✌️ {gd.game_state?.p1Name || currentUser.username}: {gd.game_state?.scores?.me ?? 3}
                                    </span>
                                    <span className="text-[var(--text-muted)]">•</span>
                                    <span className="flex items-center gap-1">
                                      ✌️ {gd.game_state?.p2Name || partner.username}: {gd.game_state?.scores?.partner ?? 0}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Action: Play Another Round */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenGames();
                                }}
                                className="w-full btn-pill-ghost py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Play Another Game</span>
                              </button>
                            </div>
                          )}

                          {/* Invitation Body / Action Section */}
                          {isPending && (
                            <div>
                              {isInviter ? (
                                <div className="p-2.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-sandstone)] text-center space-y-1">
                                  <p className="text-xs font-medium text-[var(--text-ink)]">
                                    Waiting for <span className="font-medium">{partner.username}</span> to accept...
                                  </p>
                                  <span className="text-[10px] text-[var(--text-muted)] block">
                                    The match will start automatically once accepted!
                                  </span>
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <p className="text-xs font-medium leading-relaxed text-[var(--text-ink)]">
                                    Ready to play a quick round of <span>{gd.game_name}</span> together?
                                  </p>
                                  <div className="flex items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleAcceptGameInvite(msg);
                                      }}
                                      className="flex-1 btn-pill-grass py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      <Gamepad2 className="w-3.5 h-3.5" />
                                      <span>Accept &amp; Play</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeclineGameInvite(msg);
                                      }}
                                      className="btn-pill-ghost py-2 px-3 text-xs flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <span>Decline</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {isAccepted && (
                            <div className="p-2.5 bg-[#8ed462]/20 border border-[#8ed462]/50 rounded-[14px] flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-ink)]">
                                <Check className="w-4 h-4 text-[#2c2e2a] dark:text-[#8ed462]" />
                                <span>Invitation accepted!</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReopenGame(gd.game_id as GameType);
                                }}
                                className="btn-pill-grass px-3 py-1 text-[11px] cursor-pointer"
                              >
                                Open Game
                              </button>
                            </div>
                          )}

                          {isDeclined && (
                            <div className="p-2.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[14px] text-center">
                              <p className="text-xs font-medium text-[var(--text-muted)]">
                                {isInviter ? `${partner.username} declined this invitation.` : 'You declined this game invitation.'}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })() : msg.message ? (
                      <p className="leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">{msg.message}</p>
                    ) : null}

                    {msg.image_url && (
                      <div className="mt-2 rounded-[14px] overflow-hidden border border-[var(--border-hairline)]">
                        <img
                          src={msg.image_url}
                          alt="Uploaded media"
                          className="max-h-60 w-auto object-cover rounded-[14px]"
                        />
                      </div>
                    )}

                    {/* Quick Action Toolbar on Hover */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-3 right-2 border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)] rounded-full px-2 py-0.5 flex items-center gap-1 z-10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePickerMsgId(activePickerMsgId === msg.id ? null : msg.id);
                        }}
                        className="p-1 hover:text-[#f5e211] cursor-pointer"
                        title="React"
                      >
                        <Smile className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplyTo(msg);
                        }}
                        className="p-1 hover:text-[#2ba0ff] cursor-pointer"
                        title="Reply"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyMessageText(msg.id, msg.message);
                        }}
                        className="p-1 hover:text-[#8ed462] cursor-pointer"
                        title="Copy"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-[#8ed462]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Inline Quick Reply Button next to message */}
                  <button
                    type="button"
                    onClick={() => setReplyTo(msg)}
                    className="p-1.5 active:scale-95 rounded-full transition-colors shrink-0 text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)] cursor-pointer"
                    title="Reply to message"
                  >
                    <CornerUpLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              </SwipeableMessageRow>

              {/* Animated Reaction Badges Row */}
              {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {Object.entries(msg.reactions).map(([key, users]) => (
                    <AnimatedReactionBadge
                      key={key}
                      reactionKey={key}
                      count={users.length}
                      isMe={currentUser ? users.includes(currentUser.id) : false}
                      onClick={() => toggleReaction(msg.id, key)}
                    />
                  ))}
                </div>
              )}

              {/* Profanity Warning Flag Indicator directly under profane message */}
              {msg.is_profane && (
                <div className="mt-1 flex items-center gap-1 px-2.5 py-0.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-ink)] text-[10px] font-medium rounded-full">
                  <span>Profanity Flagged (Strike {msg.strike_count || 1}/3)</span>
                </div>
              )}
            </div>
          );
        })}

        {/* Partner Typing Indicator — height-stable container prevents layout shift */}
        <div className="min-h-[28px] flex items-center transition-all duration-200">
          {partnerTyping && !partnerLeft && (
            <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)] w-fit animate-pulse">
              <span className="w-2 h-2 rounded-full animate-bounce bg-[#8ed462]" />
              <span>{partner.username} is typing...</span>
            </div>
          )}
        </div>

        {/* Partner Disconnected / Exited / Skipped — in-chat system card with Lottie Animation */}
        {partnerLeft && (
          <div className="flex flex-col items-center gap-2 py-4 my-2 animate-in fade-in slide-in-from-bottom-3 duration-300">
            {/* Wonder Why Skipped Lottie Animation */}
            <div className="w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center -mb-2">
              <DotLottieReact
                src="/animated-assets/wonder_why_skipped.lottie"
                loop={true}
                autoplay={true}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="text-center max-w-sm space-y-2 w-full flex flex-col items-center">
              {/* Status Pill Badge */}
              <div className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-medium border ${
                partnerLeftReason === 'inactivity'
                  ? 'bg-[#f5e211]/25 border-[#f5e211]/60 text-[var(--text-ink)]'
                  : 'bg-[var(--color-danger-bg)] border-[var(--color-danger-border)] text-[var(--color-danger-ink)]'
              }`}>
                <span>
                  {partnerLeftReason === 'left' || partnerLeftReason === 'exited'
                    ? 'Your partner left the chat'
                    : partnerLeftReason === 'skipped'
                    ? `@${partner?.username || 'Partner'} skipped the chat`
                    : partnerLeftReason === 'inactivity'
                    ? `@${partner?.username || 'Partner'} disconnected (inactivity)`
                    : 'Chat ended'}
                </span>
              </div>

              {/* Ended Chat Indicator with Report / Block & Feedback Prompt */}
              <div className="text-xs space-y-1.5 pt-1 text-[var(--text-ink)]">
                <p className="font-normal">
                  {partnerLeftReason === 'left' || partnerLeftReason === 'exited' ? (
                    <>Your partner ended the chat.</>
                  ) : partnerLeftReason === 'skipped' ? (
                    <>{partner?.username || 'Partner'} skipped the chat.</>
                  ) : partnerLeftReason === 'inactivity' ? (
                    <>{partner?.username || 'Partner'} was disconnected due to inactivity.</>
                  ) : (
                    <>Chat ended.</>
                  )}{' '}
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)] hover:underline cursor-pointer"
                  >
                    Report?
                  </button>{' '}
                  ·{' '}
                  <button
                    type="button"
                    onClick={blockPartner}
                    className="font-medium text-[var(--color-danger-ink)] hover:underline cursor-pointer"
                  >
                    Block
                  </button>
                </p>

                <p className="text-[11px] font-medium tracking-wider uppercase pt-1 text-[var(--text-muted)]">
                  FOUND A BUG OR HAVE SUGGESTIONS?{' '}
                  <button
                    type="button"
                    onClick={() => setShowFeedbackModal(true)}
                    className="text-[#701a31] dark:text-[var(--accent-maroon-ink)] hover:underline font-medium normal-case text-xs cursor-pointer"
                  >
                    Send it here!
                  </button>
                </p>
              </div>
            </div>
          </div>
        )}
        </div>

        <div ref={messagesEndRef} />
      </div>

      {/* Disconnected action bar — replaces input when partner leaves */}
      {partnerLeft ? (
        <div
          style={{
            backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerBg,
            borderColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerBorder,
            color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerText,
          }}
          className={`p-3 sm:px-4 sm:py-3.5 flex flex-col gap-2.5 shrink-0 z-20 animate-in slide-in-from-bottom-1 duration-200 transition-colors border-t border-[var(--border-hairline)] pb-[max(0.75rem,env(safe-area-inset-bottom))] ${
            isAdminRoom ? 'bg-slate-950 border-slate-800 text-white' : isDarkMode ? 'bg-[var(--surface-card)] text-[var(--text-ink)]' : ''
          } ${activePickerMsgId ? 'pointer-events-none' : ''}`}
        >
          {/* Bottom Action Controls: Stay Here, Find Next Chat */}
          <div className="flex items-center justify-end gap-2.5 w-full">
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={leaveRoom}
                style={{
                  backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonBg,
                  color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerButtonText,
                }}
                className="btn-pill-ghost text-xs px-5 py-2 flex-1 sm:flex-initial text-center justify-center cursor-pointer"
              >
                <span>Stay Here</span>
              </button>
              <button
                type="button"
                onClick={nextMatch}
                style={{
                  color: activeThemeConfig.id === 'yellow' ? '#2c2e2a' : '#ffffff',
                  backgroundColor: activeThemeConfig.btnBg || '#701a31',
                }}
                className="rounded-full font-medium text-xs px-5 py-2 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Find Next Chat</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerBg,
            borderColor: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerBorder,
            color: isAdminRoom || isDarkMode ? undefined : activeThemeConfig.headerText,
          }}
          className={`p-2.5 sm:p-3.5 relative shrink-0 z-20 transition-colors duration-300 border-t border-[var(--border-hairline)] pb-[max(0.6rem,env(safe-area-inset-bottom))] ${
            isAdminRoom ? 'bg-slate-950 border-slate-800 text-white' : isDarkMode ? 'bg-[var(--surface-card)] text-[var(--text-ink)]' : ''
          } ${activePickerMsgId ? 'pointer-events-none' : ''}`}
        >
          {/* Emoji Picker Popover */}
          {showEmojiPicker && (
            <div
              className={`absolute bottom-full left-2 sm:left-4 mb-2 p-2.5 rounded-[20px] flex items-center gap-1.5 flex-wrap max-w-[320px] sm:max-w-md z-30 border animate-in slide-in-from-bottom-2 duration-150 ${
                isAdminRoom
                  ? 'bg-slate-900 border-slate-700 text-white'
                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-ink)]'
              }`}
            >
              {EMOJI_PRESETS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleInsertEmoji(emoji)}
                  className="text-xl sm:text-2xl hover:scale-125 active:scale-95 transition-transform p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] leading-none cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowEmojiPicker(false)}
                className="p-1.5 ml-auto text-[var(--text-muted)] hover:text-[var(--text-ink)] rounded-full transition-colors cursor-pointer"
                title="Close picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Detached Reply Preview Bar (Outside the Rounded Composer Pill) */}
          {replyTo && (
            <div className="max-w-4xl mx-auto w-full mb-2">
              <div
                className={`px-3.5 py-2 rounded-[20px] border border-[var(--border-hairline)] flex items-center justify-between text-xs gap-2 ${
                  isAdminRoom
                    ? 'bg-slate-900 border-slate-700 text-slate-200'
                    : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
                }`}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <CornerUpLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium truncate">Replying to {replyTo.sender_username || 'Student'}:</span>
                  <span className="truncate opacity-80 italic font-normal">"{replyTo.message}"</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="p-1 hover:bg-black/10 dark:hover:bg-white/10 rounded-full shrink-0 cursor-pointer"
                  title="Cancel reply"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSend} className="flex items-end gap-2 max-w-4xl mx-auto w-full">
            {/* Left Action Button (Campus Games) */}
            <div className="flex items-center gap-1 shrink-0 mb-0.5">
              <button
                type="button"
                onClick={handleOpenGames}
                style={{
                  backgroundColor: showGamesModal
                    ? '#f5e211'
                    : isAdminRoom || isDarkMode
                    ? undefined
                    : activeThemeConfig.headerButtonBg,
                  color: showGamesModal
                    ? '#2c2e2a'
                    : isAdminRoom || isDarkMode
                    ? undefined
                    : activeThemeConfig.headerButtonText,
                  borderColor: isAdminRoom || isDarkMode ? undefined : 'var(--border-hairline)',
                }}
                className="w-10 h-10 rounded-full border border-[var(--border-hairline)] flex items-center justify-center transition-transform hover:scale-105 active:scale-90 shrink-0 cursor-pointer"
                title="Play Campus Games & Icebreakers with Partner"
              >
                <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* Center Textarea Rounded Pill Capsule */}
            <div
              className={`flex-1 min-w-0 relative flex items-center rounded-full border border-[var(--border-hairline)] transition-colors duration-150 overflow-hidden ${
                isAdminRoom
                  ? 'bg-slate-900 border-slate-700 text-white focus-within:border-[#f5e211]'
                  : 'bg-[var(--surface-card)] text-[var(--text-ink)] focus-within:border-[var(--text-ink)]'
              }`}
            >
              <label htmlFor="chat-room-input" className="sr-only">Message</label>
              <textarea
                id="chat-room-input"
                ref={textareaRef}
                value={text}
                onChange={handleTextChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Type a message..."
                rows={1}
                className={`w-full px-4 py-2.5 text-[16px] sm:text-sm leading-relaxed bg-transparent resize-none overflow-y-auto focus:outline-none border-none ${
                  isAdminRoom
                    ? 'text-white placeholder-slate-400'
                    : 'text-[var(--text-ink)] placeholder-[var(--text-muted)]'
                }`}
                style={{ minHeight: '40px', maxHeight: '130px' }}
              />
            </div>

            {/* Right Send Button */}
            <button
              type="submit"
              disabled={!text.trim() && !replyTo}
              style={
                text.trim() || replyTo
                  ? {
                      backgroundColor: activeThemeConfig.btnBg || '#701a31',
                      color: activeThemeConfig.id === 'yellow' ? '#2c2e2a' : '#ffffff',
                      borderColor: 'var(--border-hairline)',
                    }
                  : undefined
              }
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border font-medium flex items-center justify-center shrink-0 transition-transform duration-200 mb-0.5 ${
                text.trim() || replyTo
                  ? 'hover:scale-105 active:scale-90 cursor-pointer opacity-100'
                  : 'bg-[var(--surface-sandstone)] text-[var(--text-muted)] border-[var(--border-hairline)] cursor-not-allowed opacity-45'
              }`}
              title="Send Message"
            >
              <Send className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </button>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <ReportModal
          reportedUsername={partner.username}
          onClose={() => setShowReportModal(false)}
        />
      )}

      {/* Campus Games & Icebreakers Bottom Sheet Modal */}
      <CampusGamesModal
        isOpen={showGamesModal}
        onClose={() => {
          setShowGamesModal(false);
          setTargetGame('menu');
        }}
        currentUser={currentUser}
        partner={partner}
        isDarkMode={isDarkMode || isAdminRoom}
        initialGame={targetGame}
      />


      {/* 60s Inactivity Timeout Warning Modal */}
      {showInactivityAlert && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[28px] max-w-md w-full p-6 text-center space-y-4 text-[var(--text-ink)]">
            <div className="w-14 h-14 rounded-full bg-[#f5e211] border border-[var(--border-hairline)] flex items-center justify-center mx-auto animate-bounce">
              <AlertTriangle className="w-7 h-7 text-[#2c2e2a]" />
            </div>

            <div>
              <h3 className="text-xl font-medium tracking-tight text-[var(--text-ink)]">
                Are You Still There?
              </h3>
              <p className="text-xs sm:text-sm mt-1.5 leading-relaxed text-[var(--text-muted)]">
                You&apos;ve been inactive for <span className="font-medium text-[var(--text-ink)]">60 seconds</span>. Please confirm you are still active, or this chat will automatically end in:
              </p>
            </div>

            <div className="py-2">
              <div className="inline-flex items-center gap-2 bg-[#ff705d] text-[#2c2e2a] font-medium text-2xl px-6 py-2 rounded-full border border-[var(--border-hairline)]">
                <Hourglass className="w-6 h-6 animate-spin" />
                <span>00:{inactivityCountdown.toString().padStart(2, '0')}s</span>
              </div>
            </div>

            <button
              type="button"
              onClick={resetInactivity}
              className="btn-pill-grass w-full py-3.5 text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-5 h-5" />
              <span>I&apos;m Still Here!</span>
            </button>
          </div>
        </div>
      )}

      {/* Feedback & Bug Report Modal */}
      <FeedbackModal />

      {/* Block User Confirmation Modal */}
      {showBlockModal && (
        <BlockUserModal
          username={partner.username}
          onConfirm={blockPartner}
          onClose={() => setShowBlockModal(false)}
        />
      )}

      {/* Choose Your Theme Modal */}
      <ThemeModal
        isOpen={showThemeModal}
        onClose={() => setShowThemeModal(false)}
        currentTheme={chatTheme}
        onApplyTheme={(themeId) => {
          setChatTheme(themeId);
          if (typeof window !== 'undefined') {
            localStorage.setItem('capitalk_chat_theme_name', themeId);
          }
          roomManager.sendThemeSignal(themeId);
        }}
        isDarkMode={isDarkMode}
      />
    </div>
  );
};
