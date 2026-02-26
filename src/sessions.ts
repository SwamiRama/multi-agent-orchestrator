import type { Session } from "./types.js";

const SESSION_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_SESSIONS = 20;

const sessions = new Map<string, Session>();

let cleanupInterval: ReturnType<typeof setInterval> | null = null;

export function startCleanup(): void {
  if (cleanupInterval) return;
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions) {
      if (now - session.updatedAt > SESSION_TTL_MS) {
        sessions.delete(id);
      }
    }
  }, 60_000);
  cleanupInterval.unref();
}

export function stopCleanup(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

export function createSession(session: Session): Session {
  if (sessions.size >= MAX_SESSIONS) {
    // evict oldest
    let oldestId: string | null = null;
    let oldestTime = Infinity;
    for (const [id, s] of sessions) {
      if (s.updatedAt < oldestTime) {
        oldestTime = s.updatedAt;
        oldestId = id;
      }
    }
    if (oldestId) sessions.delete(oldestId);
  }
  sessions.set(session.id, session);
  return session;
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function updateSession(session: Session): void {
  session.updatedAt = Date.now();
  sessions.set(session.id, session);
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}
