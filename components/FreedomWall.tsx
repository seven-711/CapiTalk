import React, { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { CU_DEPARTMENTS, getAvatarForPseudonym } from '../lib/constants';
import { analyzeContentModeration } from '../lib/utils/profanityFilter';
import { countWords } from '../lib/utils/textLimits';
import { FreedomComment, FreedomPost, FreedomPollOption } from '../lib/types';
import { db, isFirebaseConfigured, COLLECTIONS } from '../lib/firebase/client';
import { collection, doc, increment, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import {
  getAdminToken,
  verifyAdminSession,
  purgeLegacyAdminKeys,
} from '../lib/auth/adminAuth';
import { VinylDiskPlayer } from './VinylDiskPlayer';
import {
  MessageSquare,
  Plus,
  Heart,
  Search,
  X,
  Send,
  AlertTriangle,
  ArrowLeft,
  Flame,
  Clock,
  MessageCircle,
  Flag,
  Trash2,
  Pin,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  BarChart2,
  RefreshCw,
  CornerUpLeft,
  Dices,
  Sparkles,
  Reply,
  Shuffle,
  SlidersHorizontal,
  Check,
  Globe,
  MoreHorizontal,
  ThumbsUp,
  Image as ImageIcon,
  Film,
  UploadCloud,
  Eye,
  Link as LinkIcon,
} from 'lucide-react';
import { ReportNoteModal } from './ReportNoteModal';
import { DeleteNoteModal } from './DeleteNoteModal';
import { ModalShell } from './ModalShell';
import { formatRelativeTime } from '../lib/utils/formatRelativeTime';
import { isColorDark } from '../lib/utils';
import { getOrCreatePersistentUUID } from '../lib/utils/uuid';
import { processUploadedImage } from '../lib/utils/imagePipeline';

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

const FbLiveVideoIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4zM10 15c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm0-4.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5z" />
  </svg>
);

const FbPhotoIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-1 14H6l3.5-4.5 2.5 3.01L15.5 11l3.5 4.5zM8.5 9.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
  </svg>
);

const FbGifIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 12.5H9.5v-5H11v5zm-3.5-2H6.5v-1H8v-1H6.5v-1H8V8H5.5v8H8v-2.5zm9 2H15V9.5h3.5V11H16.5v1h1.5v1.5h-1.5v1h2v1z" />
  </svg>
);

// ─── Stacked Reaction Badges ──────────────────────────────────────────────────

const renderStackedReactionBadges = (hasLiked: boolean, likesCount: number) => {
  if (likesCount <= 0) {
    return (
      <div className="w-5 h-5 rounded-full bg-[var(--surface-sandstone)] flex items-center justify-center border border-[var(--border-hairline)]">
        <Heart className="w-2.5 h-2.5 text-[var(--text-muted)]" />
      </div>
    );
  }

  return (
    <div className="flex -space-x-1.5 items-center shrink-0">
      <div className="w-5 h-5 rounded-full bg-[#701a31] flex items-center justify-center border border-white z-20">
        <Heart className="w-2.5 h-2.5 text-white fill-white" />
      </div>
    </div>
  );
};

interface CampusGifItem {
  title: string;
  url: string;
}

interface CampusGifCategory {
  id: string;
  name: string;
  gifs?: CampusGifItem[];
}

