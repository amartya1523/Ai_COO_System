import { io } from 'socket.io-client';

let socket = null;

export const initSocket = (userId, orgId) => {
  if (socket?.connected) return socket;

  socket = io('/', { withCredentials: true, transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    console.log('[Socket] Connected:', socket.id);
    if (userId) socket.emit('join:user', userId);
    if (orgId)  socket.emit('join:org', orgId);
  });

  socket.on('disconnect', (reason) => {
    console.log('[Socket] Disconnected:', reason);
  });

  socket.on('connect_error', (err) => {
    console.warn('[Socket] Connection error:', err.message);
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
