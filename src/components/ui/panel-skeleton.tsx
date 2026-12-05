/** Esqueleto instantáneo mientras llega la página: el clic responde al momento aunque la red sea lenta. */
export function PanelSkeleton() {
  const bar = "animate-pulse rounded-box bg-sb-low";
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className={`${bar} h-6 w-48`} />
        <div className={`${bar} h-3 w-72 max-w-full`} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="sb-card h-24 animate-pulse" />)}
      </div>
      <div className="sb-card h-64 animate-pulse" />
    </div>
  );
}
