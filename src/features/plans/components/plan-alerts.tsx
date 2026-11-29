"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@heroui/react";

type Notice = { id: string; kind: string; name: string; message: string; whatsapp: string; at: number };
const TITLE: Record<string, string> = { due_soon: "Plan por vencer", due_today: "Plan vence hoy", overdue: "Plan vencido", paid: "Pago registrado", manual: "Aviso enviado" };

/**
 * Avisos en tiempo real dentro de /dev: cada 30 s revisa vencimientos y, si hay avisos nuevos,
 * muestra un toast y una notificación del sistema (como las de WhatsApp) aunque estés en otra pestaña.
 */
export function PlanAlerts({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  const since = useRef(0);
  useEffect(() => {
    let stop = false;
    if (!since.current) since.current = Date.now();
    const tick = async () => {
      try {
        const r = await fetch(`/api/dev/alerts?since=${since.current}`, { cache: "no-store" });
        if (!r.ok || stop) return;
        const j = (await r.json()) as { now: number; notices: Notice[] };
        since.current = j.now;
        for (const n of j.notices.reverse()) {
          const title = `${TITLE[n.kind] ?? "Aviso"} · ${n.name}`;
          toast(title, { description: n.message });
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification(title, { body: n.message, tag: n.id, icon: "/icon.svg" });
          }
        }
        if (j.notices.length) router.refresh();
      } catch { /* sin red: siguiente intento */ }
    };
    tick();
    const t = setInterval(tick, seconds * 1000);
    return () => { stop = true; clearInterval(t); };
  }, [router, seconds]);
  return null;
}
