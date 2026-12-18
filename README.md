# Modul 2 -- Rendering Pipeline & Primitif 2D (repo referensi)

Mata kuliah: *Grafika Komputer* (`25MP7716G030`), S1 Informatika semester 5.
Repo ini adalah pasangan kode untuk **Analisis Modul 2 grafkom** (A1-A5): setiap
angka dan klaim pada lembar analisis punya satu skrip atau satu tes yang
mereproduksinya.

**Aturan:** rasteriser from-scratch (`raster.mjs`) adalah **JavaScript biasa,
dijalankan dengan Node** -- tanpa framework, tanpa `<canvas>`. Framebuffer-nya
`Uint8ClampedArray`; fungsi yang sama dapat menggambar ke `<canvas>` lewat
`ctx.putImageData`. Sisi **pustaka** (`web/`) memakai Three.js dan menjadi
deliverable GitHub Pages.

**Konvensi** (dinyatakan sekali di `raster.mjs`, tidak pernah dicampur): `y` ke
BAWAH; piksel `(x,y)` adalah sampel titik di `(x+0.5, y+0.5)`; titik segitiga
diberikan sehingga total `edge(A,B,C) > 0`; "di dalam" = ketiga edge function
`>= 0`, dan aturan top-left memutuskan kasus tepat-di-tepi.

## Mulai cepat

```bash
cd Module2
node tests.mjs                      # -> SEMUA PEMERIKSAAN LULUS (23 ok)
node pipeline.mjs                   # A1: telusuri satu segmen melewati tiap tahap
node draw_plan.mjs --skip-vertex    # A1: efek melewatkan Vertex Processing
node draw_square.mjs --mode fill    # A2: Fully Worked Example + PSNR vs referensi
node triangle_gap_bug.mjs           # A3: shared-edge ganda/retak + perbaikan
node draw_plan.mjs --w 800 --h 600 --fill   # A4: pembanding from-scratch (fill)
node compare_table.mjs              # A4: isi tabel perbandingan
node bench.mjs                      # A4: prediksi forward vs backward + waktu
node access_report.mjs              # A5: ΔE minimum + tabel kontras
npx serve .                         # lalu buka http://localhost:3000/web/
```

`npm install` hanya diperlukan untuk dev server viewer (`three` dimuat dari CDN
di `web/index.html`; `serve` opsional). Viewer memuat `../pusaka_plan.json`,
`../palette.mjs`, dan `../access.mjs`, jadi **sajikan dari root repo**.

## Peta analisis (PDF) -> kode

| PDF | Isi | Kode | Diperiksa oleh |
|---|---|---|---|
| **A1** | Pipeline: aplikasi -> vertex processing -> primitive assembly + clipping -> rasterisasi; efek melewatkan tahap 2 | `plan.mjs` (`makeWorldToScreen`, `skipVertexProcessing`), `raster.mjs` (`clipSegment`, `lineBresenhamClipped`), `pipeline.mjs` | tes `[A1]` x5 |
| **A2** | Edge function manual di `(3.5,3.5)`: `E=(10,8,10)`, bias `(0,0,-1)`, `w=(8,9,10)`; DDA = Bresenham pada `(2,1)->(9,5)`; fill vs ref PSNR = ∞ | `raster.mjs` (`edgeWeights`), `draw_square.mjs` | tes `[A2]` x2, E2/E3 |
| **A3** | Bug shared-edge: `E>=0` -> 6 ganda (coverage 36); `E>0` -> 6 celah (coverage 30); top-left -> 36 sekali | `triangle_gap_bug.mjs`, `raster.mjs` (`topLeftBias`, `coverage`) | tes `[A3]` |
| **A4** | Tabel `compare.mjs` (`LINE_OFFSET` 0 / 0.5); prediksi forward vs backward; keterbatasan model | `compare_table.mjs`, `metrics.mjs`, `costmodel.mjs`, `bench.mjs`, `web/viewer.mjs` | tes `[A4]` x2 |
| **A5** | ΔE minimum 4 kondisi; kontras vs latar gelap / siluet; mitigasi non-warna | `access.mjs`, `access_report.mjs`, `palette.mjs`, `web/` | tes `[A5]` x3 |

## Tabel unit

