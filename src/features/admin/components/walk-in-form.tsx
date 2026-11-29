"use client";

import { useState, useTransition } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { Banknote, Smartphone } from "lucide-react";
import { walkInOrQueue } from "@/features/offline/offline-actions";
import { notify } from "@/lib/notify";

export function WalkInForm() {
  const [amount, setAmount] = useState("");
  const [pending, start] = useTransition();
  const go = (method: "yape" | "cash") => start(async () => { if (notify(await walkInOrQueue(Number(amount), method))) setAmount(""); });
  return (
    <div className="flex flex-wrap items-end gap-2 sb-card p-5">
      <TextField className="min-w-40 flex-1" value={amount} onChange={(v) => setAmount(v.replace(/[^\d.]/g, ""))}>
        <Label>Ingreso sin reserva (S/)</Label>
        <Input inputMode="decimal" placeholder="25.00" />
      </TextField>
      <Button className="rounded-full" isDisabled={!Number(amount)} isPending={pending} onPress={() => go("yape")}><Smartphone className="size-4" /> Yape</Button>
      <Button variant="secondary" className="rounded-full" isDisabled={!Number(amount)} isPending={pending} onPress={() => go("cash")}><Banknote className="size-4" /> Efectivo</Button>
    </div>
  );
}
