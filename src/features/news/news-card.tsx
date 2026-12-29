import { Megaphone } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Release } from "./releases";

/** Portada: la captura descansa plana en la tarjeta y se inclina al abrir la historia (`data-tilt`). */
export function Cover({ release, className, eager, ...p }: { release: Release; eager?: boolean } & React.ComponentProps<"div">) {
  return (
    <div data-cover className={cn("news-cover relative aspect-[3/2] w-full overflow-hidden bg-[#f3f3f5]", className)} {...p}>
      {/* eslint-disable-next-line @next/next/no-img-element -- captura propia, ya optimizada */}
      <img data-tilt src={release.cover} alt="" loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} className="absolute left-[12%] top-[14%] w-[150%] max-w-none rounded-lg shadow-[0_10px_50px_rgb(16_16_24/0.16)]" />
    </div>
  );
}
/** Tarjeta negra «Novedad»: la misma en el anuncio y en la página de Novedades, para que la historia nazca de ella. */
export function NewsFace({ release, children, eager, heading: H = "h2" }: { release: Release; children?: React.ReactNode; eager?: boolean; heading?: "h2" | "h3" }) {
  return (
    <>
      <Cover release={release} eager={eager} className="rounded-[26px]" />
      <div data-text className="px-3 pb-3 pt-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold"><Megaphone className="size-3.5" aria-hidden />Novedad<span className="font-normal text-white/60">· {release.date}</span></p>
        <H id={`news-${release.id}`} className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em]">{release.card.title}</H>
        <p className="mt-1 text-sm leading-relaxed text-white/65">{release.card.text}</p>
        {children}
      </div>
    </>
  );
}
export const newsPanel = "bg-[#0b0b0b] text-white rounded-[34px] p-2 text-left";
