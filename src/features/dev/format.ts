export const fmtTime = (d: Date | number) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" }).format(typeof d === "number" ? new Date(d) : d);

export function ago(d: Date | number) {
  const s = Math.max(0, Math.round((Date.now() - (typeof d === "number" ? d : d.getTime())) / 1000));
  if (s < 60) return `hace ${s}s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}

export const EVENT_LABEL: Record<string, string> = {
  pageview: "Visitó",
  heartbeat: "Activo",
  login_ok: "Ingresó",
  login_fail: "Intento fallido",
  video: "Video",
  action: "Cambio",
};

export const PORTAL_LABEL: Record<string, string> = { public: "Público", client: "Cliente", admin: "Admin", dev: "Dev" };
