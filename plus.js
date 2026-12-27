// おとばこplus だけの機能:軌跡・音量そろえ・きろく・順番のきめかた・休憩・試合・名前コール・部分練習・送る・リンクボード・サンプル
'use strict';
// 使えないとき(お試しが終わったとき)は、案内を出して false
function need(k) { if (has()) return true; openPlan(k); return false; }
const hash32 = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const plusOf = o => o?.plus || {};
// 曲・スケーター・プレイリストに、plus の項目だけを書き足す(「おとばこ」「α」は知らない項目を消さずに残す)
async function setPlus(store, o, f) { o.plus = {...o.plus, ...f}; for (const k in o.plus) if (o.plus[k] === undefined) delete o.plus[k]; await put(store, o); }

/* ========== 人の色 ========== */
const COLS = ['#0d8f9c', '#dd4f95', '#2c9a57', '#8b55cf', '#e07a1f', '#5a6e86', '#94663b', '#7c9400'];
const colOf = s => COLS[(plusOf(s).c ?? hash32(s?.id || '')) % COLS.length];
const initial = n => [...String(n || '').trim()][0] || '?';
const avatar = (s, cls = '') => `<i class="av ${cls}" style="--c:${colOf(s)}" aria-hidden="true">${esc(initial(s?.name))}</i>`;
// まだ色のない人(おとばこ・αで登録した人)に、かたよらないように色をつける
async function colorAll() {
  const a = skaters.filter(s => plusOf(s).c == null).sort((x, y) => x.id < y.id ? -1 : 1); if (!a.length) return;
  for (const s of a) s.plus = {...s.plus, c: freeCol()};
  await txm(['skaters'], 'readwrite', ss => { a.forEach(s => skPut(ss, s)); }).catch(() => {});
}
function freeCol() { const n = COLS.map((_, i) => skaters.filter(s => plusOf(s).c === i).length); return n.indexOf(Math.min(...n)); }

/* ========== 軌跡(トレース)==========
   曲の大きさの移り変わりから、氷の上の1本の線を作る。曲ごとに形が決まり、流れているあいだ、リンクに少しずつ描かれる。
   形は a:b のリサージュ。大きい音のところほど、輪が外へふくらむ */
const FIG = [[1, 2], [2, 3], [3, 2], [1, 3], [3, 4], [2, 1], [3, 1], [4, 3]], traceM = new Map();
function traceOf(id, W, H, n, pad) {
  const key = [id, W | 0, H | 0, n, wvM[id]?.[0] || 0].join(), hit = traceM.get(key); if (hit) return hit;
  const h = hash32(id || 'otobako'), [a, b] = FIG[h % FIG.length], p1 = 0.35 + (h >>> 8) % 97 / 97 * 0.9, p2 = (h >>> 16) % 89 / 89 * 1.2, raw = waveOf(id) || Array.from({length: 60}, (_, i) => 0.5 + 0.3 * Math.sin(i * 0.23 + p1) + 0.12 * Math.sin(i * 0.61));
  const m = raw.length, r = Math.max(2, Math.round(m / 20)), env = raw.map((_, i) => { let s = 0, c = 0; for (let j = -r; j <= r; j++) { const g = Math.exp(-(j * j) / (r * r * 0.5)); s += raw[Math.max(0, Math.min(m - 1, i + j))] * g; c += g; } return s / c; });
  const lo = Math.min(...env), hi = Math.max(...env), e = u => { const x = u * (m - 1), i = Math.min(m - 2, x | 0), f = x - i, v = env[i] * (1 - f) + env[i + 1] * f; return hi - lo > 0.02 ? (v - lo) / (hi - lo) : 0.6; };
  const X = new Float32Array(n + 1), Y = new Float32Array(n + 1), L = new Float32Array(n + 1), rx = W / 2 - pad, ry = H / 2 - pad; let d = '';
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = e(u), q = Math.PI * 2 * u;
    X[i] = W / 2 + rx * (0.62 + 0.38 * k) * Math.sin(a * q + p1); Y[i] = H / 2 + ry * (0.38 + 0.62 * k) * Math.sin(b * q + p2);
    L[i] = i ? L[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0; d += (i ? 'L' : 'M') + X[i].toFixed(1) + ' ' + Y[i].toFixed(1);
  }
  const o = {X, Y, L, d, n, at(u) { const x = Math.max(0, Math.min(1, u)) * n, i = Math.min(n - 1, x | 0), f = x - i; return {x: X[i] + (X[i + 1] - X[i]) * f, y: Y[i] + (Y[i + 1] - Y[i]) * f, l: L[i] + (L[i + 1] - L[i]) * f}; }};
  if (traceM.size > 600) traceM.clear(); traceM.set(key, o); return o;
}
// 一覧に出す、曲の小さな紋章
const emblem = (id, cls = '') => `<svg class="em ${cls}" viewBox="0 0 48 48" aria-hidden="true"><path d="${traceOf(id, 48, 48, 180, 5).d}"/></svg>`;
let traceT = null; const traceSoon = () => { clearTimeout(traceT); traceT = setTimeout(() => { if (view === 'songs') renderLib(); fitTrace(); }, 700); };
let tNow = null;
function fitTrace() {
  const g = $('etch'), r = $('rink')?.getBoundingClientRect(); if (!g || !r?.width) return;
  const id = brk ? null : nowTid(); if (!id) { g.innerHTML = ''; tNow = null; return; }
  const T = traceOf(id, r.width, r.height, 1200, Math.max(26, Math.min(r.width, r.height) * 0.1)), c = isSk(queue[qi]) ? colOf(skById(queue[qi].slice(2))) : 'var(--ink)';
  if (tNow?.T !== T) { g.innerHTML = `<path class="ta" d="${T.d}"/><path class="tb" d="${T.d}"/><g class="th"><circle r="9"/><circle r="4"/></g>`; tNow = {T, a: g.children[0], b: g.children[1], h: g.children[2]}; }
  g.style.setProperty('--c', c); drawTrace();
}
function drawTrace() {
  if (!tNow || view !== 'rink') return; const {T, a, b, h} = tNow, id = nowTid(), tr = byId(id), s0 = trS(tr), e = curEndAt(), u = curUrl && e > s0 ? (au.currentTime - s0) / (e - s0) : 0, p = T.at(u), tail = Math.min(p.l, Math.max(90, T.L[T.n] * 0.035));
  a.style.strokeDasharray = `${p.l.toFixed(1)} 1e6`; b.style.strokeDasharray = `0 ${(p.l - tail).toFixed(1)} ${tail.toFixed(1)} 1e6`; h.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  $('etch').classList.toggle('go', u > 0.0005 || isPlaying());
}
setInterval(() => { if (tNow && !document.hidden && isPlaying()) drawTrace(); }, 90);

/* ========== 音量そろえ ==========
   人の耳に聞こえる大きさ(ITU-R BS.1770 と同じ考え方。単位 LUFS)を曲ごとに測り、同じくらいに聞こえるよう上げ下げする */
const LU_T = -15;
async function measureLu(ab) {
  const fs = ab.sampleRate, C = Math.min(2, ab.numberOfChannels), hop = Math.round(fs * 0.1), bins = Math.floor(ab.length / hop); if (bins < 4) return null;
  const E = new Float64Array(bins); let pk = 0;
  let f0 = 1681.974450955533, Q = 0.7071752369554196, K = Math.tan(Math.PI * f0 / fs), Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K;
  const b0 = (Vh + Vb * K / Q + K * K) / a0, b1 = 2 * (K * K - Vh) / a0, b2 = (Vh - Vb * K / Q + K * K) / a0, a1 = 2 * (K * K - 1) / a0, a2 = (1 - K / Q + K * K) / a0;
  f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / fs); a0 = 1 + K / Q + K * K; const c1 = 2 * (K * K - 1) / a0, c2 = (1 - K / Q + K * K) / a0;
  for (let c = 0; c < C; c++) {
    const x = ab.getChannelData(c); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let k = 0; k < bins; k++) {
      let e = 0; for (let i = k * hop, end = i + hop; i < end; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2, z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2; x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z; e += z * z; const a = v < 0 ? -v : v; if (a > pk) pk = a; }
      E[k] += e / hop; if (k % 400 === 399) await new Promise(r => setTimeout(r, 0));
    }
  }
  if (C === 1) for (let k = 0; k < bins; k++) E[k] *= 2; // モノラルは左右の両方から出る
  const B = []; for (let k = 0; k + 4 <= bins; k++) B.push((E[k] + E[k + 1] + E[k + 2] + E[k + 3]) / 4);
  const lu = v => -0.691 + 10 * Math.log10(v + 1e-12), avg = a => a.reduce((s, v) => s + v, 0) / a.length, on = B.filter(v => lu(v) > -70); if (!on.length) return null;
  const th = lu(avg(on)) - 10, w = on.filter(v => lu(v) > th);
  return {lu: Math.round(lu(avg(w)) * 10) / 10, pk: Math.round(20 * Math.log10(pk + 1e-6) * 10) / 10};
}
function autoDb(tr) {
  if (!S.level || !has() || typeof tr?.plus?.lu !== 'number') return 0;
  let g = Math.max(-10, Math.min(10, LU_T - tr.plus.lu));
  if (g > 0) g = Math.min(g, Math.max(0, -1 - tr.plus.pk + (osN?.live && S.snd !== 'off' ? 6 : 0))); // 音割れしないところまで。仕上げの頭おさえが働くときは、少し余分に上げる
  return Math.round(g * 10) / 10;
}

