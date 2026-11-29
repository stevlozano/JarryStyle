"use client";
import { useCallback, useSyncExternalStore } from "react";

const EVT = "js-local-flag";

/** Bandera booleana en localStorage, sincronizada entre componentes y sin desajuste de hidratación. */
export function useLocalFlag(key: string, fallback: boolean): [boolean, (v: boolean) => void] {
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener(EVT, cb);
    window.addEventListener("storage", cb);
    return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
  }, []);
  const value = useSyncExternalStore(
    subscribe,
    () => { try { const v = localStorage.getItem(key); return v === null ? fallback : v === "1"; } catch { return fallback; } },
    () => fallback,
  );
  const set = useCallback((v: boolean) => {
    try { localStorage.setItem(key, v ? "1" : "0"); } catch {}
    window.dispatchEvent(new Event(EVT));
  }, [key]);
  return [value, set];
}

/** Tema oscuro: lee la clase del <html> (la pone el script del layout) y la cambia. */
export function useDarkMode(): [boolean, () => void] {
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener(EVT, cb);
    return () => window.removeEventListener(EVT, cb);
  }, []);
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains("dark"), () => false);
  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains("dark");
    const el = document.documentElement;
    el.classList.toggle("dark", next);
    el.classList.toggle("light", !next);
    el.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
    window.dispatchEvent(new Event(EVT));
  }, []);
  return [dark, toggle];
}
