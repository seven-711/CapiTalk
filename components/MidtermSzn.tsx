import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { getAvatarForPseudonym } from '../lib/constants';
import { db, isFirebaseConfigured, COLLECTIONS } from '../lib/firebase/client';
import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { getOrCreatePersistentUUID } from '../lib/utils/uuid';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import {
  ArrowLeft,
  Globe,
  MoreHorizontal,
  Send,
  X,
  Flame,
  MessageSquare,
  ThumbsUp,
  Heart,
  Trash2,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/utils/formatRelativeTime';
import { ModalShell } from './ModalShell';

// ─── Facebook-style SVGs ──────────────────────────────────────────────────────

const FbLikeSvg = ({ filled = false, color = '#65676b', className = 'w-4 h-4' }: { filled?: boolean; color?: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={filled ? color : 'currentColor'}>
    <path d="M14.0001 3.5C14.0001 2.67157 13.3285 2 12.5001 2C11.9669 2 11.4795 2.28483 11.2096 2.74415L7.79153 8.55486C7.54589 8.97246 7.09886 9.22727 6.61391 9.22727H4.00008C2.89551 9.22727 2.00008 10.1227 2.00008 11.2273V19.2273C2.00008 20.3318 2.89551 21.2273 4.00008 21.2273H17.4305C18.8471 21.2273 20.0617 20.2188 20.3113 18.8213L21.5613 11.8213C21.8722 10.0798 20.5222 8.5 18.75 8.5H14.7501C14.3359 8.5 14.0001 8.16421 14.0001 7.75V3.5Z" />
  </svg>
);

const FbCommentSvg = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path fillRule="evenodd" d="M4.5 3.75A2.25 2.25 0 002.25 6v10.5A2.25 2.25 0 004.5 18.75h2.25v3.19c0 .67.8 1.02 1.3.57l3.76-3.76h7.69A2.25 2.25 0 0021.75 16.5V6a2.25 2.25 0 00-2.25-2.25H4.5zM6 8.25a.75.75 0 01.75-.75h10.5a.75.75 0 010 1.5H6.75A.75.75 0 016 8.25zm0 3.75a.75.75 0 01.75-.75h7.5a.75.75 0 010 1.5H6.75A.75.75 0 016 12z" clipRule="evenodd" />
  </svg>
);

// ─── Reaction Configuration ───────────────────────────────────────────────────

interface ReactionDef {
  key: string;
  label: string;
  emoji: string;
  textColor: string;
  cebuanoMeaning: string;
  bgBubbleColor: string;
}

const REACTIONS: ReactionDef[] = [
  {
    key: 'like',
    label: 'Like',
    emoji: '👍',
    textColor: '#1877f2',
    cebuanoMeaning: 'Bala na si Batman',
    bgBubbleColor: '#1877f2',
  },
  {
    key: 'heart',
    label: 'Love',
    emoji: '❤️',
    textColor: '#f33e5b',
    cebuanoMeaning: 'Excited Gamay',
    bgBubbleColor: '#f33e5b',
  },
  {
    key: 'care',
    label: 'Care',
    emoji: '🥰',
    textColor: '#f7b125',
    cebuanoMeaning: 'Siya Ra Gasulod Sako Huna-Huna',
    bgBubbleColor: '#f7b125',
  },
  {
    key: 'haha',
    label: 'Haha',
    emoji: '😆',
    textColor: '#f7b125',
    cebuanoMeaning: 'Dili Lang Sa',
    bgBubbleColor: '#f7b125',
  },
  {
    key: 'wow',
    label: 'Wow',
    emoji: '😮',
    textColor: '#f7b125',
    cebuanoMeaning: 'Kadali Raba, Midterm Na Dayon?',
    bgBubbleColor: '#f7b125',
  },
  {
    key: 'sad',
    label: 'Sad',
    emoji: '😢',
    textColor: '#f7b125',
    cebuanoMeaning: 'Wala Pa Ka Review',
    bgBubbleColor: '#f7b125',
  },
];

interface CommentReply {
  id: string;
  authorId?: string;
  author: string;
  department: string;
  avatarUrl?: string;
  createdAt: number;
  text: string;
  isLiked?: boolean;
  likesCount?: number;
}

interface CommentItem {
  id: string;
  authorId?: string;
  author: string;
  department: string;
  avatarUrl?: string;
  avatarColor?: string;
  createdAt: number;
  text: string;
  reactionCount?: number;
  isLiked?: boolean;
  likesCount?: number;
  replies?: CommentReply[];
}

// ─── Circular Reaction Badge Component ───────────────────────────────────────

const renderReactionBadge = (key: string) => {
  switch (key) {
    case 'like':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#2ba0ff] flex items-center justify-center border border-[var(--surface-card)] shrink-0">
          <ThumbsUp className="w-2.5 h-2.5 text-[#2c2e2a] fill-current" />
        </div>
      );
    case 'heart':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#701a31] flex items-center justify-center border border-[var(--surface-card)] shrink-0">
          <Heart className="w-2.5 h-2.5 text-white fill-white" />
        </div>
      );
    case 'care':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#f5e211] flex items-center justify-center text-[12px] border border-[var(--surface-card)] leading-none shrink-0 select-none">
          🥰
        </div>
      );
    case 'haha':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#f5e211] flex items-center justify-center text-[12px] border border-[var(--surface-card)] leading-none shrink-0 select-none">
          😆
        </div>
      );
    case 'wow':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#f5e211] flex items-center justify-center text-[12px] border border-[var(--surface-card)] leading-none shrink-0 select-none">
          😮
        </div>
      );
    case 'sad':
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#f5e211] flex items-center justify-center text-[12px] border border-[var(--surface-card)] leading-none shrink-0 select-none">
          😢
        </div>
      );
    default:
      return (
        <div key={key} className="w-5 h-5 rounded-full bg-[#2ba0ff] flex items-center justify-center border border-[var(--surface-card)] shrink-0">
          <ThumbsUp className="w-2.5 h-2.5 text-[#2c2e2a] fill-current" />
        </div>
      );
  }
};

// ─── Component ────────────────────────────────────────────────────────────────

