"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { HEAD_SHAPES, type CutStyle } from "../shapes";

/**
 * Cabeza 3D estilo maqueta (arcilla) con el corte puesto. No es foto-realista: sirve para que el
 * cliente vea el volumen, el degradado y el flequillo de cada corte. Se arrastra para girarla y,
 * al cambiar de corte o de forma de rostro, el pelo "crece" o se recorta con una transición.
 */

const SEG_W = 128, SEG_H = 96;
const SKIN = new THREE.Color("#d8cec3");
const FADE = new THREE.Color("#8d857d");
const HAIR = new THREE.Color("#2e2926");
const HAIR_HI = new THREE.Color("#5a514a");
const BALD: CutStyle = { top: 0, sides: 0, sideLow: 0, fadeY: 0 };

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Head = (typeof HEAD_SHAPES)[string];

/** Punto de la cabeza para una dirección de la esfera unidad */
function headPoint(x: number, y: number, z: number, h: Head, out: THREE.Vector3) {
  // La mandíbula se angosta desde la mitad de la cara; el mentón se aplana un poco (no termina en punta)
  const wf = y < 0 ? mix(1, mix(1, h.jaw, 0.85), sstep(-0.15, -0.9, y)) : mix(1, h.forehead, sstep(0.25, 0.8, y));
  const zf = (z < 0 ? 1.1 : 0.98) * (y < 0 ? mix(1, 0.88, sstep(-0.1, -1, y)) : 1);
  const yy = y < -0.7 ? -0.7 + (y + 0.7) * 0.6 : y;
  return out.set(x * h.width * wf * (y < -0.7 ? 1.12 : 1), yy * h.len, z * zf);
}

/** Grosor del pelo y si hay pelo en esa dirección (0…1) */
function hairAt(x: number, y: number, z: number, s: CutStyle) {
  const rxz = Math.hypot(x, z) || 1e-6;
  const c = z / rxz; // 1 = frente, −1 = nuca
  const fringe = s.fringe ?? 0;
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
    const mouth = Math.abs(x) < 0.3 && y > -0.48 && y < -0.37 && z > 0.6 ? 0 : 1;
    const lower = sstep(-0.18, -0.34, y) * sstep(-0.2, 0.2, z);
    const sideburn = sstep(0.72, 0.86, Math.abs(x)) * sstep(0.14, 0.02, y) * sstep(-0.05, 0.15, z);
    const beard = Math.max(lower, sideburn) * mouth;
    if (beard > mask) { mask = beard; t = Math.max(t * (1 - beard), 0.05); }
  }
  return { t: Math.max(0, t), mask };
}

/** Posiciones y colores de la cabeza y del pelo para una forma y un corte */
function build(base: Float32Array, head: Head, style: CutStyle) {
  const n = base.length / 3;
  const headPos = new Float32Array(n * 3);
  const hairPos = new Float32Array(n * 3);
  const hairCol = new Float32Array(n * 3);
  const p = new THREE.Vector3(), dir = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
    headPoint(x, y, z, head, p);
    headPos.set([p.x, p.y, p.z], i * 3);
    dir.copy(p).normalize();
    const { t, mask } = hairAt(x, y, z, style);
    const off = mask * (t + 0.012) - (1 - mask) * 0.04;
    hairPos.set([p.x + dir.x * off, p.y + dir.y * off, p.z + dir.z * off], i * 3);
    // Mechones: vetas más claras que siguen la dirección del peinado
    const streak = 0.5 + 0.25 * Math.sin(x * 21 + Math.sin(z * 6 + y * 3) * 3) + 0.25 * Math.sin(z * 31 + x * 7 + Math.sin(y * 11) * 2);
    col.copy(HAIR).lerp(HAIR_HI, streak * 0.35 * sstep(0.04, 0.15, t));
    col.lerp(FADE, 1 - sstep(0.004, 0.05, t));
    hairCol.set([col.r, col.g, col.b], i * 3);
  }
  return { headPos, hairPos, hairCol };
}

