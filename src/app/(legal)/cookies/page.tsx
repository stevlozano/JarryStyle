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
                <tr><td data-label="Nombre">js_session</td><td data-label="Para qué">Mantener abierta tu sesión de cliente.</td><td data-label="Duración">30 días</td></tr>
                <tr><td data-label="Nombre">js_admin</td><td data-label="Para qué">Sesión del panel del barbero (solo administración).</td><td data-label="Duración">12 horas</td></tr>
                <tr><td data-label="Nombre">js_dev</td><td data-label="Para qué">Sesión de la consola técnica (solo desarrollo).</td><td data-label="Duración">8 horas</td></tr>
                <tr><td data-label="Nombre">js_2fa</td><td data-label="Para qué">Paso intermedio de la verificación en dos pasos.</td><td data-label="Duración">5 minutos</td></tr>
                <tr><td data-label="Nombre">js_wa</td><td data-label="Para qué">Reto de seguridad al ingresar con huella.</td><td data-label="Duración">5 minutos</td></tr>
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
                <tr><td data-label="Nombre">theme</td><td data-label="Para qué">Recordar si prefieres tema claro u oscuro.</td><td data-label="Duración">Hasta que lo borres</td></tr>
                <tr><td data-label="Nombre">js-sidebar-*</td><td data-label="Para qué">Recordar si el menú lateral está plegado.</td><td data-label="Duración">Hasta que lo borres</td></tr>
                <tr><td data-label="Nombre">js_sid</td><td data-label="Para qué">Identificador anónimo de la visita para estadísticas (pantallas vistas, video).</td><td data-label="Duración">Se borra al cerrar la pestaña</td></tr>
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
