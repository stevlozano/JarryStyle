"use client";
import { Switch } from "@heroui/react";

/** Interruptor con etiqueta. */
export function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Switch isSelected={value} onChange={onChange} isDisabled={disabled}>
      <Switch.Content className="flex items-center gap-3">
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-xs text-sb-variant">{hint}</span>}</span>
      </Switch.Content>
    </Switch>
  );
}
