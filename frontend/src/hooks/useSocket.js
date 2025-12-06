// frontend/src/hooks/useSocket.js
// Make sure your hook returns socket like this:

import { useEffect, useState } from 'react';
import io from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

let socket = null;
let socketPromise = null;

const initializeSocket = () => {
  if (socket && socket.connected) {
    console.log('[SOCKET] Already connected:', socket.id);
    return Promise.resolve(socket);
  }

  if (socketPromise) {
    console.log('[SOCKET] Connection in progress...');
    return socketPromise;
  }

  console.log('[SOCKET] Initializing new connection to:', SOCKET_URL);

  socketPromise = new Promise((resolve, reject) => {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    socket.on('connect', () => {
      console.log('[SOCKET] ✅ Connected:', socket.id);
      socketPromise = null;
      resolve(socket);
    });

    socket.on('connect_error', (error) => {
      console.error('[SOCKET] ❌ Connection error:', error);
      socketPromise = null;
      reject(error);
    });

    socket.on('disconnect', (reason) => {
      console.log('[SOCKET] Disconnected:', reason);
    });

    setTimeout(() => {
      if (!socket.connected) {
        console.error('[SOCKET] Connection timeout');
        socketPromise = null;
        reject(new Error('Connection timeout'));
      }
    }, 10000);
  });

  return socketPromise;
};

export const useSocket = () => {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    initializeSocket().catch(console.error);

    if (socket) {
      const handleConnect = () => {
        console.log('[useSocket] Connected');
        setConnected(true);
      };

      const handleDisconnect = () => {
        console.log('[useSocket] Disconnected');
        setConnected(false);
      };

      socket.on('connect', handleConnect);
      socket.on('disconnect', handleDisconnect);

      if (socket.connected) {
        setConnected(true);
      }

      return () => {
        socket.off('connect', handleConnect);
        socket.off('disconnect', handleDisconnect);
      };
    }
  }, []);

  const emit = (event, data) => {
    if (socket && socket.connected) {
      console.log(`[SOCKET] Emitting ${event}:`, data);
      socket.emit(event, data);
    } else {
      console.error('[SOCKET] Cannot emit, not connected');
    }
  };

  const on = (event, callback) => {
    if (socket) {
      console.log(`[SOCKET] Registering listener for: ${event}`);
      socket.on(event, callback);
      
      return () => {
        console.log(`[SOCKET] Removing listener for: ${event}`);
        socket.off(event, callback);
      };
    }
    return () => {};
  };

  return {
    socket,
    connected,
    emit,
    on
  };
};

export const waitForSocket = () => {
  return initializeSocket();
};

export default useSocket;