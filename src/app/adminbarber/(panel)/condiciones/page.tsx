import { PageHeader } from "@/components/ui/page-header";
import { SettingsForm } from "@/features/admin/components/settings-form";
import { listTimeOff } from "@/features/admin/queries";
import { getSettings } from "@/features/booking/queries";
import { minToHHMM } from "@/lib/time";

export default async function AdminCondiciones() {
  const [s, off] = await Promise.all([getSettings(), listTimeOff()]);
  return (
    <>
      <PageHeader title="Condiciones" description="Tu horario, tiempos y límites para el calendario de reservas." />
      <SettingsForm
        initial={{
          shopName: s.shopName,
          open: minToHHMM(s.openMin),
          close: minToHHMM(s.closeMin),
          workDays: s.workDays.split(",").map(Number),
          slotStepMin: s.slotStepMin,
          bufferMin: s.bufferMin,
          maxDaysAhead: s.maxDaysAhead,
          yapeNumber: s.yapeNumber ?? "",
          whatsapp: s.whatsapp ?? "",
          address: s.address ?? "",
          legalName: s.legalName ?? "",
          ruc: s.ruc ?? "",
          contactEmail: s.contactEmail ?? "",
        }}
        timeOff={off}
      />
    </>
  );
}
