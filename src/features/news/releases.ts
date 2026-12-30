/**
 * Novedades de la app. Para anunciar una actualización, agrega un bloque ARRIBA de la lista de cada panel:
 * la primera es la que sale en la tarjeta «Novedad» (una vez por persona en cada equipo).
 * La portada va en `public/novedades/` (captura clara, 1800 px de ancho).
 */
export type Release = {
  id: string; date: string; cover: string;
  card: { title: string; text: string };
  title: string; heading: string; intro: string;
  sections: { title: string; items: { title: string; text: string }[] }[];
  more: string[];
};

export const RELEASES: Record<"client" | "admin", Release[]> = {
  client: [
    {
      id: "2026-12-30", date: "30 dic 2026", cover: "/novedades/2026-12-30.webp",
      card: { title: "Tus datos, más claros", text: "Actualizamos la Política de privacidad: qué guardamos, por cuánto tiempo y quién lo ve." },
      title: "Tus datos, más claros",
      heading: "Privacidad · 30 de diciembre 2026",
      intro: "Reescribimos la Política de privacidad para que diga, sin rodeos, qué pasa con tus datos. La encuentras al final de la página principal.",
      sections: [
        { title: "Qué cambia", items: [
          { title: "El análisis del rostro, explicado.", text: "Es opcional. Ahora lees qué se guarda, por cuántos días y qué recibe la inteligencia artificial si la autorizas." },
          { title: "Con nombre y apellido.", text: "Decimos qué empresas guardan la información y que sus servidores pueden estar fuera del Perú." },
        ] },
        { title: "Borrar es borrar", items: [
          { title: "Tu cuenta y tus fotos.", text: "Al eliminar tu cuenta también se borran los análisis del rostro vinculados a ella, con sus fotos." },
          { title: "A los 12 meses.", text: "Se borra solo el nombre y celular de quien reservó sin cuenta, y el historial de visitas." },
        ] },
      ],
      more: ["Puedes ver, corregir o eliminar tus datos desde tu panel."],
    },
    {
      id: "2026-12", date: "29 dic 2026", cover: "/novedades/2026-12-cliente.webp",
      card: { title: "Reserva más fácil", text: "Tu reserva queda siempre a la mano y los avisos de tu cita llegan a tu celular." },
      title: "Una gran actualización",
      heading: "Novedades de diciembre 2026",
      intro: "Reservar desde el celular ahora toma menos pasos. Esto es lo que cambió.",
      sections: [
        { title: "Tu reserva, siempre a la mano", items: [
          { title: "Ya no tienes que bajar.", text: "Al elegir un servicio, tu reserva queda en una barra sobre el menú, con la foto y el precio." },
          { title: "Tócala y se abre ahí mismo.", text: "Eliges el día y la hora, dejas una nota y reservas sin salir de esa pantalla." },
          { title: "Cambia de servicio cuando quieras.", text: "Cierra la barra, toca otro corte y sigue desde ahí." },
        ] },
        { title: "Avisos de tu cita", items: [
          { title: "Te avisamos 24 y 2 horas antes.", text: "El mensaje llega aunque tengas la página cerrada. Al ingresar te preguntamos si quieres activarlos." },
          { title: "Se prenden y apagan con un toque.", text: "Hay un interruptor en «Configuración»." },
        ] },
      ],
      more: ["Las ventanas nacen del botón que tocas y vuelven a él al cerrarse.", "El código de verificación en 2 pasos se comprueba solo al escribir el último número.", "Esta página guarda todas las novedades."],
    },
  ],
  admin: [
    {
      id: "2026-12-30", date: "30 dic 2026", cover: "/novedades/2026-12-30.webp",
      card: { title: "Privacidad al día", text: "Las páginas legales ahora explican el analizador, y los datos viejos se borran solos." },
      title: "Privacidad al día",
      heading: "Privacidad · 30 de diciembre 2026",
      intro: "Ordenamos lo legal de tu barbería para que lo que prometes a tus clientes sea lo que hace el sistema.",
      sections: [
        { title: "Analizador", items: [
          { title: "Permiso de la IA más claro.", text: "El texto que acepta tu cliente ahora dice a qué empresas va su foto y que es opcional. Léeselo antes de marcarlo." },
          { title: "Si el cliente elimina su cuenta.", text: "Se borran también sus análisis y sus fotos." },
        ] },
        { title: "Borrado automático", items: [
          { title: "Reservas sin cuenta.", text: "A los 12 meses se borran el nombre, el celular y la nota. La cita y el cobro quedan para tus cuentas." },
        ] },
      ],
      more: ["Completa tu nombre legal, RUC, dirección y correo en «Condiciones»: salen en las páginas legales."],
    },
    {
      id: "2026-12", date: "29 dic 2026", cover: "/novedades/2026-12-barbero.webp",
      card: { title: "Grandes mejoras", text: "Tus clientes reservan más fácil desde el celular y tú te enteras al instante." },
      title: "Una gran actualización",
      heading: "Novedades de diciembre 2026",
      intro: "Esta actualización cambia cómo reservan tus clientes y cómo te enteras de lo importante. Aquí va todo, en orden.",
      sections: [
        { title: "Reservas desde el celular", items: [
          { title: "La reserva siempre a la vista.", text: "Tu cliente elige un servicio y su reserva queda en una barra abajo. La toca, elige día y hora, y listo." },
          { title: "Tus servicios en cuadrícula.", text: "En el celular se ven de dos en dos, con foto, duración y precio." },
        ] },
        { title: "Avisos en tu celular", items: [
          { title: "Entérate al instante.", text: "Te llega un mensaje cuando alguien reserva o cancela, aunque tengas la página cerrada." },
          { title: "Se prenden y apagan con un toque.", text: "Hay un interruptor en «Seguridad», con un botón para probar que lleguen." },
        ] },
        { title: "Tus clientes", items: [
          { title: "Todo en un solo lugar.", text: "Toca a un cliente en «Clientes» y mira sus datos, sus reservas y cuánto ha pagado." },
          { title: "Corrige y ayuda.", text: "Edita su nombre, celular o correo, y si olvidó su contraseña ponle una nueva y envíasela por WhatsApp." },
        ] },
        { title: "Analizador", items: [
          { title: "Prueba los cortes de tu catálogo.", text: "«Otro corte» muestra los cortes de tus carpetas y simula el que elijas." },
        ] },
      ],
      more: ["Las ventanas nacen del botón que tocas y vuelven a él al cerrarse.", "La portada muestra si la barbería está abierta y el precio desde.", "El código de verificación en 2 pasos se comprueba solo al escribir el último número."],
    },
  ],
};
