/* おとばこコード:短いデータ(出欠表など)を1枚の絵にして、ほかの端末のカメラで読む。通信は使わない。
   見た目:氷のリンクの形の枠、滑った跡のような横の線、まん中におとばこの印。
   しくみ:1マス=1ビット(濃い・白)。外側の1周は決まった並びで、向き・大きさ・ゆがみを知るのに使う。中身はリード・ソロモン符号で、15%ほどまでの読みまちがいを直せる。
   1枚に入らないときは、何枚かに分けて順番に表示する */
(() => {
'use strict';
const VER = 1, SIZES = [37, 45, 53, 61, 69, 77, 85, 93, 101, 109], RING = 2, GAP = 2, BRD = RING + GAP, QUIET = 3, HEAD = 8, MAGIC = 0xB7;
const LOGO = [["#0a5bd3", "M26.1 42.3L26.9 42.7L27.7 42.9L28.5 43L29.3 43.1L30.1 43.2L30.9 43.2L31.6 43.3L32.5 43.4L33.2 43.5L34 43.5L34.8 43.4L35.6 43.3L36.4 43.3L37.1 43.2L37.9 43.1L38.7 43.1L39.5 43L40.3 42.9L41 42.9L41.8 42.8L42.6 42.8L43.4 42.7L44.2 42.7L45 42.6L45.8 42.6L46.1 42.6L46.6 36.9L46.1 36.9L45.4 37L44.6 37.1L43.8 37.2L43 37.3L42.2 37.4L41.5 37.5L40.7 37.6L39.9 37.7L39.1 37.9L38.4 38L37.6 38.1L36.8 38.2L36 38.3L35.2 38.5L34.5 38.6L33.7 38.7L32.9 39L32.1 39.3L31.4 39.6L30.6 39.9L29.9 40.2L29.1 40.5L28.3 40.9L27.6 41.2L26.8 41.6L26.1 42.3ZM57.3 42.2L57.5 42.2L58.3 42.2L59.1 42.2L59.9 42.2L60.7 42.2L61.5 42.2L62.2 42.2L63 42.2L63.8 42.2L64.6 42.2L65.5 42.2L66.2 42.2L67.1 42.3L67.9 42.3L68.7 42.3L69.6 42.3L70.4 42.4L71.3 42.4L72.2 42.4L73.1 42.4L74.1 42.5L71.9 35.5L71.3 35.5L70.7 35.5L70 35.5L69.3 35.5L68.6 35.5L67.8 35.5L67.1 35.5L66.3 35.5L65.6 35.5L64.8 35.5L64.1 35.6L63.3 35.6L62.5 35.6L61.7 35.7L61 35.7L60.2 35.7L59.4 35.8L58.6 35.8L57.8 35.9L57.5 35.9Z"], ["#d01f40", "M52.3 16.1L51.8 16.8L51.5 17.6L51.3 18.4L51.1 19.1L50.9 19.9L50.7 20.7L50.5 21.5L50.4 22.2L50.2 23L50 23.8L50 24.6L50 25.4L50 26.1L49.9 26.9L49.9 27.7L49.8 28.5L49.8 29.3L49.7 30.1L49.7 30.8L49.6 31.6L49.6 32.4L49.5 33.2L49.5 34L49.4 34.7L49.3 35.5L49.3 36.3L49.2 37.1L49.1 37.9L49.1 38.6L49 39.4L48.9 40.2L48.8 41L48.8 41.8L48.7 42.5L48.6 43.3L48.5 44.1L48.4 44.9L48.3 45.7L48.2 46.4L48.1 47.2L48 48L47.9 48.8L47.8 49.6L47.7 50.4L47.6 51.1L47.5 51.9L47.4 52.7L47.2 53.5L47.1 54.3L47 55.1L46.9 55.9L46.7 56.7L46.6 57.5L46.5 58.3L46.3 59.1L46.2 60L46 60.9L45.9 61.7L45.7 62.6L45.6 63.6L52.8 62.4L52.9 61.8L53 61.2L53.1 60.5L53.2 59.8L53.3 59.1L53.4 58.4L53.5 57.6L53.5 56.9L53.6 56.1L53.7 55.4L53.8 54.6L53.9 53.8L53.9 53.1L54 52.3L54.1 51.5L54.1 50.8L54.2 50L54.3 49.2L54.3 48.4L54.4 47.6L54.4 46.9L54.5 46.1L54.5 45.3L54.6 44.5L54.6 43.7L54.7 42.9L54.7 42.2L54.7 41.4L54.8 40.6L54.8 39.8L54.8 39L54.9 38.2L54.9 37.5L54.9 36.7L54.9 35.9L54.9 35.1L54.9 34.3L54.9 33.5L54.9 32.8L54.9 32L54.9 31.2L54.9 30.4L54.9 29.6L54.9 28.8L54.9 28L54.9 27.2L54.9 26.5L54.8 25.7L54.8 24.9L54.8 24.1L54.7 23.3L54.5 22.5L54.3 21.7L54.1 20.9L53.9 20.1L53.7 19.3L53.4 18.5L53.1 17.7L52.8 16.9L52.3 16.1Z"]];
/* ---------- 計算の部品 ---------- */
const CT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = u => { let c = ~0; for (const b of u) c = CT[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0, div = (a, b) => a ? EXP[LOG[a] + 255 - LOG[b]] : 0;
const pmul = (a, b) => { const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => { if (x) b.forEach((y, j) => { r[i + j] ^= mul(x, y); }); }); return r; };
const gens = {}, gen = n => gens[n] ||= Array.from({length: n}).reduce((g, _, i) => { const r = [...g, 0]; g.forEach((v, j) => { r[j + 1] ^= mul(v, EXP[i]); }); return r; }, [1]);
function parity(m, n) { const g = gen(n), r = new Uint8Array(n); for (const b of m) { const f = b ^ r[0]; r.copyWithin(0, 1); r[n - 1] = 0; if (f) for (let j = 0; j < n; j++) r[j] ^= mul(g[j + 1], f); } return r; }
// c を直す。er:自信のないバイトの位置。直せなければ false
function fix(c, ns, er = []) {
  const n = c.length, syn = () => { const s = []; let any = 0; for (let j = 0; j < ns; j++) { let v = 0; for (const b of c) v = mul(v, EXP[j]) ^ b; s.push(v); any |= v; } return any ? s : null; }, S = syn(); if (!S) return true; if (er.length > ns) return false;
  let G = [1]; for (const e of er) G = pmul(G, [1, EXP[n - 1 - e]]); const T = pmul(S, G).slice(0, ns); let C = [1], B = [1], l = 0, m = 1, b = 1;
  for (let k = er.length; k < ns; k++) { let d = T[k]; for (let i = 1; i <= l; i++) d ^= mul(C[i] || 0, T[k - i]); if (!d) { m++; continue; } const co = div(d, b), o = C.slice(); while (C.length < B.length + m) C.push(0); B.forEach((v, i) => { C[i + m] ^= mul(co, v); }); if (2 * l <= k - er.length) { l = k - er.length + 1 - l; B = o; b = d; m = 1; } else m++; }
  if (2 * l > ns - er.length) return false; const P = pmul(C, G); while (P.length > 1 && !P.at(-1)) P.pop(); const pos = []; for (let i = 0; i < n; i++) { const x = EXP[(255 - (n - 1 - i) % 255) % 255]; let v = 0; for (let j = P.length - 1; j >= 0; j--) v = mul(v, x) ^ P[j]; if (!v) pos.push(i); } if (pos.length !== P.length - 1) return false;
  const O = pmul(S, P).slice(0, ns); for (const i of pos) { const X = EXP[(n - 1 - i) % 255], x = div(1, X); let u = 0, w = 0; for (let j = O.length - 1; j >= 0; j--) u = mul(u, x) ^ O[j]; for (let j = 1; j < P.length; j += 2) { let e = P[j]; for (let q = 1; q < j; q++) e = mul(e, x); w ^= e; } if (!w) return false; c[i] ^= mul(X, div(u, w)); } return !syn();
}
const rnd = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* ---------- 置き方 ---------- */
const GEO = {};
function geo(n) {
  if (GEO[n]) return GEO[n]; const lw = Math.round(n * .19 / 2) * 2 + 1, lh = Math.round(lw * .8 / 2) * 2 + 1, a = (n - lw) / 2, b = (n - lh) / 2, r1 = rnd(0x0B0C + n), r2 = rnd(0x51A7 + n), pil = new Map(), pos = [], logo = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (!x || !y || x === n - 1 || y === n - 1) pil.set(i, r1() < .5 ? 1 : 0); else if (x >= a && x < a + lw && y >= b && y < b + lh) logo[i] = 1; else pos.push(i); }
  const T = pos.length >> 3, B = Math.ceil(T / 255), bl = Array.from({length: B}, (_, i) => { const len = Math.floor(T / B) + (i < T % B ? 1 : 0), ns = Math.round(len * .15) * 2; return {len, ns, k: len - ns}; });
  // 隣どうしのマスが同じかたまりに入らないように、ばらばらに置く(反射や指で隠れても、直せる数におさまる)
  const r3 = rnd(0xC0DE + n), by = Array.from({length: T}, (_, i) => i); for (let i = T - 1; i > 0; i--) { const j = r3() * (i + 1) | 0; [by[i], by[j]] = [by[j], by[i]]; }
  return GEO[n] = {n, lw, lh, a, b, pil, pos, logo, T, bl, by, mask: Uint8Array.from(pos, () => r2() < .5 ? 1 : 0), room: bl.reduce((s, q) => s + q.k, 0) - HEAD - 4};
}
// kind:中身の種類(1=出欠表)。max:いちばん細かいときのマスの数
function encode(kind, data, max = 109) {
  const ok = SIZES.filter(n => n <= max), n = ok.find(n => geo(n).room >= data.length) || ok.at(-1), g = geo(n), tot = Math.max(1, Math.ceil(data.length / g.room)), ses = crc(data) & 0xffff; if (tot > 255) throw new Error('long');
  return {n, frames: Array.from({length: tot}, (_, i) => { const d = new Uint8Array(g.room + HEAD + 4), v = new DataView(d.buffer); d.set([MAGIC, VER << 4 | kind, i, tot]); v.setUint16(4, ses); v.setUint16(6, data.length); d.set(data.subarray(i * g.room, (i + 1) * g.room), HEAD); const r = rnd(ses + i); for (let q = HEAD + Math.min(g.room, data.length - i * g.room); q < d.length - 4; q++) d[q] = r() * 256; v.setUint32(d.length - 4, crc(d.subarray(0, -4))); return cells(g, d); })};
}
function cells(g, d) { const out = new Uint8Array(g.n * g.n), all = new Uint8Array(g.T); let o = 0, w = 0; for (const b of g.bl) { const m = d.subarray(o, o += b.k); all.set(m, w); all.set(parity(m, b.ns), w + b.k); w += b.len; } g.pil.forEach((v, i) => { out[i] = v; }); g.pos.forEach((p, i) => { const q = i >> 3, v = q < g.T ? all[g.by[q]] >> (7 - (i & 7)) & 1 : 0; out[p] = v ^ g.mask[i]; }); return out; }
/* ---------- 描く ---------- */
const rr = (g, x, y, w, h, r) => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const span = n => n + 2 * (BRD + QUIET);
function draw(cv, code, i, u) { // u:1マスの画素の数(整数)
  const n = code.n, G = geo(n), f = code.frames[i], W = span(n) * u, o = (BRD + QUIET) * u, g = cv.getContext('2d'); if (cv.width !== W) cv.width = cv.height = W; g.fillStyle = '#fff'; g.fillRect(0, 0, W, W);
  const q = QUIET * u, S = (n + 2 * BRD) * u, R = 7 * u; g.fillStyle = '#0a1f3c'; g.beginPath(); rr(g, q, q, S, S, R); rr(g, q + RING * u, q + RING * u, S - 2 * RING * u, S - 2 * RING * u, R - RING * u); g.fill('evenodd');
  const col = rnd(n * 31 + f[n + 1] + f[2 * n + 2] * 2), h = u * .84, m = (u - h) / 2, C = {'#0a1f3c': [], '#0a4fc0': [], '#c81e3c': []}, K = Object.keys(C);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (f[y * n + x]) { let e = x; while (e + 1 < n && f[y * n + e + 1]) e++; const z = col(); C[K[z < .78 ? 0 : z < .92 ? 1 : 2]].push([x, y, e - x + 1]); x = e; }
  for (const c of K) { g.fillStyle = c; g.beginPath(); for (const [x, y, l] of C[c]) rr(g, o + x * u + m, o + y * u + m, l * u - 2 * m, h, h / 2); g.fill(); }
  const k = G.lw * u * .94 / 100; g.save(); g.translate(o + n * u / 2, o + n * u / 2); g.scale(k, k); g.translate(-50, -40); g.strokeStyle = '#0a1f3c'; g.lineWidth = 6; g.stroke(new Path2D('M50 6C78 6 94 12 94 40C94 68 78 74 50 74C22 74 6 68 6 40C6 12 22 6 50 6Z')); for (const [c, d] of LOGO) { g.fillStyle = c; g.fill(new Path2D(d)); } g.restore();
}
/* ---------- 読む ---------- */
function homo(s, d) { // 4つの点の対応から、ゆがみを求める
  const A = []; for (let i = 0; i < 4; i++) { const [x, y] = s[i], [u, v] = d[i]; A.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]); }
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-12) return null; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; } } return A.map((r, i) => r[8] / r[i]);
}
function read(img) { // 画像(ImageData)から、1枚ぶんを読む。読めなければ null
  const {width: w, height: h, data: d} = img, Y = new Uint8Array(w * h); for (let i = 0, o = 0; i < Y.length; i++, o += 4) Y[i] = (d[o] + 2 * d[o + 1] + d[o + 2]) >> 2;
  let near = null; for (const q of find(Y, w, h)) { const r = tryQ(Y, w, h, q); if (r?.data) return r; near ||= r; } return near;
}
function find(Y, w, h) { // 濃い枠を探す。角は、ななめの端か、上下左右の端(45度近く傾いているとき)
  const z = Math.max(1, Math.round(Math.min(w, h) / 540)), W = w / z | 0, H = h / z | 0, g = new Uint8Array(W * H), I = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { let s = 0; for (let b = 0; b < z; b++) for (let a = 0; a < z; a++) s += Y[(y * z + b) * w + x * z + a]; r += g[y * W + x] = s / (z * z); I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } }
  const R = Math.max(8, Math.min(W, H) / 14 | 0), lab = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, x - R), b = Math.min(W, x + R + 1), c = Math.max(0, y - R), e = Math.min(H, y + R + 1), m = (I[e * (W + 1) + b] - I[c * (W + 1) + b] - I[e * (W + 1) + a] + I[c * (W + 1) + a]) / ((b - a) * (e - c)); if (g[y * W + x] < m * .8) lab[y * W + x] = 1; }
  const out = [], st = new Int32Array(W * H); for (let s = 0; s < lab.length; s++) if (lab[s] === 1) { let p = 0, n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; const c = [[1e9], [-1e9], [-1e9], [1e9], [1e9], [-1e9], [-1e9], [1e9]]; st[p++] = s; lab[s] = 2; while (p) { const i = st[--p], x = i % W, y = i / W | 0, S = x + y, D = x - y; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (S < c[0][0]) c[0] = [S, x, y]; if (D > c[1][0]) c[1] = [D, x, y]; if (S > c[2][0]) c[2] = [S, x, y]; if (D < c[3][0]) c[3] = [D, x, y]; if (y < c[4][0]) c[4] = [y, x, y]; if (x > c[5][0]) c[5] = [x, x, y]; if (y > c[6][0]) c[6] = [y, x, y]; if (x < c[7][0]) c[7] = [x, x, y]; for (const j of [x && i - 1, x < W - 1 && i + 1, y && i - W, y < H - 1 && i + W]) if (j !== false && lab[j] === 1) { lab[j] = 2; st[p++] = j; } }
    const bw = x1 - x0, bh = y1 - y0; if (Math.min(bw, bh) > Math.min(W, H) * .16 && n < bw * bh * .5) out.push([n, c.map(v => [(v[1] + .5) * z, (v[2] + .5) * z])]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 5).flatMap(v => [v[1].slice(0, 4), v[1].slice(4)]).filter(q => { const l = q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1])); return Math.min(...l) > Math.max(...l) * .35; });
}
const lum = (Y, w, h, x, y) => { x = x | 0; y = y | 0; return x < 0 || y < 0 || x >= w || y >= h ? -1 : Y[y * w + x]; };
// おおよその角から、枠の4つの辺を直線として求め直し、交わる所を角にする(角が丸くても、傾いていても、正しい位置が出る)。まわりが暗いこともあるので、白い余白から濃い枠に変わる所を見る
function edges(Y, w, h, Q, wide) {
  const cx = Q.reduce((s, p) => s + p[0], 0) / 4, cy = Q.reduce((s, p) => s + p[1], 0) / 4, L = []; for (let k = 0; k < 4; k++) {
    const [ax, ay] = Q[k], [bx, by] = Q[(k + 1) % 4], l = Math.hypot(bx - ax, by - ay); let nx = (by - ay) / l, ny = -(bx - ax) / l; if (nx * (cx - ax) + ny * (cy - ay) > 0) { nx = -nx; ny = -ny; } const far = l * wide, P = [];
    for (let i = 0; i < 40; i++) { const t = .22 + .56 * i / 39, px = ax + (bx - ax) * t, py = ay + (by - ay) * t, v = []; for (let s = far; s >= -far; s -= .5) v.push(lum(Y, w, h, px + nx * s, py + ny * s)); const u = v.filter(q => q >= 0); if (u.length < 8) continue; const hi = Math.max(...u), lo = Math.min(...u), th = (hi + lo) / 2; if (hi - lo < 25) continue; const j = v.findIndex((q, m) => m && v[m - 1] >= th && q >= 0 && q < th && (v[m + 1] ?? 0) < th && (v[m + 2] ?? 0) < th); if (j < 1) continue; const a = v[j - 1], b = v[j], f = a > b && a >= 0 ? (a - th) / (a - b) : 0, s = far - (j - 1 + f) * .5; P.push([px + nx * s, py + ny * s]); }
    let S = P, ln = null; for (let it = 0; it < 4 && S.length > 7; it++) { const m = S.length, mx = S.reduce((s, p) => s + p[0], 0) / m, my = S.reduce((s, p) => s + p[1], 0) / m; let xx = 0, xy = 0, yy = 0; for (const [x, y] of S) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; } const th = Math.atan2(2 * xy, xx - yy) / 2, a = -Math.sin(th), b = Math.cos(th); ln = [a, b, a * mx + b * my]; const e = P.map(p => Math.abs(a * p[0] + b * p[1] - ln[2])), md = S.map(p => Math.abs(a * p[0] + b * p[1] - ln[2])).sort((x, y) => x - y)[m >> 1]; S = P.filter((_, i) => e[i] <= Math.max(1, md * 2.5)); } if (!ln) return null; L.push(ln);
  }
  const X = (p, q) => { const D = p[0] * q[1] - p[1] * q[0]; return Math.abs(D) < 1e-6 ? null : [(p[2] * q[1] - p[1] * q[2]) / D, (p[0] * q[2] - p[2] * q[0]) / D]; }, c = [X(L[3], L[0]), X(L[0], L[1]), X(L[1], L[2]), X(L[2], L[3])]; return c.every(Boolean) ? c : null;
}
const OFF = [[0, 0], [.18, 0], [-.18, 0], [0, .18], [0, -.18]];
const samp = (Y, w, h, H) => (x, y) => { let s = 0; for (const [a, b] of OFF) { const X = x + a, V = y + b, z = H[6] * X + H[7] * V + 1, v = lum(Y, w, h, (H[0] * X + H[1] * V + H[2]) / z, (H[3] * X + H[4] * V + H[5]) / z); if (v < 0) return -1; s += v; } return s / 5; };
function score(Y, w, h, g, Q) { // 外側の1周の並びと、どれだけ合っているか
  const n = g.n, H = homo([[-BRD, -BRD], [n + BRD, -BRD], [n + BRD, n + BRD], [-BRD, n + BRD]], Q); if (!H) return null; const f = samp(Y, w, h, H); let c = 0, a = 0, a2 = 0, b = 0, ab = 0; g.pil.forEach((v, i) => { const s = f(i % n + .5, (i / n | 0) + .5); if (s < 0) return; c++; a += s; a2 += s * s; b += v; ab += s * v; }); if (c < 3 * n) return null; return {H, f, r: -(ab - a * b / c) / Math.sqrt((a2 - a * a / c) * (b - b * b / c) || 1)};
}
function tryQ(Y, w, h, q0) {
  let best = null; for (const wd of [.07, .13]) { let q = edges(Y, w, h, q0, wd); q = q && (edges(Y, w, h, q, .05) || q); if (!q || q.some(p => Math.hypot(p[0] - w / 2, p[1] - h / 2) > w + h)) continue; for (const n of SIZES) for (let k = 0; k < 4; k++) { const Q = [0, 1, 2, 3].map(i => q[(i + k) % 4]), s = score(Y, w, h, geo(n), Q); if (s && (!best || s.r > best.r)) best = {...s, n, Q}; } if (best?.r > .7) break; } if (!best || best.r < .42) return null;
  const g = geo(best.n), cell = Math.hypot(best.Q[1][0] - best.Q[0][0], best.Q[1][1] - best.Q[0][1]) / (g.n + 2 * BRD); for (const st of [.4, .2, .1]) for (let it = 0; it < 2; it++) { let mv = 0; for (let k = 0; k < 4; k++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const Q = best.Q.map(v => v.slice()); Q[k][0] += x * st * cell; Q[k][1] += y * st * cell; const s = score(Y, w, h, g, Q); if (s && s.r > best.r + 1e-4) { best = {...best, ...s, Q}; mv = 1; } } if (!mv) break; }
  const res = {quad: best.Q, cell, n: g.n, r: best.r}; for (const mode of [0, 1]) { const x = take(g, best.f, mode); if (x) return Object.assign(res, x); } return res;
}
function take(g, f, bend) {
  const n = g.n, V = new Float32Array(n * n), TL = 7; let sh = null;
  // 画面やレンズの曲がりがあるとき:区画ごとに少しずらして、濃淡がいちばんはっきりする所で読む
  if (bend) { sh = []; for (let ty = 0; ty < TL; ty++) for (let tx = 0; tx < TL; tx++) { let bs = -1, bo = [0, 0]; const x0 = tx * n / TL | 0, x1 = (tx + 1) * n / TL | 0, y0 = ty * n / TL | 0, y1 = (ty + 1) * n / TL | 0; for (let a = -.6; a <= .61; a += .2) for (let b = -.6; b <= .61; b += .2) { let s = 0, s2 = 0, c = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (g.logo[y * n + x]) continue; const v = f(x + .5 + a, y + .5 + b); if (v < 0) continue; s += v; s2 += v * v; c++; } const q = c ? s2 / c - (s / c) ** 2 - 30 * (a * a + b * b) : 0; if (q > bs) { bs = q; bo = [a, b]; } } sh.push(bo); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = sh ? sh[(y * TL / n | 0) * TL + (x * TL / n | 0)] : [0, 0], v = g.logo[y * n + x] ? NaN : f(x + .5 + o[0], y + .5 + o[1]); V[y * n + x] = v < 0 ? NaN : v; }
  const Wd = 4, I = new Float64Array((n + 1) ** 2), N = new Int32Array((n + 1) ** 2); for (let y = 0; y < n; y++) { let s = 0, c = 0; for (let x = 0; x < n; x++) { const v = V[y * n + x]; if (v === v) { s += v; c++; } const i = (y + 1) * (n + 1) + x + 1; I[i] = I[i - n - 1] + s; N[i] = N[i - n - 1] + c; } }
  const by = new Uint8Array(g.T), cf = new Float32Array(g.T).fill(1e9); g.pos.forEach((p, i) => { const q = i >> 3; if (q >= g.T) return; const x = p % n, y = p / n | 0, a = Math.max(0, x - Wd), b = Math.min(n, x + Wd + 1), c = Math.max(0, y - Wd) * (n + 1), e = Math.min(n, y + Wd + 1) * (n + 1), m = (I[e + b] - I[c + b] - I[e + a] + I[c + a]) / Math.max(1, N[e + b] - N[c + b] - N[e + a] + N[c + a]), v = V[p], dk = v < m ? 1 : 0; cf[q] = Math.min(cf[q], v === v ? Math.abs(v - m) : 0); by[q] |= (dk ^ g.mask[i]) << (7 - (i & 7)); });
  const all = new Uint8Array(g.T), ac = new Float32Array(g.T); by.forEach((v, q) => { all[g.by[q]] = v; ac[g.by[q]] = cf[q]; });
  const d = new Uint8Array(g.room + HEAD + 4); let w = 0, o = 0; for (const b of g.bl) { const raw = all.slice(w, w + b.len), c = ac.slice(w, w + b.len), ord = [...c.keys()].sort((x, y) => c[x] - c[y]); let ok = false, z; for (const p of [0, .3, .6, .85]) { z = raw.slice(); if (fix(z, b.ns, ord.slice(0, b.ns * p | 0))) { ok = true; break; } } if (!ok) return null; d.set(z.subarray(0, b.k), o); w += b.len; o += b.k; }
  const v = new DataView(d.buffer); if (d[0] !== MAGIC || v.getUint32(d.length - 4) !== crc(d.subarray(0, -4))) return null; const i = d[2], len = v.getUint16(6); return {newer: d[1] >> 4 > VER, kind: d[1] & 15, i, tot: d[3], ses: v.getUint16(4), len, data: d.slice(HEAD, HEAD + Math.min(g.room, len - i * g.room))};
}
// 何枚かに分かれているときに、集めて1つにする
class Join { constructor() { this.k = ''; this.p = []; this.tot = 0; } get n() { return this.p.filter(Boolean).length; } add(r) { const k = [r.ses, r.len, r.tot, r.n].join(); if (k !== this.k) { this.k = k; this.p = []; this.tot = r.tot; } this.p[r.i] = r.data; if (this.n < r.tot) return null; const o = new Uint8Array(r.len); let w = 0; for (const x of this.p) { o.set(x, w); w += x.length; } return (crc(o) & 0xffff) === r.ses ? o : null; } }
window.OtoCode = {encode, draw, read, Join, span, geo, SIZES};
})();
