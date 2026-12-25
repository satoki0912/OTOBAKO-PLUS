// おとばこplus 出欠表(「きろく」の中)。だれが、どの練習日に来たか・来る予定か
'use strict';
/* 共通の入れ物の kv に、月ごとに分けて置く('plus.att.2026-12')。バックアップにも入る
   {'2026-12-25': {t:練習の名前, f:'18:45', e:'19:45', m:{スケーター:'y'|'l'|'n'}, x:{スケーター:'19時から'}, nm:{スケーター:名前}, off:1}}
   y=出席 l=遅刻・早退 n=欠席。書いていない人は「まだ」
   曲を流した人は来ていたとわかるので、何も押さなくても出席になる(きろく RUNS から作る。ここには書かない)。off は、表から消した日 */
let ATT = {}, attD = '', attClub = '', attNew = '', recTab = LS.get('recTab') === 'att' ? 'att' : 'run'; const attMs = new Map(), attOk = new Set();
const attDay0 = () => dayOf(Date.now()), D8 = /^\d{4}-\d\d-\d\d$/;
function attLoad(ym) {
  if (!attMs.has(ym)) attMs.set(ym, (async () => { const o = await getOne('kv', 'plus.att.' + ym).catch(() => null); if (o && typeof o === 'object') for (const d in o) if (D8.test(d) && !ATT[d] && o[d] && typeof o[d] === 'object') ATT[d] = {...o[d], m: o[d].m || {}}; attOk.add(ym); })());
  return attMs.get(ym);
}
const attInit = () => attLoad(attDay0().slice(0, 7));
let attQ = Promise.resolve();
// 画面を先に変えて、順番に保存する。書くのは変えた日だけ(別の窓で変えた、ほかの日を消さない)
function attPut(d, f) {
  const ym = d.slice(0, 7); if (!attOk.has(ym)) return attLoad(ym).then(() => attPut(d, f)); // まだ読んでいない月を、空のまま上書きしない
  const o = {t: '', f: '', e: '', m: {}, ...structuredClone(ATT[d] || {})}; f(o); for (const k of ['x', 'nm']) { const v = o[k]; if (v) { for (const i in v) if (!v[i] || k === 'nm' && !o.m[i] && !o.x?.[i]) delete v[i]; if (!Object.keys(v).length) delete o[k]; } }
  for (const i in o.m) { if (!o.m[i]) delete o.m[i]; else { const s = skById(i); if (s) (o.nm = o.nm || {})[i] = s.name; } } if (!o.off) delete o.off; ATT[d] = o; return attSave(d);
}
function attSave(d) { const key = 'plus.att.' + d.slice(0, 7); return attQ = attQ.then(async () => { const c = (await getOne('kv', key)) || {}; if (ATT[d]) c[d] = ATT[d]; else delete c[d]; await put('kv', c, key); }).catch(e => { dbFail(e); }); }

// 曲を流した記録から、その日に来ていた人
let ranK = '', ranV = null;
function attRan(d) {
  const k = `${d}|${RUNS.length}|${RUNS.at(-1)?.id || ''}`; if (k === ranK) return ranV; const m = new Map(), t1 = +wkd(d) + CUT, t2 = t1 + 26 * 3600e3;
  for (const r of RUNS) if (r.t >= t1 - 2 * 3600e3 && r.t < t2 && dayOf(r.t) === d) { const o = m.get(r.s); if (o) { o.n++; o.t = Math.min(o.t, r.t); } else m.set(r.s, {n: 1, t: r.t, name: r.n}); } ranK = k; return ranV = m;
}
const attOf = (d, id, ran) => ATT[d]?.m[id] || ((ran || attRan(d)).has(id) ? 'y' : '');
function attToday(id) { // 日付が変わって新しい月になっていたら、その月を読んでから描き直す
  const d = attDay0(), ym = d.slice(0, 7); if (!has()) return ''; if (attOk.has(ym)) return attOf(d, id); attLoad(ym).then(() => { if (view === 'prep') renderPrep(); }); return '';
}
const attPlanned = d => !!ATT[d] && !ATT[d].off; // 練習日として足した日
/* 1か月ぶんをまとめる。days:練習日 / rows:人 / at(日, 人):しるし */
function attMonth(ym) {
  const ran = new Map(), days = new Set(Object.keys(ATT).filter(d => d.startsWith(ym) && attPlanned(d))), nm = new Map(), t0 = attDay0();
  for (const r of recOf(ym)) { const d = dayOf(r.t); if (ATT[d]?.off) continue; days.add(d); let m = ran.get(d); if (!m) ran.set(d, m = new Map()); const o = m.get(r.s); if (o) { o.n++; o.t = Math.min(o.t, r.t); } else m.set(r.s, {n: 1, t: r.t}); nm.set(r.s, r.n); }
  for (const d of days) for (const i in ATT[d]?.nm || {}) if (ATT[d].m[i]) nm.set(i, ATT[d].nm[i]);
  const at = (d, id) => ATT[d]?.m[id] || (ran.get(d)?.has(id) ? 'y' : ''), l = [...days].sort(), past = l.filter(d => d <= t0);
  const rows = [...skaters.map(s => ({id: s.id, s, n: s.name, club: s.club || ''})), ...[...nm].filter(([i]) => !skById(i)).map(([id, n]) => ({id, s: null, n, club: ''}))].filter(r => !attClub || (attClub === NOONE ? !r.club : r.club === attClub));
  rows.sort((a, b) => !a.s - !b.s || COLL.compare(a.club, b.club) || COLL.compare(sNorm(a.s?.yomi || a.n), sNorm(b.s?.yomi || b.n)));
  for (const r of rows) r.y = past.filter(d => /[yl]/.test(at(d, r.id))).length;
  return {days: l, past, rows, at, ran, cnt: d => rows.filter(r => /[yl]/.test(at(d, r.id))).length};
}

