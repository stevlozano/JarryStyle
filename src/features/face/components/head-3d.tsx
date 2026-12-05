"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HEAD_SHAPES, type CutStyle } from "../shapes";

/**
 * Cabeza 3D realista con el corte puesto. La cabeza es un escaneo real
 * ("Infinite, 3D Head Scan" de Lee Perry-Smith, CC BY 3.0, ver public/models/head) que se
 * ajusta a la forma del rostro; el pelo es una capa 3D esculpida sobre el cráneo según el corte.
 * Se arrastra para girarla y, al cambiar de corte o de forma, el pelo crece o se recorta.
 */

const MODEL = "/models/head/";
const FADE = new THREE.Color("#5b524b");
const HAIR = new THREE.Color("#3a312b");
const BEARD = new THREE.Color("#1f1916");
const HAIR_HI = new THREE.Color("#6a5a4e");
/** Dónde está la cabeza dentro del busto escaneado (busto de alto 2): centro y alto */
const HEAD_MID = 0.375, HEAD_H = 1.25;
/** Centro y radios del cráneo en coordenadas normalizadas (alto de la cabeza = 2) */
const SKULL_C = new THREE.Vector3(0, -0.02, -0.1);
const SKULL_R = new THREE.Vector3(0.8, 1.0, 0.95);

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Head = (typeof HEAD_SHAPES)[string];

/** Grosor del pelo y si hay pelo en esa dirección del cráneo (0…1) */
function hairAt(x: number, y: number, z: number, s: CutStyle, py = 0) {
  const rxz = Math.hypot(x, z) || 1e-6;
  const c = z / rxz; // 1 = frente, −1 = nuca
  const fringe = s.fringe ?? 0;
  let beardy = 0;
  const line = 0.1 + 0.475 * c - 0.075 * c * c - fringe * 0.38 * Math.pow(Math.max(0, c), 4);
  let mask = sstep(line - 0.02, line + 0.06, y);

  const top = sstep(0.3, 0.85, y);
  const yf = line + s.fadeY * (0.85 - line);
  const side = s.hard ? (y < yf ? s.sideLow : s.sides) : mix(s.sideLow, s.sides, sstep(line, Math.max(yf, line + 0.05), y));
  let t = mix(side, s.top, top);
  const front = sstep(0.1, 0.8, z);
  t += (s.lift ?? 0) * front * sstep(0.35, 0.85, y);
  if (fringe) t = Math.max(t, s.top * 0.75 * front * sstep(line - 0.02, line + 0.2, y));
  t += (s.back ?? 0) * sstep(0.2, -0.8, z) * sstep(0.1, 0.7, y);
  if (s.hawk) t = mix(t, mix(side, t, Math.exp(-((x / 0.24) ** 2))), s.hawk * top);
  if (s.part) {
    const px = s.part * 0.5;
    const g = Math.exp(-(((x - px) / 0.035) ** 2)) * sstep(0.25, 0.6, y) * sstep(-0.3, 0.4, z);
    t *= (1 - 0.75 * g) * (1 + 0.22 * top * (x < px ? 1 : -0.5));
  }
  if (s.texture) t *= 1 + s.texture * 0.35 * Math.sin(17 * x + 3) * Math.sin(19 * y + 1) * Math.sin(23 * z + 2);

  // Barba completa con patillas, dejando libre la boca
  if (s.beard) {
    // Medidas del escaneo: labios a y≈−0.33 (dirección), mentón a −0.6; el cuello (py < −0.85) queda libre
    const mouth = 1 - Math.exp(-((x / 0.27) ** 4)) * Math.exp(-(((y + 0.345) / 0.05) ** 4)) * sstep(0.65, 0.8, z);
    // Línea de la mejilla: baja en diagonal desde la patilla hasta debajo de la nariz
    const cheek = mix(0.02, -0.25, sstep(0.25, 0.85, z));
    const lower = sstep(cheek + 0.02, cheek - 0.06, y) * sstep(-0.35, 0.05, z);
    const sideburn = sstep(0.7, 0.84, Math.abs(x)) * sstep(0.16, 0.04, y) * sstep(-0.05, 0.15, z);
    const beard = Math.max(lower, sideburn) * mouth * sstep(-0.95, -0.8, py);
    if (beard > mask) { mask = beard; t = Math.max(t * (1 - beard), 0.09 * beard); beardy = beard; }
  }
  // El borde de adelante se adelgaza (no termina en escalón) y todo a escala de la cabeza escaneada
  t *= mix(0.3, 1, sstep(line, line + 0.22, y)) * 0.72;
  return { t: Math.max(0, t), mask, beard: beardy };
}

