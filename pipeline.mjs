/* Modul 2 -- A1: telusuri satu segmen denah melewati tiap tahap pipeline.
 *   node pipeline.mjs [--poly outer_wall] [--zoom 10]
 * Lalu tunjukkan efek MELEWATKAN tahap 2 (Vertex Processing). */
import { loadPlan, makeWorldToScreen, skipVertexProcessing, planSegments } from "./plan.mjs";
import { clipSegment, lineBresenham } from "./raster.mjs";

const val = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const W = 800, H = 600;
const plan = loadPlan("pusaka_plan.json");
const pl = plan.polylines.find((p) => p.id === val("--poly", "outer_wall"));
if (!pl) throw new Error("polyline tidak ditemukan");
const zoom = +val("--zoom", 10);
const [V1, V2] = pl.points;
const s = plan.scale_px_per_m, [ox, oy] = plan.origin_m;
const w2s = makeWorldToScreen(plan, H);

console.log(`== A1 pipeline: polyline "${pl.id}" (kategori ${pl.category}) ==\n`);
console.log(`[1] Aplikasi           baca vertex dunia (meter, y-up)`);
console.log(`                       V1 = (${V1}) m     V2 = (${V2}) m`);
console.log(`[2] Vertex Processing  worldToScreen(): meter -> piksel layar (y-bawah)`);
const sub = (v, o) => (o < 0 ? `${v} + ${-o}` : `${v} - ${o}`);
console.log(`                       x = (${sub("xw", ox)}) * ${s}      y = ${H}-1 - (${sub("yw", oy)}) * ${s}`);
const P1 = w2s(V1), P2 = w2s(V2);
console.log(`                       V1' = (${P1})   V2' = (${P2})`);
const c = clipSegment(P1[0], P1[1], P2[0], P2[1], 0, 0, W - 1, H - 1);
console.log(`[3] Prim. Assembly +   segmen V1'->V2' dirakit, dipotong ke canvas ${W}x${H}`);
console.log(`    Clipping           ${c ? "seluruhnya di dalam -> tidak dipotong" : "di luar -> dibuang"}`);
const px = lineBresenham(P1[0], P1[1], P2[0], P2[1]);
console.log(`[4] Rasterisasi        lineBresenham(): ${px.length} piksel, ` +
  `dari (${px[0]}) sampai (${px[px.length - 1]})`);

// contoh segmen yang benar-benar TERPOTONG: zoom terhadap pusat layar,
// ambil segmen pertama yang sebagian di dalam canvas dan sebagian di luar
const zf = ([x, y]) => [(x - W / 2) * zoom + W / 2, (y - H / 2) * zoom + H / 2];
const fmt = (p) => p.map((v) => v.toFixed(0)).join(",");
const len = (a, b) => Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
console.log(`\n-- contoh clipping: zoom ${zoom}x terhadap pusat layar --`);
let shown = false;
for (const sg of planSegments(plan, w2s)) {
  const Z1 = zf(sg.a), Z2 = zf(sg.b);
  const cz = clipSegment(Z1[0], Z1[1], Z2[0], Z2[1], 0, 0, W - 1, H - 1);
  if (!cz || (cz[0] === Z1[0] && cz[1] === Z1[1] && cz[2] === Z2[0] && cz[3] === Z2[1])) continue;
  console.log(`   segmen "${sg.id}"`);
  console.log(`   sebelum : (${fmt(Z1)}) -> (${fmt(Z2)})   ${len(Z1, Z2).toFixed(0)} langkah`);
  console.log(`   sesudah : (${fmt(cz.slice(0, 2))}) -> (${fmt(cz.slice(2))})   ${len(cz.slice(0, 2), cz.slice(2)).toFixed(0)} langkah`);
  shown = true;
  break;
}
if (!shown) console.log("   (tidak ada segmen yang terpotong pada zoom ini)");

// efek melewatkan tahap 2
const m = [2.5, 3.0];
const f1 = (v) => v.toFixed(1);
console.log(`\n== efek jika tahap 2 dilewati ==`);
console.log(`koordinat meter (${f1(m[0])} m, ${f1(m[1])} m) langsung dibaca sebagai piksel -> (${skipVertexProcessing(m)})`);
const ext = plan.polylines.flatMap((p) => p.points);
const mx = Math.max(...ext.map((p) => p[0])), my = Math.max(...ext.map((p) => p[1]));
console.log(`seluruh denah (0..${mx} m, 0..${my} m) menjadi ${mx}x${my} piksel di pojok kiri-atas ` +
  `${W}x${H}  (${((100 * mx * my) / (W * H)).toFixed(2)}% layar) -- tidak dapat dianalisis secara visual.`);
console.log(`bandingkan: node draw_plan.mjs --skip-vertex   ->  out/plan_skip_vertex.ppm`);
