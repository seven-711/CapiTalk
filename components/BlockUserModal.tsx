'use client';

import React from 'react';
import { UserX, X } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface BlockUserModalProps {
  username: string;
  onConfirm: () => void;
  onClose: () => void;
}

export const BlockUserModal: React.FC<BlockUserModalProps> = ({
  username,
  onConfirm,
  onClose,
}) => {
  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      ariaLabel={`Block ${username}`}
      variant="center"
      className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-w-md w-full p-6 relative text-[var(--text-ink)]"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
        aria-label="Close block confirmation"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-3 mb-4">
        <div className="p-2.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-full text-[var(--color-danger-ink)]">
          <UserX className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-medium text-[var(--text-ink)]">Block {username}?</h3>
          <p className="text-xs text-[var(--text-muted)] font-normal">
            Confirm student block
          </p>
        </div>
      </div>

      <p className="text-xs font-normal text-[var(--text-muted)] leading-relaxed mb-6">
        Are you sure you want to block <span className="font-medium text-[var(--text-ink)]">{username}</span>? You will no longer be paired with this user in future chat queues, and your active chat room will end.
      </p>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="btn-pill-ghost text-xs px-4 py-2 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="btn-pill-coral text-xs px-5 py-2 flex items-center gap-1.5 cursor-pointer"
        >
          <UserX className="w-3.5 h-3.5" />
          <span>Block User</span>
        </button>
      </div>
    </ModalShell>
  );
};