export default function Head3D({ shape, cut, className }: { shape: string; cut: CutStyle | null; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ set: (shape: string, cut: CutStyle | null) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "pan-y";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 0.35, 6.2);
    camera.lookAt(0, -0.05, 0);
    scene.add(new THREE.HemisphereLight("#ffffff", "#3a3530", 1.4));
    const key = new THREE.DirectionalLight("#ffffff", 2.6);
    key.position.set(2.5, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#ffffff", 1.6);
    rim.position.set(-3, 2, -3);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);
    const sphere = new THREE.SphereGeometry(1, SEG_W, SEG_H);
    const base = (sphere.attributes.position.array as Float32Array).slice();
    const headGeo = sphere.clone();
    const hairGeo = sphere.clone();
    hairGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(base.length), 3));
    const skinMat = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    group.add(new THREE.Mesh(headGeo, skinMat), new THREE.Mesh(hairGeo, hairMat));

    // Rasgos simples: nariz, orejas, cuello y una sombra suave para los ojos
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), skinMat);
    nose.scale.set(0.75, 1.3, 0.9);
    const earGeo = new THREE.SphereGeometry(0.17, 20, 16);
    const earL = new THREE.Mesh(earGeo, skinMat), earR = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.45, 1.2, 0.8); earR.scale.copy(earL.scale);
    const eyeMat = new THREE.MeshStandardMaterial({ color: "#6f675f", roughness: 0.9 });
    const eyeGeo = new THREE.SphereGeometry(0.075, 16, 12);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat), eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.scale.set(1.4, 0.75, 0.45); eyeR.scale.copy(eyeL.scale);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.8, 32), skinMat);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshStandardMaterial({ color: "#3b3936", roughness: 0.9 }));
    shoulders.scale.set(1.55, 0.55, 0.75);
    const browGeo = new THREE.CapsuleGeometry(0.035, 0.2, 4, 8);
    const browL = new THREE.Mesh(browGeo, hairMat), browR = new THREE.Mesh(browGeo, hairMat);
    browL.rotation.z = Math.PI / 2 - 0.12; browR.rotation.z = Math.PI / 2 + 0.12;
    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.2, 4, 8), eyeMat);
    mouth.rotation.z = Math.PI / 2;
    group.add(nose, earL, earR, eyeL, eyeR, neck, shoulders, browL, browR, mouth);

    // Estado de la transición entre cortes
    let from = build(base, HEAD_SHAPES.oval, BALD);
    let to = from;
    let t0 = 0;
    const DURATION = 750;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const headArr = headGeo.attributes.position.array as Float32Array;
    const hairArr = hairGeo.attributes.position.array as Float32Array;
    const colArr = hairGeo.attributes.color.array as Float32Array;
    let shapeNow = HEAD_SHAPES.oval;

    const placeFeatures = (h: Head) => {
      nose.position.set(0, -0.08 * h.len, 0.97);
      earL.position.set(-h.width * 0.97, -0.05 * h.len, -0.05);
      earR.position.set(h.width * 0.97, -0.05 * h.len, -0.05);
      eyeL.position.set(-0.3 * h.width, 0.12 * h.len, 0.86);
      eyeR.position.set(0.3 * h.width, 0.12 * h.len, 0.86);
      neck.position.set(0, -h.len * 0.78 - 0.3, -0.18);
      shoulders.position.set(0, -h.len * 0.78 - 0.95, -0.2);
      browL.position.set(-0.3 * h.width, 0.27 * h.len, 0.9);
      browR.position.set(0.3 * h.width, 0.27 * h.len, 0.9);
      mouth.position.set(0, -0.42 * h.len, 0.86);
    };

    const apply = (k: number) => {
      for (let i = 0; i < headArr.length; i++) {
        headArr[i] = mix(from.headPos[i], to.headPos[i], k);
        hairArr[i] = mix(from.hairPos[i], to.hairPos[i], k);
        colArr[i] = mix(from.hairCol[i], to.hairCol[i], k);
      }
      headGeo.attributes.position.needsUpdate = true;
      hairGeo.attributes.position.needsUpdate = true;
      hairGeo.attributes.color.needsUpdate = true;
      headGeo.computeVertexNormals();
      hairGeo.computeVertexNormals();
    };

    let progress = 1;
    api.current = {
      set: (shape, cut) => {
        // La transición parte de lo que se ve ahora
        if (progress < 1) {
          const k = 1 - Math.pow(1 - progress, 3);
          from = {
            headPos: from.headPos.map((v, i) => mix(v, to.headPos[i], k)),
            hairPos: from.hairPos.map((v, i) => mix(v, to.hairPos[i], k)),
            hairCol: from.hairCol.map((v, i) => mix(v, to.hairCol[i], k)),
          };
        } else from = to;
        shapeNow = HEAD_SHAPES[shape] ?? HEAD_SHAPES.oval;
        placeFeatures(shapeNow);
        to = build(base, shapeNow, cut ?? BALD);
        t0 = performance.now();
        progress = still ? 1 : 0;
        if (still) apply(1);
      },
    };
    placeFeatures(shapeNow);
    apply(1);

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
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);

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

    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);

    let raf = 0;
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
        if (!still && now - idleSince > 1800) {
          const target = Math.sin(now / 1600) * 0.75;
          rotY += (target - rotY) * 0.02;
        }
      }
      group.rotation.y = rotY;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      api.current = null;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      sphere.dispose();
      skinMat.dispose(); hairMat.dispose(); eyeMat.dispose(); (shoulders.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    api.current?.set(shape, cut);
  }, [shape, cut]);

  return <div ref={host} className={className} role="img" aria-label="Vista 3D del corte; arrastra para girarla" />;
}
