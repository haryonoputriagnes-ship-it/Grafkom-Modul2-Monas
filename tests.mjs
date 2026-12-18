/* Modul 2 -- jalankan semua pemeriksaan from-scratch. `npm test` / `node tests.mjs`.
 * Exit 0 bila semua lulus. Mencakup invarian yang bisa dicek tangan (Contoh
 * E1-E5), watertight (aturan top-left), kecocokan raster referensi, dan
 * setiap angka pada analisis PDF A1-A5 (diberi label [A1]..[A5]). */
import {
  Framebuffer, lineDDA, lineBresenham, lineBresenhamClipped, clipSegment, edge, edgeWeights,
  triangle, barycentric, coverage,
} from "./raster.mjs";
import {
  makeWorldToScreen, loadPlan, renderPlan, newFramebufferForPlan, skipVertexProcessing,
} from "./plan.mjs";
import { pixelStats, psnr, compareStats } from "./metrics.mjs";
import { segmentsAtZoom, forwardSteps, backwardTests, crossoverZoom } from "./costmodel.mjs";
import { CATEGORY_RGB, BACKGROUND_RGB, SILHOUETTE_RGB } from "./palette.mjs";
import { contrastRatio, minPair, luminanceOrder, WCAG_NON_TEXT } from "./access.mjs";
import { existsSync, mkdirSync } from "node:fs";

let pass = 0, fail = 0;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function check(name, fn) {
  try { fn(); console.log("OK   " + name); pass++; }
  catch (e) { console.log("FAIL " + name + "\n     " + e.message); fail++; }
}
const assert = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };

const RUNLINE = [[2, 1], [3, 2], [4, 2], [5, 3], [6, 3], [7, 4], [8, 4], [9, 5]];

check("E2 -- lineDDA (2,1)->(9,5) gives the 8-pixel staircase", () => {
  assert(eq(lineDDA(2, 1, 9, 5), RUNLINE), "DDA pixel list mismatch");
});

check("E3 -- lineBresenham (2,1)->(9,5) matches DDA, integers only", () => {
  assert(eq(lineBresenham(2, 1, 9, 5), RUNLINE), "Bresenham pixel list mismatch");
});

check("lines -- all 8 octants: the reflected segment has the same length", () => {
  const base = lineBresenham(0, 0, 9, 4).length; // 10
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]])
    for (const [a, b] of [[9, 4], [4, 9]]) {
      const n = lineBresenham(0, 0, sx * a, sy * b).length;
      assert(n === Math.max(a, b) + 1, `octant ${sx},${sy},${a},${b}: ${n}`);
    }
  assert(base === 10, "baseline length");
});

check("E4 -- edge-function signs for A(1,1) B(6,2) C(3,7)", () => {
  const A = [1, 1], B = [6, 2], C = [3, 7];
  const total = edge(A[0], A[1], B[0], B[1], C[0], C[1]);
  assert(total === 28, `total ${total} != 28`);
  const E = (P) => [
    edge(A[0], A[1], B[0], B[1], P[0], P[1]),
    edge(B[0], B[1], C[0], C[1], P[0], P[1]),
    edge(C[0], C[1], A[0], A[1], P[0], P[1]),
  ];
  assert(eq(E([3, 3]), [8, 12, 8]), "P1 (3,3) edge values");
  assert(E([5, 5]).some((v) => v < 0), "P2 (5,5) should be outside");
  assert(E([1, 4]).some((v) => v < 0), "P3 (1,4) should be outside");
  assert(E([3, 3]).every((v) => v >= 0), "P1 (3,3) should be inside");
});

