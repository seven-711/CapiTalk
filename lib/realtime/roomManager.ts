'use client';

import { ChatMessage, UserProfile } from '../types';
import { db, isFirebaseConfigured, COLLECTIONS } from '../firebase/client';
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

export type MessageCallback = (message: ChatMessage) => void;
export type TypingCallback = (isTyping: boolean) => void;
export type SkipCallback = (reason?: string) => void;
export type ThemeCallback = (theme: string) => void;
export type StatusCallback = (status: 'online' | 'idle' | 'offline') => void;

const MSG_STORAGE_PREFIX = 'capitalk_msgs_v4_';
const SIGNAL_STORAGE_PREFIX = 'capitalk_signal_v4_';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

class RoomManager {
  private currentRoomId: string | null = null;
  private currentUserId: string | null = null;
  private currentPartnerId: string | null = null;
  private knownMsgIds: Set<string> = new Set();
  private lastRawMessages: string | null = null;
  private syncInterval: NodeJS.Timeout | null = null;
  private firestoreMsgsUnsub: (() => void) | null = null;
  private firestoreRoomUnsub: (() => void) | null = null;
  private firestorePartnerUnsub: (() => void) | null = null;
  private ghostTimeout: NodeJS.Timeout | null = null;
  private partnerHasAckedRoom = false;
  private lastUserStatusSyncAt = 0;
  private lastSyncedUserStatus: 'online' | 'in_chat' | 'offline' | null = null;
  private storageListener: ((e: StorageEvent) => void) | null = null;
  private unloadListener: (() => void) | null = null;
  private roomJoinedAt: number = 0;
  private lastHandledFsGameT: number = 0;

  private messageCallbacks: Set<MessageCallback> = new Set();
  private typingCallbacks: Set<TypingCallback> = new Set();
  private skipCallbacks: Set<SkipCallback> = new Set();
  private themeCallbacks: Set<ThemeCallback> = new Set();
  private statusCallbacks: Set<StatusCallback> = new Set();
  private gameCallbacks: Set<(data: any) => void> = new Set();
  private friendAddCallbacks: Set<(partnerProfile: UserProfile) => void> = new Set();

  private getSocket(): WebSocket | null {
    try {
      const { matchmakingEngine } = require('./matchmakingEngine');
      return matchmakingEngine.getWebSocket();
    } catch (e) {
      return null;
    }
  }

  public onThemeChange(cb: ThemeCallback) {
    this.themeCallbacks.add(cb);
    return () => { this.themeCallbacks.delete(cb); };
  }

  public onStatusChange(cb: StatusCallback) {
    this.statusCallbacks.add(cb);
    return () => { this.statusCallbacks.delete(cb); };
  }

  public onGameSignal(cb: (data: any) => void) {
    this.gameCallbacks.add(cb);
    return () => { this.gameCallbacks.delete(cb); };
  }

  public onFriendAdd(cb: (partnerProfile: UserProfile) => void) {
    this.friendAddCallbacks.add(cb);
    return () => { this.friendAddCallbacks.delete(cb); };
  }

  private markPartnerAcked() {
    this.partnerHasAckedRoom = true;
    if (this.ghostTimeout) {
      clearTimeout(this.ghostTimeout);
      this.ghostTimeout = null;
    }
  }

  private syncOwnUserStatus(dbStatus: 'online' | 'in_chat' | 'offline', force = false) {
    if (!isFirebaseConfigured || !db || !this.currentUserId || !this.currentRoomId || this.currentRoomId.startsWith('bot_')) {
      return;
    }
    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) return;

    const now = Date.now();
    if (!force && this.lastSyncedUserStatus === dbStatus && now - this.lastUserStatusSyncAt < 25000) {
      return;
    }
    this.lastSyncedUserStatus = dbStatus;
    this.lastUserStatusSyncAt = now;

