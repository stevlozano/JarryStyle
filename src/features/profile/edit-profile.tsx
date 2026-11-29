"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Description, Input, Label, TextField } from "@heroui/react";
import { Pencil } from "lucide-react";
import { updateProfile } from "@/features/auth/actions";
import { FormModal } from "@/components/ui/form-modal";
import { notify } from "@/lib/notify";

/** Botón + modal para editar nombre y celular. */
export function EditProfile({ portal, name, phone }: { portal: "client" | "admin"; name: string; phone: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name, phone });
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="secondary" onPress={() => { setForm({ name, phone }); setOpen(true); }}>
        <Pencil className="size-3.5" /> Editar
      </Button>
      <FormModal
        open={open}
        onOpenChange={setOpen}
        title="Editar mi perfil"
        pending={pending}
        onSubmit={() => start(async () => {
          if (notify(await updateProfile(portal, form))) { setOpen(false); router.refresh(); }
        })}
      >
        <TextField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} isRequired autoFocus>
          <Label>Nombre</Label>
          <Input />
        </TextField>
        <TextField value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v.replace(/\D/g, "").slice(0, 9) }))} isRequired>
          <Label>Celular</Label>
          <Input inputMode="tel" />
          <Description>Lo usamos para tus recordatorios y para contactarte por WhatsApp.</Description>
        </TextField>
        <p className="text-xs text-muted">El correo de acceso no se puede cambiar desde aquí.</p>
      </FormModal>
    </>
  );
}
