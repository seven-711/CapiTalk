'use client';

import React from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { ArrowLeft, UserX, CheckCircle2, Trash2, ShieldCheck, MessageSquare } from 'lucide-react';

export const BlockedUsersPage: React.FC = () => {
  const {
    blockedUserIds,
    blockedUsers,
    unblockUser,
    unblockAllUsers,
    goBack,
    setViewState,
  } = useChatStore();

  // Merge metadata with legacy IDs if any
  const allBlockedList = (blockedUserIds || []).map((id) => {
    const found = (blockedUsers || []).find((u) => u.id === id);
    if (found) return found;
    return {
      id,
      username: `Blocked Student (${id.slice(0, 6)})`,
      department: 'Capitol University',
      avatar_url: undefined,
      blocked_at: '',
    };
  });

  const formatDate = (isoStr?: string) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto py-4 px-3 sm:px-4 text-[var(--text-ink)]">
      {/* Top Header / Back Navigation */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer py-1.5 px-3 rounded-full hover:bg-[var(--surface-sandstone)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          {allBlockedList.length > 1 && (
            <button
              type="button"
              onClick={unblockAllUsers}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-danger-ink)] bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] hover:opacity-85 px-3 py-1.5 rounded-full transition-opacity cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Unblock All</span>
            </button>
          )}
        </div>
      </div>

      {/* Page Title */}
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-medium text-[var(--text-ink)]">Blocked Users</h1>
          {allBlockedList.length > 0 && (
            <span className="text-xs bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border border-[var(--color-danger-border)] font-medium px-2.5 py-0.5 rounded-full">
              {allBlockedList.length}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-0.5 font-normal">
          Students you have blocked will not be paired with you in chat matchmaking.
        </p>
      </div>

      {/* List of Blocked Users */}
      {allBlockedList.length === 0 ? (
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-8 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-[#8ed462]/20 text-[var(--text-ink)] border border-[#8ed462]/40 flex items-center justify-center mb-2">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-medium text-[var(--text-ink)]">No Blocked Users</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs leading-relaxed font-normal">
            You have not blocked anyone. Peers you block during chat sessions will appear here for easy unblocking.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewState('queue')}
              className="btn-pill-grass px-4 py-2 text-xs cursor-pointer"
            >
              Go to Matchmaking
            </button>
            <button
              type="button"
              onClick={() => setViewState('freedom_wall')}
              className="btn-pill-ghost px-4 py-2 text-xs cursor-pointer"
            >
              Freedom Wall
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {allBlockedList.map((user, idx) => (
            <div
              key={`blocked-page-user-${user.id}-${idx}`}
              className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[16px] p-3 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={
                    user.avatar_url ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`
                  }
                  alt={user.username}
                  className="w-10 h-10 rounded-full bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] shrink-0 object-cover"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-ink)] truncate">
                    {user.username}
                  </div>
                  <div className="text-[11px] text-[var(--accent-maroon-ink)] font-normal truncate">
                    {user.department.replace('College of ', '')}
                  </div>
                  {user.blocked_at && (
                    <div className="text-[10px] text-[var(--text-muted)]">
                      Blocked on {formatDate(user.blocked_at)}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => unblockUser(user.id)}
                className="btn-pill-ghost px-3.5 py-1.5 text-xs shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#8ed462]" />
                <span>Unblock</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
