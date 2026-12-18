/* Modul 2 -- Fully Worked Example: persegi 6x6, garis tepi lalu diisi.
 *
 * Sudut persegi (2,2) dan (8,8), y-bawah. Dibelah sepanjang diagonal utama
 * y = x yang melewati tepat 6 pusat piksel (2.5,2.5)..(7.5,7.5) -- piksel yang
 * harus diputuskan oleh aturan top-left.
 *
 *   node draw_square.mjs --mode outline
 *   node draw_square.mjs --mode fill                 # aturan top-left AKTIF
 *   node draw_square.mjs --mode fill --no-top-left   # 6 piksel ganda
 *   node draw_square.mjs --mode fill --strict-greater # 6 retakan
 *
 * Mode fill (aturan aktif) juga mencetak baris "triangle fill" tabel A2:
 * PSNR dan max|diff| terhadap ref/square_fill_ref.ppm. */
import { Framebuffer, lineBresenham, triangle, coverage } from "./raster.mjs";
import { psnr, pixelStats } from "./metrics.mjs";
import { mkdirSync, existsSync } from "node:fs";

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? (process.argv[i + 1]?.startsWith("--") || i + 1 >= process.argv.length ? true : process.argv[i + 1]) : d;
};
const mode = arg("--mode", "fill");
const noTopLeft = process.argv.includes("--no-top-left");
const strictGreater = process.argv.includes("--strict-greater");
const W = 12, H = 12;
mkdirSync("out", { recursive: true });

const corners = [[2, 2], [8, 2], [8, 8], [2, 8]];
const T1 = [[2, 2], [8, 2], [8, 8]];
const T2 = [[2, 2], [8, 8], [2, 8]];

if (mode === "outline") {
  const fb = new Framebuffer(W, H);
  const lit = new Set();
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    for (const [x, y] of lineBresenham(a[0], a[1], b[0], b[1], fb, [255, 255, 255]))
      lit.add(`${x},${y}`);
  }
  console.log("4 segmen (atas, kanan, bawah, kiri) lewat lineBresenham()");
  console.log(`piksel menyala: ${lit.size}     tulis out/square_outline.ppm`);
  fb.writePPM("out/square_outline.ppm");
} else {
  const fb = new Framebuffer(W, H);
  const opts = { topLeft: !noTopLeft, strictGreater };
  triangle(fb, T1[0], T1[1], T1[2], [230, 120, 40], opts);
  triangle(fb, T2[0], T2[1], T2[2], [40, 130, 180], opts);
  const cov = coverage(W, H, [T1, T2], opts);
  const tag = noTopLeft ? " --no-top-left" : strictGreater ? " --strict-greater" : "";
  console.log(`2 segitiga, edge function${noTopLeft || strictGreater ? " (aturan MATI)" : " + aturan top-left"}${tag}`);
  console.log(
    `coverage: ${cov.once + cov.twice} piksel, once = ${cov.once}, twice = ${cov.twice}, gaps = ${cov.gaps}`
  );
  fb.writePPM("out/square_fill.ppm");
  console.log("tulis out/square_fill.ppm");
  if (!noTopLeft && !strictGreater && existsSync("ref/square_fill_ref.ppm")) {
    const ref = Framebuffer.readPPM("ref/square_fill_ref.ppm");
    const st = pixelStats(fb, ref), p = psnr(fb, ref);
    console.log(`vs ref/square_fill_ref.ppm: PSNR = ${p === Infinity ? "∞" : p.toFixed(1)} dB, max|diff| = ${st.maxAbs}` +
      `  -> ${st.identical === st.total ? "cocok byte-per-byte" : "BERBEDA"}`);
  }
}
