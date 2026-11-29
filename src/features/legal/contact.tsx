/** Línea de contacto del responsable, con lo que esté configurado. */
export function ContactLine({ b }: { b: { legalName: string; ruc: string | null; address: string | null; email: string | null; whatsapp: string | null } }) {
  return (
    <ul>
      <li><b>Responsable:</b> {b.legalName}{b.ruc ? ` · RUC ${b.ruc}` : ""}</li>
      {b.address && <li><b>Dirección:</b> {b.address}</li>}
      {b.email && <li><b>Correo:</b> <a href={`mailto:${b.email}`}>{b.email}</a></li>}
      {b.whatsapp && <li><b>WhatsApp:</b> <a href={`https://wa.me/51${b.whatsapp.replace(/\D/g, "")}`}>{b.whatsapp}</a></li>}
      <li><b>En el local:</b> pregunta por el administrador en horario de atención.</li>
    </ul>
  );
}
