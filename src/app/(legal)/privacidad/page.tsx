import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/features/legal/doc";
import { ContactLine } from "@/features/legal/contact";
import { LEGAL_UPDATED, getBusiness } from "@/features/legal/business";

export const metadata: Metadata = { title: "Política de privacidad" };

export default async function Privacidad() {
  const b = await getBusiness();
  return (
    <LegalDoc
      title="Política de privacidad"
      updated={LEGAL_UPDATED}
      intro={<p>En {b.brand} cuidamos tus datos personales conforme a la Ley N.° 29733, Ley de Protección de Datos Personales del Perú, y su Reglamento. Aquí te explicamos qué datos usamos, para qué y cómo puedes controlarlos.</p>}
      summary={[
        "Solo pedimos tu nombre y celular; el correo de acceso lo crea el sistema.",
        "El calendario público muestra horas ocupadas, nunca quién reservó.",
        "No vendemos ni alquilamos tus datos a nadie.",
        "Tu contraseña se guarda cifrada: nadie puede leerla, ni el barbero.",
        "Puedes ver, corregir o eliminar tus datos cuando quieras.",
        "Usamos estadísticas anónimas para mejorar la web, sin publicidad.",
      ]}
      sections={[
        { id: "responsable", title: "Quién es responsable de tus datos", body: <ContactLine b={b} /> },
        {
          id: "datos", title: "Qué datos tratamos",
          body: (
            <ul>
              <li><b>Cuenta:</b> nombre, número de celular, correo de acceso creado automáticamente y contraseña (guardada cifrada).</li>
              <li><b>Reservas:</b> servicio, fecha, hora, nota opcional que escribas y estado de la cita. Si reservas sin cuenta, tu nombre y celular.</li>
              <li><b>Pagos:</b> método (Yape o efectivo) y monto. <b>No</b> guardamos datos de tarjetas, cuentas bancarias ni de tu Yape.</li>
              <li><b>Seguridad:</b> si activas la verificación en dos pasos o la huella, una clave técnica de tu dispositivo (la huella nunca sale de tu celular). Registramos ingresos e intentos fallidos sin guardar contraseñas.</li>
              <li><b>Uso anónimo:</b> pantallas visitadas y reproducción del video de la portada, con un identificador de visita que no te identifica.</li>
            </ul>
          ),
        },
        {
          id: "finalidad", title: "Para qué los usamos",
          body: (
            <ul>
              <li>Gestionar tus reservas y mostrarlas en tu panel.</li>
              <li>Enviarte recordatorios automáticos de tus citas.</li>
              <li>Aplicar promociones y descuentos de clientes registrados.</li>
              <li>Registrar los cobros de la barbería.</li>
              <li>Proteger tu cuenta y la plataforma frente a accesos indebidos.</li>
              <li>Mejorar la web con estadísticas agregadas y anónimas.</li>
            </ul>
          ),
        },
        {
          id: "base", title: "Por qué podemos usarlos",
          body: <p>Usamos tus datos porque nos das tu <b>consentimiento</b> al crear tu cuenta o reservar, y porque son <b>necesarios para darte el servicio</b> que pides (la cita). Puedes retirar tu consentimiento en cualquier momento eliminando tu cuenta; esto no afecta lo realizado antes.</p>,
        },
        {
          id: "calendario", title: "El calendario público",
          body: <p>Cualquier persona puede ver qué horas están ocupadas para elegir la suya, pero <b>solo ve el horario y el tipo de servicio</b>. Tu nombre, celular y notas solo los ve el administrador de la barbería.</p>,
        },
        {
          id: "terceros", title: "Con quién los compartimos",
          body: (
            <>
              <p>No vendemos ni cedemos tus datos. Solo intervienen:</p>
              <ul>
                <li><b>El administrador</b> de la barbería, para atender tu cita y contactarte.</li>
                <li><b>Proveedores técnicos</b> de alojamiento y base de datos que guardan la información por encargo nuestro, con obligación de confidencialidad.</li>
                <li><b>Autoridades</b>, solo si una ley u orden judicial lo exige.</li>
              </ul>
              <p>Si nos escribes por WhatsApp, ese servicio se rige por sus propias condiciones.</p>
            </>
          ),
        },
        {
          id: "internacional", title: "Transferencia internacional",
          body: <p>Los servidores de nuestros proveedores pueden estar fuera del Perú. En ese caso exigimos un nivel de protección adecuado, como dispone la Ley N.° 29733.</p>,
        },
        {
          id: "plazo", title: "Cuánto tiempo los guardamos",
          body: (
            <ul>
              <li><b>Cuenta y reservas:</b> mientras tu cuenta esté activa. Si la eliminas, borramos tus datos personales y dejamos las citas pasadas sin nombre.</li>
              <li><b>Reservas sin cuenta:</b> hasta 12 meses después de la cita.</li>
              <li><b>Cobros:</b> el monto y el método, el tiempo que exigen las normas tributarias.</li>
              <li><b>Estadísticas anónimas y registros de seguridad:</b> hasta 12 meses.</li>
            </ul>
          ),
        },
        {
          id: "seguridad", title: "Cómo los protegemos",
          body: (
            <ul>
              <li>Contraseñas cifradas (nunca guardadas en texto).</li>
              <li>Verificación en dos pasos e ingreso con huella opcionales.</li>
              <li>Entradas separadas para clientes y administración; sesiones con cookies seguras.</li>
              <li>Bloqueo temporal tras varios intentos fallidos de ingreso.</li>
              <li>Conexión cifrada (HTTPS) en producción.</li>
            </ul>
          ),
        },
        {
          id: "menores", title: "Menores de edad",
          body: <p>Los menores de 14 años deben reservar por medio de su madre, padre o tutor, quien da el consentimiento por ellos. Si detectamos una cuenta de un menor sin ese consentimiento, la eliminaremos.</p>,
        },
        {
          id: "derechos", title: "Tus derechos",
          body: <p>Puedes acceder, rectificar, cancelar (eliminar) u oponerte al uso de tus datos. Mira cómo hacerlo en <Link href="/derechos">Tus derechos (ARCO)</Link>. Si no quedas conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.</p>,
        },
        {
          id: "cambios", title: "Cambios en esta política",
          body: <p>Si cambiamos esta política te lo indicaremos en la web y actualizaremos la fecha de arriba. Si el cambio es importante, te avisaremos en tu panel.</p>,
        },
      ]}
    />
  );
}
