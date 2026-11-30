'use client';

import React, { useState } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { UserFeedback } from '../lib/types';
import { X, Star, MessageSquareHeart, Bug, Lightbulb, Sparkles, Send } from 'lucide-react';
import { ModalShell } from './ModalShell';

export const FeedbackModal: React.FC = () => {
  const { showFeedbackModal, setShowFeedbackModal, submitFeedback } = useChatStore();

  const [category, setCategory] = useState<UserFeedback['category']>('suggestion');
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setShowFeedbackModal(false);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please write your feedback or bug report message.');
      return;
    }

    submitFeedback({ category, rating, message });
    setMessage('');
    setError(null);
  };

  return (
    <ModalShell
      isOpen={showFeedbackModal}
      onClose={handleClose}
      ariaLabel="Feedback and Suggestions"
      variant="center"
      className="bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 sm:p-7 rounded-[20px] max-w-md w-full text-left relative text-[var(--text-ink)]"
    >
      <button
        type="button"
        onClick={handleClose}
        className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full transition-colors text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
        aria-label="Close feedback modal"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-2 mb-2">
        <span className="px-3 py-1 bg-[#701a31] text-white border border-[#501323] text-[10px] font-medium rounded-full uppercase tracking-wider">
          Feedback &amp; Suggestions
        </span>
      </div>

      <h3 className="text-xl sm:text-2xl font-medium text-[var(--text-ink)] tracking-tight">
        Help Us Improve CapiTalk 🚀
      </h3>
      <p className="text-xs text-[var(--text-muted)] mt-1 mb-4 leading-relaxed font-normal">
        Found a bug or have an idea to make campus chat better? We read every student submission!
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Category Selector */}
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2">
            Category
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCategory('suggestion')}
              className={`p-2.5 rounded-[14px] border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                category === 'suggestion'
                  ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
                  : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-card)]'
              }`}
            >
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>Suggestion</span>
            </button>

            <button
              type="button"
              onClick={() => setCategory('bug')}
              className={`p-2.5 rounded-[14px] border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                category === 'bug'
                  ? 'bg-[#ff705d] text-[#2c2e2a] border-[#d95340]'
                  : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-card)]'
              }`}
            >
              <Bug className="w-4 h-4 shrink-0" />
              <span>Bug Report</span>
            </button>

            <button
              type="button"
              onClick={() => setCategory('ui_ux')}
              className={`p-2.5 rounded-[14px] border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                category === 'ui_ux'
                  ? 'bg-[#2ba0ff] text-[#2c2e2a] border-[#1d7ed1]'
                  : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-card)]'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>UI / UX</span>
            </button>

            <button
              type="button"
              onClick={() => setCategory('general')}
              className={`p-2.5 rounded-[14px] border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                category === 'general'
                  ? 'bg-[#f5e211] text-[#2c2e2a] border-[#d4be0e]'
                  : 'bg-[var(--surface-sandstone)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-card)]'
              }`}
            >
              <MessageSquareHeart className="w-4 h-4 shrink-0" />
              <span>General</span>
            </button>
          </div>
        </div>

        {/* Rating Star Selection */}
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
            Rate your experience
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 hover:scale-110 transition-transform cursor-pointer"
                aria-label={`Rate ${star} out of 5`}
              >
                <Star
                  className={`w-7 h-7 ${
                    star <= rating
                      ? 'fill-[#f5e211] text-[#d4be0e]'
                      : 'text-[var(--border-hairline)]'
                  }`}
                />
              </button>
            ))}
            <span className="text-xs font-medium text-[var(--text-ink)] ml-2">
              {rating === 5 ? '😍 Excellent' : rating === 4 ? '😃 Good' : rating === 3 ? '😐 Okay' : '🙁 Needs Work'}
            </span>
          </div>
        </div>

        {/* Feedback Text Input */}
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Your Message or Bug Details <span className="text-[var(--color-danger-ink)]">*</span></span>
            {error && <span className="text-[11px] text-[var(--color-danger-ink)] font-medium normal-case">Required</span>}
          </label>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Tell us what you loved, what broke, or feature suggestions..."
            className={`ui-input w-full p-3 text-xs sm:text-sm rounded-[16px] font-normal resize-none ${
              error
                ? 'border-[var(--color-danger-border)] bg-[var(--color-danger-bg)]'
                : ''
            }`}
            autoFocus={!!error}
          />
          {error && (
            <p className="text-xs font-medium text-[var(--color-danger-ink)] mt-1.5 flex items-center gap-1.5 animate-in fade-in duration-150">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-danger-ink)] inline-block" />
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleClose}
            className="btn-pill-ghost text-xs px-4 py-2.5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-pill-grass text-xs px-6 py-2.5 flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit Feedback</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
