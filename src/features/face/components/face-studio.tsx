"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { Button, Input, Label, TextArea, TextField } from "@heroui/react";
import { Camera, Check, ChevronRight, FileDown, History, LoaderCircle, RotateCcw, ScanFace, ShieldCheck, Sparkles, Trash2, TriangleAlert, UserRound } from "lucide-react";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { SelectField } from "@/components/ui/select-field";
import { FaceCamera, type Capture } from "./face-camera";
import { SignaturePad } from "./signature-pad";
import { classify, LM, roundFeatures } from "../geometry";
import { AI_CONSENT_TEXT, CONSENT_TEXT, PHOTO_CONSENT_TEXT, HAIR_TYPES, MEASURE_LABELS, RETENTION_OPTIONS, SHAPE_INFO, SHAPES, TRAIT_FLAGS, type Shape } from "../shapes";
import { CutPreview } from "./cut-preview";
import { CutReference } from "./cut-reference";
import { useFaceAi, type HairReading } from "./use-face-ai";
import { uploadPhoto } from "./upload-photo";
import { deleteFaceAnalysis, getFacePhotoUrl, saveFaceAnalysis, setFaceRetention } from "../actions";
import { downloadReport, photoForReport } from "../export-docx";
import type { FaceAnalysisRow } from "../queries";

type ClientOpt = { id: string; name: string; phone: string };
type ServiceOpt = { id: string; name: string };
/** Un corte de las carpetas del Catálogo del panel (p. ej. «Cortes › Degradados») */
export type ShopCut = { id: string; name: string; description: string | null; image: string; folder: string };
type Props = { clients: ClientOpt[]; services: ServiceOpt[]; shopCuts: ShopCut[]; history: FaceAnalysisRow[]; retentionDays: number; shopName: string; photosEnabled: boolean; aiEnabled: boolean };

/** Contorno del rostro en la malla de MediaPipe (en orden) */
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

type Pick = { kind: "rec" | "other"; name: string } | { kind: "shop"; id: string } | { kind: "usual" };
/** Cortes de la guía (sin repetir): para «Otro corte» solo si el panel aún no tiene carpetas de cortes */
const OTHER_CUTS = [...new Set(SHAPES.flatMap((s) => SHAPE_INFO[s].cuts.map((c) => c.name)))].sort((a, b) => a.localeCompare(b, "es"));

const shortDate = (d: Date) => new Date(d).toLocaleDateString("es-PE", { day: "numeric", month: "short" });
const daysLeft = (d: Date) => Math.max(0, Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000));

export function FaceStudio({ clients, services, shopCuts, history, retentionDays, shopName, photosEnabled, aiEnabled }: Props) {
  const [tab, setTab] = useState<"nuevo" | "historial">("nuevo");
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-sb-container p-1" role="tablist">
        {([["nuevo", "Nuevo análisis", ScanFace], ["historial", `Historial (${history.length})`, History]] as const).map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("flex h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all", tab === k ? "bg-sb-surface text-sb-on shadow-sm" : "text-sb-variant")}>
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>
      {tab === "nuevo" ? <NewAnalysis clients={clients} services={services} shopCuts={shopCuts} shopName={shopName} photosEnabled={photosEnabled} aiEnabled={aiEnabled} /> : <HistoryList history={history} retentionDays={retentionDays} shopName={shopName} />}
    </div>
  );
}

/* ───────────── Nuevo análisis ───────────── */

