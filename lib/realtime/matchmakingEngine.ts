'use client';

import { UserProfile, QueueFilter } from '../types';
import { BOT_PARTNERS } from '../constants';
import { roomManager } from './roomManager';
import { db, isFirebaseConfigured, COLLECTIONS } from '../firebase/client';
import { getAdminToken, purgeLegacyAdminKeys } from '../auth/adminAuth';
import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

export interface MatchPayload {
  roomId: string;
  userOne: UserProfile;
  userTwo: UserProfile;
}

type MatchFoundCallback = (match: MatchPayload) => void;

const STORAGE_QUEUE_KEY = 'capitalk_shared_queue_v4';
const STORAGE_MATCH_KEY = 'capitalk_shared_matches_v4';
const QUEUE_HEARTBEAT_MS = 8000;
const QUEUE_STALE_MS = 22000;
const ROOM_FRESH_WINDOW_MS = 20000;
const RECENT_RELAXATION_MS = 3000;

export function getWsUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (configured) {
    if (/^wss?:\/\//i.test(configured)) {
      return configured;
    }
    if (/^https?:\/\//i.test(configured)) {
      return configured.replace(/^http/i, 'ws');
    }
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configured);
    const protocol =
      typeof window !== 'undefined'
        ? (window.location.protocol === 'https:' && !isLocalHost ? 'wss:' : 'ws:')
        : (isLocalHost ? 'ws:' : 'wss:');
    return `${protocol}//${configured.replace(/^\/+/, '')}`;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${protocol}//${host}:4000`;
    }
    return null;
  }
  return null;
}

