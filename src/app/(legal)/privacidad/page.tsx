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
        "Para reservar solo pedimos tu nombre y celular; el correo de acceso lo crea el sistema.",
        "El análisis del rostro es opcional: se hace en el local y solo si lo autorizas.",
        "El calendario público muestra horas ocupadas, nunca quién reservó.",
        "No vendemos ni alquilamos tus datos a nadie.",
        "Tu contraseña se guarda cifrada: nadie puede leer la que elegiste.",
        "Puedes ver, corregir o eliminar tus datos cuando quieras.",
        "Usamos estadísticas propias para mejorar la web, sin publicidad.",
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
              <li><b>Uso de la web:</b> pantallas visitadas y reproducción del video de la portada, con un identificador de visita. Si no has ingresado, no sabemos quién eres; si ingresaste, la visita se relaciona con tu cuenta.</li>
              <li><b>Avisos:</b> si los activas, la dirección técnica que da tu navegador para enviártelos y el tipo de equipo.</li>
              <li><b>Análisis del rostro (opcional):</b> tu nombre, las medidas y la forma de tu rostro, rasgos como el tipo de cabello, el corte elegido y, solo si lo aceptas aparte, tu foto. Ver <a href="#rostro">Análisis del rostro</a>.</li>
              <li><b>Libro de Reclamaciones:</b> si presentas un reclamo, tu nombre, documento, dirección, celular, correo y lo que nos cuentes.</li>
            </ul>
          ),
        },
        {
          id: "rostro", title: "Análisis del rostro",
          body: (
            <>
              <p>Es un servicio <b>opcional</b> que el barbero hace en el local para sugerirte cortes. No sirve para identificarte ni para darte acceso a nada. Como son datos sensibles, pedimos permisos separados, y puedes aceptar solo el primero:</p>
              <ul>
                <li><b>Medir tu rostro:</b> la cámara calcula las proporciones en el equipo de la barbería. Guardamos las medidas y la forma.</li>
                <li><b>Guardar tu foto:</b> queda en un almacenamiento privado que solo abre el administrador.</li>
                <li><b>Usar inteligencia artificial:</b> la foto se envía a Google (Gemini) y, para simular el corte, a Cloudflare o a Google. Según sus condiciones, Google puede revisar lo que recibe y usarlo para mejorar sus servicios. Si no lo autorizas, igual recibes tus recomendaciones.</li>
              </ul>
              <p>Hoy el análisis y la foto se borran solos a los <b>{b.faceDays} días</b>; si ese plazo cambia, para ti vale el que se te mostró al autorizarlo. La foto enviada solo a la inteligencia artificial se borra de nuestro almacenamiento al terminar o, a más tardar, en unos dos días. Puedes pedir que borremos todo antes. Si eres menor de edad, firma tu madre, padre o tutor.</p>
            </>
          ),
        },
        {
          id: "finalidad", title: "Para qué los usamos",
          body: (
            <ul>
              <li>Gestionar tus reservas y mostrarlas en tu panel.</li>
              <li>Enviarte recordatorios automáticos de tus citas.</li>
              <li>Sugerirte cortes según la forma de tu rostro, si lo autorizas.</li>
              <li>Atender y responder tus reclamos.</li>
              <li>Aplicar promociones y descuentos de clientes registrados.</li>
              <li>Registrar los cobros de la barbería.</li>
              <li>Proteger tu cuenta y la plataforma frente a accesos indebidos.</li>
              <li>Mejorar la web con estadísticas propias.</li>
            </ul>
          ),
        },
        {
          id: "base", title: "Por qué podemos usarlos",
          body: <p>Usamos tus datos porque nos das tu <b>consentimiento</b> al crear tu cuenta o reservar, y porque son <b>necesarios para darte el servicio</b> que pides (la cita). El análisis del rostro solo se hace con tu <b>autorización expresa</b>, y el Libro de Reclamaciones porque la <b>ley nos obliga</b>. Puedes retirar tu consentimiento en cualquier momento eliminando tu cuenta o escribiéndonos; esto no afecta lo realizado antes.</p>,
        },
        {
          id: "calendario", title: "El calendario público",
          body: <p>Cualquier persona puede ver qué horas están ocupadas para elegir la suya, pero <b>solo ve el horario y el tipo de servicio</b>. Tu nombre, celular y notas solo los ven el administrador de la barbería y, cuando hace falta dar soporte, el equipo técnico del sistema.</p>,
        },
        {
          id: "terceros", title: "Con quién los compartimos",
          body: (
            <>
              <p>No vendemos ni cedemos tus datos. Solo intervienen:</p>
              <ul>
                <li><b>El administrador</b> de la barbería, para atender tu cita y contactarte.</li>
                <li><b>El equipo técnico</b> que mantiene el sistema, para dar soporte: puede ver los datos de tu cuenta y ponerte una contraseña nueva si la olvidaste.</li>
                <li><b>Vercel</b> (alojamiento de la web), <b>Supabase</b> (base de datos) y <b>Cloudflare</b> (fotos del análisis), que guardan la información por encargo nuestro.</li>
                <li><b>Google y Cloudflare</b>, como inteligencia artificial, solo si autorizas enviar tu foto.</li>
                <li><b>El servicio de avisos de tu navegador</b> (Google, Apple, Mozilla o Microsoft), solo si activas los avisos.</li>
                <li><b>Autoridades</b>, solo si una ley u orden judicial lo exige.</li>
              </ul>
              <p>Si nos escribes por WhatsApp, ese servicio se rige por sus propias condiciones.</p>
            </>
          ),
        },
        {
          id: "internacional", title: "Transferencia internacional",
          body: <p>La web funciona en servidores de Estados Unidos, y los demás proveedores también pueden guardar o procesar datos fuera del Perú. Al crear tu cuenta, reservar o autorizar el análisis, tus datos viajan a esos servidores con conexión cifrada.</p>,
        },
        {
          id: "plazo", title: "Cuánto tiempo los guardamos",
          body: (
            <ul>
              <li><b>Cuenta y reservas:</b> mientras tu cuenta esté activa. Si la eliminas, borramos tus datos personales y dejamos las citas pasadas sin nombre.</li>
              <li><b>Reservas sin cuenta:</b> 12 meses después de la cita borramos tu nombre, celular y nota.</li>
              <li><b>Análisis del rostro y foto:</b> {b.faceDays} días en este momento, o antes si eliminas la cuenta a la que está vinculado o lo pides.</li>
              <li><b>Avisos:</b> hasta que los apagues o elimines tu cuenta.</li>
              <li><b>Reclamos:</b> el tiempo que exigen las normas de protección al consumidor.</li>
              <li><b>Cobros:</b> el monto y el método, el tiempo que exigen las normas tributarias.</li>
              <li><b>Estadísticas y registros de ingreso:</b> 12 meses; después se borran solos.</li>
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