| Berkas | Tugas | Mereproduksi |
|---|---|---|
| `raster.mjs` | Framebuffer, `lineDDA`, `lineBresenham` (8 oktan), `clipSegment` + `lineBresenhamClipped` (Liang-Barsky), `edge`, `edgeWeights`, `triangle` (+ top-left), `barycentric`, `coverage`, PPM r/w | A1, A2, A3 |
| `palette.mjs` | Palet viridis, latar, siluet, penanda + pola garis (modul murni, dipakai Node **dan** browser) | A5 |
| `access.mjs` | Kontras WCAG, ΔE CIE76, simulasi deuteranopia/protanopia/grayscale, urutan luminansi | A5 |
| `access_report.mjs` | Mencetak dua tabel A5 | A5 |
| `metrics.mjs` | `psnr`, SSIM global, `pixelStats`, `compareStats` (% identik, PSNR, SSIM, max\|diff\|) | A2, A4 |
| `plan.mjs` | Muat `pusaka_plan.json`; satu-satunya `worldToScreen` (balik y); `renderPlan` | A1, A4 |
| `pusaka_plan.json` | Denah gaya Prambanan (meter, y-up); `origin_m` = titik dunia di pojok kiri-bawah canvas | input A1 |
| `pipeline.mjs` | Telusuri satu segmen lewat tahap 1-4, contoh clipping, efek melewatkan tahap 2 | A1 |
| `draw_plan.mjs` | Gambar denah headless -> `out/plan_scratch.ppm` (`--fill`, `--skip-vertex`) | A1, A4 |
| `draw_square.mjs` | Fully Worked Example: persegi 6x6, outline / fill / coverage | A2 |
| `triangle_gap_bug.mjs` | Diagnosis-dan-perbaikan: ganda/retak, citra coverage, bukti | A3 |
| `costmodel.mjs` | Model biaya analitis: langkah Bresenham, langkah di layar, uji jarak backward, zoom silang | A4 |
| `bench.mjs` | Prediksi (model) + waktu forward vs backward pada zoom 1x / 10x | A4 |
| `compare.mjs` | Bandingkan dua raster (PPM; PNG bila ada `pngjs`) | A4 |
| `compare_table.mjs` | Isi tabel A4: tiga baris, citra selisih ke `out/` | A4 |
| `tests.mjs` | Semua pemeriksaan from-scratch; entri `npm test` | seluruhnya |
| `web/index.html`, `web/viewer.mjs`, `web/cvd.css` | Viewer Three.js bertema kertas-tinta, legenda + kontras, simulasi penglihatan, `LINE_OFFSET`, `?aa=0`, ekspor PPM | A4, A5 |

## Konvensi origin (PDF A1)

`x_screen = (x_world - origin_x) * scale`, `y_screen = H-1 - (y_world - origin_y) * scale`.
`origin_m = [-1, -1]` berarti titik dunia `(-1,-1)` m jatuh di pojok kiri-bawah
canvas (margin 1 m). PDF menulis `height - ...` untuk ringkas; indeks baris
terakhir adalah `H-1`. Perubahan notasi ini **tidak menggeser satu piksel pun**:
`out/plan_scratch.ppm` byte-identik dengan keluaran sebelum penyelarasan.

## Menyelesaikan tabel A4 (butuh browser)

1. `node draw_plan.mjs --w 800 --h 600 --fill` (pembanding from-scratch, karena viewer membuka dengan fill tercentang).
2. `npx serve .` -> buka `/web/`. Biarkan *isi siluet* tercentang.
3. Pilih `LINE_OFFSET = 0` -> **Export PPM** -> `plan_three_offset0.ppm`; pilih `0.5` -> **Export PPM** -> `plan_three_offset0.5.ppm`. Pindahkan keduanya ke folder ini.
4. `node compare_table.mjs` -> baris `[isi]` terisi, dan `out/diff_three_offset0.ppm` / `out/diff_three_offset0.5.ppm` ditulis.
5. Uji hipotesis (a): buka `/web/?aa=0` (MSAA mati), ekspor -> `plan_three_offset0_noaa.ppm`, bandingkan dengan `node compare.mjs out/plan_scratch.ppm plan_three_offset0_noaa.ppm --diff out/diff_noaa.ppm`.

Kandidat penjelasan selisih: (a) MSAA di tepi, (b) aturan rasterisasi garis GL berbeda
dari Bresenham, (c) offset setengah piksel (belum diukur sampai langkah 3-4 selesai).

## Apa yang ditegaskan `node tests.mjs`