/** Textura de mechones (relieve y variación de tono) dibujada en un canvas: no se descarga nada */
function strandTexture() {
  const S = 1024;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#b4b4b4";
  g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const a = Math.PI / 2 + (Math.random() - 0.5) * 0.9;
    const l = 10 + Math.random() * 26;
    const v = Math.round(110 + Math.random() * 145);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 0.8 + Math.random() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Ajusta un punto del escaneo a la forma del rostro (ancho de frente, pómulos y mandíbula; largo) */
function shapePoint(p: THREE.Vector3, h: Head, out: THREE.Vector3) {
  const y = p.y;
  // El escaneo ya es un rostro ovalado: se escala relativo a esa forma
  const ref = HEAD_SHAPES.oval;
  const jaw = mix(1, h.jaw / ref.jaw, sstep(-0.1, -0.75, y));
  const brow = mix(1, h.forehead / ref.forehead, sstep(0.15, 0.6, y));
  const wf = (h.width / ref.width) * (y < 0.15 ? jaw : brow);
  const lf = h.len / ref.len;
  return out.set(p.x * wf, y < 0 ? y * lf : y * mix(lf, 1, 0.5), p.z * mix(1, wf, 0.3));
}

type Built = { head: Float32Array; hair: Float32Array; col: Float32Array; strands: Float32Array; scol: Float32Array };
const C = 4; // color con transparencia: el degradado deja ver la piel

function build(base: Float32Array, normals: Float32Array, roots: Roots, head: Head, style: CutStyle | null): Built {
  const n = base.length / 3;
  const { strands, scol } = buildStrands(roots, head, style);
  const out: Built = { head: new Float32Array(n * 3), hair: new Float32Array(n * 3), col: new Float32Array(n * C), strands, scol };
  const p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.fromArray(base, i * 3);
    shapePoint(p, head, q);
    q.toArray(out.head, i * 3);
    // Dirección desde el centro del cráneo, como si fuera una esfera: con eso se ubica el pelo
    d.copy(p).sub(SKULL_C).divide(SKULL_R).normalize();
    const { t, mask, beard } = style ? hairAt(d.x, d.y, d.z, style, p.y) : { t: 0, mask: 0, beard: 0 };
    // Capa base (densidad del pelo pegado al cuero); el volumen lo dan las hebras
    const off = mask * (t * 0.45 + 0.008) - (1 - mask) * 0.03;
    out.hair[i * 3] = q.x + normals[i * 3] * off;
    out.hair[i * 3 + 1] = q.y + normals[i * 3 + 1] * off;
    out.hair[i * 3 + 2] = q.z + normals[i * 3 + 2] * off;
    const streak = 0.5 + 0.25 * Math.sin(d.x * 21 + Math.sin(d.z * 6 + d.y * 3) * 3) + 0.25 * Math.sin(d.z * 31 + d.x * 7 + Math.sin(d.y * 11) * 2);
    col.copy(HAIR).lerp(HAIR_HI, streak * 0.4 * sstep(0.04, 0.15, t));
    const solid = sstep(0.004, 0.05, t);
    col.lerp(FADE, 1 - solid);
    col.lerp(BEARD, beard);
    col.toArray(out.col, i * C);
    // Pelo rapado: sombra translúcida sobre la piel; donde no hay pelo, invisible
    out.col[i * C + 3] = mask * mix(0.55, 1, solid);
  }
  return out;
}

/* ───────────── Hebras ───────────── */

const SEGS = 6; // tramos por hebra
const LIGHT = new THREE.Vector3(0.4, 0.8, 0.5).normalize();
/** Corte "máximo" para saber en qué zonas puede llegar a haber pelo */
const ANY_HAIR: CutStyle = { top: 0.2, sides: 0.1, sideLow: 0.1, fadeY: 0, fringe: 0.6, beard: true };

type Roots = { n: number; pos: Float32Array; nrm: Float32Array; dir: Float32Array; rnd: Float32Array };

