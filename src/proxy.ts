import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

/**
 * Protección optimista de rutas (la verificación real está en el DAL):
 * - /adminbarber/* exige la sesión de administrador (cookie propia). Sin ella → /adminbarber/ingresar.
 * - /cliente/* exige la sesión de cliente. Sin ella → /ingresar.
 */
async function portalOf(token: string | undefined): Promise<{ portal?: string; role?: string } | null> {
  if (!token || !process.env.SESSION_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
    return payload as { portal?: string; role?: string };
  } catch {
    return null;
  }
}

/** Redirección que conserva la marca «?app=» con la que se abrió la app instalada (cliente, barbero o dev). */
function go(path: string, req: NextRequest) {
  const url = new URL(path, req.url);
  const app = req.nextUrl.searchParams.get("app");
  if (app) url.searchParams.set("app", app);
  return NextResponse.redirect(url);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // El panel rechazó la sesión (contraseña cambiada, plan suspendido…): la cookie aún parece válida,
  // así que aquí se deja ver el ingreso en vez de volver a mandarlo al panel sin fin
  const rejected = req.nextUrl.searchParams.has("salir");

  if (pathname.startsWith("/adminbarber")) {
    const s = await portalOf(req.cookies.get("js_admin")?.value);
    const isAdmin = s?.portal === "admin" && s.role === "admin";
    if (pathname === "/adminbarber/ingresar") {
      return isAdmin && !rejected ? go("/adminbarber", req) : NextResponse.next();
    }
    if (!isAdmin) return go("/adminbarber/ingresar", req);
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  if (pathname.startsWith("/dev")) {
    const s = await portalOf(req.cookies.get("js_dev")?.value);
    const isDev = s?.portal === "dev" && s.role === "dev";
    if (pathname === "/dev/ingresar") return isDev && !rejected ? go("/dev", req) : NextResponse.next();
    if (!isDev) return go("/dev/ingresar", req);
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const s = await portalOf(req.cookies.get("js_session")?.value);
  if (!(s?.portal === "client" && s.role === "client")) {
    const url = new URL("/ingresar", req.url);
    url.searchParams.set("next", pathname);
    const app = req.nextUrl.searchParams.get("app");
    if (app) url.searchParams.set("app", app);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/adminbarber", "/adminbarber/:path*", "/cliente", "/cliente/:path*", "/dev", "/dev/:path*"] };
