'use client';

import React, { useState, useEffect } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { CU_DEPARTMENTS, IP_AVATARS, getAvatarForPseudonym, DepartmentType } from '../lib/constants';
import { validateUsername, checkUsernameAvailability, MAX_USERNAME_LENGTH, MIN_USERNAME_LENGTH } from '../lib/utils/safety';
import { CheckCircle2, Shuffle, ArrowLeft, Wand2, RefreshCw } from 'lucide-react';

export const RegistrationModal: React.FC = () => {
  const { currentUser, registerUser, goBack } = useChatStore();

  const [username, setUsername] = useState(currentUser ? currentUser.username : '');
  const [department, setDepartment] = useState<DepartmentType>(currentUser ? currentUser.department : 'College of Computer Studies');
  const [selectedAvatar, setSelectedAvatar] = useState(currentUser?.avatar_url || IP_AVATARS[0].url);
  const [hasManuallySelectedAvatar, setHasManuallySelectedAvatar] = useState(Boolean(currentUser?.avatar_url));
  const [bio] = useState(currentUser?.bio || '');
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{ isAvailable: boolean; message?: string } | null>(null);

  // Automatically suggest a deterministic IP avatar when user types pseudonym (if not manually chosen)
  useEffect(() => {
    if (!hasManuallySelectedAvatar && username.trim().length >= 2) {
      setSelectedAvatar(getAvatarForPseudonym(username));
    }
  }, [username, hasManuallySelectedAvatar]);

  const categories = ['All', 'Mascot', 'Chill', 'Social', 'Academic', 'Growth'];
  const filteredAvatars = activeCategory === 'All' 
    ? IP_AVATARS 
    : IP_AVATARS.filter((a) => a.category === activeCategory);

  const handleRandomizeAvatar = () => {
    const randomIndex = Math.floor(Math.random() * IP_AVATARS.length);
    setSelectedAvatar(IP_AVATARS[randomIndex].url);
    setHasManuallySelectedAvatar(true);
  };

  const handleAutoMatchPseudonym = () => {
    if (username.trim()) {
      setSelectedAvatar(getAvatarForPseudonym(username));
      setHasManuallySelectedAvatar(true);
    }
  };

  useEffect(() => {
    if (!username.trim()) {
      setUsernameStatus(null);
      setIsCheckingUsername(false);
      return;
    }

    const validation = validateUsername(username);
    if (!validation.isValid) {
      setUsernameStatus({ isAvailable: false, message: validation.error });
      setIsCheckingUsername(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingUsername(true);
      const res = await checkUsernameAvailability(username, currentUser?.id);
      setIsCheckingUsername(false);
      if (!res.isAvailable) {
        setUsernameStatus({ isAvailable: false, message: res.error });
      } else {
        setUsernameStatus({ isAvailable: true, message: `Available` });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [username, currentUser?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateUsername(username);
    if (!validation.isValid) {
      setError(validation.error || 'Invalid username');
      return;
    }

    setIsCheckingUsername(true);
    const availability = await checkUsernameAvailability(username, currentUser?.id);
    setIsCheckingUsername(false);

    if (!availability.isAvailable) {
      setError(availability.error || 'Username is already taken.');
      return;
    }

    registerUser(username, department, selectedAvatar, bio);
  };

  return (
    <div className="w-full max-w-lg mx-auto py-2 sm:py-6 px-3 sm:px-4 font-sans text-[var(--text-ink)] transition-colors duration-200">
      {/* Main Container Card */}
      <div className="bg-[var(--surface-card)] border-y sm:border border-[var(--border-hairline)] sm:rounded-[20px] p-4 sm:p-6 space-y-5">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goBack()}
              className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)] transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-medium text-[var(--text-ink)]">
              {currentUser ? 'Edit Profile' : 'Create Profile'}
            </h1>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-[20px] text-xs font-medium text-[var(--color-danger-ink)] animate-in fade-in duration-150">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Avatar Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                Avatar
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRandomizeAvatar}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-ink)] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Random</span>
                </button>
              </div>
            </div>

            {/* Avatar Preview Row */}
            <div className="flex items-center gap-3 p-2.5 bg-[var(--surface-sandstone)] rounded-[20px] border border-[var(--border-hairline)] transition-colors">
              <img
                src={selectedAvatar}
                alt="Selected avatar"
                className="w-12 h-12 rounded-full border border-[var(--border-hairline)] object-cover bg-[var(--surface-card)] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[var(--text-ink)] truncate">@{username.trim() || 'username'}</p>
                <p className="text-[11px] text-[var(--text-muted)] font-normal truncate">{department.replace('College of ', '')}</p>
              </div>
            </div>

            {/* Categories */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1 text-[11px] font-medium rounded-full border whitespace-nowrap cursor-pointer transition-colors ${
                    activeCategory === cat
                      ? 'bg-[#8ed462] text-[#2c2e2a] border-[#8ed462]'
                      : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-ink)] hover:border-[var(--text-ink)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Avatar Grid */}
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 p-2.5 bg-[var(--surface-sandstone)] rounded-[20px] border border-[var(--border-hairline)] max-h-32 overflow-y-auto">
              {filteredAvatars.map((avatar) => {
                const isSelected = selectedAvatar === avatar.url;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => {
                      setSelectedAvatar(avatar.url);
                      setHasManuallySelectedAvatar(true);
                    }}
                    className={`relative aspect-square rounded-[10px] overflow-hidden transition-transform cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#8ed462] scale-105'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={avatar.url}
                      alt={avatar.name}
                      className="w-full h-full object-cover bg-[var(--surface-card)]"
                      loading="lazy"
                    />
                    {isSelected && (
                      <div className="absolute top-0.5 right-0.5 w-3.5 h-3.5 bg-[#8ed462] rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-2.5 h-2.5 text-[#2c2e2a]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Username Field */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                Pseudonym / Username
              </label>
              {usernameStatus && (
                <span className={`text-[11px] font-medium ${usernameStatus.isAvailable ? 'text-[#2c2e2a] dark:text-[#8ed462]' : 'text-[var(--color-danger-ink)]'}`}>
                  {usernameStatus.isAvailable ? '✓ Available' : `⚠️ ${usernameStatus.message}`}
                </span>
              )}
            </div>
            <input
              type="text"
              required
              minLength={MIN_USERNAME_LENGTH}
              maxLength={MAX_USERNAME_LENGTH}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError(null);
              }}
              placeholder="e.g. BraveTiger or Starlight"
              className="w-full ui-input px-3.5 py-2.5 text-sm rounded-[20px] font-medium"
            />
          </div>

          {/* Department Field */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              College Department
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as DepartmentType)}
              className="w-full ui-input px-3.5 py-2.5 text-sm rounded-[20px] font-medium cursor-pointer"
            >
              {CU_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept} className="bg-[var(--surface-card)] text-[var(--text-ink)]">
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Action Row */}
          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => goBack()}
              className="w-1/3 btn-pill-ghost py-2.5 text-xs sm:text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCheckingUsername || (usernameStatus !== null && !usernameStatus.isAvailable) || !username.trim()}
              className="flex-1 btn-pill-grass py-2.5 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm cursor-pointer"
            >
              {currentUser ? 'Save Changes' : 'Get Started'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
