'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { getAvatarForPseudonym } from '../lib/constants';
import { analyzeContentModeration } from '../lib/utils/profanityFilter';
import { getOrCreatePersistentUUID } from '../lib/utils/uuid';
import { countWords, validatePostBody, validatePostTitle, MAX_POST_BODY_WORDS, MAX_POST_TITLE_WORDS } from '../lib/utils/textLimits';
import {
  ArrowLeft,
  X,
  Music,
  Search,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
  Heart,
  Send,
  Sparkles,
  Check,
  Globe,
  Clock,
  ShieldAlert,
  Disc,
} from 'lucide-react';
import { isColorDark } from '../lib/utils';

const MUSIC_POST_COLORS = [
  { name: 'Sandstone', hex: '#f5f1e4' },
  { name: 'Sunshine', hex: '#f5e211' },
  { name: 'Coral', hex: '#ff705d' },
  { name: 'Grass', hex: '#8ed462' },
  { name: 'Sky', hex: '#2ba0ff' },
  { name: 'Maroon', hex: '#701a31' },
  { name: 'Crimson', hex: '#c41e3a' },
];

import {
  getAdminToken,
  verifyAdminSession,
  purgeLegacyAdminKeys,
} from '../lib/auth/adminAuth';

export const DedicateSongPage: React.FC = () => {
  const {
    currentUser,
    addFreedomPost,
    setViewState,
    goBack,
    setTargetPostId,
  } = useChatStore();

  const [isAdminUser, setIsAdminUser] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(getAdminToken());
  });
  const [postAsAdmin, setPostAsAdmin] = useState(false);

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
    }
  }, [isAdminUser]);

  // Form State
  const [title, setTitle] = useState('');
  const [dedicatedTo, setDedicatedTo] = useState('');
  const [message, setMessage] = useState('');
  const [selectedColor, setSelectedColor] = useState('#f5f1e4');
  const [moderationError, setModerationError] = useState<string | null>(null);
  const [songRequiredError, setSongRequiredError] = useState(false);
  const [dedicatedToRequiredError, setDedicatedToRequiredError] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const [messageTouched, setMessageTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Song Search State
  const [songSearchQuery, setSongSearchQuery] = useState('');
  const [songSearchResults, setSongSearchResults] = useState<any[]>([]);
  const [selectedSong, setSelectedSong] = useState<any | null>(null);
  const [isSearchingSong, setIsSearchingSong] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const songInputRef = useRef<HTMLInputElement | null>(null);
  const dedicatedToInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Rate limit / cooldown state
  const COOLDOWN_SECONDS = 60;
  const DAILY_MAX_POSTS = 10;
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [dailyPostCount, setDailyPostCount] = useState<number>(0);
  const [honeypot, setHoneypot] = useState('');
  const [deviceId, setDeviceId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const persistentId = getOrCreatePersistentUUID();
      setDeviceId(persistentId);
    }
  }, []);

  // Cooldown timer effect
  useEffect(() => {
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
      }

      try {
        const rawHistory = localStorage.getItem('capitalk_wall_post_history');
        if (rawHistory) {
          const timestamps: number[] = JSON.parse(rawHistory);
          const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
          const validHistory = timestamps.filter((ts) => ts > oneDayAgo);
          setDailyPostCount(validHistory.length);
        }
      } catch (e) {}
    };

    checkLimits();
    const interval = setInterval(checkLimits, 1000);
    return () => clearInterval(interval);
  }, [isAdminUser]);

  // Debounced live song search
  useEffect(() => {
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
        if (Array.isArray(data.tracks) && data.tracks.length > 0) {
          setSongSearchResults(data.tracks);
        } else if (data.results?.trackmatches?.track) {
          setSongSearchResults(data.results.trackmatches.track);
        } else {
          setSongSearchResults([]);
        }
      } catch (e) {
        setSongSearchResults([]);
      } finally {
        setIsSearchingSong(false);
      }
    }, 400);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [songSearchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModerationError(null);
    setSongRequiredError(false);
    setDedicatedToRequiredError(false);

    if (!selectedSong) {
      setSongRequiredError(true);
      songInputRef.current?.focus();
      return;
    }

    if (!dedicatedTo.trim()) {
      setDedicatedToRequiredError(true);
      dedicatedToInputRef.current?.focus();
      return;
    }

    const titleCheck = validatePostTitle(title);
    if (!titleCheck.valid) {
      setTitleTouched(true);
      setModerationError(titleCheck.error || 'Title cannot exceed 20 words.');
      titleInputRef.current?.focus();
      return;
    }

    const bodyCheck = validatePostBody(message, { allowEmpty: true });
    if (!bodyCheck.valid) {
      setMessageTouched(true);
      setModerationError(bodyCheck.error || 'Message cannot exceed 1000 words.');
      messageInputRef.current?.focus();
      return;
    }

    if (!postAsAdmin && !isAdminUser) {
      if (cooldownRemaining > 0) {
        setModerationError(`Please wait ${cooldownRemaining}s before sharing another dedication.`);
        return;
      }
      if (dailyPostCount >= DAILY_MAX_POSTS) {
        setModerationError(`Daily limit of ${DAILY_MAX_POSTS} dedications reached.`);
        return;
      }
    }

    if (title.trim()) {
      const titleCheck = analyzeContentModeration(title);
      if (titleCheck.contains_profanity) {
        setModerationError(`Title contains inappropriate language (${titleCheck.matched_terms.join(', ')}).`);
        titleInputRef.current?.focus();
        return;
      }
    }

    if (message.trim()) {
      const modResult = analyzeContentModeration(message);
      if (modResult.contains_profanity) {
        setModerationError(`Message contains inappropriate language (${modResult.matched_terms.join(', ')}).`);
        messageInputRef.current?.focus();
        return;
      }
    }

    if (dedicatedTo.trim()) {
      const nameCheck = analyzeContentModeration(dedicatedTo);
      if (nameCheck.contains_profanity) {
        setModerationError(`Dedication recipient name contains inappropriate language.`);
        dedicatedToInputRef.current?.focus();
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const authorAlias = postAsAdmin
        ? 'Admin'
        : (currentUser ? currentUser.username : 'Anon Student');

      const authorDepartment = postAsAdmin
        ? 'Admin'
        : (currentUser ? currentUser.department : 'General');

      const authorAvatar = postAsAdmin
        ? '/avatars/coin-left.jpg'
        : (currentUser?.avatar_url || getAvatarForPseudonym(authorAlias));

      const newPostId = 'post_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);

      const songImage = selectedSong.image_url ||
        (selectedSong.image?.[3]?.['#text'] && !selectedSong.image[3]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[3]['#text'] :
        (selectedSong.image?.[2]?.['#text'] && !selectedSong.image[2]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[2]['#text'] : ''));

      const songLink = selectedSong.url || selectedSong.song_link || (selectedSong.id ? `https://www.youtube.com/watch?v=${selectedSong.id}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(selectedSong.artist + ' ' + selectedSong.name)}`);

      const success = await addFreedomPost({
        id: newPostId,
        author_alias: authorAlias,
        department: authorDepartment,
        author_avatar: authorAvatar,
        author_bio: currentUser?.bio || '',
        title: title.trim() || undefined,
        message: message.trim(),
        color: postAsAdmin ? '#701a31' : selectedColor,
        is_admin: postAsAdmin,
        song_title: selectedSong.name || selectedSong.title,
        song_artist: selectedSong.artist,
        song_image_url: songImage,
        song_preview_url: selectedSong.preview_url || '',
        song_link: songLink,
        dedicated_to: dedicatedTo.trim() || undefined,
      }, honeypot, deviceId);

      if (success) {
        if (!postAsAdmin && !isAdminUser) {
          const now = Date.now();
          localStorage.setItem('capitalk_wall_last_post_ts', String(now));
          try {
            const rawHistory = localStorage.getItem('capitalk_wall_post_history');
            const history: number[] = rawHistory ? JSON.parse(rawHistory) : [];
            const oneDayAgo = now - 24 * 60 * 60 * 1000;
            const updated = [...history.filter((ts) => ts > oneDayAgo), now];
            localStorage.setItem('capitalk_wall_post_history', JSON.stringify(updated));
          } catch (e) {}
        }

        setTargetPostId(newPostId);
        setViewState('music_wall');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentAuthorAlias = postAsAdmin
    ? 'Admin'
    : (currentUser ? currentUser.username : 'Anon Student');

  const currentAuthorDept = postAsAdmin
    ? 'Admin'
    : (currentUser ? currentUser.department : 'General');

  const previewAvatar = postAsAdmin
    ? '/avatars/coin-left.jpg'
    : (currentUser?.avatar_url || getAvatarForPseudonym(currentAuthorAlias));

  const cardBgColor = postAsAdmin ? '#701a31' : selectedColor;
  const isDark = isColorDark(cardBgColor);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-ink)] font-sans pb-16 transition-colors duration-200">
      {/* ── Main Composer Container ──────────────────────────────────────── */}
      <main className="max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {/* Error Alert */}
        {moderationError && (
          <div className="mb-4 p-3.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-[20px] text-[var(--color-danger-ink)] font-medium text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 text-[var(--color-danger-ink)] shrink-0" />
            <span className="flex-1">{moderationError}</span>
            <button type="button" onClick={() => setModerationError(null)} className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-full cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Composer Card with Hairline Styling */}
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] sm:rounded-[50px] p-5 sm:p-7 space-y-5">
          {/* Author Badge Info */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={previewAvatar}
                alt={currentAuthorAlias}
                className="w-9 h-9 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-sandstone)] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-xs sm:text-sm text-[var(--text-ink)] truncate">
                    {currentAuthorAlias}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 bg-[#701a31]/10 dark:bg-[#701a31]/30 text-[#701a31] dark:text-[var(--accent-maroon-ink)] rounded-full border border-[#701a31]/25 shrink-0">
                    {currentAuthorDept.replace('College of ', '')}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] font-normal">Posting to Campus Music Wall</p>
              </div>
            </div>

            {/* Admin Switcher */}
            {isAdminUser && (
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)]">
                <input
                  type="checkbox"
                  checked={postAsAdmin}
                  onChange={(e) => {
                    setPostAsAdmin(e.target.checked);
                    if (e.target.checked) setSelectedColor('#701a31');
                  }}
                  className="rounded text-[#701a31] focus:ring-[#701a31]"
                />
                <span>Admin Post</span>
              </label>
            )}
          </div>

          {/* 1. Song Search & Selection */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--text-ink)] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>Search Song to Dedicate <span className="text-[var(--color-danger-ink)]">*</span></span>
              </span>
              {songRequiredError && !selectedSong && (
                <span className="text-[11px] text-[var(--color-danger-ink)] font-medium">Required</span>
              )}
              {selectedSong && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSong(null);
                    setSongSearchQuery('');
                    setSongRequiredError(false);
                  }}
                  className="text-[11px] font-medium text-[#701a31] dark:text-[var(--accent-maroon-ink)] hover:underline cursor-pointer"
                >
                  Change song
                </button>
              )}
            </label>

            {!selectedSong ? (
              <div className="relative">
                <div className={`flex items-center rounded-[20px] px-3.5 py-2.5 transition-colors ${
                  songRequiredError
                    ? 'border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)]'
                    : 'bg-[var(--surface-canvas)] border border-[var(--border-hairline)] focus-within:border-[var(--text-ink)]'
                }`}>
                  <Search className={`w-4 h-4 mr-2 shrink-0 ${songRequiredError ? 'text-[var(--color-danger-ink)]' : 'text-[var(--text-muted)]'}`} />
                  <input
                    ref={songInputRef}
                    type="text"
                    value={songSearchQuery}
                    onChange={(e) => {
                      setSongSearchQuery(e.target.value);
                      if (songRequiredError) setSongRequiredError(false);
                    }}
                    placeholder={songRequiredError ? 'Please search and select a song here...' : 'Type track name or artist (e.g., Sining, Birds of a Feather)...'}
                    className="w-full text-xs sm:text-sm text-[var(--text-ink)] placeholder-[var(--text-muted)] bg-transparent border-0 focus:outline-none font-medium"
                    autoFocus={songRequiredError}
                  />
                  {isSearchingSong && (
                    <RefreshCw className="w-4 h-4 text-[var(--text-muted)] animate-spin shrink-0 ml-2" />
                  )}
                  {songSearchQuery && !isSearchingSong && (
                    <button
                      type="button"
                      onClick={() => setSongSearchQuery('')}
                      className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-ink)] rounded-full shrink-0 ml-2 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {songRequiredError && (
                  <p className="text-xs font-medium text-[var(--color-danger-ink)] mt-1.5 flex items-center gap-1.5 animate-in fade-in duration-150">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-danger-ink)] inline-block" />
                    Please search and select a song before submitting.
                  </p>
                )}

                {/* Autocomplete Dropdown List */}
                {songSearchResults.length > 0 && (
                  <div className="absolute z-30 w-full mt-1.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-h-56 overflow-y-auto divide-y divide-[var(--border-hairline)] animate-in fade-in zoom-in-95 duration-150">
                    {songSearchResults.map((track, i) => {
                      const img = track.image_url || (track.image?.[1]?.['#text'] && !track.image[1]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? track.image[1]['#text'] : null);
                      return (
                        <div
                          key={`song-result-${track.id || track.name}-${i}`}
                          onClick={() => {
                            setSelectedSong(track);
                            setSongSearchResults([]);
                            setSongSearchQuery('');
                            setSongRequiredError(false);
                          }}
                          className="flex items-center gap-3 p-2.5 hover:bg-[var(--surface-sandstone)] cursor-pointer transition-colors"
                        >
                          {img ? (
                            <img src={img} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-[10px] border border-[var(--border-hairline)] object-cover shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-[10px] bg-[var(--surface-sandstone)] flex items-center justify-center border border-[var(--border-hairline)] shrink-0 text-xs">
                              🎵
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-xs sm:text-sm font-medium truncate text-[var(--text-ink)]">{track.name || track.title}</div>
                            <div className="text-[11px] font-normal text-[var(--text-muted)] truncate flex items-center gap-1.5">
                              <span>{track.artist}</span>
                              {track.duration && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono text-[10px]">{track.duration}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <span className="text-[10px] font-medium px-3 py-1 bg-[#8ed462] text-[#2c2e2a] rounded-full shrink-0">
                            Select
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Selected Song Card Display */
              <div className="p-3 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex items-center gap-3 relative">
                {(() => {
                  const songImg = selectedSong.image_url ||
                    (selectedSong.image?.[2]?.['#text'] && !selectedSong.image[2]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[2]['#text'] : null);
                  return songImg ? (
                    <img
                      src={songImg}
                      alt={selectedSong.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-[10px] border border-[var(--border-hairline)] object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-[10px] bg-[#2c2e2a] text-white flex items-center justify-center shrink-0">
                      <Music className="w-5 h-5 text-[#f5e211]" />
                    </div>
                  );
                })()}

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-medium truncate text-[var(--text-ink)] mt-0.5">{selectedSong.name}</h4>
                  <p className="text-[11px] font-normal text-[var(--text-muted)] truncate">{selectedSong.artist}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSong(null)}
                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-danger-ink)] hover:bg-black/5 dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                  title="Remove selected song"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* 2. Dedicated To (Required) */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-ink)] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>Dedicated To <span className="text-[var(--color-danger-ink)]">*</span></span>
              </span>
              {dedicatedToRequiredError && !dedicatedTo.trim() && (
                <span className="text-[11px] text-[var(--color-danger-ink)] font-medium">Required</span>
              )}
            </label>
            <input
              ref={dedicatedToInputRef}
              type="text"
              value={dedicatedTo}
              onChange={(e) => {
                setDedicatedTo(e.target.value);
                if (dedicatedToRequiredError) setDedicatedToRequiredError(false);
              }}
              placeholder="e.g. Someone from Nursing, Crush, Bestie, or a Name..."
              maxLength={40}
              className={`w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-[20px] transition-colors font-medium ${
                dedicatedToRequiredError && !dedicatedTo.trim()
                  ? 'border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] placeholder-[var(--color-danger-ink)]/60 focus:outline-none'
                  : 'ui-input'
              }`}
            />
            {dedicatedToRequiredError && !dedicatedTo.trim() && (
              <p className="text-xs font-medium text-[var(--color-danger-ink)] mt-1 flex items-center gap-1.5 animate-in fade-in duration-150">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-danger-ink)] inline-block" />
                Please specify who you are dedicating this song to.
              </p>
            )}
            {/* Quick Helper Chips */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {['Secret Crush', 'Everyone in CU', 'My Best Friend', 'Future Self'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setDedicatedTo(chip);
                    if (dedicatedToRequiredError) setDedicatedToRequiredError(false);
                  }}
                  className="text-[10px] font-medium px-2.5 py-1 bg-[var(--surface-sandstone)] hover:bg-[#8ed462]/25 text-[var(--text-muted)] hover:text-[var(--text-ink)] rounded-full border border-[var(--border-hairline)] transition-colors cursor-pointer"
                >
                  +{chip}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Optional Note Title (Max 20 words) */}
          <div className="space-y-1">
            <label htmlFor="dedicate-song-title" className="text-xs font-medium text-[var(--text-ink)] flex items-center justify-between">
              <span>Note Title <span className="text-[var(--text-muted)] font-normal">(Optional)</span></span>
              <span className={`text-[11px] font-medium ${countWords(title) > MAX_POST_TITLE_WORDS ? 'text-[var(--color-danger-ink)]' : 'text-[var(--text-muted)]'}`}>
                {countWords(title)}/{MAX_POST_TITLE_WORDS} words
              </span>
            </label>
            <input
              id="dedicate-song-title"
              ref={titleInputRef}
              type="text"
              value={title}
              onBlur={() => setTitleTouched(true)}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={titleTouched && !validatePostTitle(title).valid}
              aria-describedby={titleTouched && validatePostTitle(title).error ? 'dedicate-title-error' : undefined}
              placeholder="Give your song dedication a short title..."
              className="w-full ui-input text-xs sm:text-sm px-3.5 py-2.5 rounded-[20px] font-medium"
            />
            {titleTouched && validatePostTitle(title).error && (
              <p id="dedicate-title-error" className="text-xs font-medium text-[var(--color-danger-ink)]">
                {validatePostTitle(title).error}
              </p>
            )}
          </div>

          {/* 4. Dedication Note / Message (Optional, up to 1000 words) */}
          <div className="space-y-1">
            <label htmlFor="dedicate-song-message" className="text-xs font-medium text-[var(--text-ink)] flex items-center justify-between">
              <span>Dedication Note</span>
              <span className={`text-[11px] font-medium ${countWords(message) > MAX_POST_BODY_WORDS ? 'text-[var(--color-danger-ink)]' : 'text-[var(--text-muted)]'}`}>
                {countWords(message)}/{MAX_POST_BODY_WORDS} words
              </span>
            </label>
            <textarea
              id="dedicate-song-message"
              ref={messageInputRef}
              rows={4}
              value={message}
              onBlur={() => setMessageTouched(true)}
              onChange={(e) => setMessage(e.target.value)}
              aria-invalid={messageTouched && !validatePostBody(message, { allowEmpty: true }).valid}
              aria-describedby={messageTouched && validatePostBody(message, { allowEmpty: true }).error ? 'dedicate-message-error' : undefined}
              placeholder="Why are you dedicating this song? Add a note, lyrics, or confession (up to 1000 words)..."
              className="w-full ui-input p-3 text-xs sm:text-sm rounded-[20px] resize-y leading-relaxed font-medium"
            />
            {messageTouched && validatePostBody(message, { allowEmpty: true }).error && (
              <p id="dedicate-message-error" className="text-xs font-medium text-[var(--color-danger-ink)]">
                {validatePostBody(message, { allowEmpty: true }).error}
              </p>
            )}
          </div>

          {/* 4. Souvenir Note Color & Action Controls */}
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            {/* Color Palette */}
            {!postAsAdmin && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">Color:</span>
                {MUSIC_POST_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setSelectedColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-full border border-[var(--border-hairline)] transition-transform flex items-center justify-center cursor-pointer ${
                      selectedColor === c.hex
                        ? 'ring-2 ring-[var(--text-ink)] scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    title={c.name}
                  >
                    {selectedColor === c.hex && (
                      <Check className={`w-3 h-3 ${c.hex === '#701a31' || c.hex === '#c41e3a' ? 'text-white' : 'text-[#2c2e2a]'}`} />
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Submit & Cancel Buttons */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => goBack()}
                className="btn-pill-ghost px-4 py-2 text-xs cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !selectedSong || (!postAsAdmin && (cooldownRemaining > 0 || dailyPostCount >= DAILY_MAX_POSTS))}
                className="btn-pill-grass px-6 py-2 text-xs sm:text-sm disabled:opacity-35 disabled:pointer-events-none cursor-pointer flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Publishing...</span>
                  </>
                ) : cooldownRemaining > 0 && !postAsAdmin ? (
                  <span>Wait {cooldownRemaining}s</span>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Post</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── Live Music Card Preview ────────────────────────────────────────── */}
        <div className="space-y-2 mt-6">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase flex items-center gap-1.5">
              <span>Preview</span>
            </span>
          </div>

          {/* Music Wall Simulated Card */}
          <div className="flex justify-center">
            <div
              style={{ backgroundColor: cardBgColor }}
              className={`w-full max-w-[280px] sm:max-w-[320px] p-5 rounded-[20px] border transition-colors duration-200 flex flex-col items-center justify-between relative ${
                isDark ? 'border-white/20 text-white' : 'border-[var(--border-hairline)] text-[#2c2e2a]'
              }`}
            >
              {/* Top Dedicated To Badge */}
              <div className="w-full flex items-center justify-center min-h-[22px] px-1 mb-2">
                {dedicatedTo.trim() ? (
                  <span className="px-2.5 py-0.5 bg-[#701a31]/10 text-[#701a31] text-[10px] font-medium rounded-full truncate max-w-full flex items-center gap-1 border border-[#701a31]/25">
                    <span className="truncate">For: {dedicatedTo.trim()}</span>
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 text-[9px] font-medium rounded-full truncate ${
                    isDark ? 'bg-white/20 text-white' : 'bg-black/5 text-[#2c2e2a]/75'
                  }`}>
                    {currentAuthorDept.replace('College of ', '')}
                  </span>
                )}
              </div>

              {/* Simulated Spinning Vinyl CD Disc */}
              <div className="relative my-2 flex items-center justify-center py-1">
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#171815] border border-[#3a3c37] relative flex items-center justify-center animate-spin"
                  style={{ animationDuration: '6s', animationTimingFunction: 'linear' }}
                >
                  {/* CD Concentric Grooves */}
                  <div className="absolute inset-1.5 rounded-full border border-white/10 pointer-events-none" />
                  <div className="absolute inset-3.5 rounded-full border border-white/5 pointer-events-none" />
                  <div className="absolute inset-5 rounded-full border border-white/10 pointer-events-none" />

                  {/* Center Album Art Circular Sticker */}
                  <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full overflow-hidden border border-[#3a3c37] relative flex items-center justify-center bg-[#fffdf6] shrink-0 z-10">
                    {selectedSong ? (
                      (() => {
                        const img = selectedSong.image_url ||
                          (selectedSong.image?.[2]?.['#text'] && !selectedSong.image[2]['#text'].includes('2a96cbd8b46e442fc41c2b86b821562f') ? selectedSong.image[2]['#text'] : null);
                        return img ? (
                          <img
                            src={img}
                            alt={selectedSong.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#f5f1e4]">
                            <Music className="w-4 h-4 sm:w-5 sm:h-5 text-[#5b5d59]" />
                          </div>
                        );
                      })()
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#f5f1e4]">
                        <Music className="w-4 h-4 sm:w-5 sm:h-5 text-[#5b5d59]" />
                      </div>
                    )}
                    {/* Center CD Spindle Hole */}
                    <div className="absolute w-3 h-3 rounded-full bg-[#fffdf6] border border-[#3a3c37] z-20" />
                  </div>
                </div>
              </div>

              {/* Song Title and Artist */}
              <div className="w-full flex flex-col items-center text-center mt-2 px-2">
                <h3 className="text-xs sm:text-sm font-medium truncate w-full tracking-tight leading-tight">
                  {selectedSong?.name || 'Pick a song to preview'}
                </h3>
                <p className={`text-[10px] sm:text-xs font-normal truncate w-full mt-0.5 ${
                  isDark ? 'text-white/80' : 'text-[#2c2e2a]/70'
                }`}>
                  {selectedSong?.artist || 'Artist Name'}
                </p>

                {/* Optional Message snippet */}
                {message.trim() && (
                  <p className={`text-[11px] mt-2 px-2.5 py-1 rounded-[10px] line-clamp-2 italic w-full text-center leading-snug ${
                    isDark ? 'bg-white/15 text-white' : 'bg-black/5 text-[#2c2e2a]/85'
                  }`}>
                    &ldquo;{message.trim()}&rdquo;
                  </p>
                )}

                {/* Simulated Footer */}
                <div className={`mt-2.5 pt-2 border-t w-full flex items-center justify-between text-[10px] font-medium ${
                  isDark ? 'border-white/15 text-white/75' : 'border-black/10 text-[#2c2e2a]/70'
                }`}>
                  <span className="truncate">by @{currentAuthorAlias}</span>
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3" />
                    <span>0</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
