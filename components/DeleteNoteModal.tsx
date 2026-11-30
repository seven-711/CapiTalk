'use client';

import React from 'react';
import { FreedomPost } from '../lib/types';
import { Trash2, X } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface DeleteNoteModalProps {
  post: FreedomPost;
  onConfirm: () => void;
  onClose: () => void;
}

export const DeleteNoteModal: React.FC<DeleteNoteModalProps> = ({
  post,
  onConfirm,
  onClose,
}) => {
  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      ariaLabel="Delete Post"
      variant="center"
      className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-w-sm w-full p-5 sm:p-6 relative text-[var(--text-ink)]"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
        aria-label="Close delete confirmation"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2.5 mb-3">
        <div className="p-2 bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] rounded-[12px] border border-[var(--color-danger-border)]">
          <Trash2 className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-base font-medium text-[var(--text-ink)]">Delete Post</h3>
          <p className="text-xs text-[var(--text-muted)] font-normal">
            This action cannot be undone.
          </p>
        </div>
      </div>

      {/* Note / Song Preview */}
      <div className="p-3 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[14px] mb-3 text-xs text-[var(--text-ink)] font-normal leading-relaxed max-h-24 overflow-y-auto custom-scrollbar">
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

      <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed mb-5">
        Are you sure you want to permanently delete this post? It will be removed immediately for all students.
      </p>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="btn-pill-ghost px-3.5 py-2 text-xs cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="btn-pill-coral px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Post</span>
        </button>
      </div>
    </ModalShell>
  );
};
