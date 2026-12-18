/* Modul 2 -- A4: forward (rasterisasi polyline) vs backward (tiap piksel uji
 * jarak ke tiap segmen) pada zoom 1x dan 10x.
 *
 * Tugas "keputusan dibela dengan prediksi": tulis prediksi urutan Anda DULU
 * (Lab 3), baru jalankan ini dan rekonsiliasi. ms absolut bergantung mesin;
 * RASIO dan ARAH-nya yang menjadi hasil. Bagian 1 (model biaya) bersifat
 * analitis -- angkanya sama di semua mesin.
 *
 *   node bench.mjs [--w 800 --h 600 --iters 20]
 */
import { loadPlan } from "./plan.mjs";
import { Framebuffer, lineBresenham, lineBresenhamClipped } from "./raster.mjs";
import { segmentsAtZoom, forwardSteps, backwardTests, crossoverZoom } from "./costmodel.mjs";

const val = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 && process.argv[i + 1] ? +process.argv[i + 1] : d;
};
const W = val("--w", 800), H = val("--h", 600), ITERS = val("--iters", 20);
const plan = loadPlan("pusaka_plan.json");
const fmt = (n) => n.toLocaleString("id-ID");
const ZOOMS = [1, 10];

// ---------------------------------------------------------------- 1. model
const n = segmentsAtZoom(plan, W, H, 1).length;
const back = backwardTests(W, H, n);
console.log(`== 1. prediksi: model biaya (hitungan mesin)  segmen=${n}  canvas ${W}x${H} ==`);
console.log(`${"zoom".padEnd(7)}${"langkah Bresenham".padEnd(20)}${"di layar".padEnd(12)}uji jarak backward`);
const steps1x = forwardSteps(segmentsAtZoom(plan, W, H, 1), W, H).steps;
for (const z of ZOOMS) {
  const f = forwardSteps(segmentsAtZoom(plan, W, H, z), W, H);
  console.log(`${(z + "x").padEnd(7)}${fmt(f.steps).padEnd(20)}${fmt(f.onScreen).padEnd(12)}${fmt(back)}`);
}

console.log("\npernyataan keterbatasan:");
console.log(` - zoom ekstrem TANPA clipping: langkah forward naik linear (~${fmt(steps1x)} x zoom) sedangkan`);
console.log(`   backward tetap ${fmt(back)}; keduanya sama pada zoom ~${fmt(Math.round(crossoverZoom(steps1x, W, H, n) / 100) * 100)}x.`);
console.log(`   Dengan clipping, forward dibatasi piksel di layar -> batas ini hilang.`);
console.log(" - efek per-piksel (garis tebal berdasar jarak, SDF, glow): backward adalah bentuk alamiahnya;");
console.log("   forward harus menggambar footprint tiap segmen.");
console.log(" - target GPU: backward cocok (fragment shader, tiap piksel paralel); di CPU serial ia mahal.");
const BIG = 10000;
console.log(` - jumlah segmen besar: pada ${fmt(BIG)} segmen backward = ${(backwardTests(W, H, BIG) / 1e9).toFixed(1)} miliar uji jarak`);
console.log("   per frame (tidak interaktif); forward tetap linear di panjang garis. Three.js dengan satu");
console.log(`   THREE.Line per polyline => ${fmt(BIG)} draw call; solusinya menggabung ke satu LineSegments.`);

// ---------------------------------------------------------------- 2. waktu
const forward = (fb, segs) => {
  for (const [a, b] of segs) lineBresenhamClipped(a[0] | 0, a[1] | 0, b[0] | 0, b[1] | 0, fb, [255, 255, 255]);
};
const forwardNoClip = (fb, segs) => {
  for (const [a, b] of segs) lineBresenham(a[0] | 0, a[1] | 0, b[0] | 0, b[1] | 0, fb, [255, 255, 255]);
};

const backward = (fb, segs) => {
  // tiap piksel menyala bila berjarak <= 0.75 px dari suatu segmen
  for (let y = 0; y < fb.h; y++)
    for (let x = 0; x < fb.w; x++) {
      const px = x + 0.5, py = y + 0.5;
      for (const [a, b] of segs) {
        const vx = b[0] - a[0], vy = b[1] - a[1];
        const wx = px - a[0], wy = py - a[1];
        const L2 = vx * vx + vy * vy || 1e-9;
        let t = (wx * vx + wy * vy) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = wx - t * vx, dy = wy - t * vy;
        if (dx * dx + dy * dy <= 0.5625) { fb.set(x, y, [255, 255, 255]); break; }
      }
    }
};

function time(fn, segs) {
  for (let i = 0; i < 5; i++) fn(new Framebuffer(W, H), segs); // pemanasan JIT (agar urutan ukur tidak berpengaruh)
  const t0 = performance.now();
  for (let i = 0; i < ITERS; i++) fn(new Framebuffer(W, H), segs);
  return (performance.now() - t0) / ITERS;
}

console.log(`\n== 2. pengukuran waktu (iters ${ITERS}) ==`);
console.log(`${"zoom".padEnd(7)}${"forward+clip (ms)".padEnd(20)}${"forward tanpa clip".padEnd(20)}${"backward (ms)".padEnd(16)}rasio (bwd/fwd)`);
for (const zoom of ZOOMS) {
  const segs = segmentsAtZoom(plan, W, H, zoom);
  const f = time(forward, segs), fn_ = time(forwardNoClip, segs), b = time(backward, segs);
  console.log(`${(zoom + "x").padEnd(7)}${f.toFixed(3).padEnd(20)}${fn_.toFixed(3).padEnd(20)}${b.toFixed(3).padEnd(16)}${(b / f).toFixed(1)}x`);
}
console.log("\nTafsirkan: biaya forward mengikuti panjang garis (piksel tergambar);");
console.log("biaya backward mengikuti piksel x segmen dan ~datar terhadap zoom.");
