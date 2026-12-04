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

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accessToken, isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    const socket = io(API_BASE || undefined, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
    });

    socket.on('disconnect', (_reason) => {
      setIsConnected(false);
    });

    socket.on('connect_error', (_err) => {
      setIsConnected(false);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [isAuthenticated, accessToken]);

  const onAlertNew = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('alert:new', handler);
    return () => {
      s.off('alert:new', handler);
    };
  }, []);

  const onAlertStatus = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('alert:status', handler);
    return () => {
      s.off('alert:status', handler);
    };
  }, []);

  const onMetricsUpdate = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('metrics:update', handler);
    return () => {
      s.off('metrics:update', handler);
    };
  }, []);

  const onEndpointStatus = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('endpoint:status', handler);
    return () => {
      s.off('endpoint:status', handler);
    };
  }, []);

  const onEndpointTelemetry = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('endpoint:telemetry', handler);
    return () => {
      s.off('endpoint:telemetry', handler);
    };
  }, []);

  const onIncidentNew = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('incident:new', (payload) => handler(payload.data || payload));
    return () => {
      s.off('incident:new');
    };
  }, []);

  const onIncidentStatus = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('incident:status', (payload) => handler(payload.data || payload));
    return () => {
      s.off('incident:status');
    };
  }, []);

  const onIncidentAssignment = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('incident:assignment', (payload) => handler(payload.data || payload));
    return () => {
      s.off('incident:assignment');
    };
  }, []);

  const onIncidentUpdated = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('incident:updated', (payload) => handler(payload.data || payload));
    return () => {
      s.off('incident:updated');
    };
  }, []);

  const onSecurityNotification = useCallback((handler: (data: any) => void) => {
    const s = socketRef.current;
    if (!s) return () => {};
    s.on('security:notification', (payload) => handler(payload.data || payload));
    return () => {
      s.off('security:notification');
    };
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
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

