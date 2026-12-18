/* Modul 2 -- gambar denah Pusaka3D tanpa layar (headless) dengan rasteriser dari nol.
 *   node draw_plan.mjs --w 800 --h 600 [--plan pusaka_plan.json]
 *                      [--fill] [--skip-vertex] [--out out/plan_scratch.ppm]
 *
 * --fill         isi siluet dulu (A4: viewer membuka dengan fill tercentang,
 *                jadi pembanding ke plan_three.ppm harus memakai --fill)
 * --skip-vertex  A1 no.2: lewati Vertex Processing -> meter dibaca sebagai
 *                piksel; denah mengecil ke pojok kiri-atas. */
import { loadPlan, renderPlan, newFramebufferForPlan } from "./plan.mjs";
import { mkdirSync } from "node:fs";

const val = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--")
    ? process.argv[i + 1] : d;
};
const w = +val("--w", 800);
const h = +val("--h", 600);
const planPath = val("--plan", "pusaka_plan.json");
const fill = process.argv.includes("--fill");
const skipVertex = process.argv.includes("--skip-vertex");
const out = val("--out", skipVertex ? "out/plan_skip_vertex.ppm" : "out/plan_scratch.ppm");

mkdirSync("out", { recursive: true });
const plan = loadPlan(planPath);
const fb = newFramebufferForPlan(plan, w, h);
const segs = renderPlan(fb, plan, { fillSilhouette: fill, skipVertex });
const n = fb.writePPM(out);
console.log(`denah "${plan.name}"`);
console.log(`polyline: ${plan.polylines.length}   segmen: ${segs}   framebuffer: ${w}x${h}   ` +
  `${fill ? "siluet DIISI" : "hanya garis"}${skipVertex ? "   [Vertex Processing DILEWATI]" : ""}`);

if (skipVertex) {
  // kotak pembatas piksel yang berbeda dari latar
  const bg = fb.get(w - 1, h - 1);
  let x1 = 0, y1 = 0, lit = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = fb.get(x, y);
      if (c[0] !== bg[0] || c[1] !== bg[1] || c[2] !== bg[2]) { lit++; x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
  console.log(`seluruh denah hanya menempati piksel x 0..${x1}, y 0..${y1} ` +
    `(${((100 * (x1 + 1) * (y1 + 1)) / (w * h)).toFixed(2)}% layar, ${lit} piksel menyala) di pojok kiri-atas`);
}
console.log(`tulis ${out} (${n} byte)`);
