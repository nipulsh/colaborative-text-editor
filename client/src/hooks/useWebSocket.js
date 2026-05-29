import { useEffect, useRef, useCallback } from 'react';
import { wsService } from '../services/websocket.js';
import { useEditorStore } from '../store/editorStore.js';

/**
 * Hook that wires WebSocket events to Zustand store and CRDT.
 */
export function useWebSocket(roomId, userName) {
  const joinedRef = useRef(false);
  const typingTimeoutRef = useRef(null);

  const {
    initCrdt,
    setConnectionStatus,
    setRoom,
    applyRemoteOperation,
    setUsers,
    setRemoteCursor,
    setTyping,
    setSyncState,
    addPendingOp,
    clearPendingOps,
    clientId: storeClientId,
    roomId: storeRoomId,
  } = useEditorStore();

  useEffect(() => {
    let mounted = true;

    const setup = async () => {
      setConnectionStatus('connecting');

      const unsubscribers = [
        wsService.on('connection', ({ status, attempt }) => {
          if (!mounted) return;
          setConnectionStatus(status, attempt ?? 0);
        }),

        wsService.on('connected', ({ clientId }) => {
          if (!mounted) return;
          initCrdt(clientId);
        }),

        wsService.on('joined', (data) => {
          if (!mounted) return;
          joinedRef.current = true;
          setRoom(data);
        }),

        wsService.on('operation', ({ operation, text, vectorClock, from }) => {
          if (!mounted) return;
          applyRemoteOperation(operation, text);
          if (vectorClock) {
            useEditorStore.setState({ vectorClock });
          }
        }),

        wsService.on('user_joined', ({ users }) => {
          if (!mounted) return;
          setUsers(users);
        }),

        wsService.on('user_left', ({ users }) => {
          if (!mounted) return;
          setUsers(users);
        }),

        wsService.on('cursor', ({ clientId, cursor }) => {
          if (!mounted) return;
          setRemoteCursor(clientId, cursor);
        }),

        wsService.on('typing', ({ clientId, isTyping, name }) => {
          if (!mounted) return;
          setTyping(clientId, isTyping, name);
        }),

        wsService.on('sync_response', ({ snapshot }) => {
          if (!mounted) return;
          const { clientId, pendingOps } = useEditorStore.getState();
          if (clientId && snapshot) {
            setRoom({
              roomId: snapshot.roomId,
              clientId,
              name: useEditorStore.getState().userName,
              color: useEditorStore.getState().userColor,
              snapshot,
            });
            setSyncState('synced');
            // Replay ops that were queued while offline
            pendingOps.forEach((op) => {
              wsService.sendOperation(snapshot.roomId, op);
            });
            clearPendingOps();
          }
        }),

        wsService.on('reconnected', () => {
          if (!mounted) return;
          setSyncState('syncing');
          const { roomId: rid, userName: name } = useEditorStore.getState();
          if (rid) {
            wsService.join(rid, name || userName);
            wsService.requestSync(rid);
          }
        }),

        wsService.on('error', ({ message }) => {
          console.error('[WS Error]', message);
        }),
      ];

      try {
        await wsService.connect();
        if (roomId && userName) {
          wsService.join(roomId, userName);
        }
      } catch (err) {
        console.error('WebSocket connection failed:', err);
        setConnectionStatus('failed');
      }

      return unsubscribers;
    };

    let cleanups = [];
    setup().then((unsubs) => {
      cleanups = unsubs ?? [];
    });

    return () => {
      mounted = false;
      cleanups.forEach((fn) => fn());
      if (storeRoomId) {
        wsService.leave(storeRoomId);
      }
      wsService.disconnect();
      joinedRef.current = false;
    };
  }, [roomId, userName]);

  const sendOperations = useCallback((ops) => {
    const { roomId: rid } = useEditorStore.getState();
    if (!rid) return;

    ops.forEach((op) => {
      if (!wsService.isConnected()) {
        addPendingOp(op);
      }
      wsService.sendOperation(rid, op);
    });
  }, []);

  const sendCursor = useCallback((cursor) => {
    const { roomId: rid } = useEditorStore.getState();
    if (rid) wsService.sendCursor(rid, cursor);
  }, []);

  const sendTyping = useCallback((isTyping) => {
    const { roomId: rid } = useEditorStore.getState();
    if (rid) wsService.sendTyping(rid, isTyping);
  }, []);

  const notifyTyping = useCallback(() => {
    sendTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => sendTyping(false), 1500);
  }, [sendTyping]);

  return {
    sendOperations,
    sendCursor,
    notifyTyping,
    isConnected: wsService.isConnected(),
  };
}