/* ========== きろく(だれが、いつ、何回滑ったか)==========
   共通の入れ物の kv に、月ごとに分けて置く('plus.runs.2026-12')。バックアップにも入る
   1件 = {id, t:始まり, s:スケーター, n:名前, x:曲, m:曲名, p:'FP'|'SP', r:どこまで流したか(%), pl:プレイリスト} */
let RUNS = [], runA = null; const runMs = new Set(), FULL = 60; // 6割より多く流したら「1回」と数える
const ymOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; };
const CUT = 4 * 3600e3; // 1日の区切りは朝4時。夜おそくの貸切は前の日、早朝の練習はその日のぶんになる
const dayOf = t => { const d = new Date(t - CUT); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
async function runsLoad(ym) { if (runMs.has(ym)) return; runMs.add(ym); const a = await getOne('kv', 'plus.runs.' + ym).catch(() => null); if (Array.isArray(a)) { const has0 = new Set(RUNS.map(r => r.id)); RUNS.push(...a.filter(r => r?.id && !has0.has(r.id))); } }
async function runsInit() { await attInit(); const d = new Date(); for (let i = 0; i < 3; i++) { await runsLoad(ymOf(+d)); d.setDate(1); d.setMonth(d.getMonth() - 1); } }
const runsSave = ym => put('kv', RUNS.filter(r => ymOf(r.t) === ym), 'plus.runs.' + ym).catch(() => {});
setInterval(() => {
  if (!isPlaying() || brk || ctx?.type !== 'pl' || !isSk(queue[qi])) { if (runA) runA.at = au.currentTime; return; }
  const x = nowTid(), c = au.currentTime; if (!runA || runA.x !== x || runA.q !== qi) { runCut(); runA = {q: qi, s: queue[qi].slice(2), x, p: nowPg, t: Date.now(), sec: 0, at: c, pl: ctx.id}; }
  const d = c - runA.at; if (d > 0 && d < 4) runA.sec += d; runA.at = c;
}, 1000);
function runCut(done) {
  const a = runA; runA = null; if (!a) return; const s = skById(a.s), tr = byId(a.x); if (!s || !tr) return;
  const len = effDur(tLen(tr)) || 1, r = done && a.sec > len * 0.5 ? 100 : Math.min(100, Math.round(a.sec / len * 100)); if (a.sec < 12 && r < FULL) return; // すぐ止めたものは残さない
  attCame(s.id, a.t); // 欠席と聞いていた人が来て滑ったら、出席に変わる
  RUNS.push({id: uid(), t: a.t, s: s.id, n: s.name, x: tr.id, m: songName(tr, s), p: a.p, r, pl: a.pl}); runsSave(ymOf(a.t)); if (view === 'rec') renderRec(); if (view === 'prep') renderPrep();
}
addEventListener('pagehide', () => runCut());
// 直近 days 日で何回滑ったか、最後はいつか
function statMap(days = 30) { const from = Date.now() - days * DAY, m = new Map(); for (const r of RUNS) if (r.r >= FULL) { const o = m.get(r.s) || m.set(r.s, {n: 0, last: 0}).get(r.s); if (r.t >= from) o.n++; if (r.t > o.last) o.last = r.t; } return m; }

/* ========== 終わる時刻 ========== */
function tillAt(p) { // 'HH:MM' → ミリ秒。日付をまたぐ貸切にも対応
  const m = /^(\d\d?):(\d\d)$/.exec(plusOf(p).till || ''); if (!m || !has()) return 0; const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); let x = +d; if (x < Date.now() - 6 * 3600e3) x += DAY; if (x > Date.now() + 18 * 3600e3) x -= DAY; return x;
}
// その時刻までに、あと何人・何巡できるか。cut=入りきらない最初の人の場所
function tillPlan(p, pl) {
  const end = tillAt(p); if (!end) return null; const now = Date.now(), left = (end - now) / 1000, o = {end, left, cut: -1, n: 0, rounds: 0, rest: 0}; if (!p.ids.length || shuffle && ctxPl() === p.id) return o;
  for (let i = 0; i < pl.ce; i++) if (pl.ends[i] != null && pl.ends[i] > left + 15 && !(pl.playing && i <= qi)) { o.cut = i; break; }
  const live = p.ids.slice(0, pl.ce).filter(e => !isRest(p.id, e)); let x = pl.playing ? pl.end : 0, pg = p.prog || 'FP', n = pl.playing ? 0 : -1;
  if (pl.playing) { o.n = pl.at.filter((a, i) => a != null && i < pl.ce && pl.ends[i] <= left + 15).length; if (o.cut >= 0) return o; pg = pg === 'FP' ? 'SP' : 'FP'; }
  for (let g = 0; g < 40 && live.length; g++) { let c = 0; for (const e of live) { x += effDur(tLen(byId(resolve(e, p.id, pg)))) + (x ? gap : 0); if (x > left + 15) break; c++; } o.n += c; if (c < live.length) { o.rest = c; break; } o.rounds++; pg = pg === 'FP' ? 'SP' : 'FP'; if (!x) break; }
  return o;
}
function tillCheck() { const p = pls.find(x => x.id === ctxPl()), e = p && tillAt(p); if (!e || Date.now() < e - 60000 || tillCheck.d === e) return; tillCheck.d = e; toast(t('p.tillOver', {h: clock(new Date(e))}), 7000); chime('one'); }
function openTill(a) {
  if (!need('auto')) return; const p = curP(); if (!p) return toast(t('a.needOrder'), 3500);
  const cur = plusOf(p).till || '', near = m => { const d = new Date(Date.now() + m * 60000); d.setMinutes(Math.round(d.getMinutes() / 5) * 5, 0, 0); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  const set = async v => { await patchPl(p, {plus: {...p.plus, till: v || undefined}}); renderPl(); renderPrep(); };
  openPop(a, `<b>${t('p.till')}</b><p class="mut">${t('p.tillD')}</p><input type="time" class="tmi" value="${cur || near(60)}" aria-label="${esc(t('p.till'))}"><div class="chs wrapc">${[45, 60, 75, 90, 120].map(m => `<button data-m="${m}">${t('p.inMin', {n: m})}</button>`).join('')}</div><div class="row"><button class="q" data-a="off" ${cur ? '' : 'disabled'}>${t('p.tillOff')}</button><button class="go" data-a="ok">${t('a.decide')}</button></div>`, b => {
    const i = b.querySelector('input'); b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.m) { i.value = near(+x.dataset.m); return; } if (x.dataset.a) { closePop(); set(x.dataset.a === 'ok' ? i.value : ''); } };
  }, 'msg');
}

