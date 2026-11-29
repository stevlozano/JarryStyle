import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { ClaimForm } from "@/features/claims/claim-form";
import { getBusiness } from "@/features/legal/business";

export const metadata: Metadata = { title: "Libro de Reclamaciones" };

export default async function LibroReclamaciones() {
  const b = await getBusiness();
  return (
    <div className="min-w-0">
      <span className="grid size-12 place-items-center rounded-2xl bg-sb-primary text-sb-on-primary"><BookOpen className="size-6" /></span>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Libro de Reclamaciones</h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-sb-variant">
        Conforme al Código de Protección y Defensa del Consumidor (Ley N.° 29571), ponemos a tu disposición este Libro de Reclamaciones virtual.
        Recibirás un código de seguimiento y una respuesta en un plazo máximo de <b className="text-sb-on">15 días hábiles</b>.
      </p>
      <div className="mt-8">
        <ClaimForm business={{ legalName: b.legalName, ruc: b.ruc, address: b.address }} />
      </div>
    </div>
  );
}