- **E1-E5** -- sampel pusat piksel; `lineDDA` = `lineBresenham` pada `(2,1)->(9,5)` =
  `[(2,1),(3,2),(4,2),(5,3),(6,3),(7,4),(8,4),(9,5)]`; 8 oktan; `edge(A,B,C)=28`;
  barycentric `10/20/40 -> 20`.
- **top-left** -- persegi 6x6 dibelah `y=x`: `once=36, twice=0, gaps=0` dengan aturan;
  tanpa aturan `twice=6` (`>=0`) atau `gaps=6` (`>0`).
- **[A1]** rumus `worldToScreen`; `(2.5 m, 3.0 m)` -> piksel `(2,3)` dan denah menciut
  ke ≤24x24 px bila tahap 2 dilewati; `clipSegment` (dalam/luar/terpotong);
  `lineBresenhamClipped`; render dengan clipping = tanpa clipping pada zoom 1x.
- **[A2]** di `(3.5,3.5)`: `E=(10,8,10)`, bias `(0,0,-1)`, `w=(8,9,10)`, `triangle()`
  menyalakan `(3,3)`; fill vs `ref/square_fill_ref.ppm`: PSNR ∞, max\|diff\| 0.
- **[A3]** total coverage 36 / 30 / 36 untuk `>=0` / `>0` / top-left.
- **[A4]** 37 segmen; langkah 6.285 (1x) dan 62.517 (10x, 1.400 di layar); backward
  17.760.000 uji; zoom silang ~2.800x; 10.000 segmen = 4,8 miliar uji;
  outline vs fill = 42,98 %, 3,8 dB, SSIM 0,003, max\|diff\| 223.
- **[A5]** ΔE minimum 37,7 / 9,6 / 18,0 / 17,9 (pasangan terdekat sesuai tabel);
  urutan luminansi terjaga; tabel kontras; tidak ada satu latar yang memberi 3:1
  untuk kelima kategori.

## Catatan perbaikan saat verifikasi

- `triangle()`: helper coverage mengoper objek polos `{w,h}` sebagai "framebuffer";
  pemanggilan gambar dijaga dengan `typeof fb.set === "function"` agar `coverage()`
  dapat memakai rasteriser yang sama tanpa framebuffer sungguhan.
- Viewer: material siluet memakai `DoubleSide` (kamera y-bawah membalik winding);
  warna per-vertex dibuat lewat `THREE.Color` agar konversi sRGB -> linear benar.

## Status verifikasi

| Item | Status | Tanggal | Toolchain |
|---|---|---|---|
| `node tests.mjs` | **SEMUA PEMERIKSAAN LULUS (23 ok)** | 2026-11-19 | Node v22.23.5 |
| `pipeline` / `draw_square` / `triangle_gap_bug` / `draw_plan` / `bench` / `compare_table` / `access_report` | **jalan hijau**; angka cocok dengan analisis PDF | 2026-11-19 | Node v22.23.5 |
| `web/` logika halaman (legenda, kontrol, simulasi, hitungan draw call, parameter URL, nama berkas ekspor) | **diuji** di Chromium 157 headless dengan *stub* Three.js (CDN tidak terjangkau saat pengujian) | 2026-11-19 | Playwright 1.63 |
| `web/` render WebGL **nyata** dengan `three@0.160.0` + **Export PPM** | **belum diverifikasi** -- perlu dijalankan di browser Anda | -- | -- |
| Baris Three.js pada tabel A4 (`LINE_OFFSET` 0 dan 0.5) | **`[isi]`** -- menunggu ekspor browser; tidak diisi angka karangan | -- | -- |
| Tangkapan layar viewer sebelum/sesudah deuteranopia & protanopia + versi browser (A5) | **belum** -- ambil dari `/web/` (versi browser tercetak di panel) | -- | -- |
| `Module2_EN.tex` | tidak termasuk dalam zip; tidak diverifikasi ulang | -- | -- |
## Toolchain (lingkungan eksekusi aktual)

| Item | Nilai |
|---|---|
| OS | Windows 11 (10.0.26300.10251), MSYS2 UCRT64, host LAPTOP-SO6JEK59 |
| Node.js | v26.13.0 |
| npm | 11.20.0 |
| Browser + versi | Chrome [versi dari chrome://version] |
| Three.js | 0.187.0 (dari package-lock.json / npm list three) |
| Tanggal | 2026-12-18 |