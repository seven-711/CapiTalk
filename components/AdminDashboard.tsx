import React, { useState, useEffect, useId } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { useOnlineCount } from '../lib/hooks/useOnlineCount';
import { isColorDark } from '../lib/utils';
import { ModalShell } from './ModalShell';
import {
  ShieldAlert,
  Users,
  MessageSquare,
  UserX,
  CheckCircle,
  AlertTriangle,
  Lock,
  Search,
  UserCheck,
  Slash,
  X,
  Trash2,
  FileText,
  Send,
  Pin,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

import { DeleteNoteModal } from './DeleteNoteModal';
import { FreedomPost } from '../lib/types';
import {
  loginAdmin,
  verifyAdminSession,
  clearAdminToken,
  getAdminToken,
  purgeLegacyAdminKeys,
} from '../lib/auth/adminAuth';

export const AdminDashboard: React.FC = () => {
  const {
    reports,
    bannedUserIds,
    freedomPosts,
    serverAdminConfigured,
    requireNoteApproval,
    setRequireNoteApproval,
    deleteFreedomPost,
    approveFreedomPost,
    approveFreedomPostsBatch,
    togglePinFreedomPost,
    hasMoreFreedomPosts,
    isFetchingMoreFreedomPosts,
    loadMoreFreedomPosts,
    resolveReport,
    toggleBanUser,
    setViewState,
  } = useChatStore();

  const approvalSwitchId = useId();

  const onlineCount = useOnlineCount();
  const [passcode, setPasscode] = useState('');
  const [isVerifying, setIsVerifying] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  const [activeTab, setActiveTab] = useState<'reports' | 'wall_notes' | 'users' | 'announcements' | 'feedback'>('reports');
  const [selectedReportForRemark, setSelectedReportForRemark] = useState<{
    reportId: string;
    action: 'dismiss' | 'ban' | 'delete_post';
    targetSnippet?: string;
  } | null>(null);
  const [customRemarkText, setCustomRemarkText] = useState('');
  const [wallSearchQuery, setWallSearchQuery] = useState('');
  const [wallFilter, setWallFilter] = useState<'pending' | 'published' | 'all'>('pending');
  const [isBatchApproving, setIsBatchApproving] = useState(false);
  const [selectedPostForDelete, setSelectedPostForDelete] = useState<FreedomPost | null>(null);
  const [reportFilter, setReportFilter] = useState<'all' | 'pending' | 'reviewed' | 'dismissed'>('all');
  
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementSent, setAnnouncementSent] = useState(false);

  const [manualBanInput, setManualBanInput] = useState('');

  // Check existing session token on mount
  useEffect(() => {
    let isMounted = true;
    purgeLegacyAdminKeys();

    async function checkSession() {
      const token = getAdminToken();
      if (!token) {
        if (isMounted) {
          setIsAuthenticated(false);
          setIsVerifying(false);
        }
        return;
      }

      const isValid = await verifyAdminSession();
      if (isMounted) {
        setIsAuthenticated(isValid);
        if (isValid) {
          const store = useChatStore.getState();
          if (store.currentUser && !store.currentUser.is_admin) {
            useChatStore.setState({ currentUser: { ...store.currentUser, is_admin: true } });
          }
          store.fetchAdminDashboardData();
        }
        setIsVerifying(false);
      }
    }

    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || isSubmitting || lockoutSeconds > 0) return;

    setIsSubmitting(true);
    setAuthError(null);

    const result = await loginAdmin(passcode.trim());
    setIsSubmitting(false);

    if (result.success) {
      setIsAuthenticated(true);
      setAuthError(null);
      setPasscode('');
      const store = useChatStore.getState();
      if (store.currentUser) {
        useChatStore.setState({ currentUser: { ...store.currentUser, is_admin: true } });
      }
      store.fetchAdminDashboardData();
    } else {
      setAuthError(result.error || 'Authentication failed. Please check your passcode.');
      if (result.lockoutSeconds) {
        setLockoutSeconds(result.lockoutSeconds);
      }
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    const { currentUser } = useChatStore.getState();
    if (currentUser) {
      useChatStore.setState({ currentUser: { ...currentUser, is_admin: false } });
    }
    setIsAuthenticated(false);
    useChatStore.getState().goBack();
  };

  const handleManualBan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBanInput.trim()) return;
    toggleBanUser(manualBanInput.trim());
    setManualBanInput('');
  };

  const filteredReports = reports.filter((r) => {
    if (reportFilter === 'all') return true;
    return r.status === reportFilter;
  });

  if (isVerifying) {
    return (
      <div className="w-full max-w-md mx-auto py-24 px-4 flex flex-col items-center justify-center gap-3 text-center text-[var(--text-ink)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--text-ink)]" />
        <p className="text-sm font-medium text-[var(--text-muted)]">Verifying secure admin gateway session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="w-full max-w-md mx-auto py-16 px-4 text-[var(--text-ink)]">
        <div className="p-8 text-center border border-[var(--border-hairline)] bg-[var(--surface-card)] rounded-[24px]">
          <div className="w-12 h-12 rounded-full bg-[#701a31]/10 dark:bg-[#701a31]/25 border border-[#701a31]/25 flex items-center justify-center mx-auto mb-4 text-[var(--accent-maroon-ink)]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-medium text-[var(--text-ink)]">Admin Console Gateway</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 mb-6 font-normal">
            Enter administrator master key to verify your session and access the moderation console.
          </p>

          {authError && (
            <div className="mb-4 p-3 bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-xs font-medium text-[var(--color-danger-ink)] rounded-[14px] text-left flex items-start gap-2 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                disabled={isSubmitting || lockoutSeconds > 0}
                placeholder={lockoutSeconds > 0 ? `Locked (${lockoutSeconds}s)` : "Enter master admin key..."}
                className="ui-input w-full text-center py-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={!passcode.trim() || isSubmitting || lockoutSeconds > 0}
              className="btn-pill-grass w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Key...</span>
                </>
              ) : lockoutSeconds > 0 ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Locked for {lockoutSeconds}s</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Authenticate Admin</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 text-[var(--text-ink)]">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#701a31] border border-[#501323] rounded-full text-xs font-medium text-white mb-2">
            <ShieldAlert className="w-3.5 h-3.5 text-[#f5e211]" />
            CapiTalk Admin Command Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-medium text-[var(--text-ink)] tracking-tight">
            Platform Moderation &amp; Analytics
          </h1>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn-pill-ghost text-xs px-4 py-2 cursor-pointer"
        >
          Exit Admin Mode
        </button>
      </div>

      {!serverAdminConfigured && (
        <div className="mb-6 p-4 rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] text-xs font-medium flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Firebase Admin SDK is not configured on this server (missing or invalid{' '}
            <code>FIREBASE_CLIENT_EMAIL</code> / <code>FIREBASE_PRIVATE_KEY</code> or{' '}
            <code>FIREBASE_SERVICE_ACCOUNT_KEY</code>). Approving, pinning, or deleting notes cannot save to Firestore until those server environment variables are set in production.
          </span>
        </div>
      )}

      {/* Analytics Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] uppercase mb-1">
            <Users className="w-4 h-4 text-[#2ba0ff]" />
            <span>Total Online</span>
          </div>
          <p className="text-3xl font-medium text-[var(--text-ink)] tracking-tight">{onlineCount}</p>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] uppercase mb-1">
            <MessageSquare className="w-4 h-4 text-[#8ed462]" />
            <span>Active Chats</span>
          </div>
          <p className="text-3xl font-medium text-[var(--text-ink)] tracking-tight">{Math.ceil(onlineCount / 2)}</p>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] uppercase mb-1">
            <AlertTriangle className="w-4 h-4 text-[#d4be0e]" />
            <span>Reports Logged</span>
          </div>
          <p className="text-3xl font-medium text-[var(--text-ink)] tracking-tight">{reports.length}</p>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] uppercase mb-1">
            <UserX className="w-4 h-4 text-[#ff705d]" />
            <span>Banned Users</span>
          </div>
          <p className="text-3xl font-medium text-[var(--text-ink)] tracking-tight">{bannedUserIds.length}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-[var(--border-hairline)] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 text-xs font-medium rounded-full transition-colors border cursor-pointer ${
            activeTab === 'reports'
              ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
              : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
          }`}
        >
          Incident Reports ({reports.filter((r) => r.status === 'pending').length} Pending)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wall_notes')}
          className={`px-4 py-2 text-xs font-medium rounded-full transition-colors border cursor-pointer ${
            activeTab === 'wall_notes'
              ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
              : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
          }`}
        >
          📜 Campus Wall Notes ({freedomPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 text-xs font-medium rounded-full transition-colors border cursor-pointer ${
            activeTab === 'users'
              ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
              : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
          }`}
        >
          User Ban List ({bannedUserIds.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('feedback')}
          className={`px-4 py-2 text-xs font-medium rounded-full transition-colors border cursor-pointer ${
            activeTab === 'feedback'
              ? 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
              : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)]'
          }`}
        >
          💬 Student Feedback ({useChatStore.getState().feedbackList.length})
        </button>
      </div>

      {/* Tab 1: Reports Table */}
      {activeTab === 'reports' && (
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] overflow-hidden">
          <div className="p-4 bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <h3 className="font-medium text-sm text-[var(--text-ink)]">Student Incident Reports</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const demoReports = [
                    { reason: 'Harassment or Bullying', desc: 'Used offensive remarks in chat.', target_type: 'user' as const },
                    {
                      reason: 'Profanity or Offensive Terminology',
                      desc: 'Inappropriate language on campus wall note.',
                      target_type: 'freedom_post' as const,
                      post_id: freedomPosts[0]?.id || 'post_1',
                      post_author_alias: freedomPosts[0]?.author_alias || 'Anon Student',
                      post_message: freedomPosts[0]?.message || 'To the guy wearing a black hoodie in library...',
                    },
                    { reason: 'Offensive Language / Hate Speech', desc: 'Inappropriate department comments.', target_type: 'user' as const },
                  ];
                  const chosen = demoReports[Math.floor(Math.random() * demoReports.length)];
                  const mockReport = {
                    id: 'rep_' + Math.random().toString(36).substring(2, 9),
                    reporter_id: 'usr_studentA',
                    reporter_username: 'Student_Engineering',
                    reported_user_id: chosen.target_type === 'freedom_post' ? 'wall_author_' + chosen.post_id : 'usr_reported_' + Math.random().toString(36).substring(2, 6),
                    reported_username: chosen.target_type === 'freedom_post' ? (chosen.post_author_alias || 'Anon Student') : ('OffendingUser_' + Math.floor(Math.random() * 900 + 100)),
                    reason: chosen.reason,
                    description: chosen.desc,
                    target_type: chosen.target_type,
                    post_id: chosen.post_id,
                    post_author_alias: chosen.post_author_alias,
                    post_message: chosen.post_message,
                    status: 'pending' as const,
                    created_at: new Date().toISOString(),
                  };
                  const store = useChatStore.getState();
                  const updated = [mockReport, ...store.reports];
                  useChatStore.setState({ reports: updated });
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(updated));
                  }
                }}
                className="px-3 py-1 bg-[#f5e211]/25 border border-[#d4be0e]/50 hover:bg-[#f5e211]/40 text-[var(--text-ink)] rounded-full text-xs font-medium transition-colors cursor-pointer"
              >
                + Generate Test Report
              </button>
              <div className="flex items-center gap-1 bg-[var(--surface-card)] border border-[var(--border-hairline)] p-1 rounded-full text-xs font-medium">
                {(['all', 'pending', 'reviewed', 'dismissed'] as const).map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setReportFilter(filterKey)}
                    className={`px-2.5 py-1 rounded-full capitalize font-medium transition-colors cursor-pointer ${
                      reportFilter === filterKey
                        ? 'bg-[#8ed462] text-[#2c2e2a]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {filterKey}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <div className="p-12 text-center text-xs text-[var(--text-muted)] space-y-2">
              <CheckCircle className="w-8 h-8 text-[#8ed462] mx-auto" />
              <p className="font-medium text-[var(--text-ink)] text-sm">No Incident Reports Found</p>
              <p>No student incident reports matching the selected filter status.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)] text-[var(--text-muted)] font-medium uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Reporter</th>
                    <th className="p-3.5">Target</th>
                    <th className="p-3.5">Reason</th>
                    <th className="p-3.5">Details &amp; Content</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--surface-card)]">
                  {filteredReports.map((rep) => {
                    const isNoteReport = rep.target_type === 'freedom_post' || !!rep.post_id;
                    return (
                      <tr key={rep.id} className="hover:bg-[var(--surface-sandstone)]/50 transition-colors">
                        <td className="p-3.5 font-medium text-[var(--text-ink)]">{rep.reporter_username}</td>
                        <td className="p-3.5">
                          {isNoteReport ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#701a31] text-white text-[10px] font-medium rounded-full uppercase">
                                📜 Campus Wall Note
                              </span>
                              <div className="font-medium text-[var(--text-ink)]">
                                ~ {rep.post_author_alias || rep.reported_username}
                              </div>
                            </div>
                          ) : (
                            <span className="font-medium text-[var(--color-danger-ink)]">{rep.reported_username}</span>
                          )}
                        </td>
                        <td className="p-3.5 font-medium text-[var(--text-ink)]">{rep.reason}</td>
                        <td className="p-3.5 max-w-xs space-y-1">
                          {isNoteReport && rep.post_message && (
                            <div className="p-2 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[10px] text-[11px] font-normal text-[var(--text-ink)] italic">
                              "{rep.post_message}"
                            </div>
                          )}
                          <div className="text-[var(--text-muted)] text-[11px]">
                            {rep.description || 'No additional details provided.'}
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase border ${
                              rep.status === 'pending'
                                ? 'bg-[#f5e211]/20 text-[var(--text-ink)] border-[#d4be0e]/40'
                                : rep.status === 'reviewed'
                                ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)]'
                                : 'bg-[var(--surface-sandstone)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right flex items-center justify-end gap-2">
                          {rep.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedReportForRemark({ reportId: rep.id, action: 'dismiss', targetSnippet: rep.post_message || rep.description });
                                  setCustomRemarkText('✅ Reviewed: No violation found');
                                }}
                                className="btn-pill-ghost px-3 py-1 text-xs cursor-pointer"
                              >
                                Dismiss
                              </button>
                              {isNoteReport ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReportForRemark({ reportId: rep.id, action: 'delete_post', targetSnippet: rep.post_message });
                                    setCustomRemarkText('🗑️ Note deleted: Violates campus community guidelines regarding harassment or inappropriate content.');
                                  }}
                                  className="btn-pill-coral px-3 py-1 text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Delete Note &amp; Remark
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReportForRemark({ reportId: rep.id, action: 'ban', targetSnippet: rep.description });
                                    setCustomRemarkText('⚠️ Official Admin Warning: Account banned for violating campus conduct rules.');
                                  }}
                                  className="btn-pill-coral px-3 py-1 text-xs cursor-pointer"
                                >
                                  Ban User &amp; Remark
                                </button>
                              )}
                            </>
                          )}
                          {rep.status !== 'pending' && (
                            <span className="text-[var(--text-muted)] font-normal text-[11px] italic">Resolved</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Campus Wall Notes Moderation */}
      {activeTab === 'wall_notes' && (
        <div className="space-y-6">
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-6">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-medium text-[var(--text-ink)] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[var(--accent-maroon-ink)]" />
                  Campus Wall Notes Moderation
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 font-normal">
                  Audit, inspect, or remove any student note posted on the anonymous Freedom Wall.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2 w-full lg:w-auto">
                <div className="flex items-center bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] p-1 rounded-full text-xs font-medium w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setWallFilter('pending')}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded-full capitalize font-medium transition-colors cursor-pointer ${
                      wallFilter === 'pending'
                        ? 'bg-[#8ed462] text-[#2c2e2a]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    Pending ({freedomPosts.filter(p => p.status === 'pending').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallFilter('published')}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded-full capitalize font-medium transition-colors cursor-pointer ${
                      wallFilter === 'published'
                        ? 'bg-[#8ed462] text-[#2c2e2a]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    Published
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallFilter('all')}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded-full capitalize font-medium transition-colors cursor-pointer ${
                      wallFilter === 'all'
                        ? 'bg-[#8ed462] text-[#2c2e2a]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    All
                  </button>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={wallSearchQuery}
                    onChange={(e) => setWallSearchQuery(e.target.value)}
                    placeholder="Search notes..."
                    className="ui-input w-full pl-9 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="mb-4 p-3.5 rounded-[16px] bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] flex items-center justify-between gap-4">
              <label htmlFor={approvalSwitchId} className="flex-1 cursor-pointer select-none">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-medium text-[var(--text-ink)]">
                    Require Admin Note Approval
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                      requireNoteApproval
                        ? 'bg-[#f5e211]/30 text-[var(--text-ink)] border-[#d4be0e]/50'
                        : 'bg-[#8ed462]/25 text-[var(--color-success-ink)] border-[#8ed462]/60'
                    }`}
                  >
                    {requireNoteApproval ? 'Enabled · Approval Required' : 'Disabled · Auto-Publish On'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {requireNoteApproval
                    ? 'New student notes stay pending until approved by an admin.'
                    : 'New student notes publish live immediately without admin approval.'}
                </p>
              </label>
              <input
                id={approvalSwitchId}
                type="checkbox"
                {...({ switch: '' } as any)}
                checked={requireNoteApproval}
                disabled={!serverAdminConfigured}
                onChange={(e) => setRequireNoteApproval(e.target.checked)}
                className="admin-approval-switch shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            {wallFilter === 'pending' && freedomPosts.some((p) => p.status === 'pending') && (
              <div className="mb-4 flex items-center justify-between gap-3 px-1">
                <p className="text-xs text-[var(--text-muted)]">
                  Approve multiple pending notes in a single batch write to avoid quota spikes.
                </p>
                <button
                  type="button"
                  disabled={isBatchApproving}
                  onClick={async () => {
                    const pendingIds = freedomPosts.filter((p) => p.status === 'pending').map((p) => p.id);
                    if (pendingIds.length === 0) return;
                    setIsBatchApproving(true);
                    try {
                      await approveFreedomPostsBatch(pendingIds);
                    } finally {
                      setIsBatchApproving(false);
                    }
                  }}
                  className="btn-pill-grass px-3.5 py-1.5 text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>
                    {isBatchApproving
                      ? 'Approving...'
                      : `Approve All (${freedomPosts.filter((p) => p.status === 'pending').length})`}
                  </span>
                </button>
              </div>
            )}

            {freedomPosts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                No active notes found on the Campus Wall.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {freedomPosts
                  .filter((p) => {
                    const statusMatch =
                      wallFilter === 'all' ||
                      (wallFilter === 'pending' && p.status === 'pending') ||
                      (wallFilter === 'published' && p.status !== 'pending');
                    const searchMatch =
                      !wallSearchQuery.trim() ||
                      (p.title && p.title.toLowerCase().includes(wallSearchQuery.toLowerCase())) ||
                      p.message.toLowerCase().includes(wallSearchQuery.toLowerCase()) ||
                      p.author_alias.toLowerCase().includes(wallSearchQuery.toLowerCase()) ||
                      p.department.toLowerCase().includes(wallSearchQuery.toLowerCase());
                    return statusMatch && searchMatch;
                  })
                  .map((post) => {
                    const noteColor = post.color || '#f5e211';
                    const isNoteDark = isColorDark(noteColor);
                    const noteInk = isNoteDark ? 'text-white' : 'text-[#2c2e2a]';
                    const noteDivider = isNoteDark ? 'border-white/20' : 'border-[#2c2e2a]/20';
                    return (
                      <div
                        key={post.id}
                        style={{ backgroundColor: noteColor }}
                        className={`p-4 rounded-[20px] border border-[#2c2e2a]/20 flex flex-col justify-between relative ${noteInk}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="px-2.5 py-0.5 bg-[#701a31] text-white text-[10px] font-medium rounded-full uppercase">
                              {post.department}
                            </span>
                            <span className="text-[10px] font-normal opacity-80">
                              {new Date(post.created_at).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          {post.title && (
                            <h4 className="text-sm font-medium leading-snug mb-1.5 break-words">
                              {post.title}
                            </h4>
                          )}
                          <p className="text-xs font-normal leading-relaxed mb-3 whitespace-pre-wrap break-words">
                            "{post.message}"
                          </p>
                          {post.image_url && (
                            <div className={`mb-3 rounded-[14px] border ${noteDivider} overflow-hidden bg-black/5 max-h-36`}>
                              <img
                                src={post.image_url}
                                alt="Post attachment"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>

                        <div className={`pt-2 border-t ${noteDivider} flex items-center justify-between gap-2`}>
                          <span className="text-[11px] font-medium italic">
                            ~ {post.author_alias || 'Anon Student'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-medium bg-white/85 text-[#2c2e2a] border border-[#2c2e2a]/20 px-2 py-0.5 rounded-full">
                              ❤️ {post.likes_count}
                            </span>
                            {post.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => approveFreedomPost(post.id)}
                                className="btn-pill-grass px-2.5 py-1 text-xs flex items-center gap-1 cursor-pointer"
                                title="Approve Note & Publish to Wall"
                              >
                                <CheckCircle className="w-3 h-3" />
                                <span>Approve</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => togglePinFreedomPost(post.id)}
                              className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 border transition-colors cursor-pointer ${
                                post.is_pinned
                                  ? 'bg-[#f5e211] text-[#2c2e2a] border-[#d4be0e]'
                                  : 'bg-white/90 text-[#2c2e2a] border-[#2c2e2a]/20 hover:bg-white'
                              }`}
                              title={post.is_pinned ? "Unpin note from top" : "Pin note to top"}
                            >
                              <Pin className={`w-3 h-3 ${post.is_pinned ? 'fill-[#2c2e2a]' : ''}`} />
                              <span>{post.is_pinned ? 'Pinned 📌' : 'Pin'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedPostForDelete(post)}
                              className="btn-pill-coral px-2.5 py-1 text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{post.status === 'pending' ? 'Reject' : 'Delete'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {hasMoreFreedomPosts && (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => loadMoreFreedomPosts()}
                  disabled={isFetchingMoreFreedomPosts}
                  className="btn-pill-ghost px-5 py-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isFetchingMoreFreedomPosts ? 'Loading…' : 'Load older notes'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: User Ban List */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Manual Ban Input Card */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-6">
            <h3 className="text-lg font-medium text-[var(--text-ink)] mb-2 flex items-center gap-2">
              <UserX className="w-5 h-5 text-[var(--color-danger-ink)]" />
              Manual Real-Time Student &amp; IP Ban Control
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4 font-normal">
              Enter a student <span className="font-medium text-[var(--text-ink)]">User ID</span>, <span className="font-medium text-[var(--text-ink)]">Username (e.g. BadUser123)</span>, or <span className="font-medium text-[var(--text-ink)]">IP Address</span> to instantly evict them and restrict access across all devices in real-time.
            </p>

            <form onSubmit={handleManualBan} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={manualBanInput}
                onChange={(e) => setManualBanInput(e.target.value)}
                placeholder="Enter User ID, Username, or IP Address (e.g. BadUser123 or 192.168.1.1)..."
                className="ui-input flex-1 text-sm py-2.5"
                required
              />
              <button type="submit" className="btn-pill-coral text-xs px-6 py-2.5 cursor-pointer">
                Ban Account &amp; IP
              </button>
            </form>
          </div>

          {/* Active Banned Users List */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] overflow-hidden">
            <div className="p-4 bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)] font-medium text-sm text-[var(--text-ink)] flex items-center justify-between">
              <span>Restricted Student Accounts &amp; Network IPs</span>
              <span className="text-xs font-medium text-[var(--text-muted)]">{bannedUserIds.length} Restricted</span>
            </div>

            {bannedUserIds.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                No user accounts or IP addresses are currently restricted.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {bannedUserIds.map((id) => {
                  const isIp = id.includes('.') || id.includes(':');
                  return (
                    <div key={id} className="p-4 flex items-center justify-between bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)]/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-ink)] flex items-center justify-center font-medium text-xs">
                          <Slash className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-medium text-[var(--text-ink)]">{id}</p>
                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                              isIp
                                ? 'bg-[#f5e211]/20 text-[var(--text-ink)] border-[#d4be0e]/40'
                                : 'bg-[var(--color-danger-bg)] text-[var(--color-danger-ink)] border-[var(--color-danger-border)]'
                            }`}>
                              {isIp ? '🌐 IP Address Ban' : '👤 Username / ID Ban'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--color-danger-ink)] font-normal mt-0.5">Status: Access Ceased &amp; Evicted</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleBanUser(id)}
                        className="btn-pill-ghost text-xs px-3 py-1.5 flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#8ed462]" />
                        <span>Unban Access</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Student Feedback & Suggestions */}
      {activeTab === 'feedback' && (
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] overflow-hidden">
          <div className="p-4 bg-[var(--surface-sandstone)] border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h3 className="font-medium text-sm text-[var(--text-ink)]">Student Feedback &amp; Suggestions</h3>
            <span className="text-xs font-medium px-3 py-1 bg-[#701a31] text-white border border-[#501323] rounded-full">
              {useChatStore.getState().feedbackList.length} Submissions
            </span>
          </div>

          {useChatStore.getState().feedbackList.length === 0 ? (
            <div className="p-12 text-center text-[var(--text-muted)]">
              <p className="text-sm font-medium text-[var(--text-ink)]">No feedback submissions yet.</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Student feedback and bug reports will appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {useChatStore.getState().feedbackList.map((item) => (
                <div key={item.id} className="p-4 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)]/40 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-xs text-[var(--text-ink)]">@{item.username || 'Anonymous'}</span>
                      <span className={`px-2.5 py-0.5 text-[10px] font-medium rounded-full border uppercase tracking-wider ${
                        item.category === 'bug'
                          ? 'bg-[#ff705d] text-[#2c2e2a] border-[#d95340]'
                          : item.category === 'suggestion'
                          ? 'bg-[#f5e211] text-[#2c2e2a] border-[#d4be0e]'
                          : item.category === 'ui_ux'
                          ? 'bg-[#2ba0ff] text-[#2c2e2a] border-[#1d7ed1]'
                          : 'bg-[#8ed462] text-[#2c2e2a] border-[#69ad42]'
                      }`}>
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[...Array(item.rating)].map((_, i) => (
                        <span key={i} className="text-[#f5e211] text-xs">★</span>
                      ))}
                      <span className="text-[10px] text-[var(--text-muted)] ml-1">
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-ink)] font-normal leading-relaxed bg-[var(--surface-sandstone)] p-3 rounded-[14px] border border-[var(--border-hairline)] mt-2">
                    "{item.message}"
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Delete Note Confirmation Modal */}
      {selectedPostForDelete && (
        <DeleteNoteModal
          post={selectedPostForDelete}
          onConfirm={() => deleteFreedomPost(selectedPostForDelete.id)}
          onClose={() => setSelectedPostForDelete(null)}
        />
      )}

      {/* Admin Remark Resolution Modal */}
      <ModalShell
        isOpen={Boolean(selectedReportForRemark)}
        onClose={() => {
          setSelectedReportForRemark(null);
          setCustomRemarkText('');
        }}
        ariaLabel="Admin Resolution Remark"
        variant="center"
        className="bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 rounded-[20px] max-w-md w-full relative text-[var(--text-ink)]"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedReportForRemark(null);
            setCustomRemarkText('');
          }}
          className="absolute top-4 right-4 p-1.5 hover:bg-[var(--surface-sandstone)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors cursor-pointer"
          aria-label="Close remark modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <span className="px-3 py-1 bg-[#701a31] border border-[#501323] text-[#f5e211] text-[10px] font-medium rounded-full uppercase tracking-wider flex items-center gap-1">
            👑 Admin Resolution Remark
          </span>
        </div>

        <h3 className="text-lg sm:text-xl font-medium text-[var(--text-ink)] mb-1">
          Add Official Admin Remark 📝
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-4 leading-relaxed font-normal">
          This remark will be sent as a notification to the student's notification feed.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase mb-1">
              Quick Remark Presets
            </label>
            <div className="flex flex-col gap-1.5 mb-3">
              {[
                '⚠️ Warning: Violates community guidelines regarding harassment',
                '🗑️ Note deleted due to inappropriate language',
                '🚫 Official Admin Account Warning Issued',
                '✅ Reviewed: No violation found',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCustomRemarkText(preset)}
                  className="px-3 py-1.5 bg-[var(--surface-sandstone)] hover:bg-[#8ed462]/20 border border-[var(--border-hairline)] rounded-[12px] text-[11px] font-medium text-[var(--text-ink)] text-left transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase mb-1">
              Custom Admin Remark &amp; Warning Details
            </label>
            <textarea
              rows={3}
              value={customRemarkText}
              onChange={(e) => setCustomRemarkText(e.target.value)}
              placeholder="Enter official admin warning, reason, or remark..."
              className="ui-input w-full p-2.5 text-xs rounded-[14px] font-normal resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => {
                setSelectedReportForRemark(null);
                setCustomRemarkText('');
              }}
              className="btn-pill-ghost text-xs px-4 py-2 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selectedReportForRemark) return;
                resolveReport(selectedReportForRemark.reportId, selectedReportForRemark.action, customRemarkText);
                setSelectedReportForRemark(null);
                setCustomRemarkText('');
              }}
              className="btn-pill-maroon text-xs px-5 py-2 flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit &amp; Notify Student</span>
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
