"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Identificador anónimo de la visita (no es un dato personal). */
export function sessionId(): string {
  try {
    let id = sessionStorage.getItem("js_sid");
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("js_sid", id); }
    return id;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 12);
  }
}

export function track(type: "pageview" | "heartbeat" | "video", path: string, meta?: Record<string, string | number | boolean>) {
  const body = JSON.stringify({ type, path, sid: sessionId(), meta });
  if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
    fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }
}

/** Registra cada pantalla vista y un latido cada 45 s mientras la pestaña está a la vista (para «en línea»). */
export function Tracker() {
  const path = usePathname();
  useEffect(() => { track("pageview", path); }, [path]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) track("heartbeat", location.pathname); }, 45_000);
    return () => clearInterval(t);
  }, []);
  return null;
}
