/**
 * Cambio de pantalla: los bloques suben en cascada solo con CSS (.sb-page en globals.css).
 * Sin JavaScript a propósito: el contenido se ve apenas llega el HTML, aunque la red sea lenta
 * o la página venga de la copia guardada para el modo sin internet.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className="sb-page">{children}</div>;
}
