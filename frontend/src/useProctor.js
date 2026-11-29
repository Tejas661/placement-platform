import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

const AWAY_SECONDS = 1; // leaving for less than this is ignored (a notification flash)

/**
 * Watches the browser while a proctored interview runs and reports to the server.
 * The SERVER counts the strikes; this hook only shows what the server says.
 */
export function useProctor(sessionId, enabled) {
  const [state, setState] = useState({ strikes: 0, max: 2, status: "active", message: "" });

  const send = useCallback(
    async (type, detail = "") => {
      if (!sessionId) return;
      try {
        const r = await api.post(`/ai/proctor/${sessionId}/event/`, { type, detail });
        setState({
          strikes: r.strikes,
          max: r.max_strikes,
          status: r.status,
          message: r.message || "",
        });
      } catch (err) {
        setState((s) => ({ ...s, message: err.message }));
      }
    },
    [sessionId]
  );

  useEffect(() => {
    if (!enabled || !sessionId || state.status !== "active") return;

    let timer = null;
    const away = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (document.hidden || !document.hasFocus()) send("left_window");
      }, AWAY_SECONDS * 1000);
    };
    const back = () => {
      clearTimeout(timer);
      timer = null;
    };

    const onVisibility = () => (document.hidden ? away() : back());
    const onFullscreen = () => {
      if (!document.fullscreenElement) send("fullscreen_exit");
    };
    const onPaste = (e) => {
      e.preventDefault(); // pasting is blocked, and counted
      send("paste");
    };
    const onCopy = () => send("copy");
    const onContext = (e) => {
      e.preventDefault();
      send("context_menu");
    };
    const onOffline = () => send("offline");
    const onBeforeUnload = (e) => {
      e.preventDefault(); // asks "Leave site?" instead of silently closing
      e.returnValue = "";
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", away);
    window.addEventListener("focus", back);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("copy", onCopy);
    document.addEventListener("contextmenu", onContext);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", away);
      window.removeEventListener("focus", back);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("contextmenu", onContext);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [enabled, sessionId, state.status, send]);

  return state;
}
