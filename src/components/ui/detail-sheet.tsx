"use client";

import { Modal } from "@heroui/react";

/**
 * Detalle en modal: en el celular sube desde abajo (hoja a todo el ancho, se cierra tocando fuera o con la X);
 * en PC queda centrado. Para ver todo lo de una fila/tarjeta sin tablas que se salen de la pantalla.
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
      <Modal.Container placement="auto">
        <Modal.Dialog className="w-full max-sm:mx-0 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none sm:max-w-lg">
          <Modal.CloseTrigger />
          {/* Asa visual del panel inferior en el celular */}
          <span aria-hidden className="mx-auto -mt-1 mb-1 block h-1 w-10 rounded-full bg-sb-variant/30 sm:hidden" />
          <Modal.Header className="pr-10">
            <Modal.Heading className="min-w-0">
              <span className="block truncate">{title}</span>
              {subtitle && <span className="mt-0.5 block truncate text-xs font-normal text-sb-variant">{subtitle}</span>}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="max-h-[65dvh] overflow-y-auto overscroll-contain">{children}</Modal.Body>
          {footer && <Modal.Footer className="flex-wrap gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</Modal.Footer>}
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
