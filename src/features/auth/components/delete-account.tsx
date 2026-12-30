"use client";

import { useState, useTransition } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { Trash2 } from "lucide-react";
import { deleteMyAccount } from "../actions";
import { FormModal } from "@/components/ui/form-modal";
import { notify } from "@/lib/notify";

/** Zona de peligro: eliminar la cuenta (derecho de cancelación). */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="sb-card mt-4 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div className="max-w-xl">
        <h2 className="text-lg font-semibold">Eliminar mi cuenta</h2>
        <p className="text-sm text-muted">Borra tu nombre, celular, correo de acceso, contraseña, huellas, recordatorios y tus análisis del rostro con sus fotos. Tus citas futuras se cancelan y las pasadas quedan sin tus datos. No se puede deshacer.</p>
      </div>
      <Button variant="danger-soft" className="rounded-full" onPress={() => { setPwd(""); setOpen(true); }}>
        <Trash2 className="size-4" /> Eliminar cuenta
      </Button>
      <FormModal open={open} onOpenChange={setOpen} title="¿Eliminar tu cuenta para siempre?" pending={pending} submitLabel="Sí, eliminar"
        onSubmit={() => start(async () => { const r = await deleteMyAccount(pwd); if (r && !r.ok) notify(r); })}>
        <p className="text-sm text-muted">Escribe tu contraseña para confirmar. Esta acción no se puede deshacer.</p>
        <TextField type="password" value={pwd} onChange={setPwd} isRequired autoFocus>
          <Label>Contraseña</Label>
          <Input autoComplete="current-password" />
        </TextField>
      </FormModal>
    </section>
  );
}
