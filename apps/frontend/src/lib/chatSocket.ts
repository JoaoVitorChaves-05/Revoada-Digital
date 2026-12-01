import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from '../auth/token';
import type {
  ChatMessage,
  SendMessageError,
  SendMessagePayload,
} from '../types/chat.types';

// URL do servidor Socket.IO. Em produção aponta para o backend persistente
// (ex.: Railway) via VITE_SOCKET_URL; em dev, cai no backend local.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:3000';

// Eventos que o servidor envia ao cliente.
interface ServerToClientEvents {
  newMsg: (message: ChatMessage) => void;
  sendMsgError: (error: SendMessageError) => void;
}

// Eventos que o cliente envia ao servidor.
interface ClientToServerEvents {
  sendMsg: (
    payload: SendMessagePayload,
    ack?: (result: { ok: boolean; error?: string }) => void,
  ) => void;
  markRead: (payload: { conversationId: string }) => void;
}

export type ChatSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

let socket: ChatSocket | null = null;
let currentUserId: string | null = null;

/**
 * Conecta (ou reusa) um único socket por sessão para o userId informado.
 * Se o userId mudar (troca de sessão/login), recria a conexão.
 * Autenticação por JWT: o token do login vai no handshake.auth.token e é
 * verificado pelo identityMiddleware do backend.
 */
export function connectChatSocket(userId: string): ChatSocket {
  if (socket && currentUserId === userId) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  currentUserId = userId;
  socket = io(SOCKET_URL, {
    auth: { token: getAuthToken() },
    transports: ['websocket'],
    autoConnect: true,
  });

  return socket;
}

export function getChatSocket(): ChatSocket | null {
  return socket;
}

export function disconnectChatSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentUserId = null;
  }
}