/* ========== 順番のきめかた ========== */
async function reorder(kind) {
  if (guard() || !need('auto') || await changedNow()) return; const p = curP(); if (!p || p.ids.length < 2) return toast(t('p.need2'), 3000);
  const live = ctxPl() === p.id && qi >= 0 && (isPlaying() || wantPlay || !!gapT || !!brk), keep = live ? qi + 1 : 0, all = asItems(p), head = all.slice(0, keep); let rest = all.slice(keep); if (rest.length < 2) return toast(t('p.need2'), 3000);
  const nm = x => isSk(x.e) ? skById(x.e.slice(2)) : null; let msg = '';
  if (kind === 'fair') { // さいきん滑った回数が少ない人から。同じなら、前に滑ってから長くたっている人から
    const m = statMap(30), k = x => m.get(nm(x)?.id) || {n: 0, last: 0}; if (![...m.values()].some(v => v.n)) return toast(t('p.noRec'), 5000);
    rest.sort((a, b) => k(a).n - k(b).n || k(a).last - k(b).last || a.from - b.from); msg = t('p.fairDone');
  }
  if (kind === 'cont') { // 前の練習で、最後に滑った人の次から
    const ds = RUNS.filter(r => r.r >= FULL && dayOf(r.t) !== dayOf(Date.now())), last = ds.filter(r => r.pl === p.id).at(-1) || ds.at(-1); if (!last) return toast(t('p.noRec2'), 5000);
    const d = dayOf(last.t), same = ds.filter(r => dayOf(r.t) === d).sort((a, b) => a.t - b.t).at(-1), i = rest.findIndex(x => nm(x)?.id === same.s); if (i < 0) return toast(t('p.contNo', {n: same.n}), 5000);
    rest = [...rest.slice(i + 1), ...rest.slice(0, i + 1)]; msg = t('p.contDone', {n: same.n});
  }
  if (kind === 'abc') { abcSort(rest, x => ({s: nm(x), n: entName(x.e)})); msg = t('p.abcDone'); }
  if (kind === 'lot') { for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } msg = t('p.lotDone'); }
  if (!(await setOrder(p, [...head, ...rest], {brkPos: true}))) return; logOp(msg);
  if (kind === 'lot') await lottery(rest.map(x => x.e), keep); renderPrep(); flipIn(); toast(msg, 3200, undoAct());
}
const rnd = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch { return Math.random(); } };
function flipIn() { const l = $('ordList'); l.classList.remove('deal'); void l.offsetWidth; l.classList.add('deal'); setTimeout(() => l.classList.remove('deal'), 1100); }
// くじ引きの演出。1番から順に決まっていく。押すと飛ばせる
function lottery(ents, from = 0) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || ents.length < 2) return Promise.resolve();
  return new Promise(res => {
    const L1 = openLayer('lot', `<h2>${t('p.lotT')}</h2><div class="lotg">${ents.map((e, i) => `<div class="lc"><i class="n">${from + i + 1}</i><b></b></div>`).join('')}</div>`, {back: 'mid', onClose: () => { clearInterval(iv); res(); }}), cs = [...L1.box.querySelectorAll('.lc')], per = Math.max(70, Math.min(230, 2600 / ents.length)), t0 = performance.now() + 550;
    const iv = setInterval(() => { const k = Math.floor((performance.now() - t0) / per); cs.forEach((c, i) => { const b = c.querySelector('b'); if (i <= k) { if (!c.classList.contains('ok')) { c.classList.add('ok'); b.textContent = entName(ents[i]); } } else b.textContent = entName(ents[Math.floor(Math.random() * ents.length)]); }); if (k > ents.length) { clearInterval(iv); setTimeout(() => L1.close(), 900); } }, 60);
    L1.box.onclick = () => L1.close();
  });
}

/* ========== 休憩・整氷・練習時間 ========== */
const BRK = {ice: ['ice', 10], rest: ['cup', 5], warm: ['whistle', 6], etc: ['timer', 5]};
const brkName = b => b.name || t('p.brk.' + b.k, {n: b.min});
const minTxt = m => t('p.min', {n: Number.isInteger(m) ? m : m.toFixed(1)});
async function setBrks(p, list) { await patchPl(p, {plus: {...p.plus, brk: list.length ? list : undefined}}); renderPl(); renderPrep(); renderStage(); }
function openBrk(anchor, at, id) { // 新しく入れる / 直す
  if (guard() || !need('auto')) return; const p = curP(); if (!p) return; const old = brks(p).find(b => b.id === id), f = old ? {...old} : {id: uid(), k: 'ice', min: 10, name: '', at};
  const body = () => `<b>${t(old ? 'p.brkEdit' : 'p.brkAdd')}</b><div class="bks">${Object.keys(BRK).map(k => `<button data-k="${k}" class="${f.k === k ? 'on' : ''}" aria-pressed="${f.k === k}">${ic(BRK[k][0])}<span>${t('p.brkk.' + k)}</span></button>`).join('')}</div>
    <div class="tr"><span>${t('p.brkLen')}</span><span class="stp"><button data-d="-1" aria-label="−">−</button><b>${minTxt(f.min)}</b><button data-d="1" aria-label="＋">+</button></span></div><label class="fld"><span>${t('p.brkNm')}</span><input type="text" maxlength="20" value="${esc(f.name || '')}" placeholder="${esc(t('p.brk.' + f.k, {n: f.min}))}"></label>
    <div class="row">${old ? `<button class="q" data-a="del">${ic('trash')}${t('a.takeOff')}</button><span class="sp"></span>` : ''}<button class="go" data-a="ok">${t(old ? 'a.decide' : 'p.brkPut')}</button></div>`;
  openPop(anchor, body(), b => {
    b.oninput = e => { if (e.target.type === 'text') f.name = e.target.value.trim(); };
    b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.k) { f.k = x.dataset.k; f.min = BRK[f.k][1]; b.innerHTML = body(); } if (x.dataset.d) { f.min = Math.max(1, Math.min(60, f.min + +x.dataset.d)); b.innerHTML = body(); }
      if (x.dataset.a) { closePop(); setBrks(p, x.dataset.a === 'del' ? brks(p).filter(y => y.id !== f.id) : old ? brks(p).map(y => y.id === f.id ? f : y) : [...brks(p), f]); } };
  }, 'msg');
}

/* ========== 試合・発表会 ========== */
function openEvent() {
  if (guard() || !need('event')) return; const src = curP(), ents = (src?.ids || []).filter(isSk).filter((e, i, a) => a.indexOf(e) === i && !isRest(src.id, e)); if (ents.length < 2) return toast(t('p.evNeed'), 4500); closePop();
  const f = {name: t('p.evName', {d: new Date().toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric'})}), how: 'lot', pg: src.prog || 'FP', g: 6, warm: 6, ice: 2, iceM: 10}, L1 = openSheet(t('p.evT'), '', {cls: 'ev', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok></button>`}), b = L1.box.querySelector('.sb');
  const build = () => { const g = [], k = Math.max(1, Math.ceil(ents.length / f.g)), base = Math.floor(ents.length / k); let ex = ents.length % k; for (let i = 0; i < k; i++) g.push(base + (i >= k - ex ? 1 : 0)); return g; }; // 人数の差が1人までになるよう、後ろのグループを多くする
  const secs = () => { const g = build(), song = ents.reduce((s, e) => s + effDur(tLen(byId(resolve(e, src.id, f.pg)))), 0); return song + ents.length * 30 + g.length * f.warm * 60 + (f.ice ? Math.floor((g.length - 1) / f.ice) * f.iceM * 60 : 0); };
  const seg = (k, o) => `<span class="seg" data-k="${k}">${o.map(([v, l]) => `<button data-v="${v}" class="${String(f[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`, st = (k, v) => `<span class="stp" data-n="${k}"><button data-d="-1" aria-label="−">−</button><b>${v}</b><button data-d="1" aria-label="＋">+</button></span>`, row = (l, d, c) => `<div class="set-r"><div class="set-l"><b>${l}</b>${d ? `<span class="set-d">${d}</span>` : ''}</div>${c}</div>`;
  const draw = () => {
    const g = build(); b.innerHTML = `<label class="fld"><span>${t('p.evNm')}</span><input type="text" maxlength="30" value="${esc(f.name)}"></label>` + row(t('p.evOrd'), t('p.evOrdD', {n: ents.length}), seg('how', [['lot', t('p.lot')], ['now', t('p.evNow')]])) + row(t('a.schProg'), '', seg('pg', [['FP', 'FP'], ['SP', 'SP']])) + row(t('p.evG'), t('p.evGD', {a: g.join('・')}), st('g', t('a.nPeople', {n: f.g})))
      + row(t('p.evW'), t('p.evWD'), st('warm', f.warm ? minTxt(f.warm) : t('off'))) + row(t('p.brkk.ice'), t('p.evID'), seg('ice', [[0, t('none')], [1, t('p.evI1')], [2, t('p.evI2')], [3, t('p.evI3')]])) + (f.ice ? row(t('p.evIM'), '', st('iceM', minTxt(f.iceM))) : '') + `<p class="evs">${t('p.evSum', {g: g.length, n: ents.length, h: hmTxt(secs())})}</p><p class="set-d">${t('p.evNote')}</p>`;
    L1.box.querySelector('[data-ok]').textContent = t(f.how === 'lot' ? 'p.evGoLot' : 'p.evGo');
  };
  draw(); b.oninput = e => { if (e.target.type === 'text') f.name = e.target.value.trim(); };
  b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.v) { const k = x.parentElement.dataset.k; f[k] = k === 'ice' ? +x.dataset.v : x.dataset.v; } if (x.dataset.d) { const k = x.parentElement.dataset.n, r = {g: [2, 12], warm: [0, 15], iceM: [5, 30]}[k]; f[k] = Math.max(r[0], Math.min(r[1], f[k] + +x.dataset.d)); } draw(); };
  L1.box.querySelector('[data-ok]').onclick = async () => {
    const ord = ents.slice(); if (f.how === 'lot') for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    const g = build(), bk = []; let at = 0; g.forEach((n, i) => { if (i && f.ice && i % f.ice === 0) bk.push({id: uid(), k: 'ice', min: f.iceM, name: '', at}); if (f.warm) bk.push({id: uid(), k: 'warm', min: f.warm, name: t('p.evWarm', {g: i + 1, n: f.warm}), at}); at += n; });
    const p = {id: uid(), name: f.name || t('p.evT'), ids: ord, prog: f.pg, round: 1, cycle: 0, plus: {ev: 1, brk: bk}}; pls.push(p); await put('playlists', p); L1.close(); await selectPl(p.id); if (f.how === 'lot') await lottery(ord); renderAll(); flipIn(); toast(t('p.evDone', {n: p.name}), 4000);
  };
}
const hmTxt = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? t('p.hm', {h, m: m % 60}) : t('p.min', {n: m}); };
// 試合:次の人を呼び、始める合図を待つ。呼ばれてから30秒以内に位置につくのがきまり
let evCall = 0;
function evReady() { if (Date.now() - endAt < 1500 || qi < 0) return; evCall = Date.now(); renderStage(); if (callOn()) { const s = isSk(queue[qi]) ? skById(queue[qi].slice(2)) : null; if (s) callSkater(s, nowPg, qi + 1); } }
const evLeft = () => evCall ? Math.max(0, 30 - (Date.now() - evCall) / 1000) : 0;

