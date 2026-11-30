'use client';

import React, { useState } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { FreedomPost } from '../lib/types';
import { ShieldAlert, X, Flag } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface ReportNoteModalProps {
  post: FreedomPost;
  onClose: () => void;
}

const REPORT_NOTE_REASONS = [
  'Profanity or Offensive Terminology',
  'Harassment or Personal Attacks',
  'Hate Speech or Discrimination',
  'Spam or Advertising',
  'Inappropriate or Explicit Content',
  'Fake Information or Impersonation',
  'Other Guideline Violation',
];

export const ReportNoteModal: React.FC<ReportNoteModalProps> = ({
  post,
  onClose,
}) => {
  const { reportFreedomPost } = useChatStore();
  const [reason, setReason] = useState(REPORT_NOTE_REASONS[0]);
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    reportFreedomPost(
      post.id,
      post.author_alias || 'Anon Student',
      post.message,
      reason,
      description
    );
    onClose();
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      ariaLabel="Report Post"
      variant="center"
      className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-w-md w-full p-5 sm:p-6 relative text-[var(--text-ink)]"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
        aria-label="Close report dialog"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2.5 mb-3">
        <div className="p-2 bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] rounded-[12px] border border-[var(--color-danger-border)]">
          <Flag className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-base font-medium text-[var(--text-ink)]">Report Post</h3>
          <p className="text-xs text-[var(--text-muted)] font-normal">
            Flagging content by @{post.author_alias || 'Anon Student'}
          </p>
        </div>
      </div>

      {/* Note / Song Preview Box */}
      <div className="p-3 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[14px] mb-4 text-xs text-[var(--text-ink)] font-normal leading-relaxed max-h-24 overflow-y-auto custom-scrollbar">
        {post.song_title ? (
          <div>
            <p className="font-medium text-[var(--text-ink)]">
              {post.song_title} <span className="font-normal text-[var(--text-muted)]">— {post.song_artist}</span>
            </p>
            {post.message && post.message.trim() && !post.message.startsWith('🎵 ') && (
              <p className="italic mt-1 text-[var(--text-muted)]">&ldquo;{post.message}&rdquo;</p>
            )}
          </div>
        ) : (
          <p className="italic">&ldquo;{post.message}&rdquo;</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-[var(--text-ink)] mb-1">
            Violation Reason
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="ui-input w-full text-xs font-normal cursor-pointer"
          >
            {REPORT_NOTE_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-ink)] mb-1 flex items-center justify-between">
            <span>Additional Details</span>
            <span className="text-[11px] text-[var(--text-muted)] font-normal">Optional</span>
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Why should this post be reviewed or removed?"
            className="ui-input w-full rounded-[16px] p-2.5 text-xs resize-none leading-relaxed font-normal"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-pill-ghost px-3.5 py-2 text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-pill-coral px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Submit Report</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
