/**
 * Token JWT da sessão. Mesma chave usada pelo interceptor do services/api.ts
 * ('authToken'), para que REST (axios/fetch) e Socket.IO compartilhem o token
 * emitido pelo backend no login.
 */
const TOKEN_KEY = 'authToken';

/** Lê o token da sessão; null se ausente ou fora do browser. */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Grava o token da sessão. Ignora falhas de storage (ex.: modo privado). */
export function setAuthToken(token: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* ignora */
  }
}

/** Remove o token da sessão. */
export function clearAuthToken(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignora */
  }
}
