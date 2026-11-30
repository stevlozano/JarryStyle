"use client";

import { Modal } from "@heroui/react";

/**
 * Detalle en modal flotante: una tarjeta centrada con margen alrededor y esquinas redondeadas
 * (en celular y en PC). Se cierra tocando fuera o con la X.
 */
export function DetailSheet({ open, onOpenChange, title, subtitle, children, footer }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="p-4">
        <Modal.Dialog className="w-[calc(100vw-2rem)] max-w-lg rounded-[36px] shadow-2xl">
          <Modal.CloseTrigger />
          <Modal.Header className="pr-10">
            <Modal.Heading className="min-w-0">
              <span className="block truncate">{title}</span>
              {subtitle && <span className="mt-0.5 block truncate text-xs font-normal text-sb-variant">{subtitle}</span>}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="max-h-[60dvh] overflow-y-auto overscroll-contain">{children}</Modal.Body>
          {footer && <Modal.Footer className="flex-wrap gap-2">{footer}</Modal.Footer>}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** Lista «etiqueta: valor» para el cuerpo del detalle. */
export function DetailList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-sb-line/60">
      {items.map((it) => (
        <div key={it.label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-sb-variant/80">{it.label}</dt>
          <dd className="min-w-0 break-words text-right">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
