/* Modul 2 -- model biaya forward vs backward (PDF A4, "hitungan mesin").
 * Dipakai bersama oleh bench.mjs (cetak prediksi) dan tests.mjs (kunci angka).
 *
 *   forward  : rasterisasi segmen -> biaya = jumlah langkah Bresenham
 *              (naik linear terhadap panjang garis x zoom)
 *   backward : tiap piksel uji jarak ke tiap segmen
 *              -> biaya = W x H x jumlah segmen (datar terhadap zoom)
 */
import { makeWorldToScreen, planSegments } from "./plan.mjs";
import { lineBresenham } from "./raster.mjs";

/** segmen layar pada zoom tertentu (zoom terhadap pusat layar) */
export function segmentsAtZoom(plan, W, H, zoom) {
  const w2s = makeWorldToScreen(plan, H);
  const z = ([x, y]) => [(x - W / 2) * zoom + W / 2, (y - H / 2) * zoom + H / 2];
  return planSegments(plan, w2s).map(({ a, b }) => [z(a), z(b)]);
}

/** langkah Bresenham total, dan berapa di antaranya jatuh di dalam canvas */
export function forwardSteps(segs, W, H) {
  let steps = 0, onScreen = 0;
  for (const [a, b] of segs)
    for (const [x, y] of lineBresenham(a[0] | 0, a[1] | 0, b[0] | 0, b[1] | 0)) {
      steps++;
      if (x >= 0 && y >= 0 && x < W && y < H) onScreen++;
    }
  return { steps, onScreen };
}

export const backwardTests = (W, H, nSeg) => W * H * nSeg;

/** zoom tempat forward tanpa clipping menyamai backward (langkah ~ linear di zoom) */
export const crossoverZoom = (steps1x, W, H, nSeg) => backwardTests(W, H, nSeg) / steps1x;