/* ========== 名前コール ==========
   端末の声で読むか、録音した声を流す。録音は kv の 'plus.voice.<スケーター>' に置く(バックアップにも入る) */
const callOn = () => S.call !== 'off' && has();
if (S.speak) { if (S.call === 'off') S.call = 'name'; S.speak = false; saveS(); } // αの「名前の読み上げ」を引き継ぐ
const voiceKey = id => 'plus.voice.' + id;
function say(txt) {
  return new Promise(res => {
    if (!('speechSynthesis' in window) || !txt) return res(); let done = false; const fin = () => { if (!done) { done = true; res(); } };
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = {ja: 'ja-JP', en: 'en-US', ko: 'ko-KR', zht: 'zh-TW', zhs: 'zh-CN'}[L]; u.rate = 0.95; u.volume = Math.max(0.2, volume);
      const vs = speechSynthesis.getVoices().filter(v => v.lang?.replace('_', '-').toLowerCase().startsWith(u.lang.slice(0, 2))), v = (navigator.onLine ? null : vs.find(x => x.localService)) || vs.find(x => x.lang.replace('_', '-') === u.lang) || vs[0]; if (v) u.voice = v;
      u.onend = fin; u.onerror = fin; speechSynthesis.speak(u); setTimeout(fin, 9000);
    } catch { fin(); }
  });
}
async function playClip(url) {
  initAudio(); if (!actx) return; await actx.resume?.().catch(() => {}); const buf = await actx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  return new Promise(res => { const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = buf; g.gain.value = 1.4; s.connect(g).connect(actx.destination); s.onended = res; s.start(); setTimeout(res, buf.duration * 1000 + 800); });
}
async function callSkater(s, pg, no) {
  const p = pls.find(x => x.id === ctxPl()), full = S.call === 'full', prog = t(pg === 'SP' ? 'a.short' : 'a.free');
  if (S.callWho === 'rec' && plusOf(s).v) { const u = await getOne('kv', voiceKey(s.id)).catch(() => null); if (u) { try { await playClip(u); return; } catch (e) { logErr('play', e, 'voice'); } } }
  const nx = full ? upcoming(1)[0] : null, ns = nx && isSk(nx.e) ? skById(nx.e.slice(2)) : null, nm = s.yomi || s.name;
  await say(no ? t('p.sayNo', {i: no, n: nm, c: s.club || ''}) : t('p.say', {n: nm, p: prog}) + (ns ? ' ' + t('p.sayNext', {n: ns.yomi || ns.name}) : ''));
}
async function brkSay(b, k) { if (!callOn()) return; await say(k === 'one' ? t('p.sayOne') : k === 'end' ? t('p.sayEnd', {n: brkName(b)}) : t('p.sayBrk', {n: b.name || t('p.brkk.' + b.k), m: b.min})); }
// 合図の音。go=始まり、one=残り1分、end=終わり
function chime(k) {
  initAudio(); if (!actx) return; const t0 = actx.currentTime + 0.05, out = actx.createGain(); out.gain.value = 0.5 * Math.max(0.15, volume); out.connect(actx.destination);
  ({go: [[659, 0], [988, 0.18]], one: [[784, 0]], end: [[988, 0], [988, 0.26], [1319, 0.52]]}[k] || []).forEach(([f, d]) => [1, 2.76, 5.4].forEach((m, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime([0.5, 0.14, 0.05][i], t0 + d + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d + 1.3 / (i + 1)); o.connect(g).connect(out); o.start(t0 + d); o.stop(t0 + d + 1.4); }));
}
// 録音(6秒まで)
let recNow = null;
async function voiceRec(s, btn, done) {
  if (!need('call')) return; if (recNow) return recNow.stop(); if (pvStop()) return;
  let st; try { st = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true}}); } catch { return toast(t('p.micNo'), 5000); }
  const mr = new MediaRecorder(st, {audioBitsPerSecond: 48000}), parts = [], t0 = Date.now(); btn.classList.add('rec'); mr.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const iv = setInterval(() => { const l = 6 - (Date.now() - t0) / 1000; const x = btn.querySelector('span'); if (x) x.textContent = t('p.recStop', {n: Math.max(0, Math.ceil(l))}); if (l <= 0) recNow?.stop(); }, 100);
  recNow = {stop() { if (mr.state !== 'inactive') mr.stop(); }};
  mr.onstop = async () => { clearInterval(iv); st.getTracks().forEach(x => x.stop()); recNow = null; btn.classList.remove('rec'); const b = new Blob(parts, {type: mr.mimeType}); if (b.size < 800) return done?.(); const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); await put('kv', url, voiceKey(s.id)); await setPlus('skaters', s, {v: 1}); toast(t('p.recOk')); done?.(); };
  mr.start();
}

/* ========== 部分練習(しるし・くり返し・速さ)==========
   しるしは曲の plus.cue = [{t:秒, n:名前}] に置く */
