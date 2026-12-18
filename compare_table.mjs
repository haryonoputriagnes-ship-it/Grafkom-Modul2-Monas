/* Modul 2 -- A4: isi tabel perbandingan "pustaka vs from-scratch".
 *   node compare_table.mjs [--three0 plan_three_offset0.ppm]
 *                          [--three05 plan_three_offset0.5.ppm]
 *
 * Pembanding from-scratch = draw_plan.mjs --fill (viewer membuka dengan fill
 * tercentang). Baris Three.js membutuhkan ekspor dari browser (tombol
 * "Export PPM" di web/ untuk LINE_OFFSET 0 dan 0.5); bila berkasnya belum ada,
 * barisnya ditandai [isi] dan TIDAK PERNAH diisi dengan angka karangan.
 * Baris ketiga selalu dihitung: skala pembanding (outline vs fill). */
import { Framebuffer } from "./raster.mjs";
import { loadPlan, renderPlan, newFramebufferForPlan } from "./plan.mjs";
import { compareStats } from "./metrics.mjs";
import { existsSync, mkdirSync } from "node:fs";

const val = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const W = 800, H = 600;
const plan = loadPlan("pusaka_plan.json");
mkdirSync("out", { recursive: true });

const scratchFill = newFramebufferForPlan(plan, W, H);
renderPlan(scratchFill, plan, { fillSilhouette: true });
const scratchOutline = newFramebufferForPlan(plan, W, H);
renderPlan(scratchOutline, plan, { fillSilhouette: false });

function diffImage(a, b, path, scale = 6) {
  const D = new Framebuffer(a.w, a.h);
  for (let i = 0; i < D.data.length; i++) D.data[i] = Math.min(255, Math.abs(a.data[i] - b.data[i]) * scale);
  D.writePPM(path);
}

const rows = [
  { label: "scratch vs three.js, LINE_OFFSET = 0", file: val("--three0", "plan_three_offset0.ppm"), diff: "out/diff_three_offset0.ppm" },
  { label: "scratch vs three.js, LINE_OFFSET = 0.5", file: val("--three05", "plan_three_offset0.5.ppm"), diff: "out/diff_three_offset0.5.ppm" },
];

const cols = ["perbandingan", "% identik", "PSNR", "SSIM", "max|diff|"];
const out = [];
for (const r of rows) {
  if (!existsSync(r.file)) { out.push([r.label, "[isi]", "[isi]", "[isi]", "[isi]", `(belum ada ${r.file})`]); continue; }
  const T = Framebuffer.readPPM(r.file);
  if (T.w !== W || T.h !== H) { out.push([r.label, "[isi]", "[isi]", "[isi]", "[isi]", `(ukuran ${T.w}x${T.h} != ${W}x${H})`]); continue; }
  const st = compareStats(scratchFill, T);
  diffImage(scratchFill, T, r.diff);
  out.push([r.label, `${st.percent.toFixed(2)}%`, st.psnr === Infinity ? "inf" : `${st.psnr.toFixed(1)} dB`, st.ssim.toFixed(3), String(st.maxAbs), `-> ${r.diff}`]);
}
const sc = compareStats(scratchOutline, scratchFill);
diffImage(scratchOutline, scratchFill, "out/diff_fill_vs_outline.ppm");
out.push(["(skala pembanding) scratch outline vs scratch fill", `${sc.percent.toFixed(2)}%`, `${sc.psnr.toFixed(1)} dB`, sc.ssim.toFixed(3), String(sc.maxAbs), "-> out/diff_fill_vs_outline.ppm"]);

const w0 = Math.max(...out.map((r) => r[0].length), cols[0].length);
console.log(`${cols[0].padEnd(w0)}  ${cols[1].padEnd(10)}${cols[2].padEnd(10)}${cols[3].padEnd(8)}${cols[4]}`);
for (const r of out) console.log(`${r[0].padEnd(w0)}  ${r[1].padEnd(10)}${r[2].padEnd(10)}${r[3].padEnd(8)}${r[4].padEnd(10)}${r[5]}`);
console.log("\n[isi] = ekspor dulu dari browser (web/), lalu jalankan ulang.");
console.log("Sertakan out/diff_*.ppm dan jelaskan piksel yang tidak cocok. Kandidat penjelasan:");
console.log("  (a) anti-aliasing MSAA di tepi (antialias:true)   -> uji dengan ?aa=0");
console.log("  (b) aturan rasterisasi garis GL berbeda dari Bresenham");
console.log("  (c) offset setengah piksel: piksel (x,y) berpusat di (x+0.5,y+0.5), GL menganggap");
console.log("      koordinat bulat sebagai sudut piksel -> ukur PSNR dengan LINE_OFFSET 0 dan 0.5");
