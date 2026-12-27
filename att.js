// おとばこplus 出欠表(「きろく」の中)。だれが、どの日に来たか・来る予定か
'use strict';
/* 表は何枚でも作れる。どれも、共通の入れ物の kv に置く(バックアップにも入る)
     plus.att.tb       … 表の一覧と、登録していない人 {main:{n,mem,hid}, list:[{id,n,all,mem,hid,auto}], gs:{番号:{n}}, al:{返事に書かれた名前:番号}}
     plus.att.2026-12  … はじめからある表(いつもの練習)の、月ごとのしるし
     plus.att.t.(番号) … 作った表のしるし(表ごとに1つ)
   しるしの形 {日の印: {t:名前, f:'18:45', e:'19:45', m:{人:'y'|'l'|'n'}, x:{人:'19時から'}, nm:{人:名前}, off:1}}
     日の印は '2026-12-25'。同じ日の2回目は '2026-12-25~2'
     y=出席 l=遅刻・早退 n=欠席。書いていない人は「まだ」。off は、表から消した日
     曲を流した人は来ていたとわかるので、何も押さなくても出席になる(きろく RUNS から作る。ここには書かない) */
let TB = {main: {}, list: [], gs: {}, al: {}}, attT = LS.get('attT') || '', attD = '', attClub = '', attPen = '', attF = '', attSeen = '', attFc = '', recTab = LS.get('recTab') === 'att' ? 'att' : 'run';
const AT = new Map(), D8 = /^\d{4}-\d\d-\d\d(~\d\d?)?$/;
const AD = (tid = attT) => AT.get(tid) || AT.set(tid, {d: {}, ms: new Map(), ok: new Set()}).get(tid), DK = (k, tid = attT) => AD(tid).d[k];
const dd = k => k.slice(0, 10), attDay0 = () => dayOf(Date.now()), attKey = (k, tid) => tid ? 'plus.att.t.' + tid : 'plus.att.' + k.slice(0, 7), attOk = (k, tid = attT) => AD(tid).ok.has(tid ? '*' : k.slice(0, 7));
const tbOf = (tid = attT) => tid ? TB.list.find(x => x.id === tid) : TB.main, tbNm = (tid = attT) => tbOf(tid)?.n || t(tid ? 'at.t' : 'at.main'), tbIdsAll = () => ['', ...TB.list.map(x => x.id)], attAny = () => TB.list.length > 0 || Object.keys(TB.gs).length > 0;
const tbFix = o => { o = o && typeof o === 'object' ? o : {}; return {main: o.main || {}, list: Array.isArray(o.list) ? o.list.filter(x => x?.id) : [], gs: o.gs || {}, al: o.al || {}}; };

/* ========== 読む・保存する ==========
   出欠は、この画面のほかに、おとばこノートの「クラブの受付」や、別の窓からも書かれる。それを古い内容で消さないように、
   ・書くのは、変えた人・変えた項目だけ(attPend)。いちばん新しい中身を読んで、当てて、書くまでを、1回のまとまりで行う
   ・書き終わったときと、画面に戻ったとき(attSync)に、保存してある中身を画面の中身にする。まだ書いていない変更は、その上に重ねる */
const TBK = 'plus.att.tb', DT = ['t', 'f', 'e'];
const attDays = c => { const N = {}; for (const k in c || {}) if (D8.test(k) && c[k] && typeof c[k] === 'object') N[k] = {...c[k], m: c[k].m || {}}; return N; };
function attLoad(ym, tid = attT) { // はじめからある表は月ごと、作った表は1つにまとまっている
  const A = AD(tid), q = tid ? '*' : ym;
  if (!A.ms.has(q)) A.ms.set(q, (async () => { const N = attDays(await getOne('kv', attKey(ym, tid)).catch(() => null)); for (const k in N) if (!A.d[k]) A.d[k] = N[k]; A.ok.add(q); })());
  return A.ms.get(q);
}
async function attInit() { TB = tbFix(await getOne('kv', TBK).catch(() => null)); if (attT && !tbOf()) attT = ''; const ym = attDay0().slice(0, 7); await Promise.all([...[-2, -1, 0, 1].map(i => attLoad(recYm(ym, i), '')), ...TB.list.map(x => attLoad(ym, x.id))]); }
// いま見ている表に要るぶんを読む(いつもの曜日を知るために、前の月も)
async function attNeed() { const ym = recM || attDay0().slice(0, 7); if (!attT) return Promise.all([-2, -1, 0, 1].map(i => attLoad(recYm(ym, i), ''))); await attLoad(ym); await Promise.all([...new Set(Object.keys(AD().d).map(k => k.slice(0, 7)))].map(m => runsLoad(m))); }
let attQ = Promise.resolve(), attBusy = 0, attAt = 0, attErr = false, attPend = [], tbPend = []; // attPend・tbPend:まだ書いていない変更
const savedTxt = () => attBusy ? t('at.saving') : attErr ? t('saveFail') : attAt ? t('at.savedAt', {h: clock(new Date(attAt))}) : t('at.saved');
function savedUi() { document.querySelectorAll('.tbn small').forEach(e => { e.className = attBusy ? 'ing' : attErr ? 'ng' : ''; e.innerHTML = (attBusy || attErr ? '' : ic('check')) + `<em>${esc(savedTxt())}</em>`; }); }
// 書けなかった変更は残しておき、つぎに書くときに、もう一度書く。still:「保存ずみ」の表示を動かさない
const attWrite = (f, still) => { if (!still) { attBusy++; savedUi(); } return attQ = attQ.then(f).then(() => { if (!still) attAt = Date.now(); attErr = attBusy < 2 && attPend.length + tbPend.length > 0; }, e => { attErr = true; dbFail(e); }).finally(() => { if (!still) attBusy--; savedUi(); }); };

/* 1つの変更 = {k:日, tid:表, ch:[{q:'m'|'x'|'t'|'f'|'e'|'demo', i:人, was:見えていた値, to:新しい値}], nm:{人:名前}}
     mk:新しい日 / on:表から消した日を、また出す / if:見えていたときのままのものだけ変える(まとめて変更) / del:日ごと消す / back:元に戻す、もとの変更
   当てたときに変わったことは r に残しておく。元に戻すときは、それだけを戻す */
const dyV = (o, c) => (c.i ? o?.[c.q]?.[c.i] : o?.[c.q]) || '', dyMore = (o, w) => ['m', 'x'].some(q => Object.keys(o?.[q] || {}).some(i => o[q][i] && o[q][i] !== w?.[q]?.[i])); // dyMore:o に、w には無い(ちがう)しるしかひとことがある
function dyS(o, c, v, n) {
  if (!c.i) { if (v || DT.includes(c.q)) o[c.q] = v; else delete o[c.q]; return; } if (v) (o[c.q] = o[c.q] || {})[c.i] = v; else if (o[c.q]) delete o[c.q][c.i];
  if (o.m?.[c.i] || o.x?.[c.i]) { if (n) (o.nm = o.nm || {})[c.i] = n; } else if (o.nm) delete o.nm[c.i]; // 名前の控えは、しるしかひとことのある人だけ
}
const dyT = o => { for (const q of ['x', 'nm']) if (o[q] && !Object.keys(o[q]).length) delete o[q]; o.m = o.m || {}; };
// 変更 p を、日の入れ物 D に当てる。D は、保存してある中身か、画面の中身。何か変わったら true
function attHit(D, p) {
  if (p.back) return attBack(D, p.back); const k = p.k, r = p.r = {ch: []}; let o = D[k];
  if (p.del) { // 画面に見えていなかった出欠があるときは、消さない
    if (dyMore(o, p.was)) { r.no = 1; return false; }
    r.o = structuredClone(o && !o.off ? o : p.was); if (p.off) D[k] = {m: {}, off: 1}; else delete D[k]; return true;
  }
  const l = p.ch.filter(c => !p.if || dyV(o, c) === c.was); if (!o) { if (!p.mk && !l.some(c => c.to)) return false; o = D[k] = {t: p.tm?.[0] || '', f: p.tm?.[1] || '', e: p.tm?.[2] || '', m: {}}; r.mk = 1; }
  const off = o.off && (p.on || l.some(c => c.to)) && structuredClone(o); // 表から消してあった日が、また出るとき
  for (const c of l) { r.ch.push({...c, pr: dyV(o, c)}); dyS(o, c, c.to, p.nm?.[c.i]); } if (off) { r.off = off; delete o.off; DT.forEach((q, i) => { if (!o[q]) o[q] = p.tm?.[i] || ''; }); } dyT(o); return !!(l.length || r.mk || r.off);
}
// 変更 q を元に戻す。そのあとで書かれた分(ほかの人のしるしや、同じ人の新しいしるし)は、そのまま残す
function attBack(D, q) {
  const k = q.k, r = q.r; let o = D[k]; if (!r || r.no) return false;
  if (q.del) {
    if (!r.o) { if (!o?.off || dyMore(o)) return false; delete D[k]; return true; } if (!o || o.off && !dyMore(o)) { D[k] = structuredClone(r.o); return true; }
    for (const f of DT) if (!o[f] && r.o[f]) o[f] = r.o[f]; for (const g of ['m', 'x']) for (const i in r.o[g] || {}) if (!o[g]?.[i]) dyS(o, {q: g, i}, r.o[g][i], r.o.nm?.[i]); delete o.off; dyT(o); return true;
  }
  if (!o) return false; const undo = l => l.forEach(c => { if (dyV(o, c) === c.to) dyS(o, c, c.pr, q.nm?.[c.i]); }); undo(r.ch.filter(c => c.i)); dyT(o); if (!r.mk && !r.off) { undo(r.ch.filter(c => !c.i)); return true; }
  if (dyMore(o, r.off)) return true; if (r.off) D[k] = structuredClone(r.off); else delete D[k]; return true; // この変更で出した日でも、ほかの人の分が書かれていたら、日ごと残す
}
function attSend(p) { p.key = attKey(p.k, p.tid); attHit(AD(p.tid).d, p); attPend.push(p); if (attOp && !p.back && !p.own) attOp.push(p); return attFlush(p.own); }
// まだ書いていない変更を、まとめて書く。途中で失敗したら、どの日も書かれない
const attFlush = still => attWrite(async () => {
  const P = attPend.slice(), out = new Map(); if (!P.length) return;
  await tx('kv', 'readwrite', st => { for (const key of new Set(P.map(p => p.key))) st.get(key).onsuccess = e => { const v = e.target.result, c = v && typeof v === 'object' ? v : {}; if (P.filter(p => p.key === key && attHit(c, p)).length) st.put(c, key); out.set(key, c); }; });
  attPend = attPend.filter(p => !P.includes(p)); const no = P.filter(p => p.del && p.r.no);
  if (no.length) { for (let i = attUn.length; i--;) { const m = attUn[i]; for (const p of no) if (m.includes(p)) m.splice(m.indexOf(p), 1); if (!m.length) attUn.splice(i, 1); }
    if (no.at(-1).tid === attT) attD = no.at(-1).k; toast(t('at.delNo', {d: mdName(dd(no.at(-1).k))}), 7000); } if (attTake(out)) attShow();
}, still);
// 出欠を変える。f に、その日の中身の写しを渡す。前とちがうところだけを書く
function attPut(k, f, tid = attT, o = {}) {
  if (!attOk(k, tid)) return attLoad(k.slice(0, 7), tid).then(() => attPut(k, f, tid, o)); // まだ読んでいない月は、読んでから
  const a = AD(tid).d[k], b = {t: '', f: '', e: '', m: {}, ...structuredClone(a || {})}, ch = [], nm = {}; f(b);
  for (const q of ['m', 'x']) for (const i of new Set([...Object.keys(a?.[q] || {}), ...Object.keys(b[q] || {})])) { const was = a?.[q]?.[i] || '', to = b[q]?.[i] || ''; if (was !== to) { ch.push({q, i, was, to}); nm[i] = pOf(i)?.n || b.nm?.[i] || a?.nm?.[i] || ''; } }
  for (const q of [...DT, 'demo']) if ((a?.[q] || '') !== (b[q] || '')) ch.push({q, was: a?.[q] || '', to: b[q] || ''});
  const on = !b.off && (!a || !!a.off); if (a && !on && !ch.length) return attQ; return attSend({k, tid, ch, nm, mk: !a, on, tm: DT.map(q => b[q] || ''), ...o});
}
const attDrop = (k, tid = attT, off) => { const a = AD(tid).d[k]; return attSend({k, tid, del: 1, off, was: a ? structuredClone(a) : null}); };
// 表の一覧と、登録していない人。最新のものに、同じ変更を当ててから書く
function tbPut(f) {
  f(TB); tbPend.push(f); return attWrite(async () => {
    const P = tbPend.slice(); let c; if (!P.length) return; await tx('kv', 'readwrite', st => { st.get(TBK).onsuccess = e => { c = tbFix(e.target.result); P.forEach(f => f(c)); st.put(c, TBK); }; });
    tbPend = tbPend.filter(f => !P.includes(f)); if (attTake(new Map([[TBK, c]]))) attShow();
  });
}

