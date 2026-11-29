import { z } from "zod";
import { readSession } from "@/server/auth/session";
import { logEvent } from "@/server/telemetry/log";

/** Recibe pageviews, latidos (en línea) y eventos del video. Sin datos personales. */
const body = z.object({
  type: z.enum(["pageview", "heartbeat", "video"]),
  path: z.string().max(200),
  sid: z.string().min(8).max(64),
  meta: z.record(z.string(), z.union([z.string().max(40), z.number(), z.boolean()])).optional(),
});

export async function POST(req: Request) {
  let data: z.infer<typeof body>;
  try {
    data = body.parse(await req.json());
  } catch {
    return new Response(null, { status: 400 });
  }
  const portal = data.path.startsWith("/adminbarber") ? "admin" : data.path.startsWith("/cliente") ? "client" : data.path.startsWith("/dev") ? "dev" : "public";
  const s = portal === "admin" || portal === "client" || portal === "dev" ? await readSession(portal) : await readSession("client");
  await logEvent({ type: data.type, path: data.path, portal, userId: s?.sub ?? null, sessionId: data.sid, meta: data.meta });
  return new Response(null, { status: 204 });
}