export const MidtermSzn: React.FC = () => {
  const { setViewState, currentUser } = useChatStore();

  const currentUserId = currentUser?.id || (typeof window !== 'undefined' ? getOrCreatePersistentUUID() : 'guest_anon');

  // Real-time clock updated on interval
  const [now, setNow] = useState<number>(Date.now());
  const [postCreatedAt] = useState<number>(() => {
    if (typeof window === 'undefined') return Date.now();
    try {
      const stored = localStorage.getItem('capitalk_midterm_post_created_ts');
      if (stored) return Number(stored);
      const initial = Date.now();
      localStorage.setItem('capitalk_midterm_post_created_ts', String(initial));
      return initial;
    } catch {
      return Date.now();
    }
  });

  // Ticking timer for real-time relative time
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 10000); // Check every 10s
    return () => clearInterval(timer);
  }, []);

  // User reactions map (userId -> reactionKey) for robust real-time synchronization
  const [userReactionsMap, setUserReactionsMap] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const stored = localStorage.getItem('capitalk_midterm_user_reactions_map');
      if (stored) return JSON.parse(stored);
    } catch {}
    return {};
  });

  const calculateTalliesFromMap = (map: Record<string, string>): Record<string, number> => {
    const tallies: Record<string, number> = { like: 0, heart: 0, care: 0, haha: 0, wow: 0, sad: 0 };
    Object.values(map || {}).forEach((rKey) => {
      if (rKey && tallies[rKey] !== undefined) {
        tallies[rKey]++;
      }
    });
    return tallies;
  };

  // Fresh reaction counts starting at 0
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') {
      return { like: 0, heart: 0, care: 0, haha: 0, wow: 0, sad: 0 };
    }
    try {
      const stored = localStorage.getItem('capitalk_midterm_reactions_zero');
      if (stored) return JSON.parse(stored);
    } catch {}
    return { like: 0, heart: 0, care: 0, haha: 0, wow: 0, sad: 0 };
  });

  const [userReaction, setUserReaction] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem('capitalk_midterm_user_reaction_zero') || null;
    } catch {
      return null;
    }
  });

  const [showPicker, setShowPicker] = useState(false);
  const [hoveredReactionKey, setHoveredReactionKey] = useState<string | null>(null);

  // Track owned comments for this browser/user
  const [myCommentIds, setMyCommentIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = localStorage.getItem('capitalk_my_midterm_comment_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const recordMyCommentId = (id: string) => {
    setMyCommentIds(prev => {
      const next = [...prev, id];
      try { localStorage.setItem('capitalk_my_midterm_comment_ids', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Fresh comments list starting empty (0 comments), safely parsing timestamps
  const [comments, setComments] = useState<CommentItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = localStorage.getItem('capitalk_midterm_comments_zero');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.map((item: any) => ({
            ...item,
            createdAt: item.createdAt ? Number(item.createdAt) || Date.now() : Date.now(),
          }));
        }
      }
    } catch {}
    return [];
  });

  const [commentToDelete, setCommentToDelete] = useState<{ commentId: string; replyId?: string; author: string } | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [activeReplyCommentId, setActiveReplyCommentId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [floatingEmojis, setFloatingEmojis] = useState<{ id: number; emoji: string; x: number }[]>([]);

  // Timers & refs
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressActiveRef = useRef(false);
  const floatIdRef = useRef(0);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const replyInputRef = useRef<HTMLInputElement>(null);

  const commentLongPressTimer = useRef<NodeJS.Timeout | null>(null);
  const commentLongPressTriggered = useRef(false);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const rawCommentsRef = useRef<any[]>([]);
  const rawRepliesRef = useRef<any[]>([]);

  // Check if comment/reply belongs to current user
  const isCommentMine = (commentId: string, authorId?: string, authorName?: string, replyId?: string) => {
    const targetId = replyId || commentId;
    return (
      myCommentIds.includes(targetId) ||
      (authorId && currentUserId && authorId === currentUserId) ||
      (authorName && currentUser?.username && authorName === currentUser.username)
    );
  };

  // Sync and Persist Reactions across devices & tabs
  const syncAndSaveReactions = (newMap: Record<string, string>) => {
    const tallies = calculateTalliesFromMap(newMap);
    setUserReactionsMap(newMap);
    setReactionCounts(tallies);

    try {
      localStorage.setItem('capitalk_midterm_user_reactions_map', JSON.stringify(newMap));
      localStorage.setItem('capitalk_midterm_reactions_zero', JSON.stringify(tallies));
    } catch {}

    broadcastChannelRef.current?.postMessage({
      type: 'midterm_sync_reactions_map',
      payload: newMap,
    });
  };

  // Sync and Persist Comments across users & tabs
  const syncAndSaveComments = (newComments: CommentItem[]) => {
    setComments(newComments);
    try {
      localStorage.setItem('capitalk_midterm_comments_zero', JSON.stringify(newComments));
    } catch {}

    broadcastChannelRef.current?.postMessage({
      type: 'midterm_sync_comments',
      payload: newComments,
    });
  };

  // Live Firestore Subscriptions (replaces 2.5s polling & Supabase Realtime)
  useEffect(() => {
    const rebuildComments = () => {
      const replyMap = new Map<string, CommentReply[]>();
      rawRepliesRef.current.forEach((r: any) => {
        const list = replyMap.get(r.comment_id) || [];
        list.push({
          id: r.id,
          authorId: r.author_id,
          author: r.author,
          department: r.department,
          avatarUrl: r.avatar_url,
          createdAt: Number(r.created_at) || Date.now(),
          text: r.text,
          likesCount: r.likes_count || 0,
          isLiked: Array.isArray(r.liked_by_users) && r.liked_by_users.includes(currentUserId),
        });
        replyMap.set(r.comment_id, list);
      });

      const mapped: CommentItem[] = rawCommentsRef.current.map((c: any) => ({
        id: c.id,
        authorId: c.author_id,
        author: c.author,
        department: c.department,
        avatarUrl: c.avatar_url,
        avatarColor: c.avatar_color || '#701a31',
        createdAt: Number(c.created_at) || Date.now(),
        text: c.text,
        likesCount: c.likes_count || 0,
        isLiked: Array.isArray(c.liked_by_users) && c.liked_by_users.includes(currentUserId),
        replies: (replyMap.get(c.id) || []).sort((a, b) => a.createdAt - b.createdAt),
      }));

      setComments(mapped);
      try {
        localStorage.setItem('capitalk_midterm_comments_zero', JSON.stringify(mapped));
      } catch {}
    };

    const unsubs: (() => void)[] = [];

    if (isFirebaseConfigured && db) {
      try {
        const reactQ = query(
          collection(db, COLLECTIONS.MIDTERM_REACTIONS),
          where('post_id', '==', 'midterm_szn_post_1'),
          limit(300)
        );
        unsubs.push(
          onSnapshot(reactQ, (snap) => {
            const mapFromDB: Record<string, string> = {};
            snap.docs.forEach((d) => {
              const row: any = d.data();
              if (row.user_id && row.reaction_type) {
                mapFromDB[row.user_id] = row.reaction_type;
              }
            });
            const tallies = calculateTalliesFromMap(mapFromDB);
            setUserReactionsMap(mapFromDB);
            setReactionCounts(tallies);
            if (mapFromDB[currentUserId]) {
              setUserReaction(mapFromDB[currentUserId]);
              try { localStorage.setItem('capitalk_midterm_user_reaction_zero', mapFromDB[currentUserId]); } catch {}
            } else {
              setUserReaction(null);
            }
            try {
              localStorage.setItem('capitalk_midterm_user_reactions_map', JSON.stringify(mapFromDB));
              localStorage.setItem('capitalk_midterm_reactions_zero', JSON.stringify(tallies));
            } catch {}
          })
        );

        const commentQ = query(
          collection(db, COLLECTIONS.MIDTERM_COMMENTS),
          where('post_id', '==', 'midterm_szn_post_1'),
          orderBy('created_at', 'desc'),
          limit(100)
        );
        unsubs.push(
          onSnapshot(commentQ, (snap) => {
            rawCommentsRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            rebuildComments();
          })
        );

        const repliesQ = query(
          collection(db, COLLECTIONS.MIDTERM_COMMENT_REPLIES),
          where('post_id', '==', 'midterm_szn_post_1'),
          orderBy('created_at', 'asc'),
          limit(200)
        );
        unsubs.push(
          onSnapshot(repliesQ, (snap) => {
            rawRepliesRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            rebuildComments();
          })
        );
      } catch (err) {
        console.warn('Firestore Midterm Szn subscription error:', err);
      }
    }

    // Local BroadcastChannel for instant cross-tab sync
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('capitalk_midterm_channel');
        broadcastChannelRef.current = bc;
        bc.onmessage = (e) => {
          if (e.data?.type === 'midterm_sync_comments' && Array.isArray(e.data.payload)) {
            setComments(e.data.payload);
            try {
              localStorage.setItem('capitalk_midterm_comments_zero', JSON.stringify(e.data.payload));
            } catch {}
          } else if (e.data?.type === 'midterm_sync_reactions_map' && e.data.payload) {
            const incomingMap = e.data.payload;
            setUserReactionsMap(prev => {
              const merged = { ...prev, ...incomingMap };
              const tallies = calculateTalliesFromMap(merged);
              setReactionCounts(tallies);
              try {
                localStorage.setItem('capitalk_midterm_user_reactions_map', JSON.stringify(merged));
                localStorage.setItem('capitalk_midterm_reactions_zero', JSON.stringify(tallies));
              } catch {}
              if (merged[currentUserId]) {
                setUserReaction(merged[currentUserId]);
              }
              return merged;
            });
          }
        };
      } catch {}
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'capitalk_midterm_comments_zero' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setComments(parsed);
        } catch {}
      } else if (e.key === 'capitalk_midterm_reactions_zero' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed) setReactionCounts(parsed);
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      unsubs.forEach((u) => {
        try { u(); } catch {}
      });
      window.removeEventListener('storage', handleStorage);
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
        broadcastChannelRef.current = null;
      }
    };
  }, [currentUserId]);

  // Persist reactions
  useEffect(() => {
    try {
      localStorage.setItem('capitalk_midterm_reactions_zero', JSON.stringify(reactionCounts));
    } catch {}
  }, [reactionCounts]);

  const triggerFloat = (emoji: string) => {
    const id = floatIdRef.current++;
    const x = 20 + Math.random() * 60;
    setFloatingEmojis(prev => [...prev, { id, emoji, x }]);
    setTimeout(() => {
      setFloatingEmojis(prev => prev.filter(f => f.id !== id));
    }, 1600);
  };

  // Select reaction (Live cross-device sync & Supabase DB write)
  const handleSelectReaction = async (key: string) => {
    const react = REACTIONS.find(r => r.key === key);
    setShowPicker(false);
    setHoveredReactionKey(null);

    const nextMap = { ...userReactionsMap };
    let nextReaction: string | null = null;

    if (userReaction === key) {
      // Toggle off
      delete nextMap[currentUserId];
      nextReaction = null;
      setUserReaction(null);
      try { localStorage.removeItem('capitalk_midterm_user_reaction_zero'); } catch {}
    } else {
      // Set new reaction
      nextMap[currentUserId] = key;
      nextReaction = key;
      setUserReaction(key);
      try { localStorage.setItem('capitalk_midterm_user_reaction_zero', key); } catch {}
      if (react) triggerFloat(react.emoji);
    }

    // 1. Sync & Broadcast Map Immediately
    syncAndSaveReactions(nextMap);

    // 2. Persist to Cloud Firestore
    if (isFirebaseConfigured && db) {
      const reactionDocId = `midterm_szn_post_1_${currentUserId}`;
      try {
        if (!nextReaction) {
          await deleteDoc(doc(db, COLLECTIONS.MIDTERM_REACTIONS, reactionDocId));
        } else {
          await setDoc(
            doc(db, COLLECTIONS.MIDTERM_REACTIONS, reactionDocId),
            {
              id: reactionDocId,
              post_id: 'midterm_szn_post_1',
              user_id: currentUserId,
              user_name: currentUser?.username || 'CU Student',
              reaction_type: nextReaction,
              updated_at: new Date().toISOString(),
            },
            { merge: true }
          );
        }
      } catch (err) {
        console.warn('Could not persist reaction to Firestore:', err);
      }
    }
  };

  // Direct click on Like button
  const handleLikeButtonClick = () => {
    if (isLongPressActiveRef.current) {
      isLongPressActiveRef.current = false;
      return;
    }
    if (userReaction) {
      handleSelectReaction(userReaction);
    } else {
      handleSelectReaction('like');
    }
  };

  // Desktop Hover Handlers
  const handleMouseEnterLike = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setShowPicker(true);
    }, 280);
  };

  const handleMouseLeaveLike = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setShowPicker(false);
      setHoveredReactionKey(null);
    }, 350);
  };

  // Mobile / Touch Long-Press Handlers
  const handleTouchStartLike = () => {
    isLongPressActiveRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      isLongPressActiveRef.current = true;
      setShowPicker(true);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(30); } catch {}
      }
    }, 380);
  };

  const handleTouchEndLike = (e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    if (isLongPressActiveRef.current) {
      e.preventDefault();
    }
  };

  const handleTouchCancelLike = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
  };

  // Touch Long-Press Handlers for Comments (Mobile)
  const handleCommentTouchStart = (c: CommentItem, replyId?: string) => {
    commentLongPressTriggered.current = false;
    if (commentLongPressTimer.current) clearTimeout(commentLongPressTimer.current);
    commentLongPressTimer.current = setTimeout(() => {
      commentLongPressTriggered.current = true;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(35); } catch {}
      }
      const isMine = isCommentMine(c.id, c.authorId, c.author, replyId);
      if (isMine) {
        const author = replyId ? (c.replies?.find(r => r.id === replyId)?.author || c.author) : c.author;
        setCommentToDelete({ commentId: c.id, replyId, author });
      }
    }, 420);
  };

  const handleCommentTouchEnd = () => {
    if (commentLongPressTimer.current) {
      clearTimeout(commentLongPressTimer.current);
    }
  };

  // Add Comment
  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;

    const authorAlias = currentUser?.username || 'CU Student';
    const authorAvatar = currentUser?.avatar_url || (currentUser?.username ? getAvatarForPseudonym(currentUser.username) : '/avatars/coin-left.jpg');
    const commentId = 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

    const newComment: CommentItem = {
      id: commentId,
      authorId: currentUser?.id || 'anon_' + Date.now(),
      author: authorAlias,
      department: currentUser?.department || 'CAS',
      avatarUrl: authorAvatar,
      avatarColor: '#701a31',
      createdAt: Date.now(),
      text: commentInput.trim(),
      reactionCount: 0,
      isLiked: false,
      likesCount: 0,
      replies: [],
    };

    recordMyCommentId(commentId);
    const updated = [newComment, ...comments];
    syncAndSaveComments(updated);
    setCommentInput('');

    if (isFirebaseConfigured && db) {
      setDoc(doc(db, COLLECTIONS.MIDTERM_COMMENTS, newComment.id), {
        id: newComment.id,
        post_id: 'midterm_szn_post_1',
        author_id: newComment.authorId,
        author: newComment.author,
        department: newComment.department,
        avatar_url: newComment.avatarUrl || null,
        avatar_color: newComment.avatarColor,
        text: newComment.text,
        likes_count: 0,
        liked_by_users: [],
        created_at: newComment.createdAt,
      }).catch(() => {});
    }
  };

  // Toggle like on comment
  const handleToggleCommentLike = (commentId: string) => {
    const rawC = rawCommentsRef.current.find((x) => x.id === commentId);
    const prevLiked: string[] = Array.isArray(rawC?.liked_by_users) ? rawC.liked_by_users : [];
    const targetComment = comments.find((c) => c.id === commentId);
    const isLiked = targetComment ? !targetComment.isLiked : true;
    const nextLikedBy = isLiked
      ? Array.from(new Set([...prevLiked, currentUserId]))
      : prevLiked.filter((id) => id !== currentUserId);
    const nextLikesCount = nextLikedBy.length;

    const updated = comments.map(c => {
      if (c.id === commentId) {
        return { ...c, isLiked, likesCount: nextLikesCount };
      }
      return c;
    });
    syncAndSaveComments(updated);

    if (isFirebaseConfigured && db) {
      updateDoc(doc(db, COLLECTIONS.MIDTERM_COMMENTS, commentId), {
        likes_count: nextLikesCount,
        liked_by_users: nextLikedBy,
      }).catch(() => {});
    }
  };

  // Toggle like on reply
  const handleToggleReplyLike = (commentId: string, replyId: string) => {
    const rawR = rawRepliesRef.current.find((x) => x.id === replyId);
    const prevLiked: string[] = Array.isArray(rawR?.liked_by_users) ? rawR.liked_by_users : [];
    const parentComment = comments.find((c) => c.id === commentId);
    const targetReply = parentComment?.replies?.find((r) => r.id === replyId);
    const isLiked = targetReply ? !targetReply.isLiked : true;
    const nextLikedBy = isLiked
      ? Array.from(new Set([...prevLiked, currentUserId]))
      : prevLiked.filter((id) => id !== currentUserId);
    const nextLikesCount = nextLikedBy.length;

    const updated = comments.map(c => {
      if (c.id === commentId && c.replies) {
        const updatedReplies = c.replies.map(r => {
          if (r.id === replyId) {
            return { ...r, isLiked, likesCount: nextLikesCount };
          }
          return r;
        });
        return { ...c, replies: updatedReplies };
      }
      return c;
    });
    syncAndSaveComments(updated);

    if (isFirebaseConfigured && db) {
      updateDoc(doc(db, COLLECTIONS.MIDTERM_COMMENT_REPLIES, replyId), {
        likes_count: nextLikesCount,
        liked_by_users: nextLikedBy,
      }).catch(() => {});
    }
  };

  // Start reply to a comment
  const handleStartReply = (commentId: string) => {
    setActiveReplyCommentId(commentId);
    setTimeout(() => {
      replyInputRef.current?.focus();
    }, 60);
  };

  // Submit reply
  const handleSubmitReply = (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    if (!replyInput.trim()) return;

    const authorAlias = currentUser?.username || 'CU Student';
    const authorAvatar = currentUser?.avatar_url || (currentUser?.username ? getAvatarForPseudonym(currentUser.username) : '/avatars/coin-left.jpg');
    const replyId = 'r_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

    const newReply: CommentReply = {
      id: replyId,
      authorId: currentUser?.id || 'anon_' + Date.now(),
      author: authorAlias,
      department: currentUser?.department || 'CAS',
      avatarUrl: authorAvatar,
      createdAt: Date.now(),
      text: replyInput.trim(),
      isLiked: false,
      likesCount: 0,
    };

    recordMyCommentId(replyId);
    const updated = comments.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          replies: [...(c.replies || []), newReply],
        };
      }
      return c;
    });

    syncAndSaveComments(updated);
    setReplyInput('');
    setActiveReplyCommentId(null);

    if (isFirebaseConfigured && db) {
      setDoc(doc(db, COLLECTIONS.MIDTERM_COMMENT_REPLIES, newReply.id), {
        id: newReply.id,
        comment_id: commentId,
        post_id: 'midterm_szn_post_1',
        author_id: newReply.authorId,
        author: newReply.author,
        department: newReply.department,
        avatar_url: newReply.avatarUrl || null,
        text: newReply.text,
        likes_count: 0,
        liked_by_users: [],
        created_at: newReply.createdAt,
      }).catch(() => {});
    }
  };

  // Delete Comment / Reply Confirmed
  const handleDeleteCommentConfirmed = () => {
    if (!commentToDelete) return;
    const { commentId, replyId } = commentToDelete;

    let updated: CommentItem[];
    if (replyId) {
      updated = comments.map(c => {
        if (c.id === commentId && c.replies) {
          return {
            ...c,
            replies: c.replies.filter(r => r.id !== replyId),
          };
        }
        return c;
      });
      if (isFirebaseConfigured && db) {
        deleteDoc(doc(db, COLLECTIONS.MIDTERM_COMMENT_REPLIES, replyId)).catch(() => {});
      }
    } else {
      updated = comments.filter(c => c.id !== commentId);
      if (isFirebaseConfigured && db) {
        deleteDoc(doc(db, COLLECTIONS.MIDTERM_COMMENTS, commentId)).catch(() => {});
      }
    }

    syncAndSaveComments(updated);
    setCommentToDelete(null);
  };

  const totalReactionCount = Object.values(reactionCounts).reduce((a, b) => a + b, 0);
  const totalCommentsCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
  const activeReactionDef = userReaction ? REACTIONS.find(r => r.key === userReaction) : null;

  // Top active reactions for summary bar
  const topReactions = Object.entries(reactionCounts)
    .filter(([, count]) => count > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([k]) => REACTIONS.find(r => r.key === k)!)
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-ink)] flex flex-col font-sans pb-16 sm:pb-6 transition-colors duration-200">
      {/* ── Main Feed Column ───────────────────────────────────────────────── */}
      <main className="flex-1 py-4 sm:py-6 px-2 sm:px-3 max-w-[620px] mx-auto w-full pb-24 sm:pb-10">

        {/* ── Feed Post Card ───────────────────────────────────────────── */}
        <article className="bg-[var(--surface-card)] rounded-[20px] sm:rounded-[28px] border border-[var(--border-hairline)] overflow-visible relative">

          {/* Post Header */}
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* Profile avatar */}
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-[#701a31] flex items-center justify-center text-white font-medium text-sm border border-[var(--border-hairline)]">
                  CT
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#2ba0ff] border border-[var(--surface-card)] flex items-center justify-center text-[9px] text-[#2c2e2a] font-medium">
                  ✓
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-[14.5px] text-[var(--text-ink)] hover:underline cursor-pointer">
                    CapiTalk
                  </span>
                  <span className="text-xs text-[var(--text-muted)] font-normal">· Official</span>
                </div>
                <div className="flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
                  <span className="font-medium text-[var(--text-muted)]">{formatRelativeTime(postCreatedAt, now)}</span>
                  <span>·</span>
                  <Globe className="w-3 h-3 text-[var(--text-muted)]" />
                  <span>Public</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-[var(--text-muted)]">
              <button
                onClick={() => setShowBreakdownModal(true)}
                className="px-3 py-1.5 hover:bg-[var(--surface-sandstone)] rounded-full transition-colors text-xs font-medium flex items-center gap-1 text-[#701a31] dark:text-[var(--accent-maroon-ink)] cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Vibe Check</span>
              </button>
            </div>
          </div>

          {/* Post Text / Caption */}
          <div className="px-4 pb-2.5 text-[14.5px] text-[var(--text-ink)] leading-relaxed">
            <p className="font-normal">
              Midterm napod! dawbe ready naka? HAHAHAHAHA
            </p>
            <div className="w-full flex justify-start items-center py-1 overflow-hidden">
              <DotLottieReact
                src="/animated-assets/pubmat_element_cat.lottie"
                loop
                autoplay
                className="w-14 h-14 sm:w-22 sm:h-22 object-contain"
              />
            </div>
          </div>

          {/* Pub Material Image (Clean, Edge-to-Edge) */}
          <div className="relative w-full bg-[#1b3d1b] overflow-hidden select-none border-y border-[var(--border-hairline)]">
            <img
              src="/images/capitalk_banner.webp"
              alt="Midterm na! Ready naka? What do you feel?"
              className="w-full h-auto object-contain max-h-[640px] mx-auto block"
              draggable={false}
            />

            {/* Floating emojis on react */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {floatingEmojis.map(fe => (
                <span
                  key={fe.id}
                  className="absolute text-4xl animate-bounce"
                  style={{
                    left: `${fe.x}%`,
                    bottom: '10%',
                    animation: 'floatUpFb 1.6s cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
                  }}
                >
                  {fe.emoji}
                </span>
              ))}
            </div>
          </div>

          {/* Post Metrics Bar (Reactions count on left, comments count on right) */}
          <div className="px-4 py-2.5 flex items-center justify-between text-[13px] text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
            {/* Left: Stacked Reaction Icons */}
            <button
              onClick={() => setShowBreakdownModal(true)}
              className="flex items-center gap-1.5 hover:underline cursor-pointer text-left"
            >
              {topReactions.length > 0 ? (
                <div className="flex -space-x-1.5 items-center">
                  {topReactions.slice(0, 3).map((r, index) => (
                    <div key={r.key} style={{ zIndex: 30 - index }}>
                      {renderReactionBadge(r.key)}
                    </div>
                  ))}
                </div>
              ) : (
                renderReactionBadge('like')
              )}
              <span className="font-medium text-[var(--text-muted)] text-[13px]">
                {totalReactionCount > 0 ? totalReactionCount.toLocaleString() : 'Be the first to react'}
              </span>
            </button>

            {/* Right: Comments Count */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => commentInputRef.current?.focus()}
                className="hover:underline cursor-pointer font-medium"
              >
                {totalCommentsCount} {totalCommentsCount === 1 ? 'comment' : 'comments'}
              </button>
            </div>
          </div>

          {/* ── Action Buttons Bar (Like / Comment) ────────────────── */}
          <div className="px-2 py-1.5 flex items-center justify-between border-b border-[var(--border-hairline)] relative">

            {/* ── Floating Reactions Dock ─────────────────── */}
            {showPicker && (
              <div
                onMouseEnter={() => {
                  if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                  setShowPicker(true);
                }}
                onMouseLeave={handleMouseLeaveLike}
                className="absolute -top-13 left-2 z-50 flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 bg-[var(--surface-card)] rounded-full border border-[var(--border-hairline)] animate-in fade-in zoom-in-95 duration-150"
              >
                {REACTIONS.map(reaction => {
                  const isHovered = hoveredReactionKey === reaction.key;
                  return (
                    <div key={reaction.key} className="relative flex flex-col items-center">
                      {/* Tooltip on individual reaction hover */}
                      {isHovered && (
                        <div className="absolute -top-9 whitespace-nowrap px-2.5 py-1 bg-[#2c2e2a] text-[#fffdf6] text-[11px] font-medium rounded-full pointer-events-none z-50 animate-in fade-in duration-100 flex items-center gap-1">
                          <span>{reaction.label}</span>
                          <span className="text-[#80827f]">·</span>
                          <span className="text-[#f5e211] font-normal">{reaction.cebuanoMeaning}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectReaction(reaction.key);
                        }}
                        onMouseEnter={() => setHoveredReactionKey(reaction.key)}
                        onMouseLeave={() => setHoveredReactionKey(null)}
                        className="p-1 focus:outline-none transition-transform duration-150 hover:scale-135 active:scale-110 -translate-y-0.5 hover:-translate-y-1.5 cursor-pointer"
                        title={`${reaction.label} (${reaction.cebuanoMeaning})`}
                      >
                        <span className="text-2xl sm:text-[28px] leading-none select-none">
                          {reaction.emoji}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Like Button ──────────────────────────────────────────────── */}
            <div
              className="flex-1 relative"
              onMouseEnter={handleMouseEnterLike}
              onMouseLeave={handleMouseLeaveLike}
            >
              <button
                type="button"
                onClick={handleLikeButtonClick}
                onTouchStart={handleTouchStartLike}
                onTouchEnd={handleTouchEndLike}
                onTouchCancel={handleTouchCancelLike}
                className="w-full flex items-center justify-center gap-2 py-1.5 px-2 rounded-full hover:bg-[var(--surface-sandstone)] transition-colors select-none font-medium text-[13.5px] cursor-pointer text-[var(--text-muted)]"
                style={activeReactionDef ? { color: activeReactionDef.textColor } : undefined}
              >
                {activeReactionDef ? (
                  activeReactionDef.key === 'like' ? (
                    <ThumbsUp className="w-4.5 h-4.5 text-[#2ba0ff] fill-[#2ba0ff]" />
                  ) : (
                    <span className="text-lg leading-none animate-in zoom-in-75 duration-150">
                      {activeReactionDef.emoji}
                    </span>
                  )
                ) : (
                  <ThumbsUp className="w-4.5 h-4.5" />
                )}
                <span>
                  {activeReactionDef ? activeReactionDef.label : 'Like'}
                </span>
              </button>
            </div>

            {/* ── Comment Button ───────────────────────────────────────────── */}
            <button
              type="button"
              onClick={() => commentInputRef.current?.focus()}
              className="flex-1 flex items-center justify-center gap-2 py-1.5 px-2 rounded-full hover:bg-[var(--surface-sandstone)] transition-colors text-[var(--text-muted)] hover:text-[var(--text-ink)] font-medium text-[13.5px] cursor-pointer"
            >
              <FbCommentSvg className="w-4.5 h-4.5" />
              <span>Comment</span>
            </button>
          </div>

          {/* ── Comments Section ──────────────────────────────────── */}
          <div className="p-4 space-y-3 bg-[var(--surface-sandstone)] rounded-b-[20px] sm:rounded-b-[28px]">

            {/* New Comment Input */}
            <form onSubmit={handlePostComment} className="flex items-center gap-2.5">
              <img
                src={currentUser?.avatar_url || (currentUser?.username ? getAvatarForPseudonym(currentUser.username) : '/avatars/coin-left.jpg')}
                alt={currentUser?.username || 'You'}
                className="w-8 h-8 rounded-full object-cover border border-[var(--border-hairline)] shrink-0 bg-[var(--surface-card)]"
              />
              <div className="flex-1 relative flex items-center">
                <input
                  ref={commentInputRef}
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Write a comment about midterms..."
                  className="w-full ui-input text-[13.5px] px-4 py-2 pr-9 rounded-full"
                />
                {commentInput.trim() && (
                  <button
                    type="submit"
                    className="absolute right-2.5 p-1 text-[#2ba0ff] hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>

            {/* Comments List */}
            {comments.length > 0 ? (
              <div className="space-y-3 pt-1">
                {comments.map((c) => {
                  const isMine = isCommentMine(c.id, c.authorId, c.author);

                  return (
                    <div key={c.id} className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <img
                          src={c.avatarUrl || (c.author ? getAvatarForPseudonym(c.author) : '/avatars/coin-left.jpg')}
                          alt={c.author}
                          className="w-8 h-8 rounded-full object-cover border border-[var(--border-hairline)] shrink-0 mt-0.5 bg-[var(--surface-card)]"
                        />

                        <div className="flex-1 min-w-0">
                          {/* Comment Bubble */}
                          <div
                            onTouchStart={() => handleCommentTouchStart(c)}
                            onTouchEnd={handleCommentTouchEnd}
                            onTouchCancel={handleCommentTouchEnd}
                            className="group relative inline-block bg-[var(--surface-card)] border border-[var(--border-hairline)] transition-colors rounded-[20px] px-3.5 py-2 text-[13.5px] max-w-full select-text"
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="font-medium text-[var(--text-ink)] text-[13px]">
                                {c.author}
                              </span>
                              <span className="text-[10px] font-medium px-2 py-0.2 bg-[var(--surface-sandstone)] text-[var(--text-muted)] rounded-full border border-[var(--border-hairline)]">
                                {c.department}
                              </span>
                            </div>
                            <p className="text-[var(--text-ink)] leading-snug break-words">
                              {c.text}
                            </p>

                            {/* Desktop Hover Quick Delete Button */}
                            {isMine && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCommentToDelete({ commentId: c.id, author: c.author });
                                }}
                                className="hidden sm:flex opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[var(--surface-card)] hover:bg-[var(--color-danger-bg)] text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] border border-[var(--border-hairline)] items-center justify-center transition-opacity cursor-pointer z-10"
                                title="Delete comment"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}

                            {/* Likes Count Pill on Comment */}
                            {(c.likesCount || 0) > 0 && (
                              <div className="absolute -bottom-2 right-2 bg-[var(--surface-card)] px-1.5 py-0.5 rounded-full border border-[var(--border-hairline)] flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] select-none">
                                <div className="w-3.5 h-3.5 rounded-full bg-[#2ba0ff] flex items-center justify-center">
                                  <ThumbsUp className="w-2 h-2 text-[#2c2e2a] fill-current" />
                                </div>
                                <span>{c.likesCount}</span>
                              </div>
                            )}
                          </div>

                          {/* Action Buttons: Like, Reply, Delete, Timestamp */}
                          <div className="flex items-center gap-3 px-3 mt-1 text-[11.5px] text-[var(--text-muted)] font-medium">
                            <button
                              type="button"
                              onClick={() => handleToggleCommentLike(c.id)}
                              className={`cursor-pointer transition-colors ${
                                c.isLiked ? 'text-[#2ba0ff] font-medium hover:underline' : 'hover:underline'
                              }`}
                            >
                              Like
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartReply(c.id)}
                              className="hover:underline cursor-pointer"
                            >
                              Reply
                            </button>
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => setCommentToDelete({ commentId: c.id, author: c.author })}
                                className="text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                            <span className="font-normal">{formatRelativeTime(c.createdAt, now)}</span>
                          </div>

                          {/* Inline Reply Input Form */}
                          {activeReplyCommentId === c.id && (
                            <form
                              onSubmit={(e) => handleSubmitReply(e, c.id)}
                              className="flex items-center gap-2 mt-2 ml-1"
                            >
                              <img
                                src={currentUser?.avatar_url || (currentUser?.username ? getAvatarForPseudonym(currentUser.username) : '/avatars/coin-left.jpg')}
                                alt={currentUser?.username || 'You'}
                                className="w-6 h-6 rounded-full object-cover border border-[var(--border-hairline)] shrink-0 bg-[var(--surface-card)]"
                              />
                              <div className="flex-1 relative flex items-center">
                                <input
                                  ref={replyInputRef}
                                  type="text"
                                  value={replyInput}
                                  onChange={(e) => setReplyInput(e.target.value)}
                                  placeholder={`Reply to ${c.author}...`}
                                  className="w-full ui-input text-[12.5px] px-3 py-1.5 pr-8 rounded-full"
                                  autoFocus
                                />
                                {replyInput.trim() && (
                                  <button
                                    type="submit"
                                    className="absolute right-2 p-1 text-[#2ba0ff] hover:opacity-80 transition-opacity cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveReplyCommentId(null);
                                  setReplyInput('');
                                }}
                                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-ink)] px-2.5 py-1 rounded-full hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                            </form>
                          )}

                          {/* Nested Replies List */}
                          {c.replies && c.replies.length > 0 && (
                            <div className="pl-3 sm:pl-4 space-y-2 mt-2 border-l border-[var(--border-hairline)] ml-2">
                              {c.replies.map((reply) => {
                                const isReplyMine = isCommentMine(c.id, reply.authorId, reply.author, reply.id);

                                return (
                                  <div key={reply.id} className="flex items-start gap-2">
                                    <img
                                      src={reply.avatarUrl || (reply.author ? getAvatarForPseudonym(reply.author) : '/avatars/coin-left.jpg')}
                                      alt={reply.author}
                                      className="w-6 h-6 rounded-full object-cover border border-[var(--border-hairline)] shrink-0 mt-0.5 bg-[var(--surface-card)]"
                                    />
                                    <div className="flex-1 min-w-0">
                                      {/* Reply Bubble */}
                                      <div
                                        onTouchStart={() => handleCommentTouchStart(c, reply.id)}
                                        onTouchEnd={handleCommentTouchEnd}
                                        onTouchCancel={handleCommentTouchEnd}
                                        className="group relative inline-block bg-[var(--surface-card)] border border-[var(--border-hairline)] transition-colors rounded-[20px] px-3 py-1.5 text-[12.5px] max-w-full select-text"
                                      >
                                        <div className="flex items-center gap-1.5 mb-0.5">
                                          <span className="font-medium text-[var(--text-ink)] text-[12px]">
                                            {reply.author}
                                          </span>
                                          <span className="text-[9px] font-medium px-1.5 py-0.2 bg-[var(--surface-sandstone)] text-[var(--text-muted)] rounded-full">
                                            {reply.department}
                                          </span>
                                        </div>
                                        <p className="text-[var(--text-ink)] leading-snug break-words">
                                          {reply.text}
                                        </p>

                                        {/* Desktop Hover Quick Delete Button */}
                                        {isReplyMine && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setCommentToDelete({ commentId: c.id, replyId: reply.id, author: reply.author });
                                            }}
                                            className="hidden sm:flex opacity-0 group-hover:opacity-100 absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--surface-card)] hover:bg-[var(--color-danger-bg)] text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] border border-[var(--border-hairline)] items-center justify-center transition-opacity cursor-pointer z-10"
                                            title="Delete reply"
                                          >
                                            <Trash2 className="w-2.5 h-2.5" />
                                          </button>
                                        )}

                                        {/* Likes Count Pill on Reply */}
                                        {(reply.likesCount || 0) > 0 && (
                                          <div className="absolute -bottom-2 right-1.5 bg-[var(--surface-card)] px-1.5 py-0.5 rounded-full border border-[var(--border-hairline)] flex items-center gap-0.5 text-[10px] font-medium text-[var(--text-muted)] select-none">
                                            <div className="w-3 h-3 rounded-full bg-[#2ba0ff] flex items-center justify-center">
                                              <ThumbsUp className="w-1.5 h-1.5 text-[#2c2e2a] fill-current" />
                                            </div>
                                            <span>{reply.likesCount}</span>
                                          </div>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2.5 px-2 mt-0.5 text-[11px] text-[var(--text-muted)] font-medium">
                                        <button
                                          type="button"
                                          onClick={() => handleToggleReplyLike(c.id, reply.id)}
                                          className={`cursor-pointer transition-colors ${
                                            reply.isLiked ? 'text-[#2ba0ff] font-medium hover:underline' : 'hover:underline'
                                          }`}
                                        >
                                          Like
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleStartReply(c.id)}
                                          className="hover:underline cursor-pointer"
                                        >
                                          Reply
                                        </button>
                                        {isReplyMine && (
                                          <button
                                            type="button"
                                            onClick={() => setCommentToDelete({ commentId: c.id, replyId: reply.id, author: reply.author })}
                                            className="text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] hover:underline cursor-pointer"
                                          >
                                            Delete
                                          </button>
                                        )}
                                        <span className="font-normal">{formatRelativeTime(reply.createdAt, now)}</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-4 text-xs text-[var(--text-muted)]">
                <MessageSquare className="w-5 h-5 mx-auto mb-1 opacity-60" />
                <span>No comments yet. Be the first to share your midterm thoughts!</span>
              </div>
            )}

          </div>
        </article>

        {/* ── Quick Chat Launcher Card ───────────────── */}
        <div className="mt-4 bg-[var(--surface-card)] rounded-[20px] sm:rounded-[28px] p-4 border border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#701a31] text-white flex items-center justify-center text-sm font-medium shrink-0">
              💬
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--text-ink)] truncate">
                Need study buddies or want to vent out?
              </p>
              <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                Connect anonymously with students from other CU departments
              </p>
            </div>
          </div>

          <button
            onClick={() => setViewState(currentUser ? 'queue' : 'register')}
            className="btn-pill-maroon px-4 py-2 text-xs shrink-0 cursor-pointer"
          >
            Start Chat
          </button>
        </div>

      </main>

      {/* ── Reaction Breakdown Modal ──────────────────────────────── */}
      <ModalShell
        isOpen={showBreakdownModal}
        onClose={() => setShowBreakdownModal(false)}
        ariaLabel="Campus Sentiment Breakdown"
        variant="center"
        className="p-0 w-full max-w-sm overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h3 className="font-medium text-sm text-[var(--text-ink)]">Campus Sentiment Breakdown</h3>
            <p className="text-[11px] text-[var(--text-muted)]">{totalReactionCount} total student responses</p>
          </div>
          <button
            onClick={() => setShowBreakdownModal(false)}
            className="p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-sandstone)] rounded-full cursor-pointer"
            aria-label="Close breakdown"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[380px] overflow-y-auto">
          {REACTIONS.map((r) => {
            const count = reactionCounts[r.key] || 0;
            const pct = totalReactionCount > 0 ? Math.round((count / totalReactionCount) * 100) : 0;
            const isSelected = userReaction === r.key;
            return (
              <div
                key={r.key}
                onClick={() => {
                  handleSelectReaction(r.key);
                  setShowBreakdownModal(false);
                }}
                className={`flex items-center justify-between p-2.5 rounded-[20px] cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#8ed462]/25' : 'hover:bg-[var(--surface-sandstone)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-2xl shrink-0">{r.emoji}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-xs text-[var(--text-ink)]">{r.label}</span>
                      {isSelected && (
                        <span className="text-[9px] font-medium px-1.5 py-0.2 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{r.cebuanoMeaning}</p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-medium text-[var(--text-ink)]">{count}</span>
                  <span className="text-[11px] text-[var(--text-muted)] ml-1">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3.5 bg-[var(--surface-sandstone)] border-t border-[var(--border-hairline)] text-center">
          <button
            onClick={() => setShowBreakdownModal(false)}
            className="text-xs font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)] hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>
      </ModalShell>

      {/* ── Delete Comment Confirmation Modal ───────────────────────────────── */}
      <ModalShell
        isOpen={Boolean(commentToDelete)}
        onClose={() => setCommentToDelete(null)}
        ariaLabel="Delete Comment"
        variant="center"
        className="p-6 max-w-sm w-full space-y-4 text-left"
      >
        {commentToDelete && (
          <>
            <div className="w-11 h-11 rounded-[20px] bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-ink)] flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-medium text-[var(--text-ink)]">
                Delete {commentToDelete.replyId ? 'reply' : 'comment'}?
              </h3>
              <p className="text-xs text-[var(--text-muted)] font-normal">
                Are you sure you want to delete this {commentToDelete.replyId ? 'reply' : 'comment'}? This will remove it for everyone in real time.
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCommentToDelete(null)}
                className="flex-1 btn-pill-ghost py-2 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCommentConfirmed}
                className="flex-1 py-2 bg-[var(--color-danger-fill)] hover:opacity-90 text-white font-medium text-xs rounded-full cursor-pointer active:scale-95 transition-opacity"
              >
                Delete
              </button>
            </div>
          </>
        )}
      </ModalShell>

      {/* ── Mobile View Footer Bar (Redirect to Campus Wall) ────────────────── */}
      <div className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-[var(--surface-card)] border-t border-[var(--border-hairline)] px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#701a31] text-white flex items-center justify-center font-medium text-xs shrink-0">
            CW
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-ink)] truncate">Campus Wall</p>
            <p className="text-[10px] text-[var(--text-muted)] font-normal truncate">Read student confessions</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setViewState('freedom_wall')}
          className="btn-pill-grass px-4 py-2 text-xs shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Go to Wall</span>
        </button>
      </div>

      {/* ── Keyframes for floating Facebook reaction animations ─────────────── */}
      <style>{`
        @keyframes floatUpFb {
          0% {
            transform: translateY(0) scale(0.6);
            opacity: 1;
          }
          60% {
            transform: translateY(-90px) scale(1.2);
            opacity: 0.9;
          }
          100% {
            transform: translateY(-170px) scale(0.8);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};
