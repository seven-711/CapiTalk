'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UserProfile, ChatRoom, ChatMessage, QueueFilter, UserReport, FreedomPost, UserFeedback, WallNotification, ViewState, BlockedUserInfo, KeptConnection, PendingFriendRequest, PendingOutgoingConnection, LoudspeakerBooking } from '../types';
import { BOT_PARTNERS, BOT_RESPONSES, DepartmentType, getAvatarForPseudonym } from '../constants';
import { matchmakingEngine } from '../realtime/matchmakingEngine';
import { roomManager } from '../realtime/roomManager';
import { db, isFirebaseConfigured, COLLECTIONS } from '../firebase/client';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  startAfter,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { checkProfanity } from '../utils/profanityFilter';
import { getOrCreatePersistentUUID } from '../utils/uuid';
import { clearAdminToken, getAdminToken, purgeLegacyAdminKeys } from '../auth/adminAuth';
import { playLoudspeakerChime } from '../utils/audioChime';

let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel('capitalk_global_realtime');
  } catch (e) {}
}

export function buildNotificationTargetKeys(targetId?: string | null, targetUsername?: string | null): string[] {
  const keys = new Set<string>();
  const cleanId = (targetId || '').trim().toLowerCase();
  const cleanName = (targetUsername || '').trim().toLowerCase().replace(/^@/, '');
  if (cleanId) keys.add(cleanId);
  if (cleanName) {
    keys.add(cleanName);
    keys.add(`@${cleanName}`);
  }
  return Array.from(keys);
}

export function broadcastGlobalRealtime(event: string, payload: any) {
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: event.toUpperCase(), ...(typeof payload === 'object' ? payload : { payload }) });
    } catch (e) {}
  }
}

export const appendDirectMessageLocally = (
  pairKey: string,
  message: {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: number;
    isMe?: boolean;
    read?: boolean;
    reply_to?: any;
    reactions?: any;
  },
  currentUserId?: string
) => {
  if (typeof window === 'undefined') return [];
  const storageKey = `capitalk_dm_${pairKey}`;
  try {
    const saved = localStorage.getItem(storageKey);
    const existing: any[] = saved ? JSON.parse(saved) : [];
    const exists = existing.some((m) => m.id === message.id);
    if (!exists) {
      const isMe = currentUserId ? message.senderId === currentUserId : Boolean(message.isMe);
      const updated = [...existing, { ...message, isMe }];
      localStorage.setItem(storageKey, JSON.stringify(updated));
      return updated;
    }
    return existing;
  } catch (e) {
    return [];
  }
};

let partnerPresenceWatchdog: any = null;

export const onPartnerPresenceHeartbeat = (userId?: string, username?: string, timestamp?: number) => {
  if (typeof window === 'undefined') return;
  try {
    const store = useChatStore.getState();
    const kept = store.keptConnection;
    if (!kept) return;

    const uIdClean = (userId || '').trim().toLowerCase();
    const uNameClean = (username || '').trim().toLowerCase().replace(/^@/, '');
    const keptIdClean = (kept.user_id || '').trim().toLowerCase();
    const keptNameClean = (kept.username || '').trim().toLowerCase().replace(/^@/, '');

    const isMatch =
      (uIdClean && keptIdClean && uIdClean === keptIdClean) ||
      (uNameClean && keptNameClean && uNameClean === keptNameClean) ||
      (uIdClean && keptNameClean && uIdClean === keptNameClean) ||
      (uNameClean && keptIdClean && uNameClean === keptIdClean);

    if (isMatch) {
      useChatStore.setState({
        isKeptPartnerOnline: true,
        keptPartnerLastSeen: timestamp || Date.now(),
      });

      if (partnerPresenceWatchdog) clearTimeout(partnerPresenceWatchdog);
      partnerPresenceWatchdog = setTimeout(() => {
        useChatStore.setState({
          isKeptPartnerOnline: false,
          keptPartnerLastSeen: Date.now(),
        });
      }, 14000);
    }
  } catch (e) {}
};

export const onFriendRequestAccepted = (sender: any, targetUserId?: string, targetUsername?: string) => {
  if (typeof window === 'undefined' || !sender) return;
  try {
    const store = useChatStore.getState();
    const myUser = store.currentUser;
    const myIdClean = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim().toLowerCase();
    const myNameClean = (myUser?.username || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') : '') || '').trim().toLowerCase().replace(/^@/, '');

    const targetIdClean = (targetUserId || '').trim().toLowerCase();
    const targetNameClean = (targetUsername || '').trim().toLowerCase().replace(/^@/, '');

    let pendingObj = store.pendingOutgoingConnection;
    if (!pendingObj && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('capitalk_pending_outgoing_v1');
        if (raw) pendingObj = JSON.parse(raw);
      } catch (e) {}
    }

    const pendingTargetId = (pendingObj?.target_user_id || '').trim().toLowerCase();
    const pendingTargetName = (pendingObj?.target_username || '').trim().toLowerCase().replace(/^@/, '');

    const senderIdClean = (sender.id || '').trim().toLowerCase();
    const senderNameClean = (sender.username || '').trim().toLowerCase().replace(/^@/, '');

    const isTargetMe =
      (targetIdClean && myIdClean && targetIdClean === myIdClean) ||
      (targetNameClean && myNameClean && targetNameClean === myNameClean) ||
      (targetIdClean && myNameClean && targetIdClean === myNameClean) ||
      (targetNameClean && myIdClean && targetNameClean === myIdClean) ||
      (pendingTargetId && senderIdClean && (pendingTargetId === senderIdClean || pendingTargetId.includes(senderIdClean) || senderIdClean.includes(pendingTargetId))) ||
      (pendingTargetName && senderNameClean && pendingTargetName === senderNameClean) ||
      (pendingTargetId && senderNameClean && pendingTargetId === senderNameClean) ||
      (pendingTargetName && senderIdClean && pendingTargetName === senderIdClean);

    if (isTargetMe) {
      const resolvedUserId = (sender.id && !sender.id.startsWith('fa_') && !sender.id.startsWith('notif_'))
        ? sender.id
        : (pendingTargetId || sender.username || 'user_' + Date.now());

      const newConn: KeptConnection = {
        id: 'kc_' + Date.now(),
        user_id: resolvedUserId,
        username: sender.username || pendingObj?.target_username || 'Student',
        department: sender.department || pendingObj?.target_department || 'General',
        avatar_url: sender.avatar_url || pendingObj?.target_avatar,
        bio: sender.bio,
        added_at: new Date().toISOString(),
        last_chat_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      };

      useChatStore.setState({
        keptConnection: newConn,
        pendingOutgoingConnection: null,
        hasNewConnectionNotif: true,
        isKeptPartnerOnline: true,
        keptPartnerLastSeen: Date.now(),
      });

      try {
        localStorage.setItem('capitalk_kept_connection_v1', JSON.stringify(newConn));
        localStorage.removeItem('capitalk_pending_outgoing_v1');
        localStorage.setItem('capitalk_has_new_conn_notif', 'true');
      } catch (e) {}

      try {
        const audio = new Audio('/audio/sent_msg.webm');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch (e) {}

      store.addWallNotification({
        post_id: 'accepted_' + Date.now(),
        type: 'friend_accept',
        actor_alias: `@${sender.username || 'Student'}`,
        actor_username: sender.username,
        actor_avatar: sender.avatar_url || getAvatarForPseudonym(sender.username),
        actor_department: sender.department || 'General',
        message_snippet: `Accepted your friend request! You can now send direct messages.`,
      });

      store.setActionToast({
        type: 'info',
        message: `✨ @${sender.username || 'Friend'} accepted your friend request!`,
      });

      store.sendGlobalPresenceHeartbeat();
      store.queryPartnerPresence();
    }
  } catch (e) {}
};

export const onFriendRequestIncoming = (sender: any, targetUserId?: string, targetUsername?: string) => {
  if (typeof window === 'undefined' || !sender) return;
  try {
    const store = useChatStore.getState();
    const myUser = store.currentUser;
    const myIdClean = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim().toLowerCase();
    const myNameClean = (myUser?.username || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') : '') || '').trim().toLowerCase().replace(/^@/, '');

    const targetIdClean = (targetUserId || '').trim().toLowerCase();
    const targetNameClean = (targetUsername || '').trim().toLowerCase().replace(/^@/, '');

    const isTargetMe =
      (targetIdClean && myIdClean && targetIdClean === myIdClean) ||
      (targetNameClean && myNameClean && targetNameClean === myNameClean) ||
      (targetIdClean && myNameClean && targetIdClean === myNameClean) ||
      (targetNameClean && myIdClean && targetNameClean === myIdClean);

    if (isTargetMe && sender.id !== myIdClean) {
      const incomingReq: PendingFriendRequest = {
        id: 'fr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        sender_id: sender.id,
        sender_username: sender.username,
        sender_department: sender.department || 'General',
        sender_avatar: sender.avatar_url,
        sender_bio: sender.bio,
        created_at: new Date().toISOString(),
      };

      const existing = (store.pendingIncomingRequests || []).filter((r) => r.sender_id !== sender.id);
      const updated = [incomingReq, ...existing];

      useChatStore.setState({
        pendingIncomingRequests: updated,
        hasNewConnectionNotif: true,
      });

      try {
        localStorage.setItem('capitalk_pending_incoming_v1', JSON.stringify(updated));
        localStorage.setItem('capitalk_has_new_conn_notif', 'true');
      } catch (e) {}

      try {
        const audio = new Audio('/audio/sent_msg.webm');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch (e) {}

      store.addWallNotification({
        post_id: 'fr_' + Date.now(),
        type: 'friend_request',
        actor_alias: `@${sender.username}`,
        actor_username: sender.username,
        actor_avatar: sender.avatar_url || getAvatarForPseudonym(sender.username),
        actor_department: sender.department || 'General',
        message_snippet: `Sent you a friend request.`,
      });

      store.setActionToast({
        type: 'info',
        message: `✨ @${sender.username} sent you a friend request!`,
      });
    }
  } catch (e) {}
};

export const onFriendRequestDeclined = (senderUsername?: string, targetUserId?: string, targetUsername?: string) => {
  if (typeof window === 'undefined') return;
  try {
    const store = useChatStore.getState();
    const myUser = store.currentUser;
    const myIdClean = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim().toLowerCase();
    const myNameClean = (myUser?.username || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') : '') || '').trim().toLowerCase().replace(/^@/, '');

    const targetIdClean = (targetUserId || '').trim().toLowerCase();
    const targetNameClean = (targetUsername || '').trim().toLowerCase().replace(/^@/, '');

    const isTargetMe =
      (targetIdClean && myIdClean && targetIdClean === myIdClean) ||
      (targetNameClean && myNameClean && targetNameClean === myNameClean) ||
      (targetIdClean && myNameClean && targetIdClean === myNameClean) ||
      (targetNameClean && myIdClean && targetNameClean === myIdClean);

    if (isTargetMe) {
      useChatStore.setState({ pendingOutgoingConnection: null });
      try { localStorage.removeItem('capitalk_pending_outgoing_v1'); } catch (e) {}
      store.setActionToast({
        type: 'info',
        message: `@${senderUsername || 'Partner'} declined the friend request.`,
      });
    }
  } catch (e) {}
};

export const onFriendRequestCancelled = (senderId?: string, targetUserId?: string) => {
  if (typeof window === 'undefined') return;
  try {
    const store = useChatStore.getState();
    const myUser = store.currentUser;
    const myIdClean = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim().toLowerCase();

    if (targetUserId && myIdClean && targetUserId.toLowerCase() === myIdClean) {
      const updated = (store.pendingIncomingRequests || []).filter((r) => r.sender_id !== senderId);
      useChatStore.setState({ pendingIncomingRequests: updated });
      try { localStorage.setItem('capitalk_pending_incoming_v1', JSON.stringify(updated)); } catch (e) {}
    }
  } catch (e) {}
};

export const onTwoWayConnectionRemoved = (senderId: string, targetUserId?: string) => {
  if (typeof window === 'undefined') return;
  try {
    const store = useChatStore.getState();
    const myUser = store.currentUser;
    const myIdClean = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim().toLowerCase();

    if (!targetUserId || targetUserId.toLowerCase() === myIdClean) {
      if (store.keptConnection && store.keptConnection.user_id === senderId) {
        useChatStore.setState({
          keptConnection: null,
          actionToast: {
            type: 'info',
            message: `@${store.keptConnection.username} removed the connection.`,
          },
        });
        try {
          localStorage.removeItem('capitalk_kept_connection_v1');
        } catch (e) {}
      }
    }
  } catch (e) {}
};

interface ChatStoreState {
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;
  
  viewState: ViewState;
  viewHistory: ViewState[];
  setViewState: (view: ViewState, pushHistory?: boolean) => void;
  goBack: () => void;
  popViewHistory: () => void;

  queueFilter: QueueFilter;
  setQueueFilter: (filter: QueueFilter) => void;
  searchingTimeSeconds: number;
  searchStartedAtMs: number | null;
  isSearching: boolean;
  waitingCount: number;

  activeRoom: ChatRoom | null;
  messages: ChatMessage[];
  partnerTyping: boolean;
  partnerLeft: boolean;
  partnerLeftReason: 'inactivity' | 'left' | 'disconnected' | 'exited' | 'skipped' | null;
  isMatchTransitioning: boolean;
  setIsMatchTransitioning: (transitioning: boolean) => void;
  
  blockedUserIds: string[];
  blockedUsers: BlockedUserInfo[];
  reports: UserReport[];
  bannedUserIds: string[];
  profanityStrikes: number;
  bayotCount: number;
  freedomPosts: FreedomPost[];
  totalActiveFreedomPostsCount: number;
  hasMoreFreedomPosts: boolean;
  isFetchingMoreFreedomPosts: boolean;
  loadMoreFreedomPosts: () => Promise<void>;
  feedbackList: UserFeedback[];
  wallNotifications: WallNotification[];
  myPostIds: string[];
  myPseudonyms: string[];
  addPseudonym: (pseudonym: string) => void;
  targetPostId: string | null;
  setTargetPostId: (id: string | null) => void;

  loudspeakerBookings: LoudspeakerBooking[];
  activeLoudspeaker: LoudspeakerBooking | null;
  showLoudspeakerModal: boolean;
  setShowLoudspeakerModal: (show: boolean) => void;
  loudspeakerReactionBursts: { id: string; emoji: 'fire' | 'heart' | 'clap' | 'horn'; timestamp: number }[];
  bookLoudspeakerSlot: (booking: Omit<LoudspeakerBooking, 'id' | 'status' | 'created_at' | 'reaction_counts'>) => void;
  cancelLoudspeakerBooking: (bookingId: string) => void;
  reactToLoudspeaker: (emoji: 'fire' | 'heart' | 'clap' | 'horn') => void;

  actionToast: { type: 'block' | 'report' | 'announcement' | 'ban' | 'error' | 'info'; message: string } | null;
  serverAdminConfigured: boolean;
  requireNoteApproval: boolean;
  setActionToast: (toast: { type: 'block' | 'report' | 'announcement' | 'ban' | 'error' | 'info'; message: string } | null) => void;
  systemAnnouncement: { id: string; message: string; timestamp: string } | null;
  showQueueTimeoutModal: boolean;
  setShowQueueTimeoutModal: (show: boolean) => void;
  showFeedbackModal: boolean;
  setShowFeedbackModal: (show: boolean) => void;

  clientIp: string | null;
  banReason: string | null;
  checkBanStatus: () => Promise<boolean>;
  banUserWithIP: (targetIdentifier: string, targetIp?: string, reason?: string) => Promise<void>;

  initSession: () => void;
  registerUser: (username: string, department: DepartmentType, avatarUrl?: string, bio?: string) => void;
  startSearch: () => void;
  cancelSearch: () => void;
  sendMessage: (text?: string, imageUrl?: string, replyTo?: ChatMessage['reply_to'], gameData?: ChatMessage['game_data']) => void;
  updateGameInviteStatus: (sessionId: string, status: 'accepted' | 'declined' | 'completed') => void;
  toggleReaction: (messageId: string, emojiKey: string) => void;
  sendTypingSignal: (isTyping: boolean) => void;
  nextMatch: () => void;
  leaveRoom: () => void;
  reportPartner: (reason: string, description: string) => void;
  reportFreedomPost: (postId: string, postAuthorAlias: string, postMessage: string, reason: string, description: string) => void;
  blockPartner: () => void;
  unblockUser: (userId: string) => void;
  unblockAllUsers: () => void;
  triggerBotMatch: () => void;

  resolveReport: (reportId: string, action: 'dismiss' | 'ban' | 'delete_post', adminRemark?: string) => void;
  toggleBanUser: (userId: string) => void;

  addFreedomPost: (post: Omit<FreedomPost, 'id' | 'likes_count' | 'liked_by_users' | 'created_at'> & { id?: string }, honeypot?: string, deviceId?: string) => Promise<boolean>;
  deleteFreedomPost: (postId: string) => void;
  approveFreedomPost: (postId: string) => void;
  approveFreedomPostsBatch: (postIds: string[]) => Promise<void>;
  likeFreedomPost: (postId: string) => void;
  voteFreedomPoll: (postId: string, optionId: string) => void;
  togglePinFreedomPost: (postId: string) => void;
  submitFeedback: (input: { category: UserFeedback['category']; rating: number; message: string }) => void;

  addWallNotification: (notif: Omit<WallNotification, 'id' | 'created_at' | 'read'>) => void;
  fetchNotifications: () => Promise<void>;
  fetchAdminDashboardData: () => Promise<void>;
  fetchFreedomWallSettings: () => Promise<void>;
  setRequireNoteApproval: (enabled: boolean) => Promise<void>;
  markWallNotificationsAsRead: () => void;
  markSingleNotificationAsRead: (id: string) => void;
  clearWallNotifications: () => void;
  readFreedomPostIds: string[];
  readMusicPostIds: string[];
  markFreedomPostsAsRead: () => void;
  markMusicPostsAsRead: () => void;
  keptConnection: KeptConnection | null;
  isKeptPartnerOnline: boolean;
  keptPartnerLastSeen: number | null;
  sendGlobalPresenceHeartbeat: () => void;
  queryPartnerPresence: () => void;
  hasNewConnectionNotif: boolean;
  setHasNewConnectionNotif: (hasNotif: boolean) => void;
  pendingIncomingRequests: PendingFriendRequest[];
  pendingOutgoingConnection: PendingOutgoingConnection | null;
  sendFriendRequest: (partnerProfile: UserProfile) => { success: boolean; message: string };
  keepPartner: (partnerProfile: UserProfile, isReciprocal?: boolean) => { success: boolean; pending?: boolean; message: string };
  acceptPendingRequest: (requestId: string) => void;
  declinePendingRequest: (requestId: string) => void;
  cancelPendingOutgoingConnection: () => void;
  removeKeptConnection: () => void;

  streakCount: number;
  lastStreakDate: string | null;
  isStreakTriggeredToday: boolean;
  showStreakCelebrationModal: boolean;
  setShowStreakCelebrationModal: (show: boolean) => void;
  checkAndTriggerStreak: (forceShowModal?: boolean) => { streakCount: number; isNewTrigger: boolean };

  clearToast: () => void;
  broadcastAnnouncement: (message: string) => void;
  dismissAnnouncement: () => void;
  recentPartnerIds: string[];
  addRecentPartner: (partnerId: string) => void;

  themeMode: 0 | 1;
  toggleThemeMode: (event?: React.MouseEvent | React.TouchEvent | any) => void;
}

const DEMO_FREEDOM_POSTS: FreedomPost[] = [];

const DEMO_WALL_NOTIFICATIONS: WallNotification[] = [];

const recentNotifTimestamps = new Map<string, number>();

export function getCanonicalNotificationSignature(notif: {
  type: string;
  post_id?: string;
  actor_alias?: string;
  actor_username?: string;
  comment_text?: string;
  message_snippet?: string;
  admin_remark?: string;
}): string {
  const actor = (notif.actor_username || notif.actor_alias || '').replace(/^@/, '').trim().toLowerCase();
  const postId = (notif.post_id || '').trim();
  const type = notif.type;

  if (type === 'like') {
    return `like:${postId}:${actor}`;
  }
  if (type === 'comment') {
    const textSnippet = (notif.comment_text || notif.message_snippet || '').trim().slice(0, 40).toLowerCase();
    return `comment:${postId}:${actor}:${textSnippet}`;
  }
  if (type === 'friend_add') {
    return `friend_add:${actor}`;
  }
  if (type === 'friend_remove') {
    return `friend_remove:${actor}`;
  }
  if (type === 'dm') {
    const snippet = (notif.message_snippet || '').trim().slice(0, 40).toLowerCase();
    return `dm:${actor}:${snippet}`;
  }
  if (type === 'admin_remark') {
    return `admin_remark:${postId}:${(notif.admin_remark || '').trim().slice(0, 40).toLowerCase()}`;
  }
  return `${type}:${postId}:${actor}`;
}

export function deduplicateNotificationsList(notifications: WallNotification[]): WallNotification[] {
  if (!Array.isArray(notifications)) return [];
  const mapById = new Map<string, WallNotification>();
  const mapBySig = new Map<string, string>(); // canonical signature -> primary id

  for (const notif of notifications) {
    if (!notif) continue;
    const sig = getCanonicalNotificationSignature(notif);
    const notifId = (notif.id || '').trim();

    // Check if we already have this notification by ID or canonical signature
    const existingId = (notifId && mapById.has(notifId))
      ? notifId
      : (sig && mapBySig.has(sig))
        ? mapBySig.get(sig)!
        : null;

    if (existingId && mapById.has(existingId)) {
      const existing = mapById.get(existingId)!;
      // Merge: if ANY copy was marked as read, it stays read!
      const merged: WallNotification = {
        ...existing,
        ...notif,
        id: existing.id || notif.id,
        read: Boolean(existing.read || notif.read),
        actor_username: notif.actor_username || existing.actor_username,
        actor_alias: notif.actor_alias || existing.actor_alias,
        actor_avatar: notif.actor_avatar || existing.actor_avatar,
        actor_department: notif.actor_department || existing.actor_department,
        comment_text: notif.comment_text || existing.comment_text,
        message_snippet: notif.message_snippet || existing.message_snippet,
        admin_remark: notif.admin_remark || existing.admin_remark,
        created_at: existing.created_at && notif.created_at
          ? (new Date(existing.created_at).getTime() >= new Date(notif.created_at).getTime() ? existing.created_at : notif.created_at)
          : (existing.created_at || notif.created_at || new Date().toISOString()),
      };
      mapById.set(existingId, merged);
      if (sig) mapBySig.set(sig, existingId);
    } else {
      const primaryId = notifId || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const item: WallNotification = { ...notif, id: primaryId, read: Boolean(notif.read) };
      mapById.set(primaryId, item);
      if (sig) mapBySig.set(sig, primaryId);
    }
  }

  // Return sorted newest first
  return Array.from(mapById.values()).sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );
}

let searchTimer: NodeJS.Timeout | null = null;
let unsubscribeMatch: (() => void) | null = null;
let sessionInitialized = false;
let firestoreUnsubs: (() => void)[] = [];
let firestoreNotifUnsub: (() => void) | null = null;
export function getPhilippineDateStr(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    return `${year}-${month}-${day}`;
  } catch {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}

export function mapDbRowToPost(row: any, existingLocal?: FreedomPost): FreedomPost {
  const dbLikedBy: string[] = Array.isArray(row.liked_by_users) ? row.liked_by_users : [];
  const localLikedBy: string[] = existingLocal?.liked_by_users || [];
  const useLikedBy = localLikedBy.length !== dbLikedBy.length ? localLikedBy : dbLikedBy;

  const rawColor = row.color || '#ffc900';
  const parts = rawColor.split('||');
  const dbColor = parts[0];
  const dbStatus = row.status || parts[1] || (row.is_admin ? 'approved' : 'pending');
  let dbProfiles = typeof row.liked_by_profiles === 'object' && row.liked_by_profiles !== null ? row.liked_by_profiles : {};
  try { if (parts[2]) dbProfiles = JSON.parse(parts[2]); } catch (e) {}

  let dbPollOptions = existingLocal?.poll_options || row.poll_options;
  let dbPollQuestion = existingLocal?.poll_question || row.poll_question;
  try {
    if (parts[3]) {
      const parsedPoll = JSON.parse(parts[3]);
      if (parsedPoll.options) dbPollOptions = parsedPoll.options;
      if (parsedPoll.question) dbPollQuestion = parsedPoll.question;
    }
  } catch (e) {}

  let extractedAvatar = existingLocal?.author_avatar || row.author_avatar;
  let extractedBio = existingLocal?.author_bio || row.author_bio;
  try {
    if (parts[4]) {
      const parsedProfile = JSON.parse(parts[4]);
      if (parsedProfile.avatar) extractedAvatar = parsedProfile.avatar;
      if (parsedProfile.bio) extractedBio = parsedProfile.bio;
    }
  } catch (e) {}

  let songTitle = row.song_title || existingLocal?.song_title;
  let songArtist = row.song_artist || existingLocal?.song_artist;
  let songImageUrl = row.song_image_url || existingLocal?.song_image_url;
  let songPreviewUrl = row.song_preview_url || existingLocal?.song_preview_url;
  let songLink = row.song_link || existingLocal?.song_link;
  let dedicatedTo = row.dedicated_to || existingLocal?.dedicated_to;
  try {
    if (parts[5]) {
      const parsedSong = JSON.parse(parts[5]);
      if (parsedSong.title && !songTitle) songTitle = parsedSong.title;
      if (parsedSong.artist && !songArtist) songArtist = parsedSong.artist;
      if (parsedSong.image && !songImageUrl) songImageUrl = parsedSong.image;
      if (parsedSong.preview && !songPreviewUrl) songPreviewUrl = parsedSong.preview;
      if (parsedSong.link && !songLink) songLink = parsedSong.link;
      if (parsedSong.dedicated_to && !dedicatedTo) dedicatedTo = parsedSong.dedicated_to;
    }
  } catch (e) {}

  return {
    id: row.id,
    title: row.title || existingLocal?.title || undefined,
    author_id: row.author_id,
    author_alias: row.author_alias || 'Anon Student',
    department: row.department || 'General',
    author_avatar: extractedAvatar || getAvatarForPseudonym(row.author_alias || 'Anon'),
    author_bio: extractedBio || '',
    message: row.message,
    color: dbColor,
    likes_count: useLikedBy.length,
    liked_by_users: useLikedBy,
    liked_by_profiles: { ...(existingLocal?.liked_by_profiles || {}), ...dbProfiles },
    comments_count: typeof row.comments_count === 'number' ? row.comments_count : existingLocal?.comments_count,
    is_admin: !!row.is_admin,
    is_pinned: !!row.is_pinned,
    pinned_at: row.pinned_at || undefined,
    status: dbStatus,
    created_at: row.created_at,
    image_url: row.image_url || existingLocal?.image_url,
    image_type: row.image_type || existingLocal?.image_type,
    song_title: songTitle,
    song_artist: songArtist,
    song_image_url: songImageUrl,
    song_preview_url: songPreviewUrl,
    song_link: songLink,
    dedicated_to: dedicatedTo,
    poll_question: dbPollQuestion,
    poll_options: dbPollOptions,
  };
}

function persistFreedomWallState(posts: FreedomPost[], myPostIds?: string[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(posts));
      if (myPostIds) {
        localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(myPostIds));
      }
    } catch (e) {}
  }
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'FREEDOM_WALL_UPDATE', posts });
    } catch (e) {}
  }
}

