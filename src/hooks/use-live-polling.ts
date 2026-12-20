"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface LivePollingOptions {
  /** Polling only runs while true (e.g. drawer open, active tracked order). */
  enabled?: boolean;
  /** Interval between refreshes while the tab is visible. */
  intervalMs?: number;
}

export interface LivePollingState {
  lastUpdatedAt: number | null;
  refreshing: boolean;
  refreshNow: () => void;
}

/**
 * Lightweight auto-refresh loop for live order/admin data.
 * - Runs only while `enabled` and the tab is visible.
 * - Refreshes immediately when the tab regains focus, visibility or network.
 * - Never overlaps runs; a task returning `false` does not bump the timestamp.
 * - Cleans up timers/listeners on unmount or when disabled.
 */
export function useLivePolling(
  task: () => void | boolean | Promise<void | boolean>,
  { enabled = true, intervalMs = 5000 }: LivePollingOptions = {},
): LivePollingState {
  const taskRef = useRef(task);
  const runningRef = useRef(false);
  const mountedRef = useRef(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    taskRef.current = task;
  }, [task]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    if (mountedRef.current) setRefreshing(true);
    try {
      const result = await taskRef.current();
      if (result !== false && mountedRef.current) setLastUpdatedAt(Date.now());
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[live-polling] refresh failed", error);
      }
    } finally {
      runningRef.current = false;
      if (mountedRef.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (document.visibilityState === "visible") void run();
    };
    const timer = window.setInterval(tick, intervalMs);
    const onWake = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
    };
  }, [enabled, intervalMs, run]);

  const refreshNow = useCallback(() => {
    void run();
  }, [run]);

  return { lastUpdatedAt, refreshing, refreshNow };
}
