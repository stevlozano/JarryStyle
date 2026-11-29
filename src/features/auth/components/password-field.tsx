"use client";

import { useState } from "react";
import { Button, Description, Input, InputGroup, Label, TextField } from "@heroui/react";
import { Check, Eye, EyeOff, Sparkles } from "lucide-react";
import { generatePassword, passwordRules } from "@/lib/password-policy";
import { cn } from "@/lib/cn";

/** Campo de contraseña con política de seguridad visible y generador seguro. */
export function PasswordField({ name, label = "Contraseña", withRules, withGenerator, autoComplete, initialValue = "", initiallyVisible = false, onValueChange, description }: {
  name: string;
  label?: string;
  withRules?: boolean;
  withGenerator?: boolean;
  autoComplete?: string;
  initialValue?: string;
  initiallyVisible?: boolean;
  onValueChange?: (v: string) => void;
  description?: string;
}) {
  const [value, setValueState] = useState(initialValue);
  const [show, setShow] = useState(initiallyVisible);
  const setValue = (v: string) => { setValueState(v); onValueChange?.(v); };
  const passed = passwordRules.filter((r) => r.test(value)).length;

  return (
    <div className="flex flex-col gap-2">
      <TextField name={name} value={value} onChange={setValue} isRequired type={show ? "text" : "password"}>
        <Label>{label}</Label>
        <InputGroup>
          <InputGroup.Input autoComplete={autoComplete} />
          <InputGroup.Suffix>
            <Button isIconOnly size="sm" variant="ghost" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} onPress={() => setShow((s) => !s)}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </InputGroup.Suffix>
        </InputGroup>
        {withGenerator && <Description>Puedes escribir la tuya o dejar que el sistema genere una segura.</Description>}
        {description && <Description>{description}</Description>}
      </TextField>
      {withGenerator && (
        <Button
          size="sm"
          variant="secondary"
          className="self-start rounded-full"
          onPress={() => {
            setValue(generatePassword());
            setShow(true);
          }}
        >
          <Sparkles className="size-4" /> Generar contraseña segura
        </Button>
      )}
      {withRules && (
        <div>
          <div className="flex gap-1" aria-hidden>
            {passwordRules.map((r, i) => (
              <span key={r.id} className={cn("h-1 flex-1 rounded-full transition-colors", i < passed ? "bg-foreground" : "bg-default")} />
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {passwordRules.map((r) => {
              const ok = r.test(value);
              return (
                <li key={r.id} className={cn("flex items-center gap-1.5", ok ? "text-foreground" : "text-muted")}>
                  <Check className={cn("size-3", ok ? "opacity-100" : "opacity-20")} /> {r.label}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// Re-export para formularios simples sin reglas
export { Input };
