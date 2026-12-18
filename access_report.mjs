/* Modul 2 -- laporan A5 (aksesibilitas): dua tabel di PDF.
 *   node access_report.mjs
 * Tabel 1: ΔE minimum + pasangan terdekat + urutan luminansi, 4 kondisi.
 * Tabel 2: kontras tiap kategori vs latar gelap dan vs siluet (batas 3:1). */
import { CATEGORY_RGB, BACKGROUND_RGB, SILHOUETTE_RGB } from "./palette.mjs";
import {
  CONDITIONS, WCAG_NON_TEXT, contrastRatio, minPair, luminanceOrder,
} from "./access.mjs";

const LABEL = { normal: "sebelum (normal)", deuteranopia: "deuteranopia", protanopia: "protanopia", grayscale: "grayscale" };
const base = luminanceOrder(CATEGORY_RGB, "normal");

console.log("== A5 tabel 1: ΔE minimum antar-kategori (CIE76) ==");
console.log(`${"kondisi".padEnd(18)}${"ΔE minimum".padEnd(12)}${"pasangan terdekat".padEnd(20)}urutan luminansi`);
for (const c of CONDITIONS) {
  const { dE, pair } = minPair(CATEGORY_RGB, c);
  const kept = luminanceOrder(CATEGORY_RGB, c).join() === base.join();
  console.log(`${LABEL[c].padEnd(18)}${dE.toFixed(1).padEnd(12)}${pair.join("-").padEnd(20)}${kept ? "terjaga" : "BERUBAH"}`);
}

console.log(`\n== A5 tabel 2: kontras (batas ${WCAG_NON_TEXT}:1 untuk elemen non-teks) ==`);
console.log(`${"kategori".padEnd(10)}${"vs latar gelap".padEnd(24)}vs siluet`);
const cell = (r) => `${r.toFixed(2)}:1${r < WCAG_NON_TEXT ? " (rendah)" : ""}`;
let allBgOk = true, allSilOk = true;
for (const [k, rgb] of Object.entries(CATEGORY_RGB)) {
  const a = contrastRatio(rgb, BACKGROUND_RGB), b = contrastRatio(rgb, SILHOUETTE_RGB);
  allBgOk &&= a >= WCAG_NON_TEXT; allSilOk &&= b >= WCAG_NON_TEXT;
  console.log(`${k.padEnd(10)}${cell(a).padEnd(24)}${cell(b)}`);
}
console.log(`\nsatu latar yang memberi ${WCAG_NON_TEXT}:1 untuk kelima kategori? ` +
  `gelap=${allBgOk ? "ya" : "tidak"}  siluet=${allSilOk ? "ya" : "tidak"}`);
console.log("mitigasi: redundansi non-warna (penanda legenda + pola garis) dan fill siluet yang bisa dimatikan.");