/** Números al azar repetibles (las hebras salen siempre igual) */
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reparte las raíces de las hebras sobre el cuero cabelludo y la zona de barba, parejas por área */
function sampleRoots(base: Float32Array, normals: Float32Array, index: ArrayLike<number>, count: number): Roots {
  const nv = base.length / 3;
  const d = new THREE.Vector3(), p = new THREE.Vector3();
  const can = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) {
    p.fromArray(base, i * 3);
    d.copy(p).sub(SKULL_C).divide(SKULL_R).normalize();
    can[i] = hairAt(d.x, d.y, d.z, ANY_HAIR, p.y).mask > 0.2 ? 1 : 0;
  }
  const tris: number[] = [], acc: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < index.length; i += 3) {
    const i0 = index[i], i1 = index[i + 1], i2 = index[i + 2];
    if (!(can[i0] || can[i1] || can[i2])) continue;
    a.fromArray(base, i0 * 3); b.fromArray(base, i1 * 3); c.fromArray(base, i2 * 3);
    total += b.sub(a).cross(c.sub(a)).length() / 2;
    tris.push(i);
    acc.push(total);
  }
  const rand = rng(7);
  const out: Roots = { n: count, pos: new Float32Array(count * 3), nrm: new Float32Array(count * 3), dir: new Float32Array(count * 3), rnd: new Float32Array(count * 3) };
  const nn = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (let k = 0; k < count; k++) {
    // Triángulo al azar según su área (búsqueda binaria en el acumulado)
    const x = rand() * total;
    let lo = 0, hi = acc.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (acc[m] < x) lo = m + 1; else hi = m; }
    const t = tris[lo];
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const ids = [index[t], index[t + 1], index[t + 2]];
    p.set(0, 0, 0); nn.set(0, 0, 0);
    [w, u, v].forEach((f, j) => {
      p.addScaledVector(tmp.fromArray(base, ids[j] * 3), f);
      nn.addScaledVector(tmp.fromArray(normals, ids[j] * 3), f);
    });
    nn.normalize();
    d.copy(p).sub(SKULL_C).divide(SKULL_R).normalize();
    p.toArray(out.pos, k * 3); nn.toArray(out.nrm, k * 3); d.toArray(out.dir, k * 3);
    out.rnd[k * 3] = rand(); out.rnd[k * 3 + 1] = rand(); out.rnd[k * 3 + 2] = rand();
  }
  return out;
}

/** Arma cada hebra: nace en la raíz, se levanta un poco y se peina según el corte, pegada al cráneo */
function buildStrands(roots: Roots, head: Head, style: CutStyle | null) {
  const P = SEGS + 1;
  const strands = new Float32Array(roots.n * P * 3);
  const scol = new Float32Array(roots.n * P * 3);
  const root = new THREE.Vector3(), q = new THREE.Vector3(), nrm = new THREE.Vector3(), comb = new THREE.Vector3();
  const dir = new THREE.Vector3(), pt = new THREE.Vector3(), u = new THREE.Vector3(), col = new THREE.Color();
  const R = SKULL_R.clone();
  R.x *= head.width / HEAD_SHAPES.oval.width;
  for (let i = 0; i < roots.n; i++) {
    root.fromArray(roots.pos, i * 3);
    shapePoint(root, head, q);
    nrm.fromArray(roots.nrm, i * 3);
    const dx = roots.dir[i * 3], dy = roots.dir[i * 3 + 1], dz = roots.dir[i * 3 + 2];
    const r1 = roots.rnd[i * 3], r2 = roots.rnd[i * 3 + 1], r3 = roots.rnd[i * 3 + 2];
    const h = style ? hairAt(dx, dy, dz, style, root.y) : null;
    const on = h && h.mask > 0.35 && h.t > 0.002;
    const o = i * P * 3;
    if (!on) {
      for (let k = 0; k < P; k++) q.toArray(strands, o + k * 3);
      continue;
    }
    const isBeard = h.beard > 0.5;
    const len = isBeard ? 0.035 * (0.8 + 0.4 * r1) : (0.012 + h.t * 2.6) * (0.8 + 0.4 * r1);
    const lift = isBeard ? 0.03 : h.t * 0.75;

    // Hacia dónde se peina: lados hacia abajo y atrás, arriba hacia atrás, y lo propio de cada corte
    const top = sstep(0.3, 0.85, dy);
    comb.set(0, mix(-1, -0.25, top), mix(-0.35, -1, top));
    let bend = 4;
    const s = style!;
    if (s.fringe) comb.lerp(new THREE.Vector3(0, -0.9, 0.7), sstep(0.35, 0.8, dz) * Math.min(1, s.fringe * 2));
    if (s.lift) {
      const zone = sstep(0.3, 0.9, dz) * sstep(0.35, 0.85, dy) * Math.min(1, s.lift * 3);
      comb.lerp(new THREE.Vector3(0, 0.6, -0.8), zone);
      bend = mix(bend, 1.4, zone);
    }
    if (s.part) {
      const px = s.part * 0.5;
      comb.lerp(new THREE.Vector3(dx > px ? 1 : -1, -0.4, -0.2), top * sstep(-0.3, 0.4, dz) * 0.85);
    }
    if (s.hawk) comb.lerp(new THREE.Vector3(-Math.sign(dx) * 0.8, 0.7, -0.2), s.hawk * top);
    if (isBeard) comb.set(0, -1, 0.25);
    const tex = (s.texture ?? 0) * 1.1 + 0.08;
    comb.x += (r1 - 0.5) * tex; comb.y += (r2 - 0.5) * tex; comb.z += (r3 - 0.5) * tex;
    comb.addScaledVector(nrm, -comb.dot(nrm)).normalize();

    pt.copy(q).addScaledVector(nrm, 0.002);
    const r0 = u.copy(q).sub(SKULL_C).divide(R).length();
    const shade = 0.55 + 0.45 * Math.max(0, nrm.dot(LIGHT));
    const tone = 0.6 + 0.35 * r2;
    for (let k = 0; k < P; k++) {
      if (k > 0) {
        dir.copy(nrm).lerp(comb, Math.min(1, (k / SEGS) * bend)).normalize();
        pt.addScaledVector(dir, len / SEGS);
        // No se mete en el cráneo: se mantiene a la altura que da el volumen del corte
        u.copy(pt).sub(SKULL_C).divide(R);
        const rr = u.length();
        const want = r0 + (lift * Math.min(1, (k / SEGS) * 1.6) + 0.004) / 0.9;
        if (rr < want) pt.copy(u.multiplyScalar(want / rr).multiply(R).add(SKULL_C));
      }
      pt.toArray(strands, o + k * 3);
      col.copy(isBeard ? BEARD : HAIR).lerp(HAIR_HI, (k / SEGS) * 0.55 * r3).multiplyScalar(shade * tone);
      col.toArray(scol, o + k * 3);
    }
  }
  return { strands, scol };
}