/* ========== 見た目の部品 ========== */
const AMK = {y: '<path pathLength="1" d="M12 4.300a7.700 7.700 0 1 1-.01 0"/>', l: '<path pathLength="1" d="M12 4.800 19.700 18.500H4.300z"/>', n: '<path pathLength="1" d="M5.900 5.900 18.100 18.100"/><path pathLength="1" d="M18.100 5.900 5.900 18.100"/>'};
const amk = (m, cls = '') => `<svg class="mk3 ${m || 'u'} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${AMK[m] || '<circle cx="12" cy="12" r="1.700"/>'}</svg>`;
const am3 = (m, big) => `<span class="am3${big ? ' lg' : ''}">${['y', 'l', 'n'].map(k => `<button class="${k}${m === k ? ' on' : ''}" data-m="${k}" aria-pressed="${m === k}">${amk(k)}<small>${t('at.' + k)}</small></button>`).join('')}</span>`;
const attHm = d => { const a = ATT[d]; return a?.f ? a.f.replace(/^0/, '') + (a.e ? '〜' + a.e.replace(/^0/, '') : '〜') : ''; };
const attSub = d => [ATT[d]?.t, attHm(d)].filter(Boolean).join(' ');
const wkd = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x); };
const wkCls = d => ['su', '', '', '', '', '', 'sa'][wkd(d).getDay()];
const recTabs = () => `<span class="seg rct" role="tablist">${[['run', 'p.recWho', 'chart'], ['att', 'at.t', 'att']].map(([k, l, i]) => `<button role="tab" data-rt="${k}" class="${recTab === k ? 'on' : ''}" aria-selected="${recTab === k}">${ic(i)}${t(l)}</button>`).join('')}</span>`;

