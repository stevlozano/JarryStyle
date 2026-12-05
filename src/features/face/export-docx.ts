"use client";

import { HAIR_TYPES, MEASURE_LABELS, SHAPE_INFO, SHAPES, TRAIT_FLAGS, type Shape } from "./shapes";

export type ReportData = {
  shopName: string;
  clientName: string;
  createdAt: Date;
  shape: Shape;
  confirmedShape: Shape;
  confidence: number;
  scores: Record<string, number>;
  measures: Record<string, number>;
  traits: Record<string, string | boolean>;
  service: string | null;
  /** Corte que el barbero eligió entre los recomendados */
  chosenCut?: string | null;
  notes: string | null;
  consentName: string;
  consentAt: Date;
  expiresAt: Date | null;
  /** Foto y firma en memoria: solo existen en el análisis recién hecho */
  image?: { dataUrl: string; width: number; height: number } | null;
  signature?: string | null;
  /** true si el cliente aceptó guardar la foto en el historial */
  photoSaved?: boolean;
};

const fmt = (d: Date) => d.toLocaleString("es-PE", { dateStyle: "long", timeStyle: "short" });
const bytes = async (dataUrl: string) => new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());

/** Arma el .docx en el navegador (no pasa por el servidor) y lo descarga */
/** Descarga una foto (enlace firmado de R2) y la deja lista para el informe */
export async function photoForReport(url: string) {
  const blob = await (await fetch(url)).blob();
  const dataUrl = await new Promise<string>((ok, ko) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = ko; f.readAsDataURL(blob); });
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  return { dataUrl, width: img.naturalWidth, height: img.naturalHeight };
}

export async function downloadReport(r: ReportData) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, BorderStyle } = d;

  const info = SHAPE_INFO[r.confirmedShape];
  const h = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 } });
  const p = (text: string, opts: { bold?: boolean; color?: string; size?: number } = {}) =>
    new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text, ...opts })] });
  const kv = (k: string, v: string) => new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: `${k}: `, bold: true }), new TextRun(v)] });
  const none = { style: BorderStyle.SINGLE, size: 4, color: "DDDDDD" };
  const table = (rows: [string, string][]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
      rows: rows.map(([a, b], i) =>
        new TableRow({
          children: [a, b].map((t, j) =>
            new TableCell({
              width: { size: j ? 30 : 70, type: WidthType.PERCENTAGE },
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [new Paragraph({ children: [new TextRun({ text: t, bold: i === 0 })] })],
            }),
          ),
        }),
      ),
    });

  const photo: InstanceType<typeof Paragraph>[] = [];
  if (r.image) {
    const w = 240, hgt = Math.round((r.image.height / r.image.width) * w);
    photo.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: "jpg", data: await bytes(r.image.dataUrl), transformation: { width: w, height: hgt } })] }));
  }
  const sign: InstanceType<typeof Paragraph>[] = [];
  if (r.signature) sign.push(new Paragraph({ children: [new ImageRun({ type: "png", data: await bytes(r.signature), transformation: { width: 200, height: 80 } })] }));

  const hair = HAIR_TYPES.find((t) => t.value === r.traits.hairType)?.label;
  const flags = TRAIT_FLAGS.filter((t) => r.traits[t.key]).map((t) => t.label);
  const corrected = r.confirmedShape !== r.shape;

  const doc = new Document({
    creator: r.shopName,
    title: `Análisis de rostro — ${r.clientName}`,
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [
      {
        children: [
          new Paragraph({ children: [new TextRun({ text: r.shopName.toUpperCase(), bold: true, size: 20, color: "666666" })] }),
          new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: "Análisis de rostro y corte recomendado" })] }),
          kv("Cliente", r.clientName),
          kv("Fecha", fmt(r.createdAt)),
          ...photo,
          h(`Forma del rostro: ${info.label}`),
          p(corrected
            ? `El sistema calculó ${SHAPE_INFO[r.shape].label.toLowerCase()} (${r.confidence}% de confianza) y el barbero lo corrigió a ${info.label.toLowerCase()}.`
            : `Confianza del sistema: ${r.confidence}%. Confirmado por el barbero.`),
          p(info.summary),
          h("Cortes recomendados"),
          ...info.cuts.flatMap((c) => [p(c.name, { bold: true }), p(c.why, { color: "555555" })]),
          h("Mejor evitar"),
          ...info.avoid.flatMap((c) => [p(c.name, { bold: true }), p(c.why, { color: "555555" })]),
          ...(r.chosenCut || r.service ? [h("Corte elegido"), ...(r.chosenCut ? [p(r.chosenCut, { bold: true }), ...(info.cuts.find((c) => c.name === r.chosenCut) ? [p(info.cuts.find((c) => c.name === r.chosenCut)!.why, { color: "555555" })] : [])] : []), ...(r.service ? [kv("Servicio del catálogo", r.service)] : [])] : []),
          h("Medidas del rostro"),
          table([["Medida", "Valor"], ...Object.entries(r.measures).map(([k, v]) => [MEASURE_LABELS[k] ?? k, String(v)] as [string, string])]),
          h("Coincidencia con cada forma"),
          table([["Forma", "%"], ...SHAPES.map((s) => [SHAPE_INFO[s].label, `${r.scores[s] ?? 0}%`] as [string, string])]),
          ...(hair || flags.length ? [h("Cabello"), ...(hair ? [kv("Tipo de pelo", hair)] : []), ...(flags.length ? [kv("Observaciones", flags.join(", "))] : [])] : []),
          ...(r.notes ? [h("Notas del barbero"), p(r.notes)] : []),
          h("Consentimiento"),
          p(`${r.consentName} autorizó el análisis el ${fmt(r.consentAt)}. No se identificó a la persona. ${r.photoSaved ? "Aceptó guardar su foto en un almacenamiento privado, junto con" : "No se guardó su foto; solo se guardaron"} las medidas y la forma del rostro${r.expiresAt ? `, hasta el ${r.expiresAt.toLocaleDateString("es-PE", { dateStyle: "long" })}` : ""}.`, { size: 20, color: "555555" }),
          ...sign,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `analisis-${r.clientName.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${r.createdAt.toLocaleDateString("en-CA", { timeZone: "America/Lima" })}.docx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
