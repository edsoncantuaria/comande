import { useEffect, useRef, useState } from "react";

type WsStatus = "connecting" | "open" | "closed";

export function useWs(url: string | null, onMessage: (data: unknown) => void) {
  const [status, setStatus] = useState<WsStatus>("closed");
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const closedByUser = useRef(false);

  useEffect(() => {
    if (!url) return;
    closedByUser.current = false;

    function connect() {
      setStatus("connecting");
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}${url}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retryRef.current = 0;
        setStatus("open");
      };
      ws.onmessage = (ev) => {
        try {
          onMessageRef.current(JSON.parse(String(ev.data)));
        } catch {
          /* ignore */
        }
      };
      ws.onclose = () => {
        setStatus("closed");
        wsRef.current = null;
        if (closedByUser.current) return;
        const delay = Math.min(1000 * Math.pow(2, retryRef.current), 8000);
        retryRef.current += 1;
        timerRef.current = window.setTimeout(connect, delay);
      };
      ws.onerror = () => {
        /* close handler will fire */
      };
    }

    connect();
    return () => {
      closedByUser.current = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      wsRef.current?.close();
    };
  }, [url]);

  return status;
}