/* ========== 出欠表 ========== */
let attSeen = '';
function renderAtt() {
  const box = $('rec'), w0 = box.querySelector('.atw'), sx = w0?.scrollLeft || 0, sy = w0?.scrollTop || 0, py = box.querySelector('.adl')?.scrollTop || 0, cl = clubs(); if (attClub && attClub !== NOONE && !cl.includes(attClub)) attClub = '';
  const t0 = attDay0(), M = attMonth(recM), nowM = t0.slice(0, 7), nd = M.days.length, next = M.days.find(d => d >= t0);
  if (!attD || attD.slice(0, 7) !== recM) attD = recM === nowM ? t0 : recM > nowM ? M.days[0] || '' : M.days.at(-1) || '';
  const say = [], done = M.past.filter(d => d < t0 || M.ran.has(d)); if (done.length) say.push(`<b>${t('at.sum', {d: done.length, n: (done.reduce((a, d) => a + M.cnt(d), 0) / done.length).toFixed(1).replace(/\.0$/, '')})}</b>`);
  if (next && (next > t0 || attPlanned(next))) { const u = M.rows.filter(r => r.s && !M.at(next, r.id)).length; say.push(`<span>${t(next === t0 ? 'at.sumT' : 'at.sumN', {d: mdName(next), a: M.cnt(next)})}${u ? t('at.sumU', {n: u}) : ''}</span>`); }
  const ch = cl.length > 1 || cl.length && skaters.some(s => !s.club) ? `<div class="chs">${[['', t('all')], ...cl.map(c => [c, c]), ...(skaters.some(s => !s.club) ? [[NOONE, t('noClub')]] : [])].map(([v, l]) => `<button data-ac="${esc(v)}" class="${v === attClub ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : '';
  const head = d => `<th class="${d === t0 ? 'td' : ''}${d === attD ? ' on' : ''} ${wkCls(d)}"><button data-ad="${d}" aria-label="${esc(t('at.open', {d: mdName(d)}))}"><small>${wkd(d).toLocaleDateString(LOCALE[L], {weekday: 'short'})}</small><b class="n">${+d.slice(8)}</b></button></th>`;
  const cell = (d, r) => { const m = M.at(d, r.id), x = ATT[d]?.x?.[r.id]; return `<td class="${d === t0 ? 'td' : ''}${d === attD ? ' on' : ''}"><button class="ac" data-cd="${d}" data-cs="${esc(r.id)}" aria-label="${esc(`${r.n} ${mdName(d)} ${t('at.' + (m || 'u'))}${x ? ' ' + x : ''}`)}"${x ? ` title="${esc(x)}"` : ''}>${amk(m)}${x ? '<i></i>' : ''}</button></td>`; };
  const tb = !skaters.length && !M.rows.length ? `<div class="empty">${ic('person')}<p>${t('p.recNoSk')}</p><button class="go big" data-a="gosk">${ic('add')}${t('a.newSk')}</button></div>`
    : !nd ? `<div class="empty">${ic('cal')}<h2>${t('at.none')}</h2><p>${t('at.noneD')}</p><button class="go big" data-a="adays">${ic('add')}${t('at.add')}</button></div>`
    : `<div class="atw"><table class="att"><thead><tr><th class="c0"><span>${t('name')}</span></th>${M.days.map(head).join('')}<th class="ca"><button data-a="adays" aria-label="${esc(t('at.add'))}" title="${esc(t('at.add'))}">${ic('add')}</button></th><th class="cs">${t('at.y')}</th></tr></thead><tbody>${M.rows.map(r => `<tr><th class="c0"><button data-s="${r.s ? r.id : ''}" ${r.s ? '' : 'disabled'}>${avatar(r.s || {name: r.n, id: r.id})}<b>${esc(r.n)}</b></button></th>${M.days.map(d => cell(d, r)).join('')}<td class="ca"></td><td class="cs" data-ys="${esc(r.id)}">${M.past.length ? `<b class="n">${r.y}</b><small>/${M.past.length}</small>` : ''}</td></tr>`).join('')}</tbody><tfoot><tr><th class="c0"><span>${t('at.cnt')}</span></th>${M.days.map(d => `<td class="${d === t0 ? 'td' : ''}${d === attD ? ' on' : ''}" data-yc="${d}"><b class="n">${M.cnt(d) || ''}</b></td>`).join('')}<td class="ca"></td><td class="cs"></td></tr></tfoot></table></div>`;
  box.innerHTML = `<div class="vh">${recTabs()}<button class="ib" data-a="prev" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><h1>${ymName(recM)}</h1><button class="ib" data-a="next" aria-label="${esc(t('p.mNext'))}" ${recM >= recYm(nowM, 12) ? 'disabled' : ''}>${ic('right')}</button><span class="sp"></span><button class="q atb" data-a="adays">${ic('cal')}<span>${t('at.add')}</span></button><button class="q" data-a="aout" ${nd ? '' : 'disabled'}>${ic('share')}<span>${t('p.recOut')}</span></button></div>
    <div class="atx"><p class="rcs">${say.join('')}</p>${ch}</div><div class="atg"><div class="card atc">${tb}${nd ? `<div class="atk">${['y', 'l', 'n'].map(k => `<span>${amk(k)}${t('at.' + k)}</span>`).join('')}<span class="atn">${t('at.auto')}</span></div>` : ''}</div>${wide() && attD && M.rows.length ? `<div class="card atd" data-ap="${attD}">${attPanel(attD)}</div>` : ''}</div>
    ${M.rows.length ? `<div class="atf"><button class="q" data-a="adays">${ic('cal')}<span>${t('at.add')}</span></button><button class="go" data-a="take">${ic('prep')}<span>${t('at.take')}</span></button></div>` : ''}`;
  const w = box.querySelector('.atw'); if (w) { const k = recM; if (attSeen === k) { w.scrollLeft = sx; w.scrollTop = sy; } else { attSeen = k; const c = w.querySelector('th.on, th.td') || w.querySelector('thead th:nth-last-child(3)'); if (c) w.scrollLeft = Math.max(0, c.offsetLeft - w.clientWidth * 0.62); } } const l = box.querySelector('.adl'); if (l) l.scrollTop = py;
}

