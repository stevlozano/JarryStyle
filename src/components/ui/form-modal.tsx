"use client";

import { Button, Modal } from "@heroui/react";

/** Modal controlado con formulario y botones Guardar/Cancelar. */
export function FormModal({ open, onOpenChange, title, children, onSubmit, pending, submitLabel = "Guardar" }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  onSubmit: () => void;
  pending?: boolean;
  submitLabel?: string;
}) {
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="p-4">
        <Modal.Dialog className="w-[calc(100vw-2rem)] max-w-lg rounded-[36px] shadow-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{title}</Modal.Heading>
          </Modal.Header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <Modal.Body className="flex max-h-[65dvh] flex-col gap-4 overflow-y-auto overscroll-contain">{children}</Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" slot="close">Cancelar</Button>
              <Button type="submit" isPending={pending}>{submitLabel}</Button>
            </Modal.Footer>
          </form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
