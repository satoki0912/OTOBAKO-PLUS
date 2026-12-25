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

/* ========== 読む・保存する ========== */
function attLoad(ym, tid = attT) { // はじめからある表は月ごと、作った表は1つにまとまっている
  const A = AD(tid), q = tid ? '*' : ym;
  if (!A.ms.has(q)) A.ms.set(q, (async () => { const o = await getOne('kv', attKey(ym, tid)).catch(() => null); if (o && typeof o === 'object') for (const k in o) if (D8.test(k) && !A.d[k] && o[k] && typeof o[k] === 'object') A.d[k] = {...o[k], m: o[k].m || {}}; A.ok.add(q); })());
  return A.ms.get(q);
}
async function attInit() { TB = tbFix(await getOne('kv', 'plus.att.tb').catch(() => null)); if (attT && !tbOf()) attT = ''; const ym = attDay0().slice(0, 7); await Promise.all([...[-2, -1, 0, 1].map(i => attLoad(recYm(ym, i), '')), ...TB.list.map(x => attLoad(ym, x.id))]); }
// いま見ている表に要るぶんを読む(いつもの曜日を知るために、前の月も)
async function attNeed() { const ym = recM || attDay0().slice(0, 7); if (!attT) return Promise.all([-2, -1, 0, 1].map(i => attLoad(recYm(ym, i), ''))); await attLoad(ym); await Promise.all([...new Set(Object.keys(AD().d).map(k => k.slice(0, 7)))].map(m => runsLoad(m))); }
let attQ = Promise.resolve(), attBusy = 0, attAt = 0, attErr = false;
const savedTxt = () => attBusy ? t('at.saving') : attErr ? t('saveFail') : attAt ? t('at.savedAt', {h: clock(new Date(attAt))}) : t('at.saved');
function savedUi() { document.querySelectorAll('.tbn small').forEach(e => { e.className = attBusy ? 'ing' : attErr ? 'ng' : ''; e.innerHTML = (attBusy || attErr ? '' : ic('check')) + `<em>${esc(savedTxt())}</em>`; }); }
const attWrite = f => { attBusy++; savedUi(); return attQ = attQ.then(f).then(() => { attAt = Date.now(); attErr = false; }, e => { attErr = true; dbFail(e); }).finally(() => { attBusy--; savedUi(); }); };
// 画面を先に変えて、順番に保存する。書くのは変えた日だけ。読んで、変えて、書くのを1回の書き込みにまとめて、別の窓で同時に変えたものを消さない
const attEdit = (key, f) => attWrite(() => tx('kv', 'readwrite', st => { st.get(key).onsuccess = e => { st.put(f(e.target.result), key); }; }));
const attSave = (k, tid = attT) => attEdit(attKey(k, tid), c => { c = c || {}; const o = AD(tid).d[k]; if (o) c[k] = o; else delete c[k]; return c; });
function attPut(k, f, tid = attT) {
  if (!attOk(k, tid)) return attLoad(k.slice(0, 7), tid).then(() => attPut(k, f, tid)); // まだ読んでいない月を、空のまま上書きしない
  const D = AD(tid).d; attNote(k, tid); const o = {t: '', f: '', e: '', m: {}, ...structuredClone(D[k] || {})}; f(o);
  for (const i in o.m) if (!o.m[i]) delete o.m[i]; else { const p = pOf(i); if (p) (o.nm = o.nm || {})[i] = p.n; }
  for (const q of ['x', 'nm']) if (o[q]) { for (const i in o[q]) if (!o[q][i] || q === 'nm' && !o.m[i] && !o.x?.[i]) delete o[q][i]; if (!Object.keys(o[q]).length) delete o[q]; }
  if (!o.off) delete o.off; D[k] = o; return attSave(k, tid);
}
function attDrop(k, tid = attT) { attNote(k, tid); delete AD(tid).d[k]; return attSave(k, tid); }
// 表の一覧と、登録していない人。読み直した最新のものに、同じ変更を当ててから書く
function tbPut(f) { f(TB); return attEdit('plus.att.tb', v => { const c = tbFix(v); f(c); return c; }); }
// 元に戻す。1回の操作で変わった日の、前の中身をとっておく
let attOp = null; const attUn = [];
function attNote(k, tid) { const q = tid + '|' + k; if (attOp && !attOp.has(q)) attOp.set(q, AD(tid).d[k] ? structuredClone(AD(tid).d[k]) : null); }
function attStep(f) { if (attOp) return f(); attOp = new Map(); try { f(); } finally { const m = attOp; attOp = null; if (m.size) { attUn.push(m); if (attUn.length > 80) attUn.shift(); } } }
function attUndo() { const m = attUn.pop(); if (!m) return; for (const [q, was] of m) { const i = q.indexOf('|'), tid = q.slice(0, i), k = q.slice(i + 1); if (was) AD(tid).d[k] = was; else delete AD(tid).d[k]; attSave(k, tid); } attAll(); }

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
// 欠席と聞いていた人が来て滑ったら、出席に変わる
function attCame(id, at) { const d = dayOf(at); for (const tid of tbIdsAll()) { const k = sesPick(sesOf(d, tid), minOf(at, d), tid); if (k && DK(k, tid)?.m[id] === 'n' && (!tid || tbOf(tid).auto)) attPut(k, o => { delete o.m[id]; }, tid); } }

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
  const g = r => r.s ? 0 : r.g ? 1 : 2; rows.sort((a, b) => g(a) - g(b) || (a.s ? COLL.compare(a.club, b.club) || COLL.compare(sNorm(a.s.yomi || a.n), sNorm(b.s.yomi || b.n)) : 0));
  for (const r of rows) r.y = past.filter(k => /[yl]/.test(at(k, r.id))).length;
  return {days, past, rows, at, ran, one, cnt: k => rows.filter(r => /[yl]/.test(at(k, r.id))).length};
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
  if (k) attStep(() => attPut(k, o => { delete o.off; for (const i of inn) if (!o.m[i]) o.m[i] = 'y'; }));
  const back = () => { tbPut(r => { const T = tid ? r.list.find(x => x.id === tid) : r.main; for (const [id, , mk] of fresh) { if (T) T.mem = (T.mem || []).filter(x => x !== id); if (mk) delete r.gs[id]; } }); if (k) attUndo(); else attAll(); };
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
  const CS = M.past.length ? 1 : 0, noP = !M.rows.length, now0 = !nd && !attT && recM === nowM && !W, tell = nd ? '' : `<td class="ce" ${noP ? 'colspan="2"' : `rowspan="${M.rows.length}"`}><div class="at0">${noP ? `<h2>${t('at.noP')}</h2><p>${t(attT ? 'at.noPD1' : 'at.noPD')}</p>${attT ? '' : `<button class="q" data-a="gosk">${ic('person')}${t('a.newSk')}</button>`}` : `<h2>${t(one ? 'at.none1' : 'at.none', {m: moName(recM)})}</h2><p>${t(attT ? 'at.noneD1' : 'at.noneD')}</p>${hb ? `<button class="go" data-a="habit" data-ym="${hb.ym}">${ic('cal')}<span>${esc(t('at.habit0', {w: hb.w, n: hb.l.length}))}</span></button><button class="q" data-a="adays">${t('at.pickD')}</button>` : `<button class="${now0 ? 'q' : 'go'}" data-a="adays">${ic('add')}${t('at.add')}</button>`}`}</div></td>`;
  const row = (r, i) => `<tr><th class="c0"><button data-pn="${esc(r.id)}">${pAv(r)}<b>${esc(r.n)}</b></button></th>${nd ? M.days.map(k => cell(k, r)).join('') + `<td class="ca"></td>${CS ? `<td class="cs" data-ys="${esc(r.id)}"><b class="n">${r.y}</b><small>/${M.past.length}</small></td>` : ''}` : i ? '' : tell}</tr>`;
  const tb = `<div class="atw${nd ? '' : ' no'}"><table class="att${M.days.some(k => kLab(k)) ? ' ses' : ''}" style="--nw:${nmW}"><thead><tr><th class="c0"><button data-a="nmgo" aria-label="${esc(t('at.namP'))}" title="${esc(t('at.namP'))}"><span>${t('name')}</span>${ic('add')}</button></th>${nd ? M.days.map(head).join('') + `<th class="ca"><button data-a="adays" aria-label="${esc(t('at.add'))}" title="${esc(t('at.add'))}">${ic('add')}</button></th>${CS ? `<th class="cs">${t('at.y')}</th>` : ''}` : '<th></th>'}</tr></thead><tbody>${noP ? tell && `<tr>${tell}</tr>` : M.rows.map(row).join('')}<tr class="ar"><td colspan="${nd ? nd + 2 + CS : 2}">${nameRow('t')}</td></tr></tbody>${nd ? `<tfoot><tr><th class="c0"><span>${t('at.cnt')}</span></th>${M.days.map(k => `<td class="${cls(k)}" data-yc="${k}"><b class="n">${M.cnt(k) || ''}</b></td>`).join('')}<td class="ca"></td>${CS ? '<td class="cs"></td>' : ''}</tr></tfoot>` : ''}</table></div>`;
  const pens = nd && !noP ? `<div class="atk"><div class="pens" role="group" aria-label="${esc(t('at.pen'))}">${['y', 'l', 'n', 'x'].map(k => `<button data-pen="${k}" class="${k}${attPen === k ? ' on' : ''}" aria-pressed="${attPen === k}">${k === 'x' ? ic('bksp') : amk(k)}<span>${k === 'x' ? t('at.er') : atL(k)}</span></button>`).join('')}</div><p class="atn">${attPen ? t(matchMedia('(hover:hover)').matches ? 'at.penOn' : 'at.penOnT') : t('at.penD') + (attT && !tbOf().auto ? '' : t('at.dot') + t('at.auto'))}</p><button class="q sm atu" data-a="aundo" ${attUn.length ? '' : 'disabled'}>${ic('undo')}<span>${t('a.back')}</span></button></div>` : '';
  const g0 = attT ? next && dd(next) === t0 ? sesNow(sesOf(t0)) : next || M.days.at(-1) : sesOf(t0).length ? sesNow(sesOf(t0)) : t0;
  box.innerHTML = `<div class="vh">${recTabs()}<button class="tbn" data-a="tabs" aria-haspopup="menu"><span><b>${esc(tbNm())}</b><small></small></span>${ic('down')}</button><button class="q tbx" data-a="newtb">${ic('add')}<span>${t('at.newT')}</span></button>${one ? `<h1 class="mon">${tbSpan(attT, !W)}</h1>` : `<span class="monw"><button class="ib" data-a="prev" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><h1>${W ? ymName(recM) : moShort(recM)}</h1><button class="ib" data-a="next" aria-label="${esc(t('p.mNext'))}" ${recM >= recYm(nowM, 12) ? 'disabled' : ''}>${ic('right')}</button></span>`}<span class="sp"></span><button class="q atb" data-a="adays">${ic('cal')}<span>${t('at.add')}</span></button><button class="q" data-a="aout" aria-label="${esc(t('p.recOut'))}" ${nd ? '' : 'disabled'}>${ic('share')}<span>${t('p.recOut')}</span></button></div>
    <div class="atx"><p class="rcs">${say.join('')}</p>${ch}</div><div class="atg"><div class="card atc${attPen ? ' pen' : ''}" data-pn0="${attPen}">${tb}${pens}</div>${W && attD && !noP ? `<div class="card atd" data-ap="${attD}">${attPanel(attD)}</div>` : ''}</div>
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
async function habitGo(ym) { await attLoad(ym); const h = attHabit(ym); if (!h) return; attStep(() => h.l.forEach(d => attPut(d, o => { delete o.off; Object.assign(o, h.last[wkd(d).getDay()] || {}); }))); recM = ym; attD = ''; renderRec(); toast(t('at.added', {n: h.l.length}), 5000, {label: t('a.undo'), run: attUndo}); }

/* ========== 表に書きこむ ==========
   ペンをえらんで、ますを押す。マウスなら、なぞってまとめて書ける。指でなぞると表が動くので、指では1つずつ押す */
let attPt = null, attPtAt = 0;
function inkTo(k, id, v) { const cur = attOf(k, id), auto = attRan(k).has(id); if (v === 'x' ? !DK(k)?.m[id] : cur === v && (DK(k)?.m[id] || auto)) return false; attPut(k, o => { delete o.off; if (v === 'x' || v === 'y' && auto) delete o.m[id]; else o.m[id] = v; }); return true; }
function inkCell(c, P) { const k = c.dataset.cd, id = c.dataset.cs, q = k + '|' + id; if (P.seen.has(q)) return; P.seen.add(q); if (!P.v) P.v = attPen !== 'x' && attOf(k, id) === attPen && DK(k)?.m[id] ? 'x' : attPen; if (inkTo(k, id, P.v)) attPaint(k, id); }
function inkEnd() { if (!attPt) return; const m = attOp; attOp = null; attPt = null; attPtAt = Date.now(); if (m?.size) { attUn.push(m); if (attUn.length > 80) attUn.shift(); } undoUi(); if (view === 'prep') renderPrep(); }
const undoUi = () => document.querySelectorAll('.atu').forEach(b => { b.disabled = !attUn.length; });
$('rec').addEventListener('pointerdown', e => { const c = e.target.closest?.('.ac'); if (!c || !attPen || e.button || e.pointerType !== 'mouse') return; e.preventDefault(); c.focus({preventScroll: true}); attPt = {id: e.pointerId, x: e.clientX, y: e.clientY, v: '', seen: new Set()}; attOp = new Map(); inkCell(c, attPt); });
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
function attAll() { attPans().forEach(p => { const y = p.querySelector('.adl')?.scrollTop; p.innerHTML = attPanel(p.dataset.ap); const l = p.querySelector('.adl'); if (l) l.scrollTop = y; }); layers.forEach(l => l.redo?.()); if (view === 'rec') renderRec(); if (view === 'prep') renderPrep(); }
// 1人ぶんだけ描き直す。押したしるしは、氷に描くように線が伸びる
function attPaint(k, id) {
  const ran = attRan(k), rows = attRowsOf(k), r = rows.find(x => x.id === id);
  document.querySelectorAll(`[data-ps="${CSS.escape(id)}"][data-pk="${k}"]`).forEach(e => { if (!r) return; const f = document.activeElement?.dataset?.m, had = e.contains(document.activeElement), n = el(''); n.innerHTML = attRow(k, r, ran, e.classList.contains('dy') ? kDay(k) : ''); const x = n.firstChild; e.replaceWith(x); x.querySelector('.am3 .on')?.classList.add('new'); if (had && f) x.querySelector(`[data-m="${f}"]`)?.focus({preventScroll: true}); });
  attPans(k).forEach(p => { const g = p.querySelector('.adg'), was = g.querySelector('rect+rect')?.style.strokeDasharray; g.innerHTML = attHeadHtml(k, rows, ran); const b = g.querySelector('rect+rect'), to = b.style.strokeDasharray; if (was && was !== to) { b.style.strokeDasharray = was; void b.getBoundingClientRect(); b.style.strokeDasharray = to; } p.querySelector('.adf').innerHTML = attFoot(k, rows, ran); p.querySelector('.adx')?.remove(); });
  layers.forEach(l => l.stat?.()); undoUi(); if (view !== 'rec' || recTab !== 'att') return; const c = document.querySelector(`.ac[data-cd="${k}"][data-cs="${CSS.escape(id)}"]`); if (!c) { if (!attPt && (attOne() || k.slice(0, 7) === recM)) renderAtt(); return; }
  const M = attView(), m = M.at(k, id), x = DK(k)?.x?.[id]; c.innerHTML = amk(m, 'new') + (x ? '<i></i>' : ''); c.title = x || ''; c.setAttribute('aria-label', `${r?.n || ''} ${kName(k)} ${t('at.' + (m || 'u'))}`); const y = document.querySelector(`[data-ys="${CSS.escape(id)}"] b`), n = document.querySelector(`[data-yc="${k}"] b`); if (y) y.textContent = M.rows.find(q => q.id === id)?.y ?? ''; if (n) n.textContent = M.cnt(k) || '';
}
function attMark(k, id, m) { // もう一度押すと、しるしを消す
  const auto = attRan(k).has(id), cur = DK(k)?.m[id] || ''; attStep(() => attPut(k, o => { delete o.off; o.m[id] = m === 'y' && auto || cur === m ? '' : m; })); if (m === 'y' && auto && (cur === '' || cur === 'y')) toast(t('at.autoT'), 3500); attPaint(k, id); if (view === 'prep') renderPrep();
}
function attMemo(anchor, k, id, cell) {
  const n = pOf(id)?.n || DK(k)?.nm?.[id] || '', ran = attRan(k).get(id);
  openPop(anchor, `<b>${esc(n)}<small class="mut"> ${esc(kName(k))}</small></b>${cell ? am3(attOf(k, id), true) : ''}${ran ? `<p class="mut">${t('at.ranN', {h: clock(new Date(ran.t)), n: ran.n})}</p>` : ''}<label class="fld"><span>${t('at.memo')}</span><input type="text" maxlength="30" value="${esc(DK(k)?.x?.[id] || '')}" placeholder="${esc(t('at.memoP'))}"></label><div class="row">${cell && DK(k)?.m[id] ? `<button class="q" data-k="clr">${t('at.clr')}</button>` : ''}<span class="sp"></span><button class="${cell ? 'q' : 'go'}" data-k="ok">${t(cell ? 'close' : 'a.decide')}</button></div>`, b => {
    const i = b.querySelector('input'), save = () => { const v = i.value.trim(); if (v !== (DK(k)?.x?.[id] || '')) { attStep(() => attPut(k, o => { o.x = {...o.x, [id]: v}; if (v) (o.nm = o.nm || {})[id] = n; })); attPaint(k, id); } };
    i.onchange = save; i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { save(); closePop(); } }; b.onclick = e => { const x = e.target.closest('button'); if (!x) return; save(); if (x.dataset.m) { attMark(k, id, x.dataset.m); return closePop(); } if (x.dataset.k === 'clr') { attStep(() => attPut(k, o => { delete o.m[id]; })); attPaint(k, id); } if (x.dataset.k) closePop(); }; if (!cell && wide()) i.focus();
  }, 'msg attp');
}
// まとめて変えて、「元に戻す」を出す
function attBulk(k, f, msg) { attStep(() => attPut(k, f)); attAll(); toast(msg, 4500, {label: t('a.undo'), run: attUndo}); }
async function attMake(k) { // 出席の人だけで順番をつくる。遅れて来る人は、あとに入れる
  if (guard() || await changedNow()) return; const ran = attRan(k), v = r => attOf(k, r.id, attT, ran), all = attRowsOf(k), rows = all.filter(r => r.s && /[yl]/.test(v(r))), on = new Set(rows.map(r => 's:' + r.id)); if (!on.size) return;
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
    const x = e.target.closest('button'); if (!x) return; const k = x.closest('[data-pk]')?.dataset.pk; if (k && x.dataset.m) return attMark(k, id, x.dataset.m); if (k && x.dataset.a === 'amemo') return attMemo(x, k, id);
    if (x.dataset.all) { const l = days.filter(d => !attOf(d, id)); attStep(() => l.forEach(d => attPut(d, o => { o.m[id] = x.dataset.all; }))); attAll(); return toast(t('at.pDone', {n: l.length}), 4500, {label: t('a.undo'), run: attUndo}); }
    const a = x.dataset.k; if (a === 'runs') { L1.close(); return recSkater(id); } if (a === 'up') { if (guard()) return; L1.close(); return guestUp(id); }
    if (a === 'ren') { const n = await askText(t('at.renQ'), r.n); if (n) { tbPut(q => { if (q.gs[id]) q.gs[id].n = sNorm(n).slice(0, 40); }); attAll(); } return; } if (a === 'out') { L1.close(); outOf(id); }
  });
}
// 登録していない人を、スケーターに登録する。番号が同じなので、これまでのしるしはそのまま残る
async function guestUp(id) { const n = TB.gs[id]?.n; if (!n) return; const s = {id, name: n, club: attClub && attClub !== NOONE ? attClub : skaters.at(-1)?.club || '', songs: [], fp: null, sp: null, plus: {c: freeCol()}}; skaters.push(s); await saveSk(s); await tbPut(r => { delete r.gs[id]; r.main.mem = (r.main.mem || []).filter(x => x !== id); }); attAll(); openSkater(id); toast(t('at.upped', {n}), 5000); }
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
  go.onclick = async () => { const v = dyfRead(b), ms = new Set([...pick].map(d => d.slice(0, 7))); await Promise.all([...ms].map(m => attLoad(m))); let l; attStep(() => { l = dayAdd(pick, v); }); L1.close(); const t0 = attDay0(), to = l.find(k => dd(k) >= t0) || l[0]; recTab = 'att'; LS.set('recTab', 'att'); recM = to.slice(0, 7); attD = to; attSeen = ''; if (view === 'rec') renderRec(); else setView('rec'); toast(t('at.added', {n: l.length}), 4500, {label: t('a.undo'), run: () => { attD = ''; attUndo(); }}); };
}
function openDayEdit(k) {
  const L1 = openSheet(kName(k), `${dyfHtml(DK(k))}<div class="dye"><button class="q" data-more>${ic('add')}${t('at.more')}</button>${sesOf(dd(k)).includes(k) ? `<button class="q" data-del>${ic('trash')}${t('at.del')}</button>` : ''}</div>`, {cls: 'narrow days', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok>${t('a.decide')}</button>`}), b = L1.box, set = () => attPut(k, o => { delete o.off; Object.assign(o, dyfRead(b)); });
  b.querySelector('[data-ok]').onclick = () => { attStep(set); L1.close(); attAll(); };
  b.querySelector('[data-more]').onclick = async () => { let n; attStep(() => { set(); [n] = dayAdd([dd(k)], {}); }); L1.close(); layers.slice().forEach(l => l.close()); attD = n; if (view === 'rec') renderRec(); openDayEdit(n); };
  const x = b.querySelector('[data-del]'); if (x) x.onclick = () => { layers.slice().forEach(l => l.close()); if (k !== attDay0()) attD = ''; const n = kName(k); attStep(() => { if (!attT && k === dd(k) && ranAll().has(k)) attPut(k, o => { for (const q in o) delete o[q]; o.m = {}; o.off = 1; }); else attDrop(k); }); attAll(); toast(t('at.deleted', {d: n}), 4500, {label: t('a.undo'), run: attUndo}); };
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
  const T = tbOf(tid); if (!T || !tid || !(await askBox(t('at.rmQ', {n: tbNm(tid)}), {ok: t('a.del')}))) return; const was = structuredClone(T), i = TB.list.indexOf(T), D = structuredClone(AD(tid).d), key = attKey('', tid), n = tbNm(tid);
  tbPut(r => { r.list = r.list.filter(x => x.id !== tid); }); attWrite(() => del('kv', key)); AT.delete(tid); await tbGo('');
  toast(t('at.rmd', {n}), 7000, {label: t('a.undo'), run: async () => { tbPut(r => { if (!r.list.some(x => x.id === tid)) r.list.splice(i, 0, structuredClone(was)); }); const A = AD(tid); Object.assign(A.d, D); A.ms.set('*', Promise.resolve()); A.ok.add('*'); attWrite(() => put('kv', D, key)); await tbGo(tid); }});
}

