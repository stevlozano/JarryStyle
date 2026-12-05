"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Image from "next/image";
import { Button, InputOTP, Input, Label, Switch, TextField } from "@heroui/react";
import { Fingerprint, KeyRound, Lock, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { changePassword, confirmTotp, disableTotp, startTotpSetup } from "../actions";
import { passkeyRegisterOptions, passkeyRegisterVerify, passkeyRemove } from "../passkeys";
import { PasswordField } from "./password-field";
import { notify } from "@/lib/notify";

type Portal = "client" | "admin" | "dev";
type Props = {
  portal: Portal;
  totpEnabled: boolean;
  passwordChangedAt: string | null;
  passkeys: { id: string; deviceName: string | null; createdAt: string }[];
};

function Section({ icon: Icon, title, desc, children }: { icon: typeof Lock; title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="sb-card p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-foreground text-background"><Icon className="size-5" /></span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted">{desc}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function SecuritySettings({ portal, totpEnabled, passwordChangedAt, passkeys }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PasswordSection portal={portal} changedAt={passwordChangedAt} />
      <div className="flex flex-col gap-4">
        <TwoFactorSection portal={portal} enabled={totpEnabled} />
        <FingerprintSection portal={portal} passkeys={passkeys} />
      </div>
    </div>
  );
}

function PasswordSection({ portal, changedAt }: { portal: Portal; changedAt: string | null }) {
  const [state, action, pending] = useActionState(changePassword, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (notify(state)) formRef.current?.reset();
  }, [state]);
  return (
    <Section icon={KeyRound} title="Contraseñas" desc="Tu contraseña actual y cómo cambiarla.">
      <div className="rounded-box bg-default/70 p-4">
        <p className="text-xs text-muted">Contraseña actual</p>
        <p className="mt-1 font-mono text-lg tracking-[0.3em]">••••••••••</p>
        <p className="mt-2 text-xs text-muted">
          Se guarda cifrada: nadie (ni el barbero) puede leerla.{" "}
          {changedAt ? `Último cambio: ${new Date(changedAt).toLocaleDateString("es-PE")}.` : "Aún no la has cambiado."}
        </p>
      </div>
      <form ref={formRef} action={action} className="mt-5 flex flex-col gap-4">
        <input type="hidden" name="portal" value={portal} />
        <PasswordField name="current" label="Contraseña actual" autoComplete="current-password" />
        <PasswordField name="next" label="Nueva contraseña" withRules withGenerator autoComplete="new-password" />
        <PasswordField name="confirm" label="Repite la nueva contraseña" autoComplete="new-password" />
        <Button type="submit" className="self-start rounded-full" isPending={pending}>Cambiar contraseña</Button>
      </form>
    </Section>
  );
}

function TwoFactorSection({ portal, enabled }: { portal: Portal; enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [pwd, setPwd] = useState("");
  const [askPwd, setAskPwd] = useState(false);
  const [pending, start] = useTransition();

  const toggle = (v: boolean) => {
    if (v) start(async () => { const r = await startTotpSetup(portal); if (r.ok && r.data) setSetup(r.data); else notify(r); });
    else setAskPwd(true);
  };

  return (
    <Section icon={ShieldCheck} title="Verificación en dos pasos" desc="Pide un código de tu app autenticadora al ingresar.">
      <Switch isSelected={on || !!setup} onChange={toggle} isDisabled={pending}>
        <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>{on ? "Activada" : "Desactivada"}</Label></Switch.Content>
      </Switch>

      {setup && !on && (
        <div className="mt-5 flex flex-col items-center gap-4 rounded-box bg-default/70 p-5 text-center">
          <p className="text-sm">1. Escanea con Google Authenticator, Authy o similar.</p>
          <Image src={setup.qr} alt="Código QR para la app autenticadora" width={180} height={180} className="rounded-box" unoptimized />
          <p className="break-all font-mono text-xs text-muted">{setup.secret}</p>
          <p className="text-sm">2. Escribe el código de 6 dígitos.</p>
          <InputOTP maxLength={6} value={code} onChange={setCode}>
            <InputOTP.Group>{[0, 1, 2].map((i) => <InputOTP.Slot key={i} index={i} />)}</InputOTP.Group>
            <InputOTP.Separator />
            <InputOTP.Group>{[3, 4, 5].map((i) => <InputOTP.Slot key={i} index={i} />)}</InputOTP.Group>
          </InputOTP>
          <div className="flex gap-2">
            <Button variant="secondary" className="rounded-full" onPress={() => { setSetup(null); setCode(""); }}>Cancelar</Button>
            <Button className="rounded-full" isDisabled={code.length < 6} isPending={pending}
              onPress={() => start(async () => { if (notify(await confirmTotp(portal, code))) { setOn(true); setSetup(null); setCode(""); } })}>
              Activar
            </Button>
          </div>
        </div>
      )}

      {askPwd && (
        <div className="mt-5 flex flex-col gap-3 rounded-box bg-default/70 p-5">
          <TextField type="password" value={pwd} onChange={setPwd}>
            <Label>Confirma con tu contraseña</Label>
            <Input autoComplete="current-password" />
          </TextField>
          <div className="flex gap-2">
            <Button variant="secondary" className="rounded-full" onPress={() => { setAskPwd(false); setPwd(""); }}>Cancelar</Button>
            <Button variant="danger" className="rounded-full" isPending={pending}
              onPress={() => start(async () => { if (notify(await disableTotp(portal, pwd))) { setOn(false); setAskPwd(false); setPwd(""); } })}>
              Desactivar
            </Button>
          </div>
        </div>
      )}
    </Section>
  );
}

const noopSubscribe = () => () => {};

function FingerprintSection({ portal, passkeys }: { portal: Portal; passkeys: Props["passkeys"] }) {
  const supported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      try {
        const options = await passkeyRegisterOptions(portal);
        const response = await startRegistration({ optionsJSON: options });
        const ua = navigator.userAgent;
        const device = /iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Este dispositivo";
        notify(await passkeyRegisterVerify(portal, response, device));
      } catch (e) {
        notify({ ok: false, error: e instanceof Error && e.name === "InvalidStateError" ? "Este dispositivo ya está registrado" : "No se completó el registro de huella" });
      }
    });

  return (
    <Section icon={Fingerprint} title="Ingreso con huella" desc="Usa la huella, Face ID o el PIN de tu celular para entrar sin contraseña.">
      {!supported ? (
        <p className="text-sm text-muted">Este navegador no soporta huella / llaves de acceso.</p>
      ) : (
        <>
          <ul className="mb-4 grid gap-2">
            {passkeys.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-box bg-default/70 p-3">
                <Smartphone className="size-4 text-muted" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{p.deviceName}</p>
                  <p className="text-xs text-muted">Agregada {new Date(p.createdAt).toLocaleDateString("es-PE")}</p>
                </div>
                <Button isIconOnly size="sm" variant="ghost" aria-label="Quitar huella" onPress={() => start(async () => { notify(await passkeyRemove(portal, p.id)); })}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <Button className="rounded-full" variant={passkeys.length ? "secondary" : "primary"} isPending={pending} onPress={add}>
            <Fingerprint className="size-4" /> {passkeys.length ? "Agregar otro dispositivo" : "Activar huella en este dispositivo"}
          </Button>
        </>
      )}
    </Section>
  );
}