function revertTargetedPosts(
  currentPosts: FreedomPost[],
  prevById: Map<string, FreedomPost>,
  targetIds: Set<string>
): FreedomPost[] {
  const seen = new Set<string>();
  const reverted = currentPosts.map((p) => {
    seen.add(p.id);
    if (targetIds.has(p.id) && prevById.has(p.id)) {
      return prevById.get(p.id)!;
    }
    return p;
  });
  for (const id of targetIds) {
    if (!seen.has(id) && prevById.has(id)) {
      reverted.push(prevById.get(id)!);
    }
  }
  return reverted.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

async function sendModerationRequest(body: Record<string, any>, adminToken: string | null) {
  const res = await fetch('/api/freedom-wall/moderate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'x-admin-token': adminToken } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

function handleModerationAuthFailure(
  status: number,
  setState: (partial: Partial<ChatStoreState>) => void
) {
  if (status === 401) clearAdminToken();
  if (status === 503) setState({ serverAdminConfigured: false });
}

async function syncModerationMutation({
  nextPosts,
  prevPosts,
  targetPostIds,
  nextMyPostIds,
  prevMyPostIds,
  body,
  requireAdmin,
  successMessage,
  getState,
  setState,
}: {
  nextPosts: FreedomPost[];
  prevPosts: FreedomPost[];
  targetPostIds: string[];
  nextMyPostIds?: string[];
  prevMyPostIds?: string[];
  body: Record<string, any>;
  requireAdmin: boolean;
  successMessage: string;
  getState: () => ChatStoreState;
  setState: (partial: Partial<ChatStoreState>) => void;
}) {
  const adminToken = getAdminToken();
  if (requireAdmin && !adminToken) {
    setState({
      actionToast: {
        type: 'error',
        message: '⛔ Admin session required. Please log in again before moderating notes.',
      },
    });
    return;
  }

  const prevById = new Map<string, FreedomPost>();
  targetPostIds.forEach((id) => {
    const match = prevPosts.find((p) => p.id === id);
    if (match) prevById.set(id, match);
  });

  persistFreedomWallState(nextPosts, nextMyPostIds);
  setState({
    freedomPosts: nextPosts,
    ...(nextMyPostIds ? { myPostIds: nextMyPostIds } : {}),
  });

  const rollback = (errorMsg: string, failedIds: string[] = targetPostIds) => {
    const failedSet = new Set(failedIds);
    const revertedPosts = revertTargetedPosts(getState().freedomPosts, prevById, failedSet);
    const currentMyIds = getState().myPostIds || [];
    const restoredMyIds = prevMyPostIds
      ? Array.from(
          new Set([
            ...currentMyIds,
            ...failedIds.filter((id) => prevMyPostIds.includes(id)),
          ])
        )
      : undefined;
    persistFreedomWallState(revertedPosts, restoredMyIds);
    setState({
      freedomPosts: revertedPosts,
      ...(restoredMyIds ? { myPostIds: restoredMyIds } : {}),
      actionToast: { type: 'error', message: errorMsg },
    });
  };

  try {
    const { res, data } = await sendModerationRequest(body, adminToken);
    if (!res.ok || !data?.success) {
      handleModerationAuthFailure(res.status, setState);
      rollback(data?.error || `Failed to save moderation action (HTTP ${res.status}).`);
      return;
    }

    if (Array.isArray(data?.failedIds) && data.failedIds.length > 0) {
      rollback('Some notes could not be approved because they no longer exist.', data.failedIds);
      return;
    }

    setState({
      actionToast: { type: 'announcement', message: successMessage },
    });
  } catch (err: any) {
    rollback(err?.message || 'Network error while saving moderation action.');
  }
}

const queuedApprovals = new Map<string, FreedomPost>();
let approveFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function flushQueuedApprovals(
  getState: () => ChatStoreState,
  setState: (partial: Partial<ChatStoreState>) => void
) {
  if (approveFlushTimer) {
    clearTimeout(approveFlushTimer);
    approveFlushTimer = null;
  }
  if (queuedApprovals.size === 0) return;

  const entries = Array.from(queuedApprovals.entries());
  queuedApprovals.clear();

  const adminToken = getAdminToken();
  const prevById = new Map<string, FreedomPost>(entries);
  const allIds = entries.map(([id]) => id);

  if (!adminToken) {
    const reverted = revertTargetedPosts(getState().freedomPosts, prevById, new Set(allIds));
    persistFreedomWallState(reverted);
    setState({
      freedomPosts: reverted,
      actionToast: {
        type: 'error',
        message: '⛔ Admin session required. Please log in again before moderating notes.',
      },
    });
    return;
  }

  for (let i = 0; i < allIds.length; i += 100) {
    const chunk = allIds.slice(i, i + 100);
    const body =
      chunk.length === 1
        ? { action: 'approve', postId: chunk[0] }
        : { action: 'approve_batch', postIds: chunk };

    try {
      const { res, data } = await sendModerationRequest(body, adminToken);
      if (!res.ok || !data?.success) {
        handleModerationAuthFailure(res.status, setState);
        const reverted = revertTargetedPosts(getState().freedomPosts, prevById, new Set(chunk));
        persistFreedomWallState(reverted);
        setState({
          freedomPosts: reverted,
          actionToast: {
            type: 'error',
            message: data?.error || `Failed to approve note${chunk.length > 1 ? 's' : ''} (HTTP ${res.status}).`,
          },
        });
        continue;
      }

      if (Array.isArray(data?.failedIds) && data.failedIds.length > 0) {
        const reverted = revertTargetedPosts(getState().freedomPosts, prevById, new Set(data.failedIds));
        persistFreedomWallState(reverted);
        setState({
          freedomPosts: reverted,
          actionToast: {
            type: 'error',
            message: `${data.failedIds.length} note(s) could not be approved.`,
          },
        });
        continue;
      }

      setState({
        actionToast: {
          type: 'announcement',
          message:
            chunk.length > 1
              ? `🟢 ${chunk.length} notes approved & published to Freedom Wall!`
              : '🟢 Note approved & published to Freedom Wall!',
        },
      });
    } catch (err: any) {
      const reverted = revertTargetedPosts(getState().freedomPosts, prevById, new Set(chunk));
      persistFreedomWallState(reverted);
      setState({
        freedomPosts: reverted,
        actionToast: {
          type: 'error',
          message: err?.message || 'Network error while saving moderation action.',
        },
      });
    }
  }
}

function applyNotificationRows(
  data: any[],
  get: () => ChatStoreState,
  set: (partial: Partial<ChatStoreState>) => void
) {
  if (!Array.isArray(data)) return;
  const store = get();
  const clearedAtStr = typeof window !== 'undefined' ? localStorage.getItem('capitalk_notifications_cleared_at_v1') : null;
  const clearedAtMs = clearedAtStr ? new Date(clearedAtStr).getTime() : 0;

  const currentWall = store.wallNotifications || [];
  const locallyReadIds = new Set<string>();
  const locallyReadSigs = new Set<string>();

  for (const n of currentWall) {
    if (n.read) {
      if (n.id) locallyReadIds.add(n.id);
      const sig = getCanonicalNotificationSignature(n);
      if (sig) locallyReadSigs.add(sig);
    }
  }

  const unreadToSyncInDb: string[] = [];

  const filteredData = clearedAtMs > 0
    ? data.filter((row) => {
        const rowTime = new Date(row.created_at || 0).getTime();
        if (rowTime <= clearedAtMs && !currentWall.some((n) => n.id === row.id)) {
          return false;
        }
        return true;
      })
    : data;

  const mapped: WallNotification[] = filteredData.map((row) => {
    const sig = getCanonicalNotificationSignature({
      type: row.type || 'comment',
      post_id: row.post_id,
      actor_alias: row.actor_alias,
      actor_username: row.actor_username,
      comment_text: row.comment_text,
      message_snippet: row.message_snippet,
      admin_remark: row.admin_remark,
    });
    const isAlreadyReadLocally = locallyReadIds.has(row.id) || (sig && locallyReadSigs.has(sig));
    const isRead = Boolean(row.read || isAlreadyReadLocally);

    if (isAlreadyReadLocally && !row.read && row.id) {
      unreadToSyncInDb.push(row.id);
    }

    return {
      id: row.id,
      post_id: row.post_id || 'post_db',
      type: row.type || 'comment',
      actor_alias: row.actor_alias || (row.actor_username ? `@${row.actor_username}` : '@Student'),
      actor_username: row.actor_username,
      actor_avatar: row.actor_avatar,
      actor_department: row.actor_department,
      message_snippet: row.message_snippet,
      comment_text: row.comment_text,
      admin_remark: row.admin_remark,
      created_at: row.created_at || new Date().toISOString(),
      read: isRead,
    };
  });

  if (unreadToSyncInDb.length > 0 && db) {
    const batch = writeBatch(db);
    unreadToSyncInDb.slice(0, 50).forEach((id) => {
      batch.update(doc(db!, COLLECTIONS.NOTIFICATIONS, id), { read: true });
    });
    batch.commit().catch(() => {});
  }

  // Process unhandled friend requests
  const friendReqs = filteredData.filter((row) => row.type === 'friend_request' && !row.read);
  if (friendReqs.length > 0 && !store.keptConnection) {
    const existingPending = store.pendingIncomingRequests || [];
    let pendingChanged = false;
    const newPending = [...existingPending];

    friendReqs.forEach((row) => {
      const senderUsername = row.actor_username || row.actor_alias?.replace(/^@/, '') || 'Anonymous';
      const senderId = row.post_id?.replace('fr_', '') || row.id;
      if (!newPending.some((p) => p.sender_username?.toLowerCase() === senderUsername.toLowerCase() || p.sender_id === senderId)) {
        newPending.unshift({
          id: row.id,
          sender_id: senderId,
          sender_username: senderUsername,
          sender_department: row.actor_department || 'General',
          sender_avatar: row.actor_avatar,
          created_at: row.created_at || new Date().toISOString(),
        });
        pendingChanged = true;
      }
    });

    if (pendingChanged) {
      set({ pendingIncomingRequests: newPending, hasNewConnectionNotif: true });
      try {
        localStorage.setItem('capitalk_pending_incoming_v1', JSON.stringify(newPending));
        localStorage.setItem('capitalk_has_new_conn_notif', 'true');
      } catch (e) {}
    }
  }

  // Process friend acceptances
  const friendAccepts = filteredData.filter((row) => row.type === 'friend_accept');
  if (friendAccepts.length > 0) {
    const latestAccept = friendAccepts[0];
    const partnerUsername = latestAccept.actor_username || latestAccept.actor_alias?.replace(/^@/, '') || 'Anonymous';
    const rawPartnerId = latestAccept.post_id?.replace(/^fa_/, '').replace(/^accepted_/, '') || latestAccept.id;
    const pending = store.pendingOutgoingConnection;

    const isMatch = (pending && (
      (pending.target_user_id && rawPartnerId && pending.target_user_id === rawPartnerId) ||
      (pending.target_username && partnerUsername && pending.target_username.toLowerCase() === partnerUsername.toLowerCase())
    )) || !store.keptConnection;

    if (isMatch && (!store.keptConnection || store.keptConnection.username.toLowerCase() === partnerUsername.toLowerCase() || store.pendingOutgoingConnection)) {
      const newConn: KeptConnection = {
        id: 'kc_' + Date.now(),
        user_id: rawPartnerId,
        username: partnerUsername,
        department: latestAccept.actor_department || pending?.target_department || 'General',
        avatar_url: latestAccept.actor_avatar || pending?.target_avatar,
        added_at: latestAccept.created_at || new Date().toISOString(),
        last_chat_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      };

      set({
        keptConnection: newConn,
        pendingOutgoingConnection: null,
        hasNewConnectionNotif: true,
        isKeptPartnerOnline: true,
        keptPartnerLastSeen: Date.now(),
      });

      try {
        localStorage.setItem('capitalk_kept_connection_v1', JSON.stringify(newConn));
        localStorage.removeItem('capitalk_pending_outgoing_v1');
        localStorage.setItem('capitalk_has_new_conn_notif', 'true');
      } catch (e) {}
    }
  }

  const merged = deduplicateNotificationsList([...store.wallNotifications, ...mapped]);
  set({ wallNotifications: merged });
  try {
    localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify(merged));
  } catch (e) {}
}

export const useChatStore = create<ChatStoreState>()(
  persist(
    (set, get) => ({
      // existing state fields ...
      // ... (no change to previous lines up to here)
      // Clear all demo data (freedom posts, localStorage)
      clearAllDemoData: () => {
        // Reset state arrays
        set({ freedomPosts: [] });
        // Remove from localStorage
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('capitalk_freedom_wall_v1');
            // Remove any comment entries
            Object.keys(localStorage).forEach((key) => {
              if (key.startsWith('capitalk_comments_')) {
                localStorage.removeItem(key);
              }
            });
          } catch (e) {}
        }
      },

      currentUser: typeof window !== 'undefined'
        ? (() => {
            try {
              purgeLegacyAdminKeys();
              const hasAdminToken = Boolean(getAdminToken());
              const standalone = localStorage.getItem('capitalk_current_user_profile_v1');
              if (standalone) {
                const user = JSON.parse(standalone);
                if (user && !hasAdminToken && user.is_admin) user.is_admin = false;
                return user;
              }
              const zustandRaw = localStorage.getItem('capitalk-storage');
              if (zustandRaw) {
                const parsed = JSON.parse(zustandRaw);
                if (parsed.state?.currentUser) {
                  const user = parsed.state.currentUser;
                  if (user && !hasAdminToken && user.is_admin) user.is_admin = false;
                  return user;
                }
              }
            } catch (e) {}
            return null;
          })()
        : null,
      setCurrentUser: (user: UserProfile | null) => {
        if (typeof window !== 'undefined') {
          try {
            if (user) {
              localStorage.setItem('capitalk_current_user_profile_v1', JSON.stringify(user));
              localStorage.setItem('capitalk_user_pseudonym', user.username);
              localStorage.setItem('capitalk_user_id', user.id);
            } else {
              localStorage.removeItem('capitalk_current_user_profile_v1');
            }
          } catch (e) {}
        }
        set({ currentUser: user });
      },

      streakCount: typeof window !== 'undefined'
        ? parseInt(localStorage.getItem('capitalk_streak_count_v2') || '1', 10)
        : 1,
      lastStreakDate: typeof window !== 'undefined'
        ? localStorage.getItem('capitalk_streak_last_date_v2')
        : null,
      isStreakTriggeredToday: typeof window !== 'undefined'
        ? (() => {
            const todayStr = getPhilippineDateStr();
            return localStorage.getItem('capitalk_streak_last_date_v2') === todayStr;
          })()
        : false,
      showStreakCelebrationModal: false,
      setShowStreakCelebrationModal: (show: boolean) => set({ showStreakCelebrationModal: show }),

      checkAndTriggerStreak: (forceShowModal = false) => {
        if (typeof window === 'undefined') return { streakCount: 1, isNewTrigger: false };

        const todayStr = getPhilippineDateStr();
        const yesterdayStr = getPhilippineDateStr(new Date(Date.now() - 24 * 60 * 60 * 1000));

        const storedDate = localStorage.getItem('capitalk_streak_last_date_v2');
        const storedCount = parseInt(localStorage.getItem('capitalk_streak_count_v2') || '0', 10);

        if (storedDate === todayStr) {
          set({
            streakCount: storedCount > 0 ? storedCount : 1,
            lastStreakDate: todayStr,
            isStreakTriggeredToday: true,
            showStreakCelebrationModal: forceShowModal ? true : get().showStreakCelebrationModal,
          });
          return { streakCount: storedCount > 0 ? storedCount : 1, isNewTrigger: false };
        }

        let newCount = 1;
        if (storedDate === yesterdayStr) {
          newCount = (storedCount > 0 ? storedCount : 1) + 1;
        } else {
          newCount = 1;
        }

        try {
          localStorage.setItem('capitalk_streak_last_date_v2', todayStr);
          localStorage.setItem('capitalk_streak_count_v2', String(newCount));
        } catch (e) {}

        set({
          streakCount: newCount,
          lastStreakDate: todayStr,
          isStreakTriggeredToday: true,
          showStreakCelebrationModal: true,
        });

        return { streakCount: newCount, isNewTrigger: true };
      },

      recentPartnerIds: typeof window !== 'undefined'
        ? (() => {
            try {
              const raw = localStorage.getItem('capitalk_recent_partners_v1');
              if (raw) {
                const list: any[] = JSON.parse(raw);
                return list
                  .map((p) => (typeof p === 'string' ? p : p?.partnerId))
                  .filter(Boolean);
              }
            } catch (e) {}
            return [];
          })()
        : [],
      addRecentPartner: (partnerId: string) => {
        if (!partnerId || partnerId.startsWith('bot_')) return;
        const now = Date.now();
        let existingItems: { partnerId: string; timestamp: number }[] = [];
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('capitalk_recent_partners_v1');
            if (raw) {
              const parsed = JSON.parse(raw);
              existingItems = (Array.isArray(parsed) ? parsed : [])
                .map((p: any) => (typeof p === 'string' ? { partnerId: p, timestamp: now } : p))
                .filter((p: any) => p && p.partnerId);
            }
          } catch (e) {}
        }
        // Persist skipped partner across sessions (no 3-minute expiry)
        existingItems = existingItems.filter((p) => p.partnerId !== partnerId);
        existingItems.unshift({ partnerId, timestamp: now });
        existingItems = existingItems.slice(0, 500);
        const updatedIds = existingItems.map((p) => p.partnerId);
        set({ recentPartnerIds: updatedIds });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_recent_partners_v1', JSON.stringify(existingItems));
          } catch (e) {}
        }

        // Persist skipped partner to Firestore `users` document so skipping survives reloads/devices
        const curUser = get().currentUser;
        if (isFirebaseConfigured && db && curUser?.id) {
          setDoc(
            doc(db, COLLECTIONS.USERS, curUser.id),
            {
              id: curUser.id,
              skipped_partner_ids: arrayUnion(partnerId),
              updated_at: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }
      },

      themeMode: typeof window !== 'undefined'
        ? (() => {
            try {
              const standalone = localStorage.getItem('capitalk_theme');
              if (standalone !== null) {
                const mode = standalone === '1' ? 1 : 0;
                if (mode === 1) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.setAttribute('data-theme', 'dark');
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.setAttribute('data-theme', 'light');
                }
                return mode;
              }
              const zustandRaw = localStorage.getItem('capitalk-storage');
              if (zustandRaw) {
                const parsed = JSON.parse(zustandRaw);
                if (typeof parsed?.state?.themeMode === 'number') {
                  const mode = parsed.state.themeMode === 1 ? 1 : 0;
                  if (mode === 1) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.setAttribute('data-theme', 'dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.setAttribute('data-theme', 'light');
                  }
                  return mode;
                }
              }
            } catch (e) {}
            document.documentElement.classList.remove('dark');
            document.documentElement.setAttribute('data-theme', 'light');
            return 0;
          })()
        : 0,
      toggleThemeMode: (event?: React.MouseEvent | React.TouchEvent | any) => {
        const next = (get().themeMode ^ 1) as 0 | 1;
        const applyTheme = () => {
          set({ themeMode: next });
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('capitalk_theme', String(next));
              if (next === 1) {
                document.documentElement.classList.add('dark');
                document.documentElement.setAttribute('data-theme', 'dark');
              } else {
                document.documentElement.classList.remove('dark');
                document.documentElement.setAttribute('data-theme', 'light');
              }
            } catch (e) {}
          }
        };

        if (typeof window !== 'undefined' && typeof (document as any).startViewTransition === 'function') {
          let x = window.innerWidth / 2;
          let y = 0;

          if (event) {
            if (typeof event.clientX === 'number' && (event.clientX !== 0 || event.clientY !== 0)) {
              x = event.clientX;
              y = event.clientY;
            } else if (event.touches && event.touches[0]) {
              x = event.touches[0].clientX;
              y = event.touches[0].clientY;
            } else if (event.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function') {
              const rect = event.currentTarget.getBoundingClientRect();
              x = rect.left + rect.width / 2;
              y = rect.top + rect.height / 2;
            }
          }

          const endRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );

          try {
            const transition = (document as any).startViewTransition(() => {
              applyTheme();
            });

            if (transition && transition.ready) {
              transition.ready.then(() => {
                document.documentElement.animate(
                  {
                    clipPath: [
                      `circle(0px at ${x}px ${y}px)`,
                      `circle(${endRadius}px at ${x}px ${y}px)`,
                    ],
                  },
                  {
                    duration: 550,
                    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                    pseudoElement: '::view-transition-new(root)',
                  }
                );
              }).catch(() => {});
            }
          } catch (err) {
            applyTheme();
          }
        } else {
          applyTheme();
        }
      },

      isMatchTransitioning: false,
      setIsMatchTransitioning: (isMatchTransitioning: boolean) => set({ isMatchTransitioning }),

      hasNewConnectionNotif: typeof window !== 'undefined' ? localStorage.getItem('capitalk_has_new_conn_notif') === 'true' : false,
      setHasNewConnectionNotif: (hasNotif: boolean) => {
        set({ hasNewConnectionNotif: hasNotif });
        if (typeof window !== 'undefined') {
          if (hasNotif) {
            try { localStorage.setItem('capitalk_has_new_conn_notif', 'true'); } catch (e) {}
          } else {
            try { localStorage.removeItem('capitalk_has_new_conn_notif'); } catch (e) {}
          }
        }
      },

      keptConnection: typeof window !== 'undefined'
        ? (() => {
            try {
              const standalone = localStorage.getItem('capitalk_kept_connection_v1');
              if (standalone) return JSON.parse(standalone);
              const zustandRaw = localStorage.getItem('capitalk-storage');
              if (zustandRaw) {
                const parsed = JSON.parse(zustandRaw);
                if (parsed.state?.keptConnection) return parsed.state.keptConnection;
              }
            } catch (e) {}
            return null;
          })()
        : null,
      isKeptPartnerOnline: false,
      keptPartnerLastSeen: null,

      sendGlobalPresenceHeartbeat: () => {
        const store = get();
        let currentUser = store.currentUser;
        if (!currentUser && typeof window !== 'undefined') {
          try {
            const rawUser = localStorage.getItem('capitalk_current_user_profile_v1');
            if (rawUser) currentUser = JSON.parse(rawUser);
            else {
              const uid = localStorage.getItem('capitalk_user_id');
              const uname = localStorage.getItem('capitalk_user_pseudonym');
              if (uid && uname) {
                currentUser = { id: uid, username: uname, department: 'College of Arts and Sciences', status: 'online' };
              }
            }
          } catch (e) {}
        }
        if (!currentUser) return;

        const payload = {
          type: 'USER_PRESENCE_HEARTBEAT',
          userId: currentUser.id,
          username: currentUser.username,
          timestamp: Date.now(),
        };

        if (broadcastChannel) {
          try { broadcastChannel.postMessage(payload); } catch (e) {}
        }
        broadcastGlobalRealtime('user_presence_heartbeat', payload);
        matchmakingEngine.send(payload);
      },

      queryPartnerPresence: () => {
        const store = get();
        let currentUser = store.currentUser;
        const kept = store.keptConnection;
        if (!currentUser && typeof window !== 'undefined') {
          try {
            const rawUser = localStorage.getItem('capitalk_current_user_profile_v1');
            if (rawUser) currentUser = JSON.parse(rawUser);
          } catch (e) {}
        }
        if (!currentUser || !kept) return;

        const payload = {
          type: 'USER_PRESENCE_QUERY',
          targetUserId: kept.user_id,
          targetUsername: kept.username,
          senderId: currentUser.id,
          senderUsername: currentUser.username,
          timestamp: Date.now(),
        };

        if (broadcastChannel) {
          try { broadcastChannel.postMessage(payload); } catch (e) {}
        }
        broadcastGlobalRealtime('user_presence_query', payload);
        matchmakingEngine.send(payload);
      },

      pendingIncomingRequests: typeof window !== 'undefined'
        ? (() => {
            try {
              const raw = localStorage.getItem('capitalk_pending_incoming_v1');
              return raw ? JSON.parse(raw) : [];
            } catch {
              return [];
            }
          })()
        : [],
      pendingOutgoingConnection: typeof window !== 'undefined'
        ? (() => {
            try {
              const raw = localStorage.getItem('capitalk_pending_outgoing_v1');
              return raw ? JSON.parse(raw) : null;
            } catch {
              return null;
            }
          })()
        : null,

      sendFriendRequest: (partnerProfile: UserProfile) => {
        const store = get();
        const currentUser = store.currentUser;
        if (!currentUser) return { success: false, message: 'You must be logged in to send friend requests' };

        const currentKept = store.keptConnection;
        if (currentKept && currentKept.user_id !== partnerProfile.id) {
          return {
            success: false,
            message: `You already have @${currentKept.username} saved. You can only keep 1 friend at a time!`,
          };
        }

        const outgoingReq: PendingOutgoingConnection = {
          target_user_id: partnerProfile.id,
          target_username: partnerProfile.username,
          target_department: partnerProfile.department,
          target_avatar: partnerProfile.avatar_url || getAvatarForPseudonym(partnerProfile.username),
          created_at: new Date().toISOString(),
        };

        set({
          pendingOutgoingConnection: outgoingReq,
          actionToast: {
            type: 'info',
            message: `Friend request sent to @${partnerProfile.username}!`,
          },
        });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_pending_outgoing_v1', JSON.stringify(outgoingReq));
          } catch (e) {}
        }

        const payload = {
          type: 'FRIEND_REQUEST_INCOMING',
          sender: currentUser,
          targetUserId: partnerProfile.id,
          targetUsername: partnerProfile.username,
          timestamp: Date.now(),
        };

        if (broadcastChannel) {
          try { broadcastChannel.postMessage(payload); } catch (e) {}
        }
        broadcastGlobalRealtime('friend_request_incoming', payload);
        matchmakingEngine.send(payload);

        if (db && isFirebaseConfigured) {
          try {
            const notifId = 'notif_fr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
            setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notifId), {
              id: notifId,
              target_user_id: partnerProfile.id,
              target_keys: buildNotificationTargetKeys(partnerProfile.id, partnerProfile.username),
              post_id: 'fr_' + currentUser.id,
              type: 'friend_request',
              actor_alias: `@${currentUser.username}`,
              actor_username: currentUser.username,
              actor_department: currentUser.department,
              actor_avatar: currentUser.avatar_url || getAvatarForPseudonym(currentUser.username),
              message_snippet: 'Sent you a friend request.',
              read: false,
              created_at: new Date().toISOString(),
            }).catch(() => {});
          } catch (e) {}
        }

        try {
          const ws = (window as any).__capitalk_ws;
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload));
          }
        } catch (e) {}

        try {
          roomManager.sendFriendAddSignal(currentUser);
        } catch (e) {}

        return {
          success: true,
          message: `Friend request sent to @${partnerProfile.username}.`,
        };
      },

      keepPartner: (partnerProfile: UserProfile, isReciprocal = false) => {
        const current = get().keptConnection;
        if (current && current.user_id !== partnerProfile.id) {
          return {
            success: false,
            message: `You already have @${current.username} saved. You can only keep 1 person at a time!`,
          };
        }

        const newConn: KeptConnection = {
          id: 'kc_' + Date.now(),
          user_id: partnerProfile.id,
          username: partnerProfile.username,
          department: partnerProfile.department,
          avatar_url: partnerProfile.avatar_url,
          bio: partnerProfile.bio,
          added_at: new Date().toISOString(),
          last_chat_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        };

        set({
          keptConnection: newConn,
          pendingOutgoingConnection: null,
          hasNewConnectionNotif: true,
          isKeptPartnerOnline: true,
          keptPartnerLastSeen: Date.now(),
          actionToast: {
            type: 'info',
            message: isReciprocal
              ? `✨ @${partnerProfile.username} added you as a friend!`
              : `✨ Connected with @${partnerProfile.username}!`,
          },
        });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_kept_connection_v1', JSON.stringify(newConn));
            localStorage.removeItem('capitalk_pending_outgoing_v1');
            localStorage.setItem('capitalk_has_new_conn_notif', 'true');
          } catch (e) {}
        }

        if (isReciprocal) {
          get().addWallNotification({
            post_id: 'conn_' + Date.now(),
            type: 'friend_add',
            actor_alias: `@${partnerProfile.username}`,
            actor_username: partnerProfile.username,
            actor_avatar: partnerProfile.avatar_url || getAvatarForPseudonym(partnerProfile.username),
            actor_department: partnerProfile.department,
            message_snippet: `✨ @${partnerProfile.username} added you as a friend!`,
          });
        }

        // Broadcast to partner if this is the originating action
        if (!isReciprocal) {
          const currentUser = get().currentUser;
          if (currentUser) {
            const syncPayload = {
              type: 'CONNECTION_ADDED_TWO_WAY',
              sender: currentUser,
              targetUserId: partnerProfile.id,
              targetUsername: partnerProfile.username,
              timestamp: Date.now(),
            };

            if (broadcastChannel) {
              try { broadcastChannel.postMessage(syncPayload); } catch (e) {}
            }
            broadcastGlobalRealtime('connection_added_two_way', syncPayload);
            matchmakingEngine.send(syncPayload);

            try {
              roomManager.sendFriendAddSignal(currentUser);
            } catch (e) {}
          }
        }

        return {
          success: true,
          message: `Connected with @${partnerProfile.username}.`,
        };
      },

      acceptPendingRequest: (requestId: string) => {
        const store = get();
        const req = store.pendingIncomingRequests.find((r) => r.id === requestId);
        if (!req) return;

        const currentFriend = store.keptConnection;
        const currentUser = store.currentUser;

        // 1. If currently have a friend, unfriend them first and notify them
        if (currentFriend && currentUser && currentFriend.user_id !== req.sender_id) {
          const unfriendPayload = {
            type: 'CONNECTION_REMOVED_TWO_WAY',
            senderId: currentUser.id,
            senderUsername: currentUser.username,
            senderAvatar: currentUser.avatar_url,
            senderDept: currentUser.department,
            targetUserId: currentFriend.user_id,
            targetUsername: currentFriend.username,
            timestamp: Date.now(),
          };
          if (broadcastChannel) {
            try { broadcastChannel.postMessage(unfriendPayload); } catch (e) {}
          }
          broadcastGlobalRealtime('connection_removed_two_way', unfriendPayload);
          matchmakingEngine.send(unfriendPayload);
        }

        // 2. Set new friend
        const newConn: KeptConnection = {
          id: 'kc_' + Date.now(),
          user_id: req.sender_id,
          username: req.sender_username,
          department: req.sender_department,
          avatar_url: req.sender_avatar,
          bio: req.sender_bio,
          added_at: new Date().toISOString(),
          last_chat_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        };

        const updatedPending = store.pendingIncomingRequests.filter((r) => r.id !== requestId);

        set({
          keptConnection: newConn,
          pendingIncomingRequests: updatedPending,
          hasNewConnectionNotif: false,
          isKeptPartnerOnline: true,
          keptPartnerLastSeen: Date.now(),
          actionToast: {
            type: 'info',
            message: `✨ Connected with @${req.sender_username}!`,
          },
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_kept_connection_v1', JSON.stringify(newConn));
            localStorage.setItem('capitalk_pending_incoming_v1', JSON.stringify(updatedPending));
            localStorage.removeItem('capitalk_has_new_conn_notif');
          } catch (e) {}
        }

        // 3. Broadcast FRIEND_REQUEST_ACCEPTED & CONNECTION_ACCEPTED_TWO_WAY to requester
        if (currentUser) {
          const acceptPayload = {
            type: 'FRIEND_REQUEST_ACCEPTED',
            sender: currentUser,
            targetUserId: req.sender_id,
            targetUsername: req.sender_username,
            timestamp: Date.now(),
          };

          if (broadcastChannel) {
            try { broadcastChannel.postMessage(acceptPayload); } catch (e) {}
          }
          broadcastGlobalRealtime('friend_request_accepted', acceptPayload);
          broadcastGlobalRealtime('connection_accepted_two_way', acceptPayload);
          matchmakingEngine.send(acceptPayload);
          matchmakingEngine.send({ ...acceptPayload, type: 'CONNECTION_ACCEPTED_TWO_WAY' });

          if (db && isFirebaseConfigured) {
            try {
              const notifId = 'notif_fa_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
              setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notifId), {
                id: notifId,
                target_user_id: req.sender_id,
                target_keys: buildNotificationTargetKeys(req.sender_id, req.sender_username),
                post_id: 'fa_' + currentUser.id,
                type: 'friend_accept',
                actor_alias: `@${currentUser.username}`,
                actor_username: currentUser.username,
                actor_department: currentUser.department,
                actor_avatar: currentUser.avatar_url || getAvatarForPseudonym(currentUser.username),
                message_snippet: 'Accepted your friend request! You can now send direct messages.',
                read: false,
                created_at: new Date().toISOString(),
              }).catch(() => {});
            } catch (e) {}
          }
          try {
            const ws = (window as any).__capitalk_ws;
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify(acceptPayload));
            }
          } catch (e) {}
        }
        
        store.sendGlobalPresenceHeartbeat();
        store.queryPartnerPresence();
      },

      declinePendingRequest: (requestId: string) => {
        const store = get();
        const req = store.pendingIncomingRequests.find((r) => r.id === requestId);
        const updated = store.pendingIncomingRequests.filter((r) => r.id !== requestId);
        set({
          pendingIncomingRequests: updated,
          actionToast: {
            type: 'info',
            message: req ? `Declined request from @${req.sender_username}.` : 'Request declined.',
          },
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_pending_incoming_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        if (req && store.currentUser) {
          const declinePayload = {
            type: 'FRIEND_REQUEST_DECLINED',
            senderId: store.currentUser.id,
            senderUsername: store.currentUser.username,
            targetUserId: req.sender_id,
            targetUsername: req.sender_username,
            timestamp: Date.now(),
          };
          if (broadcastChannel) {
            try { broadcastChannel.postMessage(declinePayload); } catch (e) {}
          }
          broadcastGlobalRealtime('friend_request_declined', declinePayload);
          matchmakingEngine.send(declinePayload);
          matchmakingEngine.send({ ...declinePayload, type: 'CONNECTION_DECLINED_TWO_WAY' });

          try {
            const ws = (window as any).__capitalk_ws;
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify(declinePayload));
            }
          } catch (e) {}
        }
      },

      cancelPendingOutgoingConnection: () => {
        const store = get();
        const outgoing = store.pendingOutgoingConnection;
        set({
          pendingOutgoingConnection: null,
          actionToast: {
            type: 'info',
            message: 'Cancelled pending friend request.',
          },
        });
        if (typeof window !== 'undefined') {
          try { localStorage.removeItem('capitalk_pending_outgoing_v1'); } catch (e) {}
        }

        if (outgoing && store.currentUser) {
          const cancelPayload = {
            type: 'CONNECTION_CANCELLED_TWO_WAY',
            senderId: store.currentUser.id,
            senderUsername: store.currentUser.username,
            targetUserId: outgoing.target_user_id,
            targetUsername: outgoing.target_username,
            timestamp: Date.now(),
          };
          if (broadcastChannel) {
            try { broadcastChannel.postMessage(cancelPayload); } catch (e) {}
          }
          broadcastGlobalRealtime('friend_request_cancelled', cancelPayload);
          broadcastGlobalRealtime('connection_cancelled_two_way', cancelPayload);
          matchmakingEngine.send(cancelPayload);
          matchmakingEngine.send({ ...cancelPayload, type: 'FRIEND_REQUEST_CANCELLED' });
        }
      },

      removeKeptConnection: () => {
        const current = get().keptConnection;
        const currentUser = get().currentUser;
        set({
          keptConnection: null,
          hasNewConnectionNotif: false,
          actionToast: {
            type: 'info',
            message: '🗑️ Connection removed from your list.',
          },
        });
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('capitalk_kept_connection_v1');
            localStorage.removeItem('capitalk_has_new_conn_notif');
          } catch (e) {}
        }

        if (current && currentUser) {
          const removePayload = {
            type: 'CONNECTION_REMOVED_TWO_WAY',
            senderId: currentUser.id,
            senderUsername: currentUser.username,
            senderAvatar: currentUser.avatar_url || getAvatarForPseudonym(currentUser.username),
            senderDept: currentUser.department,
            targetUserId: current.user_id,
            targetUsername: current.username,
            timestamp: Date.now(),
          };

          if (broadcastChannel) {
            try {
              broadcastChannel.postMessage(removePayload);
            } catch (e) {}
          }
          broadcastGlobalRealtime('connection_removed_two_way', removePayload);
          matchmakingEngine.send(removePayload);
        }
      },

      viewState: 'landing',
      viewHistory: [],
      setViewState: (view: ViewState, pushHistory = true) => {
        const current = get().viewState;
        if (current === view) return;
        const currentHistory = get().viewHistory || [];
        const updatedHistory = pushHistory ? [...currentHistory.slice(-19), current] : currentHistory;
        set({ viewState: view, viewHistory: updatedHistory });

        if (pushHistory && typeof window !== 'undefined') {
          try {
            window.history.pushState({ viewState: view, historyIndex: updatedHistory.length }, '', window.location.pathname);
          } catch (e) {}
        }
      },
      popViewHistory: () => {
        const history = get().viewHistory || [];
        if (history.length > 0) {
          set({ viewHistory: history.slice(0, -1) });
        }
      },
      goBack: () => {
        const { viewHistory, viewState } = get();
        if (viewHistory && viewHistory.length > 0) {
          const prevView = viewHistory[viewHistory.length - 1];
          const updatedHistory = viewHistory.slice(0, -1);
          set({ viewState: prevView, viewHistory: updatedHistory });
          if (typeof window !== 'undefined') {
            try {
              window.history.replaceState({ viewState: prevView, historyIndex: updatedHistory.length }, '', window.location.pathname);
            } catch (e) {}
          }
        } else {
          if (viewState !== 'landing') {
            set({ viewState: 'landing', viewHistory: [] });
            if (typeof window !== 'undefined') {
              try {
                window.history.replaceState({ viewState: 'landing', historyIndex: 0 }, '', window.location.pathname);
              } catch (e) {}
            }
          }
        }
      },

      wallNotifications: typeof window !== 'undefined'
        ? (() => {
            try {
              const stored = localStorage.getItem('capitalk_wall_notifications_v2');
              if (stored) {
                const parsed = JSON.parse(stored);
                const deduped = deduplicateNotificationsList(parsed);
                try {
                  localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify(deduped));
                } catch (e) {}
                return deduped;
              }
              return DEMO_WALL_NOTIFICATIONS;
            } catch (e) {
              return DEMO_WALL_NOTIFICATIONS;
            }
          })()
        : DEMO_WALL_NOTIFICATIONS,

      targetPostId: null,
      setTargetPostId: (id: string | null) => set({ targetPostId: id }),

      myPostIds: typeof window !== 'undefined'
        ? (() => {
            try {
              const stored = localStorage.getItem('capitalk_my_post_ids_v1');
              return stored ? JSON.parse(stored) : ['post_1'];
            } catch (e) {
              return ['post_1'];
            }
          })()
        : ['post_1'],

      myPseudonyms: typeof window !== 'undefined'
        ? (() => {
            try {
              const stored = localStorage.getItem('capitalk_my_pseudonyms_v1');
              const list: string[] = stored ? JSON.parse(stored) : [];
              const current = localStorage.getItem('capitalk_user_pseudonym');
              if (current && !list.some((p) => p.toLowerCase() === current.toLowerCase())) {
                list.push(current);
              }
              return list;
            } catch (e) {
              return [];
            }
          })()
        : [],

      addPseudonym: (pseudonym: string) => {
        const clean = pseudonym.replace(/^@/, '').trim();
        if (!clean || clean.toLowerCase() === 'anon' || clean.toLowerCase() === 'anon student') return;
        const current = get().myPseudonyms || [];
        if (!current.some((p) => p.toLowerCase() === clean.toLowerCase())) {
          const updated = [...current, clean];
          set({ myPseudonyms: updated });
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('capitalk_my_pseudonyms_v1', JSON.stringify(updated));
            } catch (e) {}
          }
          if (broadcastChannel) {
            try {
              broadcastChannel.postMessage({ type: 'MY_PSEUDONYMS_UPDATE', pseudonyms: updated });
            } catch (e) {}
          }
        }
      },

      addWallNotification: (notifData) => {
        const sig = getCanonicalNotificationSignature(notifData);
        const now = Date.now();

        // 1. In-memory debounce window check (10 seconds debounce for identical action)
        const lastTime = recentNotifTimestamps.get(sig);
        if (lastTime && (now - lastTime < 10000)) {
          return;
        }
        recentNotifTimestamps.set(sig, now);

        // 2. Check if identical notification already exists in recent state
        const existing = get().wallNotifications || [];
        const isDuplicateInState = existing.some((n) => {
          if (n.type !== notifData.type) return false;
          const existingSig = getCanonicalNotificationSignature(n);
          if (existingSig === sig) {
            const age = now - new Date(n.created_at).getTime();
            return age < 30000 || !n.read;
          }
          return false;
        });

        if (isDuplicateInState) {
          return;
        }

        const newNotif: WallNotification = {
          id: 'notif_' + now + '_' + Math.random().toString(36).substring(2, 6),
          post_id: notifData.post_id,
          type: notifData.type,
          actor_alias: notifData.actor_alias,
          actor_username: notifData.actor_username,
          actor_department: notifData.actor_department,
          actor_avatar: notifData.actor_avatar,
          message_snippet: notifData.message_snippet,
          comment_text: notifData.comment_text,
          admin_remark: notifData.admin_remark,
          created_at: new Date().toISOString(),
          read: false,
        };

        const updated = deduplicateNotificationsList([newNotif, ...existing]);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify(updated));
          } catch (e) {}
        }
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'WALL_NOTIFICATIONS_UPDATE', notifications: updated });
          } catch (e) {}
        }
        if (db && isFirebaseConfigured) {
          try {
            const user = get().currentUser;
            const currentUserId = user ? user.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || 'anon' : 'anon');
            setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, newNotif.id), {
              id: newNotif.id,
              target_user_id: currentUserId,
              target_keys: buildNotificationTargetKeys(currentUserId, user?.username),
              post_id: newNotif.post_id,
              type: newNotif.type,
              actor_alias: newNotif.actor_alias,
              actor_username: newNotif.actor_username || null,
              actor_avatar: newNotif.actor_avatar || null,
              actor_department: newNotif.actor_department || null,
              message_snippet: newNotif.message_snippet,
              comment_text: newNotif.comment_text || null,
              admin_remark: newNotif.admin_remark || null,
              read: newNotif.read,
              created_at: newNotif.created_at,
            }).catch(() => {});
          } catch (e) {}
        }

        set({ wallNotifications: updated });
      },

      fetchAdminDashboardData: async () => {
        if (typeof window === 'undefined') return;
        const token = getAdminToken();
        if (!token) return;
        try {
          const res = await fetch('/api/admin/dashboard', {
            headers: { 'x-admin-token': token },
          });
          if (!res.ok) return;
          const data = await res.json();
          if (data.success) {
            const updates: Partial<ChatStoreState> = {
              serverAdminConfigured: data.adminConfigured !== false,
              ...(typeof data.requireNoteApproval === 'boolean' ? { requireNoteApproval: data.requireNoteApproval } : {}),
            };
            if (Array.isArray(data.reports)) {
              updates.reports = data.reports;
              try { localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(data.reports)); } catch (e) {}
            }
            if (Array.isArray(data.feedback)) {
              updates.feedbackList = data.feedback;
              try { localStorage.setItem('capitalk_feedback_v1', JSON.stringify(data.feedback)); } catch (e) {}
            }
            if (Array.isArray(data.bannedUsers)) {
              const dbBans = data.bannedUsers.flatMap((b: any) => [b.user_id, b.device_id, b.ip_address, b.username]).filter(Boolean);
              updates.bannedUserIds = dbBans;
              try { localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(dbBans)); } catch (e) {}
            }
            set(updates);
          }
        } catch (e) {}
      },

      fetchFreedomWallSettings: async () => {
        if (typeof window === 'undefined') return;
        let resolvedActiveCount: number | null = null;
        try {
          const res = await fetch('/api/freedom-wall/post', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json().catch(() => null);
            if (data && typeof data.requireNoteApproval === 'boolean') {
              set({ requireNoteApproval: data.requireNoteApproval });
            }
            if (data && typeof data.activeNotesCount === 'number' && Number.isFinite(data.activeNotesCount)) {
              resolvedActiveCount = data.activeNotesCount;
            }
          }
        } catch (e) {}

        if (resolvedActiveCount === null && db && isFirebaseConfigured) {
          try {
            const snap = await getCountFromServer(
              query(collection(db, COLLECTIONS.FREEDOM_POSTS), where('status', '==', 'approved'))
            );
            resolvedActiveCount = snap.data().count;
          } catch (e) {}
        }

        if (typeof resolvedActiveCount === 'number' && resolvedActiveCount >= 0) {
          set({ totalActiveFreedomPostsCount: resolvedActiveCount });
        }
      },

      setRequireNoteApproval: async (enabled: boolean) => {
        if (typeof window === 'undefined') return;
        const token = getAdminToken();
        if (!token) {
          set({
            actionToast: {
              type: 'error',
              message: '⛔ Admin session required. Please log in again before updating Freedom Wall settings.',
            },
          });
          return;
        }

        const prev = get().requireNoteApproval;
        set({ requireNoteApproval: enabled });

        try {
          const res = await fetch('/api/admin/dashboard', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-token': token,
            },
            body: JSON.stringify({ action: 'set_note_approval', requireNoteApproval: enabled }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.success) {
            if (res.status === 401) {
              clearAdminToken();
            }
            if (res.status === 503) {
              set({ serverAdminConfigured: false });
            }
            set({
              requireNoteApproval: prev,
              actionToast: {
                type: 'error',
                message: data?.error || `Failed to update note approval setting (HTTP ${res.status}).`,
              },
            });
            return;
          }

          if (broadcastChannel) {
            try {
              broadcastChannel.postMessage({ type: 'FREEDOM_WALL_SETTINGS_UPDATE', requireNoteApproval: enabled });
            } catch (e) {}
          }

          set({
            requireNoteApproval: enabled,
            actionToast: {
              type: 'announcement',
              message: enabled
                ? '🛡️ Note approval enabled — student notes now require admin approval.'
                : '⚡ Note approval disabled — student notes now publish automatically.',
            },
          });
        } catch (err: any) {
          set({
            requireNoteApproval: prev,
            actionToast: {
              type: 'error',
              message: err?.message || 'Network error while updating note approval setting.',
            },
          });
        }
      },

      fetchNotifications: async () => {
        if (!db || !isFirebaseConfigured) return;
        try {
          const store = get();
          const myUser = store.currentUser;
          const myId = (myUser?.id || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim();
          const myName = (myUser?.username || (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') : '') || '').trim().replace(/^@/, '');

          if (!myId && !myName) return;

          const lookupKey = (myId || myName).toLowerCase();
          const notifQ = query(
            collection(db, COLLECTIONS.NOTIFICATIONS),
            where('target_keys', 'array-contains', lookupKey),
            orderBy('created_at', 'desc'),
            limit(30)
          );
          const snap = await getDocs(notifQ);
          const data = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
          applyNotificationRows(data, get, set);
        } catch (e) {}
      },

      markWallNotificationsAsRead: () => {
        const current = get().wallNotifications || [];
        const unreadIds = current.filter((n) => !n.read).map((n) => n.id).filter(Boolean);
        const updated = current.map((n) => ({ ...n, read: true }));

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify(updated));
          } catch (e) {}
        }
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'WALL_NOTIFICATIONS_UPDATE', notifications: updated });
          } catch (e) {}
        }
        set({ wallNotifications: updated });

        if (db && isFirebaseConfigured && unreadIds.length > 0) {
          try {
            const batch = writeBatch(db);
            unreadIds.slice(0, 50).forEach((id) => {
              batch.update(doc(db!, COLLECTIONS.NOTIFICATIONS, id), { read: true });
            });
            batch.commit().catch(() => {});
          } catch (e) {}
        }
      },

      markSingleNotificationAsRead: (id: string) => {
        if (!id) return;
        const current = get().wallNotifications || [];
        const updated = current.map((n) => (n.id === id ? { ...n, read: true } : n));

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify(updated));
          } catch (e) {}
        }
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'WALL_NOTIFICATIONS_UPDATE', notifications: updated });
          } catch (e) {}
        }
        set({ wallNotifications: updated });

        if (db && isFirebaseConfigured) {
          updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, id), { read: true }).catch(() => {});
        }
      },

      clearWallNotifications: () => {
        const current = get().wallNotifications || [];
        const ids = current.map((n) => n.id).filter(Boolean);
        const clearedAt = new Date().toISOString();

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_wall_notifications_v2', JSON.stringify([]));
            localStorage.setItem('capitalk_notifications_cleared_at_v1', clearedAt);
          } catch (e) {}
        }
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'WALL_NOTIFICATIONS_UPDATE', notifications: [] });
          } catch (e) {}
        }
        set({ wallNotifications: [] });

        if (db && isFirebaseConfigured && ids.length > 0) {
          try {
            const batch = writeBatch(db);
            ids.slice(0, 50).forEach((id) => {
              batch.delete(doc(db!, COLLECTIONS.NOTIFICATIONS, id));
            });
            batch.commit().catch(() => {});
          } catch (e) {}
        }
      },

      readFreedomPostIds: typeof window !== 'undefined'
        ? (() => {
            try {
              const raw = localStorage.getItem('capitalk_read_freedom_ids_v1');
              return raw ? JSON.parse(raw) : [];
            } catch {
              return [];
            }
          })()
        : [],

      readMusicPostIds: typeof window !== 'undefined'
        ? (() => {
            try {
              const raw = localStorage.getItem('capitalk_read_music_ids_v1');
              return raw ? JSON.parse(raw) : [];
            } catch {
              return [];
            }
          })()
        : [],

      markFreedomPostsAsRead: () => {
        const allApprovedIds = get().freedomPosts
          .filter((p) => (!p.dedicated_to || p.message) && (p.status === 'approved' || !p.status || p.is_admin))
          .map((p) => p.id);
        const merged = Array.from(new Set([...(get().readFreedomPostIds || []), ...allApprovedIds]));
        set({ readFreedomPostIds: merged });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_read_freedom_ids_v1', JSON.stringify(merged));
          } catch (e) {}
        }
      },

      markMusicPostsAsRead: () => {
        const allApprovedSongIds = get().freedomPosts
          .filter((p) => (Boolean(p.dedicated_to) || (Boolean(p.song_title) && !p.message)) && (p.status === 'approved' || !p.status || p.is_admin))
          .map((p) => p.id);
        const merged = Array.from(new Set([...(get().readMusicPostIds || []), ...allApprovedSongIds]));
        set({ readMusicPostIds: merged });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_read_music_ids_v1', JSON.stringify(merged));
          } catch (e) {}
        }
      },

      queueFilter: 'anyone',
      setQueueFilter: (filter: QueueFilter) => set({ queueFilter: filter }),
      searchingTimeSeconds: 0,
      searchStartedAtMs: null,
      isSearching: false,
      waitingCount: 0,

      activeRoom: null,
      messages: [],
      partnerTyping: false,
      partnerLeft: false,
      partnerLeftReason: null,

      blockedUserIds: [],
      blockedUsers: [],
      reports: [],
      bannedUserIds: [],
      profanityStrikes: 0,
      bayotCount: 0,
      freedomPosts: [],
      totalActiveFreedomPostsCount: 0,
      hasMoreFreedomPosts: true,
      isFetchingMoreFreedomPosts: false,
      loadMoreFreedomPosts: async () => {},

      loudspeakerBookings: [],
      activeLoudspeaker: null,
      showLoudspeakerModal: false,
      setShowLoudspeakerModal: (show: boolean) => set({ showLoudspeakerModal: show }),
      loudspeakerReactionBursts: [],

      actionToast: null,
      serverAdminConfigured: true,
      requireNoteApproval: true,
      systemAnnouncement: null,
      showQueueTimeoutModal: false,
      setShowQueueTimeoutModal: (show: boolean) => set({ showQueueTimeoutModal: show }),
      feedbackList: [],
      showFeedbackModal: false,
      setShowFeedbackModal: (show: boolean) => set({ showFeedbackModal: show }),

      clientIp: null,
      banReason: null,

      checkBanStatus: async () => {
        if (typeof window === 'undefined') return false;
        const { currentUser } = get();
        const deviceId = getOrCreatePersistentUUID();
        try {
          const queryParams = new URLSearchParams({
            userId: currentUser?.id || '',
            username: currentUser?.username || '',
            deviceId: deviceId || '',
          });
          const res = await fetch(`/api/auth/ban-check?${queryParams.toString()}`);
          if (res.ok) {
            const data = await res.json();
            if (data.ip) {
              set({ clientIp: data.ip });
            }
            if (data.isAdmin && currentUser && !currentUser.is_admin) {
              set({ currentUser: { ...currentUser, is_admin: true } });
            }
            if (data.isBanned) {
              try { get().cancelSearch(); } catch (e) {}
              try { roomManager.leaveRoom(); } catch (e) {}
              set({
                viewState: 'ceased',
                banReason: data.banReason || 'Account or IP address restricted by CapiTalk Administrator.',
              });
              localStorage.setItem('capitalk_is_banned', 'true');
              return true;
            } else {
              // Account is NOT banned (or has been unbanned by admin)
              if (typeof window !== 'undefined') {
                localStorage.removeItem('capitalk_is_banned');
              }

              const currentViewState = get().viewState;
              const myUserId = currentUser?.id?.toLowerCase();
              const myUsername = currentUser?.username?.toLowerCase();
              const myIp = data.ip || get().clientIp;

              // Prune own identity from local bannedUserIds list
              const currentBans = get().bannedUserIds || [];
              const cleanedBans = currentBans.filter((id) => {
                const lower = id.toLowerCase();
                return lower !== myUserId && lower !== myUsername && id !== deviceId && id !== myIp;
              });

              const updates: Partial<ChatStoreState> = {
                bannedUserIds: cleanedBans,
                banReason: null,
              };

              // If currently stuck on the ceased / suspended screen, restore back to landing
              if (currentViewState === 'ceased') {
                updates.viewState = 'landing';
                updates.actionToast = {
                  type: 'announcement',
                  message: '✅ Account access restored. Welcome back to CapiTalk!',
                };
              }

              set(updates);

              if (typeof window !== 'undefined') {
                try {
                  localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(cleanedBans));
                } catch (e) {}
              }
              return false;
            }
          }
        } catch (e) {}
        return false;
      },

      initSession: () => {
        // Guard: prevent stacking storage listeners and intervals on repeated calls
        // (e.g. page reload while persisted room is active, HMR, component remount)
        if (sessionInitialized) return;
        sessionInitialized = true;

        // Fallback profile, kept connection, and theme restoration
        if (typeof window !== 'undefined') {
          try {
            if (!get().currentUser) {
              const rawUser = localStorage.getItem('capitalk_current_user_profile_v1');
              if (rawUser) set({ currentUser: JSON.parse(rawUser) });
            }
            if (!get().keptConnection) {
              const rawKept = localStorage.getItem('capitalk_kept_connection_v1');
              if (rawKept) set({ keptConnection: JSON.parse(rawKept) });
            }
            const standaloneTheme = localStorage.getItem('capitalk_theme');
            let isDark = false;
            if (standaloneTheme !== null) {
              isDark = standaloneTheme === '1';
            } else {
              const zustandRaw = localStorage.getItem('capitalk-storage');
              if (zustandRaw) {
                const parsed = JSON.parse(zustandRaw);
                if (typeof parsed?.state?.themeMode === 'number') {
                  isDark = parsed.state.themeMode === 1;
                }
              }
            }
            const mode = isDark ? 1 : 0;
            if (get().themeMode !== mode) {
              set({ themeMode: mode });
            }
            if (isDark) {
              document.documentElement.classList.add('dark');
              document.documentElement.setAttribute('data-theme', 'dark');
            } else {
              document.documentElement.classList.remove('dark');
              document.documentElement.setAttribute('data-theme', 'light');
            }
          } catch (e) {}
        }

        // Connect to WebSocket server immediately so live loudspeaker broadcasts & platform updates are always received
        if (typeof window !== 'undefined') {
          matchmakingEngine.connect();

          // ── Global User Presence Heartbeat Ticker (every 4s across the whole website) ──
          if ((window as any).__presenceTicker) {
            clearInterval((window as any).__presenceTicker);
          }
          (window as any).__presenceTicker = setInterval(() => {
            get().sendGlobalPresenceHeartbeat();
          }, 4000);

          // Send immediately on session start
          get().sendGlobalPresenceHeartbeat();
          if (get().keptConnection) {
            get().queryPartnerPresence();
          }

          // Handle visibility change (tab focus/blur) & true browser close
          if (!(window as any).__presenceVisibilityAttached) {
            (window as any).__presenceVisibilityAttached = true;
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') {
                get().sendGlobalPresenceHeartbeat();
                if (get().keptConnection) {
                  get().queryPartnerPresence();
                }
              }
            });

            window.addEventListener('beforeunload', () => {
              const cur = get().currentUser;
              if (cur) {
                const leavePayload = { type: 'USER_PRESENCE_LEAVE', userId: cur.id, timestamp: Date.now() };
                try { broadcastChannel?.postMessage(leavePayload); } catch (e) {}
                try { broadcastGlobalRealtime('user_presence_leave', leavePayload); } catch (e) {}
                try { matchmakingEngine.send(leavePayload); } catch (e) {}
              }
            });
          }
        }

        // Initial real-time ban check & Freedom Wall settings via API
        get().checkBanStatus();
        get().fetchFreedomWallSettings();

        const { activeRoom, currentUser, isSearching } = get();

        // 1. Sync reports & bans across browser tabs & sessions via shared localStorage
        if (typeof window !== 'undefined') {
          try {
            const rawReports = localStorage.getItem('capitalk_shared_reports_v5');
            const rawBans = localStorage.getItem('capitalk_shared_bans_v5');
            const loadedReports: UserReport[] = rawReports ? JSON.parse(rawReports) : [];
            const loadedBans: string[] = rawBans ? JSON.parse(rawBans) : [];

            const currentReports = get().reports;
            const currentBans = get().bannedUserIds;

            const reportMap = new Map<string, UserReport>();
            [...loadedReports, ...currentReports].forEach((r) => reportMap.set(r.id, r));
            const mergedReports = Array.from(reportMap.values());
            const mergedBans = [...new Set([...loadedBans, ...currentBans])];

            const rawAnnouncement = localStorage.getItem('capitalk_shared_announcement_v5');
            const loadedAnnouncement = rawAnnouncement ? JSON.parse(rawAnnouncement) : null;

            const rawLoudspeaker = localStorage.getItem('capitalk_shared_loudspeaker_v1');
            const loadedLoudspeaker: LoudspeakerBooking[] = (rawLoudspeaker ? JSON.parse(rawLoudspeaker) : []).filter(
              (b: any) => b.id !== 'ls_sample_1'
            );

            const rawFreedom = localStorage.getItem('capitalk_freedom_wall_v1');
            const loadedFreedom: FreedomPost[] = rawFreedom ? JSON.parse(rawFreedom) : DEMO_FREEDOM_POSTS;

            set({
              reports: mergedReports,
              bannedUserIds: mergedBans,
              systemAnnouncement: loadedAnnouncement,
              freedomPosts: loadedFreedom,
              loudspeakerBookings: loadedLoudspeaker.length > 0 ? loadedLoudspeaker : (get().loudspeakerBookings || []).filter((b) => b.id !== 'ls_sample_1'),
            });
            localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(mergedReports));
            localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(mergedBans));
            if (!rawFreedom) {
              localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(DEMO_FREEDOM_POSTS));
            }

            // Sync from Cloud Firestore across all devices (bounded onSnapshot, zero polling)
            if (db && isFirebaseConfigured) {
              firestoreUnsubs.forEach((unsub) => { try { unsub(); } catch (e) {} });
              firestoreUnsubs = [];

              // 0. Hydrate persistent skipped partners from Firestore `users/{id}`
              try {
                const user = get().currentUser;
                if (user?.id) {
                  getDoc(doc(db, COLLECTIONS.USERS, user.id))
                    .then((userSnap) => {
                      if (userSnap.exists()) {
                        const data = userSnap.data();
                        if (Array.isArray(data?.skipped_partner_ids) && data.skipped_partner_ids.length > 0) {
                          const existing = get().recentPartnerIds || [];
                          const mergedSkipped = Array.from(new Set([...existing, ...data.skipped_partner_ids])).slice(0, 500);
                          set({ recentPartnerIds: mergedSkipped });
                          try {
                            localStorage.setItem(
                              'capitalk_recent_partners_v1',
                              JSON.stringify(mergedSkipped.map((id) => ({ partnerId: id, timestamp: Date.now() })))
                            );
                          } catch (e) {}
                        }
                      }
                    })
                    .catch(() => {});
                }
              } catch (e) {}

              // 1. Live Freedom Wall posts (limit 30, newest first; older pages loaded on demand)
              // Cursor for load-more pagination
              let lastFreedomDoc: QueryDocumentSnapshot | null = null;
              let hasPaginatedMore = false;

              const applyFreedomSnap = (dbDocs: QueryDocumentSnapshot[], append: boolean) => {
                const store = get();
                const localMap = new Map(store.freedomPosts.map((p) => [p.id, p]));
                const newRows = dbDocs.map((d) => ({ ...d.data(), id: d.id }));
                const newIds = new Set(newRows.map((r) => r.id));

                const loadedFromDb = newRows.map((row) => mapDbRowToPost(row, localMap.get(row.id)));
                const oldestLoadedTime = loadedFromDb.length > 0
                  ? Math.min(...loadedFromDb.map((p) => new Date(p.created_at).getTime()))
                  : Infinity;

                const base = append
                  ? store.freedomPosts.filter((p) => !newIds.has(p.id))
                  : store.freedomPosts.filter((p) => {
                      if (newIds.has(p.id)) return false;
                      if (p.status === 'pending') return true;
                      return hasPaginatedMore && new Date(p.created_at).getTime() < oldestLoadedTime;
                    });

                const finalPosts = [...base, ...loadedFromDb].sort(
                  (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                );

                const currentUserId = store.currentUser
                  ? store.currentUser.id
                  : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : '');
                const currentUsername = store.currentUser
                  ? store.currentUser.username
                  : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') || '' : '');
                const existingMyPostIds = store.myPostIds || [];
                const existingMyPseudonyms = store.myPseudonyms || [];

                const discoveredPseudonyms: string[] = [];
                if (currentUsername) discoveredPseudonyms.push(currentUsername.replace(/^@/, '').trim());

                finalPosts.forEach((p) => {
                  if (p.author_id && currentUserId && p.author_id === currentUserId) {
                    const clean = p.author_alias?.replace(/^@/, '').trim();
                    if (clean && clean.toLowerCase() !== 'anon' && clean.toLowerCase() !== 'anon student') {
                      discoveredPseudonyms.push(clean);
                    }
                  }
                });

                const mergedPseudonyms = Array.from(new Set([...existingMyPseudonyms, ...discoveredPseudonyms])).filter(Boolean);
                const allCleanAliases = mergedPseudonyms.map((p) => p.toLowerCase());

                const myIdsFromAll = finalPosts
                  .filter((p) => {
                    if (existingMyPostIds.includes(p.id)) return true;
                    if (p.author_id && currentUserId && p.author_id === currentUserId) return true;
                    const cleanAlias = p.author_alias?.replace(/^@/, '').trim().toLowerCase();
                    if (cleanAlias && allCleanAliases.includes(cleanAlias)) return true;
                    return false;
                  })
                  .map((p) => p.id);

                const mergedMyPostIds = Array.from(new Set([...existingMyPostIds, ...myIdsFromAll]));
                set({ freedomPosts: finalPosts, myPostIds: mergedMyPostIds, myPseudonyms: mergedPseudonyms });
                try {
                  localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(finalPosts));
                  localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(mergedMyPostIds));
                  localStorage.setItem('capitalk_my_pseudonyms_v1', JSON.stringify(mergedPseudonyms));
                } catch (e) {}
              };

              try {
                const postsQ = query(
                  collection(db, COLLECTIONS.FREEDOM_POSTS),
                  orderBy('created_at', 'desc'),
                  limit(30)
                );
                const unsubPosts = onSnapshot(postsQ, (snap) => {
                  if (!hasPaginatedMore) {
                    if (snap.docs.length > 0) lastFreedomDoc = snap.docs[snap.docs.length - 1];
                    set({ hasMoreFreedomPosts: snap.docs.length === 30 });
                  }
                  applyFreedomSnap(snap.docs, false);
                });
                firestoreUnsubs.push(unsubPosts);
              } catch (e) {}

              // Wire loadMoreFreedomPosts now that lastFreedomDoc is in closure scope
              set({
                loadMoreFreedomPosts: async () => {
                  if (!db || !lastFreedomDoc || get().isFetchingMoreFreedomPosts) return;
                  set({ isFetchingMoreFreedomPosts: true });
                  try {
                    const moreQ = query(
                      collection(db, COLLECTIONS.FREEDOM_POSTS),
                      orderBy('created_at', 'desc'),
                      startAfter(lastFreedomDoc),
                      limit(50)
                    );
                    const snap = await getDocs(moreQ);
                    hasPaginatedMore = true;
                    if (snap.docs.length > 0) lastFreedomDoc = snap.docs[snap.docs.length - 1];
                    set({ hasMoreFreedomPosts: snap.docs.length === 50 });
                    applyFreedomSnap(snap.docs, true);
                  } catch (e) {
                    // ignore
                  } finally {
                    set({ isFetchingMoreFreedomPosts: false });
                  }
                },
              });

              // 2. Live Loudspeaker Bookings (limit 25)
              try {
                const lsQ = query(
                  collection(db, COLLECTIONS.LOUDSPEAKER_BOOKINGS),
                  orderBy('created_at', 'desc'),
                  limit(25)
                );
                const unsubLs = onSnapshot(lsQ, (snap) => {
                  const dbBookings: LoudspeakerBooking[] = snap.docs
                    .map((d) => ({ id: d.id, ...d.data() } as any))
                    .filter((row: any) => row.id !== 'ls_sample_1')
                    .map((row: any) => ({
                      id: row.id,
                      user_id: row.user_id || 'anon',
                      author_alias: row.author_alias || 'Anonymous Student',
                      department: row.department || 'College of Arts and Sciences',
                      message: row.message,
                      theme_color: row.theme_color || '#701a31',
                      song_title: row.song_title || undefined,
                      song_artist: row.song_artist || undefined,
                      scheduled_at: row.scheduled_at,
                      slot_label: row.slot_label || 'Broadcast Slot',
                      duration_seconds: row.duration_seconds || 30,
                      status: row.status || 'scheduled',
                      reaction_counts: row.reaction_counts || { fire: 0, heart: 0, clap: 0, horn: 0 },
                      created_at: row.created_at || new Date().toISOString(),
                    }));

                  const localBookings = (get().loudspeakerBookings || []).filter((b) => b.id !== 'ls_sample_1');
                  const bookingMap = new Map<string, LoudspeakerBooking>();
                  localBookings.forEach((b) => bookingMap.set(b.id, b));
                  dbBookings.forEach((b) => bookingMap.set(b.id, b));
                  const mergedBookings = Array.from(bookingMap.values());

                  const now = Date.now();
                  const currentlyLive = mergedBookings.find((b) => {
                    if (b.status === 'cancelled' || b.status === 'completed') return false;
                    const schedTime = new Date(b.scheduled_at).getTime();
                    const durMs = (b.duration_seconds || 30) * 1000;
                    return schedTime <= now && (schedTime + durMs) > now;
                  });

                  const prevActive = get().activeLoudspeaker;
                  if (currentlyLive && (!prevActive || prevActive.id !== currentlyLive.id)) {
                    try { playLoudspeakerChime(); } catch (e) {}
                  }

                  set({
                    loudspeakerBookings: mergedBookings,
                    activeLoudspeaker: currentlyLive ? { ...currentlyLive, status: 'live' } : prevActive,
                  });
                  try {
                    localStorage.setItem('capitalk_shared_loudspeaker_v1', JSON.stringify(mergedBookings));
                  } catch (e) {}
                });
                firestoreUnsubs.push(unsubLs);
              } catch (e) {}

              // 3. Bidirectional block list (one-time fetch on session start)
              try {
                const user = get().currentUser;
                if (user?.id) {
                  Promise.all([
                    getDocs(query(collection(db, COLLECTIONS.BLOCKS), where('blocker_id', '==', user.id), limit(100))),
                    getDocs(query(collection(db, COLLECTIONS.BLOCKS), where('blocked_id', '==', user.id), limit(100))),
                  ])
                    .then(([s1, s2]) => {
                      const dbBlockedIds: string[] = [];
                      s1.forEach((d) => { const b = d.data(); if (b?.blocked_id) dbBlockedIds.push(b.blocked_id); });
                      s2.forEach((d) => { const b = d.data(); if (b?.blocker_id) dbBlockedIds.push(b.blocker_id); });
                      if (dbBlockedIds.length > 0) {
                        const currentBlocked = get().blockedUserIds;
                        set({ blockedUserIds: [...new Set([...currentBlocked, ...dbBlockedIds])] });
                      }
                    })
                    .catch(() => {});
                }
              } catch (e) {}

              // 4. Live banned_users listener (limit 100) for instant eviction & unban
              try {
                const bansQ = query(collection(db, COLLECTIONS.BANNED_USERS), limit(100));
                const unsubBans = onSnapshot(bansQ, (snap) => {
                  const rows = snap.docs.map((d) => d.data());
                  const dbBans = rows.flatMap((b: any) => [b.user_id, b.device_id, b.ip_address, b.username]).filter(Boolean);
                  set({ bannedUserIds: dbBans });
                  if (typeof window !== 'undefined') {
                    try { localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(dbBans)); } catch (e) {}
                  }

                  const store = get();
                  const myUserId = store.currentUser?.id?.toLowerCase();
                  const myUsername = store.currentUser?.username?.toLowerCase();
                  const myDeviceId = typeof window !== 'undefined' ? localStorage.getItem('capitalk_anon_user_id') : null;
                  const myIp = store.clientIp;

                  const matchedBan = rows.find((b: any) => {
                    const targetUser = b.user_id?.toLowerCase();
                    const targetName = b.username?.toLowerCase();
                    return (
                      (targetUser && (targetUser === myUserId || targetUser === myUsername)) ||
                      (targetName && (targetName === myUsername || targetName === myUserId)) ||
                      (b.device_id && b.device_id === myDeviceId) ||
                      (b.ip_address && b.ip_address === myIp)
                    );
                  });

                  if (matchedBan) {
                    try { get().cancelSearch(); } catch (e) {}
                    try { roomManager.leaveRoom(); } catch (e) {}
                    set({
                      viewState: 'ceased',
                      banReason: matchedBan.reason || 'Account or IP address restricted by CapiTalk Administrator.',
                    });
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('capitalk_is_banned', 'true');
                    }
                  } else if (store.viewState === 'ceased') {
                    get().checkBanStatus();
                  }
                });
                firestoreUnsubs.push(unsubBans);
              } catch (e) {}

              // 5. Live Freedom Wall approval setting listener
              try {
                const settingsDocRef = doc(db, COLLECTIONS.APP_SETTINGS, 'freedom_wall');
                const unsubSettings = onSnapshot(
                  settingsDocRef,
                  (snap) => {
                    if (snap.exists()) {
                      const val = snap.data()?.require_note_approval;
                      if (typeof val === 'boolean') {
                        set({ requireNoteApproval: val });
                      }
                    }
                  },
                  () => {}
                );
                firestoreUnsubs.push(unsubSettings);
              } catch (e) {}
            }

            window.addEventListener('storage', (e) => {
              if (e.key === 'capitalk_shared_reports_v5' && e.newValue) {
                try {
                  const updated: UserReport[] = JSON.parse(e.newValue);
                  set({ reports: updated });
                } catch (err) {}
              } else if (e.key === 'capitalk_shared_bans_v5' && e.newValue) {
                try {
                  const updated: string[] = JSON.parse(e.newValue);
                  set({ bannedUserIds: updated });
                } catch (err) {}
              } else if (e.key === 'capitalk_shared_announcement_v5') {
                try {
                  const updated = e.newValue ? JSON.parse(e.newValue) : null;
                  set((state) => {
                    let updatedMessages = state.messages;
                    if (updated && state.activeRoom) {
                      const annMsgId = 'msg_ann_' + updated.id;
                      if (!updatedMessages.some((m) => m.id === annMsgId)) {
                        const annMsg: ChatMessage = {
                          id: annMsgId,
                          room_id: state.activeRoom.id,
                          sender_id: 'system_announcement',
                          sender_username: '📢 Campus Announcement',
                          message: updated.message,
                          created_at: new Date().toISOString(),
                        };
                        updatedMessages = [...updatedMessages, annMsg];
                        try {
                          roomManager.persistMessage(annMsg);
                        } catch (e) {}
                      }
                    }
                    return {
                      systemAnnouncement: updated,
                      messages: updatedMessages,
                      actionToast: updated ? { type: 'announcement', message: updated.message } : null,
                    };
                  });
                } catch (err) {}
              }
            });

            // HTML5 BroadcastChannel multi-tab real-time listener
            if (broadcastChannel) {
              broadcastChannel.onmessage = (event) => {
                if (event.data?.type === 'ANNOUNCEMENT_BROADCAST') {
                  const announcement = event.data.announcement;
                  set((state) => {
                    let updatedMessages = state.messages;
                    if (announcement && state.activeRoom) {
                      const annMsgId = 'msg_ann_' + announcement.id;
                      if (!updatedMessages.some((m) => m.id === annMsgId)) {
                        const annMsg: ChatMessage = {
                          id: annMsgId,
                          room_id: state.activeRoom.id,
                          sender_id: 'system_announcement',
                          sender_username: '📢 Campus Announcement',
                          message: announcement.message,
                          created_at: new Date().toISOString(),
                        };
                        updatedMessages = [...updatedMessages, annMsg];
                        try {
                          roomManager.injectSystemMessage(annMsg);
                        } catch (e) {}
                      }
                    }
                    return {
                      systemAnnouncement: announcement,
                      messages: updatedMessages,
                      actionToast: announcement ? { type: 'announcement', message: announcement.message } : null,
                    };
                  });
                } else if (event.data?.type === 'FREEDOM_WALL_UPDATE') {
                  set({ freedomPosts: event.data.posts });
                } else if (event.data?.type === 'FREEDOM_WALL_SETTINGS_UPDATE' && typeof event.data.requireNoteApproval === 'boolean') {
                  set({ requireNoteApproval: event.data.requireNoteApproval });
                } else if (event.data?.type === 'LOUDSPEAKER_BOOKINGS_UPDATED') {
                  set({ loudspeakerBookings: event.data.bookings });
                } else if (event.data?.type === 'LOUDSPEAKER_LIVE_START') {
                  playLoudspeakerChime();
                  set({ activeLoudspeaker: event.data.booking });
                } else if (event.data?.type === 'LOUDSPEAKER_LIVE_END') {
                  set({ activeLoudspeaker: null });
                } else if (event.data?.type === 'WALL_NOTIFICATIONS_UPDATE') {
                  set({ wallNotifications: event.data.notifications });
                } else if (event.data?.type === 'USER_BANNED') {
                  const { bannedTarget, bannedIp, banReason } = event.data;
                  const store = get();
                  const myUserId = store.currentUser?.id?.toLowerCase();
                  const myUsername = store.currentUser?.username?.toLowerCase();
                  const myDeviceId = typeof window !== 'undefined' ? localStorage.getItem('capitalk_anon_user_id') : null;
                  const myIp = store.clientIp;

                  const targetStr = (bannedTarget || '').toLowerCase();
                  const isMatch =
                    targetStr === myUserId ||
                    targetStr === myUsername ||
                    bannedTarget === myDeviceId ||
                    (bannedIp && bannedIp === myIp);

                  if (isMatch) {
                    try { get().cancelSearch(); } catch (e) {}
                    try { roomManager.leaveRoom(); } catch (e) {}
                    set({
                      viewState: 'ceased',
                      banReason: banReason || 'Account or IP address restricted by CapiTalk Administrator.',
                    });
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('capitalk_is_banned', 'true');
                    }
                  }
                } else if (event.data?.type === 'USER_UNBANNED') {
                  const { unbannedTarget } = event.data;
                  const store = get();
                  const myUserId = store.currentUser?.id?.toLowerCase();
                  const myUsername = store.currentUser?.username?.toLowerCase();
                  const myDeviceId = typeof window !== 'undefined' ? localStorage.getItem('capitalk_anon_user_id') : null;
                  const myIp = store.clientIp;

                  const targetStr = (unbannedTarget || '').toLowerCase();
                  const isMatch =
                    targetStr === myUserId ||
                    targetStr === myUsername ||
                    unbannedTarget === myDeviceId ||
                    (unbannedTarget && unbannedTarget === myIp);

                  if (isMatch || store.viewState === 'ceased') {
                    get().checkBanStatus();
                  } else {
                    const currentBans = store.bannedUserIds || [];
                    const updated = currentBans.filter((b) => b !== unbannedTarget);
                    set({ bannedUserIds: updated });
                    if (typeof window !== 'undefined') {
                      try {
                        localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(updated));
                      } catch (e) {}
                    }
                  }
                } else if (event.data?.type === 'FREEDOM_WALL_LIKE') {
                  const { postId, actorAlias, actorDept, messageSnippet, likerId, actorUsername, actorAvatar, targetAuthorId, targetAuthorAlias } = event.data;
                  const store = get();
                  const { myPostIds, myPseudonyms, currentUser, freedomPosts } = store;
                  const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : '');
                  const currentUsername = currentUser ? currentUser.username : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') || '' : '');
                  const targetPost = freedomPosts.find((p) => p.id === postId);

                  const allMyAliases = Array.from(new Set([
                    ...(myPseudonyms || []),
                    ...(currentUsername ? [currentUsername] : []),
                  ])).map((p) => p.replace(/^@/, '').trim().toLowerCase()).filter(Boolean);

                  const matchesPseudonym = (alias?: string) => {
                    if (!alias) return false;
                    const clean = alias.replace(/^@/, '').trim().toLowerCase();
                    return allMyAliases.includes(clean);
                  };

                  const isMyNote =
                    (myPostIds || []).includes(postId) ||
                    (currentUserId && targetAuthorId && targetAuthorId === currentUserId) ||
                    (currentUserId && targetPost?.author_id && targetPost.author_id === currentUserId) ||
                    matchesPseudonym(targetAuthorAlias) ||
                    matchesPseudonym(targetPost?.author_alias);

                  if (isMyNote && likerId !== currentUserId) {
                    if (!myPostIds.includes(postId)) {
                      const updatedIds = [postId, ...myPostIds];
                      set({ myPostIds: updatedIds });
                      try { localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(updatedIds)); } catch (e) {}
                    }
                    const resolvedUsername = actorUsername || (actorAlias?.startsWith('@') ? actorAlias.slice(1) : actorAlias);
                    const resolvedAlias = resolvedUsername ? (resolvedUsername.startsWith('@') ? resolvedUsername : `@${resolvedUsername}`) : actorAlias;
                    get().addWallNotification({
                      post_id: postId,
                      type: 'like',
                      actor_alias: resolvedAlias,
                      actor_username: resolvedUsername,
                      actor_avatar: actorAvatar || getAvatarForPseudonym(resolvedUsername),
                      actor_department: actorDept,
                      message_snippet: messageSnippet || targetPost?.message?.slice(0, 60) || 'Someone reacted to your note',
                    });
                  }
                } else if (event.data?.type === 'FREEDOM_WALL_COMMENT') {
                  const { postId, actorAlias, actorDept, messageSnippet, commentText, commenterId, actorUsername, actorAvatar, targetAuthorId, targetAuthorAlias } = event.data;
                  const store = get();
                  const { myPostIds, myPseudonyms, currentUser, freedomPosts } = store;
                  const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : '');
                  const currentUsername = currentUser ? currentUser.username : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') || '' : '');
                  const targetPost = freedomPosts.find((p) => p.id === postId);

                  const allMyAliases = Array.from(new Set([
                    ...(myPseudonyms || []),
                    ...(currentUsername ? [currentUsername] : []),
                  ])).map((p) => p.replace(/^@/, '').trim().toLowerCase()).filter(Boolean);

                  const matchesPseudonym = (alias?: string) => {
                    if (!alias) return false;
                    const clean = alias.replace(/^@/, '').trim().toLowerCase();
                    return allMyAliases.includes(clean);
                  };

                  const isMyNote =
                    (myPostIds || []).includes(postId) ||
                    (currentUserId && targetAuthorId && targetAuthorId === currentUserId) ||
                    (currentUserId && targetPost?.author_id && targetPost.author_id === currentUserId) ||
                    matchesPseudonym(targetAuthorAlias) ||
                    matchesPseudonym(targetPost?.author_alias);

                  if (isMyNote && commenterId !== currentUserId) {
                    if (!myPostIds.includes(postId)) {
                      const updatedIds = [postId, ...myPostIds];
                      set({ myPostIds: updatedIds });
                      try { localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(updatedIds)); } catch (e) {}
                    }
                    const resolvedUsername = actorUsername || (actorAlias?.startsWith('@') ? actorAlias.slice(1) : actorAlias);
                    const resolvedAlias = resolvedUsername ? (resolvedUsername.startsWith('@') ? resolvedUsername : `@${resolvedUsername}`) : actorAlias;
                    get().addWallNotification({
                      post_id: postId,
                      type: 'comment',
                      actor_alias: resolvedAlias,
                      actor_username: resolvedUsername,
                      actor_avatar: actorAvatar || getAvatarForPseudonym(resolvedUsername),
                      actor_department: actorDept,
                      message_snippet: messageSnippet || targetPost?.message?.slice(0, 60) || 'Someone commented on your note',
                      comment_text: commentText,
                    });
                  }
                } else if (event.data?.type === 'MY_PSEUDONYMS_UPDATE') {
                  const { pseudonyms } = event.data;
                  if (Array.isArray(pseudonyms)) {
                    const merged = Array.from(new Set([...(get().myPseudonyms || []), ...pseudonyms]));
                    set({ myPseudonyms: merged });
                    try { localStorage.setItem('capitalk_my_pseudonyms_v1', JSON.stringify(merged)); } catch (e) {}
                  }
                } else if (event.data?.type === 'FREEDOM_WALL_ADMIN_REMARK') {
                  const { postId, messageSnippet, adminRemark, reportedUsername, reporterUsername } = event.data;
                  const { myPostIds, currentUser } = get();
                  const myUsername = currentUser ? currentUser.username : '';
                  if (myPostIds.includes(postId) || myUsername === reportedUsername || myUsername === reporterUsername) {
                    get().addWallNotification({
                      post_id: postId,
                      type: 'admin_remark',
                      actor_alias: '👑 CapiTalk Admin',
                      message_snippet: messageSnippet,
                      admin_remark: adminRemark,
                    });
                  }
                } else if (event.data?.type === 'FRIEND_REQUEST_INCOMING' || event.data?.type === 'CONNECTION_ADDED_TWO_WAY') {
                  const { sender, targetUserId, targetUsername } = event.data;
                  onFriendRequestIncoming(sender, targetUserId, targetUsername);
                } else if (event.data?.type === 'FRIEND_REQUEST_ACCEPTED' || event.data?.type === 'CONNECTION_ACCEPTED_TWO_WAY') {
                  const { sender, targetUserId, targetUsername } = event.data;
                  onFriendRequestAccepted(sender, targetUserId, targetUsername);
                } else if (event.data?.type === 'FRIEND_REQUEST_DECLINED' || event.data?.type === 'CONNECTION_DECLINED_TWO_WAY') {
                  const { senderUsername, targetUserId, targetUsername } = event.data;
                  onFriendRequestDeclined(senderUsername, targetUserId, targetUsername);
                } else if (event.data?.type === 'FRIEND_REQUEST_CANCELLED' || event.data?.type === 'CONNECTION_CANCELLED_TWO_WAY') {
                  const { senderId, targetUserId } = event.data;
                  onFriendRequestCancelled(senderId, targetUserId);
                } else if (event.data?.type === 'CONNECTION_REMOVED_TWO_WAY') {
                  const { senderId, targetUserId } = event.data;
                  onTwoWayConnectionRemoved(senderId, targetUserId);
                } else if (event.data?.type === 'GLOBAL_DM_MESSAGE') {
                  const { message, recipientId, senderName } = event.data;
                  const store = get();
                  const myUserId = store.currentUser?.id;
                  if (myUserId && (recipientId === myUserId || message?.senderId === myUserId)) {
                    const pairKey = [message.senderId, recipientId].sort().join('__');
                    appendDirectMessageLocally(pairKey, message, myUserId);

                    if (recipientId === myUserId) {
                      set({ hasNewConnectionNotif: true });
                      try { localStorage.setItem('capitalk_has_new_conn_notif', 'true'); } catch (e) {}

                      try {
                        const audio = new Audio('/audio/sent_msg.webm');
                        audio.volume = 0.5;
                        audio.play().catch(() => {});
                      } catch (e) {}

                      if (store.viewState !== 'kept_connections') {
                        store.addWallNotification({
                          post_id: 'dm_' + Date.now(),
                          type: 'dm',
                          actor_alias: `@${senderName}`,
                          actor_username: senderName,
                          actor_avatar: getAvatarForPseudonym(senderName),
                          message_snippet: message.text || 'Sent you a direct message',
                        });
                        store.setActionToast({
                          type: 'info',
                          message: `💬 Message from @${senderName}: "${message.text ? (message.text.length > 25 ? message.text.slice(0, 25) + '...' : message.text) : 'Sent a message'}"`,
                        });
                      }
                    }
                  }
                } else if (event.data?.type === 'USER_PRESENCE_HEARTBEAT') {
                  const { userId, username, timestamp } = event.data;
                  if (userId || username) onPartnerPresenceHeartbeat(userId, username, timestamp);
                } else if (event.data?.type === 'USER_PRESENCE_QUERY') {
                  const { targetUserId, targetUsername } = event.data;
                  const store = get();
                  const myUser = store.currentUser;
                  const myIdClean = (myUser?.id || '').trim().toLowerCase();
                  const myNameClean = (myUser?.username || '').trim().toLowerCase().replace(/^@/, '');
                  const targetIdClean = (targetUserId || '').trim().toLowerCase();
                  const targetNameClean = (targetUsername || '').trim().toLowerCase().replace(/^@/, '');

                  const isForMe =
                    (targetIdClean && myIdClean && targetIdClean === myIdClean) ||
                    (targetNameClean && myNameClean && targetNameClean === myNameClean) ||
                    (targetIdClean && myNameClean && targetIdClean === myNameClean) ||
                    (targetNameClean && myIdClean && targetNameClean === myIdClean);

                  if (isForMe) {
                    store.sendGlobalPresenceHeartbeat();
                  }
                } else if (event.data?.type === 'USER_PRESENCE_LEAVE') {
                  const { userId } = event.data;
                  const store = get();
                  if (store.keptConnection?.user_id === userId) {
                    if (partnerPresenceWatchdog) clearTimeout(partnerPresenceWatchdog);
                    set({ isKeptPartnerOnline: false, keptPartnerLastSeen: Date.now() });
                  }
                }
              };
            }

            // Client-Side Realtime Loudspeaker Airtime Ticker (every 1s)
            if (typeof window !== 'undefined') {
              if ((window as any).__loudspeakerTicker) {
                clearInterval((window as any).__loudspeakerTicker);
              }
              (window as any).__loudspeakerTicker = setInterval(() => {
                const store = get();
                const now = Date.now();
                const currentActive = store.activeLoudspeaker;

                if (currentActive) {
                  const startTime = new Date(currentActive.scheduled_at).getTime();
                  const durMs = (currentActive.duration_seconds || 30) * 1000;
                  if (now >= startTime + durMs) {
                    set({ activeLoudspeaker: null });
                    try {
                      roomManager.sendLoudspeakerEvent('end', {});
                    } catch (e) {}
                  }
                }

                if (!currentActive) {
                  const due = (store.loudspeakerBookings || []).find((b) => {
                    if (b.status === 'cancelled' || b.status === 'completed' || b.id === 'ls_sample_1') return false;
                    const schedTime = new Date(b.scheduled_at).getTime();
                    const durMs = (b.duration_seconds || 30) * 1000;
                    return (schedTime - 1000) <= now && (schedTime + durMs) > now;
                  });

                  if (due) {
                    try { playLoudspeakerChime(); } catch (e) {}
                    const liveBooking: LoudspeakerBooking = { ...due, status: 'live' };
                    set({ activeLoudspeaker: liveBooking });

                    try {
                      roomManager.sendLoudspeakerEvent('start', { booking: liveBooking });
                    } catch (e) {}
                    if (broadcastChannel) {
                      try {
                        broadcastChannel.postMessage({
                          type: 'LOUDSPEAKER_LIVE_START',
                          booking: liveBooking,
                        });
                      } catch (e) {}
                    }
                  }
                }
              }, 1000);
            }

            // Live Firestore Notifications Listener (replaces 15s polling & Supabase Realtime)
            if (db && isFirebaseConfigured) {
              try {
                const user = get().currentUser;
                const currentUserId = (user ? user.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') || '').trim();
                const currentUsername = (user ? user.username : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_pseudonym') : '') || '').trim().replace(/^@/, '');
                const lookupKey = (currentUserId || currentUsername).toLowerCase();

                if (firestoreNotifUnsub) {
                  try { firestoreNotifUnsub(); } catch (e) {}
                  firestoreNotifUnsub = null;
                }

                if (lookupKey) {
                  const notifQ = query(
                    collection(db, COLLECTIONS.NOTIFICATIONS),
                    where('target_keys', 'array-contains', lookupKey),
                    orderBy('created_at', 'desc'),
                    limit(30)
                  );
                  firestoreNotifUnsub = onSnapshot(notifQ, (snap) => {
                    const data = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
                    applyNotificationRows(data, get, set);
                  });
                }

                // Hydrate Admin Dashboard data ONLY when verified admin token is present
                if (getAdminToken()) {
                  get().fetchAdminDashboardData();
                }
              } catch (e) {}
            } else {
              try {
                const rawFreedom = localStorage.getItem('capitalk_freedom_wall_v1');
                if (rawFreedom) set({ freedomPosts: JSON.parse(rawFreedom) });
                const rawReports = localStorage.getItem('capitalk_shared_reports_v5');
                if (rawReports) set({ reports: JSON.parse(rawReports) });
                const rawBans = localStorage.getItem('capitalk_shared_bans_v5');
                if (rawBans) set({ bannedUserIds: JSON.parse(rawBans) });
              } catch (e) {}
            }
          } catch (e) {}
        }

        // Auto-connect WebSocket on session initialization
        try {
          matchmakingEngine.connect();
        } catch (e) {}

        if (activeRoom && currentUser) {
          const partner = activeRoom.user_one.id === currentUser.id ? activeRoom.user_two : activeRoom.user_one;
          roomManager.setPartnerId(partner.id);
          // Reconnect room listeners on page reload
          roomManager.joinRoom(
            activeRoom.id,
            currentUser,
            (incomingMsg) => {
              set((state) => {
                if (incomingMsg.reaction_update) {
                  if (currentUser && incomingMsg.sender_id === currentUser.id) return state;

                  if (typeof window !== 'undefined') {
                    try {
                      const audio = new Audio('/audio/sent_msg.webm');
                      audio.volume = 0.5;
                      audio.play().catch(() => {});
                    } catch (e) {}
                  }

                  const { message_id, emoji_key } = incomingMsg.reaction_update;
                  const updatedMessages = state.messages.map((m) => {
                    if (m.id !== message_id) return m;
                    const rxns = { ...(m.reactions || {}) };
                    const userList = rxns[emoji_key] || [];
                    const has = userList.includes(incomingMsg.sender_id);
                    const newList = has
                      ? userList.filter((id) => id !== incomingMsg.sender_id)
                      : [...userList, incomingMsg.sender_id];
                    if (newList.length > 0) rxns[emoji_key] = newList;
                    else delete rxns[emoji_key];
                    return { ...m, reactions: rxns };
                  });
                  return { messages: updatedMessages };
                }
                if (state.messages.some((m) => m.id === incomingMsg.id)) return state;
                return { messages: [...state.messages, incomingMsg] };
              });
            },
            (isTyping) => {
              set({ partnerTyping: isTyping });
            },
            (reason?: string) => {
              const curActive = get().activeRoom || activeRoom;
              const partnerId = curActive.user_one.id === currentUser.id ? curActive.user_two.id : curActive.user_one.id;
              if (!get().partnerLeft) {
                get().addRecentPartner(partnerId);
              }
              set((state) => {
                if (state.partnerLeft) return state;
                const isInactive = reason === 'inactivity';
                const isDisconnected = reason === 'disconnected';
                const isExited = reason === 'exited';
                const isSkipped = reason === 'skipped';

                let msgText = 'Your partner has left the conversation.';
                let leftReason: 'inactivity' | 'left' | 'disconnected' | 'exited' | 'skipped' = 'left';

                if (isInactive) {
                  msgText = '⏱️ Your partner has been disconnected due to inactivity.';
                  leftReason = 'inactivity';
                } else if (isDisconnected) {
                  msgText = '🔌 Connection lost: Your partner has disconnected.';
                  leftReason = 'disconnected';
                } else if (isExited) {
                  msgText = '🚪 Your partner has exited the chat.';
                  leftReason = 'exited';
                } else if (isSkipped) {
                  msgText = '⏭️ Your partner skipped to another chat.';
                  leftReason = 'skipped';
                }

                const leaveMsg: ChatMessage = {
                  id: 'msg_leave_' + Date.now(),
                  room_id: activeRoom.id,
                  sender_id: 'system',
                  sender_username: 'CapiTalk System',
                  message: msgText,
                  created_at: new Date().toISOString(),
                };
                return { messages: [...state.messages, leaveMsg], partnerLeft: true, partnerLeftReason: leftReason };
              });
            },
            null // no existing WS after reload
          );
        } else if (isSearching && currentUser) {
          // Auto-resume searching if page reloaded while searching
          get().startSearch();
        }
      },

      registerUser: (username: string, department: DepartmentType, avatarUrl?: string, bio?: string) => {
        const persistentId = getOrCreatePersistentUUID();
        const trimmedUsername = username.trim().slice(0, 12);
        const newUser: UserProfile = {
          id: persistentId,
          username: trimmedUsername,
          department,
          avatar_url: avatarUrl || getAvatarForPseudonym(trimmedUsername),
          bio: bio?.trim() || '',
          status: 'online',
          created_at: new Date().toISOString(),
        };

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_current_user_profile_v1', JSON.stringify(newUser));
            localStorage.setItem('capitalk_user_pseudonym', trimmedUsername);
            localStorage.setItem('capitalk_user_id', persistentId);
            localStorage.setItem('capitalk_anon_user_id', persistentId);
            const raw = localStorage.getItem('capitalk_taken_usernames_v1');
            const takenMap: Record<string, string> = raw ? JSON.parse(raw) : {};
            takenMap[trimmedUsername.toLowerCase()] = persistentId;
            localStorage.setItem('capitalk_taken_usernames_v1', JSON.stringify(takenMap));
          } catch (e) {}
        }

        if (db && isFirebaseConfigured) {
          setDoc(
            doc(db, COLLECTIONS.USERS, persistentId),
            {
              id: persistentId,
              username: trimmedUsername,
              username_lower: trimmedUsername.toLowerCase(),
              department,
              avatar_url: newUser.avatar_url || null,
              bio: newUser.bio || '',
              status: 'online',
              is_banned: false,
              is_admin: false,
              skipped_partner_ids: get().recentPartnerIds || [],
              created_at: newUser.created_at,
              updated_at: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }

        const freedomPosts = get().freedomPosts || [];
        const existingMyIds = get().myPostIds || [];
        const myIdsFromAll = freedomPosts.filter((p) => {
          if (existingMyIds.includes(p.id)) return true;
          if (p.author_id && p.author_id === persistentId) return true;
          const cleanAlias = p.author_alias?.replace(/^@/, '').trim().toLowerCase();
          const cleanUser = trimmedUsername.toLowerCase();
          return cleanAlias && cleanUser && cleanAlias === cleanUser;
        }).map((p) => p.id);

        const mergedIds = Array.from(new Set([...existingMyIds, ...myIdsFromAll]));
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(mergedIds)); } catch (e) {}
        }

        set({ currentUser: newUser, myPostIds: mergedIds, viewState: 'queue' });
      },

      startSearch: () => {
        const { currentUser, queueFilter, bannedUserIds } = get();
        if (!currentUser) {
          set({ viewState: 'register' });
          return;
        }

        if (bannedUserIds.includes(currentUser.id)) {
          set({
            actionToast: {
              type: 'error',
              message: '⛔ Account Suspended: Your access has been restricted by platform moderators.',
            },
            viewState: 'queue',
          });
          return;
        }

        purgeLegacyAdminKeys();
        const isAdmin = Boolean(
          Boolean(getAdminToken()) ||
          currentUser.is_admin === true
        );

        const sanitizedUser: UserProfile = {
          ...currentUser,
          is_admin: isAdmin,
        };

        if (isAdmin && !currentUser.is_admin) {
          set({ currentUser: sanitizedUser });
        }

        roomManager.leaveRoom();

        const startedAtMs = Date.now();
        set({
          isSearching: true,
          searchingTimeSeconds: 0,
          searchStartedAtMs: startedAtMs,
          viewState: 'queue',
          activeRoom: null,
          messages: [],
          partnerLeft: false,
        });

        if (searchTimer) clearInterval(searchTimer);

        searchTimer = setInterval(() => {
          const elapsed = Math.floor((Date.now() - startedAtMs + 100) / 1000);
          set({
            searchingTimeSeconds: elapsed,
            waitingCount: matchmakingEngine.getWaitingCount(),
          });

          if (elapsed >= 35) {
            if (searchTimer) clearInterval(searchTimer);
            get().cancelSearch();
            set({ showQueueTimeoutModal: true });
          }
        }, 1000);

        if (unsubscribeMatch) unsubscribeMatch();

        unsubscribeMatch = matchmakingEngine.onMatchFound((match) => {
          if (searchTimer) clearInterval(searchTimer);

          const myProfile = match.userOne.id === sanitizedUser.id ? match.userOne : match.userTwo;
          const partner = match.userOne.id === sanitizedUser.id ? match.userTwo : match.userOne;

          const newRoom: ChatRoom = {
            id: match.roomId,
            user_one: myProfile,
            user_two: partner,
            started_at: new Date().toISOString(),
            status: 'active',
          };

          const welcomeMsg: ChatMessage = {
            id: 'msg_welcome_' + Date.now(),
            room_id: newRoom.id,
            sender_id: 'system',
            sender_username: 'CapiTalk System',
            message: `You are now connected to ${partner.username} from ${partner.department}`,
            created_at: new Date().toISOString(),
          };

          if (typeof window !== 'undefined') {
            try {
              const audio = new Audio('/audio/sent_msg.webm');
              audio.volume = 0.4;
              audio.play().catch(() => {});
            } catch (e) {}
          }

          set({
            isSearching: false,
            searchingTimeSeconds: 0,
            searchStartedAtMs: null,
            activeRoom: newRoom,
            messages: [welcomeMsg],
            isMatchTransitioning: true,
            viewState: 'chat',
            bayotCount: 0,
          });

          roomManager.setPartnerId(partner.id);
          roomManager.joinRoom(
            match.roomId,
            currentUser,
            (incomingMsg) => {
              set((state) => {
                if (incomingMsg.reaction_update) {
                  if (currentUser && incomingMsg.sender_id === currentUser.id) return state;

                  if (typeof window !== 'undefined') {
                    try {
                      const audio = new Audio('/audio/sent_msg.webm');
                      audio.volume = 0.5;
                      audio.play().catch(() => {});
                    } catch (e) {}
                  }

                  const { message_id, emoji_key } = incomingMsg.reaction_update;
                  const updatedMessages = state.messages.map((m) => {
                    if (m.id !== message_id) return m;
                    const rxns = { ...(m.reactions || {}) };
                    const userList = rxns[emoji_key] || [];
                    const has = userList.includes(incomingMsg.sender_id);
                    const newList = has
                      ? userList.filter((id) => id !== incomingMsg.sender_id)
                      : [...userList, incomingMsg.sender_id];
                    if (newList.length > 0) rxns[emoji_key] = newList;
                    else delete rxns[emoji_key];
                    return { ...m, reactions: rxns };
                  });
                  return { messages: updatedMessages };
                }
                if (state.messages.some((m) => m.id === incomingMsg.id)) return state;
                return { messages: [...state.messages, incomingMsg] };
              });
            },
            (isTyping) => {
              set({ partnerTyping: isTyping });
            },
            (reason?: string) => {
              if (typeof window !== 'undefined') {
                try {
                  const audio = new Audio('/audio/skip_sfx.mp3');
                  audio.volume = 0.6;
                  audio.play().catch(() => {});
                } catch (e) {}
              }
              set((state) => {
                if (state.partnerLeft) return state;
                const partnerId = match.userOne.id === sanitizedUser.id ? match.userTwo.id : match.userOne.id;
                get().addRecentPartner(partnerId);

                const isInactive = reason === 'inactivity';
                const isDisconnected = reason === 'disconnected';
                const isExited = reason === 'exited';
                const isSkipped = reason === 'skipped';

                let msgText = 'Your partner has left the conversation.';
                let leftReason: 'inactivity' | 'left' | 'disconnected' | 'exited' | 'skipped' = 'left';

                if (isInactive) {
                  msgText = 'Your partner has been disconnected due to inactivity.';
                  leftReason = 'inactivity';
                } else if (isDisconnected) {
                  msgText = 'Connection lost: Your partner has disconnected.';
                  leftReason = 'disconnected';
                } else if (isExited) {
                  msgText = 'Your partner has exited the chat.';
                  leftReason = 'exited';
                } else if (isSkipped) {
                  msgText = 'Your partner skipped to another chat.';
                  leftReason = 'skipped';
                }

                const leaveMsg: ChatMessage = {
                  id: 'msg_leave_' + Date.now(),
                  room_id: match.roomId,
                  sender_id: 'system',
                  sender_username: 'CapiTalk System',
                  message: msgText,
                  created_at: new Date().toISOString(),
                };
                return { messages: [...state.messages, leaveMsg], partnerLeft: true, partnerLeftReason: leftReason };
              });
            },
            matchmakingEngine.getWebSocket() // reuse the matchmaking WS connection
          );
        });

        // Persistent skip list (no expiry) + Firestore cross-device persistence
        const rawLocal = typeof window !== 'undefined' ? localStorage.getItem('capitalk_recent_partners_v1') : null;
        let persistedSkippedIds: string[] = [];
        if (rawLocal) {
          try {
            const parsed = JSON.parse(rawLocal);
            if (Array.isArray(parsed)) {
              persistedSkippedIds = parsed
                .map((p: any) => (typeof p === 'string' ? p : p?.partnerId))
                .filter((id: any): id is string => typeof id === 'string' && id.length > 0);
            }
          } catch {}
        }
        const mergedSkippedIds = Array.from(
          new Set([...(get().recentPartnerIds || []), ...persistedSkippedIds, ...(currentUser.skipped_partner_ids || [])])
        ).slice(0, 500);
        set({ recentPartnerIds: mergedSkippedIds });

        matchmakingEngine.joinQueue(currentUser, queueFilter, mergedSkippedIds);
      },

      cancelSearch: () => {
        const { currentUser } = get();
        if (searchTimer) clearInterval(searchTimer);
        if (currentUser) {
          matchmakingEngine.leaveQueue(currentUser.id);
          if (isFirebaseConfigured && db) {
            deleteDoc(doc(db, COLLECTIONS.QUEUE, currentUser.id)).catch(() => {});
          }
        }
        set({ isSearching: false, searchingTimeSeconds: 0, searchStartedAtMs: null, viewState: 'queue' });
      },

      sendMessage: (text?: string, imageUrl?: string, replyTo?: ChatMessage['reply_to'], gameData?: ChatMessage['game_data']) => {
        const { activeRoom, currentUser, messages, profanityStrikes, bannedUserIds, bayotCount } = get();
        if (!activeRoom || !currentUser) return;

        let newBayotCount = bayotCount;
        if (text && text.toLowerCase().includes('bayot')) {
          newBayotCount = bayotCount + 1;
          set({ bayotCount: newBayotCount });
        }

        // Check for profanity in text with repetition count
        const { isProfane, word } = checkProfanity(text || '', newBayotCount);
        let newStrikes = profanityStrikes;
        let isProfaneMsg = false;

        if (isProfane && text) {
          newStrikes = profanityStrikes + 1;
          isProfaneMsg = true;
          set({ profanityStrikes: newStrikes });
        }

        const newMsg: ChatMessage = {
          id: 'msg_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8),
          room_id: activeRoom.id,
          sender_id: currentUser.id,
          sender_username: currentUser.username,
          message: text,
          image_url: imageUrl,
          reply_to: replyTo,
          game_data: gameData,
          is_profane: isProfaneMsg,
          strike_count: isProfaneMsg ? newStrikes : undefined,
          created_at: new Date().toISOString(),
        };

        let updatedMessages = [...messages, newMsg];

        if (isProfaneMsg) {
          if (newStrikes < 3) {
            const warningMsg: ChatMessage = {
              id: 'msg_warn_' + Date.now(),
              room_id: activeRoom.id,
              sender_id: 'system',
              sender_username: 'CapiTalk Moderation',
              message: `⚠️ Profanity Warning (Strike ${newStrikes}/3): Inappropriate language detected ("${word}"). Sending profane language 3 times will result in an automatic account ban.`,
              created_at: new Date().toISOString(),
            };
            updatedMessages = [...updatedMessages, warningMsg];

            set({
              messages: updatedMessages,
              actionToast: {
                type: 'error',
                message: `⚠️ Profanity Warning (Strike ${newStrikes}/3)! 3 strikes will ban your account.`,
              },
            });
          } else {
            // 3 Strikes -> AUTO BAN USER
            const banMsg: ChatMessage = {
              id: 'msg_ban_' + Date.now(),
              room_id: activeRoom.id,
              sender_id: 'system',
              sender_username: 'CapiTalk Moderation',
              message: `⛔ Account Suspended: You have been automatically banned from CapiTalk for repeated profanity violations (3/3 strikes).`,
              created_at: new Date().toISOString(),
            };
            updatedMessages = [...updatedMessages, banMsg];

            const updatedBans = [...new Set([...bannedUserIds, currentUser.id])];
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(updatedBans));
              } catch (e) {}
            }

            set({
              messages: updatedMessages,
              bannedUserIds: updatedBans,
              actionToast: {
                type: 'ban',
                message: '⛔ Account Banned: You have been suspended for repeated profanity violations (3/3 strikes).',
              },
            });

            setTimeout(() => {
              get().leaveRoom();
            }, 2500);
          }
        } else {
          set({ messages: updatedMessages });
        }

        roomManager.sendMessage(newMsg);

        if (typeof window !== 'undefined') {
          try {
            const audio = new Audio('/audio/sent_msg.webm');
            audio.volume = 0.5;
            audio.play().catch(() => {});
          } catch (e) {}
        }

        // If matched with a Bot partner, simulate realistic text response
        const partner = activeRoom.user_two.id === currentUser.id ? activeRoom.user_one : activeRoom.user_two;
        if (partner.id.startsWith('bot_')) {
          setTimeout(() => {
            set({ partnerTyping: true });
          }, 600);

          setTimeout(() => {
            set({ partnerTyping: false });
            const randomReply = BOT_RESPONSES[Math.floor(Math.random() * BOT_RESPONSES.length)];
            const botMsg: ChatMessage = {
              id: 'msg_bot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              room_id: activeRoom.id,
              sender_id: partner.id,
              sender_username: partner.username,
              message: randomReply,
              created_at: new Date().toISOString(),
            };
            set((state) => ({
              messages: [...state.messages, botMsg],
            }));
            roomManager.persistMessage(botMsg);
          }, 1800);
        }
      },

      updateGameInviteStatus: (sessionId: string, status: 'accepted' | 'declined' | 'completed') => {
        const { messages, activeRoom } = get();
        if (!activeRoom) return;

        const updatedMessages = messages.map((msg) => {
          if (msg.game_data && msg.game_data.session_id === sessionId) {
            return {
              ...msg,
              game_data: {
                ...msg.game_data,
                status,
              },
            };
          }
          return msg;
        });

        set({ messages: updatedMessages });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_msgs_v4_' + activeRoom.id, JSON.stringify(updatedMessages));
          } catch (e) {}
        }
      },

      toggleReaction: (messageId: string, emojiKey: string) => {
        const { messages, currentUser, activeRoom } = get();
        if (!currentUser || !activeRoom) return;

        if (typeof window !== 'undefined') {
          try {
            const audio = new Audio('/audio/sent_msg.webm');
            audio.volume = 0.5;
            audio.play().catch(() => {});
          } catch (e) {}
        }

        const updatedMessages = messages.map((msg) => {
          if (msg.id !== messageId) return msg;

          const currentReactions = msg.reactions || {};
          const userList = currentReactions[emojiKey] || [];
          const hasReacted = userList.includes(currentUser.id);

          let updatedUserList: string[];
          if (hasReacted) {
            updatedUserList = userList.filter((id) => id !== currentUser.id);
          } else {
            updatedUserList = [...userList, currentUser.id];
          }

          const newReactions = { ...currentReactions };
          if (updatedUserList.length > 0) {
            newReactions[emojiKey] = updatedUserList;
          } else {
            delete newReactions[emojiKey];
          }

          return { ...msg, reactions: newReactions };
        });

        set({ messages: updatedMessages });

        roomManager.sendMessage({
          id: 'rxn_' + Date.now(),
          room_id: activeRoom.id,
          sender_id: currentUser.id,
          sender_username: currentUser.username,
          created_at: new Date().toISOString(),
          reaction_update: {
            message_id: messageId,
            emoji_key: emojiKey,
          },
        } as any);
      },

      sendTypingSignal: (isTyping: boolean) => {
        roomManager.sendTypingSignal(isTyping);
      },

      nextMatch: () => {
        const { activeRoom, currentUser } = get();
        if (typeof window !== 'undefined') {
          try {
            const audio = new Audio('/audio/skip_sfx.mp3');
            audio.volume = 0.6;
            audio.play().catch(() => {});
          } catch (e) {}
        }
        if (activeRoom && currentUser) {
          const partnerId = activeRoom.user_one.id === currentUser.id ? activeRoom.user_two.id : activeRoom.user_one.id;
          get().addRecentPartner(partnerId);
          roomManager.sendSkipSignal('skipped');
          roomManager.leaveRoom();
        }
        set({ partnerLeft: false, partnerLeftReason: null });
        get().startSearch();
      },

      leaveRoom: () => {
        const { currentUser, activeRoom } = get();
        if (typeof window !== 'undefined') {
          try {
            const audio = new Audio('/audio/skip_sfx.mp3');
            audio.volume = 0.6;
            audio.play().catch(() => {});
          } catch (e) {}
        }
        if (activeRoom && currentUser) {
          const partnerId = activeRoom.user_one.id === currentUser.id ? activeRoom.user_two.id : activeRoom.user_one.id;
          get().addRecentPartner(partnerId);
          roomManager.sendSkipSignal('exited');
          roomManager.leaveRoom();
        }
        if (currentUser) {
          matchmakingEngine.leaveQueue(currentUser.id);
          if (isFirebaseConfigured && db) {
            deleteDoc(doc(db, COLLECTIONS.QUEUE, currentUser.id)).catch(() => {});
          }
        }
        set({ activeRoom: null, messages: [], viewState: 'queue', partnerLeft: false, partnerLeftReason: null, bayotCount: 0 });
      },

      reportPartner: (reason: string, description: string) => {
        const { activeRoom, currentUser, reports, blockedUserIds } = get();
        if (!activeRoom || !currentUser) return;

        const partner = activeRoom.user_two.id === currentUser.id ? activeRoom.user_one : activeRoom.user_two;
        get().addRecentPartner(partner.id);

        const newReport: UserReport = {
          id: 'rep_' + Math.random().toString(36).substring(2, 9),
          reporter_id: currentUser.id,
          reporter_username: currentUser.username,
          reported_user_id: partner.id,
          reported_username: partner.username,
          reason,
          description,
          status: 'pending',
          created_at: new Date().toISOString(),
        };

        const updatedReports = [newReport, ...reports];
        const updatedBlocked = [...new Set([...blockedUserIds, partner.id])];
        const newBlockedInfo: BlockedUserInfo = {
          id: partner.id,
          username: partner.username,
          department: partner.department,
          avatar_url: partner.avatar_url,
          blocked_at: new Date().toISOString(),
        };
        const updatedBlockedUsers = [
          newBlockedInfo,
          ...(get().blockedUsers || []).filter((u) => u.id !== partner.id),
        ];

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(updatedReports));
          } catch (e) {}
        }

        if (isFirebaseConfigured && db) {
          setDoc(doc(db, COLLECTIONS.REPORTS, newReport.id), {
            id: newReport.id,
            reporter_id: newReport.reporter_id,
            reporter_username: newReport.reporter_username,
            reported_user_id: newReport.reported_user_id,
            reported_username: newReport.reported_username,
            reason: newReport.reason,
            description: newReport.description,
            status: 'pending',
            created_at: newReport.created_at,
          }).catch(() => {});
        }

        // Send real-time WS report broadcast if connection available
        try {
          const ws = matchmakingEngine.getWebSocket();
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'REPORT_SUBMITTED', report: newReport }));
          }
        } catch (e) {}

        set({
          reports: updatedReports,
          blockedUserIds: updatedBlocked,
          blockedUsers: updatedBlockedUsers,
          actionToast: {
            type: 'report',
            message: `⚠️ Report submitted for ${partner.username}. Thank you for keeping CapiTalk safe.`,
          },
        });
        get().nextMatch();
      },

      blockPartner: () => {
        const { activeRoom, currentUser, blockedUserIds, blockedUsers } = get();
        if (!activeRoom || !currentUser) return;

        const partner = activeRoom.user_two.id === currentUser.id ? activeRoom.user_one : activeRoom.user_two;
        const updatedBlocked = [...new Set([...blockedUserIds, partner.id])];
        const newBlockedInfo: BlockedUserInfo = {
          id: partner.id,
          username: partner.username,
          department: partner.department,
          avatar_url: partner.avatar_url,
          blocked_at: new Date().toISOString(),
        };
        const updatedBlockedUsers = [
          newBlockedInfo,
          ...(blockedUsers || []).filter((u) => u.id !== partner.id),
        ];

        if (isFirebaseConfigured && db) {
          const blockDocId = `${currentUser.id}_${partner.id}`;
          setDoc(
            doc(db, COLLECTIONS.BLOCKS, blockDocId),
            {
              blocker_id: currentUser.id,
              blocked_id: partner.id,
              created_at: new Date().toISOString(),
            },
            { merge: true }
          ).catch((err) => {
            console.error('[Firestore Block Error]', err?.message || err);
          });
        }

        set({
          blockedUserIds: updatedBlocked,
          blockedUsers: updatedBlockedUsers,
          actionToast: {
            type: 'block',
            message: `🚫 ${partner.username} blocked. You will no longer be paired with them.`,
          },
        });
        get().nextMatch();
      },

      unblockUser: (userId: string) => {
        const { currentUser, blockedUserIds, blockedUsers } = get();
        const unblockedUser = (blockedUsers || []).find((u) => u.id === userId);
        const name = unblockedUser ? unblockedUser.username : 'Student';

        const updatedBlockedIds = (blockedUserIds || []).filter((id) => id !== userId);
        const updatedBlockedUsers = (blockedUsers || []).filter((u) => u.id !== userId);

        if (isFirebaseConfigured && db && currentUser) {
          deleteDoc(doc(db, COLLECTIONS.BLOCKS, `${currentUser.id}_${userId}`)).catch(() => {});
          deleteDoc(doc(db, COLLECTIONS.BLOCKS, `${userId}_${currentUser.id}`)).catch(() => {});
        }

        set({
          blockedUserIds: updatedBlockedIds,
          blockedUsers: updatedBlockedUsers,
          actionToast: {
            type: 'info',
            message: `✅ ${name} unblocked. You can now match with them again.`,
          },
        });
      },

      unblockAllUsers: () => {
        const { currentUser } = get();
        if (isFirebaseConfigured && db && currentUser) {
          const firestoreDb = db;
          Promise.all([
            getDocs(query(collection(firestoreDb, COLLECTIONS.BLOCKS), where('blocker_id', '==', currentUser.id))),
            getDocs(query(collection(firestoreDb, COLLECTIONS.BLOCKS), where('blocked_id', '==', currentUser.id))),
          ])
            .then(([snapA, snapB]) => {
              const batch = writeBatch(firestoreDb);
              snapA.docs.forEach((d) => batch.delete(d.ref));
              snapB.docs.forEach((d) => batch.delete(d.ref));
              return batch.commit();
            })
            .catch(() => {});
        }

        set({
          blockedUserIds: [],
          blockedUsers: [],
          actionToast: {
            type: 'info',
            message: `✅ All blocked users have been unblocked.`,
          },
        });
      },

      triggerBotMatch: () => {
        const { currentUser, queueFilter } = get();
        if (!currentUser) return;
        matchmakingEngine.triggerManualBotMatch(currentUser, queueFilter);
      },

      reportFreedomPost: (postId: string, postAuthorAlias: string, postMessage: string, reason: string, description: string) => {
        const { currentUser, reports } = get();
        const reporterId = currentUser ? currentUser.id : 'guest_' + Date.now();
        const reporterUsername = currentUser ? currentUser.username : 'Anonymous Student';

        const newReport: UserReport = {
          id: 'rep_post_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          reporter_id: reporterId,
          reporter_username: reporterUsername,
          reported_user_id: 'wall_author_' + postId,
          reported_username: postAuthorAlias || 'Anon Student',
          reason,
          description,
          status: 'pending',
          target_type: 'freedom_post',
          post_id: postId,
          post_author_alias: postAuthorAlias,
          post_message: postMessage,
          created_at: new Date().toISOString(),
        };

        const updatedReports = [newReport, ...reports];

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(updatedReports));
          } catch (e) {}
        }

        if (isFirebaseConfigured && db) {
          setDoc(doc(db, COLLECTIONS.REPORTS, newReport.id), {
            id: newReport.id,
            reporter_id: newReport.reporter_id,
            reporter_username: newReport.reporter_username,
            reported_user_id: newReport.reported_user_id,
            reported_username: newReport.reported_username,
            reason: newReport.reason,
            description: newReport.description,
            status: 'pending',
            target_type: 'freedom_post',
            post_id: postId,
            created_at: newReport.created_at,
          }).catch(() => {});
        }

        try {
          const ws = matchmakingEngine.getWebSocket();
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'REPORT_SUBMITTED', report: newReport }));
          }
        } catch (e) {}

        set({
          reports: updatedReports,
          actionToast: {
            type: 'report',
            message: `⚠️ Campus wall note reported. CapiTalk moderators will review it shortly.`,
          },
        });
      },

      resolveReport: (reportId: string, action: 'dismiss' | 'ban' | 'delete_post', adminRemark?: string) => {
        const { reports, bannedUserIds, deleteFreedomPost, addWallNotification } = get();
        const targetReport = reports.find((r) => r.id === reportId);

        if (action === 'delete_post' && targetReport?.post_id) {
          deleteFreedomPost(targetReport.post_id);
        }

        const defaultRemark =
          action === 'delete_post'
            ? 'Admin reviewed the report: Note was deleted for community guideline violation.'
            : action === 'ban'
            ? 'Admin reviewed the report: User account was issued an official warning & ban.'
            : 'Admin reviewed the report and dismissed it as no violation was found.';

        const remarkText = adminRemark && adminRemark.trim() ? adminRemark.trim() : defaultRemark;

        const updatedReports = reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: (action === 'ban' || action === 'delete_post') ? ('reviewed' as const) : ('dismissed' as const),
                admin_remark: remarkText,
              }
            : r
        );

        let updatedBans = bannedUserIds;
        if (action === 'ban' && targetReport) {
          updatedBans = [...new Set([...bannedUserIds, targetReport.reported_user_id])];
        }

        if (broadcastChannel && targetReport) {
          try {
            broadcastChannel.postMessage({
              type: 'FREEDOM_WALL_ADMIN_REMARK',
              postId: targetReport.post_id || 'admin_action',
              messageSnippet: targetReport.post_message ? targetReport.post_message.slice(0, 60) : 'Reported Content',
              adminRemark: remarkText,
              reportedUsername: targetReport.reported_username,
              reporterUsername: targetReport.reporter_username,
            });
          } catch (e) {}
        }

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(updatedReports));
            if (action === 'ban') {
              localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(updatedBans));
            }
          } catch (e) {}
        }

        const adminToken = getAdminToken();
        if (adminToken) {
          fetch('/api/admin/dashboard', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-token': adminToken,
            },
            body: JSON.stringify({
              action: 'resolve_report',
              reportId,
              resolution: action,
              adminRemark: remarkText,
              reportedUserId: targetReport?.reported_user_id,
            }),
          }).catch(() => {});
        }

        set({
          reports: updatedReports,
          bannedUserIds: updatedBans,
          actionToast: {
            type: action === 'ban' ? 'ban' : 'announcement',
            message:
              action === 'delete_post'
                ? '🗑️ Reported note deleted & Admin remark notification sent.'
                : action === 'ban'
                ? '🚫 Student user banned & Admin warning remark sent.'
                : 'Report dismissed & notification updated.',
          },
        });
      },

      toggleBanUser: (userId: string) => {
        get().banUserWithIP(userId);
      },

      banUserWithIP: async (targetIdentifier: string, targetIp?: string, reason?: string) => {
        const cleanTarget = targetIdentifier.trim();
        if (!cleanTarget) return;

        const { bannedUserIds, clientIp } = get();
        const effectiveIp = targetIp || (cleanTarget.includes('.') || cleanTarget.includes(':') ? cleanTarget : clientIp);
        const banReason = reason || 'Restricted by CapiTalk Administrator.';

        const isCurrentlyBanned = bannedUserIds.includes(cleanTarget);
        const updatedBans = isCurrentlyBanned
          ? bannedUserIds.filter((id) => id !== cleanTarget)
          : [...bannedUserIds, cleanTarget];

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_bans_v5', JSON.stringify(updatedBans));
          } catch (e) {}
        }

        // HTML5 BroadcastChannel multi-tab real-time notify
        if (broadcastChannel) {
          try {
            if (isCurrentlyBanned) {
              broadcastChannel.postMessage({
                type: 'USER_UNBANNED',
                unbannedTarget: cleanTarget,
              });
            } else {
              broadcastChannel.postMessage({
                type: 'USER_BANNED',
                bannedTarget: cleanTarget,
                bannedIp: effectiveIp,
                banReason,
              });
            }
          } catch (e) {}
        }

        const adminToken = getAdminToken();
        if (adminToken) {
          fetch('/api/admin/dashboard', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-token': adminToken,
            },
            body: JSON.stringify({
              action: isCurrentlyBanned ? 'unban' : 'ban',
              target: cleanTarget,
              ip: effectiveIp,
              reason: banReason,
            }),
          }).catch(() => {});
        }

        set({
          bannedUserIds: updatedBans,
          actionToast: {
            type: isCurrentlyBanned ? 'announcement' : 'ban',
            message: isCurrentlyBanned
              ? `User/IP "${cleanTarget}" unbanned successfully.`
              : `🚫 User/IP "${cleanTarget}" banned in real-time.`,
          },
        });

        if (isCurrentlyBanned) {
          get().checkBanStatus();
        }
      },

      addFreedomPost: async (postData, honeypot, deviceId) => {
        const { freedomPosts, currentUser, requireNoteApproval } = get();
        const currentUserId = currentUser ? currentUser.id : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || 'anon' : 'anon');
        const newPost: FreedomPost = {
          id: (postData as any).id || ('post_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
          author_id: currentUserId,
          author_alias: postData.author_alias || (currentUser ? currentUser.username : 'Anon Student'),
          department: postData.department || (currentUser ? currentUser.department : 'General'),
          author_avatar: postData.author_avatar || currentUser?.avatar_url || getAvatarForPseudonym(postData.author_alias || 'Anon'),
          author_bio: postData.author_bio || currentUser?.bio || '',
          title: postData.title?.trim() || undefined,
          message: postData.message,
          color: postData.color || '#ffc900',
          song_title: postData.song_title,
          song_artist: postData.song_artist,
          song_image_url: postData.song_image_url,
          song_preview_url: postData.song_preview_url,
          song_link: postData.song_link,
          dedicated_to: postData.dedicated_to,
          poll_question: postData.poll_question,
          poll_options: postData.poll_options,
          image_url: postData.image_type === 'gif' ? postData.image_url : undefined,
          image_type: postData.image_type === 'gif' ? 'gif' : undefined,
          likes_count: 0,
          comments_count: 0,
          liked_by_users: [],
          is_admin: !!postData.is_admin,
          status: postData.is_admin || !requireNoteApproval ? 'approved' : 'pending',
          created_at: new Date().toISOString(),
        };

        try {
          const adminToken = getAdminToken();
          const res = await fetch('/api/freedom-wall/post', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'x-device-id': deviceId || 'unknown',
              ...(adminToken ? { 'x-admin-token': adminToken } : {}),
            },
            body: JSON.stringify({ honeypot, postData: newPost })
          });
          
          if (!res.ok) {
            let errorMsg = `Server error (${res.status})`;
            try {
              const errorData = await res.json();
              if (errorData && errorData.error) errorMsg = errorData.error;
            } catch (e) {
              try {
                const text = await res.text();
                if (text) errorMsg = text;
              } catch (e2) {}
            }
            console.error('Failed to publish note to server:', errorMsg);
            set({
              actionToast: {
                type: 'error',
                message: errorMsg,
              },
            });
            return false;
          }

          let serverImageUrl: string | undefined = undefined;
          let serverStatus: FreedomPost['status'] | undefined = undefined;
          let serverRequireApproval: boolean | undefined = undefined;
          try {
            const resJson = await res.json();
            if (resJson && resJson.imageUrl) {
              serverImageUrl = resJson.imageUrl;
            }
            if (
              resJson?.post?.status === 'approved' ||
              resJson?.post?.status === 'pending' ||
              resJson?.post?.status === 'rejected'
            ) {
              serverStatus = resJson.post.status;
            }
            if (typeof resJson?.requireNoteApproval === 'boolean') {
              serverRequireApproval = resJson.requireNoteApproval;
            }
          } catch (e) {}

          if (typeof serverRequireApproval === 'boolean') {
            set({ requireNoteApproval: serverRequireApproval });
          }

          const resolvedStatus: FreedomPost['status'] = serverStatus || newPost.status;
          const finalizedPost: FreedomPost = {
            ...newPost,
            status: resolvedStatus,
            ...(serverImageUrl ? { image_url: serverImageUrl } : {}),
          };

          // ONLY update local state and broadcast after server approves the post
          const currentList = get().freedomPosts;
          const updated = [finalizedPost, ...currentList];
          const updatedMyPostIds = [finalizedPost.id, ...get().myPostIds];

          if (finalizedPost.author_alias) {
            get().addPseudonym(finalizedPost.author_alias);
          }

          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(updated));
              localStorage.setItem('capitalk_my_post_ids_v1', JSON.stringify(updatedMyPostIds));
            } catch (e) {}
          }

          if (broadcastChannel) {
            try {
              broadcastChannel.postMessage({ type: 'FREEDOM_WALL_UPDATE', posts: updated });
            } catch (e) {}
          }

          set({
            freedomPosts: updated,
            myPostIds: updatedMyPostIds,
            ...(resolvedStatus === 'approved'
              ? { totalActiveFreedomPostsCount: Math.max(get().totalActiveFreedomPostsCount, 0) + 1 }
              : {}),
            actionToast: {
              type: 'announcement',
              message: postData.is_admin
                ? (postData.dedicated_to ? '✨ Admin song dedication published!' : '✨ Admin post published to Freedom Wall!')
                : resolvedStatus === 'approved'
                ? (postData.dedicated_to ? '🎵 Song Dedication Published! Now live on Music Wall.' : '✨ Note Published! Your note is now live on the Freedom Wall.')
                : (postData.dedicated_to ? '🎵 Song Dedication Submitted! Pending review.' : '⏳ Note Submitted! Your note is pending admin review and will be visible once approved.'),
            },
          });
          return true;
        } catch (e: any) {
          console.error('Error posting note:', e);
          set({
            actionToast: {
              type: 'error',
              message: e?.message || 'Network error while posting.',
            },
          });
          return false;
        }
      },

      approveFreedomPost: (postId: string) => {
        if (!getAdminToken()) {
          set({
            actionToast: {
              type: 'error',
              message: '⛔ Admin session required. Please log in again before moderating notes.',
            },
          });
          return;
        }
        const { freedomPosts } = get();
        const target = freedomPosts.find((p) => p.id === postId);
        if (!target) return;

        if (!queuedApprovals.has(postId)) {
          queuedApprovals.set(postId, target);
        }

        if (target.status !== 'approved') {
          const updated = freedomPosts.map((post) =>
            post.id === postId ? { ...post, status: 'approved' as const } : post
          );
          persistFreedomWallState(updated);
          set({
            freedomPosts: updated,
            totalActiveFreedomPostsCount: Math.max(get().totalActiveFreedomPostsCount, 0) + 1,
          });
        }

        if (queuedApprovals.size >= 20) {
          void flushQueuedApprovals(get, set);
          return;
        }
        if (approveFlushTimer) clearTimeout(approveFlushTimer);
        approveFlushTimer = setTimeout(() => {
          void flushQueuedApprovals(get, set);
        }, 150);
      },

      approveFreedomPostsBatch: async (postIds: string[]) => {
        const cleanIds = Array.from(new Set(postIds.filter(Boolean)));
        if (cleanIds.length === 0) return;

        if (!getAdminToken()) {
          set({
            actionToast: {
              type: 'error',
              message: '⛔ Admin session required. Please log in again before moderating notes.',
            },
          });
          return;
        }

        const { freedomPosts } = get();
        const idSet = new Set(cleanIds);
        const matchingPosts = freedomPosts.filter((p) => idSet.has(p.id) && p.status !== 'approved');
        if (matchingPosts.length === 0) return;

        matchingPosts.forEach((post) => {
          if (!queuedApprovals.has(post.id)) {
            queuedApprovals.set(post.id, post);
          }
        });

        const updated = freedomPosts.map((post) =>
          idSet.has(post.id) ? { ...post, status: 'approved' as const } : post
        );
        persistFreedomWallState(updated);
        set({
          freedomPosts: updated,
          totalActiveFreedomPostsCount: Math.max(get().totalActiveFreedomPostsCount, 0) + matchingPosts.length,
        });

        await flushQueuedApprovals(get, set);
      },

      deleteFreedomPost: (postId: string) => {
        const { freedomPosts, myPostIds, myPseudonyms, currentUser } = get();
        const target = freedomPosts.find((p) => p.id === postId);
        const updated = freedomPosts.filter((p) => p.id !== postId);
        const updatedMyPostIds = (myPostIds || []).filter((id) => id !== postId);
        if (target && target.status !== 'pending' && target.status !== 'rejected') {
          set({
            totalActiveFreedomPostsCount: Math.max(0, get().totalActiveFreedomPostsCount - 1),
          });
        }
        const userId =
          currentUser?.id ||
          (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') : '') ||
          '';
        void syncModerationMutation({
          nextPosts: updated,
          prevPosts: freedomPosts,
          targetPostIds: [postId],
          nextMyPostIds: updatedMyPostIds,
          prevMyPostIds: myPostIds,
          body: {
            action: 'delete',
            postId,
            userId,
            pseudonyms: myPseudonyms || [],
          },
          requireAdmin: false,
          successMessage: '🗑️ Freedom Wall note deleted successfully.',
          getState: get,
          setState: set,
        });
      },

      togglePinFreedomPost: (postId: string) => {
        const { freedomPosts } = get();
        const target = freedomPosts.find((p) => p.id === postId);
        if (!target) return;

        const isNowPinned = !target.is_pinned;
        const nowIso = new Date().toISOString();
        const updated = freedomPosts.map((post) =>
          post.id === postId
            ? { ...post, is_pinned: isNowPinned, pinned_at: isNowPinned ? nowIso : undefined }
            : post
        );
        void syncModerationMutation({
          nextPosts: updated,
          prevPosts: freedomPosts,
          targetPostIds: [postId],
          body: { action: 'pin', postId, isPinned: isNowPinned },
          requireAdmin: true,
          successMessage: isNowPinned ? '📌 Note pinned to top of Freedom Wall!' : '📌 Note unpinned from Freedom Wall.',
          getState: get,
          setState: set,
        });
      },

      likeFreedomPost: (postId: string) => {
        const { freedomPosts, currentUser } = get();
        const userId = currentUser
          ? currentUser.id
          : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'guest_anon');
        const targetPost = freedomPosts.find((p) => p.id === postId);

        const updated = freedomPosts.map((post) => {
          if (post.id !== postId) return post;
          const likedUsers = post.liked_by_users || [];
          const hasLiked = likedUsers.includes(userId);

          let newLikedUsers: string[];
          if (hasLiked) {
            newLikedUsers = likedUsers.filter((id) => id !== userId);
          } else {
            newLikedUsers = [...likedUsers, userId];
          }

          // Update liked_by_profiles map: add or remove the current user's profile
          const profiles = { ...(post.liked_by_profiles || {}) };
          if (hasLiked) {
            delete profiles[userId];
          } else {
            const username = currentUser ? currentUser.username : `Student #${userId.slice(-4)}`;
            const department = currentUser ? currentUser.department : 'General';
            const avatar_url = currentUser?.avatar_url || getAvatarForPseudonym(username);
            profiles[userId] = {
              username,
              department,
              avatar_url,
            };
          }

          return {
            ...post,
            liked_by_users: newLikedUsers,
            liked_by_profiles: profiles,
            likes_count: newLikedUsers.length,
          };
        });

        const isNewLike = targetPost && !targetPost.liked_by_users?.includes(userId);

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'FREEDOM_WALL_UPDATE', posts: updated });
            if (isNewLike && targetPost) {
              const actorUsername = currentUser?.username || 'CU Student';
              const actorAlias = `@${actorUsername}`;
              const actorAvatar = currentUser?.avatar_url || getAvatarForPseudonym(actorUsername);
              broadcastChannel.postMessage({
                type: 'FREEDOM_WALL_LIKE',
                postId,
                actorAlias,
                actorUsername,
                actorAvatar,
                actorDept: currentUser?.department || 'Engineering',
                messageSnippet: targetPost.message.slice(0, 60),
                likerId: userId,
                targetAuthorId: targetPost.author_id,
                targetAuthorAlias: targetPost.author_alias,
              });
            }
          } catch (e) {}
        }

        if (db && isFirebaseConfigured) {
          const updatedPost = updated.find((p) => p.id === postId);
          if (updatedPost) {
            updateDoc(doc(db, COLLECTIONS.FREEDOM_POSTS, postId), {
              likes_count: updatedPost.likes_count,
              liked_by_users: updatedPost.liked_by_users,
              liked_by_profiles: updatedPost.liked_by_profiles || {},
            }).catch((err) => {
              console.error('Error updating post like in Firestore:', err);
            });

            if (isNewLike && targetPost) {
              const actorUsername = currentUser?.username || 'CU Student';
              const actorAlias = `@${actorUsername}`;
              const actorAvatar = currentUser?.avatar_url || getAvatarForPseudonym(actorUsername);
              const targetUserId = targetPost.author_id || targetPost.id;
              const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);

              setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notifId), {
                id: notifId,
                target_user_id: targetUserId,
                target_keys: buildNotificationTargetKeys(targetUserId, targetPost.author_alias),
                post_id: postId,
                type: 'like',
                actor_alias: actorAlias,
                actor_username: actorUsername,
                actor_avatar: actorAvatar,
                actor_department: currentUser?.department || 'Engineering',
                message_snippet: targetPost.message.slice(0, 60),
                read: false,
                created_at: new Date().toISOString(),
              }).catch(() => {});
            }
          }
        }

        set({ freedomPosts: updated });
      },

      voteFreedomPoll: (postId: string, optionId: string) => {
        const { freedomPosts, currentUser } = get();
        const userId = currentUser
          ? currentUser.id
          : (typeof window !== 'undefined' ? localStorage.getItem('capitalk_user_id') || getOrCreatePersistentUUID() : 'guest_anon');

        const targetPost = freedomPosts.find((p) => p.id === postId);
        if (!targetPost || !targetPost.poll_options || targetPost.poll_options.length === 0) return;

        const alreadyVotedOption = targetPost.poll_options.find((opt) => opt.voted_users?.includes(userId));
        if (alreadyVotedOption && alreadyVotedOption.id === optionId) return;

        const updatedOptions = targetPost.poll_options.map((opt) => {
          const votedUsers = opt.voted_users || [];
          const isTargetOpt = opt.id === optionId;
          const isPrevOpt = alreadyVotedOption && opt.id === alreadyVotedOption.id;

          let newVotedUsers = votedUsers;
          if (isPrevOpt) {
            newVotedUsers = votedUsers.filter((id) => id !== userId);
          }
          if (isTargetOpt) {
            newVotedUsers = [...newVotedUsers.filter((id) => id !== userId), userId];
          }

          return {
            ...opt,
            voted_users: newVotedUsers,
            votes_count: newVotedUsers.length,
          };
        });

        const updated = freedomPosts.map((post) => {
          if (post.id !== postId) return post;
          return {
            ...post,
            poll_options: updatedOptions,
          };
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_freedom_wall_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'FREEDOM_WALL_UPDATE', posts: updated });
          } catch (e) {}
        }

        if (db && isFirebaseConfigured) {
          const updatedPost = updated.find((p) => p.id === postId);
          if (updatedPost) {
            updateDoc(doc(db, COLLECTIONS.FREEDOM_POSTS, postId), {
              poll_options: updatedPost.poll_options || [],
            }).catch(() => {});
          }
        }

        set({ freedomPosts: updated });
      },

      clearToast: () => set({ actionToast: null }),
      setActionToast: (toast) => set({ actionToast: toast }),

      broadcastAnnouncement: (message: string) => {
        const announcementObj = {
          id: 'ann_' + Date.now(),
          message: message.trim(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_announcement_v5', JSON.stringify(announcementObj));
          } catch (e) {}
        }

        // 1. Post to HTML5 BroadcastChannel for instant cross-tab sync
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({ type: 'ANNOUNCEMENT_BROADCAST', announcement: announcementObj });
          } catch (e) {}
        }

        // 2. Ensure WebSocket is connected and send real-time broadcast
        try {
          matchmakingEngine.connect(() => {
            const ws = matchmakingEngine.getWebSocket();
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ANNOUNCEMENT', announcement: announcementObj }));
            }
          });
        } catch (e) {}

        // 3. Persist broadcast via verified Admin API route
        const adminToken = getAdminToken();
        if (adminToken) {
          fetch('/api/admin/dashboard', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-token': adminToken,
            },
            body: JSON.stringify({
              action: 'broadcast',
              id: announcementObj.id,
              message: message.trim(),
            }),
          }).catch(() => {});
        }

        const { activeRoom, messages } = get();
        let updatedMessages = messages;
        if (activeRoom) {
          const annMsgId = 'msg_ann_' + announcementObj.id;
          if (!updatedMessages.some((m) => m.id === annMsgId)) {
            const annMsg: ChatMessage = {
              id: annMsgId,
              room_id: activeRoom.id,
              sender_id: 'system_announcement',
              sender_username: '📢 Campus Announcement',
              message: message.trim(),
              created_at: new Date().toISOString(),
            };
            updatedMessages = [...updatedMessages, annMsg];
            try {
              roomManager.injectSystemMessage(annMsg);
            } catch (e) {}
          }
        }

        set({
          systemAnnouncement: announcementObj,
          messages: updatedMessages,
          actionToast: { type: 'announcement', message: '📢 Campus announcement broadcast live to all students!' },
        });
      },

      dismissAnnouncement: () => {
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('capitalk_shared_announcement_v5');
          } catch (e) {}
        }
        set({ systemAnnouncement: null });
      },

      submitFeedback: ({ category, rating, message }) => {
        const { currentUser, feedbackList } = get();
        const newFeedback: UserFeedback = {
          id: 'fb_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          user_id: currentUser?.id,
          username: currentUser?.username || 'Anonymous Student',
          category,
          rating,
          message: message.trim(),
          created_at: new Date().toISOString(),
        };

        const updated = [newFeedback, ...feedbackList];
        set({
          feedbackList: updated,
          showFeedbackModal: false,
          actionToast: { type: 'announcement', message: '🎉 Thank you! Your feedback has been received.' },
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_feedback_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        if (db && isFirebaseConfigured) {
          setDoc(doc(db, COLLECTIONS.FEEDBACK, newFeedback.id), {
            id: newFeedback.id,
            user_id: newFeedback.user_id || null,
            username: newFeedback.username,
            category: newFeedback.category,
            rating: newFeedback.rating,
            message: newFeedback.message,
            created_at: newFeedback.created_at,
          }).catch(() => {});
        }
      },

      bookLoudspeakerSlot: (bookingInput) => {
        const id = 'ls_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
        const isInstant = bookingInput.scheduled_at === 'instant' || new Date(bookingInput.scheduled_at).getTime() <= Date.now() + 1500;
        const scheduledTime = isInstant
          ? new Date().toISOString()
          : bookingInput.scheduled_at;

        const newBooking: LoudspeakerBooking = {
          ...bookingInput,
          id,
          scheduled_at: scheduledTime,
          status: isInstant ? 'live' : 'scheduled',
          reaction_counts: { fire: 0, heart: 0, clap: 0, horn: 0 },
          created_at: new Date().toISOString(),
        };

        const currentBookings = (get().loudspeakerBookings || []).filter((b) => b.id !== 'ls_sample_1');
        const updated = [...currentBookings, newBooking];

        set({
          loudspeakerBookings: updated,
          activeLoudspeaker: isInstant ? newBooking : get().activeLoudspeaker,
          showLoudspeakerModal: false,
          actionToast: {
            type: 'announcement',
            message: isInstant
              ? `Broadcast live right now across the campus!`
              : `Loudspeaker broadcast booked for ${newBooking.slot_label || 'your chosen slot'}!`,
          },
        });

        if (isInstant) {
          try { playLoudspeakerChime(); } catch (e) {}
        }

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_loudspeaker_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        // 1. Send to local WebSocket server
        matchmakingEngine.sendWs({
          type: 'LOUDSPEAKER_BOOK',
          booking: newBooking,
        });

        // 2. Broadcast across open browser tabs
        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({
              type: 'LOUDSPEAKER_BOOKINGS_UPDATED',
              bookings: updated,
            });
            if (isInstant) {
              broadcastChannel.postMessage({
                type: 'LOUDSPEAKER_LIVE_START',
                booking: newBooking,
              });
            }
          } catch (e) {}
        }

        // 3. Emit via active room channel if in a room
        if (isInstant) {
          try {
            roomManager.sendLoudspeakerEvent('start', { booking: newBooking });
          } catch (e) {}
        }

        // 4. Persist to Cloud Firestore for cross-device consistency
        if (db && isFirebaseConfigured) {
          setDoc(
            doc(db, COLLECTIONS.LOUDSPEAKER_BOOKINGS, newBooking.id),
            {
              id: newBooking.id,
              user_id: newBooking.user_id,
              author_alias: newBooking.author_alias,
              department: newBooking.department,
              message: newBooking.message,
              theme_color: newBooking.theme_color || null,
              song_title: newBooking.song_title || null,
              song_artist: newBooking.song_artist || null,
              song_preview_url: newBooking.song_preview_url || null,
              scheduled_at: newBooking.scheduled_at,
              slot_label: newBooking.slot_label || null,
              duration_seconds: newBooking.duration_seconds || 30,
              status: newBooking.status,
              reaction_counts: newBooking.reaction_counts,
              created_at: newBooking.created_at,
            },
            { merge: true }
          ).catch((err) => {
            console.warn('[Loudspeaker Firestore Error]', err?.message || err);
          });
        }
      },

      cancelLoudspeakerBooking: (bookingId: string) => {
        const currentBookings = (get().loudspeakerBookings || []).filter((b) => b.id !== 'ls_sample_1');
        const updated = currentBookings.map((b) =>
          b.id === bookingId ? { ...b, status: 'cancelled' as const } : b
        );

        set({
          loudspeakerBookings: updated,
          actionToast: { type: 'info', message: 'Loudspeaker broadcast reservation cancelled.' },
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('capitalk_shared_loudspeaker_v1', JSON.stringify(updated));
          } catch (e) {}
        }

        matchmakingEngine.sendWs({
          type: 'LOUDSPEAKER_CANCEL',
          bookingId,
        });

        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({
              type: 'LOUDSPEAKER_BOOKINGS_UPDATED',
              bookings: updated,
            });
          } catch (e) {}
        }

        try {
          roomManager.sendLoudspeakerEvent('end', {});
        } catch (e) {}

        if (db && isFirebaseConfigured) {
          updateDoc(doc(db, COLLECTIONS.LOUDSPEAKER_BOOKINGS, bookingId), {
            status: 'cancelled',
          }).catch(() => {});
        }
      },

      reactToLoudspeaker: (emoji: 'fire' | 'heart' | 'clap' | 'horn') => {
        const active = get().activeLoudspeaker;
        if (!active) return;

        const burst = {
          id: 'burst_' + Math.random().toString(36).substring(2, 9),
          emoji,
          timestamp: Date.now(),
        };

        const currentBursts = get().loudspeakerReactionBursts || [];
        const updatedBursts = [...currentBursts.slice(-20), burst];

        const updatedActive = {
          ...active,
          reaction_counts: {
            ...active.reaction_counts,
            [emoji]: ((active.reaction_counts as any)[emoji] || 0) + 1,
          },
        };

        set({
          activeLoudspeaker: updatedActive,
          loudspeakerReactionBursts: updatedBursts,
        });

        matchmakingEngine.sendWs({
          type: 'LOUDSPEAKER_REACT',
          bookingId: active.id,
          emoji,
        });

        if (broadcastChannel) {
          try {
            broadcastChannel.postMessage({
              type: 'LOUDSPEAKER_REACTION_BURST',
              emoji,
              bookingId: active.id,
            });
          } catch (e) {}
        }

        try {
          roomManager.sendLoudspeakerEvent('react', { emoji });
        } catch (e) {}

        if (db && isFirebaseConfigured) {
          updateDoc(doc(db, COLLECTIONS.LOUDSPEAKER_BOOKINGS, active.id), {
            reaction_counts: updatedActive.reaction_counts,
          }).catch(() => {});
        }
      },
    }),
    {
      name: 'capitalk-storage',
      partialize: (state: ChatStoreState) => ({
        currentUser: state.currentUser,
        activeRoom: state.activeRoom,
        // NOTE: messages are intentionally excluded from persistence.
        // roomManager already persists them under capitalk_msgs_v4_<roomId>
        // and reloads them on joinRoom. Persisting here caused a full
        // JSON serialization of the entire message array on every set() call.
        viewState: state.viewState,
        partnerLeft: state.partnerLeft,
        blockedUserIds: state.blockedUserIds,
        blockedUsers: state.blockedUsers,
        reports: state.reports,
        bannedUserIds: state.bannedUserIds,
        wallNotifications: state.wallNotifications,
        myPostIds: state.myPostIds,
        keptConnection: state.keptConnection,
        themeMode: state.themeMode,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && typeof window !== 'undefined') {
          const standalone = localStorage.getItem('capitalk_theme');
          const isDark = standalone !== null
            ? standalone === '1'
            : state.themeMode === 1;
          const finalMode = isDark ? 1 : 0;
          if (state.themeMode !== finalMode) {
            useChatStore.setState({ themeMode: finalMode });
          }
          if (finalMode === 1) {
            document.documentElement.classList.add('dark');
            document.documentElement.setAttribute('data-theme', 'dark');
          } else {
            document.documentElement.classList.remove('dark');
            document.documentElement.setAttribute('data-theme', 'light');
          }
        }
      },
    }
  )
);
