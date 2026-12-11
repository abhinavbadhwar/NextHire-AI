import { io } from 'socket.io-client';

let socket = null;
export const connectSocket = () => (socket ||= io(import.meta.env.VITE_API_URL || '/', { auth: { token: localStorage.getItem('nh_token') } }));
export const disconnectSocket = () => { socket?.disconnect(); socket = null; };