class MatchmakingEngine {
  private ws: WebSocket | null = null;
  private currentUser: UserProfile | null = null;
  private currentFilter: QueueFilter = 'anyone';
  private recentPartnerIds: string[] = [];
  private matchCallbacks: Set<MatchFoundCallback> = new Set();
  private reconnectTimer: NodeJS.Timeout | null = null;
  private checkInterval: NodeJS.Timeout | null = null;
  private botFallbackTimer: NodeJS.Timeout | null = null;
  private firestoreQueueUnsub: (() => void) | null = null;
  private firestoreMatchUnsub: (() => void) | null = null;
  private firestoreHeartbeatTimer: NodeJS.Timeout | null = null;
  private recentRelaxTimer: NodeJS.Timeout | null = null;
  private latestQueueDocs: any[] = [];
  private firestoreEvaluateFn: ((docs: any[]) => void) | null = null;
  private queueJoinedAtMs = 0;
  private isSearching = false;
  private pingInterval: NodeJS.Timeout | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => this.handleStorageEvent(e));
      const cleanupOnLeave = () => {
        if (this.isSearching && this.currentUser) {
          this.leaveQueue(this.currentUser.id);
        }
      };
      window.addEventListener('beforeunload', cleanupOnLeave);
      window.addEventListener('pagehide', cleanupOnLeave);
    }
  }

  public connect(onReady?: () => void) {
    const wsUrl = getWsUrl();

    if (!wsUrl) {
      if (onReady) onReady();
      return;
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.attachMessageHandler(this.ws);
      if (this.ws.readyState === WebSocket.OPEN) {
        if (onReady) onReady();
      } else {
        const prev = this.ws.onopen;
        this.ws.onopen = (e) => {
          if (prev) (prev as any)(e);
          if (onReady) onReady();
        };
      }
      return;
    }

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      this.attachMessageHandler(ws);

      ws.onopen = () => {
        console.log('[WS] Connected to CapiTalk server');
        if (typeof window !== 'undefined') {
          (window as any).__capitalk_ws = ws;
        }
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 20000);
        try {
          require('./roomManager').roomManager.rejoinRoomIfActive();
        } catch (e) {}
        if (onReady) onReady();
      };

      ws.onclose = () => {
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.ws = null;
        if (typeof window !== 'undefined') {
          if ((window as any).__capitalk_ws === ws) {
            delete (window as any).__capitalk_ws;
          }
        }
        console.log('[WS] Disconnected, scheduling reconnect...');
        this.reconnectTimer = setTimeout(() => {
          if (this.isSearching) {
            this.connect(() => {
              if (this.isSearching) this.sendJoin();
            });
          }
        }, 2000);
      };

      ws.onerror = () => {
        console.warn('[WS] Error, falling back to Firestore/mesh if needed');
      };
    } catch (e) {
      console.warn('[WS] Exception connecting', e);
      this.ws = null;
      if (onReady) onReady();
    }
  }

  public send(data: any): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(typeof data === 'string' ? data : JSON.stringify(data));
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  private attachMessageHandler(ws: WebSocket) {
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleServerMessage(data);
      } catch (e) {
        console.error('[WS] Failed to parse message', e);
      }
    };
  }

  private sendJoin() {
    if (this.ws?.readyState === WebSocket.OPEN && this.currentUser) {
      try {
        const { blockedUserIds, bannedUserIds } = require('../store/useChatStore').useChatStore.getState();
        this.ws.send(JSON.stringify({
          type: 'QUEUE_JOIN',
          user: this.currentUser,
          filter: this.currentFilter,
          recentPartnerIds: this.recentPartnerIds || [],
          blockedUserIds: [...(blockedUserIds || []), ...(bannedUserIds || [])],
        }));
      } catch (e) {
        this.ws.send(JSON.stringify({
          type: 'QUEUE_JOIN',
          user: this.currentUser,
          filter: this.currentFilter,
          recentPartnerIds: this.recentPartnerIds || [],
        }));
      }
    }
  }

  private handleServerMessage(data: any) {
    switch (data.type) {
      case 'MATCH_FOUND': {
        this.isSearching = false;
        const match: MatchPayload = {
          roomId: data.roomId,
          userOne: data.userOne,
          userTwo: data.userTwo,
        };
        this.notifyMatchFound(match);
        break;
      }

      case 'BOT_MATCH_FOUND': {
        this.isSearching = false;
        const { user, filter } = data;
        this.triggerLocalBotMatch(user, filter);
        break;
      }

      case 'ANNOUNCEMENT_BROADCAST': {
        const { announcement } = data;
        if (announcement) {
          try {
            const { useChatStore } = require('../store/useChatStore');
            const { roomManager } = require('./roomManager');
            const store = useChatStore.getState();
            const annMsgId = 'msg_ann_' + announcement.id;
            let updatedMessages = store.messages;
            if (store.activeRoom) {
              const annMsg = {
                id: annMsgId,
                room_id: store.activeRoom.id,
                sender_id: 'system_announcement',
                sender_username: '📢 Campus Announcement',
                message: announcement.message,
                created_at: new Date().toISOString(),
              };
              if (!updatedMessages.some((m: any) => m.id === annMsgId)) {
                updatedMessages = [...updatedMessages, annMsg];
              }
              try {
                roomManager.persistMessage(annMsg);
              } catch (e) {}
            }
            useChatStore.setState({
              systemAnnouncement: announcement,
              messages: updatedMessages,
              actionToast: { type: 'announcement', message: announcement.message },
            });
            if (typeof window !== 'undefined') {
              localStorage.setItem('capitalk_shared_announcement_v5', JSON.stringify(announcement));
            }
          } catch (e) {}
        }
        break;
      }

      case 'REPORT_BROADCAST': {
        const { report } = data;
        if (report) {
          try {
            const { useChatStore } = require('../store/useChatStore');
            const store = useChatStore.getState();
            if (!store.reports.some((r: any) => r.id === report.id)) {
              const updated = [report, ...store.reports];
              useChatStore.setState({ reports: updated });
              if (typeof window !== 'undefined') {
                localStorage.setItem('capitalk_shared_reports_v5', JSON.stringify(updated));
              }
            }
          } catch (e) {}
        }
        break;
      }

      case 'LOUDSPEAKER_INIT': {
        const { bookings, activeBooking } = data;
        try {
          const { useChatStore } = require('../store/useChatStore');
          if (Array.isArray(bookings)) {
            let validActive = activeBooking || null;
            if (validActive) {
              const schedTime = new Date(validActive.scheduled_at).getTime();
              const durMs = (validActive.duration_seconds || 30) * 1000;
              if (Date.now() >= schedTime + durMs) {
                validActive = null;
              }
            }
            useChatStore.setState({
              loudspeakerBookings: bookings,
              activeLoudspeaker: validActive,
            });
            if (typeof window !== 'undefined') {
              localStorage.setItem('capitalk_shared_loudspeaker_v1', JSON.stringify(bookings));
            }
          }
        } catch (e) {}
        break;
      }

      case 'LOUDSPEAKER_BOOKINGS_UPDATED': {
        const { bookings } = data;
        try {
          const { useChatStore } = require('../store/useChatStore');
          if (Array.isArray(bookings)) {
            useChatStore.setState({ loudspeakerBookings: bookings });
            if (typeof window !== 'undefined') {
              localStorage.setItem('capitalk_shared_loudspeaker_v1', JSON.stringify(bookings));
            }
          }
        } catch (e) {}
        break;
      }

      case 'LOUDSPEAKER_LIVE_START': {
        const { booking } = data;
        if (booking) {
          try {
            const { useChatStore } = require('../store/useChatStore');
            const { playLoudspeakerChime } = require('../utils/audioChime');
            playLoudspeakerChime();
            useChatStore.setState({ activeLoudspeaker: booking });
          } catch (e) {}
        }
        break;
      }

      case 'LOUDSPEAKER_LIVE_END': {
        try {
          const { useChatStore } = require('../store/useChatStore');
          useChatStore.setState({ activeLoudspeaker: null });
        } catch (e) {}
        break;
      }

      case 'LOUDSPEAKER_REACTION_BURST': {
        const { emoji } = data;
        if (emoji) {
          try {
            const { useChatStore } = require('../store/useChatStore');
            const burst = {
              id: 'burst_' + Math.random().toString(36).substring(2, 9),
              emoji,
              timestamp: Date.now(),
            };
            const current = useChatStore.getState().loudspeakerReactionBursts || [];
            useChatStore.setState({
              loudspeakerReactionBursts: [...current.slice(-20), burst],
            });
          } catch (e) {}
        }
        break;
      }

      case 'USER_PRESENCE_HEARTBEAT': {
        const { userId, username, timestamp } = data;
        try {
          const { onPartnerPresenceHeartbeat } = require('../store/useChatStore');
          if (userId || username) onPartnerPresenceHeartbeat(userId, username, timestamp);
        } catch (e) {}
        break;
      }

      case 'USER_PRESENCE_QUERY': {
        const { targetUserId, targetUsername } = data;
        try {
          const { useChatStore } = require('../store/useChatStore');
          const store = useChatStore.getState();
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
        } catch (e) {}
        break;
      }

      case 'USER_PRESENCE_LEAVE': {
        const { userId } = data;
        try {
          const { useChatStore } = require('../store/useChatStore');
          const store = useChatStore.getState();
          if (store.keptConnection?.user_id === userId) {
            useChatStore.setState({ isKeptPartnerOnline: false, keptPartnerLastSeen: Date.now() });
          }
        } catch (e) {}
        break;
      }

      case 'FRIEND_REQUEST_INCOMING':
      case 'CONNECTION_ADDED_TWO_WAY': {
        try {
          const { onFriendRequestIncoming } = require('../store/useChatStore');
          onFriendRequestIncoming(data.sender, data.targetUserId, data.targetUsername);
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try { new BroadcastChannel('capitalk_global_realtime').postMessage(data); } catch (e) {}
          }
        } catch (e) {}
        break;
      }

      case 'FRIEND_REQUEST_ACCEPTED':
      case 'CONNECTION_ACCEPTED_TWO_WAY': {
        try {
          const { onFriendRequestAccepted } = require('../store/useChatStore');
          onFriendRequestAccepted(data.sender, data.targetUserId, data.targetUsername);
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try { new BroadcastChannel('capitalk_global_realtime').postMessage(data); } catch (e) {}
          }
        } catch (e) {}
        break;
      }

      case 'FRIEND_REQUEST_DECLINED':
      case 'CONNECTION_DECLINED_TWO_WAY': {
        try {
          const { onFriendRequestDeclined } = require('../store/useChatStore');
          onFriendRequestDeclined(data.senderUsername, data.targetUserId, data.targetUsername);
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try { new BroadcastChannel('capitalk_global_realtime').postMessage(data); } catch (e) {}
          }
        } catch (e) {}
        break;
      }

      case 'FRIEND_REQUEST_CANCELLED':
      case 'CONNECTION_CANCELLED_TWO_WAY': {
        try {
          const { onFriendRequestCancelled } = require('../store/useChatStore');
          onFriendRequestCancelled(data.senderId, data.targetUserId);
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try { new BroadcastChannel('capitalk_global_realtime').postMessage(data); } catch (e) {}
          }
        } catch (e) {}
        break;
      }

      case 'CONNECTION_REMOVED_TWO_WAY': {
        try {
          const { onTwoWayConnectionRemoved } = require('../store/useChatStore');
          onTwoWayConnectionRemoved(data.senderId, data.targetUserId);
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try { new BroadcastChannel('capitalk_global_realtime').postMessage(data); } catch (e) {}
          }
        } catch (e) {}
        break;
      }

      case 'PONG':
        break;

      default: {
        roomManager.handleIncomingWsData(data);
        break;
      }
    }
  }

  public joinQueue(user: UserProfile, filter: QueueFilter, recentPartnerIds: string[] = []) {
    purgeLegacyAdminKeys();
    const isAdmin = Boolean(
      Boolean(getAdminToken()) ||
      user.is_admin === true
    );
    const sanitizedUser: UserProfile = {
      ...user,
      is_admin: isAdmin,
      ...(user.skipped_partner_ids ? { skipped_partner_ids: user.skipped_partner_ids.slice(0, 500) } : {}),
    };
    this.currentUser = sanitizedUser;
    this.currentFilter = filter;
    this.recentPartnerIds = Array.isArray(recentPartnerIds) ? [...recentPartnerIds].slice(0, 500) : [];
    this.queueJoinedAtMs = Date.now();
    this.isSearching = true;

    if (this.recentRelaxTimer) {
      clearTimeout(this.recentRelaxTimer);
      this.recentRelaxTimer = null;
    }

    const wsUrl = getWsUrl();

    // 1. Persist searching state in Firestore `queue` collection
    if (isFirebaseConfigured && db) {
      const dbFilter = ['anyone', 'same', 'different'].includes(filter) ? filter : 'anyone';
      let blockedUserIds: string[] = [];
      try {
        const storeState = require('../store/useChatStore').useChatStore.getState();
        blockedUserIds = [...(storeState.blockedUserIds || []), ...(storeState.bannedUserIds || [])].slice(0, 500);
      } catch (e) {}

      setDoc(
        doc(db, COLLECTIONS.QUEUE, sanitizedUser.id),
        {
          id: sanitizedUser.id,
          user_id: sanitizedUser.id,
          filter: dbFilter,
          searching_since: serverTimestamp(),
          ...(wsUrl ? {} : {
            user: sanitizedUser,
            raw_filter: filter,
            blocked_user_ids: blockedUserIds,
            recent_partner_ids: this.recentPartnerIds,
          }),
        },
        { merge: true }
      ).catch(() => {});

      // Only attach Firestore queue fallback listener if no WebSocket server URL exists
      if (!wsUrl) {
        this.initFirestoreQueue(sanitizedUser, filter);
      }
    }

    // 2. Primary real-time WebSocket matchmaking
    if (wsUrl) {
      this.connect(() => {
        this.sendJoin();
      });
    }

    // 3. Local multi-tab fallback
    this.syncToLocalStorage(sanitizedUser, filter);
    if (this.checkInterval) clearInterval(this.checkInterval);
    this.checkInterval = setInterval(() => {
      if (this.isSearching) {
        this.scanLocalStorageQueue(sanitizedUser, filter);
      }
    }, 1000);

    // 4. After 3s preloader finishes, drop only queue-level skip history so any non-blocked match works mutually
    this.recentRelaxTimer = setTimeout(() => {
      this.recentRelaxTimer = null;
      if (!this.isSearching || this.currentUser?.id !== sanitizedUser.id) return;

      const hadRecentPartners = this.recentPartnerIds.length > 0;
      this.recentPartnerIds = [];

      if (hadRecentPartners) {
        this.syncToLocalStorage(sanitizedUser, filter);
        if (isFirebaseConfigured && db && !wsUrl) {
          updateDoc(doc(db, COLLECTIONS.QUEUE, sanitizedUser.id), {
            recent_partner_ids: [],
            searching_since: serverTimestamp(),
          }).catch(() => {});
          this.resetFirestoreHeartbeat(sanitizedUser.id);
          if (this.firestoreEvaluateFn) {
            this.firestoreEvaluateFn(this.latestQueueDocs);
          }
        }
      }

      this.scanLocalStorageQueue(sanitizedUser, filter);
    }, RECENT_RELAXATION_MS);

    if (this.botFallbackTimer) clearTimeout(this.botFallbackTimer);
  }

  private initFirestoreQueue(user: UserProfile, filter: QueueFilter) {
    if (!db) return;
    this.cleanupFirestoreQueue();

    const candidateProfiles = new Map<string, UserProfile>();
    const candidateSnapshotAt = new Map<string, number>();

    const evaluateQueueDocs = (docs: any[]) => {
      if (!this.isSearching || !db) return;
      const now = Date.now();
      const candidates: {
        user: UserProfile;
        filter: QueueFilter;
        blockedUserIds?: string[];
        recentPartnerIds?: string[];
      }[] = [];

      docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (!data?.user || data.user.id === user.id) return;
        if (data.user.status === 'offline') return;

        const rawTs = data.searching_since;
        let tsMs = 0;
        if (rawTs && typeof rawTs.toMillis === 'function') {
          tsMs = rawTs.toMillis();
        } else if (typeof rawTs === 'string') {
          tsMs = Date.parse(rawTs) || 0;
        }

        // Ignore & clean zombie queue entries left behind by disconnected tabs
        const isClockLikelySynced = tsMs > 0 && Math.abs(now - tsMs) < 120000;
        if (isClockLikelySynced && now - tsMs > QUEUE_STALE_MS) {
          deleteDoc(doc(db!, COLLECTIONS.QUEUE, docSnap.id)).catch(() => {});
          return;
        }
        if (!tsMs) {
          const seenAt = candidateSnapshotAt.get(docSnap.id) ?? now;
          candidateSnapshotAt.set(docSnap.id, seenAt);
          if (now - seenAt > QUEUE_STALE_MS) return;
        } else if (now - tsMs > QUEUE_STALE_MS && Math.abs(now - tsMs) <= 120000) {
          return;
        } else if (tsMs < now - QUEUE_STALE_MS) {
          // Far-stale doc (>2m old or clock behind >2m): prune if >1h old
          if (now - tsMs > 3600000) {
            deleteDoc(doc(db!, COLLECTIONS.QUEUE, docSnap.id)).catch(() => {});
            return;
          }
        }

        candidateProfiles.set(data.user.id, data.user);
        candidates.push({
          user: data.user,
          filter: data.raw_filter || data.filter || 'anyone',
          blockedUserIds: data.blocked_user_ids,
          recentPartnerIds: data.recent_partner_ids,
        });
      });

      const partner = candidates.find((c) =>
        this.filterMatches(filter, c.filter, user, c.user, c.blockedUserIds, c.recentPartnerIds)
      );

      if (partner && user.id < partner.user.id) {
        const roomId = 'room_' + Math.random().toString(36).substring(2, 9);
        const matchPayload: MatchPayload = {
          roomId,
          userOne: user,
          userTwo: partner.user,
        };

        setDoc(doc(db, COLLECTIONS.CHAT_ROOMS, roomId), {
          id: roomId,
          user_one: user.id,
          user_two: partner.user.id,
          status: 'active',
          started_at: new Date().toISOString(),
          ended_at: null,
        }).catch(() => {});

        deleteDoc(doc(db, COLLECTIONS.QUEUE, user.id)).catch(() => {});
        deleteDoc(doc(db, COLLECTIONS.QUEUE, partner.user.id)).catch(() => {});

        this.notifyMatchFound(matchPayload);
      }
    };

    try {
      this.firestoreEvaluateFn = evaluateQueueDocs;
      this.resetFirestoreHeartbeat(user.id);

      const qRef = query(collection(db, COLLECTIONS.QUEUE), limit(100));
      this.firestoreQueueUnsub = onSnapshot(qRef, (snap) => {
        this.latestQueueDocs = snap.docs;
        evaluateQueueDocs(snap.docs);
      });

      const roomsRef = query(
        collection(db, COLLECTIONS.CHAT_ROOMS),
        where('user_two', '==', user.id)
      );
      this.firestoreMatchUnsub = onSnapshot(roomsRef, (snap) => {
        if (!this.isSearching) return;
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added' && change.type !== 'modified') return;
          const room = change.doc.data();
          const startedAtMs = room?.started_at ? Date.parse(room.started_at) : 0;
          if (
            room?.status === 'active' &&
            room.user_two === user.id &&
            startedAtMs >= this.queueJoinedAtMs - ROOM_FRESH_WINDOW_MS
          ) {
            const partnerId = room.user_one;
            const cachedPartner = candidateProfiles.get(partnerId);
            if (cachedPartner) {
              this.notifyMatchFound({
                roomId: room.id,
                userOne: cachedPartner,
                userTwo: user,
              });
              return;
            }
            if (db) {
              getDoc(doc(db, COLLECTIONS.USERS, partnerId))
                .then((pSnap) => {
                  if (!this.isSearching) return;
                  const pData = pSnap.exists() ? (pSnap.data() as UserProfile) : null;
                  const partnerProfile: UserProfile = pData && pData.username
                    ? { ...pData, id: partnerId, status: 'in_chat' }
                    : { id: partnerId, username: 'Student', department: 'General' as any, status: 'in_chat' };
                  this.notifyMatchFound({
                    roomId: room.id,
                    userOne: partnerProfile,
                    userTwo: user,
                  });
                })
                .catch(() => {
                  if (!this.isSearching) return;
                  this.notifyMatchFound({
                    roomId: room.id,
                    userOne: { id: partnerId, username: 'Student', department: 'General' as any, status: 'in_chat' },
                    userTwo: user,
                  });
                });
            }
          }
        });
      });
    } catch (e) {
      console.warn('[Firestore Queue Error]', e);
    }
  }

  private resetFirestoreHeartbeat(userId: string) {
    if (this.firestoreHeartbeatTimer) {
      clearInterval(this.firestoreHeartbeatTimer);
    }
    this.firestoreHeartbeatTimer = setInterval(() => {
      if (!this.isSearching || !db) return;
      updateDoc(doc(db, COLLECTIONS.QUEUE, userId), {
        searching_since: serverTimestamp(),
      }).catch(() => {});
    }, QUEUE_HEARTBEAT_MS);
  }

  private cleanupFirestoreQueue() {
    this.firestoreEvaluateFn = null;
    this.latestQueueDocs = [];
    if (this.firestoreHeartbeatTimer) {
      clearInterval(this.firestoreHeartbeatTimer);
      this.firestoreHeartbeatTimer = null;
    }
    if (this.firestoreQueueUnsub) {
      try { this.firestoreQueueUnsub(); } catch (e) {}
      this.firestoreQueueUnsub = null;
    }
    if (this.firestoreMatchUnsub) {
      try { this.firestoreMatchUnsub(); } catch (e) {}
      this.firestoreMatchUnsub = null;
    }
  }

  private filterMatches(
    myFilter: QueueFilter,
    partnerFilter: QueueFilter,
    myUser: UserProfile,
    partnerUser: UserProfile,
    partnerBlockedUserIds?: string[],
    partnerRecentPartnerIds?: string[],
    relaxRecent = false
  ): boolean {
    if (!relaxRecent) {
      if (this.recentPartnerIds && Array.isArray(this.recentPartnerIds) && this.recentPartnerIds.includes(partnerUser.id)) {
        return false;
      }
      if (partnerRecentPartnerIds && Array.isArray(partnerRecentPartnerIds) && partnerRecentPartnerIds.includes(myUser.id)) {
        return false;
      }
    }

    try {
      const { blockedUserIds, bannedUserIds } = require('../store/useChatStore').useChatStore.getState();
      const myBlocked = [...(blockedUserIds || []), ...(bannedUserIds || [])];

      if (myBlocked.includes(partnerUser.id)) return false;
      if (partnerBlockedUserIds && Array.isArray(partnerBlockedUserIds) && partnerBlockedUserIds.includes(myUser.id)) {
        return false;
      }
    } catch (e) {}

    let myMatch = false;
    if (myFilter === 'anyone') myMatch = true;
    else if (myFilter === 'same' && partnerUser.department === myUser.department) myMatch = true;
    else if (myFilter === 'different' && partnerUser.department !== myUser.department) myMatch = true;
    else if (partnerUser.department === myFilter) myMatch = true;

    let partnerMatch = false;
    if (partnerFilter === 'anyone') partnerMatch = true;
    else if (partnerFilter === 'same' && myUser.department === partnerUser.department) partnerMatch = true;
    else if (partnerFilter === 'different' && myUser.department !== partnerUser.department) partnerMatch = true;
    else if (myUser.department === partnerFilter) partnerMatch = true;

    return myMatch && partnerMatch;
  }

  private syncToLocalStorage(user: UserProfile, filter: QueueFilter) {
    if (typeof window === 'undefined') return;
    try {
      const { blockedUserIds, bannedUserIds } = require('../store/useChatStore').useChatStore.getState();
      const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
      const existing: any[] = raw ? JSON.parse(raw) : [];
      const now = Date.now();
      const filtered = existing.filter((q) => q.user.id !== user.id && now - (q.lastHeartbeat || q.joinedAt) < 6000);
      filtered.push({
        user,
        filter,
        recentPartnerIds: (this.recentPartnerIds || []).slice(0, 500),
        blockedUserIds: [...(blockedUserIds || []), ...(bannedUserIds || [])].slice(0, 500),
        joinedAt: this.queueJoinedAtMs || now,
        lastHeartbeat: now,
      });
      localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(filtered));
    } catch (e) {}
  }

  private removeFromLocalStorage(userId: string) {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
      const existing: any[] = raw ? JSON.parse(raw) : [];
      const filtered = existing.filter((q) => q.user.id !== userId);
      localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(filtered));
    } catch (e) {}
  }

  private scanLocalStorageQueue(user: UserProfile, filter: QueueFilter) {
    if (typeof window === 'undefined') return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;

    try {
      const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
      const queueItems: any[] = raw ? JSON.parse(raw) : [];
      const now = Date.now();
      const myWaitedFallback = now - this.queueJoinedAtMs >= RECENT_RELAXATION_MS;
      const partner = queueItems.find((q) => {
        if (q.user.id === user.id || now - (q.lastHeartbeat || q.joinedAt) >= 6000) {
          return false;
        }
        const partnerWaitedFallback =
          typeof q.joinedAt === 'number' && now - q.joinedAt >= RECENT_RELAXATION_MS;
        return this.filterMatches(
          filter,
          q.filter,
          user,
          q.user,
          q.blockedUserIds,
          q.recentPartnerIds,
          myWaitedFallback && partnerWaitedFallback
        );
      });

      if (partner) {
        const matchPayload: MatchPayload = {
          roomId: 'room_' + Math.random().toString(36).substring(2, 9),
          userOne: user,
          userTwo: partner.user,
        };
        localStorage.setItem(STORAGE_MATCH_KEY, JSON.stringify({ ...matchPayload, t: Date.now() }));
        this.notifyMatchFound(matchPayload);
      }
    } catch (e) {}
  }

  private handleStorageEvent(e: StorageEvent) {
    if (e.key === STORAGE_MATCH_KEY && e.newValue && this.currentUser) {
      try {
        const matchPayload: MatchPayload = JSON.parse(e.newValue);
        if (
          matchPayload.userOne.id === this.currentUser.id ||
          matchPayload.userTwo.id === this.currentUser.id
        ) {
          this.notifyMatchFound(matchPayload);
        }
      } catch (err) {}
    }
  }

  private notifyMatchFound(match: MatchPayload) {
    this.isSearching = false;
    if (this.checkInterval) clearInterval(this.checkInterval);
    if (this.recentRelaxTimer) {
      clearTimeout(this.recentRelaxTimer);
      this.recentRelaxTimer = null;
    }
    if (this.botFallbackTimer) clearTimeout(this.botFallbackTimer);

    this.removeFromLocalStorage(match.userOne.id);
    this.removeFromLocalStorage(match.userTwo.id);
    this.cleanupFirestoreQueue();

    if (isFirebaseConfigured && db) {
      deleteDoc(doc(db, COLLECTIONS.QUEUE, match.userOne.id)).catch(() => {});
      deleteDoc(doc(db, COLLECTIONS.QUEUE, match.userTwo.id)).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_MATCH_KEY);
      } catch (e) {}
    }

    this.matchCallbacks.forEach((cb) => cb(match));
  }

  public triggerLocalBotMatch(user: UserProfile, filter: QueueFilter) {
    let candidates = BOT_PARTNERS;
    try {
      const { blockedUserIds, bannedUserIds } = require('../store/useChatStore').useChatStore.getState();
      const filtered = BOT_PARTNERS.filter((b) => !blockedUserIds?.includes(b.id) && !bannedUserIds?.includes(b.id));
      if (filtered.length > 0) candidates = filtered;
    } catch (e) {}

    if (filter === 'same') {
      const same = candidates.filter((b) => b.department === user.department);
      if (same.length > 0) candidates = same;
    } else if (filter === 'different') {
      const diff = candidates.filter((b) => b.department !== user.department);
      if (diff.length > 0) candidates = diff;
    } else if (filter !== 'anyone') {
      const specific = candidates.filter((b) => b.department === filter);
      if (specific.length > 0) candidates = specific;
    }
    const partner = candidates[Math.floor(Math.random() * candidates.length)];
    const match: MatchPayload = {
      roomId: 'bot_' + Math.random().toString(36).substring(2, 9),
      userOne: user,
      userTwo: partner,
    };
    this.notifyMatchFound(match);
  }

  public leaveQueue(userId: string) {
    this.isSearching = false;
    if (this.checkInterval) clearInterval(this.checkInterval);
    if (this.recentRelaxTimer) {
      clearTimeout(this.recentRelaxTimer);
      this.recentRelaxTimer = null;
    }
    if (this.botFallbackTimer) clearTimeout(this.botFallbackTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

    this.removeFromLocalStorage(userId);
    this.cleanupFirestoreQueue();

    if (isFirebaseConfigured && db && userId) {
      deleteDoc(doc(db, COLLECTIONS.QUEUE, userId)).catch(() => {});
    }

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'QUEUE_LEAVE', userId }));
    }
  }

  public triggerManualBotMatch(user: UserProfile, filter: QueueFilter) {
    this.isSearching = false;
    this.triggerLocalBotMatch(user, filter);
  }

  public onMatchFound(callback: MatchFoundCallback) {
    this.matchCallbacks.add(callback);
    return () => this.matchCallbacks.delete(callback);
  }

  public getWebSocket(): WebSocket | null {
    return this.ws;
  }

  public sendWs(data: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    } else {
      this.connect(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify(data));
        }
      });
    }
  }

  public getWaitingCount(): number {
    return 1;
  }
}

export const matchmakingEngine = new MatchmakingEngine();
