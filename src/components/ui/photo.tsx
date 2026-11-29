import Image from "next/image";
import { cn } from "@/lib/cn";

/** Foto en blanco y negro con degradado opcional, para mantener la paleta monocroma. */
export function Photo({ src, alt, className, sizes = "(max-width: 768px) 100vw, 50vw", priority, shade }: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  shade?: "bottom" | "full";
}) {
  return (
    <div className={cn(className?.includes("absolute") ? "" : "relative", "overflow-hidden bg-black", className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover grayscale contrast-[1.05]" />
      {shade === "bottom" && <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />}
      {shade === "full" && <div className="absolute inset-0 bg-black/45" />}
    </div>
  );
}