/* ========== 押したとき(表・その日の欄・スマホの1枚で共通)========== */
function attClick(e) {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, k = b.closest('[data-ap]')?.dataset.ap || attD, id = b.closest('[data-ps]')?.dataset.ps;
  if (id && b.dataset.m) return attMark(k, id, b.dataset.m); if (id && a === 'amemo') return attMemo(b, k, id);
  if (b.dataset.cd) { if (!attPen) return attMemo(b, b.dataset.cd, b.dataset.cs, true); if (Date.now() - attPtAt < 500 && e.detail) return; attStep(() => inkCell(b, {v: '', seen: new Set()})); undoUi(); return; }
  if (b.dataset.pen) { attPen = attPen === b.dataset.pen ? '' : b.dataset.pen; closePop(); return renderAtt(); } if (b.dataset.pn) return openPerson(b.dataset.pn); if (b.dataset.fl) { attF = attF === b.dataset.fl ? '' : b.dataset.fl; attPans(k).forEach(p => { p.innerHTML = attPanel(k); }); return; }
  if (b.dataset.ad) { attD = b.dataset.ad; attF = ''; return wide() ? renderAtt() : openTake(attD); } if (b.dataset.ac != null) { attClub = b.dataset.ac; return renderAtt(); }
  if (a === 'nadd') return nameGo(b.parentElement.querySelector('input')); if (a === 'nmgo') { const i = $('rec').querySelector('.ar input'); i?.focus({preventScroll: true}); return i?.scrollIntoView({block: 'center'}); } if (a === 'aundo') return attUndo(); if (a === 'habit') return habitGo(b.dataset.ym); if (a === 'tabs') return openTables(b); if (a === 'newtb') return openTb();
  if (a === 'take') return openTake(b.dataset.k); if (a === 'adays') return openDays(); if (a === 'aedit') return openDayEdit(k); if (a === 'gosk') return openSkater(null); if (a === 'amake') return attMake(k); if (a === 'amsg') return openMenu(b, [dd(k) >= attDay0() && {ic: 'msg', label: t('at.ask'), sub: t('at.askS'), run: () => openAsk(k)}, {ic: 'paste', label: t('at.read'), sub: t('at.readS'), run: () => openRead(k)}, {ic: 'share', label: t('at.res'), sub: t('at.resS'), run: () => openAttText(k)}]);
  if (a === 'arest') { // まだの人を、まとめて書く
    const ran = attRan(k), p = dd(k) === attDay0() ? curP() : null, l = attRowsOf(k).filter(r => !r.old && !attOf(k, r.id, attT, ran)), inn = p ? l.filter(r => p.ids.includes('s:' + r.id)) : [], go = (a, v) => attBulk(k, o => { delete o.off; a.forEach(r => { o.m[r.id] = v; }); }, t(v === 'y' ? 'at.restOk' : 'at.restNo', {n: a.length}));
    return openMenu(b, [{ic: 'mky', label: t('at.restY', {n: l.length}), run: () => go(l, 'y')}, inn.length && inn.length < l.length && {ic: 'mky', label: t('at.restO', {n: inn.length}), sub: t('at.restOD'), run: () => go(inn, 'y')}, {ic: 'mkn', label: t('at.restN', {n: l.length}), run: () => go(l, 'n')}]);
  }
  if (a === 'aout') return openOut(b);
}
