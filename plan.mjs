/* Modul 2 -- muat denah (meter, y-up) dan gambar sebagai primitif 2D.
 *
 * Pipeline (PDF A1):
 *   1. Aplikasi          : baca vertex dunia V1, V2 (meter) dari pusaka_plan.json
 *   2. Vertex Processing : makeWorldToScreen()  meter -> piksel layar (y-bawah)
 *        x_screen = (x_world - origin_x) * scale
 *        y_screen = H-1 - (y_world - origin_y) * scale
 *      (PDF menulis "height - ..." untuk ringkas; indeks baris terakhir = H-1.)
 *      Ini SATU-SATUNYA tempat pembalikan y; diuji di tests.mjs.
 *   3. Primitive Assembly + Clipping : segmen dirakit lalu dipotong ke canvas
 *   4. Rasterisasi       : lineBresenham() pada piksel raster
 */
import { readFileSync } from "node:fs";
import { Framebuffer, lineBresenhamClipped, lineBresenham, triangle, clipSegment } from "./raster.mjs";
import { CATEGORY_RGB, BACKGROUND_RGB, SILHOUETTE_RGB } from "./palette.mjs";

export { CATEGORY_RGB };

export function loadPlan(path = "pusaka_plan.json") {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** meter (y-up) -> piksel layar (y-bawah). Deterministik. */
export function makeWorldToScreen(plan, H) {
  const s = plan.scale_px_per_m;
  const [ox, oy] = plan.origin_m;
  return ([xm, ym]) => [
    Math.round((xm - ox) * s),
    Math.round(H - 1 - (ym - oy) * s),
  ];
}

/** Efek MELEWATKAN tahap 2 (PDF A1 no.2): meter dibaca langsung sebagai indeks
 *  piksel, mis. (2.5 m, 3.0 m) -> piksel (2,3). Denah mengecil ke pojok kiri-atas. */
export const skipVertexProcessing = ([xm, ym]) => [Math.floor(xm), Math.floor(ym)];

/** Semua segmen garis denah dalam piksel layar (urutan polyline dipertahankan). */
export function planSegments(plan, w2s) {
  const segs = [];
  for (const pl of plan.polylines) {
    const pts = pl.points.map(w2s);
    for (let i = 0; i + 1 < pts.length; i++) segs.push({ a: pts[i], b: pts[i + 1], category: pl.category, id: pl.id });
    if (pl.closed && pts.length > 2) segs.push({ a: pts[pts.length - 1], b: pts[0], category: pl.category, id: pl.id });
  }
  return segs;
}

/**
 * opts.fillSilhouette         : isi siluet dulu (viewer membuka dengan fill tercentang)
 * opts.skipVertexProcessing   : lewati tahap 2 -> meter dibaca sebagai piksel
 * opts.clip (default true)    : potong segmen ke canvas sebelum Bresenham
 * Mengembalikan jumlah segmen.
 */
export function renderPlan(fb, plan, { fillSilhouette = false, skipVertex = false, clip = true } = {}) {
  const w2s = skipVertex ? skipVertexProcessing : makeWorldToScreen(plan, fb.h);
  if (fillSilhouette && plan.silhouette) {
    const p = plan.silhouette.points.map(w2s);
    // fan-triangulate the (convex) footprint
    for (let i = 1; i + 1 < p.length; i++) {
      let A = p[0], B = p[i], C = p[i + 1];
      // ensure total > 0 for our convention; swap B,C if not
      const tot = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (tot < 0) [B, C] = [C, B];
      triangle(fb, A, B, C, SILHOUETTE_RGB);
    }
  }
  const segs = planSegments(plan, w2s);
  for (const { a, b, category } of segs) {
    const rgb = CATEGORY_RGB[category] || [255, 255, 255];
    (clip ? lineBresenhamClipped : lineBresenham)(a[0], a[1], b[0], b[1], fb, rgb);
  }
  return segs.length;
}

export function newFramebufferForPlan(plan, w, h) {
  return new Framebuffer(w, h, BACKGROUND_RGB);
}

export { clipSegment };
