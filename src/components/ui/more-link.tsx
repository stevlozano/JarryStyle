import { ArrowRight } from "lucide-react";
import { LinkButton } from "./link-button";

/** «Ver todo», «Configurar», «Editar»…: enlace con forma y animación de botón. */
export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <LinkButton href={href} size="sm" variant="secondary" className="h-8 gap-1.5 px-3 text-xs">
      {children} <ArrowRight className="size-3.5" />
    </LinkButton>
  );
}
