import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)} aria-label="Jarry Style, inicio">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl text-sm font-bold", inverted ? "bg-white text-black" : "bg-foreground text-background")}>J</span>
      <span className="whitespace-nowrap text-base">
        Jarry<span className="font-display text-lg italic font-normal"> Style</span>
      </span>
    </Link>
  );
}
