'use client';

import React, { useState } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { ShieldAlert, X } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface ReportModalProps {
  reportedUsername: string;
  onClose: () => void;
}

const REPORT_REASONS = [
  'Spam or Advertising',
  'Harassment or Bullying',
  'Inappropriate or Explicit Images',
  'Offensive Language / Hate Speech',
  'Fake Identity / Impersonation',
  'Other Guideline Violation',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  reportedUsername,
  onClose,
}) => {
  const { reportPartner } = useChatStore();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    reportPartner(reason, description);
    onClose();
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      ariaLabel="Report Student"
      variant="center"
      className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] max-w-md w-full p-6 relative text-[var(--text-ink)]"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
        aria-label="Close report dialog"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-3 mb-4">
        <div className="p-2.5 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] rounded-full text-[var(--color-danger-ink)]">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-medium text-[var(--text-ink)]">Report Student</h3>
          <p className="text-xs text-[var(--text-muted)] font-normal">
            Reporting: <span className="font-medium text-[var(--text-ink)]">{reportedUsername}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1">
            Select Reason
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="ui-input w-full text-sm cursor-pointer"
          >
            {REPORT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1">
            Additional Details (Optional)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened..."
            className="ui-input w-full text-sm resize-none rounded-[16px]"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-pill-ghost text-xs px-4 py-2 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-pill-coral text-xs px-5 py-2 cursor-pointer"
          >
            Submit Report
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
