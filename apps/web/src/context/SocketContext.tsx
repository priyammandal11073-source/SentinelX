import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  onAlertNew: (handler: (data: any) => void) => () => void;
  onAlertStatus: (handler: (data: any) => void) => () => void;
  onMetricsUpdate: (handler: (data: any) => void) => () => void;
  onEndpointStatus: (handler: (data: any) => void) => () => void;
  onEndpointTelemetry: (handler: (data: any) => void) => () => void;
  onIncidentNew: (handler: (data: any) => void) => () => void;
  onIncidentStatus: (handler: (data: any) => void) => () => void;
  onIncidentAssignment: (handler: (data: any) => void) => () => void;
  onIncidentUpdated: (handler: (data: any) => void) => () => void;
  onSecurityNotification: (handler: (data: any) => void) => () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

const DIRECT_EVENTS = [
  'alert:new',
  'alert:status',
  'metrics:update',
  'endpoint:status',
  'endpoint:telemetry',
] as const;

const UNWRAPPED_EVENTS = [
  'incident:new',
  'incident:status',
  'incident:assignment',
  'incident:updated',
  'security:notification',
] as const;

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accessToken, isAuthenticated, refreshSession } = useAuth();
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [activeSocket, setActiveSocket] = useState<Socket | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const tokenRef = useRef<string | null>(accessToken);
  const isRefreshingAuthRef = useRef<boolean>(false);
  tokenRef.current = accessToken;
  // Registry persists across early mounts, token refreshes, and socket reconnections
  const subscribersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());

  const subscribe = useCallback((eventName: string, handler: (data: any) => void) => {
    let set = subscribersRef.current.get(eventName);
    if (!set) {
      set = new Set();
      subscribersRef.current.set(eventName, set);
    }
    set.add(handler);
    return () => {
      const current = subscribersRef.current.get(eventName);
      if (current) {
        current.delete(handler);
        if (current.size === 0) {
          subscribersRef.current.delete(eventName);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setActiveSocket(null);
      setIsConnected(false);
      return;
    }

    const socket = io(API_BASE || undefined, {
      auth: (cb) => cb({ token: tokenRef.current }),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;
    setActiveSocket(socket);

    const dispatch = (eventName: string, data: any) => {
      const handlers = subscribersRef.current.get(eventName);
      if (!handlers || handlers.size === 0) return;
      handlers.forEach((fn) => {
        try {
          fn(data);
        } catch (err) {
          console.error(`[SocketContext] Listener error on '${eventName}':`, err);
        }
      });
    };

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);
    const handleConnectError = (err: any) => {
      setIsConnected(false);
      const msg = String(err?.message || '').toLowerCase();
      const isAuthErr =
        msg.includes('auth') ||
        msg.includes('token') ||
        msg.includes('jwt') ||
        msg.includes('expired') ||
        msg.includes('unauthorized');
      if (isAuthErr && !isRefreshingAuthRef.current) {
        isRefreshingAuthRef.current = true;
        refreshSession()
          .then((newToken) => {
            if (newToken) {
              tokenRef.current = newToken;
              if (socketRef.current === socket && !socket.connected) {
                socket.connect();
              }
            }
          })
          .finally(() => {
            isRefreshingAuthRef.current = false;
          });
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    const boundListeners: Array<[string, (...args: any[]) => void]> = [];

    for (const ev of DIRECT_EVENTS) {
      const listener = (payload: any) => dispatch(ev, payload);
      socket.on(ev, listener);
      boundListeners.push([ev, listener]);
    }

    for (const ev of UNWRAPPED_EVENTS) {
      const listener = (payload: any) => dispatch(ev, payload?.data ?? payload);
      socket.on(ev, listener);
      boundListeners.push([ev, listener]);
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      for (const [ev, listener] of boundListeners) {
        socket.off(ev, listener);
      }
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
      setActiveSocket(null);
      setIsConnected(false);
    };
  }, [isAuthenticated, refreshSession]);

  const onAlertNew = useCallback((handler: (data: any) => void) => subscribe('alert:new', handler), [subscribe]);
  const onAlertStatus = useCallback((handler: (data: any) => void) => subscribe('alert:status', handler), [subscribe]);
  const onMetricsUpdate = useCallback((handler: (data: any) => void) => subscribe('metrics:update', handler), [subscribe]);
  const onEndpointStatus = useCallback((handler: (data: any) => void) => subscribe('endpoint:status', handler), [subscribe]);
  const onEndpointTelemetry = useCallback((handler: (data: any) => void) => subscribe('endpoint:telemetry', handler), [subscribe]);
  const onIncidentNew = useCallback((handler: (data: any) => void) => subscribe('incident:new', handler), [subscribe]);
  const onIncidentStatus = useCallback((handler: (data: any) => void) => subscribe('incident:status', handler), [subscribe]);
  const onIncidentAssignment = useCallback((handler: (data: any) => void) => subscribe('incident:assignment', handler), [subscribe]);
  const onIncidentUpdated = useCallback((handler: (data: any) => void) => subscribe('incident:updated', handler), [subscribe]);
  const onSecurityNotification = useCallback((handler: (data: any) => void) => subscribe('security:notification', handler), [subscribe]);

  return (
    <SocketContext.Provider
      value={{
        socket: activeSocket,
        isConnected,
        onAlertNew,
        onAlertStatus,
        onMetricsUpdate,
        onEndpointStatus,
        onEndpointTelemetry,
        onIncidentNew,
        onIncidentStatus,
        onIncidentAssignment,
        onIncidentUpdated,
        onSecurityNotification,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = (): SocketContextType => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
