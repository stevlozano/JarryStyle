"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Fingerprint } from "lucide-react";
import { startAuthentication } from "@simplewebauthn/browser";
import { adminLogin, devLogin, login, verifyTwoFactor } from "../actions";
import { passkeyLoginOptions, passkeyLoginVerify } from "../passkeys";
import { SlideToSubmit } from "./slide-to-submit";
import { BackButton } from "@/components/ui/back-button";
import { notify } from "@/lib/notify";
import { InstallApp } from "@/features/push/install-app";
import { photos } from "@/lib/photos";

type Portal = "client" | "admin" | "dev";
const field = "h-14 w-full rounded-2xl border-0 bg-white/[0.07] px-4 text-white outline-none placeholder:text-white/40 transition-colors focus:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/40";

/** Login oscuro dividido (réplica del login de System-Trackin). Cada puerta solo deja pasar sus cuentas. */
export function PortalLogin({ portal, next }: { portal: Portal; next?: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(portal === "admin" ? adminLogin : portal === "dev" ? devLogin : login, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [back, setBack] = useState(false);
  const [verifying, startVerify] = useTransition();
  const [bio, startBio] = useTransition();
  const [shake, setShake] = useState(0);
  const [seen, setSeen] = useState<unknown>(undefined);
  const twoFactor = !back && !!state?.ok && !!state.data?.twoFactor;

  // Cada error nuevo sacude el formulario (estado propio: se puede ajustar durante el render)
  if (state && state !== seen) {
    setSeen(state);
    setBack(false);
    if (!state.ok) setShake((n) => n + 1);
  }
  // El toast vive en otro store (HeroUI): avisar durante el render rompe React, así que va en un efecto
  useEffect(() => {
    if (state && !state.ok) notify(state);
  }, [state]);

  const submit2fa = (c = code) =>
    startVerify(async () => {
      const r = await verifyTwoFactor(c, next);
      if (r && !r.ok) { notify(r); setCode(""); setShake((n) => n + 1); }
    });

  const withFingerprint = () =>
    startBio(async () => {
      try {
        const options = await passkeyLoginOptions();
        const response = await startAuthentication({ optionsJSON: options });
        const r = await passkeyLoginVerify(portal, response);
        if (notify(r) && r.ok && r.data) router.push(next ?? r.data.redirect);
      } catch (e) {
        notify({ ok: false, error: e instanceof Error && e.name === "NotAllowedError" ? "Cancelado" : "No hay huella registrada en este dispositivo" });
      }
    });

  const isAdmin = portal !== "client";
  const isDev = portal === "dev";

  return (
    <main className="grid min-h-dvh bg-[#0b0b0b] text-white lg:h-dvh lg:grid-cols-[minmax(24rem,1fr)_1.25fr] lg:overflow-hidden">
      <section className="flex min-h-0 items-center justify-center overflow-y-auto px-6 py-10">
        <form key={shake} ref={formRef} action={twoFactor ? undefined : action} onSubmit={twoFactor ? (e) => { e.preventDefault(); if (code.length === 6) submit2fa(); } : undefined}
          className={`flex w-full max-w-sm flex-col ${shake ? "sb-anim-shake" : ""}`}>
          {next && <input type="hidden" name="next" value={next} />}
          {!isAdmin && <BackButton dark fallback="/" className="mb-8 self-start" />}
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-base font-bold text-black">J</span>
              <span className="flex min-w-0 flex-col text-[11px] leading-tight text-white/60">
                <span className="truncate font-semibold text-white">Jarry Style</span>
                <span>{isDev ? "Consola de desarrollo" : isAdmin ? "Panel del barbero" : "Clientes"}</span>
              </span>
            </Link>
            <h1 className="shrink-0 text-4xl font-extralight tracking-tight">Ingresar</h1>
          </div>
          <p className="mt-6 text-center text-sm leading-relaxed text-white/60">
            {isDev ? <>Consola de la plataforma.<br />Solo la cuenta de desarrollador entra aquí.</> : isAdmin ? <>Acceso exclusivo del administrador.<br />Las cuentas de clientes no entran aquí.</> : <>Ingresa para ver tus reservas,<br />promociones y recordatorios</>}
          </p>

          {twoFactor ? (
            <div className="mt-8 flex flex-col gap-3">
              <p className="text-center text-sm text-white/70">Escribe el código de 6 dígitos de tu app de verificación.</p>
              <input aria-label="Código de verificación" placeholder="000000" className={`${field} text-center text-2xl tracking-[0.4em]`} inputMode="numeric" autoComplete="one-time-code" autoFocus
                value={code} onChange={(e) => { const c = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(c); if (c.length === 6 && !verifying) submit2fa(c); }} required />
              <button type="button" onClick={() => { setBack(true); setCode(""); }} className="py-2 text-sm text-white/60 hover:text-white">Volver a la contraseña</button>
            </div>
          ) : (
            <div className="mt-8 flex flex-col gap-3">
              <input aria-label={isAdmin ? "Correo" : "Correo o celular"} name="email" placeholder={isAdmin ? "Correo" : "Correo o celular"} className={field} type={isAdmin ? "email" : "text"} required autoComplete="username" />
              <div className="relative">
                <input aria-label="Contraseña" name="password" placeholder="Contraseña" className={`${field} pr-12`} type={show ? "text" : "password"} required autoComplete="current-password" />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-white/60 hover:text-white">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="my-8 flex items-center gap-3 text-xs text-white/60">
            <span className="h-px flex-1 bg-white/10" />
            {isAdmin ? "Solo personal autorizado" : "Cortes · Barba · Spa"}
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <button type="submit" hidden />
          <SlideToSubmit label={twoFactor ? "Verificar" : "Ingresar"} loading={pending || verifying} onComplete={() => formRef.current?.requestSubmit()} />

          {!twoFactor && (
            <button type="button" onClick={withFingerprint} disabled={bio} className="mt-4 flex items-center justify-center gap-2 rounded-full py-3 text-sm text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white">
              <Fingerprint className="size-4" /> {bio ? "Esperando huella…" : "Entrar con huella"}
            </button>
          )}
          {!isAdmin && (
            <p className="mt-4 text-center text-[12px] text-white/60">
              ¿Nuevo aquí? <Link className="text-white/80 underline underline-offset-2" href="/registro">Crea tu cuenta</Link>
            </p>
          )}
          {/* Cada puerta instala su propia app: clientes, barbero o dev */}
          <InstallApp portal={portal} dark className="mt-6" />
        </form>
      </section>

      <section className="hidden min-h-0 p-3 lg:block">
        <div className="relative h-full overflow-hidden rounded-[2rem] bg-black">
          <Image src={isAdmin ? photos.razor : photos.hero} alt="" fill sizes="55vw" className="object-cover opacity-80 grayscale" priority />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
          <p className="absolute bottom-10 left-10 right-10 text-white">
            <small className="block text-[11px] uppercase tracking-[0.25em] text-white/50">{isDev ? "Usuarios · Actividad · Video · Base de datos" : isAdmin ? "Agenda · Ingresos · Clientes" : "Cortes · Barba · Spa"}</small>
            <span className="mt-2 block text-4xl font-light leading-tight tracking-tight">{isDev ? "Toda la plataforma, en vivo." : isAdmin ? "Tu barbería, bajo control." : <>Tu estilo, <span className="font-display italic">a tu hora.</span></>}</span>
          </p>
        </div>
      </section>
    </main>
  );
}
