import { Chip } from "@heroui/react";

const map = {
  pending: { label: "Pendiente", variant: "tertiary" },
  confirmed: { label: "Confirmada", variant: "primary" },
  completed: { label: "Completada", variant: "secondary" },
  cancelled: { label: "Cancelada", variant: "soft" },
  no_show: { label: "No asistió", variant: "soft" },
} as const;

export function StatusChip({ status }: { status: keyof typeof map }) {
  const s = map[status];
  return (
    <Chip size="sm" variant={s.variant} color={status === "confirmed" ? "accent" : "default"} className={status === "cancelled" ? "line-through" : undefined}>
      {s.label}
    </Chip>
  );
}