    updateDoc(doc(db, COLLECTIONS.USERS, this.currentUserId), {
      status: dbStatus,
      updated_at: serverTimestamp(),
    }).catch(() => {});
  }

  public joinRoom(
    roomId: string,
    user: UserProfile,
    onMessage: MessageCallback,
    onTyping: TypingCallback,
    onSkip: SkipCallback,
    _existingWs?: WebSocket | null
  ) {
    const pendingPartnerId = this.currentPartnerId;
    this.leaveRoom();

    this.currentRoomId = roomId;
    this.currentUserId = user.id;
    this.currentPartnerId = pendingPartnerId;
    this.roomJoinedAt = Date.now();
    this.lastHandledFsGameT = 0;
    this.partnerHasAckedRoom = roomId.startsWith('bot_');

    this.messageCallbacks.add(onMessage);
    this.typingCallbacks.add(onTyping);
    this.skipCallbacks.add(onSkip);

    // 1. Load initial persisted messages from localStorage
    this.loadPersistedMessages();

    // 2. Sync localStorage every 5s (zero network/Firestore reads)
    this.syncInterval = setInterval(() => this.loadPersistedMessages(), 5000);

    // 3. Storage event listener for instant cross-tab sync
    if (typeof window !== 'undefined') {
      this.storageListener = (e: StorageEvent) => {
        if (e.key === MSG_STORAGE_PREFIX + roomId) {
          this.loadPersistedMessages();
        } else if (e.key === SIGNAL_STORAGE_PREFIX + roomId && e.newValue) {
          try {
            const signal = JSON.parse(e.newValue);
            if (signal.senderId !== user.id) {
              if (signal.type === 'TYPING') {
                this.typingCallbacks.forEach((cb) => cb(signal.isTyping));
              } else if (signal.type === 'SKIP') {
                this.skipCallbacks.forEach((cb) => cb(signal.reason));
              } else if (signal.type === 'THEME') {
                this.themeCallbacks.forEach((cb) => cb(signal.theme || (signal.isDarkMode ? 'black' : 'maroon')));
              } else if (signal.type === 'STATUS') {
                this.statusCallbacks.forEach((cb) => cb(signal.status));
              } else if (signal.type === 'GAME') {
                this.gameCallbacks.forEach((cb) => cb(signal.gameData));
              } else if (signal.type === 'FRIEND_ADD') {
                this.friendAddCallbacks.forEach((cb) => cb(signal.partnerProfile || signal.sender));
              } else if (signal.type === 'LOUDSPEAKER_EVENT') {
                try {
                  const { useChatStore } = require('../store/useChatStore');
                  const { playLoudspeakerChime } = require('../utils/audioChime');
                  if (signal.action === 'start' && signal.booking) {
                    playLoudspeakerChime();
                    useChatStore.setState({ activeLoudspeaker: signal.booking });
                  } else if (signal.action === 'end') {
                    useChatStore.setState({ activeLoudspeaker: null });
                  } else if (signal.action === 'react' && signal.emoji) {
                    const burst = {
                      id: 'burst_' + Math.random().toString(36).substring(2, 9),
                      emoji: signal.emoji,
                      timestamp: Date.now(),
                    };
                    const store = useChatStore.getState();
                    const current = store.loudspeakerReactionBursts || [];
                    const active = store.activeLoudspeaker;
                    const updatedActive = active ? {
                      ...active,
                      reaction_counts: {
                        ...active.reaction_counts,
                        [signal.emoji]: ((active.reaction_counts as any)[signal.emoji] || 0) + 1,
                      },
                    } : null;
                    useChatStore.setState({
                      activeLoudspeaker: updatedActive || active,
                      loudspeakerReactionBursts: [...current.slice(-20), burst],
                    });
                  }
                } catch (err) {}
              }
            }
          } catch (err) {}
        }
      };
      window.addEventListener('storage', this.storageListener);

      this.unloadListener = () => {
        this.sendStatusSignal('offline');
        this.sendSkipSignal('disconnected');
      };
      window.addEventListener('beforeunload', this.unloadListener);
      window.addEventListener('pagehide', this.unloadListener);
    }

    // 4. Primary: Connect to WebSocket server if available
    const ws = this.getSocket();
    const hasOpenWs = Boolean(ws && ws.readyState === WebSocket.OPEN);
    if (hasOpenWs) {
      this.rejoinRoomIfActive();
    }

    // 5. Always subscribe to Firestore room/messages when configured so WS/Firestore split or reconnects never drop messages
    if (isFirebaseConfigured && db && !roomId.startsWith('bot_')) {
      try {
        const toChatMessage = (docId: string, row: any): ChatMessage => ({
          id: row.id || docId,
          room_id: row.room_id,
          sender_id: row.sender_id,
          sender_username: row.sender_username,
          message: row.message,
          image_url: row.image_url || undefined,
          reply_to: row.reply_to || undefined,
          reactions: row.reactions || undefined,
          game_data: row.game_data || undefined,
          created_at: row.created_at,
        });

        const handleMessageSnapshot = (docs: any[]) => {
          const ordered = docs
            .map((d) => toChatMessage(d.id, d.data()))
            .sort((a, b) => (Date.parse(a.created_at || '') || 0) - (Date.parse(b.created_at || '') || 0));

          for (const msg of ordered) {
            if (msg.sender_id !== user.id) {
              this.markPartnerAcked();
            }
            this.persistMessageLocally(msg);
            this.dispatchMessage(msg);
          }
        };

        const attachFallbackMsgsListener = () => {
          if (!db || this.currentRoomId !== roomId) return;
          if (this.firestoreMsgsUnsub) {
            try { this.firestoreMsgsUnsub(); } catch {}
            this.firestoreMsgsUnsub = null;
          }
          const fallbackQuery = query(
            collection(db, COLLECTIONS.MESSAGES),
            where('room_id', '==', roomId),
            limit(200)
          );
          this.firestoreMsgsUnsub = onSnapshot(
            fallbackQuery,
            (snap) => {
              handleMessageSnapshot(snap.docs);
            },
            (err) => {
              console.warn('[RoomManager] Firestore fallback messages listener error:', err?.message || err);
            }
          );
        };

        const msgsQuery = query(
          collection(db, COLLECTIONS.MESSAGES),
          where('room_id', '==', roomId),
          orderBy('created_at', 'desc'),
          limit(100)
        );

        this.firestoreMsgsUnsub = onSnapshot(
          msgsQuery,
          (snap) => {
            handleMessageSnapshot(snap.docs);
          },
          (err: any) => {
            console.warn('[RoomManager] Firestore messages listener error, switching to index-free fallback:', err?.message || err);
            if (err?.code === 'failed-precondition') {
              attachFallbackMsgsListener();
            }
          }
        );

        this.firestoreRoomUnsub = onSnapshot(
          doc(db, COLLECTIONS.CHAT_ROOMS, roomId),
          (snap) => {
            if (!snap.exists()) return;
            const roomData = snap.data();
            if (roomData?.status === 'ended' && roomData?.ended_by !== user.id) {
              this.skipCallbacks.forEach((cb) => cb(roomData.end_reason || 'left'));
            }
            const gs = roomData?.game_signal;
            if (
              gs &&
              typeof gs.t === 'number' &&
              gs.t >= this.roomJoinedAt &&
              gs.t > this.lastHandledFsGameT &&
              gs.senderId !== user.id &&
              gs.gameData
            ) {
              this.markPartnerAcked();
              this.lastHandledFsGameT = gs.t;
              this.gameCallbacks.forEach((cb) => cb(gs.gameData));
            }
          },
          () => {}
        );

        if (!hasOpenWs) {
          this.syncOwnUserStatus('in_chat', true);

          // Cross-device partner alive status via Firestore `users/{partnerId}`
          if (this.currentPartnerId) {
            let prevUpdatedMs: number | null = null;
            this.firestorePartnerUnsub = onSnapshot(
              doc(db, COLLECTIONS.USERS, this.currentPartnerId),
              (snap) => {
                if (!snap.exists() || this.currentRoomId !== roomId) return;
                const data = snap.data();
                const rawTs = data?.updated_at;
                const updatedMs = rawTs && typeof rawTs.toMillis === 'function'
                  ? rawTs.toMillis()
                  : (typeof rawTs === 'string' ? Date.parse(rawTs) || 0 : 0);

                const changedSinceAttach = prevUpdatedMs !== null && updatedMs !== prevUpdatedMs;
                prevUpdatedMs = updatedMs;

                const isRecentByWallClock = updatedMs > 0 && Math.abs(Date.now() - updatedMs) <= 55000;
                if (!changedSinceAttach && !isRecentByWallClock) return;

                if (data?.status === 'offline') {
                  this.statusCallbacks.forEach((cb) => cb('offline'));
                  if (this.partnerHasAckedRoom && changedSinceAttach) {
                    this.skipCallbacks.forEach((cb) => cb('disconnected'));
                  }
                } else if (data?.status === 'in_chat') {
                  this.markPartnerAcked();
                  this.statusCallbacks.forEach((cb) => cb('online'));
                } else if (data?.status === 'online') {
                  this.markPartnerAcked();
                  const isStillEntering = Date.now() - this.roomJoinedAt < 10000;
                  this.statusCallbacks.forEach((cb) => cb(isStillEntering ? 'online' : 'idle'));
                }
              },
              () => {}
            );
          }

          // Ghost-match safeguard: if partner never acks the room within 18s, end cleanly
          if (this.currentPartnerId) {
            this.ghostTimeout = setTimeout(() => {
              if (!this.partnerHasAckedRoom && this.currentRoomId === roomId) {
                this.statusCallbacks.forEach((cb) => cb('offline'));
                this.skipCallbacks.forEach((cb) => cb('disconnected'));
              }
            }, 18000);
          }
        }
      } catch (e) {
        console.warn('[RoomManager] Firestore hydration notice:', e);
      }
    }
  }

  public handleIncomingWsData(data: any) {
    switch (data.type) {
      case 'CHAT_MESSAGE': {
        const msg: ChatMessage = data.message;
        if (msg && msg.sender_id !== this.currentUserId) {
          this.markPartnerAcked();
          this.persistMessageLocally(msg);
          this.dispatchMessage(msg);
        }
        break;
      }
      case 'TYPING': {
        this.markPartnerAcked();
        this.typingCallbacks.forEach((cb) => cb(data.isTyping));
        break;
      }
      case 'SKIP': {
        this.skipCallbacks.forEach((cb) => cb(data.reason));
        break;
      }
      case 'THEME': {
        this.themeCallbacks.forEach((cb) => cb(data.theme || (data.isDarkMode ? 'black' : 'maroon')));
        break;
      }
      case 'STATUS': {
        if (data.status === 'online' || data.status === 'idle') {
          this.markPartnerAcked();
        }
        this.statusCallbacks.forEach((cb) => cb(data.status));
        break;
      }
      case 'GAME': {
        this.markPartnerAcked();
        this.gameCallbacks.forEach((cb) => cb(data.gameData));
        break;
      }
      case 'PARTNER_LEFT': {
        this.skipCallbacks.forEach((cb) => cb(data.reason || 'disconnected'));
        break;
      }
      case 'LOUDSPEAKER_EVENT': {
        try {
          const { useChatStore } = require('../store/useChatStore');
          const { playLoudspeakerChime } = require('../utils/audioChime');
          if (data.action === 'start' && data.booking) {
            playLoudspeakerChime();
            useChatStore.setState({ activeLoudspeaker: data.booking });
          } else if (data.action === 'end') {
            useChatStore.setState({ activeLoudspeaker: null });
          } else if (data.action === 'react' && data.emoji) {
            const burst = {
              id: 'burst_' + Math.random().toString(36).substring(2, 9),
              emoji: data.emoji,
              timestamp: Date.now(),
            };
            const store = useChatStore.getState();
            const current = store.loudspeakerReactionBursts || [];
            const active = store.activeLoudspeaker;
            const updatedActive = active ? {
              ...active,
              reaction_counts: {
                ...active.reaction_counts,
                [data.emoji]: ((active.reaction_counts as any)[data.emoji] || 0) + 1,
              },
            } : null;
            useChatStore.setState({
              activeLoudspeaker: updatedActive || active,
              loudspeakerReactionBursts: [...current.slice(-20), burst],
            });
          }
        } catch (e) {}
        break;
      }
      case 'GLOBAL_DM_MESSAGE': {
        try {
          const { message, recipientId } = data;
          const { useChatStore } = require('../store/useChatStore');
          const store = useChatStore.getState();
          const myUserId = store.currentUser?.id;
          if (myUserId && (recipientId === myUserId || message?.senderId === myUserId)) {
            const pairKey = [message.senderId, recipientId].sort().join('__');
            const { appendDirectMessageLocally } = require('../store/useChatStore');
            appendDirectMessageLocally(pairKey, message, myUserId);
          }
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'FRIEND_REQUEST_INCOMING':
      case 'CONNECTION_ADDED_TWO_WAY': {
        try {
          const { onFriendRequestIncoming } = require('../store/useChatStore');
          onFriendRequestIncoming(data.sender, data.targetUserId, data.targetUsername);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'FRIEND_REQUEST_ACCEPTED':
      case 'CONNECTION_ACCEPTED_TWO_WAY': {
        try {
          const { onFriendRequestAccepted } = require('../store/useChatStore');
          onFriendRequestAccepted(data.sender, data.targetUserId, data.targetUsername);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'FRIEND_REQUEST_DECLINED':
      case 'CONNECTION_DECLINED_TWO_WAY': {
        try {
          const { onFriendRequestDeclined } = require('../store/useChatStore');
          onFriendRequestDeclined(data.senderUsername, data.targetUserId, data.targetUsername);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'FRIEND_REQUEST_CANCELLED':
      case 'CONNECTION_CANCELLED_TWO_WAY': {
        try {
          const { onFriendRequestCancelled } = require('../store/useChatStore');
          onFriendRequestCancelled(data.senderId, data.targetUserId);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'CONNECTION_REMOVED_TWO_WAY': {
        try {
          const { onTwoWayConnectionRemoved } = require('../store/useChatStore');
          onTwoWayConnectionRemoved(data.senderId, data.targetUserId);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'USER_PRESENCE_HEARTBEAT': {
        try {
          const { onPartnerPresenceHeartbeat } = require('../store/useChatStore');
          onPartnerPresenceHeartbeat(data.userId, data.username, data.timestamp);
        } catch (e) {}
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
      case 'USER_PRESENCE_QUERY':
      case 'USER_PRESENCE_LEAVE':
      case 'CONNECTION_TARGET_SLOT_FULL': {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const bc = new BroadcastChannel('capitalk_global_realtime');
            bc.postMessage(data);
            setTimeout(() => bc.close(), 500);
          } catch {}
        }
        break;
      }
    }
  }

  public sendGameSignal(gameData: any) {
    if (!this.currentRoomId) return;

    const signal = { type: 'GAME', gameData, senderId: this.currentUserId, t: Date.now() + Math.random() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'GAME',
        roomId: this.currentRoomId,
        gameData,
      }));
      return;
    }

    // Firestore fallback when WS unavailable
    if (isFirebaseConfigured && db && !this.currentRoomId.startsWith('bot_')) {
      updateDoc(doc(db, COLLECTIONS.CHAT_ROOMS, this.currentRoomId), {
        game_signal: signal,
      }).catch(() => {});
    }
  }

  public sendThemeSignal(theme: string | boolean) {
    if (!this.currentRoomId) return;

    const themeVal = typeof theme === 'boolean' ? (theme ? 'black' : 'maroon') : theme;
    const signal = { type: 'THEME', theme: themeVal, senderId: this.currentUserId, t: Date.now() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'THEME',
        roomId: this.currentRoomId,
        theme,
      }));
    }
  }

  public sendStatusSignal(status: 'online' | 'idle' | 'offline') {
    if (!this.currentRoomId) return;

    const signal = { type: 'STATUS', status, senderId: this.currentUserId, t: Date.now() + Math.random() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'STATUS',
        roomId: this.currentRoomId,
        status,
      }));
      return;
    }

    const dbStatus = status === 'online' ? 'in_chat' : status === 'idle' ? 'online' : 'offline';
    this.syncOwnUserStatus(dbStatus, status === 'offline');
  }

  public sendFriendAddSignal(partnerProfile: UserProfile) {
    if (!this.currentRoomId) return;

    const signal = { type: 'FRIEND_ADD', partnerProfile, senderId: this.currentUserId, t: Date.now() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'FRIEND_ADD',
        roomId: this.currentRoomId,
        partnerProfile,
      }));
    }
  }

  public sendLoudspeakerEvent(action: 'start' | 'end' | 'react', data: any = {}) {
    const payload = { action, ...data, senderId: this.currentUserId, t: Date.now() };

    if (this.currentRoomId && typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify({ type: 'LOUDSPEAKER_EVENT', ...payload }));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN && this.currentRoomId) {
      ws.send(JSON.stringify({
        type: 'LOUDSPEAKER_EVENT',
        roomId: this.currentRoomId,
        ...payload,
      }));
    }
  }

  public sendMessage(msg: ChatMessage) {
    if (!this.currentRoomId) return;

    this.persistMessage(msg);
    this.knownMsgIds.add(msg.id);

    // Primary real-time relay: WebSocket server
    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'CHAT_MESSAGE',
        roomId: this.currentRoomId,
        message: msg,
      }));
    }
  }

  public sendTypingSignal(isTyping: boolean) {
    if (!this.currentRoomId) return;

    const signal = { type: 'TYPING', isTyping, senderId: this.currentUserId, t: Date.now() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'TYPING',
        roomId: this.currentRoomId,
        isTyping,
      }));
    }
  }

  public sendSkipSignal(reason?: string) {
    if (!this.currentRoomId) return;

    const signal = { type: 'SKIP', reason, senderId: this.currentUserId, t: Date.now() };

    if (typeof window !== 'undefined') {
      localStorage.setItem(SIGNAL_STORAGE_PREFIX + this.currentRoomId, JSON.stringify(signal));
    }

    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'SKIP',
        roomId: this.currentRoomId,
        reason,
      }));
    }

    if (isFirebaseConfigured && db && !this.currentRoomId.startsWith('bot_')) {
      setDoc(
        doc(db, COLLECTIONS.CHAT_ROOMS, this.currentRoomId),
        {
          id: this.currentRoomId,
          status: 'ended',
          ended_at: new Date().toISOString(),
          ended_by: this.currentUserId || null,
          end_reason: reason || 'skipped',
        },
        { merge: true }
      ).catch(() => {});
    }
  }

  public injectSystemMessage(msg: ChatMessage) {
    if (typeof window === 'undefined') return;
    const roomId = msg.room_id || this.currentRoomId;
    if (!roomId) return;

    try {
      const key = MSG_STORAGE_PREFIX + roomId;
      const raw = localStorage.getItem(key);
      const msgs: ChatMessage[] = raw ? JSON.parse(raw) : [];
      if (!msgs.some((m) => m.id === msg.id)) {
        msgs.push(msg);
        const trimmed = msgs.slice(-200);
        localStorage.setItem(key, JSON.stringify(trimmed));
      }
    } catch (e) {}

    this.dispatchMessage(msg);
  }

  private persistMessageLocally(msg: ChatMessage) {
    if (typeof window === 'undefined') return;
    const roomId = msg.room_id || this.currentRoomId;
    if (!roomId) return;
    try {
      const key = MSG_STORAGE_PREFIX + roomId;
      const raw = localStorage.getItem(key);
      const msgs: ChatMessage[] = raw ? JSON.parse(raw) : [];
      if (!msgs.some((m) => m.id === msg.id)) {
        msgs.push(msg);
        const trimmed = msgs.slice(-200);
        localStorage.setItem(key, JSON.stringify(trimmed));
      }
    } catch (e) {}
  }

  private lastDeliveryErrorToastAt = 0;

  private notifyDeliveryFailure(err: any) {
    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      // Live WebSocket already relays the message; Firestore failure only affects reload backup.
      return;
    }
    const now = Date.now();
    if (now - this.lastDeliveryErrorToastAt < 15000) return;
    this.lastDeliveryErrorToastAt = now;
    try {
      const { useChatStore } = require('../store/useChatStore');
      const code = err?.code || 'unknown';
      const isQuota = code === 'resource-exhausted' || String(err?.message || '').toLowerCase().includes('quota');
      useChatStore.setState({
        actionToast: {
          type: 'error',
          message: isQuota
            ? '⚠️ Message delivery delayed: server Firestore quota temporarily exceeded.'
            : `⚠️ Could not sync message to server (${code}). Please check your connection.`,
        },
      });
    } catch (e) {}
  }

  public persistMessage(msg: ChatMessage) {
    if (typeof window === 'undefined') return;
    const roomId = msg.room_id || this.currentRoomId;
    if (!roomId) return;

    if (msg.reaction_update) {
      this.dispatchMessage(msg);
      return;
    }

    this.persistMessageLocally(msg);
    this.dispatchMessage(msg);

    // Persist once per message to Firestore `messages` collection (sender writes only)
    const isSenderOrBot =
      msg.sender_id === this.currentUserId ||
      msg.sender_id?.startsWith('bot_');

    if (isFirebaseConfigured && db && isSenderOrBot && !roomId.startsWith('bot_')) {
      const safeImageUrl =
        msg.image_url && !msg.image_url.startsWith('data:') ? msg.image_url : null;
      const safeSenderName =
        String(msg.sender_username || 'Student').trim().slice(0, 50) || 'Student';
      const safeReplyTo =
        msg.reply_to && msg.reply_to.id
          ? {
              id: String(msg.reply_to.id).slice(0, 128),
              sender_username: String(msg.reply_to.sender_username || 'Student').trim().slice(0, 50) || 'Student',
              message: msg.reply_to.message != null ? String(msg.reply_to.message).slice(0, 12000) : null,
            }
          : null;

      const payload = stripUndefinedDeep({
        id: msg.id,
        room_id: roomId,
        sender_id: msg.sender_id,
        sender_username: safeSenderName,
        message: msg.message != null ? String(msg.message).slice(0, 12000) : '',
        image_url: safeImageUrl,
        reply_to_id: safeReplyTo?.id || null,
        reply_to: safeReplyTo,
        reactions: msg.reactions || null,
        created_at: msg.created_at || new Date().toISOString(),
        ...(msg.game_data ? { game_data: msg.game_data } : {}),
      });

      const msgRef = doc(db, COLLECTIONS.MESSAGES, msg.id);
      setDoc(msgRef, payload).catch(async (err) => {
        console.warn('[Firestore Messages Insert Notice]', err?.message || err);
        if (err?.code === 'permission-denied') {
          try {
            const res = await fetch('/api/messages/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            if (res.ok) return;
          } catch (syncErr) {
            console.warn('[Messages Sync Fallback Error]', syncErr);
          }
          this.notifyDeliveryFailure(err);
          return;
        }
        if (err?.code === 'invalid-argument') {
          this.notifyDeliveryFailure(err);
          return;
        }
        setTimeout(() => {
          if (!db) return;
          setDoc(msgRef, payload).catch((retryErr) => {
            console.warn('[Firestore Messages Retry Failed]', retryErr?.message || retryErr);
            this.notifyDeliveryFailure(retryErr);
          });
        }, 600);
      });
    }
  }

  private loadPersistedMessages() {
    if (typeof window === 'undefined' || !this.currentRoomId) return;
    try {
      const key = MSG_STORAGE_PREFIX + this.currentRoomId;
      const raw = localStorage.getItem(key);
      if (!raw) return;
      if (raw === this.lastRawMessages) return;
      this.lastRawMessages = raw;
      const msgs: ChatMessage[] = JSON.parse(raw);
      msgs.forEach((msg) => this.dispatchMessage(msg));
    } catch (e) {}
  }

  private dispatchMessage(msg: ChatMessage) {
    if (this.knownMsgIds.has(msg.id)) return;
    this.knownMsgIds.add(msg.id);
    this.messageCallbacks.forEach((cb) => cb(msg));
  }

  public setPartnerId(partnerId: string) {
    this.currentPartnerId = partnerId;
  }

  public rejoinRoomIfActive() {
    if (!this.currentRoomId || !this.currentUserId) return;
    const ws = this.getSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'ROOM_JOIN',
        roomId: this.currentRoomId,
        userId: this.currentUserId,
        partnerId: this.currentPartnerId,
      }));
    }
  }

  public leaveRoom() {
    if (typeof window !== 'undefined' && this.storageListener) {
      window.removeEventListener('storage', this.storageListener);
      this.storageListener = null;
    }

    if (typeof window !== 'undefined' && this.unloadListener) {
      window.removeEventListener('beforeunload', this.unloadListener);
      window.removeEventListener('pagehide', this.unloadListener);
      this.unloadListener = null;
    }

    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    if (this.firestoreMsgsUnsub) {
      try { this.firestoreMsgsUnsub(); } catch (e) {}
      this.firestoreMsgsUnsub = null;
    }

    if (this.ghostTimeout) {
      clearTimeout(this.ghostTimeout);
      this.ghostTimeout = null;
    }

    if (this.firestorePartnerUnsub) {
      try { this.firestorePartnerUnsub(); } catch (e) {}
      this.firestorePartnerUnsub = null;
    }

    if (this.firestoreRoomUnsub) {
      try { this.firestoreRoomUnsub(); } catch (e) {}
      this.firestoreRoomUnsub = null;
    }

    this.messageCallbacks.clear();
    this.typingCallbacks.clear();
    this.skipCallbacks.clear();
    this.themeCallbacks.clear();
    this.statusCallbacks.clear();
    this.knownMsgIds.clear();
    this.lastRawMessages = null;
    this.partnerHasAckedRoom = false;
    this.lastUserStatusSyncAt = 0;
    this.lastSyncedUserStatus = null;
    this.roomJoinedAt = 0;
    this.lastHandledFsGameT = 0;
    this.currentRoomId = null;
    this.currentUserId = null;
    this.currentPartnerId = null;
  }
}

export const roomManager = new RoomManager();
