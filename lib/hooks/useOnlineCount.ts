'use client';

import { useEffect, useState } from 'react';
import { getWsUrl } from '../realtime/matchmakingEngine';

/**
 * Hook that provides live online student count across WebSockets
 * and multi-tab BroadcastChannel / localStorage mesh.
 */
export function useOnlineCount(): number {
  const [count, setCount] = useState<number>(1);

  useEffect(() => {
    const url = getWsUrl();
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;
    let bc: BroadcastChannel | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    const tabId = 'tab_' + Math.random().toString(36).substring(2, 9);
    const activeTabs = new Map<string, number>();
    activeTabs.set(tabId, Date.now());

    // BroadcastChannel mesh for multi-tab synchronization
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('capitalk_lobby_presence');
        bc.onmessage = (e) => {
          if (e.data?.type === 'HEARTBEAT') {
            activeTabs.set(e.data.tabId, Date.now());
            pruneTabs();
          } else if (e.data?.type === 'LEAVE') {
            activeTabs.delete(e.data.tabId);
            pruneTabs();
          }
        };

        const sendHeartbeat = () => {
          if (unmounted) return;
          try {
            bc?.postMessage({ type: 'HEARTBEAT', tabId, time: Date.now() });
          } catch (e) {}
        };

        const pruneTabs = () => {
          const now = Date.now();
          for (const [id, ts] of activeTabs.entries()) {
            if (now - ts > 6000) {
              activeTabs.delete(id);
            }
          }
          if (!url) {
            setCount(Math.max(1, activeTabs.size));
          }
        };

        sendHeartbeat();
        heartbeatTimer = setInterval(() => {
          sendHeartbeat();
          pruneTabs();
        }, 2500);
      } catch (e) {}
    }

    // 1. Primary: WebSocket server live connection count
    if (url) {
      function connectWs() {
        try {
          ws = new WebSocket(url!);
          ws.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data);
              if (data.type === 'ONLINE_COUNT') {
                setCount(Math.max(1, data.count));
              }
            } catch (e) {}
          };
          ws.onclose = () => {
            if (!unmounted) reconnectTimer = setTimeout(connectWs, 3000);
          };
          ws.onerror = () => ws?.close();
        } catch (e) {
          // ignore
        }
      }
      connectWs();
    }
    // 2. Fallback: Local mesh count
    else {
      try {
        const raw = localStorage.getItem('capitalk_shared_queue_v4');
        const queue: any[] = raw ? JSON.parse(raw) : [];
        setCount(Math.max(activeTabs.size, queue.length, 1));
      } catch (e) {
        setCount(Math.max(1, activeTabs.size));
      }
    }

    return () => {
      unmounted = true;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
      if (bc) {
        try {
          bc.postMessage({ type: 'LEAVE', tabId });
          bc.close();
        } catch (e) {}
      }
    };
  }, []);

  return count;
}
