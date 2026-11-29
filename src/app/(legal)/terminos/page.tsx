import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/features/legal/doc";
import { ContactLine } from "@/features/legal/contact";
import { LEGAL_UPDATED, getBusiness } from "@/features/legal/business";
import { getSettings } from "@/features/booking/queries";

export const metadata: Metadata = { title: "Términos y condiciones" };

export default async function Terminos() {
  const [b, s] = await Promise.all([getBusiness(), getSettings()]);
  return (
    <LegalDoc
      title="Términos y condiciones"
      updated={LEGAL_UPDATED}
      intro={<p>Estas condiciones regulan el uso de la web y app de {b.brand} y las reservas que hagas en ella. Al crear tu cuenta o reservar, las aceptas.</p>}
      summary={[
        "Llega 5 minutos antes; esperamos hasta 10 minutos.",
        "Puedes cancelar desde «Mis reservas» y el horario se libera.",
        "Pagas al terminar, con Yape o en efectivo.",
        "Las promociones son solo para cuentas registradas.",
      ]}
      sections={[
        { id: "quienes", title: "Quiénes somos", body: <ContactLine b={b} /> },
        {
          id: "cuenta", title: "Tu cuenta",
          body: (
            <ul>
              <li>Te registras con tu nombre y celular; el sistema crea tu correo de acceso y una contraseña segura que puedes cambiar.</li>
              <li>Eres responsable de guardar tu contraseña y de lo que se haga con tu cuenta. Avísanos si crees que alguien entró sin permiso.</li>
              <li>Una cuenta por persona y por número de celular. Los datos deben ser reales.</li>
            </ul>
          ),
        },
        {
          id: "reservas", title: "Reservas",
          body: (
            <ul>
              <li>Puedes reservar hasta {s.maxDaysAhead} días antes, en los horarios libres que muestra el calendario.</li>
              <li>La duración de cada servicio es estimada; el barbero hará lo posible por respetar tu hora.</li>
              <li>Llega 5 minutos antes. Pasados 10 minutos de tolerancia, la cita puede reprogramarse o marcarse como no asistida.</li>
              <li>La barbería puede reprogramar una cita por causas de fuerza mayor; en ese caso te avisaremos lo antes posible.</li>
            </ul>
          ),
        },
        {
          id: "cancelaciones", title: "Cancelaciones y no asistencias",
          body: (
            <ul>
              <li>Cancela desde <b>Mis reservas</b> o escríbenos; mientras antes, mejor para que otra persona use el horario.</li>
              <li>Las inasistencias repetidas sin aviso pueden limitar tus reservas futuras.</li>
            </ul>
          ),
        },
        {
          id: "precios", title: "Precios y pagos",
          body: (
            <ul>
              <li>Los precios están en soles (S/) e incluyen los impuestos que correspondan.</li>
              <li>Se paga al terminar el servicio, con <b>Yape</b> o en <b>efectivo</b>. La web no cobra ni guarda datos de pago.</li>
              <li>Si el precio cambia, respetamos el precio que viste al reservar.</li>
              <li>Puedes pedir tu comprobante de pago en el local.</li>
            </ul>
          ),
        },
        {
          id: "promociones", title: "Promociones y descuentos",
          body: <p>Las promociones son para clientes con cuenta, se aplican solas al reservar, tienen la vigencia indicada y no son acumulables entre sí salvo que se diga lo contrario. Pueden terminar antes si se agota su disponibilidad.</p>,
        },
        {
          id: "uso", title: "Uso correcto",
          body: <p>No está permitido hacer reservas falsas, usar datos de otra persona, intentar acceder a cuentas ajenas o al panel de administración, ni afectar el funcionamiento de la web. Podemos suspender cuentas que lo hagan.</p>,
        },
        {
          id: "contenido", title: "Contenido e imágenes",
          body: <p>La marca, textos y diseño pertenecen a {b.legalName}. Algunas fotografías son imágenes referenciales con licencia de uso libre y no muestran necesariamente a nuestros clientes o resultados.</p>,
        },
        {
          id: "responsabilidad", title: "Disponibilidad de la web",
          body: <p>Trabajamos para que la web funcione siempre, pero puede haber interrupciones por mantenimiento o fallas técnicas. Si algo falla con tu reserva, contáctanos y lo resolvemos.</p>,
        },
        {
          id: "reclamos", title: "Reclamos y quejas",
          body: <p>Tienes a tu disposición nuestro <Link href="/libro-de-reclamaciones">Libro de Reclamaciones virtual</Link>, conforme al Código de Protección y Defensa del Consumidor (Ley N.° 29571).</p>,
        },
        {
          id: "ley", title: "Ley aplicable",
          body: <p>Estas condiciones se rigen por las leyes de la República del Perú. Ver también nuestra <Link href="/privacidad">Política de privacidad</Link>.</p>,
        },
      ]}
    />
  );
}
