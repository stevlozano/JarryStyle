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
