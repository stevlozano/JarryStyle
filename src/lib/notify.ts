"use client";
import { toast } from "@heroui/react";
import type { ActionResult } from "./action-result";

/** Muestra el resultado de una server action como toast. Devuelve true si fue ok. */
export function notify(r: ActionResult<unknown> | undefined): boolean {
  if (!r) return false;
  if (r.ok) {
    if (r.message) toast.success(r.message);
    return true;
  }
  toast.danger(r.error);
  return false;
}
