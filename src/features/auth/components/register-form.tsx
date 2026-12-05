"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Alert, Button, Checkbox, Description, FieldError, Input, Label, TextField } from "@heroui/react";
import { Check, Copy, KeyRound, Mail, Sparkles } from "lucide-react";
import { register } from "../actions";
import { PasswordField } from "./password-field";
import { accountEmail } from "@/lib/account-email";
import { ease } from "@/components/motion/reveal";

/** Registro en dos datos: nombre y celular. El correo y la contraseña los crea el sistema. */
export function RegisterForm({ initialPassword, signedInAs }: { initialPassword: string; signedInAs: string | null }) {
  const [state, action, pending] = useActionState(register, undefined);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(initialPassword);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const preview = name.trim().length >= 2 && phone.length >= 4 ? accountEmail(name, phone) : null;

  if (state?.ok && state.data) return <Created email={state.data.email} password={password} name={name} />;
  if (signedInAs) {
    return (
      <div className="sb-card flex flex-col gap-4 p-6">
        <p className="font-semibold">Ya iniciaste sesión como {signedInAs}.</p>
        <Link href="/cliente" className="flex h-12 items-center justify-center rounded-full bg-sb-primary font-semibold text-sb-on-primary">Ir a mi panel</Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {state && !state.ok && (
        <Alert status="danger">
          <Alert.Content><Alert.Title>{state.error}</Alert.Title></Alert.Content>
        </Alert>
      )}
      <TextField name="name" isRequired isInvalid={!!fe?.name} autoComplete="given-name" value={name} onChange={setName}>
        <Label>Nombre</Label>
        <Input placeholder="¿Cómo te llamamos?" />
        <FieldError>{fe?.name?.[0]}</FieldError>
      </TextField>
      <TextField name="phone" isRequired isInvalid={!!fe?.phone} autoComplete="tel" value={phone} onChange={(v) => setPhone(v.replace(/\D/g, "").slice(0, 9))}>
        <Label>Celular</Label>
        <Input inputMode="tel" placeholder="9XXXXXXXX" maxLength={9} />
        <Description>Para tus recordatorios. Si ya reservaste con este número, verás esas reservas.</Description>
        <FieldError>{fe?.phone?.[0]}</FieldError>
      </TextField>

      {/* Correo de acceso: lo crea el sistema mientras escribes */}
      <div className="rounded-box bg-sb-low p-4">
        <p className="flex items-center gap-2 text-xs font-medium text-sb-variant"><Sparkles className="size-3.5" /> Tu correo de acceso se crea solo</p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={preview ?? "vacío"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease }}
            className="mt-1.5 truncate font-mono text-sm font-semibold">
            {preview ?? <span className="font-sans font-normal text-sb-variant">Escribe tu nombre y celular…</span>}
          </motion.p>
        </AnimatePresence>
        <p className="mt-1 text-xs text-sb-variant">También podrás entrar solo con tu celular.</p>
      </div>

      <PasswordField
        name="password"
        label="Contraseña segura (creada por el sistema)"
        withRules
        initialValue={initialPassword}
        initiallyVisible
        onValueChange={setPassword}
        autoComplete="new-password"
        description="Ya cumple todas las reglas. Puedes dejarla o escribir otra."
      />
      <Checkbox name="terms" value="si" isRequired isInvalid={!!fe?.terms}>
        <Checkbox.Content>
          <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
          <Label className="text-sm font-normal leading-snug">
            Acepto los <Link href="/terminos" target="_blank" className="font-semibold underline underline-offset-2">Términos y condiciones</Link> y autorizo el uso de mis datos según la <Link href="/privacidad" target="_blank" className="font-semibold underline underline-offset-2">Política de privacidad</Link>.
          </Label>
        </Checkbox.Content>
      </Checkbox>
      {fe?.terms && <p className="-mt-2 text-xs text-danger">{fe.terms[0]}</p>}
      <Button type="submit" size="lg" fullWidth className="mt-2 rounded-full" isPending={pending}>Crear cuenta</Button>
      <p className="text-center text-sm text-muted">
        ¿Ya tienes cuenta? <Link href="/ingresar" className="font-semibold text-foreground underline underline-offset-2">Ingresa</Link>
      </p>
    </form>
  );
}

/** Pantalla final: muestra el correo y la contraseña para que el cliente los guarde. */
function Created({ email, password, name }: { email: string; password: string; name: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-sb-primary text-sb-on-primary"><Check className="size-6" strokeWidth={3} /></span>
        <div>
          <p className="text-xl font-semibold">¡Listo, {name.split(" ")[0]}!</p>
          <p className="text-sm text-muted">Tu cuenta está creada. Guarda estos datos para entrar.</p>
        </div>
      </div>
      {/* Formulario oculto para que el navegador ofrezca guardar la contraseña */}
      <form className="hidden" aria-hidden><input name="username" autoComplete="username" defaultValue={email} /><input type="password" autoComplete="new-password" defaultValue={password} /></form>
      <div className="sb-card flex flex-col gap-2 p-4">
        <Credential icon={Mail} label="Correo de acceso" value={email} />
        <Credential icon={KeyRound} label="Contraseña" value={password} mono />
      </div>
      <p className="text-xs text-muted">También puedes ingresar con tu celular y esta contraseña. Puedes cambiarla luego en Configuración.</p>
      <Link href="/cliente" className="flex h-12 items-center justify-center rounded-full bg-sb-primary font-semibold text-sb-on-primary">Entrar a mi panel</Link>
    </motion.div>
  );
}

function Credential({ icon: Icon, label, value, mono }: { icon: typeof Mail; label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-box bg-sb-low px-3 py-2.5">
      <Icon className="size-4 shrink-0 text-sb-variant" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-sb-variant">{label}</p>
        <p className={mono ? "truncate font-mono text-sm font-semibold" : "truncate text-sm font-semibold"}>{value}</p>
      </div>
      <button type="button" aria-label={`Copiar ${label.toLowerCase()}`} onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="grid size-8 shrink-0 place-items-center rounded-full text-sb-variant hover:bg-sb-container hover:text-sb-on">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
