/* Modul 2 -- DIAGNOSIS DAN PERBAIKAN (A3): retakan / gambar-ganda di shared edge.
 *
 * Artefak bug: sebuah quad digambar sebagai dua segitiga TANPA aturan top-left.
 * Tugas Lab 2 -- dari piksel hasil render saja, sebelum membaca perbaikannya:
 *   1. tunjukkan piksel mana yang tergambar dua kali (atau hilang), hitung;
 *   2. nyatakan penyebabnya;
 *   3. ganti ke aturan top-left;
 *   4. buktikan 0 ganda dan 0 celah.
 *
 *   node triangle_gap_bug.mjs            # menjalankan ketiga mode, mencetak bukti
 */
import { Framebuffer, triangle, coverage } from "./raster.mjs";
import { mkdirSync } from "node:fs";

mkdirSync("out", { recursive: true });

// kotak 6x6 + diagonal yang sama dengan Fully Worked Example
const T1 = [[2, 2], [8, 2], [8, 8]];
const T2 = [[2, 2], [8, 8], [2, 8]];
const W = 12, H = 12;

function run(label, opts) {
  const fb = new Framebuffer(W, H);
  triangle(fb, T1[0], T1[1], T1[2], [230, 120, 40], opts);
  triangle(fb, T2[0], T2[1], T2[2], [40, 130, 180], opts);
  const cov = coverage(W, H, [T1, T2], opts);
  const total = cov.once + cov.twice;   // piksel yang tergambar >= 1 kali
  console.log(
    `${label.padEnd(26)} once=${String(cov.once).padEnd(3)} twice=${cov.twice}  gaps=${cov.gaps}  total coverage=${total}`
  );
  return { fb, cov };
}

// citra coverage: merah = ganda, abu = sekali, hitam = nol; hijau = celah (di dalam union tapi 0x)
function coverageImage(cov, path, tris) {
  const img = new Framebuffer(W, H);
  const union = new Uint8Array(W * H);
  for (const [A, B, C] of tris)
    triangle({ w: W, h: H }, A, B, C, null, { topLeft: false, onFragment: (x, y) => { union[y * W + x] = 1; } });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = cov.counts[y * W + x];
      img.set(x, y, c >= 2 ? [220, 30, 30] : c === 1 ? [120, 120, 120] : union[y * W + x] ? [30, 200, 60] : [0, 0, 0]);
    }
  img.writePPM(path);
}

console.log("== bukti: dua segitiga menutup quad 6x6 sepanjang y = x ==");
const buggy = run("E >= 0 (tanpa aturan)", { topLeft: false });
const cracks = run("E > 0  (tanpa aturan)", { topLeft: false, strictGreater: true });
const fixed = run("aturan top-left", { topLeft: true });

coverageImage(buggy.cov, "out/gap_coverage_buggy.ppm", [T1, T2]);
coverageImage(cracks.cov, "out/gap_coverage_strict.ppm", [T1, T2]);
fixed.fb.writePPM("out/gap_fixed.ppm");

console.log("\nakar masalah: dua segitiga berbagi shared edge pada diagonal y = x; piksel yang");
console.log("              pusat sampelnya tepat di perbatasan (E = 0) diperebutkan keduanya.");
console.log(`  E >= 0 : ${buggy.cov.twice} piksel diagonal digambar OLEH KEDUA segitiga (double-draw);`);
console.log(`           total coverage = ${buggy.cov.once + buggy.cov.twice} -> celah transparan buatan bila memakai blending.`);
console.log(`  E >  0 : ${cracks.cov.gaps} piksel diagonal DITOLAK kedua segitiga (retakan/celah);`);
console.log(`           total coverage = ${cracks.cov.once + cracks.cov.twice}.`);
console.log("perbaikan   : aturan top-left -- bias 0 untuk edge top/left (dy>0, atau dy=0 && dx<0),");
console.log("              bias -1 untuk edge right/bottom; tiap piksel di-edge diklaim tepat sekali.");
console.log(`bukti       : aturan top-left -> once=${fixed.cov.once}, twice=${fixed.cov.twice}, gaps=${fixed.cov.gaps}`);
console.log("tulis out/gap_coverage_buggy.ppm (merah = ganda), out/gap_coverage_strict.ppm (hijau = celah), out/gap_fixed.ppm");
if (!(fixed.cov.once === 36 && fixed.cov.twice === 0 && fixed.cov.gaps === 0))
  throw new Error("aturan top-left tidak menghasilkan fill yang rapat (watertight)");
