import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import { cn } from "@/lib/cn";

type Props = React.ComponentProps<typeof Link> & {
  variant?: "primary" | "secondary" | "tertiary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
};

/** Enlace con apariencia de botón HeroUI (navegación sin JS extra). */
export function LinkButton({ variant = "primary", size = "md", fullWidth, className, ...props }: Props) {
  return <Link {...props} className={cn(buttonVariants({ variant, size, fullWidth }), "rounded-full", className)} />;
}
