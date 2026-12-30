import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/features/legal/doc";
import { ContactLine } from "@/features/legal/contact";
import { LEGAL_UPDATED, getBusiness } from "@/features/legal/business";

export const metadata: Metadata = { title: "Tus derechos (ARCO)" };

export default async function Derechos() {
  const b = await getBusiness();
  return (
    <LegalDoc
      title="Tus derechos sobre tus datos"
      updated={LEGAL_UPDATED}
      intro={<p>La Ley N.° 29733 te da los derechos <b>ARCO</b>: Acceso, Rectificación, Cancelación y Oposición. Muchos los puedes ejercer tú mismo desde tu panel, al instante.</p>}
      summary={[
        "Ver tus datos: en «Mi perfil».",
        "Corregir nombre y celular: «Mi perfil» → Editar.",
        "Eliminar tu cuenta: «Configuración» → Eliminar mi cuenta.",
        "Para todo lo demás: escríbenos y respondemos en los plazos de ley.",
      ]}
      sections={[
        {
          id: "acceso", title: "Acceso",
          body: <p>Puedes saber qué datos tenemos de ti. En tu panel, <Link href="/cliente/perfil">Mi perfil</Link> muestra tu información y tu historial de reservas. Si quieres una copia completa, pídela por los medios de contacto.</p>,
        },
        {
          id: "rectificacion", title: "Rectificación",
          body: <p>Si un dato es incorrecto, corrígelo en <Link href="/cliente/perfil">Mi perfil → Editar</Link> (nombre y celular) o pídenos el cambio.</p>,
        },
        {
          id: "cancelacion", title: "Cancelación (eliminar tus datos)",
          body: <p>Puedes eliminar tu cuenta tú mismo en <Link href="/cliente/configuracion">Configuración → Eliminar mi cuenta</Link>. Borramos tu nombre, celular, correo de acceso, contraseña, huellas, recordatorios y los análisis del rostro vinculados a tu cuenta, con sus fotos; tus citas pasadas quedan sin datos personales para la contabilidad de la barbería. Si te hicieron un análisis del rostro sin vincularlo a una cuenta, o reservaste sin cuenta, pídenos borrarlo por los medios de contacto.</p>,
        },
        {
          id: "oposicion", title: "Oposición",
          body: <p>Puedes pedirnos que dejemos de usar tus datos para alguna finalidad, por ejemplo, para recibir promociones. Escríbenos indicando cuál.</p>,
        },
        {
          id: "como", title: "Cómo ejercerlos y plazos",
          body: (
            <>
              <p>Escríbenos indicando tu nombre, tu celular registrado y qué derecho quieres ejercer. Podemos pedirte confirmar tu identidad.</p>
              <ContactLine b={b} />
              <p>Responderemos dentro de los plazos de la ley: <b>20 días hábiles</b> para el acceso y <b>10 días hábiles</b> para rectificación, cancelación u oposición.</p>
            </>
          ),
        },
        {
          id: "autoridad", title: "Si no quedas conforme",
          body: <p>Puedes presentar una reclamación ante la <b>Autoridad Nacional de Protección de Datos Personales</b> del Ministerio de Justicia y Derechos Humanos.</p>,
        },
      ]}
    />
  );
}