export default function Head3D({ shape, cut, className }: { shape: string; cut: CutStyle | null; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const want = useRef({ shape, cut });
  const api = useRef<{ set: (shape: string, cut: CutStyle | null) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    let disposed = false;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "pan-y";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.15, 6.3);
    camera.lookAt(0, -0.05, 0);
    scene.add(new THREE.HemisphereLight("#fff8f0", "#2e2a26", 1.1));
    const key = new THREE.DirectionalLight("#fff4e8", 2.4);
    key.position.set(2.5, 2.5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#dfe8ff", 0.6);
    fill.position.set(-3, 0.5, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight("#ffffff", 2);
    rim.position.set(-2, 3, -4);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);

    let raf = 0;
    let cleanupModel = () => {};

    (async () => {
      const tex = new THREE.TextureLoader();
      const [gltf, map, normalMap] = await Promise.all([
        new GLTFLoader().loadAsync(MODEL + "LeePerrySmith.glb"),
        tex.loadAsync(MODEL + "Map-COL.jpg"),
        tex.loadAsync(MODEL + "Infinite-Level_02_Tangent_SmoothUV.jpg"),
      ]);
      if (disposed) return;
      map.colorSpace = THREE.SRGBColorSpace;
      let src: THREE.Mesh | null = null;
      gltf.scene.traverse((o) => { if (!src && o instanceof THREE.Mesh) src = o; });
      const geo = (src as unknown as THREE.Mesh).geometry as THREE.BufferGeometry;

      // Normaliza: la cabeza (mentón a coronilla) mide 2 y queda centrada; los hombros quedan abajo
      geo.computeBoundingBox();
      const bb = geo.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -c.y, -c.z);
      const s = 2 / (bb.max.y - bb.min.y);
      geo.scale(s, s, s);
      geo.translate(0, -HEAD_MID, 0);
      geo.scale(2 / HEAD_H, 2 / HEAD_H, 2 / HEAD_H);
      geo.computeVertexNormals();
      const base = (geo.attributes.position.array as Float32Array).slice();
      const normals = (geo.attributes.normal.array as Float32Array).slice();

      const headGeo = geo.clone();
      const hairGeo = new THREE.BufferGeometry();
      hairGeo.setIndex(geo.index!.clone());
      hairGeo.setAttribute("uv", geo.attributes.uv.clone());
      hairGeo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
      hairGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array((base.length / 3) * C), C));
      const skinMat = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.62, normalScale: new THREE.Vector2(0.8, 0.8) });
      const strands = strandTexture();
      strands.colorSpace = THREE.SRGBColorSpace;
      const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, transparent: true, map: strands, bumpMap: strands, bumpScale: 3 });
      const headMesh = new THREE.Mesh(headGeo, skinMat);
      const hairMesh = new THREE.Mesh(hairGeo, hairMat);
      group.add(headMesh, hairMesh);

      // Hebras de pelo: menos en equipos modestos para que vaya fluido
      const count = (navigator.hardwareConcurrency ?? 4) <= 4 ? 14000 : 26000;
      const roots = sampleRoots(base, normals, geo.index!.array, count);
      const strandGeo = new THREE.BufferGeometry();
      const P = SEGS + 1;
      const segIdx = new Uint32Array(count * SEGS * 2);
      for (let i = 0, j = 0; i < count; i++) for (let k = 0; k < SEGS; k++) { segIdx[j++] = i * P + k; segIdx[j++] = i * P + k + 1; }
      strandGeo.setIndex(new THREE.BufferAttribute(segIdx, 1));
      strandGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * P * 3), 3));
      strandGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * P * 3), 3));
      const strandMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92 });
      const strandMesh = new THREE.LineSegments(strandGeo, strandMat);
      strandMesh.frustumCulled = false;
      group.add(strandMesh);

      let from = build(base, normals, roots, HEAD_SHAPES.oval, null);
      let to = from;
      let t0 = 0, progress = 1;
      const DURATION = 750;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const hp = headGeo.attributes.position.array as Float32Array;
      const hr = hairGeo.attributes.position.array as Float32Array;
      const hc = hairGeo.attributes.color.array as Float32Array;
      const sp = strandGeo.attributes.position.array as Float32Array;
      const sc = strandGeo.attributes.color.array as Float32Array;
      const apply = (k: number) => {
        for (let i = 0; i < hp.length; i++) {
          hp[i] = mix(from.head[i], to.head[i], k);
          hr[i] = mix(from.hair[i], to.hair[i], k);
        }
        for (let i = 0; i < hc.length; i++) hc[i] = mix(from.col[i], to.col[i], k);
        for (let i = 0; i < sp.length; i++) {
          sp[i] = mix(from.strands[i], to.strands[i], k);
          sc[i] = mix(from.scol[i], to.scol[i], k);
        }
        strandGeo.attributes.position.needsUpdate = true;
        strandGeo.attributes.color.needsUpdate = true;
        headGeo.attributes.position.needsUpdate = true;
        hairGeo.attributes.position.needsUpdate = true;
        hairGeo.attributes.color.needsUpdate = true;
        headGeo.computeVertexNormals();
        hairGeo.computeVertexNormals();
      };
      api.current = {
        set: (shape, cut) => {
          if (progress < 1) {
            // Parte de lo que se ve en este instante (las hebras ya tienen esos valores)
            from = { head: hp.slice(), hair: hr.slice(), col: hc.slice(), strands: sp.slice(), scol: sc.slice() };
          } else from = to;
          to = build(base, normals, roots, HEAD_SHAPES[shape] ?? HEAD_SHAPES.oval, cut);
          t0 = performance.now();
          progress = still ? 1 : 0;
          if (still) apply(1);
        },
      };
      apply(1);
      api.current.set(want.current.shape, want.current.cut);

      // Giro: se balancea solo y se puede arrastrar con el dedo
      let rotY = 0, velY = 0, dragging = false, lastX = 0, idleSince = performance.now();
      const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; renderer.domElement.setPointerCapture(e.pointerId); };
      const move = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        rotY += dx * 0.012;
        velY = dx * 0.012;
      };
      const up = () => { dragging = false; idleSince = performance.now(); };
      const cv = renderer.domElement;
      cv.addEventListener("pointerdown", down);
      cv.addEventListener("pointermove", move);
      cv.addEventListener("pointerup", up);
      cv.addEventListener("pointercancel", up);

      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(el);

      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (!visible) return;
        if (progress < 1) {
          progress = Math.min(1, (now - t0) / DURATION);
          apply(1 - Math.pow(1 - progress, 3));
        }
        if (!dragging) {
          velY *= 0.92;
          rotY += velY;
          // Tras soltar, vuelve a balancearse despacio para mostrar frente y perfiles
          if (!still && now - idleSince > 1800) rotY += (Math.sin(now / 1600) * 0.75 - rotY) * 0.02;
        }
        group.rotation.y = rotY;
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(loop);

      cleanupModel = () => {
        io.disconnect();
        geo.dispose(); headGeo.dispose(); hairGeo.dispose(); strandGeo.dispose(); strandMat.dispose();
        skinMat.dispose(); hairMat.dispose(); map.dispose(); normalMap.dispose(); strands.dispose();
      };
    })().catch((e) => console.error("Vista 3D:", e));

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      cleanupModel();
      api.current = null;
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    want.current = { shape, cut };
    api.current?.set(shape, cut);
  }, [shape, cut]);

  return <div ref={host} className={className} role="img" aria-label="Vista 3D del corte; arrastra para girarla" />;
}
