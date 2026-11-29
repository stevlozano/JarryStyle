export function formatPEN(cents: number): string {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(cents / 100);
}

export const toCents = (soles: number) => Math.round(soles * 100);