const CAMPUS_GIF_COLLECTIONS: CampusGifCategory[] = [
  {
    id: 'all',
    name: 'Trending',
  },
  {
    id: 'hype',
    name: 'Hype & Energy',
    gifs: [
      { title: 'Let’s Go Hype', url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif' },
      { title: 'Victory Dance', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif' },
      { title: 'Campus Excitement', url: 'https://media.giphy.com/media/5GoVLqeAOo6PK/giphy.gif' },
      { title: 'High Five Energy', url: 'https://media.giphy.com/media/l0amJzVHIAfl7jMDos/giphy.gif' },
    ],
  },
  {
    id: 'study',
    name: 'Study & Exams',
    gifs: [
      { title: 'Cramming All Night', url: 'https://media.giphy.com/media/3oriO04qxVReM5rJEA/giphy.gif' },
      { title: 'Coffee Fuel Needed', url: 'https://media.giphy.com/media/hPTZgtzfRIB5Nfb5rL/giphy.gif' },
      { title: 'Typing Super Fast', url: 'https://media.giphy.com/media/unQ3IJU2RG7DO/giphy.gif' },
      { title: 'Brain Overheat', url: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif' },
    ],
  },
  {
    id: 'relatable',
    name: 'Mood & Memes',
    gifs: [
      { title: 'Wait What', url: 'https://media.giphy.com/media/3o7TKTDnUxE0g2BTSE/giphy.gif' },
      { title: 'Facepalm Reaction', url: 'https://media.giphy.com/media/14aUO0Mf651jeU/giphy.gif' },
      { title: 'Sipping Tea', url: 'https://media.giphy.com/media/3o85xGocUH8RY0WoKs/giphy.gif' },
      { title: 'Everything is Fine', url: 'https://media.giphy.com/media/NTur7XlVDUdqM/giphy.gif' },
    ],
  },
  {
    id: 'love',
    name: 'Campus Crush',
    gifs: [
      { title: 'Heart Eyes', url: 'https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif' },
      { title: 'Blushing Smile', url: 'https://media.giphy.com/media/OpfkuToK5gSHK/giphy.gif' },
      { title: 'Shining Love', url: 'https://media.giphy.com/media/l4pTdcifPZLpDjL1e/giphy.gif' },
      { title: 'Smooth Finger Guns', url: 'https://media.giphy.com/media/6t4gwsSh4BQfm/giphy.gif' },
    ],
  },
];

const POST_COLORS = [
  { name: 'Maroon', hex: '#701a31' },
  { name: 'Crimson', hex: '#c41e3a' },
  { name: 'Sunshine', hex: '#f5e211' },
  { name: 'Coral', hex: '#ff705d' },
  { name: 'Grass', hex: '#8ed462' },
  { name: 'Sky', hex: '#2ba0ff' },
];

export const FreedomWall: React.FC = () => {
  const {
    currentUser,
    freedomPosts,
    totalActiveFreedomPostsCount,
    addFreedomPost,
    deleteFreedomPost,
    approveFreedomPost,
    likeFreedomPost,
    voteFreedomPoll,
    togglePinFreedomPost,
    myPostIds,
    myPseudonyms,
    addWallNotification,
    setViewState,
    goBack,
    hasMoreFreedomPosts,
    isFetchingMoreFreedomPosts,
    loadMoreFreedomPosts,
    startSearch,
    targetPostId,
    setTargetPostId,
    themeMode,
  } = useChatStore();

  const isDarkMode = themeMode === 1;

  // Admin Privilege Detection (Reactive & Cryptographically Verified)
  const [isAdminUser, setIsAdminUser] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(getAdminToken());
  });

  useEffect(() => {
    purgeLegacyAdminKeys();
    let isMounted = true;

    const checkAdmin = async () => {
      const token = getAdminToken();
      if (token) {
        const isValid = await verifyAdminSession();
        if (isMounted) {
          setIsAdminUser(isValid);
          if (isValid) {
            const { currentUser: cur } = useChatStore.getState();
            if (cur && !cur.is_admin) {
              useChatStore.setState({ currentUser: { ...cur, is_admin: true } });
            }
          } else {
            setPostAsAdmin(false);
            setCommentAsAdmin(false);
            const { currentUser: cur } = useChatStore.getState();
            if (cur?.is_admin) {
              useChatStore.setState({ currentUser: { ...cur, is_admin: false } });
            }
          }
        }
      } else {
        if (isMounted) {
          setIsAdminUser(false);
          setPostAsAdmin(false);
          setCommentAsAdmin(false);
          const { currentUser: cur } = useChatStore.getState();
          if (cur?.is_admin) {
            useChatStore.setState({ currentUser: { ...cur, is_admin: false } });
          }
        }
      }
    };

    checkAdmin();
    window.addEventListener('storage', checkAdmin);
    return () => {
      isMounted = false;
      window.removeEventListener('storage', checkAdmin);
    };
  }, []);

  const [postAsAdmin, setPostAsAdmin] = useState(false);
  const [commentAsAdmin, setCommentAsAdmin] = useState(false);

  // Audio playback state for posts with attached songs
  const [activePlayingPostId, setActivePlayingPostId] = useState<string | null>(null);
  const globalAudioRef = useRef<HTMLAudioElement | null>(null);
  const [cachedAudioPreviews, setCachedAudioPreviews] = useState<{ [postId: string]: string }>({});

  const handleTogglePlaySong = async (post: FreedomPost) => {
    if (!post.song_title) return;

    if (activePlayingPostId === post.id && globalAudioRef.current) {
      if (!globalAudioRef.current.paused) {
        globalAudioRef.current.pause();
        setActivePlayingPostId(null);
        return;
      }
    }

    // Pause existing audio elements
    if (globalAudioRef.current) {
      globalAudioRef.current.pause();
    }
    document.querySelectorAll('audio').forEach((el) => {
      if (!el.paused) el.pause();
    });

    let previewUrl = post.song_preview_url || cachedAudioPreviews[post.id];

    if (!previewUrl) {
      try {
        const queryTerm = post.song_artist ? `${post.song_artist} ${post.song_title}` : post.song_title;
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(queryTerm)}&entity=song&limit=1`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.results && data.results.length > 0 && data.results[0].previewUrl) {
            previewUrl = data.results[0].previewUrl;
            setCachedAudioPreviews((prev) => ({ ...prev, [post.id]: previewUrl }));
          }
        }
      } catch (err) {
        console.warn('Preview search failed:', err);
      }
    }

    if (!previewUrl) {
      if (post.song_link) {
        window.open(post.song_link, '_blank', 'noopener,noreferrer');
      } else {
        window.open(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(`${post.song_artist || ''} ${post.song_title}`)}`,
          '_blank',
          'noopener,noreferrer'
        );
      }
      return;
    }

    const audio = new Audio(previewUrl);
    const startTime = Math.max(0, Number(post.song_start_time) || 0);
    const targetDuration = Math.max(5, Number(post.song_duration) || 30);

    audio.currentTime = startTime;
    globalAudioRef.current = audio;
    setActivePlayingPostId(post.id);

    audio.ontimeupdate = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        const endLimit = Math.min(startTime + targetDuration, audio.duration);
        if (audio.currentTime >= endLimit || audio.currentTime < startTime - 0.5) {
          audio.currentTime = startTime;
        }
      }
    };

    audio.onended = () => {
      setActivePlayingPostId((curr) => (curr === post.id ? null : curr));
    };
    audio.onerror = () => {
      setActivePlayingPostId((curr) => (curr === post.id ? null : curr));
    };

    audio.play().catch((err) => {
      if (err.name !== 'AbortError') {
        console.warn('Audio play notice:', err);
      }
      setActivePlayingPostId((curr) => (curr === post.id ? null : curr));
    });
  };

  useEffect(() => {
    if (!isAdminUser) {
      setPostAsAdmin(false);
      setCommentAsAdmin(false);
    }
  }, [isAdminUser]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedPostForReport, setSelectedPostForReport] = useState<FreedomPost | null>(null);
  const [selectedPostForDelete, setSelectedPostForDelete] = useState<FreedomPost | null>(null);
  const [reactorsPost, setReactorsPost] = useState<FreedomPost | null>(null);
  const [viewingProfile, setViewingProfile] = useState<{
    username: string;
    department: string;
    avatar_url?: string;
    bio?: string;
    is_admin?: boolean;
    author_id?: string;
  } | null>(null);

  // Long-press heart (mobile) → show reactors
  const heartPressTimer = useRef<NodeJS.Timeout | null>(null);
  const heartPressTriggered = useRef(false);

  const handleHeartPressStart = (post: FreedomPost) => {
    heartPressTriggered.current = false;
    heartPressTimer.current = setTimeout(() => {
      heartPressTriggered.current = true;
      setReactorsPost(post);
    }, 500);
  };

  const handleHeartPressEnd = (post: FreedomPost) => {
    if (heartPressTimer.current) clearTimeout(heartPressTimer.current);
    if (!heartPressTriggered.current) {
      likeFreedomPost(post.id);
    }
  };

  // Pagination & Active Pinning State
  const NOTES_PER_PAGE = 20;
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  // Anti-Bot & Rate Limit Protection State
  const COOLDOWN_SECONDS = 60;
  const DAILY_MAX_POSTS = 10;
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [dailyPostCount, setDailyPostCount] = useState<number>(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const [honeypot, setHoneypot] = useState('');
  const [deviceId, setDeviceId] = useState<string>('');
  const [openActionMenuPostId, setOpenActionMenuPostId] = useState<string | null>(null);

  // Real-time ticking clock for relative timestamps (e.g. 2m ago, 3h ago)
  const [now, setNow] = useState<number>(Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 10000);
    return () => clearInterval(timer);
  }, []);
  
  const searchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    // Generate or retrieve persistent device ID
    if (typeof window !== 'undefined') {
      const persistentId = getOrCreatePersistentUUID();
      setDeviceId(persistentId);
    }
  }, []);


  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkLimits = () => {
      if (isAdminUser) {
        setCooldownRemaining(0);
        return;
      }
      const lastTs = localStorage.getItem('capitalk_wall_last_post_ts');
      if (lastTs) {
        const elapsed = (Date.now() - parseInt(lastTs, 10)) / 1000;
        if (elapsed < COOLDOWN_SECONDS) {
          setCooldownRemaining(Math.ceil(COOLDOWN_SECONDS - elapsed));
        } else {
          setCooldownRemaining(0);
        }
      } else {
        setCooldownRemaining(0);
      }

      try {
        const rawHistory = localStorage.getItem('capitalk_wall_post_history');
        if (rawHistory) {
          const timestamps: number[] = JSON.parse(rawHistory);
          const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
          const recent = timestamps.filter((ts) => ts > oneDayAgo);
          setDailyPostCount(recent.length);
        } else {
          setDailyPostCount(0);
        }
      } catch (e) {
        setDailyPostCount(0);
      }
    };

    checkLimits();
    const interval = setInterval(checkLimits, 1000);
    return () => clearInterval(interval);
  }, [isAdminUser]);

  const [activeTab, setActiveTab] = useState<'trending' | 'latest' | 'my_notes' | 'pending'>('latest');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Comments Feature State
  const [selectedPostForComments, setSelectedPostForComments] = useState<FreedomPost | null>(null);
  const [commentsList, setCommentsList] = useState<FreedomComment[]>([]);
  const [commentsCountMap, setCommentsCountMap] = useState<Record<string, number>>({});
  const [newCommentText, setNewCommentText] = useState('');
  const [commentAlias, setCommentAlias] = useState(currentUser ? currentUser.username : 'Anonymous Student');
  const [isFetchingComments, setIsFetchingComments] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; alias: string } | null>(null);
  const [expandedReplyCommentIds, setExpandedReplyCommentIds] = useState<Record<string, boolean>>({});
  const [selectedCommentForReactors, setSelectedCommentForReactors] = useState<FreedomComment | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync registered user's username if updated
  React.useEffect(() => {
    if (currentUser?.username) {
      setCommentAlias(currentUser.username);
    }
  }, [currentUser?.username]);

  const toggleExpandReplies = (commentId: string) => {
    setExpandedReplyCommentIds((prev) => ({
      ...prev,
      [commentId]: !prev[commentId],
    }));
  };

  const handleStartReply = (comment: FreedomComment) => {
    setReplyingTo({ id: comment.id, alias: comment.author_alias });
    if (commentInputRef.current) {
      commentInputRef.current.focus();
    }
  };

  const toggleLikeComment = async (comment: FreedomComment) => {
    const currentUid = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'anon');
    const currentUsername = currentUser?.username || 'You';
    const currentDept = currentUser?.department || 'CU Student';
    const currentAvatar = currentUser?.avatar_url || getAvatarForPseudonym(currentUsername);

    const likedUsers = comment.liked_by_users || [];
    const hasLiked = likedUsers.includes(currentUid);
    const updatedUsers = hasLiked
      ? likedUsers.filter((id) => id !== currentUid)
      : [...likedUsers, currentUid];
    const updatedCount = Math.max(0, (comment.likes_count || 0) + (hasLiked ? -1 : 1));

    const currentProfiles = comment.liked_by_profiles || {};
    const updatedProfiles = { ...currentProfiles };
    if (hasLiked) {
      delete updatedProfiles[currentUid];
    } else {
      updatedProfiles[currentUid] = {
        username: currentUsername,
        department: currentDept,
        avatar_url: currentAvatar,
        reacted_at: Date.now(),
      };
    }

    const updatedComment: FreedomComment = {
      ...comment,
      likes_count: updatedCount,
      liked_by_users: updatedUsers,
      liked_by_profiles: updatedProfiles,
    };

    setCommentsList((prevList) => {
      const nextList = prevList.map((c) => (c.id === comment.id ? updatedComment : c));
      if (selectedPostForComments && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`capitalk_comments_${selectedPostForComments.id}`, JSON.stringify(nextList));
        } catch (e) {}
      }
      return nextList;
    });

    // Update open reactors modal if active
    setSelectedCommentForReactors((prev) => (prev && prev.id === comment.id ? updatedComment : prev));

    // Broadcast locally for instant multi-tab reflection
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('capitalk_global_realtime');
        bc.postMessage({
          type: 'FREEDOM_COMMENT_LIKE',
          commentId: comment.id,
          postId: comment.post_id,
          likesCount: updatedCount,
          likedByUsers: updatedUsers,
          likedByProfiles: updatedProfiles,
        });
      } catch (e) {}
    }

    // Persist comment like to Cloud Firestore
    if (db && isFirebaseConfigured) {
      updateDoc(doc(db, COLLECTIONS.FREEDOM_COMMENTS, comment.id), {
        likes_count: updatedCount,
        liked_by_users: updatedUsers,
      }).catch((e) => {
        console.warn('Could not persist comment like to Firestore:', e);
      });
    }
  };

  React.useEffect(() => {
    const counts: Record<string, number> = {};
    (freedomPosts || []).forEach((p) => {
      if (typeof p.comments_count === 'number' && p.comments_count > 0) {
        counts[p.id] = p.comments_count;
      }
    });

    if (typeof window !== 'undefined') {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('capitalk_comments_')) {
            const postId = key.replace('capitalk_comments_', '');
            const raw = localStorage.getItem(key);
            if (raw) {
              const list: any[] = JSON.parse(raw);
              counts[postId] = Math.max(counts[postId] || 0, list.length);
            }
          }
        }
      } catch (e) {}
    }

    setCommentsCountMap(counts);
  }, [freedomPosts]);

  const openCommentsModal = async (post: FreedomPost) => {
    setSelectedPostForComments(post);
    setCommentsList([]);
    setReplyingTo(null);
    setExpandedReplyCommentIds({});

    let localComments: FreedomComment[] = [];
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`capitalk_comments_${post.id}`);
        if (raw) localComments = JSON.parse(raw);
      } catch (e) {}
    }

    setCommentsList(localComments);
    setIsFetchingComments(Boolean(db && isFirebaseConfigured && localComments.length === 0));
  };

  // Real-time Firestore listener for comments (active only when modal is open)
  React.useEffect(() => {
    if (!selectedPostForComments) return;
    const postId = selectedPostForComments.id;

    let unsubscribeComments: (() => void) | null = null;
    if (db && isFirebaseConfigured) {
      try {
        const commentsQ = query(
          collection(db, COLLECTIONS.FREEDOM_COMMENTS),
          where('post_id', '==', postId),
          orderBy('created_at', 'asc'),
          limit(100)
        );
        unsubscribeComments = onSnapshot(commentsQ, (snap) => {
          const dbComments = snap.docs.map((d) => ({ id: d.id, ...d.data() } as FreedomComment));
          setCommentsList((prev) => {
            const dbMap = new Map(dbComments.map((c) => [c.id, c]));
            const merged = dbComments.slice();
            prev.forEach((localC) => {
              if (!dbMap.has(localC.id)) merged.push(localC);
            });
            return merged.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
          });
          setCommentsCountMap((prev) => ({
            ...prev,
            [postId]: Math.max(prev[postId] || 0, dbComments.length),
          }));
          setIsFetchingComments(false);
        });
      } catch (e) {
        setIsFetchingComments(false);
      }
    }

    // BroadcastChannel listener for instant cross-tab sync
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('capitalk_global_realtime');
        bc.onmessage = (e) => {
          if (e.data?.type === 'FREEDOM_COMMENT_LIKE' && e.data.postId === postId) {
            setCommentsList((prev) =>
              prev.map((c) =>
                c.id === e.data.commentId
                  ? { ...c, likes_count: e.data.likesCount, liked_by_users: e.data.likedByUsers }
                  : c
              )
            );
          }
        };
      } catch (e) {}
    }

    return () => {
      if (unsubscribeComments) {
        try { unsubscribeComments(); } catch {}
      }
      if (bc) {
        bc.close();
      }
    };
  }, [selectedPostForComments]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !selectedPostForComments) return;

    const isCommentAdmin = Boolean(isAdminUser && commentAsAdmin);

    const authorAliasVal = isCommentAdmin
      ? 'Admin'
      : (commentAlias.trim() || (currentUser ? currentUser.username : 'Anon Student'));
    const authorDeptVal = isCommentAdmin
      ? 'Admin'
      : (currentUser ? currentUser.department : 'General');
    const authorAvatarVal = isCommentAdmin
      ? '/avatars/coin-left.jpg'
      : (currentUser?.avatar_url || getAvatarForPseudonym(authorAliasVal));
    const authorBioVal = isCommentAdmin
      ? 'Official CapiTalk Campus Administrator'
      : (currentUser?.bio || '');

    const newComment: FreedomComment = {
      id: 'cm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      post_id: selectedPostForComments.id,
      author_id: currentUser?.id,
      author_alias: authorAliasVal,
      department: authorDeptVal,
      author_avatar: authorAvatarVal,
      author_bio: authorBioVal,
      is_admin: isCommentAdmin,
      message: replyingTo ? `@${replyingTo.alias} ${newCommentText.trim()}` : newCommentText.trim(),
      reply_to_comment_id: replyingTo?.id,
      reply_to_alias: replyingTo?.alias,
      created_at: new Date().toISOString(),
    };

    if (replyingTo?.id) {
      setExpandedReplyCommentIds((prev) => ({
        ...prev,
        [replyingTo.id]: true,
      }));
    }

    const updated = [...commentsList, newComment];
    setCommentsList(updated);
    setCommentsCountMap((prev) => ({
      ...prev,
      [selectedPostForComments.id]: (prev[selectedPostForComments.id] || 0) + 1,
    }));
    setNewCommentText('');
    setReplyingTo(null);

    const actorUsername = isCommentAdmin ? 'Admin' : (currentUser?.username || (newComment.author_alias?.startsWith('@') ? newComment.author_alias.slice(1) : newComment.author_alias));
    const actorAvatar = isCommentAdmin ? '/avatars/coin-left.jpg' : (currentUser?.avatar_url || newComment.author_avatar || getAvatarForPseudonym(actorUsername));

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('capitalk_global_realtime');
        bc.postMessage({
          type: 'FREEDOM_WALL_COMMENT',
          postId: selectedPostForComments.id,
          actorAlias: newComment.author_alias,
          actorUsername,
          actorAvatar,
          actorDept: newComment.department,
          messageSnippet: selectedPostForComments.message.slice(0, 60),
          commentText: newComment.message.slice(0, 60),
          commenterId: currentUser ? currentUser.id : 'guest',
          is_admin: isCommentAdmin,
          targetAuthorId: selectedPostForComments.author_id,
          targetAuthorAlias: selectedPostForComments.author_alias,
        });
      } catch (e) {}
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`capitalk_comments_${selectedPostForComments.id}`, JSON.stringify(updated));
      } catch (e) {}
    }

    if (db && isFirebaseConfigured) {
      try {
        const insertPayload: any = {
          id: newComment.id,
          post_id: newComment.post_id,
          author_id: newComment.author_id || null,
          author_alias: newComment.author_alias,
          department: newComment.department || 'General',
          author_avatar: newComment.author_avatar || null,
          author_bio: newComment.author_bio || null,
          message: newComment.message,
          reply_to_comment_id: newComment.reply_to_comment_id || null,
          reply_to_alias: newComment.reply_to_alias || null,
          likes_count: 0,
          liked_by_users: [],
          is_admin: isCommentAdmin,
          created_at: newComment.created_at,
        };

        if (isCommentAdmin) {
          const adminToken = getAdminToken();
          await fetch('/api/freedom-wall/moderate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(adminToken ? { 'x-admin-token': adminToken } : {}),
            },
            body: JSON.stringify({
              action: 'comment',
              postId: selectedPostForComments.id,
              commentData: insertPayload,
            }),
          }).catch(() => {});
        } else {
          await setDoc(doc(db, COLLECTIONS.FREEDOM_COMMENTS, newComment.id), insertPayload);
          await updateDoc(doc(db, COLLECTIONS.FREEDOM_POSTS, selectedPostForComments.id), {
            comments_count: increment(1),
          }).catch(() => {});
        }

        const targetUserId = selectedPostForComments.author_id || selectedPostForComments.id;
        const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const cleanTargetId = (targetUserId || '').trim().toLowerCase();
        const cleanTargetAlias = (selectedPostForComments.author_alias || '').trim().toLowerCase().replace(/^@/, '');
        const targetKeys = Array.from(
          new Set([cleanTargetId, cleanTargetAlias, cleanTargetAlias ? `@${cleanTargetAlias}` : ''].filter(Boolean))
        );

        await setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notifId), {
          id: notifId,
          target_user_id: targetUserId,
          target_keys: targetKeys,
          post_id: selectedPostForComments.id,
          type: 'comment',
          actor_alias: newComment.author_alias,
          actor_username: actorUsername,
          actor_avatar: actorAvatar,
          actor_department: newComment.department,
          message_snippet: selectedPostForComments.message.slice(0, 60),
          comment_text: newComment.message.slice(0, 60),
          read: false,
          created_at: new Date().toISOString(),
        }).catch(() => {});
      } catch (e) {}
    }
  };

  // Check if a pinned note is still active (within 24 hours of being pinned)
  const isPinnedActive = React.useCallback((post: FreedomPost) => {
    if (!post.is_pinned) return false;
    if (post.pinned_at) {
      const pinAgeMs = Date.now() - new Date(post.pinned_at).getTime();
      const ONE_DAY_MS = 24 * 60 * 60 * 1000;
      return pinAgeMs <= ONE_DAY_MS;
    }
    return true;
  }, []);

  // Filter & Sort Posts
  const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'anon');

  const allMyAliases = React.useMemo(() => {
    return Array.from(new Set([
      ...(myPseudonyms || []),
      ...(currentUser?.username ? [currentUser.username] : []),
    ])).map((p) => p.replace(/^@/, '').trim().toLowerCase()).filter(Boolean);
  }, [myPseudonyms, currentUser?.username]);

  const checkIsMyPost = React.useCallback((post: FreedomPost) => {
    if ((myPostIds || []).includes(post.id)) return true;
    if (post.author_id && currentUserId && post.author_id === currentUserId) return true;
    const cleanAlias = post.author_alias?.replace(/^@/, '').trim().toLowerCase();
    if (cleanAlias && allMyAliases.includes(cleanAlias)) return true;
    return false;
  }, [myPostIds, currentUserId, allMyAliases]);

  const myPostsCount = React.useMemo(() => {
    return (freedomPosts || []).filter((p) => {
      if (p.dedicated_to && !p.message) return false;
      return checkIsMyPost(p);
    }).length;
  }, [freedomPosts, checkIsMyPost]);

  const pendingNotesCount = React.useMemo(() => {
    return (freedomPosts || []).filter((p) => (!p.dedicated_to || p.message) && p.status === 'pending').length;
  }, [freedomPosts]);

  const filteredPosts = (freedomPosts || [])
    .filter((post) => {
      // Filter out pure song dedications without regular note message (they belong on the Music Wall)
      if (post.dedicated_to && !post.message) return false;

      const isMyPost = checkIsMyPost(post);

      // Pending Notes tab filter (admin review queue)
      if (activeTab === 'pending') {
        if (!isAdminUser || post.status !== 'pending') return false;
      } else if (activeTab === 'my_notes') {
        // Author's own notes (pending or approved, never rejected)
        if (!isMyPost || post.status === 'rejected') return false;
      } else {
        // Public feeds (Latest / Trending): hide pending & rejected notes until approved
        if (post.status === 'pending' || post.status === 'rejected') {
          return false;
        }
      }

      const matchDept = departmentFilter === 'all' || post.department === departmentFilter;
      const matchQuery =
        !searchQuery.trim() ||
        (post.title && post.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
        post.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.author_alias.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.department.toLowerCase().includes(searchQuery.toLowerCase());
      return matchDept && matchQuery;
    })
    .sort((a, b) => {
      // Pinned notes that are active (created within 1 day) ALWAYS stay at the top
      const aPinned = isPinnedActive(a);
      const bPinned = isPinnedActive(b);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;

      if (activeTab === 'trending') return b.likes_count - a.likes_count;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  // Reset to page 1 whenever active filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, departmentFilter, searchQuery]);

  const isUnfilteredPublicFeed =
    (activeTab === 'latest' || activeTab === 'trending') &&
    departmentFilter === 'all' &&
    !searchQuery.trim();

  const effectiveTotalNotes =
    isUnfilteredPublicFeed && hasMoreFreedomPosts
      ? Math.max(filteredPosts.length, totalActiveFreedomPostsCount)
      : filteredPosts.length;

  const loadedPages = Math.max(1, Math.ceil(filteredPosts.length / NOTES_PER_PAGE));
  const totalPages = Math.max(1, Math.ceil(effectiveTotalNotes / NOTES_PER_PAGE));
  const maxReachablePage = hasMoreFreedomPosts ? Math.min(totalPages, loadedPages + 1) : totalPages;

  const visiblePageNumbers = React.useMemo(() => {
    const maxPage = Math.max(1, totalPages);
    let start = Math.max(1, currentPage - 1);
    let end = start + 2;

    if (end > maxPage) {
      end = maxPage;
      start = Math.max(1, end - 2);
    }

    const pages = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }, [currentPage, totalPages]);

  const paginatedPosts = React.useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * NOTES_PER_PAGE;
    return filteredPosts.slice(start, start + NOTES_PER_PAGE);
  }, [filteredPosts, currentPage, totalPages]);

  // Enhanced targetPostId Redirection: finds notes inside pagination, resets filters, navigates to page & scrolls into view with high-visibility highlight
  React.useEffect(() => {
    if (!targetPostId || !freedomPosts || freedomPosts.length === 0) return;

    // 1. Find the target note in the overall freedomPosts pool
    const targetPost = freedomPosts.find((p) => p.id === targetPostId);
    if (!targetPost) return;

    // 2. Clear any search query or active filter that would exclude the target note
    if (departmentFilter !== 'all' && targetPost.department !== departmentFilter) {
      setDepartmentFilter('all');
    }
    if (searchQuery.trim()) {
      setSearchQuery('');
    }
    if (activeTab === 'my_notes') {
      const isMine = (myPostIds || []).includes(targetPost.id) || targetPost.author_id === currentUserId;
      if (!isMine) {
        setActiveTab('latest');
      }
    }

    // 3. Compute which pagination page contains this note
    const allPostsMatchingOrder = (freedomPosts || [])
      .filter((p) => !p.dedicated_to || p.message)
      .sort((a, b) => {
        const aPinned = isPinnedActive(a);
        const bPinned = isPinnedActive(b);
        if (aPinned && !bPinned) return -1;
        if (!aPinned && bPinned) return 1;
        if (activeTab === 'trending') return b.likes_count - a.likes_count;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

    const noteIndex = allPostsMatchingOrder.findIndex((p) => p.id === targetPostId);
    if (noteIndex !== -1) {
      const calculatedPage = Math.floor(noteIndex / NOTES_PER_PAGE) + 1;
      if (currentPage !== calculatedPage) {
        setCurrentPage(calculatedPage);
      }
    }

    // 4. Scroll smoothly to the target card and display high-visibility glow
    let pollCount = 0;
    const maxPolls = 20;
    const scrollInterval = setInterval(() => {
      pollCount++;
      const el = document.getElementById(`post-${targetPostId}`);
      if (el) {
        clearInterval(scrollInterval);
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-[#8ed462]', 'scale-[1.02]', 'transition-all', 'duration-500');
        setTimeout(() => {
          el.classList.remove('ring-2', 'ring-[#8ed462]', 'scale-[1.02]');
          setTargetPostId(null);
        }, 4000);
      } else if (pollCount >= maxPolls) {
        clearInterval(scrollInterval);
        setTargetPostId(null);
      }
    }, 120);

    return () => clearInterval(scrollInterval);
  }, [targetPostId, freedomPosts, NOTES_PER_PAGE, departmentFilter, searchQuery, activeTab, myPostIds, currentUserId, isPinnedActive, currentPage, setTargetPostId]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > maxReachablePage) return;
    setCurrentPage(newPage);
    const el = document.getElementById('posts-feed-container');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (newPage * NOTES_PER_PAGE > filteredPosts.length && hasMoreFreedomPosts && !isFetchingMoreFreedomPosts) {
      void loadMoreFreedomPosts();
    }
  };

  const renderPostCard = (post: FreedomPost) => {
    const hasLiked = currentUserId ? post.liked_by_users?.includes(currentUserId) : false;
    const isPostAdmin = Boolean(post.is_admin);
    const isPinned = isPinnedActive(post);
    const isMyPost = checkIsMyPost(post);
    const commentsCount = commentsCountMap[post.id] || 0;
    const isActionMenuOpen = openActionMenuPostId === post.id;

    // Retain user's chosen note color, or adapt default white to dark theme
    const isCustomColor = Boolean(post.color && post.color !== '#ffffff' && post.color !== '#fff');
    const cardBgColor = isCustomColor
      ? post.color
      : isPostAdmin
      ? '#701a31'
      : isDarkMode
      ? '#1e1f1c'
      : '#ffffff';
    const isDark = isColorDark(cardBgColor);

    return (
      <article
        key={post.id}
        id={`post-${post.id}`}
        style={{ backgroundColor: cardBgColor }}
        onClick={() => {
          if (post.song_title) {
            handleTogglePlaySong(post);
          }
        }}
        className={`rounded-[20px] sm:rounded-[28px] border overflow-visible relative transition-colors duration-200 ${
          post.song_title ? 'cursor-pointer' : ''
        } ${
          isDark
            ? 'border-white/15 text-white'
            : 'border-[var(--border-hairline)] text-[#2c2e2a]'
        } ${isPinned ? 'ring-2 ring-[#8ed462]' : ''}`}
      >
        {/* Pending Note Banner with 1-Click Approve Button for Admin */}
        {post.status === 'pending' && (
          <div className="bg-[#f5e211]/25 border-b border-[var(--border-hairline)] px-4 py-2 flex items-center justify-between gap-2 rounded-t-[20px] sm:rounded-t-[28px]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2c2e2a] dark:text-[#fffdf6]">
              <Clock className="w-3.5 h-3.5 animate-pulse" />
              <span>Pending Review</span>
            </div>
            {isAdminUser && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  approveFreedomPost(post.id);
                }}
                className="btn-pill-grass px-3.5 py-1 text-xs flex items-center gap-1.5 cursor-pointer"
                title="Approve note to make it visible to all students"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Approve Note</span>
              </button>
            )}
          </div>
        )}

        {/* Post Header */}
        <div className="p-4 pb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Profile Avatar */}
            <button
              type="button"
              onClick={() => setViewingProfile({
                username: post.author_alias || 'Anon Student',
                department: post.department || 'General',
                avatar_url: post.author_avatar || getAvatarForPseudonym(post.author_alias || 'Anon'),
                bio: post.author_bio,
                is_admin: isPostAdmin,
                author_id: post.author_id,
              })}
              className="relative shrink-0 cursor-pointer group/avatar"
              title="View student profile"
            >
              <img
                src={post.author_avatar || getAvatarForPseudonym(post.author_alias || 'Anon')}
                alt={post.author_alias}
                className={`w-10 h-10 rounded-full border object-cover group-hover/avatar:scale-105 transition-transform ${
                  isDark ? 'border-white/40 bg-white/10' : 'border-black/15 bg-black/5'
                }`}
                onError={(e) => {
                  (e.target as HTMLElement).setAttribute('src', getAvatarForPseudonym(post.author_alias || 'Anon'));
                }}
              />
              {isPostAdmin && (
                <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#2ba0ff] border border-white flex items-center justify-center text-[9px] text-[#2c2e2a] font-medium" title="Official Admin">
                  ✓
                </div>
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setViewingProfile({
                    username: post.author_alias || 'Anon Student',
                    department: post.department || 'General',
                    avatar_url: post.author_avatar || getAvatarForPseudonym(post.author_alias || 'Anon'),
                    bio: post.author_bio,
                    is_admin: isPostAdmin,
                    author_id: post.author_id,
                  })}
                  className={`font-medium text-[14.5px] hover:underline cursor-pointer truncate max-w-[170px] sm:max-w-[240px] text-left leading-tight ${
                    isDark ? 'text-white' : 'text-[#2c2e2a]'
                  }`}
                >
                  {post.author_alias || 'Anon Student'}
                </button>

                {isPinned && (
                  <span className={`px-2 py-0.5 text-[10px] font-medium rounded-full uppercase tracking-wider shrink-0 flex items-center gap-1 border ${
                    isDark ? 'bg-white/20 text-white border-white/30' : 'bg-[#f5e211]/35 text-[#2c2e2a] border-[#2c2e2a]/20'
                  }`}>
                    <Pin className="w-2.5 h-2.5 fill-current" />
                    Pinned
                  </span>
                )}
                {isPostAdmin && !isPinned && (
                  <span className={`px-2 py-0.5 text-[10px] font-medium rounded-full uppercase tracking-wider shrink-0 border ${
                    isDark ? 'bg-white/20 text-white border-white/30' : 'bg-[#701a31]/10 text-[#701a31] border-[#701a31]/30'
                  }`}>
                    Official
                  </span>
                )}
                {isMyPost && !isPinned && !isPostAdmin && (
                  <span className={`px-2 py-0.5 text-[10px] font-medium rounded-full uppercase tracking-wider shrink-0 border ${
                    isDark ? 'bg-white/20 text-white border-white/30' : 'bg-black/5 text-[#2c2e2a] border-black/15'
                  }`}>
                    You
                  </span>
                )}
              </div>

              <div className={`flex items-center gap-1 text-[12px] leading-tight mt-0.5 ${
                isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'
              }`}>
                {!isPostAdmin && post.department && (
                  <>
                    <span className="font-normal text-[11px] truncate max-w-[130px] sm:max-w-[180px]">
                      {post.department.replace('College of ', '')}
                    </span>
                    <span>·</span>
                  </>
                )}
                <span className='text-[11px]'>{formatRelativeTime(post.created_at, now)}</span>
              </div>
            </div>
          </div>

          {/* Header Right Actions: 3-Dots More Options Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setOpenActionMenuPostId(isActionMenuOpen ? null : post.id)}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isDark
                    ? 'text-white/80 hover:text-white hover:bg-white/15'
                    : 'text-[#2c2e2a]/70 hover:text-[#2c2e2a] hover:bg-black/5'
                }`}
                title="Post options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {isActionMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setOpenActionMenuPostId(null)}
                  />
                  <div className="absolute right-0 top-full mt-1 w-44 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] z-50 py-1.5 text-xs font-medium animate-in fade-in zoom-in-95 duration-100 overflow-hidden text-[var(--text-ink)]">
                    {isAdminUser && post.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuPostId(null);
                          approveFreedomPost(post.id);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[var(--surface-sandstone)] text-[#2c2e2a] dark:text-[#8ed462] flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Approve Note</span>
                      </button>
                    )}

                    {isAdminUser && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuPostId(null);
                          togglePinFreedomPost(post.id);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] flex items-center gap-2 cursor-pointer"
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span>{isPinned ? 'Unpin from Top' : 'Pin to Top'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOpenActionMenuPostId(null);
                        setSelectedPostForReport(post);
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] flex items-center gap-2 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report Note</span>
                    </button>

                    {(isAdminUser || isMyPost) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionMenuPostId(null);
                          setSelectedPostForDelete(post);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] flex items-center gap-2 cursor-pointer border-t border-[var(--border-hairline)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Note</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Post Title & Message Body */}
        {(() => {
          const wordCount = countWords(post.message || '');
          const isLongPost = wordCount > 90;
          const isExpanded = Boolean(expandedPostIds[post.id]);
          return (
            <div className="px-4 pb-2.5">
              {post.title && (
                <h3 className={`text-base sm:text-lg font-medium leading-snug mb-1.5 break-words ${
                  isDark ? 'text-white' : 'text-[#2c2e2a]'
                }`}>
                  {post.title}
                </h3>
              )}
              <div
                id={`freedom-post-body-${post.id}`}
                className={`text-[14.5px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                  !isExpanded && isLongPost ? 'line-clamp-6' : ''
                } ${isDark ? 'text-white' : 'text-[#2c2e2a]'}`}
              >
                {post.message}
              </div>
              {isLongPost && (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={`freedom-post-body-${post.id}`}
                  onClick={() =>
                    setExpandedPostIds((prev) => ({
                      ...prev,
                      [post.id]: !prev[post.id],
                    }))
                  }
                  className={`mt-1 text-xs font-medium underline underline-offset-2 cursor-pointer ${
                    isDark ? 'text-[#f5e211] hover:text-white' : 'text-[#701a31] hover:text-[#2c2e2a]'
                  }`}
                >
                  {isExpanded ? 'Show less' : `Read more (${wordCount} words)`}
                </button>
              )}
            </div>
          );
        })()}

        {/* Dedicated / Attached Song Disk Player */}
        {post.song_title && (
          <VinylDiskPlayer
            songTitle={post.song_title}
            songArtist={post.song_artist}
            songImageUrl={post.song_image_url}
            songPreviewUrl={post.song_preview_url || cachedAudioPreviews[post.id]}
            songLink={post.song_link}
            songStartTime={post.song_start_time}
            songDuration={post.song_duration || 30}
            isDark={true}
            variant="card"
            isPlayingProp={activePlayingPostId === post.id}
            onTogglePlay={() => handleTogglePlaySong(post)}
          />
        )}

        {/* Attached Image / Animated GIF Media */}
        {post.image_url && (
          <div className={`relative w-full bg-[#171815] overflow-hidden select-none border-y ${
            isDark ? 'border-white/20' : 'border-black/10'
          }`}>
            <img
              src={post.image_url}
              alt="Campus Note Attachment"
              className="w-full h-auto object-contain max-h-[540px] mx-auto block cursor-pointer transition-opacity duration-200 hover:opacity-95"
              onClick={() => setZoomedImage(post.image_url || null)}
              loading="lazy"
              draggable={false}
            />
            {post.image_type === 'gif' && (
              <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-[#2c2e2a]/90 text-white text-[10px] font-medium rounded-full uppercase tracking-wider pointer-events-none">
                GIF
              </span>
            )}
          </div>
        )}

        {/* Campus Poll Widget */}
        {post.poll_options && post.poll_options.length > 0 && (() => {
          const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'guest_anon');
          const totalVotes = post.poll_options.reduce((sum, opt) => sum + (opt.votes_count || 0), 0);
          const userVotedOption = post.poll_options.find((opt) => opt.voted_users?.includes(currentUserId));
          const hasUserVoted = !!userVotedOption;

          return (
            <div className={`mx-4 my-2.5 p-3 rounded-[20px] border ${
              isDark ? 'bg-white/10 border-white/20 text-white' : 'bg-[#fffdf6]/75 border-black/10 text-[#2c2e2a]'
            }`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-[11px] font-medium uppercase tracking-wider flex items-center gap-1.5 truncate ${
                  isDark ? 'text-white/90' : 'text-[#2c2e2a]/75'
                }`}>
                  <BarChart2 className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-white' : 'text-[#2ba0ff]'}`} />
                  <span className="truncate">{post.poll_question || 'Campus Poll'}</span>
                </span>
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 border ${
                  isDark ? 'bg-white/20 text-white border-white/30' : 'bg-white text-[#2c2e2a]/75 border-black/10'
                }`}>
                  {hasUserVoted ? `${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'}` : 'Tap option to vote'}
                </span>
              </div>

              <div className="space-y-1.5">
                {post.poll_options.map((opt) => {
                  const optVotes = opt.votes_count || 0;
                  const percentage = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
                  const isMySelection = userVotedOption?.id === opt.id;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => voteFreedomPoll(post.id, opt.id)}
                      className={`w-full relative text-left px-3 py-2 rounded-full border transition-colors overflow-hidden cursor-pointer ${
                        isMySelection
                          ? isDark
                            ? 'bg-white/25 border-white text-white font-medium'
                            : 'bg-[#8ed462]/25 border-[#8ed462] text-[#2c2e2a] font-medium'
                          : isDark
                          ? 'bg-white/15 hover:bg-white/25 border-white/20 text-white'
                          : 'bg-white hover:bg-[#f5f1e4] border-black/10 text-[#2c2e2a]'
                      }`}
                    >
                      {/* Progress Bar Fill */}
                      {hasUserVoted && (
                        <div
                          className={`absolute top-0 bottom-0 left-0 transition-all duration-500 ${
                            isMySelection
                              ? isDark ? 'bg-white/30' : 'bg-[#8ed462]/35'
                              : isDark ? 'bg-white/15' : 'bg-black/5'
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                      )}

                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-medium">
                        <div className="flex items-center gap-1.5 truncate">
                          {isMySelection && <CheckCircle className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-white' : 'text-[#2c2e2a]'}`} />}
                          <span className="truncate">{opt.text}</span>
                        </div>

                        {hasUserVoted ? (
                          <div className="flex items-center gap-1 shrink-0 text-[11px] font-medium">
                            <span>{percentage}%</span>
                            <span className={`font-normal text-[10px] ${isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'}`}>({optVotes})</span>
                          </div>
                        ) : (
                          <div className={`shrink-0 text-[10px] font-medium uppercase ${isDark ? 'text-white' : 'text-[#2c2e2a]'}`}>
                            Vote
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {hasUserVoted ? (
                <p className={`text-[10px] font-medium text-center mt-1.5 ${isDark ? 'text-white' : 'text-[#2c2e2a]'}`}>
                  ✓ You voted in this poll
                </p>
              ) : (
                <p className={`text-[10px] text-center mt-1.5 italic ${isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'}`}>
                  Vote to reveal results
                </p>
              )}
            </div>
          );
        })()}

        {/* Post Metrics Bar */}
        <div className={`px-4 py-2 flex items-center justify-between text-[13px] border-t ${
          isDark ? 'border-white/15 text-white/80' : 'border-black/10 text-[#2c2e2a]/70'
        }`}>
          <button
            type="button"
            onClick={() => setReactorsPost(post)}
            className="flex items-center gap-1.5 hover:underline cursor-pointer text-left"
          >
            {renderStackedReactionBadges(hasLiked, post.likes_count)}
            <span className={`font-medium text-[11px] ${isDark ? 'text-white/90' : 'text-[#2c2e2a]/75'}`}>
              {post.likes_count > 0 ? `${post.likes_count} ${post.likes_count === 1 ? 'reaction' : 'reactions'}` : 'Be the first to react'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openCommentsModal(post)}
            className={`hover:underline cursor-pointer font-medium text-[11px] ${isDark ? 'text-white/90' : 'text-[#2c2e2a]/75'}`}
          >
            {commentsCount} {commentsCount === 1 ? 'comment' : 'comments'}
          </button>
        </div>

        {/* Action Buttons Bar (Like / Comment) */}
        <div className={`px-2 py-1.5 flex items-center justify-between border-t ${
          isDark ? 'border-white/15' : 'border-black/10'
        }`}>
          {/* Like Button */}
          <button
            type="button"
            onMouseDown={() => handleHeartPressStart(post)}
            onMouseUp={() => handleHeartPressEnd(post)}
            onMouseLeave={() => { if (heartPressTimer.current) clearTimeout(heartPressTimer.current); }}
            onTouchStart={() => handleHeartPressStart(post)}
            onTouchEnd={(e) => { e.preventDefault(); handleHeartPressEnd(post); }}
            onContextMenu={(e) => { e.preventDefault(); setReactorsPost(post); }}
            className={`flex-1 py-1.5 rounded-full flex items-center justify-center gap-1.5 text-[13.5px] font-medium transition-colors cursor-pointer select-none ${
              hasLiked
                ? isDark
                  ? 'text-[#ff705d] hover:bg-white/10'
                  : 'text-[#701a31] hover:bg-black/5'
                : isDark
                ? 'text-white/80 hover:bg-white/10 hover:text-white'
                : 'text-[#2c2e2a]/75 hover:bg-black/5 hover:text-[#2c2e2a]'
            }`}
            title="Tap to like · Hold to see who liked"
          >
            {hasLiked ? (
              <div className="w-5 h-5 flex items-center justify-center -my-0.5">
                <DotLottieReact
                  src="/animated-assets/lovee.lottie"
                  loop={false}
                  autoplay={true}
                  className="w-full h-full object-contain scale-125"
                />
              </div>
            ) : (
              <Heart className="w-4 h-4" />
            )}
          </button>

          {/* Comment Button */}
          <button
            type="button"
            onClick={() => openCommentsModal(post)}
            className={`flex-1 py-1.5 rounded-full flex items-center justify-center gap-1.5 text-[13.5px] font-medium transition-colors cursor-pointer select-none ${
              isDark
                ? 'text-white/80 hover:bg-white/10 hover:text-white'
                : 'text-[#2c2e2a]/75 hover:bg-black/5 hover:text-[#2c2e2a]'
            }`}
          >
            <FbCommentSvg className="w-4 h-4" />
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-ink)] flex flex-col font-sans pb-20 sm:pb-10 pt-3 sm:pt-5 px-2 sm:px-4 transition-colors duration-200">
      {/* ── Main Feed Column (Matching MidtermSzn max-w-[620px]) ────────────── */}
      <main className="flex-1 max-w-[620px] mx-auto w-full space-y-3 sm:space-y-4">
        {/* ── Prominent "What's on your mind?" Composer Card ──────────────────── */}
        <div className="px-1 sm:px-2 transition-colors flex items-center gap-3">
          {/* User Avatar (Outside of the input element) */}
          <button
            type="button"
            onClick={() => setViewState(currentUser ? 'register' : 'register')}
            className="shrink-0 relative group/avatar cursor-pointer"
            title={currentUser ? `@${currentUser.username}` : 'Profile'}
          >
            <img
              src={currentUser?.avatar_url || (currentUser?.username ? getAvatarForPseudonym(currentUser.username) : '/avatars/coin-left.jpg')}
              alt={currentUser?.username || 'You'}
              className="w-10 h-10 rounded-full object-cover border border-[var(--border-hairline)] bg-[var(--surface-sandstone)] group-hover/avatar:opacity-90 transition-opacity"
              onError={(e) => {
                (e.target as HTMLElement).setAttribute('src', getAvatarForPseudonym(currentUser?.username || 'Anon'));
              }}
            />
          </button>

          {/* Emphasized "What's on your mind?" Interactive Trigger */}
          <button
            type="button"
            onClick={() => setViewState('add_note')}
            className="flex-1 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] transition-colors rounded-full px-4 py-2.5 text-left text-[var(--text-muted)] hover:text-[var(--text-ink)] text-[14px] sm:text-[15px] font-medium truncate cursor-pointer flex items-center justify-between gap-2 group"
          >
            <span className="truncate">
              What&apos;s on your mind, {currentUser?.username || 'Capitolian'}?
            </span>
            <div className="w-7 h-7 rounded-full bg-[#8ed462] text-[#2c2e2a] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Plus className="w-4 h-4 stroke-[2.2]" />
            </div>
          </button>
        </div>

        {/* ── Filter Tabs & Search Bar ────────────────────────────────────────── */}
        <div className="py-1 transition-colors">
          {isSearchExpanded || searchQuery ? (
            <div className="flex items-center gap-2 animate-in fade-in zoom-in-95 duration-150">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes, topics, aliases..."
                  className="w-full ui-input pl-10 pr-8 py-2 text-[13px] rounded-full font-medium"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchExpanded(false);
                }}
                className="btn-pill-ghost px-3.5 py-2 text-xs shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab('latest')}
                  className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap cursor-pointer border ${
                    activeTab === 'latest'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Latest</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trending')}
                  className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap cursor-pointer border ${
                    activeTab === 'trending'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
                  }`}
                >
                  <Flame className={`w-3.5 h-3.5 ${activeTab === 'trending' ? 'text-[#2c2e2a]' : 'text-[#ff705d]'}`} />
                  <span>Trending</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('my_notes')}
                  className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap cursor-pointer border ${
                    activeTab === 'my_notes'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)]'
                  }`}
                >
                  <span>Your notes</span>
                </button>

                {/* Admin Pending Review Tab */}
                {isAdminUser && pendingNotesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('pending')}
                    className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer border ${
                      activeTab === 'pending'
                        ? 'bg-[#f5e211] text-[#2c2e2a] border-[#f5e211]'
                        : 'text-[var(--text-ink)] bg-[var(--surface-sandstone)] hover:bg-[#f5e211]/25 border-[var(--border-hairline)]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pending ({pendingNotesCount})</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchExpanded(true);
                    setTimeout(() => searchInputRef.current?.focus(), 50);
                  }}
                  className="p-2 sm:px-3 sm:py-1.5 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-ink)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer rounded-full"
                  title="Search campus notes"
                  aria-label="Search campus notes"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Search</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDeptModal(true)}
                  className={`p-2 rounded-full text-xs font-medium flex items-center justify-center transition-colors cursor-pointer relative border ${
                    departmentFilter !== 'all'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] border-[var(--border-hairline)]'
                  }`}
                  title={departmentFilter === 'all' ? 'Filter by department' : `Filtering by ${departmentFilter.replace('College of ', '')}`}
                  aria-label="Filter by department"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {departmentFilter !== 'all' && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--surface-canvas)] bg-[#701a31]" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Minimalist Department Filter Modal */}
        <ModalShell
          isOpen={showDeptModal}
          onClose={() => setShowDeptModal(false)}
          ariaLabel="Filter by Department"
          variant="center"
          className="max-w-sm w-full p-5 sm:p-6 flex flex-col max-h-[85vh] overflow-hidden"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] shrink-0">
            <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)]">
              Filter by Department
            </h3>
            <button
              type="button"
              onClick={() => setShowDeptModal(false)}
              className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
              aria-label="Close department filter"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto py-2.5 space-y-1 custom-scrollbar pr-1 flex-1">
            {/* All Departments Option */}
            <button
              type="button"
              onClick={() => {
                setDepartmentFilter('all');
                setShowDeptModal(false);
              }}
              className={`w-full px-3.5 py-2.5 rounded-full text-xs font-medium transition-colors flex items-center justify-between text-left cursor-pointer ${
                departmentFilter === 'all'
                  ? 'bg-[#8ed462] text-[#2c2e2a]'
                  : 'bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
            >
              <span>All Departments</span>
              {departmentFilter === 'all' && <Check className="w-4 h-4 text-[#2c2e2a]" />}
            </button>

            {/* Individual Departments */}
            {CU_DEPARTMENTS.map((dept) => {
              const isSelected = departmentFilter === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => {
                    setDepartmentFilter(dept);
                    setShowDeptModal(false);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-full text-xs font-medium transition-colors flex items-center justify-between text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[#8ed462] text-[#2c2e2a]'
                      : 'bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
                  }`}
                >
                  <span>{dept.replace('College of ', '')}</span>
                  {isSelected && <Check className="w-4 h-4 text-[#2c2e2a]" />}
                </button>
              );
            })}
          </div>
        </ModalShell>

        {/* ── Feed Content List ───────────────────────────────────────────────── */}
        {filteredPosts.length === 0 ? (
          <div className="text-center py-12 sm:py-16 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[28px] sm:rounded-[50px] p-6 sm:p-8">
            <div className="w-12 h-12 rounded-full bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] flex items-center justify-center mx-auto mb-3 text-xl">
              📝
            </div>
            <h3 className="text-base sm:text-lg font-medium text-[var(--text-ink)]">
              {activeTab === 'my_notes' ? 'No Created Notes Yet' : 'No Campus Notes Found'}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1.5 max-w-sm mx-auto leading-relaxed">
              {activeTab === 'my_notes'
                ? "You haven't posted any notes on the Campus Wall yet. Click below to share your first confession or thought!"
                : searchQuery || departmentFilter !== 'all'
                ? 'No notes match your active search filter. Try clearing your filters!'
                : 'Be the very first CU student to post an anonymous confession or thought on the wall!'}
            </p>
            <button
              type="button"
              onClick={() => setViewState('add_note')}
              className="mt-5 btn-pill-maroon px-5 py-2 text-xs cursor-pointer"
            >
              <span>Share a Note</span>
            </button>
          </div>
        ) : (
          <div id="posts-feed-container" className="scroll-mt-6 space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
              <span>
                <span className="font-medium text-[var(--text-ink)]">{effectiveTotalNotes}</span>{' '}
                {effectiveTotalNotes === 1 ? 'active note' : 'active notes'}
              </span>
              {totalPages > 1 && (
                <span>
                  Page {currentPage} of {totalPages}
                </span>
              )}
            </div>

            <div className="space-y-3 sm:space-y-4 mb-4">
              {paginatedPosts.length > 0 ? (
                paginatedPosts.map((post) => renderPostCard(post))
              ) : isFetchingMoreFreedomPosts ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  Loading notes…
                </div>
              ) : null}
            </div>

            {/* ── Minimalist Pagination Controls ─────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] sm:rounded-[28px] p-3.5 sm:p-4">
              <span className="text-xs font-normal text-[var(--text-muted)] text-center sm:text-left">
                Showing{' '}
                <span className="font-medium text-[var(--text-ink)]">
                  {paginatedPosts.length > 0 ? ((currentPage - 1) * NOTES_PER_PAGE) + 1 : 0}
                </span>{' '}
                -{' '}
                <span className="font-medium text-[var(--text-ink)]">
                  {((currentPage - 1) * NOTES_PER_PAGE) + paginatedPosts.length}
                </span>{' '}
                of <span className="font-medium text-[var(--text-ink)]">{effectiveTotalNotes}</span> notes
              </span>

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="w-8 h-8 rounded-full border border-[var(--border-hairline)] font-medium text-xs flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] shrink-0 cursor-pointer"
                  title="Previous Page (<)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1">
                  {visiblePageNumbers.map((pageNum) => {
                    const isDisabled = pageNum > maxReachablePage;
                    const isCurrent = pageNum === currentPage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => !isDisabled && handlePageChange(pageNum)}
                        disabled={isDisabled}
                        className={`w-8 h-8 rounded-full text-xs font-medium transition-colors border flex items-center justify-center cursor-pointer ${
                          isCurrent
                            ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                            : isDisabled
                            ? 'bg-[var(--surface-sandstone)] text-[var(--text-muted)] border-[var(--border-hairline)] cursor-not-allowed opacity-40'
                            : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= maxReachablePage}
                  className="w-8 h-8 rounded-full border border-[var(--border-hairline)] font-medium text-xs flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] shrink-0 cursor-pointer"
                  title="Next Page (>)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── Load more from Firestore ───────────────────────────────────── */}
            {hasMoreFreedomPosts && currentPage >= loadedPages && (
              <div className="flex justify-center pt-1 pb-2">
                <button
                  type="button"
                  onClick={() => loadMoreFreedomPosts()}
                  disabled={isFetchingMoreFreedomPosts}
                  className="btn-pill-ghost px-5 py-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isFetchingMoreFreedomPosts
                    ? 'Loading…'
                    : effectiveTotalNotes > filteredPosts.length
                    ? `Load more notes (${effectiveTotalNotes - filteredPosts.length} older)`
                    : 'Load more notes'}
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Threaded Comments Sheet / Modal (Minimalist Facebook-Style) ──────── */}
      <ModalShell
        isOpen={Boolean(selectedPostForComments)}
        onClose={() => setSelectedPostForComments(null)}
        ariaLabel={selectedPostForComments ? `${selectedPostForComments.author_alias}'s Note` : 'Comments'}
        variant="center"
        className="p-0 w-full max-w-2xl h-[92dvh] sm:h-[85vh] flex flex-col overflow-hidden"
      >
        {selectedPostForComments && (
          <>
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0 bg-[var(--surface-card)]">
              <div className="flex items-center gap-2.5">
                <h3 className="font-medium text-base text-[var(--text-ink)]">
                  {selectedPostForComments.author_alias}'s Note
                </h3>
                <span className="px-2.5 py-0.5 bg-[var(--surface-sandstone)] text-[var(--text-muted)] text-xs font-medium rounded-full">
                  {commentsList.length} {commentsList.length === 1 ? 'comment' : 'comments'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPostForComments(null)}
                className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                aria-label="Close comments"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content (Original Note Snippet + Comments Thread) */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-[var(--surface-canvas)]">
              {/* Original Note Snippet */}
              {(() => {
                const isCmPostAdmin = Boolean(selectedPostForComments.is_admin);
                const isCustomCmColor = Boolean(selectedPostForComments.color && selectedPostForComments.color !== '#ffffff' && selectedPostForComments.color !== '#fff');
                const cmNoteBg = isCustomCmColor
                  ? selectedPostForComments.color
                  : isCmPostAdmin
                  ? '#701a31'
                  : isDarkMode
                  ? '#1e1f1c'
                  : '#ffffff';
                const isCmNoteDark = isColorDark(cmNoteBg);

                return (
                  <div
                    style={{ backgroundColor: cmNoteBg }}
                    className={`rounded-[20px] p-3.5 border space-y-1.5 ${
                      isCmNoteDark ? 'border-white/15 text-white' : 'border-[var(--border-hairline)] text-[#2c2e2a]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <img
                          src={selectedPostForComments.author_avatar || getAvatarForPseudonym(selectedPostForComments.author_alias || 'Anon')}
                          alt={selectedPostForComments.author_alias}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border object-cover ${
                            isCmNoteDark ? 'border-white/40 bg-white/10' : 'border-black/15 bg-black/5'
                          }`}
                        />
                        <div>
                          <p className={`font-medium text-xs ${isCmNoteDark ? 'text-white' : 'text-[#2c2e2a]'}`}>
                            {selectedPostForComments.author_alias}
                          </p>
                          <p className={`text-[10.5px] sm:text-[11px] ${isCmNoteDark ? 'text-white/80' : 'text-[#2c2e2a]/70'}`}>
                            {!isCmPostAdmin && selectedPostForComments.department && (
                              `${selectedPostForComments.department.replace('College of ', '')} · `
                            )}
                            {formatRelativeTime(selectedPostForComments.created_at, now)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className={`text-[13px] sm:text-[13.5px] leading-snug whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                      isCmNoteDark ? 'text-white' : 'text-[#2c2e2a]'
                    }`}>
                      {selectedPostForComments.message}
                    </p>

                    {selectedPostForComments.image_url && (
                      <div className="rounded-[20px] overflow-hidden border border-[var(--border-hairline)] bg-[#171815] max-h-44 mt-1.5">
                        <img
                          src={selectedPostForComments.image_url}
                          alt="Attached media"
                          className="w-full h-auto max-h-44 object-contain cursor-pointer"
                          onClick={() => setZoomedImage(selectedPostForComments?.image_url || null)}
                        />
                      </div>
                    )}

                    {/* Attached Song Vinyl Disk Player inside Comments Detail Modal */}
                    {selectedPostForComments.song_title && (
                      <div className="mt-2">
                        <VinylDiskPlayer
                          songTitle={selectedPostForComments.song_title}
                          songArtist={selectedPostForComments.song_artist}
                          songImageUrl={selectedPostForComments.song_image_url}
                          songPreviewUrl={selectedPostForComments.song_preview_url || cachedAudioPreviews[selectedPostForComments.id]}
                          songLink={selectedPostForComments.song_link}
                          songStartTime={selectedPostForComments.song_start_time}
                          songDuration={selectedPostForComments.song_duration || 30}
                          isDark={true}
                          variant="modal"
                          isPlayingProp={activePlayingPostId === selectedPostForComments.id}
                          onTogglePlay={() => handleTogglePlaySong(selectedPostForComments)}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Comments Feed List */}
              <div className="space-y-1.5">
                {isFetchingComments ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-2 text-[var(--text-muted)]">
                    <div className="w-5 h-5 rounded-full border-2 border-[var(--border-hairline)] border-t-[#8ed462] animate-spin" />
                    <p className="text-xs font-medium">Loading comments...</p>
                  </div>
                ) : commentsList.length === 0 ? (
                  <div className="text-center py-8 bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-hairline)] p-4">
                    <p className="font-medium text-xs sm:text-sm text-[var(--text-ink)]">No comments yet</p>
                    <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                      Be the first to share your thoughts on this note!
                    </p>
                  </div>
                ) : (
                  (() => {
                    const allCommentIds = new Set(commentsList.map((c) => c.id));
                    const rootComments = commentsList.filter(
                      (c) => !c.reply_to_comment_id || !allCommentIds.has(c.reply_to_comment_id)
                    );

                    const countAllDescendants = (commentId: string, visited = new Set<string>()): number => {
                      if (visited.has(commentId)) return 0;
                      visited.add(commentId);
                      const children = commentsList.filter((c) => c.reply_to_comment_id === commentId);
                      return children.reduce((total, child) => total + 1 + countAllDescendants(child.id, visited), 0);
                    };

                    const renderNode = (cm: FreedomComment, depth = 0) => {
                      const directReplies = commentsList.filter((c) => c.reply_to_comment_id === cm.id);
                      const totalRepliesCount = countAllDescendants(cm.id);
                      const isReply = depth > 0;
                      const isExpanded = !!expandedReplyCommentIds[cm.id];

                      const currentUid = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'anon');
                      const likedUsers = cm.liked_by_users || [];
                      const hasLiked = likedUsers.includes(currentUid);
                      const likesCount = cm.likes_count || 0;
                      const isCmAdmin = Boolean(cm.is_admin);

                      return (
                        <div key={cm.id} className="space-y-0.5">
                          <div className={`flex items-start gap-1.5 sm:gap-2 ${isReply ? 'ml-5 sm:ml-7' : ''}`}>
                            <button
                              type="button"
                              onClick={() => setViewingProfile({
                                username: cm.author_alias,
                                department: cm.department || (isCmAdmin ? 'Admin' : 'General'),
                                avatar_url: cm.author_avatar || (isCmAdmin ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(cm.author_alias)),
                                bio: cm.author_bio,
                                author_id: cm.author_id,
                                is_admin: isCmAdmin,
                              })}
                              className="shrink-0 cursor-pointer mt-0.5 relative group/avatar"
                              title={isCmAdmin ? "Official Admin" : `@${cm.author_alias}`}
                            >
                              <img
                                src={cm.author_avatar || (isCmAdmin ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(cm.author_alias))}
                                alt={cm.author_alias}
                                className={`${isReply ? 'w-6 h-6' : 'w-7 h-7 sm:w-7.5 sm:h-7.5'} rounded-full object-cover bg-[var(--surface-card)] ${
                                  isCmAdmin ? 'border-2 border-[#701a31]' : 'border border-[var(--border-hairline)]'
                                }`}
                              />
                              {isCmAdmin && (
                                <div
                                  className={`absolute -bottom-0.5 -right-0.5 ${isReply ? 'w-3 h-3 text-[7px]' : 'w-3.5 h-3.5 text-[8px]'} rounded-full bg-[#2ba0ff] border border-white flex items-center justify-center text-[#2c2e2a] font-medium`}
                                  title="Official Admin"
                                >
                                  ✓
                                </div>
                              )}
                            </button>

                            <div className="flex-1 min-w-0">
                              {/* Thin Compact Bubble with Relative Position for Reaction Indicator */}
                              <div className="relative inline-block max-w-[92%] sm:max-w-[85%] group/bubble">
                                <div className={`rounded-[20px] px-3 py-2 space-y-0.5 transition-colors ${
                                  isCmAdmin
                                    ? 'bg-[#701a31]/12 dark:bg-[#701a31]/30 border border-[#701a31]/35'
                                    : 'bg-[var(--surface-card)] border border-[var(--border-hairline)]'
                                }`}>
                                  <div className="flex items-center gap-1 leading-tight flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => setViewingProfile({
                                        username: cm.author_alias,
                                        department: cm.department || (isCmAdmin ? 'Admin' : 'General'),
                                        avatar_url: cm.author_avatar || (isCmAdmin ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(cm.author_alias)),
                                        bio: cm.author_bio,
                                        author_id: cm.author_id,
                                        is_admin: isCmAdmin,
                                      })}
                                      className={`font-medium text-[12px] sm:text-[12.5px] hover:underline cursor-pointer truncate ${
                                        isCmAdmin ? 'text-[#701a31] dark:text-[var(--accent-maroon-ink)]' : 'text-[var(--text-ink)]'
                                      }`}
                                    >
                                      @{cm.author_alias}
                                    </button>
                                    {isCmAdmin ? (
                                      <span className="px-1.5 py-0.2 text-[9px] font-medium uppercase tracking-wider rounded-full bg-[#701a31] text-white flex items-center gap-0.5 shrink-0">
                                        <span>Official</span>
                                      </span>
                                    ) : (
                                      cm.department && (
                                        <span className="text-[10px] text-[var(--text-muted)] font-normal">
                                          · {cm.department.replace('College of ', '')}
                                        </span>
                                      )
                                    )}
                                  </div>

                                  <p className="text-[12.5px] sm:text-[13px] leading-snug whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[var(--text-ink)] font-normal">
                                    {cm.message}
                                  </p>
                                </div>

                                {/* Reaction Heart Indicator Badge attached to Comment Bubble */}
                                {likesCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedCommentForReactors(cm);
                                    }}
                                    className="absolute -bottom-2 -right-1.5 sm:-right-2 bg-[var(--surface-card)] px-1.5 py-0.5 rounded-full border border-[var(--border-hairline)] flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium text-[var(--text-muted)] select-none animate-in zoom-in-75 duration-150 z-10 hover:scale-105 active:scale-95 transition-transform cursor-pointer group/pill"
                                    title={`${likesCount} ${likesCount === 1 ? 'person reacted with love' : 'people reacted with love'} (Click to see who reacted)`}
                                  >
                                    <div className="w-3.5 h-3.5 rounded-full bg-[#701a31] flex items-center justify-center text-white group-hover/pill:scale-110 transition-transform">
                                      <Heart className="w-2 h-2 fill-white text-white" />
                                    </div>
                                    <span className="text-[var(--text-ink)] font-medium">{likesCount}</span>
                                  </button>
                                )}
                              </div>

                              {/* Footer action links */}
                              <div className="flex items-center gap-2.5 sm:gap-3 px-2 pt-1 text-[10.5px] sm:text-[11px] text-[var(--text-muted)] font-medium leading-none">
                                <span>{formatRelativeTime(cm.created_at, now)}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleLikeComment(cm)}
                                  className={`hover:underline cursor-pointer flex items-center gap-1 transition-colors active:scale-95 ${
                                    hasLiked ? 'text-[#701a31] dark:text-[var(--accent-maroon-ink)] font-medium' : 'text-[var(--text-muted)] hover:text-[#701a31] dark:hover:text-[var(--accent-maroon-ink)]'
                                  }`}
                                >
                                  <span>{hasLiked ? 'Liked' : 'Like'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartReply(cm)}
                                  className="hover:underline cursor-pointer"
                                >
                                  Reply
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Nested Replies Collapsible */}
                          {directReplies.length > 0 && (
                            <div className="pl-6 sm:pl-7 space-y-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => toggleExpandReplies(cm.id)}
                                className="group/reply flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] py-0.5 cursor-pointer select-none transition-colors"
                              >
                                <span className="w-4 h-[1.5px] bg-[var(--border-hairline)] group-hover/reply:bg-[var(--text-muted)] transition-colors shrink-0" />
                                {isExpanded ? (
                                  <span className="flex items-center gap-1">
                                    <ChevronUp className="w-3 h-3" />
                                    <span>Hide {totalRepliesCount === 1 ? 'reply' : `${totalRepliesCount} replies`}</span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1">
                                    <ChevronDown className="w-3 h-3" />
                                    <span>
                                      {totalRepliesCount === 1
                                        ? 'View 1 reply'
                                        : `View ${totalRepliesCount} replies`}
                                    </span>
                                  </span>
                                )}
                              </button>

                              {isExpanded && (
                                <div className="space-y-1 animate-in slide-in-from-top-1 duration-150 border-l border-[var(--border-hairline)] pl-2 -ml-2">
                                  {directReplies.map((reply) => renderNode(reply, depth + 1))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    };

                    return rootComments.map((rootCm) => renderNode(rootCm, 0));
                  })()
                )}
              </div>
            </div>

            {/* Modal Input Footer */}
            <div className="p-2.5 sm:p-3 bg-[var(--surface-card)] border-t border-[var(--border-hairline)] shrink-0">
              {isAdminUser && (
                <div className="flex items-center justify-between px-1 mb-2 pb-1.5 border-b border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setCommentAsAdmin(!commentAsAdmin)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer border ${
                      commentAsAdmin
                        ? 'bg-[#701a31] text-white border-[#701a31]'
                        : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:opacity-90'
                    }`}
                  >
                    <span>{commentAsAdmin ? 'Replying as Admin (Official)' : 'Reply as Admin'}</span>
                    <span className={`w-2 h-2 rounded-full ${commentAsAdmin ? 'bg-[#8ed462] animate-pulse' : 'bg-[var(--text-muted)]'}`} />
                  </button>
                  {commentAsAdmin && (
                    <span className="text-[10px] font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)] uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#701a31] dark:bg-[var(--accent-maroon-ink)]" />
                      Admin Badge Active
                    </span>
                  )}
                </div>
              )}

              {replyingTo && (
                <div className="mb-2 px-3 py-1.5 bg-[var(--surface-sandstone)] rounded-[20px] text-[11px] font-normal text-[var(--text-ink)] flex items-center justify-between animate-in fade-in">
                  <div className="flex items-center gap-1.5">
                    <Reply className="w-3 h-3 text-[#2ba0ff]" />
                    <span>Replying to <span className="font-medium">@{replyingTo.alias}</span></span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-0.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                    title="Cancel reply"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              <form onSubmit={handleAddComment} className="flex items-center gap-2">
                <div className="relative shrink-0 hidden xs:block">
                  <img
                    src={commentAsAdmin ? '/avatars/coin-left.jpg' : (currentUser?.avatar_url || getAvatarForPseudonym(commentAlias))}
                    alt="My avatar"
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover bg-[var(--surface-sandstone)] ${
                      commentAsAdmin ? 'border-2 border-[#701a31]' : 'border border-[var(--border-hairline)]'
                    }`}
                  />
                  {commentAsAdmin && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2ba0ff] border border-white flex items-center justify-center text-[7px] text-[#2c2e2a] font-medium">
                      ✓
                    </div>
                  )}
                </div>
                <textarea
                  ref={commentInputRef}
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAddComment(e);
                    }
                  }}
                  placeholder={
                    replyingTo
                      ? `Reply as ${commentAsAdmin ? 'Admin' : `@${commentAlias}`} to @${replyingTo.alias}...`
                      : `Write a comment as ${commentAsAdmin ? 'Admin' : `@${commentAlias}`}...`
                  }
                  rows={1}
                  maxLength={2000}
                  className={`flex-1 ui-input rounded-full px-3.5 py-2 text-[13px] outline-none transition-colors resize-none max-h-24 overflow-y-auto leading-snug ${
                    commentAsAdmin ? 'border-[#701a31]/40 focus:border-[#701a31]' : ''
                  }`}
                  required
                />
                <button
                  type="submit"
                  disabled={!newCommentText.trim()}
                  className={`w-8.5 h-8.5 rounded-full disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors shrink-0 active:scale-95 cursor-pointer ${
                    commentAsAdmin
                      ? 'bg-[#701a31] text-white hover:opacity-90'
                      : 'bg-[#8ed462] text-[#2c2e2a] hover:opacity-90'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </>
        )}
      </ModalShell>

      {/* Report Note Modal */}
      {selectedPostForReport && (
        <ReportNoteModal
          post={selectedPostForReport}
          onClose={() => setSelectedPostForReport(null)}
        />
      )}

      {/* Delete Note Confirmation Modal */}
      {selectedPostForDelete && (
        <DeleteNoteModal
          post={selectedPostForDelete}
          onConfirm={() => {
            deleteFreedomPost(selectedPostForDelete.id);
          }}
          onClose={() => setSelectedPostForDelete(null)}
        />
      )}

      {/* Reactors Overlay — Who reacted to this note */}
      <ModalShell
        isOpen={Boolean(reactorsPost)}
        onClose={() => setReactorsPost(null)}
        ariaLabel="Reactions"
        variant="center"
        className="p-0 w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
      >
        {reactorsPost && (
          <>
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#701a31] flex items-center justify-center">
                  <Heart className="w-3.5 h-3.5 text-white fill-white" />
                </div>
                <h3 className="font-medium text-base text-[var(--text-ink)]">Reactions</h3>
                <span className="text-xs text-[var(--text-muted)]">({reactorsPost.likes_count})</span>
              </div>
              <button
                type="button"
                onClick={() => setReactorsPost(null)}
                className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                aria-label="Close reactions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reactors List */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
              {(reactorsPost.liked_by_users || []).length === 0 ? (
                <div className="text-center py-10 text-xs text-[var(--text-muted)]">
                  <Heart className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No reactions recorded yet.
                </div>
              ) : (
                (reactorsPost.liked_by_users || []).map((uid) => {
                  const profile = reactorsPost.liked_by_profiles?.[uid];
                  const displayName = profile?.username || (currentUser && currentUser.id === uid ? currentUser.username : `Student #${uid.slice(-4)}`);
                  const displayDept = profile?.department?.replace('College of ', '') || (currentUser && currentUser.id === uid ? currentUser.department.replace('College of ', '') : 'Campus');
                  const avatarUrl = (profile as any)?.avatar_url || getAvatarForPseudonym(displayName);

                  return (
                    <div key={uid} className="flex items-center gap-3 p-2.5 bg-[var(--surface-sandstone)] rounded-[20px] border border-[var(--border-hairline)]">
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-9 h-9 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-card)] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-[13px] text-[var(--text-ink)] truncate">{displayName}</p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">{displayDept}</p>
                      </div>
                      <div className="w-6 h-6 rounded-full bg-[#701a31] flex items-center justify-center shrink-0">
                        <Heart className="w-3 h-3 text-white fill-white" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3.5 border-t border-[var(--border-hairline)] shrink-0 bg-[var(--surface-card)]">
              <button
                type="button"
                onClick={() => setReactorsPost(null)}
                className="w-full btn-pill-ghost py-2 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </>
        )}
      </ModalShell>

      {/* Interactive User Profile Modal */}
      <ModalShell
        isOpen={Boolean(viewingProfile)}
        onClose={() => setViewingProfile(null)}
        ariaLabel="Student Profile"
        variant="center"
        className="p-6 max-w-sm w-full text-center relative"
      >
        {viewingProfile && (
          <>
            <button
              type="button"
              onClick={() => setViewingProfile(null)}
              className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full transition-colors text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              title="Close profile"
              aria-label="Close profile"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative w-20 h-20 mx-auto mb-3">
              <img
                src={viewingProfile.avatar_url || getAvatarForPseudonym(viewingProfile.username)}
                alt={viewingProfile.username}
                className="w-20 h-20 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-sandstone)]"
                onError={(e) => {
                  (e.target as HTMLElement).setAttribute('src', getAvatarForPseudonym(viewingProfile.username));
                }}
              />
              {viewingProfile.is_admin ? (
                <span className="absolute bottom-0 right-0 bg-[#701a31] text-white border border-[var(--surface-card)] rounded-full p-1 text-[10px]" title="Official Platform Admin">
                  👑
                </span>
              ) : (
                <span className="absolute bottom-0 right-0 w-4 h-4 bg-[#8ed462] border-2 border-[var(--surface-card)] rounded-full" title="Active Student" />
              )}
            </div>

            <h3 className="text-base font-medium text-[var(--text-ink)] flex items-center justify-center gap-1.5">
              @{viewingProfile.username}
              {viewingProfile.is_admin && (
                <span className="text-[10px] font-medium px-2 py-0.5 bg-[#701a31]/10 dark:bg-[#701a31]/30 text-[#701a31] dark:text-[var(--accent-maroon-ink)] border border-[#701a31]/25 rounded-full uppercase">
                  ADMIN
                </span>
              )}
            </h3>

            <div className="mt-1.5 inline-block px-3 py-0.5 bg-[var(--surface-sandstone)] text-[var(--text-muted)] rounded-full text-xs font-medium">
              {viewingProfile.department.replace('College of ', '')}
            </div>

            <div className="mt-3.5 p-3.5 bg-[var(--surface-sandstone)] rounded-[20px] text-left border border-[var(--border-hairline)]">
              <p className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Bio</p>
              <p className="text-xs text-[var(--text-ink)] leading-relaxed">
                {viewingProfile.bio?.trim() ? viewingProfile.bio : "Active student at CU."}
              </p>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  setViewingProfile(null);
                  startSearch();
                }}
                className="w-full btn-pill-grass py-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Chat on Campus</span>
              </button>
            </div>
          </>
        )}
      </ModalShell>

      {/* ── COMMENT REACTORS MODAL (BOTTOM SHEET / POPUP) ──────── */}
      <ModalShell
        isOpen={Boolean(selectedCommentForReactors)}
        onClose={() => setSelectedCommentForReactors(null)}
        ariaLabel="People who reacted"
        variant="sheet"
        className="p-0 max-w-sm w-full flex flex-col max-h-[75vh] sm:max-h-[70vh] overflow-hidden"
      >
        {selectedCommentForReactors && (() => {
          const cm = selectedCommentForReactors;
          const profiles = cm.liked_by_profiles || {};
          const rawLikedUserIds = cm.liked_by_users || Object.keys(profiles);
          const seen = new Set<string>();
          const uniqueUserIds = rawLikedUserIds.filter((uid) => {
            if (!uid || seen.has(uid)) return false;
            seen.add(uid);
            return true;
          });

          const reactorsList = uniqueUserIds.map((uid) => {
            const prof = profiles[uid];
            return {
              id: uid,
              username: prof?.username || (currentUser && currentUser.id === uid ? currentUser.username : (uid.length > 8 ? `Student #${uid.slice(-4)}` : uid)),
              department: prof?.department?.replace('College of ', '') || (currentUser && currentUser.id === uid ? currentUser.department.replace('College of ', '') : 'CU Student'),
              avatar_url: prof?.avatar_url || (prof?.username ? getAvatarForPseudonym(prof.username) : getAvatarForPseudonym(uid)),
              reacted_at: prof?.reacted_at,
            };
          });

          return (
            <>
              {/* Grab Bar on Mobile */}
              <div className="pt-2.5 pb-1 flex flex-col items-center justify-center sm:hidden shrink-0 bg-[var(--surface-card)]">
                <div className="w-12 h-1 bg-[var(--border-hairline)] rounded-full" />
              </div>

              {/* Header */}
              <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0 bg-[var(--surface-card)]">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#701a31] flex items-center justify-center text-white">
                    <Heart className="w-3.5 h-3.5 fill-white text-white" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)] tracking-tight leading-tight">
                      People who reacted
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-normal">
                      {reactorsList.length} {reactorsList.length === 1 ? 'reaction' : 'reactions'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCommentForReactors(null)}
                  className="p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>

              {/* Reactors List */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2.5 divide-y divide-[var(--border-hairline)] overscroll-contain">
                {reactorsList.length === 0 ? (
                  <div className="text-center py-8 text-xs text-[var(--text-muted)] font-normal">
                    No reactions yet.
                  </div>
                ) : (
                  reactorsList.map((user, idx) => (
                    <div key={`cm-reactor-${user.id || user.username || 'reactor'}-${idx}`} className="pt-2.5 first:pt-0 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={user.avatar_url || getAvatarForPseudonym(user.username)}
                            alt={user.username}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-[var(--border-hairline)] bg-[var(--surface-sandstone)]"
                            onError={(e) => {
                              (e.target as HTMLElement).setAttribute('src', '/avatars/coin-left.jpg');
                            }}
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#701a31] border border-[var(--surface-card)] flex items-center justify-center text-[8px] text-white">
                            <Heart className="w-2 h-2 fill-white text-white" />
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-xs sm:text-sm text-[var(--text-ink)] truncate">
                            {user.username}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] font-normal truncate">
                            {user.department}
                          </p>
                        </div>
                      </div>
                      {user.reacted_at && (
                        <span className="text-[10px] text-[var(--text-muted)] font-normal shrink-0">
                          {formatRelativeTime(user.reacted_at, now)}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          );
        })()}
      </ModalShell>

      {/* Fullscreen Image / GIF Lightbox Modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[120] bg-black/85 flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setZoomedImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            className="absolute top-4 right-4 p-2 bg-[#fffdf6] text-[#2c2e2a] hover:bg-[#8ed462] rounded-full transition-colors cursor-pointer"
            title="Close image preview"
            aria-label="Close image preview"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="max-w-4xl max-h-[85vh] p-1.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] overflow-hidden flex flex-col items-center justify-center animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomedImage}
              alt="Campus Note Attachment Preview"
              className="max-w-full max-h-[80vh] object-contain rounded-[14px]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
