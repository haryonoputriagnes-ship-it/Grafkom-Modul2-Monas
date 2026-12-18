/* Modul 2 -- palet tunggal (A5). Modul murni, TANPA import node:*, sehingga
 * dipakai bersama oleh sisi from-scratch (plan.mjs, tests) dan oleh viewer
 * Three.js di browser (web/viewer.mjs). Satu sumber = tidak bisa melenceng. */

// viridis 5 langkah: luminansi berubah monoton -> aman untuk CVD & grayscale (Modul 1)
export const CATEGORY_RGB = {
  wall:   [68, 1, 84],
  cella:  [59, 82, 139],
  stair:  [33, 145, 140],
  shrine: [94, 201, 98],
  axis:   [253, 231, 37],
};

export const BACKGROUND_RGB = [18, 18, 22];    // latar gelap canvas
export const SILHOUETTE_RGB = [230, 236, 245]; // isi siluet (fill)

// redundansi NON-warna (A5): penanda di legenda + pola garis [panjang garis, celah] dalam px
// (null = solid). LineDashedMaterial hanya mendukung satu pasangan garis/celah.
export const CATEGORY_MARKER = { wall: "■", cella: "◆", stair: "▲", shrine: "●", axis: "‖" };
export const CATEGORY_DASH = {
  wall:   null,       // solid
  cella:  [10, 5],    // garis sedang
  stair:  [1.5, 3],   // titik-titik
  shrine: [4, 4],     // garis pendek
  axis:   [24, 6],    // garis sangat panjang
};

export const rgbToHex = (c) => c.reduce((h, v) => (h << 8) | v, 0);
