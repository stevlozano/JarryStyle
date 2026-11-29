import { CalendarDays } from "lucide-react";

export type Section = { id: string; title: string; body: React.ReactNode };

/** Documento legal: título, fecha, resumen claro y secciones numeradas con índice. */
export function LegalDoc({ title, intro, summary, sections, updated }: {
  title: string;
  intro: React.ReactNode;
  summary?: string[];
  sections: Section[];
  updated: string;
}) {
  return (
    <article className="min-w-0">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-sb-surface px-3 py-1.5 text-xs text-sb-variant shadow-[var(--sb-shadow-card)]">
        <CalendarDays className="size-3.5" /> Última actualización: {updated}
      </p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <div className="mt-4 max-w-2xl text-[15px] leading-relaxed text-sb-variant">{intro}</div>

      {summary && (
        <div className="sb-card mt-8 p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-sb-variant">En pocas palabras</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {summary.map((t) => (
              <li key={t} className="flex gap-2.5 text-sm"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sb-primary" />{t}</li>
            ))}
          </ul>
        </div>
      )}

      <nav aria-label="Contenido" className="mt-8 flex flex-wrap gap-2">
        {sections.map((s, i) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full bg-sb-surface px-3 py-1.5 text-xs text-sb-variant shadow-[var(--sb-shadow-card)] hover:text-sb-on">{i + 1}. {s.title}</a>
        ))}
      </nav>

      <div className="mt-10 flex flex-col gap-4">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="sb-card scroll-mt-28 p-6 sm:p-8">
            <h2 className="flex items-baseline gap-3 text-lg font-semibold">
              <span className="text-sm tabular-nums text-sb-variant">{String(i + 1).padStart(2, "0")}</span>{s.title}
            </h2>
            <div className="legal-prose mt-3 text-[15px] leading-relaxed text-sb-variant">{s.body}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