const cuesOf = tr => has() && plusOf(tr).cue || [];
const cueName = c => c.n || fmt(c.t);
async function setCues(tr, a) { await setPlus('tracks', tr, {cue: a.length ? a.slice().sort((x, y) => x.t - y.t) : undefined}); drawCues(); }
function playCue(c, loop) { // しるしのところから流す
  const tr = byId(nowTid()); if (!tr || brk) return; const a = cuesOf(tr), n = a[a.findIndex(x => x.t === c.t) + 1]; setLoop(loop ? {a: c.t, b: (n ? n.t : curEndAt()) - 0.05} : null);
  const go = () => { seekTo(c.t); if (!isPlaying()) playSafe(); }; curUrl ? go() : 0; logOp(t('p.fromCue', {n: cueName(c)}));
}
function drawCues() { // 下の波形の上に立てる旗
  const box = $('cues'), tr = brk ? null : byId(nowTid()), full = au.duration || tr?.dur || 0; if (!box) return; if (!tr || !full) { box.innerHTML = ''; return; }
  box.innerHTML = cuesOf(tr).map((c, i) => `<button class="cue${loopR?.a === c.t ? ' lp' : ''}" data-cue="${i}" style="left:${c.t / full * 100}%" title="${esc(cueName(c))}">${ic(loopR?.a === c.t ? 'loop' : 'flag')}<span>${esc(cueName(c))}</span></button>`).join('');
}
function openCue() {
  if (!need('cue')) return; const tr = byId(nowTid()); if (!tr || brk) return toast(t('p.cueNeed'), 3500); closePop();
  const L1 = openSheet(t('p.cueT'), `<div class="cuh"><b>${esc(entName(queue[qi]))}</b><span>${pgTag(nowPg && isSk(queue[qi]) ? nowPg : null)}${esc(isSk(queue[qi]) ? songName(tr, skById(queue[qi].slice(2))) : tr.title)}</span></div>
    <div class="cuw"><canvas></canvas><div class="cuf"></div><i class="cup"></i></div><div class="cut"><span class="n" data-c>0:00</span><span class="n">${fmt(tr.dur)}</span></div>
    <div class="cub"><button class="q big" data-s="-5">${ic('undo')}${t('p.back5')}</button><button class="q big" data-pp></button><button class="go big" data-add>${ic('flag')}${t('p.cueAdd')}</button></div><div class="cul"></div>
    <div class="set-r"><div class="set-l"><b>${t('p.tempo')}</b><span class="set-d">${t('p.tempoD')}</span></div><span class="seg tmp">${[80, 90, 95, 100, 105, 110].map(v => `<button data-tp="${v}">${v}%</button>`).join('')}</span></div>`, {cls: 'cues', onClose: () => { cancelAnimationFrame(raf); cancelAnimationFrame(raf0); }}), b = L1.box, cv = b.querySelector('canvas'), W0 = b.querySelector('.cuw'); let raf = 0, raf0 = 0;
  const list = () => { const a = cuesOf(tr); b.querySelector('.cul').innerHTML = a.length ? a.map((c, i) => `<div class="cur${loopR?.a === c.t ? ' on' : ''}" data-i="${i}"><button class="cug" data-a="go">${ic('play')}<b>${esc(cueName(c))}</b><small class="n">${fmt(c.t)}</small></button><button class="q sm" data-a="loop" aria-pressed="${loopR?.a === c.t}">${ic('loop')}<span>${t('p.loop')}</span></button><button class="ib" data-a="ed" aria-label="${esc(t('change'))}">${ic('edit')}</button></div>`).join('') : `<p class="mut">${t('p.cueNone')}</p>`; b.querySelector('.cuf').innerHTML = a.map(c => `<i style="left:${c.t / (tr.dur || 1) * 100}%"></i>`).join(''); b.querySelectorAll('[data-tp]').forEach(x => x.classList.toggle('on', Math.round(tempo * 100) === +x.dataset.tp)); };
  const wave = () => { const w = cv.clientWidth, h = cv.clientHeight, d = devicePixelRatio || 1; if (!w) return; cv.width = w * d; cv.height = h * d; const g = cv.getContext('2d'); g.scale(d, d); const cs = getComputedStyle(cv), v = waveOf(tr.id) || Array(60).fill(0.3); paintWave(g, v, w, h, 'bar', 0, 0, w, 1, [cs.color, cs.color, cs.color]); };
  const tick = () => { raf = requestAnimationFrame(tick); const x = au.currentTime; b.querySelector('.cup').style.left = x / (au.duration || tr.dur || 1) * 100 + '%'; b.querySelector('[data-c]').textContent = fmt(x); const on = isPlaying(), pp = b.querySelector('[data-pp]'); if (pp.dataset.on !== String(on)) { pp.dataset.on = on; pp.innerHTML = ic(on ? 'pause' : 'play') + t(on ? 'prac.pause' : 'prac.play'); } };
  W0.onpointerdown = e => { const r = W0.getBoundingClientRect(), at = ev => seekTo(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (au.duration || 0)); W0.setPointerCapture(e.pointerId); if (loopR) { setLoop(null); list(); } at(e); W0.onpointermove = at; W0.onpointerup = W0.onpointercancel = () => { W0.onpointermove = null; }; };
  b.addEventListener('click', async e => {
    const x = e.target.closest('button'); if (!x) return;
    if ('pp' in x.dataset) { toggle(); renderStage(); return; } if (x.dataset.s) return seekTo(Math.max(0, au.currentTime + +x.dataset.s));
    if (x.dataset.tp) { setTempo(x.dataset.tp / 100); return list(); }
    if ('add' in x.dataset) { const tt = Math.round(au.currentTime * 10) / 10, a = cuesOf(tr); if (a.some(c => Math.abs(c.t - tt) < 0.6)) return toast(t('p.cueDup')); if (a.length >= 12) return toast(t('p.cueMax')); const nm = [t('p.c1'), t('p.c2'), t('p.c3'), t('p.c4')].find(n => !a.some(c => c.n === n)) || ''; await setCues(tr, [...a, {t: tt, n: nm}]); return list(); }
    const r = x.closest('.cur'); if (!r) return; const c = cuesOf(tr)[+r.dataset.i]; if (x.dataset.a === 'go') { playCue(c); list(); drawCues(); } if (x.dataset.a === 'loop') { loopR?.a === c.t ? setLoop(null) : playCue(c, true); list(); drawCues(); }
    if (x.dataset.a === 'ed') cueEdit(x, tr, c, list);
  }); list(); raf0 = requestAnimationFrame(wave); tick();
}
function cueEdit(anchor, tr, c, done) {
  const f = {...c}, body = () => `<div class="chs wrapc">${[1, 2, 3, 4, 5, 6].map(i => t('p.c' + i)).map(n => `<button data-n="${esc(n)}" class="${f.n === n ? 'on' : ''}">${esc(n)}</button>`).join('')}</div><label class="fld"><span>${t('name')}</span><input type="text" maxlength="14" value="${esc(f.n)}"></label><div class="tr"><span>${t('p.cueAt')}</span><span class="stp"><button data-d="-0.5">−</button><b class="n">${fmt(f.t)}<small>.${Math.floor(f.t % 1 * 10)}</small></b><button data-d="0.5">+</button></span></div><div class="row"><button class="q" data-a="del">${ic('trash')}${t('a.del')}</button><span class="sp"></span><button class="go" data-a="ok">${t('a.decide')}</button></div>`;
  openPop(anchor, body(), b => { b.oninput = e => { f.n = e.target.value.trim(); }; b.onclick = async e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.n) { f.n = x.dataset.n; b.innerHTML = body(); } if (x.dataset.d) { f.t = Math.max(0, Math.min((tr.dur || 1) - 1, Math.round((f.t + +x.dataset.d) * 10) / 10)); b.innerHTML = body(); seekTo(f.t); } if (x.dataset.a) { closePop(); if (loopR?.a === c.t) setLoop(null); await setCues(tr, x.dataset.a === 'del' ? cuesOf(tr).filter(y => y.t !== c.t) : cuesOf(tr).map(y => y.t === c.t ? f : y)); done(); } }; }, 'msg');
}

