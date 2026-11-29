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

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/adminbarber")) {
    const s = await portalOf(req.cookies.get("js_admin")?.value);
    const isAdmin = s?.portal === "admin" && s.role === "admin";
    if (pathname === "/adminbarber/ingresar") {
      return isAdmin ? NextResponse.redirect(new URL("/adminbarber", req.url)) : NextResponse.next();
    }
    if (!isAdmin) return NextResponse.redirect(new URL("/adminbarber/ingresar", req.url));
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  if (pathname.startsWith("/dev")) {
    const s = await portalOf(req.cookies.get("js_dev")?.value);
    const isDev = s?.portal === "dev" && s.role === "dev";
    if (pathname === "/dev/ingresar") return isDev ? NextResponse.redirect(new URL("/dev", req.url)) : NextResponse.next();
    if (!isDev) return NextResponse.redirect(new URL("/dev/ingresar", req.url));
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const s = await portalOf(req.cookies.get("js_session")?.value);
  if (!(s?.portal === "client" && s.role === "client")) {
    const url = new URL("/ingresar", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/adminbarber", "/adminbarber/:path*", "/cliente", "/cliente/:path*", "/dev", "/dev/:path*"] };