/* ========== ほかの画面で書かれた分を、とり入れる ========== */
// 押しているあいだ・かな漢字の変換中・なぞっているあいだに表を描き直すと、いましていることが無くなる。画面の中身も表も変えずに、終わるまで待つ
let ptDn = 0, ptUp = 0, attLt = 0, attRe = null, attFast = false;
addEventListener('pointerdown', () => { ptDn = Date.now(); }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { ptDn = 0; ptUp = Date.now(); }, true);
const attHold = () => !!attPt || attCm && !!document.activeElement?.closest?.('.arw') || !!dg?.on || !!ptDn && Date.now() - ptDn < 4000 || Date.now() - ptUp < 120;
const attLater = () => { clearTimeout(attLt); attLt = setTimeout(() => attHold() ? attLater() : attSync(), 160); };
const same = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false; const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => same(a[x], b[x])); };
// out:{鍵:保存してある中身}。画面の中身とちがっていたら、置き換えて true
function attTake(out, now) {
  const up = []; for (const [key, c] of out) {
    if (key === TBK) { const n = tbFix(c); tbPend.forEach(f => f(n)); if (!same(n, TB)) up.push(() => { TB = n; }); continue; }
    const tid = key.startsWith('plus.att.t.') ? key.slice(11) : '', A = AT.get(tid); if (!A) continue; const N = attDays(c), old = Object.keys(A.d).filter(k => tid || k.startsWith(key.slice(9))); for (const p of attPend) if (p.key === key) attHit(N, p);
    if (old.length !== Object.keys(N).length || old.some(k => !same(A.d[k], N[k]))) up.push(() => { for (const k of old) delete A.d[k]; Object.assign(A.d, N); });
  }
  if (!up.length) return false; if (!now && attHold()) { attLater(); return false; } up.forEach(f => f()); return true;
}
// 画面に戻ったときに、読み込みずみの月と表を読み直す。書いている途中なら、書き終わってから読む。曲を流しているところには、さわらない
function attSync(now) {
  if (now) attFast = true; if (attPend.length + tbPend.length && !attBusy) { attFlush(); if (tbPend.length) tbPut(() => {}); }
  return attRe = attRe || (attQ = attQ.then(async () => {
    attRe = null; const go = attFast, out = new Map(), ks = [TBK]; attFast = false; for (const [tid, A] of AT) for (const q of A.ok) ks.push(attKey(q, tid));
    await tx('kv', 'readonly', st => { for (const key of ks) st.get(key).onsuccess = e => { out.set(key, e.target.result); }; }); if (attTake(out, go)) attShow();
  }).catch(e => { logErr('db', e, 'att'); }));
}
function attShow() {
  TB.list.forEach(x => { if (!attOk('', x.id)) attLoad('', x.id); }); const a = document.activeElement, w = a?.matches?.('.arw input[data-w]') && [(a.closest('.attd') ? '.attd' : '#rec') + ` .arw input[data-w="${a.dataset.w}"]`, a.selectionStart, a.selectionEnd]; attAll(); undoUi();
  if (w) { const i = document.querySelector(w[0]); i?.focus({preventScroll: true}); i?.setSelectionRange(w[1], w[2]); } // 書きかけの名前の、つづきが書けるように
}

// 元に戻す。1回の操作でした変更を、まとめて覚えておく
let attOp = null; const attUn = [], attKeep = m => { if (m?.length) { attUn.push(m); if (attUn.length > 80) attUn.shift(); } };
function attStep(f) { if (attOp) return f(); const m = attOp = []; try { f(); } finally { attOp = null; attKeep(m); } return m; }
// op:知らせに出ている操作。無ければ、いちばん新しい操作
function attUndo(op) { const i = op ? attUn.indexOf(op) : attUn.length - 1, m = i < 0 ? null : attUn.splice(i, 1)[0]; if (!m) return undoUi(); for (const p of m.slice().reverse()) if (!p.tid || tbOf(p.tid)) attSend({k: p.k, tid: p.tid, back: p}); attAll(); }

/* ========== 曲を流した記録から、来ていた人を知る ========== */
let ranK = '', ranM = new Map();
function ranAll() { const k = `${RUNS.length}|${RUNS.at(-1)?.id || ''}`; if (k !== ranK) { ranK = k; ranM = new Map(); for (const r of RUNS) { const d = dayOf(r.t); if (ranM.has(d)) ranM.get(d).push(r); else ranM.set(d, [r]); } } return ranM; }
const wkd = k => { const [y, m, x] = dd(k).split('-').map(Number); return new Date(y, m - 1, x); }, wkCls = k => ['su', '', '', '', '', '', 'sa'][wkd(k).getDay()];
const hm2 = s => { const m = /^(\d\d?):(\d\d)$/.exec(s || ''); if (!m) return null; const v = +m[1] * 60 + +m[2]; return v < CUT / 60000 ? v + 1440 : v; }; // 朝4時より前は、前の日の夜のつづき
const kCmp = tid => (a, b) => dd(a) < dd(b) ? -1 : dd(a) > dd(b) ? 1 : (hm2(DK(a, tid)?.f) ?? 0) - (hm2(DK(b, tid)?.f) ?? 0) || a.length - b.length || (a < b ? -1 : 1);
// その日の回。ふつうは1つ。朝練と夜練のように2回ある日は、始まる順に並べる
function sesOf(d, tid = attT) { const D = AD(tid).d, l = Object.keys(D).filter(k => dd(k) === d && !D[k].off); if (!tid && !D[d] && ranAll().has(d)) l.push(d); return l.length > 1 ? l.sort(kCmp(tid)) : l; }
// 曲を流した時刻が、どの回のものか。始まる45分前から、その回に数える。作った表では、時間が大きくちがうものは数えない
function sesPick(l, min, tid = attT) { let hit = ''; for (const k of l) { const f = hm2(DK(k, tid)?.f), e = hm2(DK(k, tid)?.e); if (f == null ? !hit : min >= f - 45 && (!tid || min <= (e ?? f + 180) + 45)) hit = k; } return hit || (tid ? '' : l[0] || ''); }
const minOf = (t, d) => (t - +wkd(d)) / 60000;
function attRan(k, tid = attT) {
  const m = new Map(), d = dd(k), a = ranAll().get(d); if (!a || tid && !tbOf(tid)?.auto) return m; const l = sesOf(d, tid);
  for (const r of a) { if (sesPick(l, minOf(r.t, d), tid) !== k) continue; const o = m.get(r.s); if (o) { o.n++; o.t = Math.min(o.t, r.t); } else m.set(r.s, {n: 1, t: r.t, name: r.n}); } return m;
}
const attOf = (k, id, tid = attT, ran) => DK(k, tid)?.m[id] || ((ran || attRan(k, tid)).has(id) ? 'y' : '');
const sesNow = (l, tid = attT) => { const n = minOf(Date.now(), attDay0()); let k = l[0] || ''; for (const x of l) { const f = hm2(DK(x, tid)?.f); if (f != null && f - 60 <= n) k = x; } return k; };
// じゅんびの画面で使う、きょうのいまの回の出欠。はじめからある表を先に見て、なければ作った表を見る
function attNow() {
  if (!has()) return () => ''; const d = attDay0(), l = [];
  for (const tid of tbIdsAll()) { if (!attOk(d, tid)) { attLoad(d.slice(0, 7), tid).then(() => { if (view === 'prep') renderPrep(); }); continue; } const k = sesNow(sesOf(d, tid), tid); if (k) l.push([k, tid, attRan(k, tid), new Set(tbIds(tid))]); }
  return id => { for (const [k, tid, ran, inn] of l) if (inn.has(id)) { const v = attOf(k, id, tid, ran); if (v) return v; } return ''; };
}
// 欠席と聞いていた人が来て滑ったら、出席に変わる。まだ読み直していない欠席もあるので、保存してある中身のほうを見て決める
function attCame(id, at) { const d = dayOf(at); for (const tid of tbIdsAll()) { const k = sesPick(sesOf(d, tid), minOf(at, d), tid); if (k && (!tid || tbOf(tid).auto)) attSend({k, tid, ch: [{q: 'm', i: id, was: 'n', to: ''}], if: 1, own: 1}); } }

/* ========== 表にのっている人 ==========
   スケーターと、登録していない人(名前だけの人)。登録していない人をスケーターに登録しても番号は同じなので、しるしはそのまま残る */
const pOf = id => { const s = skById(id); return s ? {id, s, n: s.name, club: s.club || ''} : TB.gs[id] ? {id, g: 1, n: TB.gs[id].n, club: ''} : null; };
function tbIds(tid = attT) { const T = tbOf(tid) || {}, h = new Set(T.hid || []), l = new Set((!tid || T.all ? skaters.map(s => s.id) : []).filter(i => !h.has(i))); for (const i of T.mem || []) if (!h.has(i) && pOf(i)) l.add(i); return [...l]; }
const attKeys = (tid = attT) => { const D = AD(tid).d; return Object.keys(D).filter(k => !D[k].off); };
const attOne = (tid = attT) => !!tid && attKeys(tid).length <= 16; // 日の少ない表は、月に分けず1枚で見せる
/* 見せるぶんをまとめる。days:日 / rows:人 / at(日, 人):しるし */
function attView(ym = recM, tid = attT, club = attClub) {
  const D = AD(tid).d, one = attOne(tid), t0 = attDay0(), set = new Set(attKeys(tid).filter(k => one || k.startsWith(ym))); if (!tid) for (const d of ranAll().keys()) if (d.startsWith(ym) && !D[d]) set.add(d);
  const days = [...set].sort(kCmp(tid)), past = days.filter(k => dd(k) <= t0), ran = new Map(days.map(k => [k, attRan(k, tid)])), ids = tbIds(tid), hid = new Set(tbOf(tid)?.hid || []), old = new Map();
  for (const k of days) { if (!tid) for (const [i, o] of ran.get(k)) old.set(i, o.name); for (const i in D[k]?.nm || {}) if (D[k].m[i]) old.set(i, D[k].nm[i]); }
  const at = (k, id) => D[k]?.m[id] || (ran.get(k)?.has(id) ? 'y' : ''), rows = [...ids.map(pOf), ...[...old].filter(([i]) => !pOf(i) && !hid.has(i)).map(([id, n]) => ({id, n, club: '', old: 1}))].filter(r => !club || (club === NOONE ? !r.club : r.club === club)); // 登録を消した人(退会など)も、しるしのある月には残す
  const g = r => r.s ? 0 : r.g ? 1 : 2; if (S.attSo === 'abc') abcSort(rows); else rows.sort((a, b) => g(a) - g(b) || (a.s ? COLL.compare(a.club, b.club) || COLL.compare(sNorm(a.s.yomi || a.n), sNorm(b.s.yomi || b.n)) : 0));
  for (const r of rows) r.y = past.filter(k => /[yl]/.test(at(k, r.id))).length;
  return {days, past, rows, at, ran, one, cnt: k => rows.filter(r => /[yl]/.test(at(k, r.id))).length};
}

/* ========== 名前の並べかた ==========
   クラブごと(クラブ → よみの順。登録していない人は最後)か、全員を50音順。どの表でも同じ並べかたになり、画像・コード・表計算にもそのまま使われる
   漢字の名前は、よみがないと50音順にできない。よく使われる名字と名前は下の表で読み、ちがうとき・読めないときは「よみを入れる」で直してもらう */
