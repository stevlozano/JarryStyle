/** Título de página al estilo System-Trackin: 22px, apretado, con subtítulo tenue y acciones a la derecha. */
export function PageHeader({ title, description, action }: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">{title}</h2>
        {description && <div className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-sb-variant">{description}</div>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