check("E5 -- barycentric interpolation 10/20/40 at (.5,.25,.25) = 20", () => {
  const A = [0, 0], B = [4, 0], C = [0, 4];
  // point with barycentric (0.5, 0.25, 0.25): P = .5A + .25B + .25C = (1,1)
  const [la, lb, lc] = barycentric(A, B, C, [1, 1]);
  assert(Math.abs(la + lb + lc - 1) < 1e-12, "weights sum to 1");
  assert(Math.abs(la - 0.5) < 1e-12 && Math.abs(lb - 0.25) < 1e-12 && Math.abs(lc - 0.25) < 1e-12,
    `weights ${la},${lb},${lc}`);
  const v = la * 10 + lb * 20 + lc * 40;
  assert(Math.abs(v - 20) < 1e-12, `interp ${v} != 20`);
});

check("top-left rule -- 6x6 square split on y=x: every pixel covered once", () => {
  const T1 = [[2, 2], [8, 2], [8, 8]], T2 = [[2, 2], [8, 8], [2, 8]];
  const c = coverage(12, 12, [T1, T2], { topLeft: true });
  assert(c.once === 36 && c.twice === 0 && c.gaps === 0,
    `once=${c.once} twice=${c.twice} gaps=${c.gaps}`);
});

check("no top-left rule -- same square shows the seam (>=0: doubles; >0: gaps)", () => {
  const T1 = [[2, 2], [8, 2], [8, 8]], T2 = [[2, 2], [8, 8], [2, 8]];
  const dbl = coverage(12, 12, [T1, T2], { topLeft: false });
  const crk = coverage(12, 12, [T1, T2], { topLeft: false, strictGreater: true });
  assert(dbl.twice === 6 && dbl.gaps === 0, `>=0: twice=${dbl.twice} gaps=${dbl.gaps}`);
  assert(crk.twice === 0 && crk.gaps === 6, `>0: twice=${crk.twice} gaps=${crk.gaps}`);
});

check("E1 -- sample-centre: a 2x2 rect at (1,1) lights exactly (1,1),(2,1),(1,2),(2,2)", () => {
  const fb = new Framebuffer(6, 6);
  // fill x in [1,3), y in [1,3) by centre rule
  const lit = [];
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 6; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      if (cx >= 1 && cx < 3 && cy >= 1 && cy < 3) { fb.set(x, y, [255, 255, 255]); lit.push([x, y]); }
    }
  assert(eq(lit, [[1, 1], [2, 1], [1, 2], [2, 2]]), `lit ${JSON.stringify(lit)}`);
});

check("plan -- worldToScreen flips y once and is invertible on a known point", () => {
  const plan = loadPlan("pusaka_plan.json");
  const H = 600;
  const w2s = makeWorldToScreen(plan, H);
  const s = plan.scale_px_per_m, [ox, oy] = plan.origin_m;
  const p = w2s([0, 0]);
  assert(p[0] === Math.round(-ox * s), `x ${p[0]}`);
  assert(p[1] === Math.round(H - 1 + oy * s), `y ${p[1]}`);
  // moving +y in world moves UP on screen (smaller y)
  assert(w2s([0, 5])[1] < w2s([0, 0])[1], "y not flipped");
});

// ------------------------------------------------------------------ A1
check("[A1] worldToScreen = rumus PDF: x=(xw-ox)*s, y=H-1-(yw-oy)*s", () => {
  const plan = loadPlan("pusaka_plan.json");
  const s = plan.scale_px_per_m, [ox, oy] = plan.origin_m, H = 600;
  const w2s = makeWorldToScreen(plan, H);
  for (const [xw, yw] of [[0, 0], [24, 24], [12, 3.5], [10.5, 6]]) {
    const [x, y] = w2s([xw, yw]);
    assert(x === Math.round((xw - ox) * s) && y === Math.round(H - 1 - (yw - oy) * s), `(${xw},${yw}) -> (${x},${y})`);
  }
  assert(eq(w2s([24, 24]), [550, 49]), "pojok kanan-atas denah (24,24) m");
});

