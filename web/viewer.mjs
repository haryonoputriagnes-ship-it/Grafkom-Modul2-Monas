/* Modul 2 -- sisi pustaka: denah Pusaka3D dengan Three.js.
 *
 * Menggambar pusaka_plan.json YANG SAMA dengan raster.mjs (headless), pada
 * ukuran piksel yang SAMA, agar
 *   node compare_table.mjs
 * dapat membandingkan out/plan_scratch.ppm (draw_plan.mjs --fill) dengan
 * ekspor browser ini.
 *
 * Tahap pipeline yang tetap menjadi tanggung jawab kita walau memakai pustaka:
 * winding vertex, UKURAN canvas + pixelRatio, ruang warna clear color, dan
 * konvensi setengah piksel pada garis (LINE_OFFSET).
 *
 * Parameter URL (A4, uji hipotesis penyebab selisih):
 *   ?offset=0.5   (c) tambahkan 0.5 ke koordinat GARIS: from-scratch menganggap
 *                 piksel (x,y) berpusat di (x+0.5,y+0.5), GL menganggap koordinat
 *                 bulat sebagai SUDUT piksel. Siluet tidak digeser: segitiga
 *                 from-scratch sudah memakai koordinat kontinu yang sama.
 *   ?aa=0         (a) matikan MSAA (antialias:false) untuk mengisolasi efeknya.
 */
import * as THREE from "three";
import {
  CATEGORY_RGB, BACKGROUND_RGB, SILHOUETTE_RGB, CATEGORY_MARKER, CATEGORY_DASH, rgbToHex,
} from "../palette.mjs";
import { contrastRatio, WCAG_NON_TEXT } from "../access.mjs";

const W = 800, H = 600;
const $ = (id) => document.getElementById(id);
const canvas = $("c");

const params = new URLSearchParams(location.search);
const LINE_OFFSET = params.get("offset") === "0.5" ? 0.5 : 0;   // A4 (c)
const MSAA = params.get("aa") !== "0";                          // A4 (a)

// --- samakan dengan raster.mjs: tanpa skala retina, ukuran eksplisit ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: MSAA, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(rgbToHex(BACKGROUND_RGB), 1);

// kamera ortografik di ruang PIKSEL, y-bawah agar cocok dengan framebuffer
const camera = new THREE.OrthographicCamera(0, W, 0, H, -10, 10);
const scene = new THREE.Scene();

let plan, world2screen, group;

// identik dengan plan.mjs makeWorldToScreen (rumus PDF A1):
//   x = (xw - ox) * s ;  y = H-1 - (yw - oy) * s
function makeWorldToScreen(p) {
  const s = p.scale_px_per_m, [ox, oy] = p.origin_m;
  return ([xm, ym]) => [Math.round((xm - ox) * s), Math.round(H - 1 - (ym - oy) * s)];
}

/** semua segmen garis (piksel layar), per kategori; polyline tertutup ditutup. */
function collectSegments() {
  const out = [];
  for (const pl of plan.polylines) {
    const pts = pl.points.map(world2screen);
    for (let i = 0; i + 1 < pts.length; i++) out.push({ a: pts[i], b: pts[i + 1], category: pl.category });
    if (pl.closed && pts.length > 2) out.push({ a: pts[pts.length - 1], b: pts[0], category: pl.category });
  }
  return out;
}

const V = ([x, y]) => new THREE.Vector3(x + LINE_OFFSET, y + LINE_OFFSET, 1);
const hex = (cat) => rgbToHex(CATEGORY_RGB[cat] ?? [255, 255, 255]);

function build() {
  if (group) {
    scene.remove(group);
    group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
  group = new THREE.Group();
  const fill = $("fill").checked, pattern = $("pattern").checked, merge = $("merge").checked;

  if (fill && plan.silhouette) {
    const shape = new THREE.Shape();
    plan.silhouette.points.map(world2screen).forEach(([x, y], i) => {
      i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
    });
    // DoubleSide: kamera y-bawah membalik winding; tanpa ini siluet bisa ter-cull.
    const mat = new THREE.MeshBasicMaterial({ color: rgbToHex(SILHOUETTE_RGB), side: THREE.DoubleSide });
    group.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), mat));
  }

  const segs = collectSegments();
  if (pattern) {
    // redundansi non-warna: satu LineSegments + LineDashedMaterial per kategori (5 draw call)
    for (const cat of Object.keys(CATEGORY_RGB)) {
      const pts = [];
      for (const s of segs) if (s.category === cat) pts.push(V(s.a), V(s.b));
      if (!pts.length) continue;
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const d = CATEGORY_DASH[cat];
      const mat = d
        ? new THREE.LineDashedMaterial({ color: hex(cat), dashSize: d[0], gapSize: d[1] })
        : new THREE.LineBasicMaterial({ color: hex(cat) });
      const line = new THREE.LineSegments(geo, mat);
      if (d) line.computeLineDistances();
      group.add(line);
    }
  } else if (merge) {
    // SATU LineSegments + warna per-vertex => 1 draw call untuk seluruh garis
    const pts = [], colors = [];
    for (const s of segs) {
      const c = new THREE.Color(hex(s.category));   // sRGB -> ruang kerja linear (benar)
      pts.push(V(s.a), V(s.b));
      colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true })));
  } else {
    // cara naif: satu THREE.Line per polyline => satu draw call per polyline
    for (const pl of plan.polylines) {
      const pts = pl.points.map(world2screen).map(V);
      if (pl.closed) pts.push(pts[0].clone());
      group.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: hex(pl.category) })));
    }
  }
  scene.add(group);
  renderer.render(scene, camera);
  const nLine = group.children.filter((o) => o.isLine).length;
  const nMesh = group.children.length - nLine;
  const what = pattern ? `${nLine} LineSegments (per kategori)`
    : merge ? "1 LineSegments (digabung)" : `${nLine} Line (satu per polyline)`;
  $("calls").textContent = `${renderer.info.render.calls} = ${nMesh ? "1 siluet + " : ""}${what}`;
}