function NewAnalysis({ clients, services, shopCuts, shopName, photosEnabled, aiEnabled }: Omit<Props, "history" | "retentionDays">) {
  const [clientName, setClientName] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [minor, setMinor] = useState(false);
  const [guardian, setGuardian] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [keepPhoto, setKeepPhoto] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [consentAt, setConsentAt] = useState<Date | null>(null);
  const [camera, setCamera] = useState(false);
  const [capture, setCapture] = useState<Capture | null>(null);

  const matches = useMemo(() => {
    const q = clientName.trim().toLowerCase();
    if (q.length < 2 || clientId) return [];
    return clients.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)).slice(0, 5);
  }, [clientName, clientId, clients]);

  const consentName = minor ? guardian.trim() : clientName.trim();
  const canStart = clientName.trim().length >= 2 && accepted && consentName.length >= 2;

  const onCapture = useCallback((c: Capture) => { setCapture(c); setCamera(false); }, []);
  const reset = () => {
    setCapture(null); setClientName(""); setClientId(null); setMinor(false); setGuardian(""); setAccepted(false); setSignature(null); setConsentAt(null); setKeepPhoto(false); setUseAi(false);
  };

  if (capture && consentAt)
    return (
      <Result
        capture={capture} services={services} shopCuts={shopCuts} shopName={shopName}
        client={{ id: clientId, name: clientName.trim() }} consent={{ name: consentName, at: consentAt, signature, keepPhoto: photosEnabled && keepPhoto, ai: aiEnabled && useAi }}
        onRetake={() => { setCapture(null); setCamera(true); }} onNew={reset}
      />
    );

  return (
    <div className="space-y-4">
      <section className="sb-card space-y-4 p-5">
        <StepTitle n={1} title="Cliente" />
        <div className="relative">
          <TextField value={clientName} onChange={(v) => { setClientName(v); setClientId(null); }}>
            <Label>Nombre del cliente</Label>
            <Input placeholder="Escribe o busca un cliente registrado" autoComplete="off" className="h-12 text-base" />
          </TextField>
          {clientId && <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-sb-variant"><Check className="size-3.5" /> Cliente registrado</p>}
          {matches.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-box border border-sb-line bg-sb-surface">
              {matches.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => { setClientName(c.name); setClientId(c.id); }} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left active:bg-sb-low">
                    <UserRound className="size-4 text-sb-variant" />
                    <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                    <span className="text-sm tabular-nums text-sb-variant">{c.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Toggle checked={minor} onChange={setMinor} label="Es menor de edad" hint="Firma su padre, madre o tutor" />
        {minor && (
          <TextField value={guardian} onChange={setGuardian}>
            <Label>Nombre del padre, madre o tutor</Label>
            <Input className="h-12 text-base" />
          </TextField>
        )}
      </section>

      <section className="sb-card space-y-4 p-5">
        <StepTitle n={2} title="Consentimiento" />
        <p className="rounded-box bg-sb-low p-4 text-sm leading-relaxed text-sb-variant">
          <ShieldCheck className="mb-1 mr-1.5 inline size-4 text-sb-on" />
          {CONSENT_TEXT}
        </p>
        <Toggle checked={accepted} onChange={setAccepted} label={minor ? "El tutor acepta" : "El cliente acepta"} hint="Obligatorio para usar la cámara" strong />
        {photosEnabled && (
          <>
            <p className="px-1 text-xs leading-relaxed text-sb-variant">{PHOTO_CONSENT_TEXT}</p>
            <Toggle checked={keepPhoto} onChange={setKeepPhoto} label="Guardar también la foto" hint="Opcional · almacenamiento privado" />
          </>
        )}
        {aiEnabled && (
          <>
            <p className="px-1 text-xs leading-relaxed text-sb-variant">{AI_CONSENT_TEXT}</p>
            <Toggle checked={useAi} onChange={setUseAi} label="Simular el corte con IA" hint="Lee su tipo de cabello y le muestra el corte en su foto" />
          </>
        )}
        <SignaturePad onChange={setSignature} />
      </section>

      <Button className="h-14 w-full rounded-full text-base font-semibold" isDisabled={!canStart} onPress={() => { setConsentAt(new Date()); setCamera(true); }}>
        <Camera className="size-5" /> Abrir cámara
      </Button>
      <p className="px-2 text-center text-xs text-sb-variant">
        {useAi && aiEnabled ? "La forma del rostro se mide en este equipo; para la simulación la foto pasa por la IA de Google." : "La foto se procesa en este equipo."}{" "}
        {keepPhoto ? "Se guardará en privado porque el cliente lo aceptó." : "No se guarda: solo las medidas."}
      </p>

      {camera && <FaceCamera onCapture={onCapture} onClose={() => setCamera(false)} />}
    </div>
  );
}

function Result({ capture, services, shopCuts, shopName, client, consent, onRetake, onNew }: {
  capture: Capture; services: ServiceOpt[]; shopCuts: ShopCut[]; shopName: string;
  client: { id: string | null; name: string }; consent: { name: string; at: Date; signature: string | null; keepPhoto: boolean; ai: boolean };
  onRetake: () => void; onNew: () => void;
}) {
  const cls = useMemo(() => classify(capture.features), [capture]);
  const measures = useMemo(() => roundFeatures(capture.features), [capture]);
  const [confirmed, setConfirmed] = useState<Shape>(cls.shape);
  const [hairType, setHairType] = useState<string>("");
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [serviceId, setServiceId] = useState("");
  const [notes, setNotes] = useState("");
  const ai = useFaceAi(capture.image, consent.ai, consent.keepPhoto);
  // La IA propone el tipo de cabello; el barbero puede cambiarlo
  const reading = ai.hair.status === "ok" ? ai.hair.data : null;
  useEffect(() => {
    if (!reading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- llega una sola vez, cuando responde la IA
    setHairType((t) => t || reading.textura);
    setFlags((f) => ({ ...f, ...(reading.entradas ? { entradas: true } : {}), ...(reading.remolino ? { remolino: true } : {}) }));
  }, [reading]);
  // Corte elegido: uno de los recomendados, otro del catálogo o «lo de siempre» (descrito por el cliente)
  const [pick, setPick] = useState<Pick | null>(null);
  const [usualText, setUsualText] = useState("");
  const [saved, setSaved] = useState<{ id: string; expiresAt: Date } | null>(null);
  const [pending, start] = useTransition();
  const [exporting, setExporting] = useState(false);
  const info = SHAPE_INFO[confirmed];
  // Si cambia la forma confirmada, un recomendado de la forma anterior ya no vale
  const shop = pick?.kind === "shop" ? shopCuts.find((c) => c.id === pick.id) : undefined;
  const sel: Pick | null = (pick?.kind === "rec" && !info.cuts.some((c) => c.name === pick.name)) || (pick?.kind === "shop" && !shop) ? null : pick;
  const usual = usualText.trim();
  const shownName = sel?.kind === "usual" ? "Lo de siempre" : sel?.kind === "shop" ? shop!.name : (sel?.name ?? info.cuts[0].name);
  const simKey = sel?.kind === "usual" ? `usual:${usual}` : sel?.kind === "shop" ? `shop:${sel.id}` : shownName;
  const chosenCut = !sel ? null : sel.kind === "usual" ? (usual ? `Lo de siempre: ${usual}`.slice(0, 80) : null) : shownName.slice(0, 80);
  // Los cortes del panel, agrupados por carpeta (en el orden del Catálogo)
  const shopGroups = useMemo(() => {
    const m = new Map<string, ShopCut[]>();
    shopCuts.forEach((c) => m.set(c.folder, [...(m.get(c.folder) ?? []), c]));
    return [...m];
  }, [shopCuts]);
  const pickShop = (c: ShopCut) => { setPick({ kind: "shop", id: c.id }); setServiceId(c.id); };
  const avoidWhy = sel?.kind === "other" ? info.avoid.find((a) => a.name === sel.name)?.why : undefined;
  const traits = { ...(hairType ? { hairType } : {}), ...Object.fromEntries(Object.entries(flags).filter(([, v]) => v)) };

  const save = () =>
    start(async () => {
      let photoKey: string | null = null;
      let photoError: string | null = null;
      if (consent.keepPhoto && ai.photoKey?.startsWith("face/")) {
        photoKey = ai.photoKey; // ya se subió para la IA
      } else if (consent.keepPhoto) {
        // Si la foto no sube, el análisis igual se guarda (sin foto) y se avisa el motivo
        try {
          photoKey = await uploadPhoto(capture.image);
        } catch (e) {
          photoError = (e as Error).message || "No se pudo subir la foto";
          console.error("Foto del análisis:", e);
        }
      }
      try {
        const r = await saveFaceAnalysis({
          photoKey,
          clientId: client.id, clientName: client.name, shape: cls.shape, confirmedShape: confirmed, confidence: cls.confidence,
          scores: cls.scores, measures, traits, serviceId: serviceId || null, chosenCut, notes: notes || null, consentName: consent.name, consentAt: consent.at,
        });
        if (r.ok && photoError) notify({ ok: false, error: `Análisis guardado, pero sin foto: ${photoError}` });
        else notify(r);
        if (r.ok && r.data) setSaved({ id: r.data.id, expiresAt: new Date(r.data.expiresAt) });
      } catch (e) {
        console.error("Guardar análisis:", e);
        notify({ ok: false, error: "No se pudo guardar el análisis. Revisa tu conexión e inténtalo de nuevo." });
      }
    });

  const exportWord = async () => {
    setExporting(true);
    try {
      await downloadReport({
        shopName, clientName: client.name, createdAt: consent.at, shape: cls.shape, confirmedShape: confirmed, confidence: cls.confidence,
        scores: cls.scores, measures, traits, service: services.find((s) => s.id === serviceId)?.name ?? null, chosenCut, notes: notes || null,
        consentName: consent.name, consentAt: consent.at, expiresAt: saved?.expiresAt ?? null,
        image: { dataUrl: capture.image, width: capture.width, height: capture.height }, signature: consent.signature, photoSaved: consent.keepPhoto,
      });
    } finally {
      setExporting(false);
    }
  };

  const ranked = [...SHAPES].sort((a, b) => cls.scores[b] - cls.scores[a]);

  return (
    <div className="space-y-4">
      {/* Cabecera oscura (como el ticket de promociones) */}
      <section className="overflow-hidden rounded-box bg-gradient-to-br from-neutral-950 via-neutral-800 to-neutral-600 text-white dark:from-neutral-700 dark:via-neutral-800 dark:to-neutral-900">
        <div className="grid gap-5 p-5 sm:grid-cols-[200px_1fr] sm:items-center">
          <FaceFigure capture={capture} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{client.name}</p>
            <p className="mt-1 text-sm text-white/70">Forma del rostro</p>
            <h2 className="font-display text-6xl leading-none tracking-tight">{SHAPE_INFO[cls.shape].label}</h2>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
              {cls.confidence}% de confianza
            </span>
            <p className="mt-3 text-sm leading-relaxed text-white/80">{SHAPE_INFO[cls.shape].summary}</p>
          </div>
        </div>
        {capture.warnings.length > 0 && (
          <div className="space-y-1 border-t border-white/10 px-5 py-3 text-xs text-white/75">
            {capture.warnings.map((w) => <p key={w} className="flex gap-1.5"><TriangleAlert className="size-3.5 shrink-0" />{w}</p>)}
          </div>
        )}
      </section>

      <section className="sb-card p-5">
        <h3 className="mb-1 text-sm font-semibold">Confirma la forma</h3>
        <p className="mb-3 text-xs text-sb-variant">Si no coincide con lo que ves, corrígela: este dato entrena el modelo propio.</p>
        <div className="grid grid-cols-3 gap-2">
          {ranked.map((s) => (
            <button key={s} type="button" onClick={() => setConfirmed(s)} aria-pressed={confirmed === s}
              className={cn("flex min-h-14 flex-col items-center justify-center rounded-full px-2 text-sm font-semibold transition-all active:scale-95",
                confirmed === s ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low text-sb-on")}>
              {SHAPE_INFO[s].label}
              <span className={cn("text-[11px] font-medium tabular-nums", confirmed === s ? "opacity-70" : "text-sb-variant")}>{cls.scores[s]}%</span>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold">Elige el corte · rostro {info.label.toLowerCase()}</h3>
        {/* Vista del corte elegido: en la foto del cliente (IA) o foto real de referencia */}
        <div className="relative overflow-hidden rounded-box bg-gradient-to-b from-neutral-900 to-neutral-700 text-white">
          <CutPreview key={simKey} ai={consent.ai} cutName={shownName} refImage={shop?.image} photo={capture.image} sim={ai.sims[simKey]}
            canSimulate={!!ai.photoKey && (sel?.kind !== "usual" || usual.length >= 3)}
            aiNote={ai.upload.status === "error" ? `No se pudo preparar la foto para la IA: ${ai.upload.error}` : sel?.kind === "usual" && usual.length < 3 ? "Escribe abajo cómo se lo corta siempre para simularlo" : null}
            onSimulate={() => ai.simulate(simKey, sel?.kind === "usual" ? { custom: usual } : sel?.kind === "shop" ? { service: sel.id } : { cut: shownName })} className="h-[26rem] w-full" />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-white/60">{!sel ? "Recomendado n.º 1" : sel.kind === "rec" ? "Recomendado" : sel.kind === "shop" ? shop!.folder : sel.kind === "other" ? "Otro corte" : "Lo de siempre"}</p>
              <p className="truncate font-semibold">{sel?.kind === "usual" ? (usual || "Lo de siempre") : shownName}</p>
            </div>
            {chosenCut && <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-white px-2.5 text-xs font-semibold text-black"><Check className="size-3.5" /> Elegido</span>}
          </div>
        </div>

        <p className="px-1 pt-1 text-xs font-semibold uppercase tracking-wider text-sb-variant">Recomendados para su rostro</p>
        <div role="radiogroup" aria-label="Corte elegido" className="space-y-2">
          {info.cuts.map((c, i) => {
            const on = sel?.kind === "rec" && sel.name === c.name;
            return (
              <button key={c.name} type="button" role="radio" aria-checked={on} onClick={() => setPick({ kind: "rec", name: c.name })}
                className={cn("sb-card flex w-full items-center gap-3 rounded-box p-4 text-left outline-none transition-[transform,box-shadow] focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.99]", on && "ring-2 ring-sb-primary")}>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sb-low text-sm font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-sm text-sb-variant">{c.why}</span>
                </span>
                <Radio on={on} />
              </button>
            );
          })}
        </div>

        <p className="px-1 pt-3 text-xs font-semibold uppercase tracking-wider text-sb-variant">¿No le gusta ninguno?</p>
        <div className="grid grid-cols-2 gap-2">
          <Chip on={sel?.kind === "other" || sel?.kind === "shop"} onClick={() => {
            if (sel?.kind === "other" || sel?.kind === "shop") return;
            if (shopCuts.length) pickShop(shopCuts[0]);
            else setPick({ kind: "other", name: OTHER_CUTS.find((n) => !info.cuts.some((c) => c.name === n))! });
          }}>Otro corte</Chip>
          <Chip on={sel?.kind === "usual"} onClick={() => setPick({ kind: "usual" })}>Lo de siempre</Chip>
        </div>
        {sel?.kind === "shop" && (
          <div className="sb-card space-y-4 p-4">
            <p className="text-xs text-sb-variant">Tus cortes del Catálogo:</p>
            {shopGroups.map(([folder, cuts]) => (
              <div key={folder} className="space-y-2">
                <p className="text-xs font-semibold text-sb-variant">{folder}</p>
                <div className="flex flex-wrap gap-2">
                  {cuts.map((c) => (
                    <button key={c.id} type="button" aria-pressed={sel.id === c.id} onClick={() => pickShop(c)}
                      className={cn("min-h-10 rounded-full px-3.5 text-sm font-semibold transition-all active:scale-95", sel.id === c.id ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low text-sb-on")}>
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {shop?.description && <p className="text-sm text-sb-variant">{shop.description}</p>}
          </div>
        )}
        {sel?.kind === "other" && (
          <div className="sb-card space-y-3 p-4">
            <p className="text-xs text-sb-variant">Elige del catálogo de cortes:</p>
            <div className="flex flex-wrap gap-2">
              {OTHER_CUTS.filter((n) => !info.cuts.some((c) => c.name === n)).map((n) => (
                <button key={n} type="button" aria-pressed={sel.name === n} onClick={() => setPick({ kind: "other", name: n })}
                  className={cn("min-h-10 rounded-full px-3.5 text-sm font-semibold transition-all active:scale-95", sel.name === n ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low text-sb-on")}>
                  {n}
                </button>
              ))}
            </div>
            {avoidWhy && <p className="flex gap-1.5 text-xs text-sb-variant"><TriangleAlert className="size-3.5 shrink-0" /> No es lo ideal para su rostro: {avoidWhy}</p>}
          </div>
        )}
        {sel?.kind === "usual" && (
          <div className="sb-card space-y-2 p-4">
            <TextField value={usualText} onChange={setUsualText}>
              <Label>¿Cómo se lo corta siempre?</Label>
              <Input maxLength={60} placeholder="Ej. fade bajo, arriba con tijera y raya al lado" className="h-12 text-base" />
            </TextField>
            <p className="text-xs text-sb-variant">Se guarda así en el historial{consent.ai ? " y la IA lo simula en su foto" : ""}.</p>
          </div>
        )}

        <h3 className="px-1 pt-2 text-sm font-semibold">Mejor evitar</h3>
        {info.avoid.map((c) => (
          <div key={c.name} className="flex gap-3 rounded-box border border-dashed border-sb-line p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sb-low text-sb-variant">✕</span>
            <div><p className="font-semibold">{c.name}</p><p className="text-sm text-sb-variant">{c.why}</p></div>
          </div>
        ))}
      </section>

      <section className="sb-card space-y-4 p-5">
        <h3 className="text-sm font-semibold">{consent.ai ? "Tipo de cabello · lo detecta la IA" : "Cabello (lo marca el barbero)"}</h3>
        {consent.ai && <HairCard hair={ai.hair} />}
        {consent.ai && <p className="text-xs text-sb-variant">{ai.hair.status === "ok" ? "Ya quedó marcado según la IA. Solo cámbialo si se equivocó:" : "Mientras tanto, o si la IA no pudo, márcalo aquí:"}</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {HAIR_TYPES.map((t) => (
            <Chip key={t.value} on={hairType === t.value} onClick={() => setHairType(hairType === t.value ? "" : t.value)}>{t.label}</Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TRAIT_FLAGS.map((t) => (
            <Chip key={t.key} on={!!flags[t.key]} onClick={() => setFlags((f) => ({ ...f, [t.key]: !f[t.key] }))}>{t.label}</Chip>
          ))}
        </div>
        <SelectField label="Servicio del catálogo" value={serviceId} onChange={setServiceId} placeholder="Elige del catálogo (opcional)" options={services.map((s) => ({ value: s.id, label: s.name }))} />
        <TextField value={notes} onChange={setNotes}>
          <Label>Notas</Label>
          <TextArea rows={2} placeholder="Ej. prefiere no rapar los lados" className="text-base" />
        </TextField>
      </section>

      <Measures measures={measures} />

      <div className="space-y-2 pb-4">
        {saved ? (
          <p className="flex items-center justify-center gap-2 rounded-full bg-sb-low px-4 py-4 text-sm font-medium">
            <Check className="size-4" /> Guardado · se borra solo el {saved.expiresAt.toLocaleDateString("es-PE", { day: "numeric", month: "long" })}
          </p>
        ) : (
          <Button className="h-14 w-full rounded-full text-base font-semibold" isPending={pending} onPress={save}><Check className="size-5" /> Guardar en el historial</Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-14 w-full rounded-full font-semibold" isPending={exporting} onPress={exportWord}><FileDown className="size-5" /> Word</Button>
          {saved
            ? <Button variant="secondary" className="h-14 w-full rounded-full font-semibold" onPress={onNew}><ScanFace className="size-5" /> Nuevo</Button>
            : <Button variant="secondary" className="h-14 w-full rounded-full font-semibold" onPress={onRetake}><RotateCcw className="size-5" /> Repetir</Button>}
        </div>
      </div>
    </div>
  );
}

/** Foto con el contorno del rostro y las líneas que se midieron */
function FaceFigure({ capture }: { capture: Capture }) {
  const { width: w, height: h, landmarks } = capture;
  const p = (i: number) => ({ x: landmarks[i].x * w, y: landmarks[i].y * h });
  const xs = FACE_OVAL.map((i) => p(i).x), ys = FACE_OVAL.map((i) => p(i).y);
  const pad = (Math.max(...xs) - Math.min(...xs)) * 0.35;
  const box = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
  const stroke = box.w / 160;
  const line = (a: number, b: number, key: string) => <line key={key} x1={p(a).x} y1={p(a).y} x2={p(b).x} y2={p(b).y} stroke="white" strokeWidth={stroke} strokeDasharray={`${stroke * 3} ${stroke * 2}`} />;
  const dot = (i: number) => <circle key={`d${i}`} cx={p(i).x} cy={p(i).y} r={stroke * 2.2} fill="white" />;
  const ends = [LM.foreheadR, LM.foreheadL, LM.cheekR, LM.cheekL, LM.jawR, LM.jawL, LM.top, LM.chin];
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="aspect-square w-full max-w-[220px] justify-self-center overflow-hidden rounded-box bg-black/30" role="img" aria-label="Rostro con las medidas tomadas">
      <image href={capture.image} x={0} y={0} width={w} height={h} opacity={0.75} preserveAspectRatio="none" />
      <polygon points={FACE_OVAL.map((i) => `${p(i).x},${p(i).y}`).join(" ")} fill="none" stroke="white" strokeWidth={stroke * 1.4} strokeLinejoin="round" />
      {line(LM.foreheadR, LM.foreheadL, "f")}
      {line(LM.cheekR, LM.cheekL, "c")}
      {line(LM.jawR, LM.jawL, "j")}
      {line(LM.top, LM.chin, "l")}
      {ends.map(dot)}
    </svg>
  );
}

function Measures({ measures }: { measures: Record<string, number> }) {
  return (
    <details className="sb-card group p-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold">
        Medidas tomadas <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
      </summary>
      <dl className="mt-2 divide-y divide-sb-line">
        {Object.entries(measures).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-2.5 text-sm">
            <dt className="text-sb-variant">{MEASURE_LABELS[k] ?? k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/* ───────────── Historial ───────────── */

function HistoryList({ history, retentionDays, shopName }: { history: FaceAnalysisRow[]; retentionDays: number; shopName: string }) {
  // `visit` cambia en cada apertura: el detalle empieza limpio y pide un enlace nuevo de la foto.
  // Al cerrar se conserva la fila para que se vea mientras el modal vuelve a su tarjeta.
  const [detail, setDetail] = useState<{ row: FaceAnalysisRow | null; open: boolean; visit: number }>({ row: null, open: false, visit: 0 });
  const [days, setDays] = useState(retentionDays);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-4">
      <section className="sb-card p-5">
        <h3 className="text-sm font-semibold">Guardar cada análisis por</h3>
        <p className="mb-3 text-xs text-sb-variant">Al vencer se borra solo. Aplica a los análisis nuevos.</p>
        <div className="grid grid-cols-3 gap-2">
          {RETENTION_OPTIONS.map((d) => (
            <Chip key={d} on={days === d} disabled={pending} onClick={() => start(async () => { if (notify(await setFaceRetention(d))) setDays(d); })}>{d} días</Chip>
          ))}
        </div>
      </section>

      {history.length === 0 ? (
        <div className="sb-card flex flex-col items-center gap-2 p-8 text-center">
          <ScanFace className="size-8 text-sb-variant" />
          <p className="font-semibold">Aún no hay análisis</p>
          <p className="text-sm text-sb-variant">Los análisis guardados aparecen aquí hasta que vencen.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {history.map((a) => {
            const shape = a.confirmedShape as Shape;
            return (
              <li key={a.id}>
                <button type="button" onClick={() => setDetail((d) => ({ row: a, open: true, visit: d.visit + 1 }))} className="sb-card flex min-h-16 w-full items-center gap-3 rounded-full py-2.5 pl-2.5 pr-5 text-left active:scale-[0.99]">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sb-primary font-display text-xl text-sb-on-primary">{SHAPE_INFO[shape]?.label[0]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{a.clientName}</span>
                    <span className="block truncate text-xs text-sb-variant">{SHAPE_INFO[shape]?.label} · {shortDate(a.createdAt)} · vence en {daysLeft(a.expiresAt)} días</span>
                  </span>
                  <ChevronRight className="size-4 text-sb-variant" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {detail.row && <HistoryDetail key={detail.visit} open={detail.open} row={detail.row} shopName={shopName} onClose={() => setDetail((d) => ({ ...d, open: false }))} />}
    </div>
  );
}

function HistoryDetail({ open, row, shopName, onClose }: { open: boolean; row: FaceAnalysisRow; shopName: string; onClose: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const shape = row.confirmedShape as Shape;
  // Enlace firmado de 5 minutos, pedido al abrir (el bucket es privado)
  useEffect(() => {
    if (!row.hasPhoto) return;
    let alive = true;
    getFacePhotoUrl(row.id).then((r) => { if (alive && r.ok && r.data) setPhoto(r.data.url); });
    return () => { alive = false; };
  }, [row.id, row.hasPhoto]);
  const info = SHAPE_INFO[shape];
  const traits = row.traits as Record<string, string | boolean>;
  const hair = HAIR_TYPES.find((t) => t.value === traits.hairType)?.label;
  const flags = TRAIT_FLAGS.filter((t) => traits[t.key]).map((t) => t.label);

  const exportWord = async () => {
    setExporting(true);
    try {
      const image = photo ? await photoForReport(photo).catch(() => null) : null;
      await downloadReport({
      image, photoSaved: row.hasPhoto,
      shopName, clientName: row.clientName, createdAt: new Date(row.createdAt), shape: row.shape as Shape, confirmedShape: shape, confidence: row.confidence,
      scores: row.scores as Record<string, number>, measures: row.measures as Record<string, number>, traits, service: row.service, chosenCut: row.chosenCut, notes: row.notes,
      consentName: row.consentName, consentAt: new Date(row.consentAt), expiresAt: new Date(row.expiresAt),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <DetailSheet
      open={open} onOpenChange={(v) => !v && onClose()}
      title={row.clientName}
      subtitle={`${new Date(row.createdAt).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })} · vence en ${daysLeft(row.expiresAt)} días`}
      footer={
        <>
          <Button className="h-12 flex-1 rounded-full" isPending={exporting} onPress={exportWord}><FileDown className="size-4" /> Descargar Word</Button>
          <Button variant="danger-soft" className="h-12 rounded-full" isPending={pending}
            onPress={() => confirmDelete ? start(async () => { if (notify(await deleteFaceAnalysis(row.id))) onClose(); }) : setConfirmDelete(true)}>
            <Trash2 className="size-4" /> {confirmDelete ? "¿Borrar?" : "Borrar"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {row.hasPhoto && (
          <div className="mx-auto aspect-[3/4] w-40 overflow-hidden rounded-box bg-sb-low">
            {/* eslint-disable-next-line @next/next/no-img-element -- enlace firmado de R2, no pasa por el optimizador */}
            {photo && <img src={photo} alt={`Foto de ${row.clientName}`} className="size-full object-cover" />}
          </div>
        )}
        <div className="rounded-box bg-sb-low p-4">
          <p className="text-xs text-sb-variant">Forma del rostro</p>
          <p className="font-display text-4xl leading-tight">{info.label}</p>
          <p className="text-xs text-sb-variant">
            {row.shape !== row.confirmedShape ? `El sistema dijo ${SHAPE_INFO[row.shape as Shape]?.label.toLowerCase()} (${row.confidence}%); el barbero lo corrigió.` : `${row.confidence}% de confianza · confirmado`}
          </p>
        </div>
        <div>
          <p className="mb-1.5 font-semibold">Cortes recomendados</p>
          <ul className="list-inside list-decimal space-y-0.5 text-sb-variant">{info.cuts.map((c) => <li key={c.name}>{c.name}</li>)}</ul>
        </div>
        {row.chosenCut && (
          <div className="relative overflow-hidden rounded-box bg-gradient-to-b from-neutral-900 to-neutral-700 text-white">
            <CutReference cutName={row.chosenCut} className="h-72 w-full" />
            <div className="pointer-events-none absolute inset-x-0 top-0 p-4">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Corte elegido</p>
              <p className="font-semibold">{row.chosenCut}</p>
            </div>
          </div>
        )}
        {row.service && <Row k="Servicio del catálogo" v={row.service} />}
        {hair && <Row k="Tipo de pelo" v={hair} />}
        {flags.length > 0 && <Row k="Observaciones" v={flags.join(", ")} />}
        {row.notes && <Row k="Notas" v={row.notes} />}
        <Row k="Consentimiento" v={`${row.consentName}, ${new Date(row.consentAt).toLocaleDateString("es-PE")}`} />
      </div>
    </DetailSheet>
  );
}

/* ───────────── Piezas ───────────── */

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-4 border-t border-sb-line pt-2.5"><span className="text-sb-variant">{k}</span><span className="text-right font-medium">{v}</span></div>
);

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <h3 className="flex items-center gap-2.5 text-base font-semibold">
      <span className="grid size-8 place-items-center rounded-full bg-sb-primary text-sm text-sb-on-primary">{n}</span>{title}
    </h3>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors", on ? "border-sb-primary bg-sb-primary" : "border-sb-variant/40")}>
      {on && <Check className="size-3.5 text-sb-on-primary" strokeWidth={3} />}
    </span>
  );
}

function Chip({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      className={cn("h-12 rounded-full px-3 text-sm font-semibold transition-all active:scale-95 disabled:opacity-50", on ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low text-sb-on")}>
      {children}
    </button>
  );
}

/** Interruptor grande (toda la fila se toca) */
function Toggle({ checked, onChange, label, hint, strong }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; strong?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn("flex min-h-14 w-full items-center gap-3 rounded-full px-4 text-left transition-colors", checked && strong ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low")}>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2", checked ? "border-current bg-current" : "border-sb-variant/40")}>
        {checked && <Check className={cn("size-4", strong ? "text-sb-primary" : "text-sb-on-primary")} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {hint && <span className={cn("block text-xs", checked && strong ? "opacity-70" : "text-sb-variant")}>{hint}</span>}
      </span>
    </button>
  );
}

/** Lo que la IA leyó del cabello */
function HairCard({ hair }: { hair: ReturnType<typeof useFaceAi>["hair"] }) {
  if (hair.status === "loading")
    return <p className="flex items-center gap-2 rounded-box bg-sb-low p-4 text-sm text-sb-variant"><LoaderCircle className="size-4 animate-spin" /> La IA está mirando su cabello…</p>;
  if (hair.status === "error") return <p className="rounded-box bg-sb-low p-4 text-sm text-sb-variant">No se pudo leer el cabello con IA: {hair.error}. Márcalo a mano.</p>;
  if (hair.status !== "ok") return null;
  const h: HairReading = hair.data;
  const items: [string, string][] = [
    ["Grosor", h.grosor], ["Cantidad", h.densidad], ["Largo", h.largo], ["Color", h.color],
  ];
  return (
    <div className="space-y-3 rounded-box bg-sb-low p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sb-variant"><Sparkles className="size-3.5" /> Detectado por IA</p>
      <p className="font-display text-4xl leading-none">{HAIR_TYPES.find((t) => t.value === h.textura)?.label ?? h.textura}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {items.map(([k, v]) => (
          <div key={k}><dt className="text-xs text-sb-variant">{k}</dt><dd className="font-semibold first-letter:uppercase">{v}</dd></div>
        ))}
      </dl>
      {h.nota && <p className="text-sm leading-relaxed text-sb-variant">{h.nota}</p>}
    </div>
  );
}