check("[A1] melewatkan Vertex Processing: (2.5 m, 3.0 m) -> piksel (2,3); denah 24x24 px di pojok", () => {
  const plan = loadPlan("pusaka_plan.json");
  assert(eq(skipVertexProcessing([2.5, 3.0]), [2, 3]), "meter dibaca sebagai piksel");
  const fb = newFramebufferForPlan(plan, 800, 600);
  renderPlan(fb, plan, { skipVertex: true });
  let maxX = 0, maxY = 0;
  for (let y = 0; y < 600; y++) for (let x = 0; x < 800; x++) {
    const c = fb.get(x, y);
    if (c[0] !== BACKGROUND_RGB[0] || c[1] !== BACKGROUND_RGB[1] || c[2] !== BACKGROUND_RGB[2]) { maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  }
  assert(maxX <= 24 && maxY <= 24, `denah keluar dari pojok: ${maxX},${maxY}`);
});

check("[A1] clipSegment: di dalam utuh, di luar dibuang, sebagian dipotong tepat di tepi", () => {
  assert(eq(clipSegment(10, 10, 50, 40, 0, 0, 799, 599), [10, 10, 50, 40]), "segmen di dalam harus utuh");
  assert(clipSegment(-50, -10, -5, 700, 0, 0, 799, 599) === null, "segmen di luar harus dibuang");
  const c = clipSegment(-100, 300, 900, 300, 0, 0, 799, 599);
  assert(eq(c, [0, 300, 799, 300]), `horizontal: ${JSON.stringify(c)}`);
  const d = clipSegment(-100, -100, 900, 900, 0, 0, 799, 599);
  assert(eq(d, [0, 0, 599, 599]) , `diagonal: ${JSON.stringify(d)}`);
});

check("[A1] lineBresenhamClipped: identik bila sudah di dalam; semua piksel di dalam bila terpotong", () => {
  const fb1 = new Framebuffer(100, 80), fb2 = new Framebuffer(100, 80);
  for (const [a, b, c, d] of [[3, 4, 90, 70], [90, 10, 5, 60], [0, 0, 99, 79]]) {
    lineBresenham(a, b, c, d, fb1, [255, 255, 255]); lineBresenhamClipped(a, b, c, d, fb2, [255, 255, 255]);
  }
  assert(pixelStats(fb1, fb2).identical === 100 * 80, "garis di dalam harus identik");
  const pts = lineBresenhamClipped(-500, 40, 600, 40, new Framebuffer(100, 80));
  assert(pts.length === 100 && pts.every(([x, y]) => x >= 0 && x < 100 && y === 40), `terpotong: ${pts.length} piksel`);
  assert(lineBresenhamClipped(-50, -50, -10, -5, new Framebuffer(100, 80)).length === 0, "di luar = 0 langkah");
});

check("[A1] renderPlan dengan clipping == tanpa clipping pada zoom 1x (byte-identik)", () => {
  const plan = loadPlan("pusaka_plan.json");
  const a = newFramebufferForPlan(plan, 800, 600), b = newFramebufferForPlan(plan, 800, 600);
  renderPlan(a, plan, { fillSilhouette: true, clip: true });
  renderPlan(b, plan, { fillSilhouette: true, clip: false });
  const st = pixelStats(a, b);
  assert(st.identical === st.total, `identik ${st.identical}/${st.total}`);
});

// ------------------------------------------------------------------ A2
check("[A2] edge function manual di pusat piksel (3.5,3.5): E=(10,8,10) -> wA=8, wB=9, wC=10 -> di dalam", () => {
  const A = [1, 1], B = [6, 2], C = [3, 7];
  assert(edge(A[0], A[1], B[0], B[1], C[0], C[1]) === 28, "E(AB)(C) = 28 > 0");
  const w = edgeWeights(A, B, C, 3.5, 3.5);
  assert(w.raw.eAB === 10 && w.raw.eBC === 8 && w.raw.eCA === 10, `E mentah ${JSON.stringify(w.raw)}`);
  assert(w.bias.bAB === 0 && w.bias.bBC === 0 && w.bias.bCA === -1, `bias ${JSON.stringify(w.bias)}`);
  assert(w.wA === 8 && w.wB === 9 && w.wC === 10, `w = ${w.wA},${w.wB},${w.wC}`);
  const fb = new Framebuffer(10, 10);
  triangle(fb, A, B, C, [255, 255, 255]);
  assert(eq(fb.get(3, 3), [255, 255, 255]), "triangle() harus menyalakan piksel (3,3)");
});

check("[A2] triangle fill vs ref: PSNR = inf dB, max|diff| = 0 (byte-per-byte)", () => {
  const fb = new Framebuffer(12, 12);
  triangle(fb, [2, 2], [8, 2], [8, 8], [230, 120, 40]);
  triangle(fb, [2, 2], [8, 8], [2, 8], [40, 130, 180]);
  const ref = Framebuffer.readPPM("ref/square_fill_ref.ppm");
  assert(psnr(fb, ref) === Infinity && pixelStats(fb, ref).maxAbs === 0, "harus identik");
});

// ------------------------------------------------------------------ A3
check("[A3] total coverage: E>=0 -> 36 (30 sekali + 6 ganda); E>0 -> 30 (6 celah); top-left -> 36 sekali", () => {
  const T1 = [[2, 2], [8, 2], [8, 8]], T2 = [[2, 2], [8, 8], [2, 8]];
  const a = coverage(12, 12, [T1, T2], { topLeft: false });
  const b = coverage(12, 12, [T1, T2], { topLeft: false, strictGreater: true });
  const c = coverage(12, 12, [T1, T2], { topLeft: true });
  assert(a.once + a.twice === 36 && a.once === 30 && a.twice === 6, `E>=0: ${a.once}+${a.twice}`);
  assert(b.once + b.twice === 30 && b.gaps === 6, `E>0: ${b.once}+${b.twice}, celah ${b.gaps}`);
  assert(c.once === 36 && c.twice === 0 && c.gaps === 0, `top-left: ${c.once}/${c.twice}/${c.gaps}`);
});

// ------------------------------------------------------------------ A4
check("[A4] model biaya: 37 segmen; langkah 6.285 / 62.517 (di layar 1.400); backward 17.760.000; silang ~2.800x", () => {
  const plan = loadPlan("pusaka_plan.json"), W = 800, H = 600;
  const s1 = segmentsAtZoom(plan, W, H, 1), s10 = segmentsAtZoom(plan, W, H, 10);
  assert(s1.length === 37, `segmen ${s1.length}`);
  const f1 = forwardSteps(s1, W, H), f10 = forwardSteps(s10, W, H);
  assert(f1.steps === 6285 && f1.onScreen === 6285, `1x ${f1.steps}/${f1.onScreen}`);
  assert(f10.steps === 62517 && f10.onScreen === 1400, `10x ${f10.steps}/${f10.onScreen}`);
  assert(backwardTests(W, H, 37) === 17760000, "uji jarak backward");
  assert(Math.round(crossoverZoom(f1.steps, W, H, 37) / 100) * 100 === 2800, "zoom silang");
  assert(backwardTests(W, H, 10000) === 4.8e9, "10.000 segmen = 4,8 miliar");
});

check("[A4] skala pembanding: scratch outline vs scratch fill = 42.98%, 3.8 dB, SSIM 0.003, max|diff| 223", () => {
  const plan = loadPlan("pusaka_plan.json");
  const o = newFramebufferForPlan(plan, 800, 600), f = newFramebufferForPlan(plan, 800, 600);
  renderPlan(o, plan, { fillSilhouette: false }); renderPlan(f, plan, { fillSilhouette: true });
  const st = compareStats(o, f);
  assert(st.percent.toFixed(2) === "42.98", `% ${st.percent.toFixed(2)}`);
  assert(st.psnr.toFixed(1) === "3.8", `PSNR ${st.psnr.toFixed(1)}`);
  assert(st.ssim.toFixed(3) === "0.003", `SSIM ${st.ssim.toFixed(3)}`);
  assert(st.maxAbs === 223, `max ${st.maxAbs}`);
});

// ------------------------------------------------------------------ A5
check("[A5] ΔE minimum: normal 37.7 wall-cella; deut 9.6 & prot 18.0 cella-stair; gray 17.9 shrine-axis", () => {
  const exp = { normal: [37.7, "wall-cella"], deuteranopia: [9.6, "cella-stair"], protanopia: [18.0, "cella-stair"], grayscale: [17.9, "shrine-axis"] };
  for (const [c, [dE, pair]] of Object.entries(exp)) {
    const m = minPair(CATEGORY_RGB, c);
    assert(m.dE.toFixed(1) === dE.toFixed(1) && m.pair.join("-") === pair, `${c}: ${m.dE.toFixed(1)} ${m.pair.join("-")}`);
  }
});

check("[A5] urutan luminansi terjaga di keempat kondisi", () => {
  const base = luminanceOrder(CATEGORY_RGB, "normal").join();
  assert(base === "wall,cella,stair,shrine,axis", `urutan dasar ${base}`);
  for (const c of ["deuteranopia", "protanopia", "grayscale"])
    assert(luminanceOrder(CATEGORY_RGB, c).join() === base, `${c} mengubah urutan`);
});

check("[A5] kontras: tabel PDF; tidak ada satu latar yang memberi 3:1 untuk kelima kategori", () => {
  const exp = { wall: [1.23, 12.83], cella: [2.46, 6.39], stair: [4.89, 3.22], shrine: [8.90, 1.77], axis: [14.80, 1.06] };
  for (const [k, [bg, sil]] of Object.entries(exp)) {
    const a = contrastRatio(CATEGORY_RGB[k], BACKGROUND_RGB).toFixed(2), b = contrastRatio(CATEGORY_RGB[k], SILHOUETTE_RGB).toFixed(2);
    assert(a === bg.toFixed(2) && b === sil.toFixed(2), `${k}: ${a} / ${b}`);
  }
  const ok = (bgc) => Object.values(CATEGORY_RGB).every((c) => contrastRatio(c, bgc) >= WCAG_NON_TEXT);
  assert(!ok(BACKGROUND_RGB) && !ok(SILHOUETTE_RGB), "salah satu latar ternyata cukup");
});


check("reference raster -- draw_square fill is byte-identical to ref/square_fill_ref.ppm", () => {
  if (!existsSync("ref/square_fill_ref.ppm")) {
    console.log("     (ref missing -- generating it now; commit ref/ after first run)");
    mkdirSync("ref", { recursive: true });
    const g = new Framebuffer(12, 12);
    triangle(g, [2, 2], [8, 2], [8, 8], [230, 120, 40]);
    triangle(g, [2, 2], [8, 8], [2, 8], [40, 130, 180]);
    g.writePPM("ref/square_fill_ref.ppm");
  }
  const fb = new Framebuffer(12, 12);
  triangle(fb, [2, 2], [8, 2], [8, 8], [230, 120, 40]);
  triangle(fb, [2, 2], [8, 8], [2, 8], [40, 130, 180]);
  const ref = Framebuffer.readPPM("ref/square_fill_ref.ppm");
  const st = pixelStats(fb, ref);
  assert(st.identical === st.total && st.maxAbs === 0,
    `identical ${st.identical}/${st.total}, max|diff| ${st.maxAbs}`);
});

console.log(`\n${fail === 0 ? "SEMUA PEMERIKSAAN LULUS" : fail + " PEMERIKSAAN GAGAL"}  (${pass} ok, ${fail} gagal)`);
process.exit(fail === 0 ? 0 : 1);