/* ========== その日の出欠をとる ========== */
const attRowsOf = d => attMonth(d.slice(0, 7)).rows.filter(r => r.s || ATT[d]?.m[r.id]);
function attRow(d, r, ran) {
  const m = attOf(d, r.id, ran), x = ATT[d]?.x?.[r.id], a = ran.get(r.id), sub = x ? esc(x) : a && !ATT[d]?.m[r.id] ? t('at.ran', {h: clock(new Date(a.t))}) : /[ln]/.test(m) ? `<u>${t('at.memoAdd')}</u>` : '';
  return `<div class="adp ${m || 'u'}" data-ps="${esc(r.id)}">${avatar(r.s || {name: r.n, id: r.id})}<button class="adn" data-a="amemo" aria-label="${esc(r.n + ' ' + t('at.memo'))}"><b>${esc(r.n)}</b>${sub ? `<small>${sub}</small>` : ''}</button>${am3(m)}</div>`;
}
const attStat = (rows, d, ran) => { const o = {y: 0, l: 0, n: 0, u: 0}; for (const r of rows) o[attOf(d, r.id, ran) || 'u']++; return o; };
function attHeadHtml(d, rows, ran) {
  const c = attStat(rows, d, ran), n = rows.length, k = n - c.u;
  return `<div class="adr${n && !c.u ? ' all' : ''}"><svg viewBox="0 0 92 62" aria-hidden="true"><rect x="4" y="4" width="84" height="54" rx="22"/><rect x="4" y="4" width="84" height="54" rx="22" pathLength="1" style="stroke-dasharray:${n ? k / n : 0} 1"/></svg><b class="n">${k}<small>/${n}</small></b></div><div class="adt"><p class="ads">${n && !c.u ? `<b class="okk">${t('at.all')}</b>` : `<b>${t('at.leftN', {n: c.u})}</b>`}</p><p class="adc">${['y', 'l', 'n'].map(x => `<span>${amk(x)}${t('at.' + x)} <b class="n">${c[x]}</b></span>`).join('')}</p></div>`;
}
function attFoot(d, rows, ran) {
  const c = attStat(rows, d, ran), t0 = attDay0(), p = curP(), inn = d === t0 && p ? rows.filter(r => p.ids.includes('s:' + r.id) && !attOf(d, r.id, ran)).length : 0, come = c.y + c.l;
  const q = [c.u ? `<button class="q sm" data-a="arest">${t('at.rest', {n: c.u})}</button>` : '', inn && inn < c.u ? `<button class="q sm" data-a="aord">${t('at.ordIn', {n: inn})}</button>` : '', c.u && d >= t0 ? `<button class="q sm" data-a="aask">${ic('msg')}${t('at.ask')}</button>` : '', !c.u || come && d < t0 ? `<button class="q sm" data-a="ares">${ic('msg')}${t('at.res')}</button>` : ''].join('');
  return `${q ? `<div class="adq">${q}</div>` : ''}${d >= t0 && come ? `<button class="${!c.u && d === t0 ? 'go' : 'pri'} adm" data-a="amake">${ic('list')}<span>${t('at.make', {n: come})}</span></button>` : ''}`;
}
function attPanel(d) {
  const rows = attRowsOf(d), ran = attRan(d), t0 = attDay0(), sub = attSub(d), known = attPlanned(d) || ran.size && !ATT[d]?.off;
  return `<div class="adh"><h2>${t('at.taking', {d: mdName(d)})}<small>${d === t0 ? `<i>${t('at.today')}</i>` : ''}${esc(sub)}</small></h2><button class="ib" data-a="aedit" aria-label="${esc(t('at.edit'))}" title="${esc(t('at.edit'))}">${ic('edit')}</button><button class="ib shx" data-x aria-label="${esc(t('close'))}">${ic('x')}</button></div><div class="adg">${attHeadHtml(d, rows, ran)}</div>${known ? '' : `<p class="set-d adx">${t('at.newDay')}</p>`}<div class="adl">${rows.map(r => attRow(d, r, ran)).join('')}</div><div class="adf">${attFoot(d, rows, ran)}</div>`;
}
// 1人ぶんだけ描き直す。押したしるしは、氷に描くように線が伸びる
function attPaint(d, id) {
  const ran = attRan(d), rows = attRowsOf(d), r = rows.find(x => x.id === id);
  document.querySelectorAll(`[data-ap="${d}"]`).forEach(p => {
    const e = p.querySelector(`[data-ps="${CSS.escape(id)}"]`), f = document.activeElement?.dataset?.m, had = e?.contains(document.activeElement); if (e && r) { e.outerHTML = attRow(d, r, ran); const n = p.querySelector(`[data-ps="${CSS.escape(id)}"]`); n.querySelector('.am3 .on')?.classList.add('new'); if (had && f) n.querySelector(`[data-m="${f}"]`)?.focus({preventScroll: true}); }
    const g = p.querySelector('.adg'), was = g.querySelector('rect+rect')?.style.strokeDasharray; g.innerHTML = attHeadHtml(d, rows, ran); const b = g.querySelector('rect+rect'), to = b.style.strokeDasharray; if (was && was !== to) { b.style.strokeDasharray = was; void b.getBoundingClientRect(); b.style.strokeDasharray = to; } p.querySelector('.adf').innerHTML = attFoot(d, rows, ran); p.querySelector('.adx')?.remove();
  });
  const c = document.querySelector(`.ac[data-cd="${d}"][data-cs="${CSS.escape(id)}"]`); if (!c) { if (view === 'rec' && recTab === 'att' && d.slice(0, 7) === recM) renderAtt(); return; } const M = attMonth(recM), m = M.at(d, id), x = ATT[d]?.x?.[id]; c.innerHTML = amk(m, 'new') + (x ? '<i></i>' : ''); c.title = x || ''; c.setAttribute('aria-label', `${r?.n || ''} ${mdName(d)} ${t('at.' + (m || 'u'))}`); const y = document.querySelector(`[data-ys="${CSS.escape(id)}"] b`), k = document.querySelector(`[data-yc="${d}"] b`); if (y) y.textContent = M.rows.find(q => q.id === id)?.y ?? ''; if (k) k.textContent = M.cnt(d) || '';
}
function attMark(d, id, m) { // もう一度押すと、しるしを消す
  const auto = attRan(d).has(id), cur = ATT[d]?.m[id] || ''; attPut(d, o => { delete o.off; o.m[id] = m === 'y' && auto || cur === m ? '' : m; }); if (m === 'y' && auto && (cur === '' || cur === 'y')) toast(t('at.autoT'), 3500); attPaint(d, id); if (view === 'prep') renderPrep();
}
function attMemo(anchor, d, id, cell) {
  const n = skById(id)?.name || ATT[d]?.nm?.[id] || '', m = () => attOf(d, id), ran = attRan(d).get(id);
  openPop(anchor, `<b>${esc(n)}<small class="mut"> ${mdName(d)}</small></b>${cell ? am3(m(), true) : ''}${ran ? `<p class="mut">${t('at.ranN', {h: clock(new Date(ran.t)), n: ran.n})}</p>` : ''}<label class="fld"><span>${t('at.memo')}</span><input type="text" maxlength="30" value="${esc(ATT[d]?.x?.[id] || '')}" placeholder="${esc(t('at.memoP'))}"></label><div class="row">${cell && ATT[d]?.m[id] ? `<button class="q" data-k="clr">${t('at.clr')}</button>` : ''}<span class="sp"></span><button class="${cell ? 'q' : 'go'}" data-k="ok">${t(cell ? 'close' : 'a.decide')}</button></div>`, b => {
    const i = b.querySelector('input'), save = () => { const v = i.value.trim(); if (v !== (ATT[d]?.x?.[id] || '')) { attPut(d, o => { o.x = {...o.x, [id]: v}; if (v && !skById(id)) (o.nm = o.nm || {})[id] = n; }); attPaint(d, id); } };
    i.onchange = save; i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { save(); closePop(); } }; b.onclick = e => { const x = e.target.closest('button'); if (!x) return; save(); if (x.dataset.m) { attMark(d, id, x.dataset.m); return closePop(); } if (x.dataset.k === 'clr') { attPut(d, o => { delete o.m[id]; }); attPaint(d, id); } if (x.dataset.k) closePop(); }; if (!cell && wide()) i.focus();
  }, 'msg attp');
}
// まとめて変えたときの「元に戻す」
function attBulk(d, f, msg) { const was = structuredClone(ATT[d]), again = () => { document.querySelectorAll(`[data-ap="${d}"]`).forEach(p => { const y = p.querySelector('.adl')?.scrollTop; p.innerHTML = attPanel(d); const l = p.querySelector('.adl'); if (l) l.scrollTop = y; }); if (view === 'rec') renderRec(); if (view === 'prep') renderPrep(); }; attPut(d, f); again(); toast(msg, 4500, {label: t('a.undo'), run: () => { if (was) ATT[d] = was; else delete ATT[d]; attSave(d); again(); }}); }
async function attMake(d) { // 出席の人だけで順番をつくる。遅れて来る人は、あとに入れる
  if (guard() || await changedNow()) return; const ran = attRan(d), k = r => attOf(d, r.id, ran), rows = attRowsOf(d).filter(r => r.s && /[yl]/.test(k(r))), on = new Set(rows.map(r => 's:' + r.id)); if (!on.size) return;
  const p = curP() || await newPl(t('p.plNew', {d: new Date().toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric'})})), other = attClub ? new Set(skaters.filter(s => !rows.some(r => r.id === s.id) && !attRowsOf(d).some(r => r.id === s.id)).map(s => 's:' + s.id)) : new Set();
  const keep = asItems(p).filter(x => !isSk(x.e) || on.has(x.e) || other.has(x.e)), inn = new Set(keep.map(x => x.e)), add = [...rows.filter(r => k(r) === 'y'), ...rows.filter(r => k(r) === 'l')].map(r => 's:' + r.id).filter(e => !inn.has(e));
  if (!(await setOrder(p, [...keep, ...add.map(e => ({e, from: -1}))]))) return; layers.slice().forEach(l => l.close()); prepTab = wide() ? 'mem' : 'ord'; setView('prep'); toast(t('at.made', {n: on.size}), 4500, undoAct());
}
async function openTake(d) { // スマホでは、画面いっぱいの1枚にする
  await attLoad(d.slice(0, 7)); if (wide()) { attD = d; recM = d.slice(0, 7); return renderRec(); }
  const L1 = openLayer('sheet attd', `<div class="sb" data-ap="${d}">${attPanel(d)}</div>`, {onClose: () => { if (view === 'rec') renderRec(); }}); L1.box.setAttribute('aria-label', t('at.taking', {d: mdName(d)})); L1.box.addEventListener('click', attClick);
}

/* ========== 練習日を足す・直す ========== */
function openDays() {
  if (!need('att')) return; const t0 = attDay0(), pick = new Set(); let ym = view === 'rec' && recM ? recM : t0.slice(0, 7);
  const L1 = openSheet(t('at.add'), `<p class="mut">${t('at.addD')}</p><div class="dyh"><button class="ib" data-g="-1" aria-label="${esc(t('p.mPrev'))}">${ic('right')}</button><b></b><button class="ib" data-g="1" aria-label="${esc(t('p.mNext'))}">${ic('right')}</button></div><div class="cal dyc"></div><div class="dyf"><label class="fld"><span>${t('at.nm')}</span><input type="text" maxlength="24" data-k="t" placeholder="${esc(t('at.nmP'))}"></label><div class="fld"><span>${t('at.tm')}</span><div class="dyt"><input type="time" data-k="f" aria-label="${esc(t('at.tmF'))}"><span>〜</span><input type="time" data-k="e" aria-label="${esc(t('at.tmE'))}"></div></div></div>`, {cls: 'narrow days', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok disabled></button>`}), b = L1.box, last = Object.entries(ATT).filter(([, a]) => a.f || a.t).sort().at(-1)?.[1];
  if (last) for (const k of ['t', 'f', 'e']) b.querySelector(`[data-k=${k}]`).value = last[k] || '';
  const has1 = d => attPlanned(d) || !ATT[d]?.off && RUNS.some(r => dayOf(r.t) === d);
  const draw = async () => {
    await Promise.all([attLoad(ym), runsLoad(ym)]); const [Y, M] = ym.split('-').map(Number), f = new Date(Y, M - 1, 1).getDay(), nd = new Date(Y, M, 0).getDate(), ds = Array.from({length: nd}, (_, i) => `${ym}-${pad2(i + 1)}`); b.querySelector('.dyh b').textContent = ymName(ym);
    b.querySelector('.dyc').innerHTML = Array.from({length: 7}, (_, i) => `<button class="wk ${i ? i === 6 ? 'sa' : '' : 'su'}" data-w="${i}" aria-label="${esc(t('at.wkAll', {w: new Date(2023, 0, 1 + i).toLocaleDateString(LOCALE[L], {weekday: 'long'})}))}">${new Date(2023, 0, 1 + i).toLocaleDateString(LOCALE[L], {weekday: 'narrow'})}</button>`).join('') + '<i></i>'.repeat(f) + ds.map((d, i) => `<button data-d="${d}" class="${has1(d) ? 'was' : pick.has(d) ? 'pk' : ''}${d === t0 ? ' tdy' : ''}" aria-pressed="${has1(d) || pick.has(d)}" ${has1(d) ? 'disabled' : ''} aria-label="${esc(mdName(d))}">${i + 1}</button>`).join('');
    const go = b.querySelector('[data-ok]'); go.disabled = !pick.size; go.textContent = pick.size ? t('at.addN', {n: pick.size}) : t('at.add0');
  };
  b.addEventListener('click', async e => {
    const x = e.target.closest('button'); if (!x) return; if (x.dataset.g) { ym = recYm(ym, +x.dataset.g); return draw(); } if (x.dataset.d) { const d = x.dataset.d; pick.has(d) ? pick.delete(d) : pick.add(d); return draw(); }
    if (x.dataset.w) { const [Y, M] = ym.split('-').map(Number), n = new Date(Y, M, 0).getDate(), l = Array.from({length: n}, (_, i) => `${ym}-${pad2(i + 1)}`).filter(d => wkd(d).getDay() === +x.dataset.w && !has1(d) && (d >= t0 || ym < t0.slice(0, 7))), all = l.every(d => pick.has(d)); l.forEach(d => all ? pick.delete(d) : pick.add(d)); return draw(); }
    if ('ok' in x.dataset) { const v = k => b.querySelector(`[data-k=${k}]`).value.trim(), o = {t: v('t'), f: v('f'), e: v('e')}, l = [...pick].sort(); for (const d of l) attPut(d, a => { delete a.off; Object.assign(a, o); }); L1.close(); recTab = 'att'; LS.set('recTab', 'att'); recM = (l.find(d => d >= t0) || l[0]).slice(0, 7); attD = ''; attSeen = ''; if (view === 'rec') renderRec(); else setView('rec'); toast(t('at.added', {n: l.length}), 4500, {label: t('a.undo'), run: () => { l.forEach(d => { delete ATT[d]; attSave(d); }); renderRec(); }}); }
  }); draw();
}
function openDayEdit(d) {
  const a = ATT[d] || {}, L1 = openSheet(`${mdName(d)}`, `<div class="dyf"><label class="fld"><span>${t('at.nm')}</span><input type="text" maxlength="24" data-k="t" value="${esc(a.t || '')}" placeholder="${esc(t('at.nmP'))}"></label><div class="fld"><span>${t('at.tm')}</span><div class="dyt"><input type="time" data-k="f" value="${esc(a.f || '')}" aria-label="${esc(t('at.tmF'))}"><span>〜</span><input type="time" data-k="e" value="${esc(a.e || '')}" aria-label="${esc(t('at.tmE'))}"></div></div></div>${attPlanned(d) || attRan(d).size ? `<button class="tx" data-del>${t('at.del')}</button>` : ''}`, {cls: 'narrow days', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok>${t('a.decide')}</button>`}), b = L1.box, v = k => b.querySelector(`[data-k=${k}]`).value.trim();
  b.querySelector('[data-ok]').onclick = () => { attPut(d, o => { delete o.off; Object.assign(o, {t: v('t'), f: v('f'), e: v('e')}); }); L1.close(); document.querySelectorAll(`[data-ap="${d}"]`).forEach(p => { p.innerHTML = attPanel(d); }); if (view === 'rec') renderRec(); };
  const x = b.querySelector('[data-del]'); if (x) x.onclick = () => { layers.slice().forEach(l => l.close()); if (d !== attDay0()) attD = ''; attBulk(d, o => { for (const k in o) delete o[k]; o.m = {}; o.off = 1; }, t('at.deleted', {d: mdName(d)})); };
}

/* ========== 送る・書き出す ========== */
const nameL = a => a.map(r => r.n + (r.x ? `(${r.x})` : '')).join(t('at.sep'));
function attText(d, ask) {
  const ran = attRan(d), g = k => attRowsOf(d).filter(r => (attOf(d, r.id, ran) || 'u') === k).map(r => ({n: r.n, x: ATT[d]?.x?.[r.id]})), u = g('u'), hd = {d: mdName(d) + (attHm(d) ? ' ' + attHm(d) : ''), t: ATT[d]?.t ? ATT[d].t + '\n' : ''};
  if (ask) return t('at.askTx', {...hd, n: nameL(u)}); const y = g('y'), l = g('l'), n = g('n'); return t('at.resTx', hd) + [[y, 'y'], [l, 'l'], [n, 'n'], [u, 'u']].filter(([a]) => a.length).map(([a, k]) => `\n${t('at.resL', {k: t('at.' + k), n: a.length, a: nameL(a)})}`).join('');
}
function openAttText(d, ask) {
  const can = self === top && !!navigator.share, L1 = openSheet(t(ask ? 'at.ask' : 'at.res'), `<p class="mut">${t(ask ? 'at.askD' : 'at.resD')}</p><textarea rows="9" class="att0">${esc(attText(d, ask))}</textarea>`, {cls: 'help', foot: `<button class="${can ? 'q' : 'go'}" data-c>${ic('copy')}${t('p.copy')}</button>${can ? `<button class="go" data-s>${ic('share')}${t('p.send')}</button>` : ''}`}), x = L1.box.querySelector('textarea');
  L1.box.querySelector('[data-c]').onclick = () => copyTxt(x.value); const s = L1.box.querySelector('[data-s]'); if (s) s.onclick = () => navigator.share({text: x.value}).catch(e => { if (e?.name !== 'AbortError') copyTxt(x.value); });
}
async function attCanvas(ym) {
  await Promise.all(['400 24px Seed', '700 24px Seed'].map(f => document.fonts.load(f, 'あ1').catch(() => {}))); const M = attMonth(ym), nd = M.days.length, cw = Math.max(62, Math.min(104, 640 / Math.max(1, nd))), mg = document.createElement('canvas').getContext('2d'), nw = (mg.font = '700 32px Seed,sans-serif', Math.max(310, Math.min(640, Math.ceil(Math.max(0, ...M.rows.map(r => mg.measureText(r.n).width))) + 96))), sw = 130, W = Math.max(1080, Math.round(120 + nw + nd * cw + sw)), rh = Math.max(58, Math.min(80, 1500 / Math.max(1, M.rows.length))), y0 = 268, hh = 96, H = Math.round(y0 + hh + (M.rows.length + 1) * rh + 130), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), x0 = 60 + nw;
  await sheetHead(g, W, t('at.title', {m: ymName(ym)}), (attClub && attClub !== NOONE ? attClub : S.club.trim()) || t('appName')); const X = i => x0 + i * cw + cw / 2, line = y => { g.fillStyle = '#e3ebf1'; g.fillRect(60, y, W - 120, 2); };
  M.days.forEach((d, i) => { const w = wkCls(d); if (i % 2) { g.fillStyle = '#f4f8fb'; g.fillRect(X(i) - cw / 2, y0, cw, hh + (M.rows.length + 1) * rh); } g.textAlign = 'center'; g.fillStyle = w === 'su' ? SPC : w === 'sa' ? FPC : SUBC; g.font = '400 24px Seed,sans-serif'; g.fillText(wkd(d).toLocaleDateString(LOCALE[L], {weekday: 'short'}), X(i), y0 + 36); g.fillStyle = INK; g.font = '700 36px SeedN,Seed,sans-serif'; g.fillText(+d.slice(8), X(i), y0 + 76); });
  g.textAlign = 'right'; g.fillStyle = SUBC; g.font = '700 25px Seed,sans-serif'; g.fillText(t('at.y'), W - 66, y0 + 72); g.textAlign = 'left'; g.lineWidth = 5.5; g.lineCap = 'round'; g.lineJoin = 'round';
  M.rows.forEach((r, k) => {
    const y = y0 + hh + k * rh, m = y + rh / 2; line(y); g.fillStyle = r.s ? colOf(r.s) : '#8a9bad'; rr(g, 60, m - 21, 50, 42, 15); g.fill(); g.fillStyle = '#fff'; g.font = '700 24px Seed,sans-serif'; g.textAlign = 'center'; g.fillText(initial(r.n), 85, m + 9); g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 32px Seed,sans-serif'; g.fillText(fitT(g, r.n, nw - 84), 128, m + 11);
    M.days.forEach((d, i) => { const v = M.at(d, r.id), c = X(i), s = 15; g.beginPath(); if (v === 'y') { g.strokeStyle = FPC; g.arc(c, m, s, 0, 7); } else if (v === 'l') { g.strokeStyle = '#9a5b00'; g.moveTo(c, m - s); g.lineTo(c + s + 1, m + s - 3); g.lineTo(c - s - 1, m + s - 3); g.closePath(); } else if (v === 'n') { g.strokeStyle = SPC; g.moveTo(c - 12, m - 12); g.lineTo(c + 12, m + 12); g.moveTo(c + 12, m - 12); g.lineTo(c - 12, m + 12); } if (v) g.stroke(); });
    g.textAlign = 'right'; g.fillStyle = INK; g.font = '700 34px SeedN,Seed,sans-serif'; const z = '/' + M.past.length; g.font = '400 24px SeedN,Seed,sans-serif'; const zw = g.measureText(z).width; g.fillStyle = SUBC; g.fillText(z, W - 66, m + 12); g.fillStyle = INK; g.font = '700 36px SeedN,Seed,sans-serif'; g.fillText(r.y, W - 68 - zw, m + 12); g.textAlign = 'left';
  });
  const yb = y0 + hh + M.rows.length * rh; g.fillStyle = INK; g.fillRect(60, yb, W - 120, 3); g.fillStyle = SUBC; g.font = '700 26px Seed,sans-serif'; g.fillText(t('at.cnt'), 66, yb + rh / 2 + 10); g.textAlign = 'center'; g.fillStyle = INK; g.font = '700 32px SeedN,Seed,sans-serif'; M.days.forEach((d, i) => { const n = M.cnt(d); if (n) g.fillText(n, X(i), yb + rh / 2 + 12); }); g.textAlign = 'left';
  footT(g, W, H, `○ ${t('at.y')}   △ ${t('at.l')}   × ${t('at.n')}`); return cv;
}
function attCsv() {
  if (pvStop()) return; const M = attMonth(recM), q = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`, mk = {y: '○', l: '△', n: '×'};
  const l = [[t('name'), t('club'), ...M.days.map(mdName), t('at.y'), t('at.dayN')], ...M.rows.map(r => [r.n, r.club, ...M.days.map(d => [mk[M.at(d, r.id)] || '', ATT[d]?.x?.[r.id]].filter(Boolean).join(' ')), r.y, M.past.length]), [t('at.cnt'), '', ...M.days.map(d => M.cnt(d)), '', '']]; bkDownload(new File(['\ufeff' + l.map(a => a.map(q).join(',')).join('\r\n')], t('at.file', {m: recM}).replace(/\s+/g, '_') + '.csv', {type: 'text/csv'})); toast(t('p.shSaved'));
}

/* ========== 押したとき(表・その日の欄・スマホの1枚で共通)========== */
function attClick(e) {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, d = b.closest('[data-ap]')?.dataset.ap || attD, id = b.closest('[data-ps]')?.dataset.ps;
  if (id && b.dataset.m) return attMark(d, id, b.dataset.m); if (id && a === 'amemo') return attMemo(b, d, id);
  if (b.dataset.cd) return attMemo(b, b.dataset.cd, b.dataset.cs, true); if (b.dataset.ad) { attD = b.dataset.ad; return wide() ? renderAtt() : openTake(attD); } if (b.dataset.ac != null) { attClub = b.dataset.ac; return renderAtt(); }
  if (a === 'take') return openTake(attDay0()); if (a === 'adays') return openDays(); if (a === 'aedit') return openDayEdit(d); if (a === 'gosk') return openSkater(null); if (a === 'amake') return attMake(d); if (a === 'aask') return openAttText(d, true); if (a === 'ares') return openAttText(d);
  if (a === 'arest' || a === 'aord') { const ran = attRan(d), p = curP(), l = attRowsOf(d).filter(r => r.s && !attOf(d, r.id, ran) && (a === 'arest' || p?.ids.includes('s:' + r.id))); return attBulk(d, o => { delete o.off; l.forEach(r => { o.m[r.id] = 'y'; }); }, t('at.restOk', {n: l.length})); }
  if (a === 'aout') { const t0 = attDay0(), n = attD && attD >= t0 ? attD : attMonth(recM).days.find(x => x >= t0); return openMenu(b, [{ic: 'image', label: t('at.img'), sub: t('p.recImgD'), run: async () => shareSheet(await attCanvas(recM), t('at.file', {m: recM}))}, {ic: 'grid', label: t('p.recCsv'), sub: t('p.recCsvD'), run: attCsv}, n && {ic: 'msg', label: t('at.askFor', {d: mdName(n)}), sub: t('at.askS'), run: () => openAttText(n, true)}, attD && {ic: 'msg', label: t('at.resFor', {d: mdName(attD)}), sub: t('at.resS'), run: () => openAttText(attD)}]); }
}
