'use client';

import React from 'react';
import { ShieldAlert, Lock, AlertTriangle, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
import { useChatStore } from '../lib/store/useChatStore';

export const BannedScreen: React.FC = () => {
  const { currentUser, clientIp, banReason, checkBanStatus, setViewState } = useChatStore();
  const [isChecking, setIsChecking] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleRefresh = async () => {
    if (isChecking) return;
    setIsChecking(true);
    setFeedback(null);

    try {
      const isStillBanned = await checkBanStatus();
      if (!isStillBanned) {
        setFeedback({
          type: 'success',
          message: 'Access restored! Redirecting you back to CapiTalk...',
        });
        setTimeout(() => {
          setViewState('landing');
        }, 800);
      } else {
        setFeedback({
          type: 'error',
          message: 'Account restriction is still active on platform servers.',
        });
      }
    } catch (e) {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#171815] text-[#f7f8f6] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden select-none">
      {/* Main Alert Card */}
      <div className="w-full max-w-lg bg-[#242622] border border-[#ff705d]/40 rounded-[20px] p-6 sm:p-8 relative z-10 animate-in fade-in zoom-in-95 duration-300">
        
        {/* Icon & Status Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-[#ff705d]/15 border border-[#ff705d]/40 flex items-center justify-center mb-4 text-[#ff705d]">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-[#ff705d] text-[#2c2e2a] rounded-full text-xs font-medium uppercase tracking-wider mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>ACCESS CEASED</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-medium text-[#f7f8f6] tracking-tight">
            Account Suspended
          </h1>
          <p className="text-xs text-[#a5a7a0] mt-1 max-w-sm">
            Your account has been restricted from accessing CapiTalk services due to platform policy enforcement.
          </p>
        </div>

        {/* Ban Details Box */}
        <div className="bg-[#171815] border border-[#3a3c37] rounded-[16px] p-4 space-y-3 mb-6 font-mono text-xs">
          <div className="flex justify-between items-center pb-2 border-b border-[#3a3c37]">
            <span className="text-[#a5a7a0]">User Identity:</span>
            <span className="font-medium text-[#ff705d] truncate max-w-[200px]">
              {currentUser?.username || currentUser?.id || 'Anonymous Student'}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#a5a7a0]">Enforcement Reason:</span>
            <span className="font-medium text-[#f7f8f6] text-right">
              {banReason || 'Community Guidelines & Conduct Violation'}
            </span>
          </div>
        </div>

        {/* Warning Box */}
        <div className="p-3.5 bg-[#ff705d]/10 border border-[#ff705d]/30 rounded-[16px] flex items-start gap-3 text-xs text-[#f7f8f6] mb-6">
          <AlertTriangle className="w-5 h-5 text-[#ff705d] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            All matchmaking, chat interactions, freedom wall postings, and admin controls are locked for this device and network address.
          </p>
        </div>

        {/* Feedback Alert if present */}
        {feedback && (
          <div
            className={`p-3 rounded-[16px] border flex items-center gap-2.5 text-xs font-medium mb-4 animate-in fade-in duration-200 ${
              feedback.type === 'success'
                ? 'bg-[#8ed462]/15 border-[#8ed462]/40 text-[#8ed462]'
                : 'bg-[#ff705d]/15 border-[#ff705d]/40 text-[#ff705d]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#8ed462] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#ff705d] shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isChecking}
            className="flex-1 py-3 px-4 bg-[#ff705d] hover:bg-[#e86250] disabled:opacity-75 text-[#2c2e2a] font-medium text-xs uppercase tracking-wider rounded-full transition-colors flex items-center justify-center gap-2 border border-[#d95340] cursor-pointer"
          >
            {isChecking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking Database...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Re-Check Status</span>
              </>
            )}
          </button>
        </div>

        {/* Footer Note */}
        <p className="text-[11px] text-[#a5a7a0] text-center mt-6">
          CapiTalk Campus Moderation System
        </p>
      </div>
    </div>
  );
};