const YM = new Map([...('佐藤さとう鈴木すずき高橋たかはし髙橋たかはし田中たなか伊藤いとう渡辺わたなべ渡邉わたなべ渡邊わたなべ渡部わたなべ山本やまもと中村なかむら小林こばやし加藤かとう吉田よしだ𠮷田よしだ山田やまだ佐々木ささき佐佐木ささき山口やまぐち松本まつもと井上いのうえ木村きむら林はやし斎藤さいとう斉藤さいとう齋藤さいとう齊藤さいとう清水しみず山崎やまざき山﨑やまざき森もり池田いけだ橋本はしもと阿部あべ安部あべ石川いしかわ山下やました中島なかじま中嶋なかじま石井いしい小川おがわ前田まえだ岡田おかだ長谷川はせがわ藤田ふじた後藤ごとう近藤こんどう村上むらかみ遠藤えんどう青木あおき坂本さかもと福田ふくだ太田おおた西村にしむら藤井ふじい金子かねこ岡本おかもと藤原ふじわら三浦みうら中野なかの原田はらだ松田まつだ竹内たけうち中川なかがわ中山なかやま小野おの田村たむら石田いしだ上田うえだ森田もりた原はら柴田しばた酒井さかい工藤くどう横山よこやま宮崎みやざき宮﨑みやざき宮本みやもと内田うちだ高木たかぎ谷口たにぐち安藤あんどう丸山まるやま今井いまい大野おおの高田たかだ菅原すがわら河野こうの武田たけだ藤本ふじもと上野うえの杉山すぎやま千葉ちば村田むらた増田ますだ小島こじま大塚おおつか平野ひらの久保くぼ渡会わたらい松井まつい岩崎いわさき桜井さくらい櫻井さくらい木下きのした野口のぐち松尾まつお野村のむら菊地きくち菊池きくち佐野さの大西おおにし杉本すぎもと新井あらい荒井あらい浜田はまだ濱田はまだ市川いちかわ古川ふるかわ水野みずの小松こまつ島田しまだ嶋田しまだ小山こやま高野たかの山内やまうち西田にしだ菅野かんの西川にしかわ五十嵐いがらし北村きたむら安田やすだ中田なかた川口かわぐち平田ひらた川崎かわさき飯田いいだ吉川よしかわ本田ほんだ久保田くぼた沢田さわだ澤田さわだ辻つじ関せき吉村よしむら中西なかにし服部はっとり岩田いわた川上かわかみ樋口ひぐち秋山あきやま田口たぐち永井ながい山中やまなか中尾なかお早川はやかわ富田とみた松下まつした石原いしはら大橋おおはし松岡まつおか馬場ばば浅野あさの吉岡よしおか荒木あらき大久保おおくぼ熊谷くまがい野田のだ川村かわむら田辺たなべ小池こいけ星野ほしの大谷おおたに黒田くろだ堀ほり尾崎おざき望月もちづき永田ながた松村まつむら西山にしやま内藤ないとう菅すが広瀬ひろせ廣瀬ひろせ大石おおいし岡おか岡崎おかざき石橋いしばし小田おだ奥村おくむら高島たかしま高嶋たかしま松原まつばら大島おおしま片山かたやま小西こにし土屋つちや平井ひらい本間ほんま東ひがし児玉こだま岡部おかべ栗原くりはら大川おおかわ八木やぎ篠原しのはら福島ふくしま三宅みやけ神谷かみや須藤すどう上原うえはら小沢おざわ小澤おざわ柳やなぎ福井ふくい関口せきぐち伊東いとう成田なりた桑原くわばら宇野うの羽生はにゅう浅田あさだ荒川あらかわ鍵山かぎやま宮原みやはら本郷ほんごう紀平きひら織田おだ町田まちだ無良むら田代たしろ岩本いわもと水谷みずたに鬼頭きとう加納かのう河合かわい川合かわい川井かわい纐纈こうけつ長尾ながお丹羽にわ伊原いはら稲垣いながき稲葉いなば犬飼いぬかい梅田うめだ梅村うめむら江口えぐち榎本えのもと大竹おおたけ大場おおば大森おおもり岡村おかむら沖田おきた奥田おくだ奥山おくやま落合おちあい柿沼かきぬま鹿島かしま梶田かじた片岡かたおか神田かんだ北川きたがわ北野きたの木田きだ清原きよはら黒川くろかわ黒木くろき小泉こいずみ古賀こが小谷こたに坂井さかい坂口さかぐち坂田さかた榊原さかきばら笹川ささがわ佐久間さくま志村しむら白石しらいし白井しらい杉浦すぎうら杉田すぎた瀬戸せと園田そのだ高井たかい高山たかやま滝沢たきざわ瀧澤たきざわ滝川たきがわ竹田たけだ竹中たけなか武藤むとう立花たちばな谷たに谷川たにがわ塚本つかもと津田つだ土井どい徳田とくだ戸田とだ冨田とみた長江ながえ長島ながしま長田ながた中井なかい中谷なかたに中原なかはら中森なかもり永野ながの奈良なら西尾にしお西岡にしおか西沢にしざわ西野にしの西本にしもと野崎のざき野中のなか萩原はぎわら長谷はせ畑はた服部はっとり花田はなだ林田はやしだ原口はらぐち日比野ひびの平山ひらやま平松ひらまつ深田ふかだ福岡ふくおか福本ふくもと藤川ふじかわ藤沢ふじさわ藤村ふじむら藤岡ふじおか藤野ふじの古田ふるた星ほし堀内ほりうち堀江ほりえ堀田ほった前川まえかわ牧野まきの増井ますい松浦まつうら松永まつなが松野まつの松山まつやま三上みかみ三木みき水口みずぐち溝口みぞぐち南みなみ宮川みやがわ宮城みやぎ宮田みやた宮下みやした三輪みわ村井むらい村松むらまつ村瀬むらせ村山むらやま持田もちだ森川もりかわ森本もりもと森下もりした森山もりやま矢野やの安井やすい柳田やなぎだ山川やまかわ山岸やまぎし山根やまね山村やまむら山室やまむろ湯浅ゆあさ横井よこい横田よこた吉野よしの吉原よしはら吉本よしもと米田よねだ若林わかばやし和田わだ渡わたり').matchAll(/([^ぁ-ん]+)([ぁ-ん]+)/g)].map(m => [m[1], m[2]]));
const YG = new Map([...('葵あおい結衣ゆい陽菜ひな莉子りこ美咲みさき凛りん芽依めい杏あん花はな華はな愛あい優奈ゆうな美優みゆう彩乃あやの彩花あやか結菜ゆいな結愛ゆあ心春こはる小春こはる咲良さくら桜さくら美桜みお真央まお紗希さき沙希さき早紀さき里奈りな莉奈りな玲奈れな麗奈れいな優花ゆうか優香ゆうか友香ゆうか琴音ことね美月みづき菜々子ななこ奈々なな七海ななみ千夏ちなつ千尋ちひろ舞まい舞衣まい真由まゆ麻衣まい遥はるか遥香はるか春香はるか楓かえで茜あかね栞しおり詩織しおり雫しずく澪みお綾あや綾香あやか明日香あすか由奈ゆな柚葉ゆずは柚希ゆずき梨花りか梨沙りさ理沙りさ知子ともこ智子ともこ太郎たろう一郎いちろう翔しょう大翔ひろと悠真ゆうま湊みなと健太けんた拓海たくみ大輝だいき翔太しょうた優斗ゆうと蓮れん颯太そうた陽太ようた結弦ゆづる昌磨しょうま優真ゆうま海斗かいと直樹なおき健けん誠まこと').matchAll(/([^ぁ-ん]+)([ぁ-ん]+)/g)].map(m => [m[1], m[2]]));
const KJ = /[\p{Script=Han}々〆ヶ]/u, hira = s => s.replace(/[ァ-ヶ]/g, c => c === 'ヶ' ? c : String.fromCharCode(c.charCodeAt(0) - 96)), yomiOf = r => sNorm(r.s ? r.s.yomi : TB.gs[r.id]?.y);
// 漢字の名前から、よみを推しはかる。読めなかったところから後ろは空ける
function yomiGuess(n) {
  n = sNorm(n); if (!KJ.test(n)) return n; if (YG.has(n)) return YG.get(n); const sp = n.search(/\s/); let a = '', b = '';
  if (sp > 0) { a = n.slice(0, sp); b = n.slice(sp).trim(); } else { for (let i = Math.min(4, n.length); i && !a; i--) if (YM.has(n.slice(0, i)) && (i > 1 || n.length === 1 || !KJ.test(n[1]) || YG.has(n.slice(1)))) { a = n.slice(0, i); b = n.slice(i); } if (!a) return ''; }
  const y = KJ.test(a) ? YM.get(a) : a; if (!y) return ''; const z = !KJ.test(b) ? b : YG.get(b) || ''; return z ? y + ' ' + z : y;
}
const abcC = () => L === 'ja' ? COLL : (abcC[L] ||= new Intl.Collator(LOCALE[L], {numeric: true}));
// 並べるときの見出し。[まとまり, 文字]。日本語では、かな → 英字など → よみの分からない漢字
function abcKey(r) { const y = yomiOf(r); if (L !== 'ja') return [0, y || sNorm(r.n)]; const k = hira(y || yomiGuess(r.n)).replace(sLead, ''); return k ? [/^[ぁ-ゖー]/.test(k) ? 0 : 1, k] : [2, sNorm(r.n)]; }
function abcSort(l, f = r => r) { const k = new Map(l.map(r => [r, abcKey(f(r))])); return l.sort((a, b) => { const x = k.get(a), y = k.get(b); return x[0] - y[0] || abcC().compare(x[1], y[1]) || COLL.compare(f(a).n, f(b).n); }); }
const yomiNo = rows => L !== 'ja' ? [] : rows.filter(r => !r.old && !yomiOf(r) && !yomiGuess(r.n));
function openSort(b) {
  const R = attView(recM, attT, '').rows, no = yomiNo(R), go = v => { S.attSo = v; saveS(); attAll(); if (v !== 'abc') return toast(t('at.soC1'), 3000); no.length ? toast(t('at.soNo', {n: no.length, a: no[0].n}), 8000, {label: t('at.yo'), run: openYomi}) : toast(t('at.soA1'), 3000); };
  toastOff(); openMenu(b, [{ic: 'tag', label: t('at.soC'), sub: t('at.soCD'), on: S.attSo !== 'abc', run: () => go('')}, {ic: 'abc', label: t('at.soA'), sub: t('at.soAD'), on: S.attSo === 'abc', run: () => go('abc')}, L === 'ja' && R.some(r => !r.old && KJ.test(r.n)) && '-', L === 'ja' && R.some(r => !r.old && KJ.test(r.n)) && {ic: 'edit', label: t('at.yo'), sub: no.length ? t('at.yoN', {n: no.length}) : t('at.yoD'), run: openYomi}]);
}
// 漢字の名前のよみを、まとめて入れる。直した人だけ保存する(推しはかったままの人は、書きこまない)
function openYomi() {
  const l = attView(recM, attT, '').rows.filter(r => !r.old && KJ.test(r.n)).map(r => ({...r, v: yomiOf(r) || yomiGuess(r.n), own: !!yomiOf(r)})).sort((a, b) => !!a.v - !!b.v); if (!l.length) return;
  const L1 = openSheet(t('at.yo'), `<p class="set-d">${t('at.yoH')}</p><div class="yol">${l.map((r, i) => `<label>${pAv(r)}<b>${esc(r.n)}</b><input type="text" data-i="${i}" maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="${esc(t('at.yoP'))}" value="${esc(r.v)}"></label>`).join('')}</div>`, {foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-k="ok">${t('a.decide')}</button>`}), I = [...L1.box.querySelectorAll('.yol input')];
  I.forEach((e, i) => { e.onkeydown = x => { if (x.key === 'Enter' && !x.isComposing) { x.preventDefault(); I[i + 1] ? I[i + 1].focus() : L1.box.querySelector('[data-k=ok]').focus(); } }; });
  L1.box.querySelector('[data-k=ok]').onclick = async () => {
    const ch = l.map((r, i) => [r, hira(sNorm(I[i].value))]).filter(([r, v]) => v !== r.v && !KJ.test(v)), bad = I.find(e => KJ.test(e.value)); if (bad) { bad.focus(); return toast(t('at.yoK'), 4000); } L1.close(); const gs = ch.filter(([r]) => r.g), sk = ch.filter(([r]) => r.s);
    if (gs.length) await tbPut(q => { for (const [r, v] of gs) if (q.gs[r.id]) { if (v) q.gs[r.id].y = v; else delete q.gs[r.id].y; } }); for (const [r, v] of sk) { const s = skById(r.id); if (s) { s.yomi = v; await saveSk(s); } } if (sk.length) { sortSk(); renderAll(); }
    S.attSo = 'abc'; saveS(); attAll(); toast(t('at.soA1'), 3000);
  };
}

/* ========== 名前を書き足す ========== */
// 1行に1人ずつ。「、」でも区切れる。表計算の表を貼ったときは、名前らしい列をとる
const namesOf = s => [...new Set(String(s || '').split(/[\n\r、，,;；]+/).map(l => sNorm(l.split('\t').map(x => x.trim()).filter(Boolean).find(x => !/^[\d\s./:()\-]+$/.test(x)) || '').replace(/^\d{1,3}[.)]\s*|^[・●■*\-]+\s*/, '').slice(0, 40)).filter(Boolean))];
function attAdd(txt, k) { // k:その日に来た人として足す
  const l = namesOf(txt), dup = [], inn = [], fresh = []; if (!l.length) return null;
  for (const n of l) {
    const q = norm(n), is = tbIds().find(i => norm(pOf(i).n) === q); if (is) { dup.push(n); inn.push(is); continue; }
    const id = skaters.find(s => norm(s.name) === q)?.id || Object.keys(TB.gs).find(i => norm(TB.gs[i].n) === q); inn.push(id || 'g' + uid()); fresh.push([inn.at(-1), n, !id]);
  }
  const tid = attT; if (fresh.length) tbPut(r => { const T = tid ? r.list.find(x => x.id === tid) : r.main; if (!T) return; for (const [id, n, mk] of fresh) { if (mk) r.gs[id] = {n}; T.mem = [...(T.mem || []).filter(x => x !== id), id]; T.hid = (T.hid || []).filter(x => x !== id); } });
  const op = k && attStep(() => attPut(k, o => { delete o.off; for (const i of inn) if (!o.m[i]) o.m[i] = 'y'; }, tid, {if: 1}));
  const back = () => { tbPut(r => { const T = tid ? r.list.find(x => x.id === tid) : r.main; for (const [id, , mk] of fresh) { if (T) T.mem = (T.mem || []).filter(x => x !== id); if (mk) delete r.gs[id]; } }); if (k) attUndo(op); attAll(); };
  if (fresh.length) toast(t(fresh.length > 1 ? 'at.addedP' : 'at.addedP1', {n: fresh.length, a: fresh[0][1]}) + (dup.length ? '\n' + t('at.dupP', {a: dup.join('、')}) : ''), 4500, {label: t('a.undo'), run: back}); else if (!k) toast(t('at.dupP', {a: dup.join('、')}), 3500);
  return inn;
}
let attNmV = {t: '', p: ''}, attCm = false, attLate = false; // 書きかけの名前と、かな漢字の変換中かどうか
const nameRow = w => `<div class="arw">${ic('add')}<input type="text" data-w="${w}" list="attNm" enterkeyhint="done" autocomplete="off" value="${esc(attNmV[w])}" placeholder="${esc(t('at.namP'))}" aria-label="${esc(t('at.namP'))}"><button class="q sm" data-a="nadd">${t('at.addB')}</button></div>`;
function nameGo(i, txt) {
  const w = i.dataset.w, k = i.closest('[data-ap]')?.dataset.ap || '', r = attAdd(txt ?? i.value, w === 'p' ? k : ''); if (!r) return i.focus(); attNmV[w] = ''; i.value = ''; attAll(); const n = [...document.querySelectorAll(`.arw input[data-w="${w}"]`)].at(-1); n?.focus({preventScroll: true}); n?.scrollIntoView({block: 'nearest'});
  for (const x of r) document.querySelectorAll(`.att [data-pn="${CSS.escape(x)}"],[data-ps="${CSS.escape(x)}"] .adn`).forEach(e => { e.classList.add('nw'); setTimeout(() => e.classList.remove('nw'), 1600); });
}

/* ========== 見た目の部品 ========== */
const AMK = {y: '<path pathLength="1" d="M12 4.300a7.700 7.700 0 1 1-.01 0"/>', l: '<path pathLength="1" d="M12 4.800 19.700 18.500H4.300z"/>', n: '<path pathLength="1" d="M5.900 5.900 18.100 18.100"/><path pathLength="1" d="M18.100 5.900 5.900 18.100"/>'};
for (const k in AMK) P['mk' + k] = AMK[k]; // メニューの絵にも使う
const atL = k => t('at.' + k).replace(' / ', '/<wbr>'); // 小さいボタンの中の「出席」など
const amk = (m, cls = '') => `<svg class="mk3 ${m || 'u'} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${AMK[m] || '<circle cx="12" cy="12" r="1.700"/>'}</svg>`;
const am3 = (m, big) => `<span class="am3${big ? ' lg' : ''}">${['y', 'l', 'n'].map(k => `<button class="${k}${m === k ? ' on' : ''}" data-m="${k}" aria-pressed="${m === k}">${amk(k)}<small>${atL(k)}</small></button>`).join('')}</span>`;
const hmS = s => (s || '').replace(/^0/, ''), attHm = (k, tid) => { const a = DK(k, tid); return a?.f ? hmS(a.f) + '〜' + hmS(a.e) : ''; }, attSub = k => [DK(k)?.t, attHm(k)].filter(Boolean).join(' ');
const kLab = (k, tid = attT) => { const l = sesOf(dd(k), tid); return l.length < 2 && !k.includes('~') ? '' : hmS(DK(k, tid)?.f) || t('at.nth', {n: Math.max(0, l.indexOf(k)) + 1}); }; // 同じ日に2回あるときだけ、時刻か「2回目」をそえる
const kName = (k, tid) => [mdName(dd(k)), kLab(k, tid)].filter(Boolean).join(' '), moName = ym => new Date(...ym.split('-').map((v, i) => i ? v - 1 : +v), 1).toLocaleDateString(LOCALE[L], ym.slice(0, 4) === attDay0().slice(0, 4) ? {month: 'long'} : {year: 'numeric', month: 'short'});
const moShort = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOCALE[L], ym.slice(0, 4) === attDay0().slice(0, 4) ? {month: 'short'} : {year: 'numeric', month: 'numeric'}); }; // スマホの見出し
const kDay = k => kLab(k) && !DK(k)?.f ? kName(k) : mdName(dd(k)); // 時間は別に書くときの、日の名前
const pAv = (r, c = '') => avatar(r.s || {name: r.n, id: r.id}, c + (r.s ? '' : ' gu'));
const recTabs = () => `<span class="seg rct" role="tablist">${[['run', 'p.recWho', 'chart'], ['att', 'at.t', 'att']].map(([k, l, i]) => `<button role="tab" data-rt="${k}" class="${recTab === k ? 'on' : ''}" aria-selected="${recTab === k}">${ic(i)}${t(l)}</button>`).join('')}</span>`;
const tbSpan = (tid, nw) => { const l = attKeys(tid).sort(kCmp(tid)), nm = k => nw ? `${+k.slice(5, 7)}/${+k.slice(8, 10)}` : mdName(dd(k)); if (attOne(tid)) return !l.length ? '' : dd(l[0]) === dd(l.at(-1)) ? nm(l[0]) : `${nm(l[0])}〜${nm(l.at(-1))}`; const ym = attDay0().slice(0, 7); return t('at.mDays', {m: moName(ym), n: attView(ym, tid, '').days.length}); };
// はじめに開く日。きょうのいまの回 → つぎの日 → 最後の日
function attStart() { const t0 = attDay0(), l = attView(recM, attT, '').days, nowM = t0.slice(0, 7); if (attOne() || recM === nowM) { const s = sesOf(t0); return s.length ? sesNow(s) : !attT ? t0 : l.find(k => dd(k) > t0) || l.at(-1) || ''; } return (recM > nowM ? l[0] : l.at(-1)) || ''; }

/* ========== 出欠表 ========== */
function renderAtt() {
  if (attCm) { attLate = true; return; } if (!tbOf()) attT = '';
  const box = $('rec'), w0 = box.querySelector('.atw'), ae = document.activeElement, was = {x: w0?.scrollLeft || 0, y: w0?.scrollTop || 0, p: box.querySelector('.adl')?.scrollTop || 0, w: ae?.closest?.('#rec .arw') ? ae.dataset.w : '', c: ae?.matches?.('#rec .ac')};
  const t0 = attDay0(), nowM = t0.slice(0, 7), one = attOne(), W = wide(); if (attD && (!one && attD.slice(0, 7) !== recM || !sesOf(dd(attD)).includes(attD) && (attT || attD !== t0))) attD = ''; if (!attD) attD = attStart();
  const A = attView(recM, attT, ''), cl = clubs().filter(c => A.rows.some(r => r.club === c)), noC = A.rows.some(r => !r.club); if (attClub && (attClub === NOONE ? !noC : !cl.includes(attClub)) || attT && A.rows.length < 13) attClub = ''; const M = attClub ? attView() : A, nd = M.days.length, next = M.days.find(k => dd(k) >= t0);
  const say = [], done = M.past.filter(k => dd(k) < t0 || M.ran.get(k).size || Object.keys(DK(k)?.m || {}).length); if (done.length) say.push(`<b>${t('at.sum', {d: done.length, n: (done.reduce((a, k) => a + M.cnt(k), 0) / done.length).toFixed(1).replace(/\.0$/, '')})}</b>`);
  if (next) { const u = M.rows.filter(r => !r.old && !M.at(next, r.id)).length; say.push(`<span>${t(dd(next) === t0 ? 'at.sumT' : 'at.sumN', {d: kName(next), a: M.cnt(next)})}${u ? t('at.sumU', {n: u}) : ''}</span>`); }
  const nx = recYm(nowM, 1), hb = one ? null : !nd && recM >= nowM ? attHabit(recM) : nd && recM === nowM && +t0.slice(8) >= 18 && !attView(nx, attT, '').days.length ? attHabit(nx) : null, hbT = hb && t('at.habit', {w: hb.w, m: moName(hb.ym), n: hb.l.length}); if (hb && nd && W) say.push(`<button class="hbt" data-a="habit" data-ym="${hb.ym}">${ic('cal')}${esc(hbT)}</button>`);
  const ch = (cl.length > 1 || cl.length && noC) && (!attT || A.rows.length > 12) ? `<div class="chs">${[['', t('all')], ...cl.map(c => [c, c]), ...(noC ? [[NOONE, t('noClub')]] : [])].map(([v, l]) => `<button data-ac="${esc(v)}" class="${v === attClub ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : '';
  const KN = new Map(M.days.map(k => [k, kName(k)])), c0 = M.days.flatMap(k => M.rows.map(r => k + '|' + r.id)), fc = c0.includes(attFc) ? attFc : (M.days.includes(attD) ? attD : M.days[0]) + '|' + M.rows[0]?.id, cls = k => `${dd(k) === t0 ? 'td' : ''}${k === attD ? ' on' : ''}`;
  const head = (k, i) => { const b = kLab(k), mo = one && (!i || M.days[i - 1].slice(0, 7) !== k.slice(0, 7)); return `<th class="${cls(k)} ${wkCls(k)}"><button data-ad="${k}" aria-label="${esc(t('at.open', {d: KN.get(k)}))}"><small>${wkd(k).toLocaleDateString(LOCALE[L], {weekday: 'short'})}</small><b class="n${mo ? ' mo' : ''}">${mo ? +k.slice(5, 7) + '/' : ''}${+k.slice(8, 10)}</b>${b ? `<i>${esc(b)}</i>` : ''}</button></th>`; };
  const cell = (k, r) => { const m = M.at(k, r.id), x = DK(k)?.x?.[r.id], q = k + '|' + r.id; return `<td class="${cls(k)}"><button class="ac" data-cd="${k}" data-cs="${esc(r.id)}" tabindex="${q === fc ? 0 : -1}" aria-label="${esc(`${r.n} ${KN.get(k)} ${t('at.' + (m || 'u'))}${x ? ' ' + x : ''}`)}"${x ? ` title="${esc(x)}"` : ''}>${amk(m)}${x ? '<i></i>' : ''}</button></td>`; };
  const nmW = Math.max(3, ...M.rows.map(r => [...r.n].reduce((a, c) => a + (c > '\u2e80' ? 1 : 0.6), 0))).toFixed(1); // いちばん長い名前の幅(文字の数)。名前の列の広さに使う
  const CS = M.past.length ? 1 : 0, noP = !M.rows.length, now0 = !nd && !attT && recM === nowM && !W, tell = nd ? '' : `<td class="ce" ${noP ? 'colspan="2"' : `rowspan="${M.rows.length}"`}><div class="at0">${noP ? `<h2>${t('at.noP')}</h2><p>${t(attT ? 'at.noPD1' : 'at.noPD')}</p>${attT ? '' : `<button class="q" data-a="gosk">${ic('person')}${t('a.newSk')}</button><button class="q" data-a="scan">${ic('scan')}${t('oc.in')}</button>`}` : `<h2>${t(one ? 'at.none1' : 'at.none', {m: moName(recM)})}</h2><p>${t(attT ? 'at.noneD1' : 'at.noneD')}</p>${hb ? `<button class="go" data-a="habit" data-ym="${hb.ym}">${ic('cal')}<span>${esc(t('at.habit0', {w: hb.w, n: hb.l.length}))}</span></button><button class="q" data-a="adays">${t('at.pickD')}</button>` : `<button class="${now0 ? 'q' : 'go'}" data-a="adays">${ic('add')}${t('at.add')}</button>`}`}</div></td>`;
  const row = (r, i) => `<tr><th class="c0"><button data-pn="${esc(r.id)}">${pAv(r)}<b>${esc(r.n)}</b></button></th>${nd ? M.days.map(k => cell(k, r)).join('') + `<td class="ca"></td>${CS ? `<td class="cs" data-ys="${esc(r.id)}"><b class="n">${r.y}</b><small>/${M.past.length}</small></td>` : ''}` : i ? '' : tell}</tr>`;
  const tb = `<div class="atw${nd ? '' : ' no'}"><table class="att${M.days.some(k => kLab(k)) ? ' ses' : ''}" style="--nw:${nmW}"><thead><tr><th class="c0"><div class="hn"><button data-a="asort" aria-haspopup="menu" aria-label="${esc(t('at.so'))}" title="${esc(t('at.so'))}" ${noP ? 'disabled' : ''}><span>${t(S.attSo === 'abc' ? 'at.soA' : 'name')}</span>${noP ? '' : ic('sort')}</button><button data-a="nmgo" aria-label="${esc(t('at.namP'))}" title="${esc(t('at.namP'))}">${ic('add')}</button></div></th>${nd ? M.days.map(head).join('') + `<th class="ca"><button data-a="adays" aria-label="${esc(t('at.add'))}" title="${esc(t('at.add'))}">${ic('add')}</button></th>${CS ? `<th class="cs">${t('at.y')}</th>` : ''}` : '<th></th>'}</tr></thead><tbody>${noP ? tell && `<tr>${tell}</tr>` : M.rows.map(row).join('')}<tr class="ar"><td colspan="${nd ? nd + 2 + CS : 2}">${nameRow('t')}</td></tr></tbody>${nd ? `<tfoot><tr><th class="c0"><span>${t('at.cnt')}</span></th>${M.days.map(k => `<td class="${cls(k)}" data-yc="${k}"><b class="n">${M.cnt(k) || ''}</b></td>`).join('')}<td class="ca"></td>${CS ? '<td class="cs"></td>' : ''}</tr></tfoot>` : ''}</table></div>`;
  const pens = nd && !noP ? `<div class="atk"><div class="pens" role="group" aria-label="${esc(t('at.pen'))}">${['y', 'l', 'n', 'x'].map(k => `<button data-pen="${k}" class="${k}${attPen === k ? ' on' : ''}" aria-pressed="${attPen === k}">${k === 'x' ? ic('bksp') : amk(k)}<span>${k === 'x' ? t('at.er') : atL(k)}</span></button>`).join('')}</div><p class="atn">${attPen ? t(matchMedia('(hover:hover)').matches ? 'at.penOn' : 'at.penOnT') : t('at.penD') + (attT && !tbOf().auto ? '' : t('at.dot') + t('at.auto'))}</p><button class="q sm atu" data-a="aundo" ${attUn.length ? '' : 'disabled'}>${ic('undo')}<span>${t('a.back')}</span></button></div>` : '';
  const g0 = attT ? next && dd(next) === t0 ? sesNow(sesOf(t0)) : next || M.days.at(-1) : sesOf(t0).length ? sesNow(sesOf(t0)) : t0;
  box.innerHTML = `<div class="vh">${recTabs()}<button class="tbn" data-a="tabs" aria-haspopup="menu"><span><b>${esc(tbNm())}</b><small></small></span>${ic('down')}</button><button class="q tbx" data-a="newtb">${ic('add')}<span>${t('at.newT')}</span></button>${one ? `<h1 class="mon">${tbSpan(attT, !W)}</h1>` : `<span class="monw"><button class="ib" data-a="prev" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><h1>${W ? ymName(recM) : moShort(recM)}</h1><button class="ib" data-a="next" aria-label="${esc(t('p.mNext'))}" ${recM >= recYm(nowM, 12) ? 'disabled' : ''}>${ic('right')}</button></span>`}<span class="sp"></span><button class="q atb" data-a="adays">${ic('cal')}<span>${t('at.add')}</span></button><button class="q" data-a="aout" aria-label="${esc(t('p.recOut'))}" ${nd ? '' : 'disabled'}>${ic('share')}<span>${t('p.recOut')}</span></button></div>
    <div class="atx"><p class="rcs">${say.join('')}</p>${ch}<button class="q sm ntb" data-a="note" title="${esc(t('nt.d'))}">${ic('desk')}<span>${t('nt.b')}</span></button></div><div class="atg"><div class="card atc${attPen ? ' pen' : ''}" data-pn0="${attPen}">${tb}${pens}</div>${W && attD && !noP ? `<div class="card atd" data-ap="${attD}">${attPanel(attD)}</div>` : ''}</div>
    ${!noP && (nd || now0) ? `<div class="atf"><button class="q" data-a="adays">${ic('cal')}<span>${t('at.add')}</span></button>${g0 ? `<button class="go" data-a="take" data-k="${g0}">${ic('prep')}<span>${dd(g0) === t0 ? t('at.take') : t('at.open', {d: kName(g0)})}</span></button>` : ''}</div>` : ''}
    <datalist id="attNm">${[...skaters.map(s => [s.id, s.name]), ...Object.entries(TB.gs).map(([i, g]) => [i, g.n])].filter(([i]) => !A.rows.some(r => r.id === i)).slice(0, 200).map(([, n]) => `<option value="${esc(n)}">`).join('')}</datalist>`;
  savedUi(); const w = box.querySelector('.atw'); if (w) { const k = attT + '|' + (one ? '' : recM); if (attSeen === k) { w.scrollLeft = was.x; w.scrollTop = was.y; } else { attSeen = k; const c = w.querySelector('thead th.on, thead th.td') || [...w.querySelectorAll('thead [data-ad]')].at(-1)?.parentElement; if (c && nd) w.scrollLeft = Math.max(0, c.offsetLeft - w.clientWidth * 0.62); } } const l = box.querySelector('.adl'); if (l) l.scrollTop = was.p;
  if (was.w) { const i = box.querySelector(`.arw input[data-w="${was.w}"]`); if (i) { i.focus({preventScroll: true}); i.setSelectionRange(i.value.length, i.value.length); } } if (was.c) box.querySelector('.ac[tabindex="0"]')?.focus({preventScroll: true});
}
// いつもの曜日。直近8週に、くり返し練習していた曜日と、その時間から、次の月の日を考える
function attHabit(ym, tid = attT) {
  const t0 = attDay0(), end = ym + '-01' < t0 ? t0 : ym + '-01', from = dayOf(+wkd(end) - 56 * DAY + CUT), l = [...new Set([...attKeys(tid), ...(tid ? [] : [...ranAll().keys()].filter(d => !AD('').d[d]))])].filter(k => dd(k) >= from && dd(k) < end).sort(), n = {}, last = {}; if (l.length < 3) return null;
  for (const k of new Set(l.map(dd))) { const w = wkd(k).getDay(); n[w] = (n[w] || 0) + 1; } for (const k of l) { const a = DK(k, tid); if (a?.f || a?.t) last[wkd(k).getDay()] = {t: a.t, f: a.f, e: a.e}; }
  const wk = Math.max(1, Math.min(8, Math.round((+wkd(l.at(-1)) - +wkd(l[0])) / (7 * DAY)) + 1)), ws = Object.keys(n).map(Number).filter(w => n[w] >= Math.max(2, wk * 0.4)).sort((a, b) => (a + 6) % 7 - (b + 6) % 7); if (!ws.length) return null;
  const [Y, Mo] = ym.split('-').map(Number), out = Array.from({length: new Date(Y, Mo, 0).getDate()}, (_, i) => `${ym}-${pad2(i + 1)}`).filter(d => d >= t0 && ws.includes(wkd(d).getDay()) && !sesOf(d, tid).length && !DK(d, tid)); if (!out.length) return null;
  return {ym, l: out, last, w: ws.length > 6 ? t('at.every') : ws.map(w => new Date(2023, 0, 1 + w).toLocaleDateString(LOCALE[L], {weekday: 'short'})).join(L === 'en' ? ', ' : '・')};
}
async function habitGo(ym) { await attLoad(ym); const h = attHabit(ym); if (!h) return; const op = attStep(() => h.l.forEach(d => attPut(d, o => { delete o.off; Object.assign(o, h.last[wkd(d).getDay()] || {}); }, attT, {if: 1}))); recM = ym; attD = ''; renderRec(); toast(t('at.added', {n: h.l.length}), 5000, {label: t('a.undo'), run: () => attUndo(op)}); }

/* ========== 表に書きこむ ==========
   ペンをえらんで、ますを押す。マウスなら、なぞってまとめて書ける。指でなぞると表が動くので、指では1つずつ押す */
let attPt = null, attPtAt = 0;
function inkTo(k, id, v) { const cur = attOf(k, id), auto = attRan(k).has(id); if (v === 'x' ? !DK(k)?.m[id] : cur === v && (DK(k)?.m[id] || auto)) return false; attPut(k, o => { delete o.off; if (v === 'x' || v === 'y' && auto) delete o.m[id]; else o.m[id] = v; }); return true; }
function inkCell(c, P) { const k = c.dataset.cd, id = c.dataset.cs, q = k + '|' + id; if (P.seen.has(q)) return; P.seen.add(q); if (!P.v) P.v = attPen !== 'x' && attOf(k, id) === attPen && DK(k)?.m[id] ? 'x' : attPen; if (inkTo(k, id, P.v)) attPaint(k, id); }
function inkEnd() { if (!attPt) return; const m = attOp; attOp = null; attPt = null; attPtAt = Date.now(); attKeep(m); undoUi(); if (view === 'prep') renderPrep(); }
const undoUi = () => document.querySelectorAll('.atu').forEach(b => { b.disabled = !attUn.length; });
$('rec').addEventListener('pointerdown', e => { const c = e.target.closest?.('.ac'); if (!c || !attPen || e.button || e.pointerType !== 'mouse') return; e.preventDefault(); c.focus({preventScroll: true}); attPt = {id: e.pointerId, x: e.clientX, y: e.clientY, v: '', seen: new Set()}; attOp = []; inkCell(c, attPt); });
addEventListener('pointermove', e => { const P = attPt; if (!P || e.pointerId !== P.id) return; const n = Math.max(1, Math.ceil(Math.hypot(e.clientX - P.x, e.clientY - P.y) / 22)); for (let i = 1; i <= n; i++) { const c = document.elementFromPoint(P.x + (e.clientX - P.x) * i / n, P.y + (e.clientY - P.y) * i / n)?.closest?.('#rec .ac'); if (c) inkCell(c, P); } P.x = e.clientX; P.y = e.clientY; });
addEventListener('pointerup', inkEnd); addEventListener('pointercancel', inkEnd); addEventListener('blur', inkEnd);
// 表の中は、矢印キーで動いて、1・2・3 で書ける(0 と Delete で消す)
const ATK = {1: 'y', 2: 'l', 3: 'n', 0: 'x', Backspace: 'x', Delete: 'x'}, ATG = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]};
const attKeyOn = e => !!e.target.closest?.('.ac') && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key in ATK || e.key in ATG || e.key === 'Enter' || e.key === ' ');
$('rec').addEventListener('keydown', e => {
  const c = e.target.closest?.('.ac'); if (!c || !attKeyOn(e)) return; const g = ATG[e.key], v = ATK[e.key]; if (!g && !v) return; e.preventDefault(); e.stopPropagation();
  if (g) { const tr = c.closest('tr'), i = [...tr.children].indexOf(c.parentElement), r = g[0] < 0 ? tr.previousElementSibling : g[0] ? tr.nextElementSibling : tr, n = r?.children[i + g[1]]?.querySelector('.ac'); if (n) { n.focus({preventScroll: true}); n.scrollIntoView({block: 'nearest', inline: 'nearest'}); } return; }
  attStep(() => { if (inkTo(c.dataset.cd, c.dataset.cs, v)) attPaint(c.dataset.cd, c.dataset.cs); }); undoUi();
});
$('rec').addEventListener('focusin', e => { const c = e.target.closest?.('.ac'); if (!c) return; attFc = c.dataset.cd + '|' + c.dataset.cs; document.querySelectorAll('#rec .ac[tabindex="0"]').forEach(x => { x.tabIndex = -1; }); c.tabIndex = 0; });
// 名前を書き足す欄(表の下と、その日の欄の下)
function nameBind(root) {
  root.addEventListener('input', e => { if (e.target.closest('.arw')) attNmV[e.target.dataset.w] = e.target.value; });
  root.addEventListener('compositionstart', e => { if (e.target.closest('.arw')) attCm = true; }); root.addEventListener('compositionend', () => { attCm = false; if (attLate) { attLate = false; setTimeout(renderRec, 0); } }); root.addEventListener('focusout', () => { attCm = false; });
  root.addEventListener('keydown', e => { const i = e.target.closest('.arw input'); if (i && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); nameGo(i); } });
  root.addEventListener('paste', e => { const i = e.target.closest('.arw input'), s = e.clipboardData?.getData('text') || ''; if (i && /[\n\r\t]/.test(s.trim())) { e.preventDefault(); nameGo(i, s); } }); // 何人もまとめて貼ったとき
}
nameBind($('rec'));