// ---------------------------------------------------------------- legenda (A5)
function buildLegend() {
  const rows = $("rows");
  rows.innerHTML = "";
  const cell = (r) => `<td class="num${r < WCAG_NON_TEXT ? " low" : ""}">${r.toFixed(2)}:1${r < WCAG_NON_TEXT ? " (rendah)" : ""}</td>`;
  for (const [cat, rgb] of Object.entries(CATEGORY_RGB)) {
    const d = CATEGORY_DASH[cat];
    const css = `rgb(${rgb.join(",")})`;
    const svg = `<svg class="pat" width="56" height="14" viewBox="0 0 56 14" aria-hidden="true">` +
      `<line x1="0" y1="7" x2="56" y2="7" stroke="${css}" stroke-width="3"${d ? ` stroke-dasharray="${d[0]} ${d[1]}"` : ""}/></svg>`;
    const tr = document.createElement("tr");
    tr.innerHTML =
      `<td><span class="swatch" style="background:${css}"></span> ` +
      `<span class="marker">${CATEGORY_MARKER[cat]}</span> ${cat}</td>` +
      `<td>${svg}</td>` +
      cell(contrastRatio(rgb, BACKGROUND_RGB)) + cell(contrastRatio(rgb, SILHOUETTE_RGB));
    rows.appendChild(tr);
  }
}

// ------------------------------------------------- ekspor PPM (untuk compare_table.mjs)
function exportPPM() {
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // gl.readPixels bottom-up; balik ke top-down dan buang alpha
  const body = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const src = ((H - 1 - y) * W + x) * 4, dst = (y * W + x) * 3;
      body[dst] = px[src]; body[dst + 1] = px[src + 1]; body[dst + 2] = px[src + 2];
    }
  const header = new TextEncoder().encode(`P6\n${W} ${H}\n255\n`);
  const blob = new Blob([header, body], { type: "application/octet-stream" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  // nama berkas yang dicari compare_table.mjs: plan_three_offset0.ppm / plan_three_offset0.5.ppm
  a.download = `plan_three_offset${LINE_OFFSET}${MSAA ? "" : "_noaa"}.ppm`;
  a.click();
}

function applySim() {
  const v = document.querySelector('input[name="sim"]:checked').value;
  for (const c of ["deuteranopia", "protanopia", "grayscale"]) document.body.classList.toggle(`sim-${c}`, v === c);
}

function reloadWith(k, v) {
  const p = new URLSearchParams(location.search);
  p.set(k, v);
  location.search = p.toString();
}

// ---------------------------------------------------------------- mulai
$("offset").value = String(LINE_OFFSET);
$("aa").value = MSAA ? "1" : "0";
$("i-offset").textContent = `${LINE_OFFSET} px (hanya garis)`;
$("i-aa").textContent = MSAA ? "aktif (MSAA)" : "mati";
$("i-three").textContent = `r${THREE.REVISION}`;
$("i-ua").textContent = navigator.userAgent;
buildLegend();

const PLAN_URL = "../myplan.json";
fetch(PLAN_URL)
  .then((r) => r.json())
  .then((p) => {
    plan = p;
    world2screen = makeWorldToScreen(plan);
    build();
    for (const id of ["fill", "pattern", "merge"]) $(id).addEventListener("change", build);
    for (const r of document.querySelectorAll('input[name="sim"]')) r.addEventListener("change", applySim);
    $("offset").addEventListener("change", (e) => reloadWith("offset", e.target.value));
    $("aa").addEventListener("change", (e) => reloadWith("aa", e.target.value));
    $("export").addEventListener("click", exportPPM);
  })
  .catch((err) => {
    $("view").insertAdjacentHTML(
      "beforeend",
      `<p class="err">Tidak dapat memuat ${PLAN_URL}: ${err}. Sajikan dari root repo, mis. <code>npx serve .</code>, lalu buka <code>/web/</code>.</p>`
    );
  });
