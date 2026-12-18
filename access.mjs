/* Modul 2 -- metrik aksesibilitas (A5), dari nol, tanpa dependensi.
 *   contrastRatio  : rasio kontras WCAG (ambang 3:1 untuk elemen non-teks)
 *   deltaE76       : jarak warna CIE76 di ruang CIELAB (D65)
 *   simulate       : simulasi deuteranopia / protanopia / grayscale
 *   minPair        : pasangan kategori paling mirip (ΔE minimum)
 *   luminanceOrder : urutan kategori menurut luminansi relatif
 *
 * Simulasi CVD memakai matriks yang SAMA dengan filter SVG di web/index.html
 * dan diterapkan di ruang linear-RGB (default feColorMatrix = linearRGB).
 * Grayscale = luminansi relatif Y -> sRGB abu-abu (tanpa pembulatan 8-bit). */

export const WCAG_NON_TEXT = 3;

const DEUTERANOPIA = [[0.625, 0.375, 0], [0.700, 0.300, 0], [0, 0.300, 0.700]];
const PROTANOPIA   = [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]];

export const toLinear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const toSrgb = (v) => {
  v = Math.max(0, Math.min(1, v));
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
};

export const luminance = ([r, g, b]) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

export function contrastRatio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function toLab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const X = 0.4124 * r + 0.3576 * g + 0.1805 * b;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = 0.0193 * r + 0.1192 * g + 0.9505 * b;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(X / 0.95047), fy = f(Y), fz = f(Z / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE76(a, b) {
  const la = toLab(a), lb = toLab(b);
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]);
}

export const CONDITIONS = ["normal", "deuteranopia", "protanopia", "grayscale"];

export function simulate(cond, rgb) {
  if (cond === "normal") return rgb.slice();
  if (cond === "grayscale") { const y = toSrgb(luminance(rgb)); return [y, y, y]; }
  const M = cond === "deuteranopia" ? DEUTERANOPIA : cond === "protanopia" ? PROTANOPIA : null;
  if (!M) throw new Error(`kondisi tidak dikenal: ${cond}`);
  const l = rgb.map(toLinear);
  return M.map((row) => toSrgb(row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
}

/** pasangan kategori dengan ΔE terkecil di bawah kondisi `cond` */
export function minPair(palette, cond) {
  const names = Object.keys(palette);
  let best = { dE: Infinity, pair: null };
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const dE = deltaE76(simulate(cond, palette[names[i]]), simulate(cond, palette[names[j]]));
      if (dE < best.dE) best = { dE, pair: [names[i], names[j]] };
    }
  return best;
}

/** kategori diurutkan dari gelap ke terang menurut luminansi setelah simulasi */
export function luminanceOrder(palette, cond) {
  return Object.keys(palette)
    .map((k) => [k, luminance(simulate(cond, palette[k]).map((v) => Math.round(Math.max(0, Math.min(255, v)))))])
    .sort((a, b) => a[1] - b[1])
    .map(([k]) => k);
}
