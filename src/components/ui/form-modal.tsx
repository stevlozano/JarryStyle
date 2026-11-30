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
      <Modal.Container placement="auto">
        <Modal.Dialog className="w-full max-sm:mx-0 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none sm:max-w-lg">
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
            <Modal.Body className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto overscroll-contain">{children}</Modal.Body>
            <Modal.Footer className="pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button variant="secondary" slot="close">Cancelar</Button>
              <Button type="submit" isPending={pending}>{submitLabel}</Button>
            </Modal.Footer>
          </form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
