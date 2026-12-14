/* Live updates from the server (plans 22 and 46a).

While someone is signed in, this keeps one WebSocket open to /api/v1/live. Events carry IDs only.
A screen that hears one refetches through the normal API, so the server's role checks still
decide what it may show. Nothing is stored: events live in memory only and are never replayed.

Screens also refetch whenever the socket (re)connects, because events sent while it was down
are lost. useLiveEvent("connected", reload) covers that. Plan 46a: coming back to the foreground
reconnects at once (no waiting on backoff) and raises "connected" so screens catch up.

The parsing, close-code and backoff rules live in ./protocol.ts (tested with node:test). */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { refreshAccessToken, useAuth } from "@/shared/auth/AuthProvider";
import { readSession } from "@/shared/auth/session";
import { useScreenReturn } from "@/shared/hooks/useScreenReturn";
import { backoffDelay, closeAction, parseEvent, type LiveEvent } from "@/shared/live/protocol";

export type { LiveEvent } from "@/shared/live/protocol";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";
const LIVE_URL = `${API_URL.replace(/^http/, "ws")}/api/v1/live`;

/* "connected" fires after every successful (re)connect so screens can catch up. */
type LiveEventType = LiveEvent["type"] | "connected";
type EventFor<T extends LiveEventType> = T extends "connected" ? { type: "connected" } : Extract<LiveEvent, { type: T }>;
type Listener = (event: LiveEvent | { type: "connected" }) => void;

type LiveContextValue = { subscribe: (listener: Listener) => () => void };

const LiveContext = createContext<LiveContextValue | null>(null);

/* Development demo mode (plan 33): the in-memory demo clinic raises the same events the server
would, into the same listeners, so the existing hooks refetch exactly as they do for real changes.
Nothing else calls this. */
const localSinks = new Set<(event: LiveEvent) => void>();

export function emitLocalLiveEvent(event: LiveEvent): void {
  for (const sink of localSinks) sink(event);
}

export function LiveProvider({ children }: { children: ReactNode }) {
  const { status, signOut } = useAuth();
  const [listeners] = useState(() => new Set<Listener>());
  const signOutRef = useRef(signOut);
  useEffect(() => {
    signOutRef.current = signOut;
  }, [signOut]);

  useEffect(() => {
    // Only development demo mode raises local events; elsewhere this registers nothing.
    if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return;
    const sink = (event: LiveEvent) => {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch {
          // One screen's handler must not break the others.
        }
      }
    };
    localSinks.add(sink);
    return () => {
      localSinks.delete(sink);
    };
  }, [listeners]);

  useEffect(() => {
    if (status !== "signedIn") return;

    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;
    let refreshingToken = false;

    const emit = (event: LiveEvent | { type: "connected" }) => {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch {
          // One screen's handler must not break the others.
        }
      }
    };

    const scheduleRetry = () => {
      if (stopped) return;
      const delay = backoffDelay(attempt);
      attempt++;
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        open(readSession()?.accessToken);
      }, delay);
    };

    const open = (token: string | undefined) => {
      if (stopped) return;
      if (!token) return void signOutRef.current();

      const ws = new WebSocket(LIVE_URL);
      socket = ws;

      ws.onopen = () => ws.send(JSON.stringify({ type: "auth", token }));

      ws.onmessage = (message) => {
        const event = parseEvent(message.data);
        if (event === "ready") {
          attempt = 0;
          emit({ type: "connected" });
        } else if (event) {
          emit(event);
        }
      };

      ws.onclose = (closeEvent) => {
        if (socket === ws) socket = null;
        if (stopped) return;
        switch (closeAction(closeEvent.code)) {
          case "refresh":
            // The token ran out or the user's access changed: get a new one, then reconnect. If
            // the refresh was refused the session is cleared and the user must sign in; a network
            // failure keeps it, so retry.
            refreshingToken = true;
            void refreshAccessToken().then((fresh) => {
              refreshingToken = false;
              if (stopped) return;
              if (fresh) open(fresh);
              else if (!readSession()) void signOutRef.current();
              else scheduleRetry();
            });
            return;
          case "stop":
            return; // A bug in this file; retrying would loop.
          case "retry-slow":
            attempt = Math.max(attempt, 4);
            return scheduleRetry();
          case "retry":
            return scheduleRetry();
        }
      };
    };

    /* Plan 46a. Back in the foreground: phones often drop the socket in the background, and
    events sent meanwhile are lost. Reconnect now instead of waiting out the backoff; if the socket
    survived, still tell screens to catch up. */
    const onAppState = (next: string) => {
      if (stopped || next !== "active") return;
      if (socket && socket.readyState === WebSocket.OPEN) return emit({ type: "connected" });
      if (socket || refreshingToken) return; // Already connecting; "ready" will raise "connected".
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = undefined;
      attempt = 0;
      open(readSession()?.accessToken);
    };
    const appState = AppState.addEventListener("change", onAppState);

    open(readSession()?.accessToken);

    return () => {
      stopped = true;
      appState.remove();
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close(1000, "Signed out");
      socket = null;
    };
  }, [status, listeners]);

  const value = useMemo<LiveContextValue>(
    () => ({
      subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    }),
    [listeners],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

/* Calls handler for each live event of this type. Use it to refetch, never to patch data in place.
Phones (plan 68): a screen covered by another one ignores events; its data hook refetches on return. */
export function useLiveEvent<T extends LiveEventType>(type: T, handler: (event: EventFor<T>) => void): void {
  const context = useContext(LiveContext);
  if (!context) throw new Error("useLiveEvent must be used within LiveProvider");
  const away = useScreenReturn();
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(
    () =>
      context.subscribe((event) => {
        if (event.type === type && !away.current) handlerRef.current(event as EventFor<T>);
      }),
    [context, type, away],
  );
}
