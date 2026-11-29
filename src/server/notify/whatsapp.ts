import "server-only";

/**
 * Envío real por WhatsApp Cloud API (Meta). Se activa con WHATSAPP_TOKEN + WHATSAPP_PHONE_ID.
 * Meta solo deja escribir primero con una plantilla aprobada: define WHATSAPP_TEMPLATE (y su idioma)
 * con 4 variables en el cuerpo: {{1}} nombre, {{2}} plan, {{3}} monto, {{4}} fecha.
 * Sin plantilla se manda texto libre, que Meta solo entrega si el admin te escribió en las últimas 24 h.
 */
export const whatsappEnabled = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

export async function sendWhatsApp(phone: string, text: string, params: string[] = []): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  if (!token || !phoneId) return { ok: false, error: "WhatsApp no configurado" };
  const to = phone.replace(/\D/g, "").replace(/^(?!51)/, "51");
  const template = process.env.WHATSAPP_TEMPLATE;
  const body = template
    ? {
        messaging_product: "whatsapp", to, type: "template",
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? "es" },
          components: params.length ? [{ type: "body", parameters: params.map((t) => ({ type: "text", text: t })) }] : [],
        },
      }
    : { messaging_product: "whatsapp", to, type: "text", text: { body: text } };
  try {
    const res = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION ?? "v23.0"}/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { ok: false, error: j?.error?.message?.slice(0, 200) ?? `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error de red" };
  }
}