/* ========== その日の出欠をとる ========== */
const attRowsOf = k => attView(k.slice(0, 7)).rows.filter(r => !r.old || DK(k)?.m[r.id] || attRan(k).has(r.id));
function attRow(k, r, ran, lab) { // lab があるとき(1人ぶんの画面)は、名前のかわりに日を出す
  const m = attOf(k, r.id, attT, ran), x = DK(k)?.x?.[r.id], a = ran.get(r.id), sub = x ? esc(x) : a && !DK(k)?.m[r.id] ? t('at.ran', {h: clock(new Date(a.t))}) : /[ln]/.test(m) ? `<u>${t('at.memoAdd')}</u>` : lab ? esc(attSub(k)) : r.g ? t('at.guest') : '';
  return `<div class="adp ${m || 'u'}${lab ? ' dy' : ''}" data-ps="${esc(r.id)}" data-pk="${k}">${lab ? '' : pAv(r)}<button class="adn" data-a="amemo" aria-label="${esc((lab || r.n) + ' ' + t('at.memo'))}"><b>${esc(lab || r.n)}</b>${sub ? `<small>${sub}</small>` : ''}</button>${am3(m)}</div>`;
}
const attStat = (rows, k, ran) => { const o = {y: 0, l: 0, n: 0, u: 0}; for (const r of rows) o[attOf(k, r.id, attT, ran) || 'u']++; return o; };
function attHeadHtml(k, rows, ran) { // 人数を押すと、その人たちだけになる
  const c = attStat(rows, k, ran), n = rows.length, g = n - c.u, fl = (x, h) => `<button data-fl="${x}" class="${attF === x ? 'on' : ''}" aria-pressed="${attF === x}" ${c[x] || attF === x ? '' : 'disabled'}>${h}</button>`;
  return `<div class="adr${n && !c.u ? ' all' : ''}"><svg viewBox="0 0 92 62" aria-hidden="true"><rect x="4" y="4" width="84" height="54" rx="22"/><rect x="4" y="4" width="84" height="54" rx="22" pathLength="1" style="stroke-dasharray:${n ? g / n : 0} 1"/></svg><b class="n">${g}<small>/${n}</small></b></div><div class="adt"><p class="ads">${n && !c.u ? `<b class="okk">${t('at.all')}</b>` : fl('u', `<b>${t('at.leftN', {n: c.u})}</b>`)}</p><p class="adc">${['y', 'l', 'n'].map(x => fl(x, `${amk(x)}${t('at.' + x)} <b class="n">${c[x]}</b>`)).join('')}</p></div>`;
}
function attFoot(k, rows, ran) {
  const c = attStat(rows, k, ran), t0 = attDay0(), d = dd(k), come = rows.filter(r => r.s && /[yl]/.test(attOf(k, r.id, attT, ran))).length;
  return `${c.u ? `<button class="q" data-a="arest" aria-haspopup="menu">${t('at.restM', {n: c.u})}</button>` : ''}${d === t0 && come || d > t0 && come && !c.u ? `<button class="${!c.u && d === t0 ? 'go' : 'pri'} adm" data-a="amake">${ic('list')}<span>${t('at.make', {n: come})}</span></button>` : ''}`;
}
const attListHtml = (k, rows, ran) => { const l = attF ? rows.filter(r => (attOf(k, r.id, attT, ran) || 'u') === attF) : rows; return l.map(r => attRow(k, r, ran)).join('') + nameRow('p'); };
function attPanel(k) {
  const rows = attRowsOf(k), ran = attRan(k); if (attF && !rows.some(r => (attOf(k, r.id, attT, ran) || 'u') === attF)) attF = ''; // しぼった人がだれもいなくなったら、全員にもどす
  const t0 = attDay0(), known = sesOf(dd(k)).includes(k), lab = kLab(k), sub = [lab && !DK(k)?.f ? lab : '', attSub(k)].filter(Boolean).join(' ');
  return `<div class="adh"><h2>${t('at.taking', {d: mdName(dd(k))})}</h2><p>${dd(k) === t0 ? `<i>${t('at.today')}</i>` : ''}${esc(sub)}</p>${rows.length ? `<button class="q sm adk" data-a="amsg" aria-haspopup="menu">${ic('msg')}<span>${t('at.msg')}</span></button>` : ''}<button class="ib" data-a="aedit" aria-label="${esc(t('at.edit'))}" title="${esc(t('at.edit'))}">${ic('edit')}</button><button class="ib shx" data-x aria-label="${esc(t('close'))}">${ic('x')}</button></div><div class="adg">${attHeadHtml(k, rows, ran)}</div>${known ? '' : `<p class="set-d adx">${t('at.newDay')}</p>`}<div class="adl">${attListHtml(k, rows, ran)}</div><div class="adf">${attFoot(k, rows, ran)}</div>`;
}
const attPans = k => document.querySelectorAll(k ? `[data-ap="${k}"]` : '[data-ap]');
function attAll() { attPans().forEach(p => { const y = p.querySelector('.adl')?.scrollTop; p.innerHTML = attPanel(p.dataset.ap); const l = p.querySelector('.adl'); if (l) l.scrollTop = y; }); layers.forEach(l => l.redo?.()); if (view === 'rec' && recTab === 'att') renderRec(); if (view === 'prep') renderPrep(); }
// 1人ぶんだけ描き直す。押したしるしは、氷に描くように線が伸びる
function attPaint(k, id) {
  const ran = attRan(k), rows = attRowsOf(k), r = rows.find(x => x.id === id);
  document.querySelectorAll(`[data-ps="${CSS.escape(id)}"][data-pk="${k}"]`).forEach(e => { if (!r) return; const f = document.activeElement?.dataset?.m, had = e.contains(document.activeElement), n = el(''); n.innerHTML = attRow(k, r, ran, e.classList.contains('dy') ? kDay(k) : ''); const x = n.firstChild; e.replaceWith(x); x.querySelector('.am3 .on')?.classList.add('new'); if (had && f) x.querySelector(`[data-m="${f}"]`)?.focus({preventScroll: true}); });
  attPans(k).forEach(p => { const g = p.querySelector('.adg'), was = g.querySelector('rect+rect')?.style.strokeDasharray; g.innerHTML = attHeadHtml(k, rows, ran); const b = g.querySelector('rect+rect'), to = b.style.strokeDasharray; if (was && was !== to) { b.style.strokeDasharray = was; void b.getBoundingClientRect(); b.style.strokeDasharray = to; } p.querySelector('.adf').innerHTML = attFoot(k, rows, ran); p.querySelector('.adx')?.remove(); });
  layers.forEach(l => l.stat?.()); undoUi(); if (view !== 'rec' || recTab !== 'att') return; const c = document.querySelector(`.ac[data-cd="${k}"][data-cs="${CSS.escape(id)}"]`); if (!c) { if (!attPt && (attOne() || k.slice(0, 7) === recM)) renderAtt(); return; }
  const M = attView(), m = M.at(k, id), x = DK(k)?.x?.[id]; c.innerHTML = amk(m, 'new') + (x ? '<i></i>' : ''); c.title = x || ''; c.setAttribute('aria-label', `${r?.n || ''} ${kName(k)} ${t('at.' + (m || 'u'))}`); const y = document.querySelector(`[data-ys="${CSS.escape(id)}"] b`), n = document.querySelector(`[data-yc="${k}"] b`); if (y) y.textContent = M.rows.find(q => q.id === id)?.y ?? ''; if (n) n.textContent = M.cnt(k) || '';
}
function attMark(k, id, m, on) { // もう一度押すと、しるしを消す。on:押したボタンが、もうそのしるしになっていた
  const auto = attRan(k).has(id), cur = DK(k)?.m[id] || ''; attStep(() => attPut(k, o => { delete o.off; o.m[id] = m === 'y' && auto || on ? '' : m; })); if (m === 'y' && auto && (cur === '' || cur === 'y')) toast(t('at.autoT'), 3500); attPaint(k, id); if (view === 'prep') renderPrep();
}
function attMemo(anchor, k, id, cell) {
  const n = pOf(id)?.n || DK(k)?.nm?.[id] || '', ran = attRan(k).get(id);
  openPop(anchor, `<b>${esc(n)}<small class="mut"> ${esc(kName(k))}</small></b>${cell ? am3(attOf(k, id), true) : ''}${ran ? `<p class="mut">${t('at.ranN', {h: clock(new Date(ran.t)), n: ran.n})}</p>` : ''}<label class="fld"><span>${t('at.memo')}</span><input type="text" maxlength="30" value="${esc(DK(k)?.x?.[id] || '')}" placeholder="${esc(t('at.memoP'))}"></label><div class="row">${cell && DK(k)?.m[id] ? `<button class="q" data-k="clr">${t('at.clr')}</button>` : ''}<span class="sp"></span><button class="${cell ? 'q' : 'go'}" data-k="ok">${t(cell ? 'close' : 'a.decide')}</button></div>`, b => {
    let v0 = DK(k)?.x?.[id] || ''; const i = b.querySelector('input'), save = () => { const v = i.value.trim(); if (v !== v0) { v0 = v; attStep(() => attPut(k, o => { o.x = {...o.x, [id]: v}; if (v) (o.nm = o.nm || {})[id] = n; })); attPaint(k, id); } };
    i.onchange = save; i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { save(); closePop(); } }; b.onclick = e => { const x = e.target.closest('button'); if (!x) return; save(); if (x.dataset.m) { attMark(k, id, x.dataset.m, x.classList.contains('on')); return closePop(); } if (x.dataset.k === 'clr') { attStep(() => attPut(k, o => { delete o.m[id]; })); attPaint(k, id); } if (x.dataset.k) closePop(); }; if (!cell && wide()) i.focus();
  }, 'msg attp');
}
// まとめて変えて、「元に戻す」を出す
function attBulk(k, f, msg) { const op = attStep(() => attPut(k, f, attT, {if: 1})); attAll(); toast(msg, 4500, {label: t('a.undo'), run: () => attUndo(op)}); }
async function attMake(k) { // 出席の人だけで順番をつくる。遅れて来る人は、あとに入れる
  if (guard() || await changedNow()) return; await attSync(true); const ran = attRan(k), v = r => attOf(k, r.id, attT, ran), all = attRowsOf(k), rows = all.filter(r => r.s && /[yl]/.test(v(r))), on = new Set(rows.map(r => 's:' + r.id)); if (!on.size) return;
  const p = curP() || await newPl(t('p.plNew', {d: new Date().toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric'})})), other = attClub ? new Set(skaters.filter(s => !all.some(r => r.id === s.id)).map(s => 's:' + s.id)) : new Set();
  const keep = asItems(p).filter(x => !isSk(x.e) || on.has(x.e) || other.has(x.e)), inn = new Set(keep.map(x => x.e)), add = [...rows.filter(r => v(r) === 'y'), ...rows.filter(r => v(r) === 'l')].map(r => 's:' + r.id).filter(e => !inn.has(e));
  if (!(await setOrder(p, [...keep, ...add.map(e => ({e, from: -1}))]))) return; layers.slice().forEach(l => l.close()); prepTab = wide() ? 'mem' : 'ord'; setView('prep'); toast(t('at.made', {n: on.size}), 4500, undoAct());
}
async function openTake(k) { // スマホでは、画面いっぱいの1枚にする
  await attLoad(k.slice(0, 7)); attF = ''; if (wide()) { attD = k; if (!attOne()) recM = k.slice(0, 7); return renderRec(); }
  const L1 = openLayer('sheet attd', `<div class="sb" data-ap="${k}">${attPanel(k)}</div>`, {onClose: () => { attF = ''; if (view === 'rec') renderRec(); }}); L1.box.setAttribute('aria-label', t('at.taking', {d: kName(k)})); L1.box.addEventListener('click', attClick); nameBind(L1.box);
}

/* ========== 1人ぶんを、まとめて書く ========== */
function openPerson(id) {
  const get = () => attView(recM, attT, '').rows.find(r => r.id === id); let r = get(); if (!r) return; const tid = attT, days = attView(recM, attT, '').days;
  const L1 = openSheet(r.n, '', {cls: 'narrow per', foot: `${r.g ? `<button class="q" data-k="ren">${ic('edit')}${t('at.ren')}</button><button class="q" data-k="up">${ic('person')}${t('at.up')}</button>` : r.s ? `<button class="q" data-k="runs">${ic('chart')}${t('at.runs')}</button>` : ''}<button class="q" data-k="out">${t('at.out')}</button><span class="sp"></span><button class="pri" data-x>${t('close')}</button>`}), b = L1.box, sb = b.querySelector('.sb');
  L1.stat = () => { const M = attView(recM, tid, ''), c = {y: 0, l: 0, n: 0, u: 0}; for (const k of M.days) c[M.at(k, id) || 'u']++; const e = sb.querySelector('.pst'); r = get() || r; if (e) e.innerHTML = `${M.past.length ? `<b class="n">${r.y}<small>/${M.past.length}</small></b><span>${t('at.y')}</span>` : ''}${['y', 'l', 'n'].map(x => `<em>${amk(x)}<b class="n">${c[x]}</b></em>`).join('')}`; const u = sb.querySelector('.pal'); if (u) u.hidden = !c.u; };
  L1.redo = () => { r = get() || r; b.querySelector('.sh h2').textContent = r.n; sb.innerHTML = `<div class="ptop">${pAv(r, 'lg')}<div><p class="mut">${esc(tbNm(tid))}  ${attOne(tid) ? '' : ymName(recM)}</p><div class="pst"></div></div></div>${days.length ? `<div class="pal"><span>${t('at.pAll')}</span>${['y', 'n'].map(x => `<button class="q sm" data-all="${x}">${amk(x)}${t('at.' + x)}</button>`).join('')}</div><div class="pdl">${days.map(k => attRow(k, r, attRan(k), kDay(k))).join('')}</div>` : `<p class="mut">${t('at.noneD1')}</p>`}`; L1.stat(); };
  L1.redo();
  b.addEventListener('click', async e => {
    const x = e.target.closest('button'); if (!x) return; const k = x.closest('[data-pk]')?.dataset.pk; if (k && x.dataset.m) return attMark(k, id, x.dataset.m, x.classList.contains('on')); if (k && x.dataset.a === 'amemo') return attMemo(x, k, id);
    if (x.dataset.all) { const l = days.filter(d => !attOf(d, id)); const op = attStep(() => l.forEach(d => attPut(d, o => { o.m[id] = x.dataset.all; }, tid, {if: 1}))); attAll(); return toast(t('at.pDone', {n: l.length}), 4500, {label: t('a.undo'), run: () => attUndo(op)}); }
    const a = x.dataset.k; if (a === 'runs') { L1.close(); return recSkater(id); } if (a === 'up') { if (guard()) return; L1.close(); return guestUp(id); }
    if (a === 'ren') { const n = await askText(t('at.renQ'), r.n); if (n) { tbPut(q => { if (q.gs[id] && q.gs[id].n !== sNorm(n)) { q.gs[id].n = sNorm(n).slice(0, 40); delete q.gs[id].y; } }); attAll(); } return; } if (a === 'out') { L1.close(); outOf(id); }
  });
}
// 登録していない人を、スケーターに登録する。番号が同じなので、これまでのしるしはそのまま残る
async function guestUp(id) { const n = TB.gs[id]?.n; if (!n) return; const s = {id, name: n, ...(TB.gs[id].y ? {yomi: TB.gs[id].y} : {}), club: attClub && attClub !== NOONE ? attClub : skaters.at(-1)?.club || '', songs: [], fp: null, sp: null, plus: {c: freeCol()}}; skaters.push(s); await saveSk(s); await tbPut(r => { delete r.gs[id]; r.main.mem = (r.main.mem || []).filter(x => x !== id); }); attAll(); openSkater(id); toast(t('at.upped', {n}), 5000); }
// この表から外す。書いたしるしは残しておき、もう一度のせると出てくる
function outOf(id) {
  const tid = attT, n = pOf(id)?.n || ''; let was; tbPut(r => { const T = tid ? r.list.find(x => x.id === tid) : r.main; if (!T) return; if (r === TB) was = structuredClone(T); T.mem = (T.mem || []).filter(x => x !== id); if (!r.gs[id]) T.hid = [...(T.hid || []).filter(x => x !== id), id]; }); attAll();
  toast(t('at.outed', {n}), 5000, {label: t('a.undo'), run: () => { tbPut(r => { const T = tid ? r.list.find(x => x.id === tid) : r.main; if (T) Object.assign(T, {mem: was.mem || [], hid: was.hid || []}); }); attAll(); }});
}

/* ========== 日をえらぶ ========== */
// もうある日を押すと、その日の2回目(朝練と夜練など)になる
function calUi(b, o) {
  const t0 = attDay0(), pick = o.pick, has1 = d => o.none ? 0 : sesOf(d, o.tid).length;
  const draw = async () => {
    if (!o.none) await Promise.all([attLoad(o.ym, o.tid), runsLoad(o.ym)]); const [Y, M] = o.ym.split('-').map(Number), f = new Date(Y, M - 1, 1).getDay(), ds = Array.from({length: new Date(Y, M, 0).getDate()}, (_, i) => `${o.ym}-${pad2(i + 1)}`); b.querySelector('.dyh b').textContent = ymName(o.ym);
    b.querySelector('.dyc').innerHTML = Array.from({length: 7}, (_, i) => `<button class="wk ${i ? i === 6 ? 'sa' : '' : 'su'}" data-w="${i}" aria-label="${esc(t('at.wkAll', {w: new Date(2023, 0, 1 + i).toLocaleDateString(LOCALE[L], {weekday: 'long'})}))}">${new Date(2023, 0, 1 + i).toLocaleDateString(LOCALE[L], {weekday: 'narrow'})}</button>`).join('') + '<i></i>'.repeat(f) + ds.map((d, i) => { const h = has1(d), p = pick.has(d); return `<button data-d="${d}" class="${h ? 'was' : ''}${p ? ' pk' : ''}${d === t0 ? ' tdy' : ''}" aria-pressed="${p}" aria-label="${esc(mdName(d) + (h ? ' ' + t('at.was') : ''))}">${i + 1}${h && p ? `<i>${h + 1}</i>` : ''}</button>`; }).join(''); o.on?.();
  };
  b.addEventListener('click', e => {
    const x = e.target.closest('button'); if (!x) return; if (x.dataset.g) { o.ym = recYm(o.ym, +x.dataset.g); return draw(); } if (x.dataset.d) { const d = x.dataset.d; if (!pick.delete(d)) pick.add(d); return draw(); }
    if (x.dataset.w) { const [Y, M] = o.ym.split('-').map(Number), l = Array.from({length: new Date(Y, M, 0).getDate()}, (_, i) => `${o.ym}-${pad2(i + 1)}`).filter(d => wkd(d).getDay() === +x.dataset.w && !has1(d) && (d >= t0 || o.ym < t0.slice(0, 7))), all = l.every(d => pick.has(d)); l.forEach(d => all ? pick.delete(d) : pick.add(d)); draw(); }
  }); draw(); return draw;
}
const calHtml = () => `<div class="dyh"><button class="ib" data-g="-1" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><b></b><button class="ib" data-g="1" aria-label="${esc(t('p.mNext'))}">${ic('right')}</button></div><div class="cal dyc"></div>`;
const dyfHtml = (v = {}) => `<div class="dyf"><label class="fld"><span>${t('at.nm')}</span><input type="text" maxlength="24" data-k="t" value="${esc(v.t || '')}" placeholder="${esc(t('at.nmP'))}"></label><div class="fld"><span>${t('at.tm')}</span><div class="dyt"><input type="time" data-k="f" value="${esc(v.f || '')}" aria-label="${esc(t('at.tmF'))}"><span>〜</span><input type="time" data-k="e" value="${esc(v.e || '')}" aria-label="${esc(t('at.tmE'))}"></div></div></div>`;
const dyfRead = b => Object.fromEntries(['t', 'f', 'e'].map(k => [k, b.querySelector(`.dyf [data-k=${k}]`).value.trim()]));
function newKey(d, tid = attT) { if (!DK(d, tid) && !sesOf(d, tid).length || DK(d, tid)?.off) return d; let i = 2; while (DK(`${d}~${i}`, tid)) i++; return `${d}~${i}`; }
function dayAdd(l, v, tid = attT) { const out = []; for (const d of [...l].sort()) { const k = newKey(d, tid); out.push(k); attPut(k, o => { delete o.off; Object.assign(o, v); }, tid); } return out; }
function openDays() {
  if (!need('att')) return; const pick = new Set(), last = attKeys().map(k => DK(k)).filter(a => a.f || a.t).at(-1);
  const L1 = openSheet(t('at.add'), `<p class="mut">${t('at.addD')}</p><button class="hbt" data-hb hidden></button>${calHtml()}${dyfHtml(last)}`, {cls: 'narrow days', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok disabled></button>`}), b = L1.box, go = b.querySelector('[data-ok]'), hb = b.querySelector('[data-hb]');
  const o = {tid: attT, pick, ym: view === 'rec' && recM && !attOne() ? recM : attDay0().slice(0, 7), on: () => { go.disabled = !pick.size; go.textContent = pick.size ? t('at.addN', {n: pick.size}) : t('at.add0'); const h = pick.size ? null : attHabit(o.ym); hb.hidden = !h; if (h) hb.innerHTML = ic('cal') + esc(t('at.habit', {w: h.w, m: moName(h.ym), n: h.l.length})); }}; calUi(b, o); hb.onclick = () => { L1.close(); if (view !== 'rec' || recTab !== 'att') { recTab = 'att'; LS.set('recTab', 'att'); setView('rec'); } habitGo(o.ym); };
  go.onclick = async () => { const v = dyfRead(b), ms = new Set([...pick].map(d => d.slice(0, 7))); await Promise.all([...ms].map(m => attLoad(m))); let l; const op = attStep(() => { l = dayAdd(pick, v); }); L1.close(); const t0 = attDay0(), to = l.find(k => dd(k) >= t0) || l[0]; recTab = 'att'; LS.set('recTab', 'att'); recM = to.slice(0, 7); attD = to; attSeen = ''; if (view === 'rec') renderRec(); else setView('rec'); toast(t('at.added', {n: l.length}), 4500, {label: t('a.undo'), run: () => { attD = ''; attUndo(op); }}); };
}
function openDayEdit(k) {
  const L1 = openSheet(kName(k), `${dyfHtml(DK(k))}<div class="dye"><button class="q" data-more>${ic('add')}${t('at.more')}</button>${sesOf(dd(k)).includes(k) ? `<button class="q" data-del>${ic('trash')}${t('at.del')}</button>` : ''}</div>`, {cls: 'narrow days', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok>${t('a.decide')}</button>`}), b = L1.box, v0 = dyfRead(b), set = () => { const v = dyfRead(b); attPut(k, o => { delete o.off; for (const q in v) if (v[q] !== v0[q]) o[q] = v[q]; }); };
  b.querySelector('[data-ok]').onclick = () => { attStep(set); L1.close(); attAll(); };
  b.querySelector('[data-more]').onclick = async () => { let n; attStep(() => { set(); [n] = dayAdd([dd(k)], {}); }); L1.close(); layers.slice().forEach(l => l.close()); attD = n; if (view === 'rec') renderRec(); openDayEdit(n); };
  const x = b.querySelector('[data-del]'); if (x) x.onclick = () => { layers.slice().forEach(l => l.close()); if (k !== attDay0()) attD = ''; const n = kName(k), op = attStep(() => attDrop(k, attT, !attT && k === dd(k) && ranAll().has(k))); attAll(); toast(t('at.deleted', {d: n}), 4500, {label: t('a.undo'), run: () => attUndo(op)}); };
}

/* ========== 表を作る・えらぶ・直す ========== */
async function tbGo(tid) { attT = tbOf(tid) ? tid : ''; LS.set('attT', attT); attD = attClub = attF = ''; attUn.length = 0; recTab = 'att'; LS.set('recTab', 'att'); await attNeed(); const t0 = attDay0(), l = attKeys().sort(kCmp()); recM = attT && !attOne() ? (l.find(k => dd(k) >= t0) || l.at(-1) || t0).slice(0, 7) : t0.slice(0, 7); if (view === 'rec') renderRec(); else setView('rec'); if (wide() && !tbIds().length) $('rec').querySelector('.ar input')?.focus(); }
function openTables(b) { // 2週間より前に終わった表は、新しい順に下へ
  const old = dayOf(+wkd(attDay0()) - 14 * DAY + CUT), end = tid => tid ? dd(attKeys(tid).sort().at(-1) || '9') : '9', ids = tbIdsAll(), l = [...ids.filter(i => end(i) >= old), ...ids.filter(i => end(i) < old).sort((x, y) => end(x) < end(y) ? 1 : -1)];
  openMenu(b, ['(', ...l.map(tid => ({ic: 'att', label: tbNm(tid), sub: [t('at.nP', {n: tbIds(tid).length}), tbSpan(tid)].filter(Boolean).join('  '), on: tid === attT, run: () => tbGo(tid)})), ')', '-', {ic: 'add', label: t('at.newT'), sub: t('at.newTD'), run: () => openTb()}, {head: t('at.tbH', {n: tbNm()})}, {ic: 'copy', label: t('at.cpT'), sub: t('at.cpTD'), run: () => openTb(null, attT)}, {ic: 'edit', label: t('at.edB'), run: () => openTb(attT)}, attT && {ic: 'trash', label: t('at.rmT'), run: () => tbDel(attT)}]); document.querySelector('.mls .mi.on')?.scrollIntoView({block: 'nearest'});
}
// tid:直す表('' は、はじめからある表)。null なら新しく作る。from:この表の人を写す
function openTb(tid = null, from = null) {
  if (!need('att')) return; const T = tid == null ? null : tbOf(tid), ids = T ? tbIds(tid) : from != null ? tbIds(from) : skaters.map(s => s.id), on = new Set(ids), fresh = new Map(), pick = new Set(), main = tid === '';
  const chipN = [0, 1, 2, 3, 4].map(i => t('at.ex' + i)), auto = T ? T.auto : 1, g0 = [...new Set([...ids, ...[TB.main, ...TB.list].reverse().flatMap(x => x.mem || [])])].filter(i => TB.gs[i]), all = () => skaters.length && skaters.every(s => on.has(s.id));
  const L1 = openSheet(T ? t('at.edT', {n: tbNm(tid)}) : t('at.newT'), `<div class="tbf"><section><label class="fld"><span>${t('at.tbN')}</span><input type="text" maxlength="30" data-n value="${esc(T ? tbNm(tid) : from != null ? tbNm(from) + ' 2' : '')}" placeholder="${esc(t('at.tbP'))}" ${wide() && !T ? 'autofocus' : ''}></label>${T || from != null ? '' : `<div class="exs">${chipN.map(n => `<button data-ex="${esc(n)}">${esc(n)}</button>`).join('')}</div>`}<h3>${t('at.tbW')}<small class="tbc"></small></h3><div class="exs mbq"></div><div class="mbs"></div><div class="arw tba">${ic('add')}<input type="text" enterkeyhint="done" autocomplete="off" placeholder="${esc(t('at.namP'))}" aria-label="${esc(t('at.namP'))}"><button class="q sm" data-addn>${t('at.addB')}</button></div><p class="set-d">${t('at.namD')}</p>${main ? '' : `<div class="tbz"><div><b>${t('at.autoS')}</b><span>${t('at.autoSD')}</span></div><button class="sw${auto ? ' on' : ''}" data-auto role="switch" aria-checked="${!!auto}" aria-label="${esc(t('at.autoS'))}"><i></i></button></div>`}</section>${T ? '' : `<section class="tbd"><h3>${t('at.tbDay')}<small>${t('at.tbDayD')}</small></h3>${calHtml()}${dyfHtml()}</section>`}</div>`, {cls: T ? 'tbe' : 'wide tbe', foot: `${T && !main ? `<button class="q" data-rm>${ic('trash')}${t('a.del')}</button>` : ''}<span class="sp"></span><button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok></button>`}), b = L1.box, nm = b.querySelector('[data-n]'), go = b.querySelector('[data-ok]'), add = b.querySelector('.tba input');
  let gN = ids.filter(i => TB.gs[i]).length + 8; const goT = () => { go.textContent = T ? t('a.decide') : pick.size ? t('at.mkN', {n: pick.size}) : t('at.mk'); };
  const draw = () => {
    const cl = clubs(), y = b.querySelector('.mbs').scrollTop; b.querySelector('.tbc').textContent = t('at.nP', {n: on.size});
    b.querySelector('.mbq').innerHTML = skaters.length ? `<button data-q="" class="${all() ? 'on' : ''}">${t('at.tbAll')}</button>${cl.length > 1 ? cl.map(c => `<button data-q="${esc(c)}" class="${skaters.filter(s => s.club === c).every(s => on.has(s.id)) ? 'on' : ''}">${esc(c)}</button>`).join('') : ''}` : '';
    b.querySelector('.mbs').innerHTML = [...skaters].sort((x, z) => COLL.compare(x.club || '', z.club || '') || COLL.compare(sNorm(x.yomi || x.name), sNorm(z.yomi || z.name))).map(s => `<button class="mb${on.has(s.id) ? ' on' : ''}" data-id="${s.id}" aria-pressed="${on.has(s.id)}">${avatar(s)}<b>${esc(s.name)}</b></button>`).join('') + [...g0, ...fresh.keys()].filter((i, k) => on.has(i) || fresh.has(i) || ids.includes(i) || k < gN).map(i => { const n = fresh.get(i) || TB.gs[i].n; return `<button class="mb${on.has(i) ? ' on' : ''}" data-id="${esc(i)}" aria-pressed="${on.has(i)}">${avatar({name: n, id: i}, 'gu')}<b>${esc(n)}</b></button>`; }).join('') + (g0.length > gN ? `<button class="tx" data-gm>${t('at.gMore', {n: g0.length - gN})}</button>` : ''); // 登録していない人は、ほかの表に書いた人も出す(もう一度書かなくていいように)
    b.querySelector('.mbs').scrollTop = y; goT();
  };
  const addN = s => { const l = namesOf(s ?? add.value); if (!l.length) return add.focus(); for (const n of l) { const q = norm(n), hit = skaters.find(x => norm(x.name) === q)?.id || [...fresh].find(([, v]) => norm(v) === q)?.[0] || Object.keys(TB.gs).find(i => norm(TB.gs[i].n) === q); if (hit) { on.add(hit); if (TB.gs[hit] && !g0.includes(hit)) g0.push(hit); } else { const i = 'g' + uid(); fresh.set(i, n); on.add(i); } } add.value = ''; draw(); add.focus(); };
  add.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addN(); } }; add.addEventListener('paste', e => { const s = e.clipboardData?.getData('text') || ''; if (/[\n\r\t]/.test(s.trim())) { e.preventDefault(); addN(s); } });
  if (!T) calUi(b.querySelector('.tbd'), {tid: '', none: true, pick, ym: attDay0().slice(0, 7), on: goT});
  b.addEventListener('click', e => {
    const x = e.target.closest('button'); if (!x) return; if (x.dataset.ex) { nm.value = x.dataset.ex; return; } if ('gm' in x.dataset) { gN = 999; return draw(); } if ('addn' in x.dataset) return addN(); if ('auto' in x.dataset) { const v = !x.classList.contains('on'); x.classList.toggle('on', v); x.setAttribute('aria-checked', v); return; } if ('rm' in x.dataset) { L1.close(); return tbDel(tid); }
    if (x.dataset.q != null) { const l = skaters.filter(s => !x.dataset.q || s.club === x.dataset.q), a = l.every(s => on.has(s.id)); l.forEach(s => a ? on.delete(s.id) : on.add(s.id)); return draw(); } if (x.dataset.id) { if (!on.delete(x.dataset.id)) on.add(x.dataset.id); return draw(); } if ('ok' in x.dataset) ok();
  });
  const ok = async () => {
    if (add.value.trim()) addN(); const n = sNorm(nm.value).slice(0, 30), mem = [...on].filter(i => !skById(i)), isAll = !!all(), sk = skaters.filter(s => on.has(s.id)).map(s => s.id), au = main ? 1 : b.querySelector('[data-auto]').classList.contains('on') ? 1 : 0, gn = [...fresh].filter(([i]) => on.has(i));
    if (T) { const dyn = main || T.all || isAll, hid = [...(T.hid || []).filter(i => !skById(i)), ...(dyn ? skaters.filter(s => !on.has(s.id)).map(s => s.id) : [])]; tbPut(r => { const X = main ? r.main : r.list.find(x => x.id === tid); if (!X) return; for (const [i, v] of gn) r.gs[i] = {n: v}; if (n) X.n = main && n === t('at.main') ? '' : n; X.mem = dyn ? mem : [...sk, ...mem]; X.hid = hid; if (!main) { X.all = dyn ? 1 : 0; X.auto = au; } }); L1.close(); return attAll(); }
    const id = uid(), used = new Set(tbIdsAll().map(i => tbNm(i))); let nn = n || t('at.t'), i = 2; while (!n && used.has(nn)) nn = `${t('at.t')} ${i++}`; const X = {id, n: nn, all: isAll ? 1 : 0, mem: isAll ? mem : [...sk, ...mem], hid: [], auto: au, c: Date.now()};
    tbPut(r => { for (const [g, v] of gn) r.gs[g] = {n: v}; r.list.push(structuredClone(X)); }); AD(id).ms.set('*', Promise.resolve()); AD(id).ok.add('*'); dayAdd(pick, dyfRead(b), id); L1.close(); await tbGo(id); toast(t('at.mkd', {n: nn}), 4500);
  };
  draw();
}
async function tbDel(tid) { // 消しても、すぐなら戻せる
  const T = tbOf(tid); if (!T || !tid || !(await askBox(t('at.rmQ', {n: tbNm(tid)}), {ok: t('a.del')}))) return; const was = structuredClone(T), i = TB.list.indexOf(T), key = attKey('', tid), n = tbNm(tid); let D = structuredClone(AD(tid).d); // 戻すときのために、消す直前の中身をとっておく
  tbPut(r => { r.list = r.list.filter(x => x.id !== tid); }); attWrite(async () => { await tx('kv', 'readwrite', st => { st.get(key).onsuccess = e => { D = e.target.result || D; st.delete(key); }; }); attPend = attPend.filter(p => p.key !== key); }); AT.delete(tid); await tbGo('');
  toast(t('at.rmd', {n}), 7000, {label: t('a.undo'), run: async () => { tbPut(r => { if (!r.list.some(x => x.id === tid)) r.list.splice(i, 0, structuredClone(was)); }); const A = AD(tid); A.ms.set('*', attWrite(async () => { await put('kv', D, key); Object.assign(A.d, attDays(D)); A.ok.add('*'); })); await tbGo(tid); }});
}

/* ========== 押したとき(表・その日の欄・スマホの1枚で共通)========== */
function attClick(e) {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, k = b.closest('[data-ap]')?.dataset.ap || attD, id = b.closest('[data-ps]')?.dataset.ps;
  if (id && b.dataset.m) return attMark(k, id, b.dataset.m, b.classList.contains('on')); if (id && a === 'amemo') return attMemo(b, k, id);
  if (b.dataset.cd) { if (!attPen) return attMemo(b, b.dataset.cd, b.dataset.cs, true); if (Date.now() - attPtAt < 500 && e.detail) return; attStep(() => inkCell(b, {v: '', seen: new Set()})); undoUi(); return; }
  if (b.dataset.pen) { attPen = attPen === b.dataset.pen ? '' : b.dataset.pen; closePop(); return renderAtt(); } if (b.dataset.pn) return openPerson(b.dataset.pn); if (b.dataset.fl) { attF = attF === b.dataset.fl ? '' : b.dataset.fl; attPans(k).forEach(p => { p.innerHTML = attPanel(k); }); return; }
  if (b.dataset.ad) { attD = b.dataset.ad; attF = ''; return wide() ? renderAtt() : openTake(attD); } if (b.dataset.ac != null) { attClub = b.dataset.ac; return renderAtt(); }
  if (a === 'nadd') return nameGo(b.parentElement.querySelector('input')); if (a === 'nmgo') { const i = $('rec').querySelector('.ar input'); i?.focus({preventScroll: true}); return i?.scrollIntoView({block: 'center'}); } if (a === 'aundo') return attUndo(); if (a === 'asort') return openSort(b); if (a === 'habit') return habitGo(b.dataset.ym); if (a === 'tabs') return openTables(b); if (a === 'newtb') return openTb();
  if (a === 'take') return openTake(b.dataset.k); if (a === 'adays') return openDays(); if (a === 'aedit') return openDayEdit(k); if (a === 'gosk') return openSkater(null); if (a === 'scan') return openScan(); if (a === 'amake') return attMake(k); if (a === 'amsg') return openMenu(b, [dd(k) >= attDay0() && {ic: 'msg', label: t('at.ask'), sub: t('at.askS'), run: () => openAsk(k)}, {ic: 'paste', label: t('at.read'), sub: t('at.readS'), run: () => openRead(k)}, {ic: 'share', label: t('at.res'), sub: t('at.resS'), run: () => openAttText(k)}]);
  if (a === 'arest') { // まだの人を、まとめて書く
    const ran = attRan(k), p = dd(k) === attDay0() ? curP() : null, l = attRowsOf(k).filter(r => !r.old && !attOf(k, r.id, attT, ran)), inn = p ? l.filter(r => p.ids.includes('s:' + r.id)) : [], go = (a, v) => { a = a.filter(r => !attOf(k, r.id)); if (a.length) attBulk(k, o => { delete o.off; a.forEach(r => { o.m[r.id] = v; }); }, t(v === 'y' ? 'at.restOk' : 'at.restNo', {n: a.length})); };
    return openMenu(b, [{ic: 'mky', label: t('at.restY', {n: l.length}), run: () => go(l, 'y')}, inn.length && inn.length < l.length && {ic: 'mky', label: t('at.restO', {n: inn.length}), sub: t('at.restOD'), run: () => go(inn, 'y')}, {ic: 'mkn', label: t('at.restN', {n: l.length}), run: () => go(l, 'n')}]);
  }
  if (a === 'note') return openNote(); if (a === 'aout') return openOut(b);
}
