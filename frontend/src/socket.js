import { io } from 'socket.io-client';

let socket = null;
export const connectSocket = () => (socket ||= io('/', { auth: { token: localStorage.getItem('nh_token') } }));
export const disconnectSocket = () => { socket?.disconnect(); socket = null; };
