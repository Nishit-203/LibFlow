import { io } from 'socket.io-client';

// Dev: same-origin, forwarded by the Vite proxy.
// Production: set VITE_SOCKET_URL to the backend origin (e.g. https://libflow-api.onrender.com).
const url = import.meta.env.VITE_SOCKET_URL || '/';

export const connectSocket = () => io(url, { auth: { token: localStorage.getItem('lf_token') } });
