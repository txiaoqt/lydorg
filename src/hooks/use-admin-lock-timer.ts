import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type AdminLock = { timerId: string; seconds: number };
type SavedLock = { identifier: string; timerId: string; until: number };
const key = "admin-sign-in-lock";
const normalize = (value: string) => value.trim().toLowerCase();

function restore(): SavedLock | null {
  try {
    const lock = JSON.parse(sessionStorage.getItem(key) || "null");
    if (typeof lock?.identifier === "string" && typeof lock.timerId === "string" &&
        Number.isFinite(lock.until) && lock.until > Date.now()) return lock;
    sessionStorage.removeItem(key);
  } catch { /* Storage may be disabled. */ }
  return null;
}

export const savedLockedUsername = () => restore()?.identifier;

export function useAdminLockTimer(enabled: boolean, username: string) {
  const [lock, setLock] = useState(restore);
  const [now, setNow] = useState(Date.now);
  const identifier = normalize(username);

  useEffect(() => {
    try {
      if (lock) sessionStorage.setItem(key, JSON.stringify(lock));
      else sessionStorage.removeItem(key);
    } catch { /* In-memory countdown still works. */ }
    if (!lock) return;
    const tick = () => {
      const time = Date.now();
      if (time >= lock.until) setLock(current => current === lock ? null : current);
      setNow(time);
    };
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [lock]);

  const timerId = enabled && lock?.identifier === identifier ? lock.timerId : null;
  useEffect(() => {
    if (!timerId || !supabase) return;
    let cancelled = false;
    let pending = false;
    async function sync() {
      if (pending || !supabase) return;
      pending = true;
      const started = Date.now();
      try {
        const { data, error } = await supabase.rpc("admin_lock_seconds", { _timer_id: timerId });
        if (cancelled || error || typeof data !== "number") return;
        const until = started + data * 1000;
        setLock(current => {
          if (!current || current.timerId !== timerId) return current;
          if (data <= 0) return null;
          return Math.abs(current.until - until) >= 1000 ? { ...current, until } : current;
        });
      } catch { /* Keep counting down from the last server response when offline. */ }
      finally { pending = false; }
    }
    void sync();
    const poll = window.setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.removeEventListener("focus", sync);
    };
  }, [timerId]);

  const seconds = timerId && lock ? Math.max(0, Math.ceil((lock.until - now) / 1000)) : 0;
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    countdown: seconds ? pad(Math.floor(seconds / 60)) + ":" + pad(seconds % 60) : null,
    start: ({ timerId, seconds }: AdminLock) => {
      const time = Date.now();
      setNow(time);
      setLock({ identifier, timerId, until: time + seconds * 1000 });
    },
  };
}
