import type { Metadata } from "next";
import { LegalDoc } from "@/features/legal/doc";
import { LEGAL_UPDATED, getBusiness } from "@/features/legal/business";

export const metadata: Metadata = { title: "Cookies y almacenamiento" };

export default async function Cookies() {
  const b = await getBusiness();
  return (
    <LegalDoc
      title="Cookies y almacenamiento"
      updated={LEGAL_UPDATED}
      intro={<p>{b.brand} usa muy pocas cookies, solo las necesarias para que puedas iniciar sesión de forma segura. No usamos cookies de publicidad ni de redes sociales.</p>}
      summary={["Solo cookies necesarias para la sesión y la seguridad.", "Sin publicidad ni rastreo de terceros.", "Tus preferencias (tema, menú) se guardan solo en tu navegador."]}
      sections={[
        {
          id: "necesarias", title: "Cookies necesarias",
          body: (
            <table>
              <thead><tr><th>Nombre</th><th>Para qué</th><th>Duración</th></tr></thead>
              <tbody>
                <tr><td>js_session</td><td>Mantener abierta tu sesión de cliente.</td><td>30 días</td></tr>
                <tr><td>js_admin</td><td>Sesión del panel del barbero (solo administración).</td><td>12 horas</td></tr>
                <tr><td>js_dev</td><td>Sesión de la consola técnica (solo desarrollo).</td><td>8 horas</td></tr>
                <tr><td>js_2fa</td><td>Paso intermedio de la verificación en dos pasos.</td><td>5 minutos</td></tr>
                <tr><td>js_wa</td><td>Reto de seguridad al ingresar con huella.</td><td>5 minutos</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "local", title: "Almacenamiento en tu navegador",
          body: (
            <table>
              <thead><tr><th>Nombre</th><th>Para qué</th><th>Duración</th></tr></thead>
              <tbody>
                <tr><td>theme</td><td>Recordar si prefieres tema claro u oscuro.</td><td>Hasta que lo borres</td></tr>
                <tr><td>js-sidebar-*</td><td>Recordar si el menú lateral está plegado.</td><td>Hasta que lo borres</td></tr>
                <tr><td>js_sid</td><td>Identificador anónimo de la visita para estadísticas (pantallas vistas, video).</td><td>Se borra al cerrar la pestaña</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "terceros", title: "Contenido de terceros",
          body: <p>Algunas fotos se cargan desde el servicio de imágenes de Pexels. Al mostrarlas, ese servicio puede recibir datos técnicos de la conexión (como la dirección IP), como cualquier sitio que sirve imágenes. No colocamos cookies de terceros.</p>,
        },
        {
          id: "control", title: "Cómo controlarlas",
          body: <p>Puedes borrar las cookies y el almacenamiento desde la configuración de tu navegador. Si borras las cookies necesarias se cerrará tu sesión y tendrás que volver a ingresar.</p>,
        },
      ]}
    />
  );
}