/* ========== 画像にして送る・印刷する ========== */
const INK = '#0a1f3c', SUBC = '#51677e', FPC = '#0a5bd3', SPC = '#d01f40', KICK = '#ffc72c';
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const fitT = (g, s, w) => { s = String(s ?? ''); if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = [...s].slice(0, -1).join(''); return s + '…'; };
async function sheetHead(g, W, title, sub, from) { // 共通の見出し。クラブの名前とロゴが入る。from:ほかのクラブの端末から来た表には、この端末のロゴを付けない
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, 1e4); g.fillStyle = INK; g.fillRect(0, 0, W, 232); g.fillStyle = KICK; g.fillRect(0, 232, W, 7);
  let x = 60; const l = !from && logoImg(); if (l) { const i = new Image(); i.src = l; try { await i.decode(); const h = 92, w = Math.min(200, i.naturalWidth / i.naturalHeight * h); g.fillStyle = '#fff'; rr(g, x - 8, 62, w + 16, h + 16, 18); g.fill(); g.drawImage(i, x, 70, w, h); x += w + 40; } catch {} }
  g.fillStyle = '#a9bfd4'; g.font = '700 30px Seed,sans-serif'; g.textBaseline = 'alphabetic'; g.fillText(fitT(g, sub, W - x - 60), x, 92); g.fillStyle = '#fff'; g.font = '700 62px Seed,sans-serif'; g.fillText(fitT(g, title, W - x - 60), x, 168);
}
const tagPg = (g, p, x, y, h = 38) => { if (!p) return 0; g.fillStyle = p === 'SP' ? SPC : FPC; rr(g, x, y - h / 2, h * 1.5, h, 9); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${h * 0.62}px Seed,sans-serif`; g.textAlign = 'center'; g.fillText(p, x + h * 0.75, y + h * 0.22); g.textAlign = 'left'; return h * 1.5; };
const footT = (g, W, H, s) => { g.fillStyle = '#8a9bad'; g.font = '400 24px Seed,sans-serif'; g.fillText(s, 60, H - 34); g.textAlign = 'right'; g.font = '700 24px Seed,sans-serif'; g.fillText('OTOBAKO plus', W - 60, H - 34); g.textAlign = 'left'; };
async function orderCanvas(p) {
  await Promise.all(['400 24px Seed', '700 24px Seed', '400 24px SeedN', '700 24px SeedN'].map(f => document.fonts.load(f, 'あ1').catch(() => {})));
  const pl = plan(p), rows = rowsOf(p).filter(r => r.k !== 'e' || !isRest(p.id, r.e)), two = rows.length > 24, W = two ? 1500 : 1080, per = two ? Math.ceil(rows.length / 2) : rows.length, rh = two ? 74 : Math.max(74, Math.min(96, 1900 / per)), H = Math.round(300 + per * rh + 110), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), now = Date.now(), d = new Date();
  await sheetHead(g, W, p.name, [d.toLocaleDateString(LOCALE[L], {month: 'long', day: 'numeric', weekday: 'short'}), S.club.trim()].filter(Boolean).join('  '));
  const cw = (W - 120 - (two ? 60 : 0)) / (two ? 2 : 1), fr = p.ids.findIndex((e, i) => !isRest(p.id, e)); let no = 0;
  rows.forEach((r, i) => {
    const c = Math.floor(i / per), x = 60 + c * (cw + 60), y = 284 + (i % per) * rh, m = y + rh / 2; if (i % per) { g.fillStyle = '#e3ebf1'; g.fillRect(x, y, cw, 2); }
    if (r.k === 'b') { g.fillStyle = '#eef4f8'; rr(g, x, y + 8, cw, rh - 16, 16); g.fill(); g.fillStyle = SUBC; g.font = '700 30px Seed,sans-serif'; g.fillText(brkName(r.b), x + 92, m + 11); g.textAlign = 'right'; g.fillText(minTxt(r.b.min), x + cw - 20, m + 11); g.textAlign = 'left'; return; }
    const v = entView(r.e, p.prog || 'FP'), s = isSk(r.e) ? skById(r.e.slice(2)) : null, at = pl.at[r.i]; no++;
    g.fillStyle = s ? colOf(s) : '#8a9bad'; rr(g, x + 6, m - 26, 62, 52, 17); g.fill(); g.fillStyle = '#fff'; g.font = '700 30px SeedN,Seed,sans-serif'; g.textAlign = 'center'; g.fillText(no, x + 37, m + 11); g.textAlign = 'left';
    let nx = x + 92; g.fillStyle = INK; g.font = '700 42px Seed,sans-serif'; const nm = fitT(g, v.name, cw * 0.46); g.fillText(nm, nx, m + 15); nx += g.measureText(nm).width + 22; nx += tagPg(g, v.pg, nx, m, 36) + 12; g.fillStyle = SUBC; g.font = '400 25px Seed,sans-serif'; g.fillText(fitT(g, v.song, x + cw - 130 - nx), nx, m + 9);
    g.fillStyle = INK; g.font = '700 36px SeedN,Seed,sans-serif'; g.textAlign = 'right'; g.fillText(at != null || r.i === fr ? clock(new Date(now + (at || 0) * 1000)) : i <= qi && pl.playing ? '✓' : '', x + cw - 8, m + 13); g.textAlign = 'left';
  }); footT(g, W, H, t('p.shNote')); return cv;
}
// 下見(ほかのページの中に埋めこまれた画面)では、保存・印刷・録音・別の画面を開くことができない。だまって失敗しないよう、そう伝える
const pvStop = () => self !== top && (toast(t('p.pvNo'), 7000), true);

/* ========== おとばこノート(保護者向けアプリ)の「クラブの受付」==========
   受付は、同じブラウザの同じ入れ物に、スケーター・曲・出欠を書き足す。plus は、画面に戻ったときに読み直す(syncShared と attSync)
   受付の置き場所を変えるときは、下の1行だけ直す */
const NOTE_URL = 'https://satoki0912.github.io/OtobakoNote/club.html';
const noteBox = (msg, go) => new Promise(res => { const L1 = openLayer('ask', `<p>${esc(msg).replace(/\n/g, '<br>')}</p><div class="sf"><button class="q" data-x>${t('close')}</button><button class="pri" data-go autofocus>${t('nt.open')}</button></div>`, {back: 'mid', onClose: v => { res(); if (v) go(); }}); L1.box.querySelector('[data-go]').onclick = () => L1.close(true); });
// とうろくファイルを、まちがえてこちらに入れたとき
const noteFile = () => noteBox(t('nt.file'), openNote);
function openNote() { // 曲を流しているあいだ(曲と曲の間・開始前・休憩も)と、ロック中は、開く前に確かめる
  if (pvStop()) return; const on = isPlaying() || wantPlay || !!gapT || !!cdT || !!brk; if (on || locked()) noteBox(t(on ? 'nt.play' : 'nt.lock'), noteGo); else noteGo();
}
// ネットが無くても、前に開いたことがあれば、端末に残っているぶんで開ける
const noteKept = async () => { try { return !!(await navigator.serviceWorker.getRegistration(NOTE_URL))?.active && !!(await caches.match(NOTE_URL, {ignoreSearch: true})); } catch { return false; } };
async function noteGo() {
  const off = () => toast(t('nt.off'), 7000); if (!navigator.onLine && !(await noteKept())) return off();
  const w = isIOS && navigator.standalone ? null : window.open(NOTE_URL + '#', 'otobakoNote'); // もう開いていれば、その画面に移るだけ(# を付けると、書きかけの文が消えない)
  if (!w) { const a = document.createElement('a'); a.href = NOTE_URL; a.target = '_blank'; document.body.append(a); a.click(); a.remove(); } if (!navigator.onLine) return;
  try { await fetch(NOTE_URL, {method: 'HEAD', mode: 'no-cors', cache: 'no-store'}); } catch { // Wi-Fi にはつながっていても、ネットに出られないとき
    let ok = false; try { ok = w.location.pathname.endsWith('.html') && w.document.readyState !== 'loading'; } catch {} if (ok || await noteKept()) return; try { w?.close(); } catch {} off();
  }
}
async function shareSheet(cv, name, o = {}) {
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], name.replace(/[\\/:*?"<>|\s]+/g, '_') + '.png', {type: 'image/png'}), u = URL.createObjectURL(blob); let can = false; try { can = !!navigator.canShare?.({files: [file]}); } catch {}
  const L1 = openSheet(o.t || t('p.shT'), `<img class="shi" src="${u}" alt="${esc(name)}"><p class="set-d">${o.d ? esc(o.d) + '<br>' : ''}${t('p.shD')}</p>`, {cls: 'share', foot: `<button class="q" data-a="print">${ic('print')}${t('p.print')}</button><button class="${can ? 'q' : 'go'}" data-a="save">${ic('backup')}${t('p.save')}</button>${can ? `<button class="go" data-a="send">${ic('share')}${t('p.send')}</button>` : ''}`, onClose: () => setTimeout(() => URL.revokeObjectURL(u), 60000)});
  L1.box.addEventListener('click', async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'send') { try { await navigator.share({files: [file], title: name}); } catch (x) { if (x?.name !== 'AbortError') { bkDownload(file); toast(t('p.shSaved')); } } } if (a === 'save') { if (pvStop()) return; bkDownload(file); toast(t('p.shSaved')); } if (a === 'print') { if (pvStop()) return; printImg(u); } });
}
function printImg(u) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-9999px;width:800px;height:1100px'; document.body.append(f); const d = f.contentDocument; d.write('<style>@page{margin:10mm}body{margin:0;text-align:center}img{max-width:100%;max-height:97vh}</style>'); const i = d.createElement('img'); i.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }; i.src = u; d.body.append(i); }
async function shareOrder() { if (!need('share')) return; const p = curP(); if (!p?.ids.length) return toast(t('a.needOrder'), 3500); shareSheet(await orderCanvas(p), `${p.name}_${dayOf(Date.now() + CUT)}`); }

/* ========== リンクボード(氷の上から見える大きな表示)==========
   もう1つの画面(テレビなど)には board.html を開き、同じ端末の中だけのやりとり(BroadcastChannel)で中身を送る */
let bdC = null, bdAt = 0, bdK = ''; try { bdC = new BroadcastChannel('otobako-plus-board'); bdC.onmessage = e => { if (e.data === 'hello' || e.data === 'full') { const f = !bdAt; if (f || e.data === 'full') bdK = ''; bdAt = Date.now(); boardPost(); if (f) toast(t('p.bdOn')); } if (e.data === 'bye') bdAt = 0; }; } catch {}
function boardMsg() {
  const p = curP(), cp = ctx?.type === 'pl' ? pls.find(x => x.id === ctx.id) : null, one = (e, pg) => { const v = entView(e, pg), s = isSk(e) ? skById(e.slice(2)) : null; return {n: v.name, pg: v.pg, song: v.song, club: v.club, c: s ? colOf(s) : ''}; };
  const m = {club: S.club.trim(), tint: has() ? S.tint : 'ice', mode: S.mode, lang: L, w: {next: t('nextLabel'), then: t('a.then'), left: t('a.left'), ready: t('a.ready'), last: t('a.lastOne'), wait: t('p.bdWait')}, st: 'none', next: []};
  let up = upcoming(3); const f = p?.ids.length ? firstIdx(p) : -1;
  if (brk) { const b = brkNow(); m.st = 'brk'; m.now = {n: brkName(b)}; m.left = brkLeft(); m.dur = b.min * 60; const q = pls.find(x => x.id === brk.pl), l = q ? q.ids.map((e, i) => ({e, i})).slice(brk.to).filter(x => !isRest(q.id, x.e)) : []; m.next = l.slice(0, 2).map(x => one(x.e, q.prog || 'FP')); return m; }
  if (qi >= 0 && queue[qi] != null) { let pg = nowPg || cp?.prog || 'FP', e = queue[qi]; if (gapT && up.length) { const n = up.shift(); e = n.e; pg = n.prog; } m.now = one(e, pg); m.st = cdT ? 'cd' : gapT ? 'gap' : isPlaying() ? 'play' : au.currentTime > trS(byId(nowTid())) + 0.5 ? 'pause' : 'ready'; m.left = cdT ? cdLeft : gapT ? (gapEnd - Date.now()) / 1000 : Math.max(0, curEndAt() - au.currentTime) / tempo; m.dur = tLen(byId(nowTid())); m.next = up.slice(0, 2).map(u => one(u.e, u.prog)); }
  else if (f >= 0) { m.now = one(p.ids[f], p.prog || 'FP'); m.st = 'ready'; m.left = m.dur = entryDur(p.ids[f], p.id); m.next = p.ids.slice(f + 1).filter(e => !isRest(p.id, e)).slice(0, 2).map(e => one(e, p.prog || 'FP')); }
  return m;
}
function boardPost() { if (bdC && bdAt) { if (Date.now() - bdAt > 12000) { bdAt = 0; return; } const m = boardMsg(), id = brk ? '' : nowTid() || '', k = [id, S.tint, logoImg().length, wvM[id]?.[0] || 0].join(); if (k !== bdK) { bdK = k; m.logo = logoImg(); m.tr = null; if (id) { const T = traceOf(id, 2000, 2000, 400, 0); m.tr = [T.X, T.Y].map(a => Array.from(a, v => Math.round(v - 1000) / 1000)); } } try { bdC.postMessage(m); } catch {} } } // ロゴと軌跡は、変わったときだけ送る
setInterval(boardPost, 500);
async function openBoard(a) {
  if (!need('board')) return;
  openMenu(a, [{ic: 'full', label: t('p.bdHere'), sub: t('p.bdHereD'), run: () => bigOn(true)}, {ic: 'board', label: t('p.bdOther'), sub: t('p.bdOtherD'), run: async () => {
    if (pvStop()) return; let o = 'popup,width=1100,height=680'; try { const d = await window.getScreenDetails?.(), s = d?.screens.find(x => x !== d.currentScreen); if (s) o = `popup,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`; } catch {}
    const w = window.open('board.html', 'otobakoBoard', o); if (!w) toast(t('p.bdNo'), 6000);
  }}]);
}
function bigOn(v) { document.body.classList.toggle('big', v); if (v) { if (view !== 'rink') setView('rink'); document.documentElement.requestFullscreen?.().catch(() => {}); } else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); requestAnimationFrame(() => { sizeRink(); renderStage(); }); }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('big')) bigOn(false); });

/* ========== きろくの画面 ========== */
let recM = '', recDay = '', recSort = 'many', recClub = LS.get('recClub') || ''; // recClub:''=すべて / '*'=クラブごとに分ける / クラブの名前 / NOONE=クラブ未登録(登録を消した人も)
const recYm = (ym, d) => { const [y, m] = ym.split('-').map(Number), x = new Date(y, m - 1 + d, 1); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}`; };
const recOf = ym => RUNS.filter(r => dayOf(r.t).slice(0, 7) === ym);
const ymName = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOCALE[L], {year: 'numeric', month: 'long'}); };
const mdName = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric', weekday: 'short'}); };
const recCl = s => s?.club || NOONE, recIn = (ym, c = recClub) => recOf(ym).filter(r => !c || c === '*' || recCl(skById(r.s)) === c); // しぼりこんだクラブのぶんだけ
function recRows(ym, c = '') {
  const a = recOf(ym), m = new Map(skaters.map(s => [s.id, {s, n: s.name, fp: 0, sp: 0, part: 0, last: 0}]));
  for (const r of a) { const o = m.get(r.s) || m.set(r.s, {s: null, n: r.n, fp: 0, sp: 0, part: 0, last: 0}).get(r.s); if (r.r >= FULL) r.p === 'SP' ? o.sp++ : o.fp++; else o.part++; o.last = Math.max(o.last, r.t); }
  const l = [...m.values()].filter(o => !c || c === '*' || recCl(o.s) === c).map(o => ({...o, all: o.fp + o.sp})); recSort === 'name' ? abcSort(l) : l.sort((x, y) => (recSort === 'few' ? x.all - y.all : y.all - x.all) || COLL.compare(x.n, y.n)); return l;
}
// 並び順はそのままで、クラブごとに分ける。[{c:クラブ, l:人, n:合計, p:1回でも滑った人}]
const recGroups = rows => [...clubs(), NOONE].map(c => { const l = rows.filter(r => recCl(r.s) === c); return {c, l, n: l.reduce((a, r) => a + r.all, 0)}; }).filter(g => g.l.length);
const clubN = c => c === NOONE ? t('noClub') : c, recSub = g => t('p.rcSub', {p: g.l.length, n: g.n, a: (g.n / g.l.length).toFixed(1).replace(/\.0$/, '')});
async function recGo(d) { recM = recYm(recM, d); recDay = attD = ''; await Promise.all([runsLoad(recM), runsLoad(recYm(recM, 1)), attNeed()]); renderRec(); }
function renderRec() {
  requestAnimationFrame(dkSet);
  if (view !== 'rec') return; const box = $('rec'); if (!recM) recM = ymOf(Date.now() - CUT); const top = box.querySelector('.rcl')?.scrollTop || 0;
  if (!has()) { box.innerHTML = `<div class="empty lockd">${ic('chart')}<h2>${t('p.recLockT')}</h2><p>${t('p.recLockD')}</p><button class="go big" data-a="plan">${t('p.planSee')}</button><button class="q" data-a="scan">${ic('scan')}${t('oc.in')}</button></div>`; box.dataset.tab = ''; return; } box.dataset.tab = recTab; if (recTab === 'att') return renderAtt(); if (recM > ymOf(Date.now() - CUT)) recM = ymOf(Date.now() - CUT);
  const G0 = recGroups(recRows(recM)), chOk = G0.length > 1; if (recClub && (!chOk || recClub !== '*' && !G0.some(g => g.c === recClub))) recClub = '';
  const a = recIn(recM), full = a.filter(r => r.r >= FULL), days = [...new Set(a.map(r => dayOf(r.t)))], rows = recRows(recM, recClub), on = rows.filter(r => r.all), mx = Math.max(1, ...rows.map(r => r.all)), nowM = ymOf(Date.now() - CUT), mn = on.length ? Math.min(...on.map(r => r.all)) : 0, lows = on.filter(r => r.all === mn);
  const sum = !full.length ? t('p.recNone') : `<b>${t('p.recSum', {d: days.length, n: full.length})}</b>` + (on.length > 1 && mx > mn ? `<span>${t('p.recGap', {n: lows.slice(0, 2).map(r => r.n).join('・') + (lows.length > 2 ? t('p.etc') : ''), k: mn, g: mx - mn})}</span>` : on.length > 1 ? `<span>${t('p.recEven')}</span>` : '');
  const [Y, M] = recM.split('-').map(Number), f = new Date(Y, M - 1, 1).getDay(), nd = new Date(Y, M, 0).getDate(), cnt = d => full.filter(r => dayOf(r.t) === d).length, cs = Array.from({length: nd}, (_, i) => `${recM}-${pad2(i + 1)}`), hi = Math.max(1, ...cs.map(cnt)); if (!days.includes(recDay)) recDay = days.sort().at(-1) || '';
  const rowH = r => `<button class="rcr" data-s="${r.s?.id || ''}" ${r.s ? '' : 'disabled'}>${avatar(r.s || {name: r.n, id: r.n})}<b>${esc(r.n)}</b><span class="bar"><i class="fp" style="width:${r.fp / mx * 100}%"></i><i class="sp2" style="width:${r.sp / mx * 100}%"></i></span><span class="rcn"><b class="n">${r.all}</b><small>${t('p.times')}</small></span><small class="rcd">${r.last ? mdName(dayOf(r.last)) : t('p.notYet')}</small></button>`;
  const chs = chOk ? `<div class="chs rcch" role="group" aria-label="${esc(t('club'))}">${[['', t('all')], ['*', t('p.rcBy')], ...G0.map(g => [g.c, clubN(g.c)])].map(([v, l]) => `<button data-rc="${esc(v)}" class="${v === recClub ? 'on' : ''}" aria-pressed="${v === recClub}">${esc(l)}</button>`).join('')}</div>` : '';
  const wk = Array.from({length: 7}, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(LOCALE[L], {weekday: 'narrow'})), dl = a.filter(r => dayOf(r.t) === recDay).sort((x, y) => x.t - y.t);
  box.innerHTML = `<div class="vh">${recTabs()}<button class="ib" data-a="prev" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><h1>${ymName(recM)}</h1><button class="ib" data-a="next" aria-label="${esc(t('p.mNext'))}" ${recM >= nowM ? 'disabled' : ''}>${ic('right')}</button><span class="sp"></span><button class="q" data-a="out" ${a.length ? '' : 'disabled'}>${ic('share')}<span>${t('p.recOut')}</span></button></div>
    <p class="rcs">${sum}</p>${chs}<div class="rcg"><div class="rcl card"><div class="rch"><h2>${t('p.recWho')}</h2><span class="seg">${['many', 'few', 'name'].map(k => `<button data-so="${k}" class="${recSort === k ? 'on' : ''}">${t('p.so.' + k)}</button>`).join('')}</span></div>${rows.length ? recClub === '*' ? recGroups(rows).map(g => `<section class="rcx"><h3><b>${esc(clubN(g.c))}</b><span>${recSub(g)}</span></h3>${g.l.map(rowH).join('')}</section>`).join('') : rows.map(rowH).join('') : `<p class="mut">${t('p.recNoSk')}</p>`}<div class="rck"><i class="fp"></i>FP<i class="sp2"></i>SP<span>${t('p.recRule')}</span></div></div>
    <div class="rcc"><div class="card cal">${wk.map(w => `<small>${w}</small>`).join('')}${'<i></i>'.repeat(f)}${cs.map((d, i) => { const n = cnt(d); return `<button data-d="${d}" class="${n ? 'has' : ''}${d === recDay ? ' on' : ''}" ${days.includes(d) ? '' : 'disabled'} style="--k:${n / hi}" aria-label="${esc(mdName(d) + (n ? ' ' + t('p.nTimes', {n}) : ''))}">${i + 1}</button>`; }).join('')}</div>
    ${recDay && dl.length ? `<div class="card day"><h2>${mdName(recDay)}<small>${t('p.nTimes', {n: dl.filter(r => r.r >= FULL).length})}</small></h2><ol>${dl.map(r => `<li class="${r.r >= FULL ? '' : 'part'}"><span class="n">${clock(new Date(r.t))}</span><b>${esc(r.n)}</b>${pgTag(r.p)}<em>${esc(r.m)}</em>${r.r >= FULL ? '' : `<small>${t('p.partly', {n: r.r})}</small>`}</li>`).join('')}</ol></div>` : ''}</div></div>`;
  const l = box.querySelector('.rcl'); if (l) l.scrollTop = top;
}
$('rec').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (a === 'plan') return openPlan(); if (a === 'scan') return openScan(); if (a === 'prev') return recGo(-1); if (a === 'next') return recGo(1); if (b.dataset.rt) { recTab = b.dataset.rt; LS.set('recTab', recTab); attSeen = ''; return renderRec(); } if (recTab === 'att' && !b.dataset.s) return attClick(e); if (b.dataset.rc != null) { recClub = b.dataset.rc; LS.set('recClub', recClub); recDay = ''; const x = $('rec').querySelector('.rcch').scrollLeft; renderRec(); $('rec').querySelector('.rcch').scrollLeft = x; return; } if (b.dataset.so) { recSort = b.dataset.so; return renderRec(); } if (b.dataset.d) { recDay = b.dataset.d; return renderRec(); } if (b.dataset.s) return recSkater(b.dataset.s);
  if (a === 'out') openMenu(b, [{ic: 'image', label: t('p.recImg'), sub: t('p.recImgD'), run: async () => shareSheet(await recCanvas(recM), recFn())}, {ic: 'grid', label: t('p.recCsv'), sub: t('p.recCsvD'), run: recCsv}]);
};
const recFn = () => t('p.recFile', {m: recM}) + (recClub ? ' ' + (recClub === '*' ? t('p.rcBy') : clubN(recClub)) : '');
function recSkater(id) {
  const s = skById(id); if (!s) return; const a = RUNS.filter(r => r.s === id).sort((x, y) => y.t - x.t), days = [...new Set(a.map(r => dayOf(r.t)))], m = a.filter(r => dayOf(r.t).slice(0, 7) === recM && r.r >= FULL), A = attView(recM, '', ''), Ay = A.rows.find(r => r.id === id)?.y || 0;
  openSheet(s.name, `<div class="rsk">${avatar(s, 'lg')}<div class="rsn"><p>${ymName(recM)}</p>${[[m.length, t('p.times')], [m.filter(r => r.p !== 'SP').length, 'FP'], [m.filter(r => r.p === 'SP').length, 'SP']].map(([n, l]) => `<div><b class="n">${n}</b><small>${l}</small></div>`).join('')}${A.past.length ? `<div><b class="n">${Ay}<small>/${A.past.length}</small></b><small>${t('at.y')}</small></div>` : ''}</div></div><div class="rsd">${days.slice(0, 40).map(d => `<div><b>${mdName(d)}</b><span>${a.filter(r => dayOf(r.t) === d).sort((x, y) => x.t - y.t).map(r => `<i class="${r.p === 'SP' ? 'SP' : 'FP'}${r.r >= FULL ? '' : ' part'}" title="${esc(r.m)} ${r.r}%">${r.p || 'FP'}</i>`).join('')}</span></div>`).join('') || `<p class="mut">${t('a.noLog')}</p>`}</div>`, {cls: 'narrow', foot: `<button class="q" data-ed>${ic('edit')}${t('a.editSk')}</button><button class="pri" data-x>${t('close')}</button>`}).box.querySelector('[data-ed]').onclick = () => { layers.at(-1)?.close(); openSkater(id); };
}
async function recCanvas(ym) {
  await Promise.all(['400 24px Seed', '700 24px Seed', '400 24px SeedN', '700 24px SeedN'].map(f => document.fonts.load(f, 'あ1').catch(() => {}))); const rows = recRows(ym, recClub).filter(r => r.all || r.s), gr = recClub === '*' ? recGroups(rows) : [], a = recIn(ym), mx = Math.max(1, ...rows.map(r => r.all)), W = 1080, rh = Math.max(58, Math.min(84, 1500 / Math.max(1, rows.length))), hh = 74, H = Math.round(400 + rows.length * rh + gr.length * hh + 100), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  await sheetHead(g, W, t('p.recTitle', {m: ymName(ym)}), recClub && recClub !== '*' ? clubN(recClub) : S.club.trim() || t('appName')); g.fillStyle = INK; g.font = '700 38px Seed,sans-serif'; g.fillText(t('p.recSum', {d: new Set(a.map(r => dayOf(r.t))).size, n: a.filter(r => r.r >= FULL).length}), 60, 316); tagPg(g, 'FP', W - 190, 303, 36); tagPg(g, 'SP', W - 122, 303, 36);
  let Y = 356; const head = q => { g.fillStyle = '#e9f0f5'; rr(g, 60, Y + 14, W - 120, 48, 14); g.fill(); g.font = '400 25px Seed,sans-serif'; const s = recSub(q), w = g.measureText(s).width; g.fillStyle = SUBC; g.fillText(s, W - 80 - w, Y + 47); g.fillStyle = INK; g.font = '700 29px Seed,sans-serif'; g.fillText(fitT(g, clubN(q.c), W - 220 - w), 80, Y + 48); Y += hh; };
  (gr.length ? gr.flatMap(q => [q, ...q.l]) : rows).forEach(r => { if (r.l) return head(r); const y = Y, m = y + rh / 2; Y += rh; g.fillStyle = r.s ? colOf(r.s) : '#8a9bad'; rr(g, 60, m - 22, 52, 44, 15); g.fill(); g.fillStyle = '#fff'; g.font = '700 25px Seed,sans-serif'; g.textAlign = 'center'; g.fillText(initial(r.n), 86, m + 9); g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 33px Seed,sans-serif'; g.fillText(fitT(g, r.n, 240), 132, m + 12); const bw = 500, x0 = 400; g.fillStyle = '#e9f0f5'; rr(g, x0, m - 15, bw, 30, 9); g.fill(); const w1 = r.fp / mx * bw, w2 = r.sp / mx * bw; g.save(); rr(g, x0, m - 15, Math.max(1, w1 + w2), 30, 9); g.clip(); g.fillStyle = FPC; g.fillRect(x0, m - 15, w1, 30); g.fillStyle = SPC; g.fillRect(x0 + w1, m - 15, w2, 30); g.restore(); g.fillStyle = INK; g.font = '700 36px SeedN,Seed,sans-serif'; g.textAlign = 'right'; g.fillText(r.all, W - 100, m + 13); g.textAlign = 'left'; g.font = '400 24px Seed,sans-serif'; g.fillStyle = SUBC; g.fillText(t('p.times'), W - 92, m + 11); });
  footT(g, W, H, t('p.recRule')); return cv;
}
function recCsv() { if (pvStop()) return; const q = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`, l = [t('p.csvH').split(',').map(q).join(',')]; recIn(recM).sort((a, b) => a.t - b.t).forEach(r => l.push([dayOf(r.t), clock(new Date(r.t)), r.n, skById(r.s)?.club || '', r.p || '', r.m, r.r + '%', r.r >= FULL ? 1 : 0].map(q).join(','))); bkDownload(new File(['\ufeff' + l.join('\r\n')], recFn().replace(/[\\/:*?"<>|\s]+/g, '_') + '.csv', {type: 'text/csv'})); toast(t('p.shSaved')); }
