'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { MusicVinylPaperCut } from './PaperCutArt';
import { CU_DEPARTMENTS, getAvatarForPseudonym } from '../lib/constants';
import { analyzeContentModeration } from '../lib/utils/profanityFilter';
import { validatePostBody } from '../lib/utils/textLimits';
import { FreedomPost } from '../lib/types';
import { db, isFirebaseConfigured, COLLECTIONS } from '../lib/firebase/client';
import { collection, doc, increment, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import {
  Plus,
  Heart,
  Search,
  X,
  Send,
  AlertTriangle,
  Clock,
  Flag,
  Trash2,
  ShieldAlert,
  Pin,
  CheckCircle,
  PlayCircle,
  Play,
  Pause,
  Music,
  RefreshCw,
  Flame,
  AlertCircle,
  MessageSquare,
  Users,
  ExternalLink,
  Mic2,
  Tv,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import { ReportNoteModal } from './ReportNoteModal';
import { DeleteNoteModal } from './DeleteNoteModal';
import { ModalShell } from './ModalShell';
import { getOrCreatePersistentUUID } from '../lib/utils/uuid';
import {
  getAdminToken,
  verifyAdminSession,
  purgeLegacyAdminKeys,
} from '../lib/auth/adminAuth';

function extractYoutubeId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  return match ? match[1] : null;
}

import { isColorDark } from '../lib/utils';

export const MusicWall: React.FC = () => {
  const {
    currentUser,
    freedomPosts,
    addFreedomPost,
    deleteFreedomPost,
    approveFreedomPost,
    likeFreedomPost,
    togglePinFreedomPost,
    myPostIds,
    myPseudonyms,
    setViewState,
    themeMode,
    hasMoreFreedomPosts,
    isFetchingMoreFreedomPosts,
    loadMoreFreedomPosts,
  } = useChatStore();

  const isDarkMode = themeMode === 1;

  const [isAdminUser, setIsAdminUser] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(getAdminToken());
  });
  const [postAsAdmin, setPostAsAdmin] = useState(false);
  const [commentAsAdmin, setCommentAsAdmin] = useState(false);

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
  const [selectedPostForDetail, setSelectedPostForDetail] = useState<FreedomPost | null>(null);

  // Modal Tab & Lyrics State
  const [detailModalTab, setDetailModalTab] = useState<'player' | 'lyrics' | 'video'>('player');
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [lyricsData, setLyricsData] = useState<{
    loading: boolean;
    lyrics: string | null;
    videoId?: string | null;
    error?: string | null;
  }>({ loading: false, lyrics: null });

  const fetchLyrics = async (post: FreedomPost) => {
    setLyricsData({ loading: true, lyrics: null, error: null });
    try {
      const vid = extractYoutubeId(post.song_link);
      const url = vid
        ? `/api/music/lyrics?id=${vid}&title=${encodeURIComponent(post.song_title || '')}&artist=${encodeURIComponent(post.song_artist || '')}`
        : `/api/music/lyrics?title=${encodeURIComponent(post.song_title || '')}&artist=${encodeURIComponent(post.song_artist || '')}`;

      const res = await fetch(url);
      const data = await res.json();
      if (data.success && data.lyrics) {
        setLyricsData({
          loading: false,
          lyrics: data.lyrics,
          videoId: data.videoId || vid,
        });
      } else {
        setLyricsData({
          loading: false,
          lyrics: null,
          videoId: data.videoId || vid,
          error: data.message || 'No official lyrics available for this track on YouTube Music.',
        });
      }
    } catch (e: any) {
      setLyricsData({
        loading: false,
        lyrics: null,
        error: 'Unable to load lyrics right now. Please try again.',
      });
    }
  };

  useEffect(() => {
    if (selectedPostForDetail) {
      if (activeAudioRef.current) {
        try {
          activeAudioRef.current.pause();
        } catch (e) {}
        setPlayingPostId(null);
      }
      setDetailModalTab('player');
      setCopiedLyrics(false);
      fetchLyrics(selectedPostForDetail);
    }
  }, [selectedPostForDetail?.id]);

  // Global Audio Playback State for CD Discs
  const [playingPostId, setPlayingPostId] = useState<string | null>(null);
  const [audioLoadingPostId, setAudioLoadingPostId] = useState<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
  }, []);

  const handleTogglePlaySong = async (e: React.MouseEvent, post: FreedomPost) => {
    e.stopPropagation();

    // If already playing this song -> pause
    if (playingPostId === post.id) {
      if (activeAudioRef.current) {
        if (activeAudioRef.current.paused) {
          const p = activeAudioRef.current.play();
          if (p !== undefined) {
            p.catch((err) => {
              if (err.name !== 'AbortError') {
                console.warn('Audio play notice:', err);
              }
            });
          }
        } else {
          try {
            activeAudioRef.current.pause();
          } catch (e) {}
          setPlayingPostId(null);
        }
      }
      return;
    }

    // If another song is playing, pause it first
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
      } catch (e) {}
      activeAudioRef.current = null;
    }

    setPlayingPostId(null);

    let previewUrl = post.song_preview_url;

    // Fetch on the fly if missing preview_url
    if (!previewUrl && post.song_title && post.song_artist) {
      try {
        setAudioLoadingPostId(post.id);
        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(post.song_artist + ' ' + post.song_title)}&entity=song&limit=1`, {
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.results && data.results.length > 0 && data.results[0].previewUrl) {
            previewUrl = data.results[0].previewUrl;
            post.song_preview_url = previewUrl;
          }
        }
      } catch (err) {
        // Ignore iTunes preview fetch error
      } finally {
        setAudioLoadingPostId(null);
      }
    }

    if (!previewUrl || !previewUrl.trim()) {
      setSelectedPostForDetail(post);
      return;
    }

    try {
      const audio = new Audio(previewUrl);
      activeAudioRef.current = audio;
      setPlayingPostId(post.id);

      audio.onended = () => {
        setPlayingPostId(null);
      };

      audio.onerror = () => {
        setPlayingPostId(null);
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (err.name !== 'AbortError') {
            console.warn('Audio playback notice:', err);
          }
          setPlayingPostId(null);
        });
      }
    } catch (err) {
      setPlayingPostId(null);
    }
  };

  // Comments state for Music Wall
  const [selectedPostForComments, setSelectedPostForComments] = useState<FreedomPost | null>(null);
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [commentsCountMap, setCommentsCountMap] = useState<Record<string, number>>({});
  const [newCommentText, setNewCommentText] = useState('');
  // commentAlias is derived directly from currentUser — no manual input needed
  const [isFetchingComments, setIsFetchingComments] = useState(false);

  useEffect(() => {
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

    let localComments: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`capitalk_comments_${post.id}`);
        if (raw) localComments = JSON.parse(raw);
      } catch (e) {}
    }
    setCommentsList(localComments);
    setIsFetchingComments(Boolean(db && isFirebaseConfigured && localComments.length === 0));
  };

  useEffect(() => {
    if (!selectedPostForComments || !db || !isFirebaseConfigured) return;
    const postId = selectedPostForComments.id;
    const q = query(
      collection(db, COLLECTIONS.FREEDOM_COMMENTS),
      where('post_id', '==', postId),
      orderBy('created_at', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCommentsList(rows);
        setCommentsCountMap((prev) => ({
          ...prev,
          [postId]: Math.max(prev[postId] || 0, rows.length),
        }));
        setIsFetchingComments(false);
      },
      () => setIsFetchingComments(false)
    );
    return () => {
      try { unsub(); } catch {}
    };
  }, [selectedPostForComments]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !selectedPostForComments) return;

    const isCommentAdmin = Boolean(isAdminUser && commentAsAdmin);
    const authorAlias = isCommentAdmin ? 'Admin' : (currentUser ? currentUser.username : 'Anon Student');
    const authorAvatar = isCommentAdmin ? '/avatars/coin-left.jpg' : (currentUser?.avatar_url || getAvatarForPseudonym(authorAlias));
    const authorDept = isCommentAdmin ? 'Admin' : (currentUser ? currentUser.department : 'General');

    const newComment = {
      id: 'cm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      post_id: selectedPostForComments.id,
      author_id: currentUser?.id || null,
      author_alias: authorAlias,
      author_avatar: authorAvatar,
      department: authorDept,
      is_admin: isCommentAdmin,
      message: newCommentText.trim(),
      likes_count: 0,
      liked_by_users: [],
      created_at: new Date().toISOString(),
    };

    const updated = [...commentsList, newComment];
    setCommentsList(updated);
    setCommentsCountMap((prev) => ({
      ...prev,
      [selectedPostForComments.id]: (prev[selectedPostForComments.id] || 0) + 1,
    }));
    setNewCommentText('');

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`capitalk_comments_${selectedPostForComments.id}`, JSON.stringify(updated));
      } catch (e) {}
    }

    if (db && isFirebaseConfigured) {
      try {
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
              commentData: newComment,
            }),
          });
        } else {
          await setDoc(doc(db, COLLECTIONS.FREEDOM_COMMENTS, newComment.id), newComment);
          await updateDoc(doc(db, COLLECTIONS.FREEDOM_POSTS, selectedPostForComments.id), {
            comments_count: increment(1),
          }).catch(() => {});
        }
      } catch (e) {}
    }
  };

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

  const [dedicatedTo, setDedicatedTo] = useState('');
  const [department, setDepartment] = useState<string>(currentUser ? currentUser.department : 'General');
  const [message, setMessage] = useState('');
  const [selectedColor, setSelectedColor] = useState('#fff1f3');
  const [moderationError, setModerationError] = useState<string | null>(null);

  // Anti-Bot & Rate Limit Protection State
  const COOLDOWN_SECONDS = 60;
  const DAILY_MAX_POSTS = 10;
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [dailyPostCount, setDailyPostCount] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Song Dedication State
  const [songSearchQuery, setSongSearchQuery] = useState('');
  const [songSearchResults, setSongSearchResults] = useState<any[]>([]);
  const [selectedSong, setSelectedSong] = useState<any | null>(null);
  const [isSearchingSong, setIsSearchingSong] = useState(false);
  
  const [honeypot, setHoneypot] = useState('');
  const [deviceId, setDeviceId] = useState<string>('');
  
  const searchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const persistentId = getOrCreatePersistentUUID();
      setDeviceId(persistentId);
    }
  }, []);

  React.useEffect(() => {
    if (!songSearchQuery.trim()) {
      setSongSearchResults([]);
      return;
    }
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearchingSong(true);
      try {
        const res = await fetch(`/api/music/search?q=${encodeURIComponent(songSearchQuery)}`);
        const data = await res.json();
        if (data.results?.trackmatches?.track) {
          setSongSearchResults(data.results.trackmatches.track);
        } else {
          setSongSearchResults([]);
        }
      } catch (e) {
        setSongSearchResults([]);
      } finally {
        setIsSearchingSong(false);
      }
    }, 500);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [songSearchQuery]);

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
  }, [isAdminUser, showCreateModal]);

  React.useEffect(() => {
    if (showCreateModal) {
      setModerationError(null);
    }
  }, [showCreateModal]);

  const [activeTab, setActiveTab] = useState<'trending' | 'latest'>('latest');

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModerationError(null);

    if (!selectedSong) {
      setModerationError('Please select a song to dedicate.');
      return;
    }

    const bodyCheck = validatePostBody(message);
    if (!bodyCheck.valid) {
      setModerationError(bodyCheck.error || 'Invalid message.');
      return;
    }

    const getAvailableTimeStr = (seconds: number) => {
      const unlockDate = new Date(Date.now() + seconds * 1000);
      return unlockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    const getDailyResetTimeStr = () => {
      try {
        const raw = localStorage.getItem('capitalk_wall_post_history');
        if (raw) {
          const timestamps: number[] = JSON.parse(raw);
          if (timestamps.length >= DAILY_MAX_POSTS) {
            const oldest = Math.min(...timestamps);
            const resetDate = new Date(oldest + 24 * 60 * 60 * 1000);
            return resetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          }
        }
      } catch (e) {}
      return 'tomorrow';
    };

    if (!postAsAdmin && !isAdminUser) {
      if (cooldownRemaining > 0) {
        const timeStr = getAvailableTimeStr(cooldownRemaining);
        const errMsg = `Cooldown Active: Please wait ${cooldownRemaining}s before publishing (Available at ${timeStr}).`;
        setModerationError(errMsg);
        useChatStore.setState({
          actionToast: {
            type: 'error',
            message: errMsg,
          },
        });
        return;
      }
      if (dailyPostCount >= DAILY_MAX_POSTS) {
        const resetTimeStr = getDailyResetTimeStr();
        const errMsg = `Daily Limit Reached (10/10 posts): You can post again at ${resetTimeStr}.`;
        setModerationError(errMsg);
        useChatStore.setState({
          actionToast: {
            type: 'error',
            message: errMsg,
          },
        });
        return;
      }
    }

    const modResult = analyzeContentModeration(message);
    if (modResult.contains_profanity) {
      setModerationError(`⚠️ Message blocked: Contains profane or inappropriate terms.`);
      return;
    }

    try {
      setIsSubmitting(true);
      const success = await addFreedomPost({
        author_alias: postAsAdmin
          ? '👑 CapiTalk Admin'
          : (currentUser ? currentUser.username : 'Anon Student'),
        department: currentUser ? currentUser.department : (department || 'General'),
        message: message.trim(),
        color: selectedColor || '#fff1f3',
        song_title: selectedSong.name,
        song_artist: selectedSong.artist,
        song_image_url: selectedSong.image_url || (selectedSong.image?.[3]?.['#text'] && !selectedSong.image[3]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[3]['#text'] : (selectedSong.image?.[2]?.['#text'] && !selectedSong.image[2]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[2]['#text'] : '')),
        song_preview_url: selectedSong.preview_url || '',
        song_link: selectedSong.url || `https://www.last.fm/search?q=${encodeURIComponent(selectedSong.artist + ' ' + selectedSong.name)}`,
        dedicated_to: dedicatedTo.trim() || undefined,
        is_admin: postAsAdmin,
      }, honeypot, deviceId);

      if (success) {
        if (!postAsAdmin && !isAdminUser) {
          const now = Date.now();
          localStorage.setItem('capitalk_wall_last_post_ts', String(now));
          setCooldownRemaining(60);
          try {
            const rawHistory = localStorage.getItem('capitalk_wall_post_history');
            const history: number[] = rawHistory ? JSON.parse(rawHistory) : [];
            const oneDayAgo = now - 24 * 60 * 60 * 1000;
            const updated = [...history.filter((ts) => ts > oneDayAgo), now];
            localStorage.setItem('capitalk_wall_post_history', JSON.stringify(updated));
            setDailyPostCount(updated.length);
          } catch (e) {}
        }

        setMessage('');
        setSelectedSong(null);
        setDedicatedTo('');
        setSongSearchQuery('');
        setShowCreateModal(false);
        setModerationError(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || 'anon' : 'anon');

  const isPinnedActive = React.useCallback((post: FreedomPost) => {
    if (!post.is_pinned) return false;
    if (post.pinned_at) {
      const pinAgeMs = Date.now() - new Date(post.pinned_at).getTime();
      const ONE_DAY_MS = 24 * 60 * 60 * 1000;
      return pinAgeMs <= ONE_DAY_MS;
    }
    return true;
  }, []);

  // Filter ONLY posts that have a song title
  const filteredPosts = (freedomPosts || [])
    .filter((post) => {
      if (!post.song_title) return false;
      if (post.status === 'pending') {
        return isAdminUser || post.author_id === currentUserId;
      }
      return true;
    })
    .sort((a, b) => {
      const aPinned = isPinnedActive(a);
      const bPinned = isPinnedActive(b);
      if (aPinned !== bPinned) {
        return aPinned ? -1 : 1;
      }
      if (activeTab === 'trending') {
        const scoreA = (a.likes_count * 2) + (a.comments_count || 0);
        const scoreB = (b.likes_count * 2) + (b.comments_count || 0);
        if (scoreA !== scoreB) return scoreB - scoreA;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const renderPostCard = (post: FreedomPost) => {
    const currentUserId = currentUser
      ? currentUser.id
      : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'anon');
    const hasLiked = currentUserId ? post.liked_by_users?.includes(currentUserId) : false;
    const isPostAdmin = Boolean(post.is_admin);
    const isPinned = isPinnedActive(post);
    const isThisPlaying = playingPostId === post.id;
    const isThisLoading = audioLoadingPostId === post.id;

    // Follow the user's chosen color, or adapt default light to dark theme
    const isCustomColor = Boolean(post.color && post.color !== '#fff1f3' && post.color !== '#ffffff' && post.color !== '#f5f1e4');
    const cardBgColor = isCustomColor
      ? post.color
      : isPostAdmin
      ? '#701a31'
      : isDarkMode
      ? '#1e1f1c'
      : '#f5f1e4';
    const isDark = isColorDark(cardBgColor);

    return (
      <div
        key={post.id}
        id={`post-${post.id}`}
        onClick={() => setSelectedPostForDetail(post)}
        style={{ backgroundColor: cardBgColor }}
        className={`p-3 rounded-[20px] transition-transform flex flex-col items-center justify-between group relative cursor-pointer select-none text-center hover:-translate-y-1 duration-200 border ${
          isDark
            ? 'border-white/15 text-white'
            : 'border-[var(--border-hairline)] text-[#2c2e2a]'
        }`}
      >
        {/* Top Dedicated To Badge */}
        <div className="w-full flex items-center justify-center min-h-[22px] px-1 mb-1">
          {post.status === 'pending' ? (
            <span className="px-2 py-0.5 bg-[#f5e211]/35 text-[#2c2e2a] text-[8px] sm:text-[9px] font-medium rounded-full truncate">
              ⏳ Pending
            </span>
          ) : isPinned ? (
            <span className="px-2 py-0.5 bg-[#f5e211] text-[#2c2e2a] text-[8px] sm:text-[9px] font-medium rounded-full truncate">
              📌
            </span>
          ) : post.dedicated_to ? (
            <span className="px-2 py-0.5 bg-[#701a31]/10 text-[#701a31] text-[8.5px] sm:text-[10px] font-medium rounded-full truncate max-w-full flex items-center gap-1 border border-[#701a31]/25">
              <span className="shrink-0">For:</span>
              <span className="truncate">{post.dedicated_to}</span>
            </span>
          ) : (
            <span className={`px-2 py-0.5 text-[8px] sm:text-[9px] font-medium rounded-full truncate ${
              isDark ? 'bg-white/20 text-white' : 'bg-black/5 text-[#2c2e2a]/75'
            }`}>
              {post.department ? post.department.replace('College of ', '') : 'Music'}
            </span>
          )}
        </div>

        {/* Vintage CD Disc Player Artwork — Click to Play Automatically */}
        <div
          onClick={(e) => handleTogglePlaySong(e, post)}
          className="relative my-auto flex items-center justify-center py-1 cursor-pointer group/cd"
          title={isThisPlaying ? "Click to Pause" : "Click to Play Song"}
        >
          <div
            className={`w-20 h-20 xs:w-24 xs:h-24 sm:w-28 sm:h-28 rounded-full bg-[#171815] border border-[#3a3c37] relative flex items-center justify-center transition-transform duration-300 ${
              isThisPlaying ? 'animate-spin scale-105' : 'group-hover/cd:scale-105 group-hover/cd:rotate-45'
            }`}
            style={{ animationDuration: '3.5s', animationTimingFunction: 'linear' }}
          >
            {/* CD Concentric Grooves */}
            <div className="absolute inset-1.5 rounded-full border border-white/10 pointer-events-none" />
            <div className="absolute inset-3.5 rounded-full border border-white/5 pointer-events-none" />
            <div className="absolute inset-5 rounded-full border border-white/10 pointer-events-none" />

            {/* Center Album Art Circular Sticker */}
            <div className="w-9 h-9 xs:w-11 xs:h-11 sm:w-13 sm:h-13 rounded-full overflow-hidden border border-[#3a3c37] relative flex items-center justify-center bg-[#fffdf6] shrink-0 z-10">
              {post.song_image_url && !post.song_image_url.includes('2a96cbd8b46e442fc41c2b86b821562f') ? (
                <img
                  src={post.song_image_url}
                  alt={post.song_title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#f5f1e4]">
                  <Music className="w-4 h-4 sm:w-5 sm:h-5 text-[#5b5d59]" />
                </div>
              )}

              {/* Center CD Spindle Hole */}
              <div className="absolute w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#fffdf6] border border-[#3a3c37] z-20" />
            </div>

            {/* Hover / Playing Status Overlay */}
            <div
              className={`absolute inset-0 rounded-full bg-black/45 flex items-center justify-center text-white z-30 transition-opacity ${
                isThisPlaying || isThisLoading ? 'opacity-100' : 'opacity-0 group-hover/cd:opacity-100'
              }`}
            >
              {isThisLoading ? (
                <RefreshCw className="w-6 h-6 sm:w-8 sm:h-8 text-[#f5e211] animate-spin" />
              ) : isThisPlaying ? (
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2c2e2a] border border-white/40 flex items-center justify-center">
                  <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f5e211] fill-[#f5e211]" />
                </div>
              ) : (
                <PlayCircle className="w-6 h-6 sm:w-8 sm:h-8 text-[#f5e211] fill-[#2c2e2a]" />
              )}
            </div>
          </div>
        </div>

        {/* Music Title and Artist */}
        <div className="w-full flex flex-col items-center mt-1.5">
          <h3 className={`text-[10.5px] xs:text-xs sm:text-sm font-medium truncate w-full tracking-tight leading-tight ${
            isDark ? 'text-white' : 'text-[#2c2e2a]'
          }`}>
            {post.song_title || 'Untitled Track'}
          </h3>
          <p className={`text-[8.5px] xs:text-[9.5px] sm:text-xs font-normal truncate w-full mt-0.5 ${
            isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'
          }`}>
            {post.song_artist || 'Unknown Artist'}
          </p>

          {/* Admin Approve Button */}
          {isAdminUser && post.status === 'pending' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                approveFreedomPost(post.id);
              }}
              className="mt-1.5 btn-pill-grass inline-flex items-center gap-0.5 px-2.5 py-0.5 text-[8px] sm:text-[9px] cursor-pointer"
              title="Admin: Approve & Publish"
            >
              <CheckCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span>Approve</span>
            </button>
          )}

          {/* Bottom Indicators (Like & Comment) */}
          <div className={`mt-1.5 flex items-center justify-center gap-1.5 text-[8.5px] xs:text-[9.5px] sm:text-[10px] font-medium ${
            isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'
          }`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                likeFreedomPost(post.id);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                hasLiked
                  ? isDark
                    ? 'text-[#ff705d] bg-white/15 font-medium'
                    : 'text-[#701a31] bg-white/75 font-medium'
                  : isDark
                  ? 'hover:text-white hover:bg-white/10'
                  : 'hover:text-[#2c2e2a] hover:bg-black/5'
              }`}
              title={hasLiked ? "Unlike song dedication" : "Like song dedication"}
            >
              {hasLiked ? (
                <div className="w-4 h-4 sm:w-4.5 sm:h-4.5 flex items-center justify-center -my-1 -mx-0.5">
                  <DotLottieReact
                    src="/animated-assets/love.lottie"
                    loop={false}
                    autoplay={true}
                    className="w-full h-full object-contain scale-125"
                  />
                </div>
              ) : (
                <Heart className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              )}
              <span>{post.likes_count || 0}</span>
            </button>
            {(commentsCountMap[post.id] || 0) > 0 && (
              <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 ${
                isDark ? 'text-white/75' : 'text-[#2c2e2a]/65'
              }`}>
                <MessageSquare className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span>{commentsCountMap[post.id]}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Derive the most recent approved song post for the hero
  const latestSong = (freedomPosts || [])
    .filter((p) => p.song_title && (p.status === 'approved' || !p.status))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0] || null;

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--surface-canvas)] text-[var(--text-ink)] overflow-y-auto w-full custom-scrollbar transition-colors duration-200">
      {/* ───────────────────── EDITORIAL HERO SECTION ───────────────────── */}
      <div className="relative w-full overflow-hidden bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)]">
        {/* Flat paper-cut vinyl & note geometry */}
        <div className="hidden lg:block absolute -bottom-6 right-4 w-[280px] opacity-90 pointer-events-none">
          <MusicVinylPaperCut className="w-full h-auto" />
        </div>
        <div className="hidden md:block absolute -top-16 -left-16 w-48 h-48 rounded-full border border-dashed border-[var(--border-hairline)] pointer-events-none" />

        <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-8 py-10 sm:py-14 flex flex-col lg:flex-row items-center gap-8 lg:gap-14">
          {/* Left copy */}
          <div className="flex-1 text-center lg:text-left">
            {/* Eyebrow + live track count */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#701a31]/10 dark:bg-[#701a31]/30 border border-[#701a31]/25 text-[#701a31] dark:text-[var(--accent-maroon-ink)] text-[11px] font-medium uppercase tracking-widest">
                <Music className="w-3 h-3" />
                Anonymous song sharing
              </span>
              {filteredPosts.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-ink)] text-[11px] font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#8ed462]" />
                  {filteredPosts.length} Dedicated Tracks
                </span>
              )}
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-medium text-[var(--text-ink)] leading-[1.08] tracking-tight mb-4">
              Share Songs with{' '}
              <span className="text-[#701a31] dark:text-[var(--accent-maroon-ink)]">
                Anyone
              </span>{' '}
              Anonymously
            </h2>

            <p className="text-[var(--text-muted)] text-sm sm:text-base font-normal leading-relaxed mb-7 max-w-md mx-auto lg:mx-0">
              Search and send your favorite tune to someone without revealing your identity.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={() => setViewState('dedicate_song')}
                className="btn-pill-grass inline-flex items-center gap-2 text-sm px-6 py-3 cursor-pointer"
              >
                Share a Song
              </button>
              <a
                href="#recent-songs"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('recent-songs')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn-pill-ghost inline-flex items-center gap-2 text-sm px-6 py-3"
              >
                Browse Songs
              </a>
            </div>
          </div>

          {/* Right: Most Recent Song vinyl sleeve card */}
          <div className="w-full lg:w-auto lg:min-w-[320px] lg:max-w-[370px] relative">
            {/* Paper-cut yellow backing tab */}
            <div className="hidden sm:block absolute -inset-1.5 rounded-[34px] bg-[#f5e211]/85 border border-[var(--border-hairline)] rotate-[-2deg] pointer-events-none" />
            <div
              role={latestSong ? 'button' : undefined}
              tabIndex={latestSong ? 0 : undefined}
              onClick={() => latestSong && setSelectedPostForDetail(latestSong)}
              onKeyDown={(e) => {
                if (latestSong && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setSelectedPostForDetail(latestSong);
                }
              }}
              className={`relative bg-[var(--surface-card)] rounded-[30px] border border-[var(--border-hairline)] overflow-hidden transition-transform duration-150 ${
                latestSong ? 'cursor-pointer hover:-translate-y-0.5' : ''
              }`}
            >
              {/* Card header */}
              <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-card)]">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#701a31]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f5e211]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8ed462]" />
                  </div>
                  <span className="text-[var(--text-muted)] text-[11px] font-medium ml-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Most Recent Song
                  </span>
                </div>
                {latestSong && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8ed462]/25 text-[var(--text-ink)] text-[10px] font-medium">
                    <Play className="w-2.5 h-2.5 fill-current" /> Open
                  </span>
                )}
              </div>

              {/* Card body */}
              {latestSong ? (
                <div className="p-5 flex gap-3.5 items-center">
                  {/* Album art */}
                  <div className="w-16 h-16 rounded-[14px] border border-[var(--border-hairline)] overflow-hidden flex-shrink-0 bg-[var(--surface-sandstone)] flex items-center justify-center">
                    {latestSong.song_image_url && !latestSong.song_image_url.includes('2a96cbd8b46e442fc41c2b86b821562f') ? (
                      <img
                        src={latestSong.song_image_url}
                        alt={latestSong.song_title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <Music className="w-7 h-7 text-[var(--text-muted)]" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    {latestSong.dedicated_to && (
                      <p className="text-[#701a31] dark:text-[var(--accent-maroon-ink)] text-[11px] font-medium uppercase tracking-wide mb-1 flex items-center gap-1">
                        <Send className="w-3 h-3 flex-shrink-0" />
                        Sent to {latestSong.dedicated_to}:
                      </p>
                    )}
                    {latestSong.song_link ? (
                      <a
                        href={latestSong.song_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[var(--text-ink)] font-medium text-sm leading-tight hover:underline truncate"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {latestSong.song_title}
                      </a>
                    ) : (
                      <p className="text-[var(--text-ink)] font-medium text-sm leading-tight truncate">{latestSong.song_title}</p>
                    )}
                    <p className="text-[var(--text-muted)] text-xs font-normal mt-0.5 truncate">
                      {latestSong.song_artist}
                    </p>
                    <p className="text-[var(--text-muted)] text-[10px] font-normal mt-1.5 opacity-80">
                      {new Date(latestSong.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center text-[var(--text-muted)] text-sm font-medium">
                  <Music className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No songs shared yet
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* ──────────────────────────────────────────────────────── */}

      <div id="recent-songs" className="flex-1 max-w-[1200px] w-full mx-auto px-3 sm:px-8 py-6 sm:py-10 space-y-4">
        {/* Song Cards Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-4 md:gap-5">
          {filteredPosts.map((post) => renderPostCard(post))}
        </div>
        {filteredPosts.length === 0 && (
           <div className="text-center py-16 px-6 max-w-md mx-auto bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[50px]">
             <Music className="w-12 h-12 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
             <h3 className="text-lg font-medium text-[var(--text-ink)]">No dedications yet</h3>
             <p className="text-[var(--text-muted)] text-sm font-normal mt-1.5">Be the first to dedicate a song.</p>
           </div>
        )}
        {hasMoreFreedomPosts && (
          <div className="flex justify-center pt-2 pb-4">
            <button
              type="button"
              onClick={() => loadMoreFreedomPosts()}
              disabled={isFetchingMoreFreedomPosts}
              className="btn-pill-ghost px-5 py-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isFetchingMoreFreedomPosts ? 'Loading…' : 'Load more songs'}
            </button>
          </div>
        )}
      </div>

      {/* Full Music Dedication Detail Modal */}
      <ModalShell
        isOpen={Boolean(selectedPostForDetail)}
        onClose={() => setSelectedPostForDetail(null)}
        ariaLabel="Music Dedication Details"
        variant="center"
        className="p-0 w-full max-w-lg my-auto max-h-[92vh] flex flex-col overflow-hidden"
      >
        {selectedPostForDetail && (() => {
          const post = freedomPosts.find((p) => p.id === selectedPostForDetail.id) || selectedPostForDetail;
          const currentUserId = currentUser
            ? currentUser.id
            : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'anon');
          const hasLiked = currentUserId ? post.liked_by_users?.includes(currentUserId) : false;
          const isPostAdmin = Boolean(post.is_admin);
          const isPinned = isPinnedActive(post);
          const allMyAliases = Array.from(new Set([
            ...(myPseudonyms || []),
            ...(currentUser?.username ? [currentUser.username] : []),
          ])).map((p) => p.replace(/^@/, '').trim().toLowerCase()).filter(Boolean);
          const cleanPostAlias = post.author_alias?.replace(/^@/, '').trim().toLowerCase();
          const isMyPost = (myPostIds || []).includes(post.id) || (post.author_id && post.author_id === currentUserId) || (cleanPostAlias && allMyAliases.includes(cleanPostAlias));

          const videoId = lyricsData.videoId || extractYoutubeId(post.song_link);

          return (
            <>
              {/* Top Header Bar */}
              <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex justify-between items-center bg-[var(--surface-sandstone)] shrink-0">
                <div className="flex items-center gap-2 truncate">
                  {post.dedicated_to ? (
                    <span className="px-3 py-1 bg-[#701a31]/10 dark:bg-[#701a31]/30 text-[#701a31] dark:text-[var(--accent-maroon-ink)] text-xs font-medium rounded-full border border-[#701a31]/25 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span className="truncate">For: {post.dedicated_to}</span>
                    </span>
                  ) : (
                    <span className="px-3 py-1 bg-[var(--surface-card)] text-[var(--text-ink)] text-xs font-medium rounded-full border border-[var(--border-hairline)]">
                      {post.department ? post.department.replace('College of ', '') : 'Music Wall'}
                    </span>
                  )}
                  {isPinned && (
                    <span className="px-2.5 py-0.5 bg-[#f5e211] text-[#2c2e2a] text-[10px] font-medium rounded-full">
                      📌 Pinned
                    </span>
                  )}
                  {post.status === 'pending' && (
                    <span className="px-2.5 py-0.5 bg-[#f5e211]/30 text-[var(--text-ink)] text-[10px] font-medium rounded-full border border-[var(--border-hairline)]">
                      Pending Review
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPostForDetail(null)}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                  aria-label="Close detail"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="px-5 pt-2.5 pb-2 border-b border-[var(--border-hairline)] bg-[var(--surface-card)] flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailModalTab('player')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer border ${
                    detailModalTab === 'player'
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-ink)] border-[var(--border-hairline)]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>Dedication & Music</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDetailModalTab('lyrics');
                    if (!lyricsData.lyrics && !lyricsData.loading) {
                      fetchLyrics(post);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer relative border ${
                    detailModalTab === 'lyrics'
                      ? 'bg-[#701a31] text-white border-[#701a31]'
                      : 'bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-ink)] border-[var(--border-hairline)]'
                  }`}
                >
                  <Mic2 className="w-3.5 h-3.5" />
                  <span>Live Lyrics</span>
                  {lyricsData.loading && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f5e211] animate-ping" />
                  )}
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 custom-scrollbar space-y-4">
                {/* ── TAB 1: DEDICATION & AUTO-PLAYING FULL MUSIC ── */}
                {detailModalTab === 'player' && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    {/* Track Card with Spinning Vinyl */}
                    <div className="flex items-center gap-3.5 p-3.5 bg-[#2c2e2a] dark:bg-[#151613] text-[#fffdf6] rounded-[20px] border border-[#3a3c37] relative overflow-hidden">
                      {/* Spinning Vinyl CD */}
                      <div
                        className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#171815] border border-[#3a3c37] relative flex items-center justify-center shrink-0 animate-spin"
                        style={{ animationDuration: '6s', animationTimingFunction: 'linear' }}
                      >
                        <div className="absolute inset-1 rounded-full border border-white/10" />
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden border border-white/30 relative flex items-center justify-center bg-[#171815] shrink-0">
                          {post.song_image_url && !post.song_image_url.includes('2a96cbd8b46e442fc41c2b86b821562f') ? (
                            <img
                              src={post.song_image_url}
                              alt={post.song_title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Music className="w-3.5 h-3.5 text-[#f5e211]" />
                          )}
                          <div className="absolute w-2 h-2 rounded-full bg-[#fffdf6] border border-[#171815]" />
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 z-10">
                        <h3 className="font-medium text-sm sm:text-base text-[#fffdf6] truncate leading-snug" title={post.song_title}>
                          {post.song_title}
                        </h3>
                        <p className="text-xs text-[#b5b5ae] font-normal truncate mt-0.5" title={post.song_artist}>
                          {post.song_artist}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#b5b5ae] font-normal">
                          <span className="truncate">by @{post.author_alias || 'Anon'}</span>
                          {post.department && (
                            <>
                              <span>•</span>
                              <span className="text-[#8ed462] font-medium truncate">
                                {post.department.replace('College of ', '')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Note Title & Dedication Message (Quote Card) */}
                    {(post.title || (post.message && post.message.trim() && !post.message.startsWith('🎵 '))) && (
                      <div className="bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] p-4">
                        <div className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1 flex items-center gap-1">
                          <span>Dedication Message</span>
                        </div>
                        {post.title && (
                          <h4 className="text-sm sm:text-base font-medium text-[var(--text-ink)] mb-1.5 break-words">
                            {post.title}
                          </h4>
                        )}
                        {post.message && post.message.trim() && !post.message.startsWith('🎵 ') && (
                          <p className="text-xs sm:text-sm text-[var(--text-ink)] font-normal leading-relaxed whitespace-pre-wrap break-words italic">
                            &ldquo;{post.message.trim()}&rdquo;
                          </p>
                        )}
                      </div>
                    )}

                    {/* Full Track Auto-playing YouTube Music Player */}
                    {videoId ? (
                      <div className="w-full aspect-video rounded-[20px] overflow-hidden border border-[var(--border-hairline)] bg-black">
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&enablejsapi=1`}
                          title={post.song_title || 'YouTube Music'}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                    ) : (
                      <div className="p-4 bg-[#2c2e2a] text-[#fffdf6] rounded-[20px] border border-[#3a3c37] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#f5e211] flex items-center justify-center text-[#2c2e2a] font-medium animate-spin shrink-0">
                            <Music className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{post.song_title || 'Playing Music...'}</p>
                            <p className="text-[10px] text-[#b5b5ae] font-normal truncate">Connecting YouTube Music stream</p>
                          </div>
                        </div>
                        <a
                          href={post.song_link || `https://www.youtube.com/results?search_query=${encodeURIComponent((post.song_artist || '') + ' ' + (post.song_title || ''))}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-pill-grass px-3.5 py-1.5 text-xs shrink-0"
                        >
                          Open
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB 2: LIVE LYRICS ── */}
                {detailModalTab === 'lyrics' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--text-muted)] truncate max-w-[180px]">
                          {post.song_title}
                        </span>
                      </div>

                      {lyricsData.lyrics && (
                        <button
                          type="button"
                          onClick={() => {
                            if (lyricsData.lyrics) {
                              navigator.clipboard.writeText(lyricsData.lyrics);
                              setCopiedLyrics(true);
                              setTimeout(() => setCopiedLyrics(false), 2000);
                            }
                          }}
                          className="btn-pill-ghost px-3 py-1 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          {copiedLyrics ? (
                            <>
                              <Check className="w-3 h-3 text-[#8ed462]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {lyricsData.loading ? (
                      <div className="p-8 text-center bg-[var(--surface-sandstone)] border border-dashed border-[var(--border-hairline)] rounded-[20px] flex flex-col items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-[#701a31]/10 flex items-center justify-center text-[#701a31] dark:text-[var(--accent-maroon-ink)] mb-3 animate-bounce">
                          <Mic2 className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-medium text-[var(--text-ink)]">Fetching lyrics...</p>
                        <p className="text-xs text-[var(--text-muted)] mt-1">Connecting to YouTube Music</p>
                      </div>
                    ) : lyricsData.lyrics ? (
                      <div className="p-4 sm:p-5 bg-[#2c2e2a] dark:bg-[#151613] text-[#fffdf6] border border-[#3a3c37] rounded-[20px] max-h-72 overflow-y-auto custom-scrollbar">
                        <p className="text-xs sm:text-sm font-normal leading-relaxed whitespace-pre-wrap break-words">
                          {lyricsData.lyrics}
                        </p>
                      </div>
                    ) : (
                      <div className="p-6 text-center bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px]">
                        <Mic2 className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2 opacity-60" />
                        <p className="text-xs font-medium text-[var(--text-ink)]">
                          {lyricsData.error || 'No official lyrics found for this song.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => fetchLyrics(post)}
                          className="mt-3 btn-pill-grass px-4 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Minimalist Footer */}
              <div className="p-4 border-t border-[var(--border-hairline)] bg-[var(--surface-card)] shrink-0 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      likeFreedomPost(post.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                      hasLiked
                        ? 'bg-[#701a31]/10 dark:bg-[#701a31]/30 text-[#701a31] dark:text-[var(--accent-maroon-ink)] border-[#701a31]/35'
                        : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
                    }`}
                  >
                    {hasLiked ? (
                      <div className="w-5 h-5 flex items-center justify-center -my-1 -mx-0.5">
                        <DotLottieReact
                          src="/animated-assets/love.lottie"
                          loop={false}
                          autoplay={true}
                          className="w-full h-full object-contain scale-125"
                        />
                      </div>
                    ) : (
                      <Heart className="w-3.5 h-3.5" />
                    )}
                    <span>{post.likes_count || 0}</span>
                  </button>

                  {(post.likes_count || 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => setReactorsPost(post)}
                      className="w-8 h-8 rounded-full border border-[var(--border-hairline)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)] flex items-center justify-center transition-colors cursor-pointer"
                      title="View likes"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openCommentsModal(post)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)] hover:bg-[var(--surface-sandstone)] transition-colors text-xs font-medium cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{commentsCountMap[post.id] || 0}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPostForReport(post)}
                    className="w-8 h-8 rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] hover:bg-[var(--color-danger-bg)] flex items-center justify-center transition-colors cursor-pointer"
                    title="Report"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>

                  {isAdminUser && post.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        approveFreedomPost(post.id);
                        setSelectedPostForDetail(null);
                      }}
                      className="btn-pill-grass inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer"
                      title="Approve post"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  )}

                  {isAdminUser && (
                    <button
                      type="button"
                      onClick={() => togglePinFreedomPost(post.id)}
                      className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                        isPinned
                          ? 'bg-[#f5e211] text-[#2c2e2a] border-[#f5e211]'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:border-[var(--text-ink)]'
                      }`}
                      title={isPinned ? 'Unpin note' : 'Pin note'}
                    >
                      <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                    </button>
                  )}

                  {(isAdminUser || isMyPost) && (
                    <button
                      type="button"
                      onClick={() => setSelectedPostForDelete(post)}
                      className="w-8 h-8 rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] hover:bg-[var(--color-danger-bg)] flex items-center justify-center transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </>
          );
        })()}
      </ModalShell>

      {selectedPostForReport && (
        <ReportNoteModal
          post={selectedPostForReport}
          onClose={() => setSelectedPostForReport(null)}
        />
      )}

      {selectedPostForDelete && (
        <DeleteNoteModal
          post={selectedPostForDelete}
          onConfirm={() => {
            deleteFreedomPost(selectedPostForDelete.id);
          }}
          onClose={() => setSelectedPostForDelete(null)}
        />
      )}

      {/* Comments Modal */}
      <ModalShell
        isOpen={Boolean(selectedPostForComments)}
        onClose={() => setSelectedPostForComments(null)}
        ariaLabel="Song Dedication Comments"
        variant="center"
        className="p-5 max-w-md w-full flex flex-col max-h-[85vh] overflow-hidden"
      >
        {selectedPostForComments && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)]">Comments</h3>
                <span className="px-2.5 py-0.5 bg-[var(--surface-sandstone)] text-[var(--text-muted)] text-[11px] font-medium rounded-full">
                  {commentsList.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPostForComments(null)}
                className="p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                aria-label="Close comments"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 py-3 pr-1 custom-scrollbar">
              {isFetchingComments ? (
                <div className="text-center py-8 text-xs font-medium text-[var(--text-muted)]">
                  Loading comments...
                </div>
              ) : commentsList.length === 0 ? (
                <div className="text-center py-8 text-xs font-normal text-[var(--text-muted)]">
                  No comments yet. Be the first to leave a comment.
                </div>
              ) : (
                commentsList.map((c) => {
                  const isCmAdmin = Boolean(c.is_admin);
                  const avatarUrl = c.author_avatar || (isCmAdmin ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(c.author_alias || 'Anon Student'));
                  return (
                    <div
                      key={c.id}
                      className={`p-3 rounded-[20px] space-y-1 transition-colors border ${
                        isCmAdmin
                          ? 'bg-[#701a31]/12 dark:bg-[#701a31]/30 border-[#701a31]/35'
                          : 'bg-[var(--surface-sandstone)] border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative shrink-0">
                            <img
                              src={avatarUrl}
                              alt={c.author_alias}
                              className={`w-6 h-6 rounded-full object-cover bg-[var(--surface-card)] shrink-0 ${
                                isCmAdmin ? 'border-2 border-[#701a31]' : 'border border-[var(--border-hairline)]'
                              }`}
                              onError={(e) => {
                                (e.target as HTMLElement).setAttribute('src', isCmAdmin ? '/avatars/coin-left.jpg' : getAvatarForPseudonym(c.author_alias || 'Anon Student'));
                              }}
                            />
                            {isCmAdmin && (
                              <div
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2ba0ff] border border-white flex items-center justify-center text-[7px] text-[#2c2e2a] font-medium"
                                title="Official Admin"
                              >
                                ✓
                              </div>
                            )}
                          </div>
                          <span className={`font-medium text-xs truncate ${
                            isCmAdmin ? 'text-[#701a31] dark:text-[var(--accent-maroon-ink)]' : 'text-[var(--text-ink)]'
                          }`}>
                            @{c.author_alias}
                          </span>
                          {isCmAdmin && (
                            <span className="px-1.5 py-0.2 text-[9px] font-medium uppercase tracking-wider rounded-full bg-[#701a31] text-white flex items-center gap-0.5 shrink-0">
                              <span>Official</span>
                            </span>
                          )}
                        </div>
                        {!isCmAdmin && c.department && (
                          <span className="text-[10px] font-normal text-[var(--text-muted)] shrink-0">
                            {c.department?.replace('College of ', '')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed break-words pl-8 text-[var(--text-ink)] font-normal">
                        {c.message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Add Comment Form */}
            <div className="pt-3 border-t border-[var(--border-hairline)] shrink-0">
              {isAdminUser && (
                <div className="flex items-center justify-between px-1 mb-2 pb-1.5 border-b border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setCommentAsAdmin(!commentAsAdmin)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer border ${
                      commentAsAdmin
                        ? 'bg-[#701a31] text-white border-[#701a31]'
                        : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)]'
                    }`}
                  >
                    <span>{commentAsAdmin ? 'Replying as Admin (Official)' : 'Reply as Admin'}</span>
                    <span className={`w-2 h-2 rounded-full ${commentAsAdmin ? 'bg-[#8ed462] animate-pulse' : 'bg-[var(--text-muted)]'}`} />
                  </button>
                  {commentAsAdmin && (
                    <span className="text-[10px] font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)] uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#701a31] dark:bg-[var(--accent-maroon-ink)]" />
                      Admin Active
                    </span>
                  )}
                </div>
              )}

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder={commentAsAdmin ? "Write a comment as Admin..." : "Write a comment..."}
                  className={`w-full ui-input rounded-full px-3.5 py-2 text-xs font-medium ${
                    commentAsAdmin ? 'border-[#701a31]/40 focus:border-[#701a31]' : ''
                  }`}
                />
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-colors active:scale-95 flex items-center justify-center cursor-pointer shrink-0 ${
                    commentAsAdmin ? 'bg-[#701a31] text-white hover:opacity-90' : 'btn-pill-grass'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </>
        )}
      </ModalShell>

      {/* Reactors List Modal */}
      <ModalShell
        isOpen={Boolean(reactorsPost)}
        onClose={() => setReactorsPost(null)}
        ariaLabel="Song Dedication Likes"
        variant="center"
        className="p-5 max-w-sm w-full"
      >
        {reactorsPost && (() => {
          const post = freedomPosts.find((p) => p.id === reactorsPost.id) || reactorsPost;
          return (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)]">Likes</h3>
                  <span className="px-2.5 py-0.5 bg-[#701a31]/10 dark:bg-[#701a31]/30 text-[#701a31] dark:text-[var(--accent-maroon-ink)] text-[11px] font-medium rounded-full border border-[#701a31]/25">
                    {post.likes_count || 0}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReactorsPost(null)}
                  className="p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
                  aria-label="Close likes"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pt-3 pr-1 custom-scrollbar">
                {reactorsPost.liked_by_profiles && Object.keys(reactorsPost.liked_by_profiles).length > 0 ? (
                  Object.entries(reactorsPost.liked_by_profiles).map(([uid, prof]) => {
                    const displayName = prof.username || (currentUser && currentUser.id === uid ? currentUser.username : `Student #${uid.slice(-4)}`);
                    const displayDept = prof.department?.replace('College of ', '') || (currentUser && currentUser.id === uid ? currentUser.department.replace('College of ', '') : 'General');
                    const avatarUrl = prof.avatar_url || (currentUser && currentUser.id === uid && currentUser.avatar_url) || getAvatarForPseudonym(displayName);

                    return (
                      <div key={uid} className="p-2.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-8 h-8 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-card)] shrink-0"
                            onError={(e) => {
                              (e.target as HTMLElement).setAttribute('src', getAvatarForPseudonym(displayName));
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[var(--text-ink)] truncate">@{displayName}</div>
                            <div className="text-[10px] font-normal text-[var(--text-muted)] truncate">{displayDept}</div>
                          </div>
                        </div>
                        <Heart className="w-3.5 h-3.5 fill-[#701a31] text-[#701a31] shrink-0 ml-2" />
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-6 text-xs font-normal text-[var(--text-muted)]">
                    {reactorsPost.likes_count || 0} anonymous likes registered.
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </ModalShell>

      {/* ───────────────────── STICKY NOW PLAYING DOCK ───────────────────── */}
      {(() => {
        const activePlayingPost = playingPostId ? freedomPosts.find((p) => p.id === playingPostId) : null;
        if (!activePlayingPost) return null;

        return (
          <div className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-[#2c2e2a] dark:bg-[#1e1f1c] text-[#fffdf6] rounded-[50px] p-2.5 sm:p-3 border border-[var(--border-hairline)] flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-200">
            {/* Mini Spinning CD */}
            <div
              className="w-10 h-10 rounded-full bg-[#171815] border border-[#3a3c37] overflow-hidden shrink-0 flex items-center justify-center animate-spin relative"
              style={{ animationDuration: '3s', animationTimingFunction: 'linear' }}
            >
              {activePlayingPost.song_image_url && !activePlayingPost.song_image_url.includes('2a96cbd8b46e442fc41c2b86b821562f') ? (
                <img src={activePlayingPost.song_image_url} alt={activePlayingPost.song_title} className="w-full h-full object-cover" />
              ) : (
                <Music className="w-4 h-4 text-[#fffdf6]" />
              )}
              <div className="absolute w-2.5 h-2.5 rounded-full bg-[#171815] border border-white/60" />
            </div>

            {/* Track Info */}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium truncate">{activePlayingPost.song_title || 'Untitled Track'}</div>
              <div className="text-[10px] text-[#b5b5ae] font-normal truncate">{activePlayingPost.song_artist || 'Unknown Artist'}</div>
              {activePlayingPost.dedicated_to && (
                <div className="text-[9px] text-[#8ed462] font-medium truncate">For: {activePlayingPost.dedicated_to}</div>
              )}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedPostForDetail(activePlayingPost);
                  setDetailModalTab('lyrics');
                  if (!lyricsData.lyrics && !lyricsData.loading) {
                    fetchLyrics(activePlayingPost);
                  }
                }}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#fffdf6] text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer border border-white/20"
                title="View Live Lyrics"
              >
                <Mic2 className="w-3 h-3 text-[#8ed462]" />
                <span>Lyrics</span>
              </button>

              <button
                type="button"
                onClick={(e) => handleTogglePlaySong(e, activePlayingPost)}
                className="w-8 h-8 rounded-full bg-[#f5e211] text-[#2c2e2a] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                title="Pause / Resume"
              >
                {activeAudioRef.current && !activeAudioRef.current.paused ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeAudioRef.current) activeAudioRef.current.pause();
                  setPlayingPostId(null);
                }}
                className="p-1.5 rounded-full text-[#b5b5ae] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Close Player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
