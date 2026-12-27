// おとばこplus 画面
'use strict';

/* ========== 道具 ========== */
const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; return d; };
const pad2 = n => String(n).padStart(2, '0');
const norm = x => String(x || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/\s+/g, '');
const pgTag = p => p ? `<span class="pg ${p}">${p}</span>` : '';
const clubTag = c => c ? `<span class="club">${esc(c)}</span>` : '';
// 「さくら_FP_白鳥の湖」のような曲名から、すぐ横に出ている名前と FP/SP を除いて「白鳥の湖」と見せる(保存している曲名は変えない)
function songName(tr, s) {
  if (!tr) return ''; if (!s?.name) return tr.title;
  const sep = '[\\s_\\-‐–—・、,.()()\\[\\]「」【】]', parts = tr.title.split(new RegExp(sep + '+')).filter(Boolean), nm = s.name.split(/[\s ]+/).map(norm);
  const drop = x => { const n = norm(x); return n === norm(s.name) || nm.includes(n) || /^(fp|sp|fs|free|short|ふりー|しょーと)$/.test(n); };
  let a = 0, b = parts.length; while (a < b && drop(parts[a])) a++; while (b > a && drop(parts[b - 1])) b--;
  if (a === b || (!a && b === parts.length)) return tr.title;
  const from = tr.title.indexOf(parts[a], parts.slice(0, a).reduce((p, x) => tr.title.indexOf(x, p) + x.length, 0)), end = b === parts.length ? tr.title.length : tr.title.lastIndexOf(parts[b - 1]) + parts[b - 1].length;
  return tr.title.slice(from, end).trim() || tr.title;
}
const wide = () => innerWidth >= 900;
const entName = e => isSk(e) ? skById(e.slice(2))?.name || t('deletedSk') : byId(e)?.title || t('deletedSong');
document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)));

/* 知らせ(ボタンを1つ付けられる) */
let toastEl = null, toastT = null, toastAt = 0;
// 画面や窓が変わったら、前の知らせは片づける(出たばかりのものは残す)
const toastOff = (age = 700) => { if (toastEl && Date.now() - toastAt > age) toastEl.classList.remove('on'); };
function toast(msg, ms = 2400, act) {
  if (!toastEl) { toastEl = el('toast'); toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
  toastEl.innerHTML = `<span></span>${act ? `<button>${esc(act.label)}</button>` : ''}`;
  toastEl.firstChild.textContent = msg;
  if (act) toastEl.querySelector('button').onclick = () => { hide(); act.run(); };
  const hide = () => toastEl.classList.remove('on');
  toastAt = Date.now(); toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(hide, act ? Math.max(ms, 6000) : ms);
}

/* 重ねて出す画面。閉じるときは閉じるボタン・外側・Esc */
const layers = [];
function openLayer(cls, html, opt = {}) {
  toastOff(-1);
  const back = el('back ' + (opt.back || '')), box = el(cls, html), from = document.activeElement;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.tabIndex = -1;
  back.appendChild(box); document.body.appendChild(back);
  const L0 = {back, box, close(v) {
    const i = layers.indexOf(L0); if (i < 0) return; layers.splice(i, 1); back.remove();
    opt.onClose?.(v); try { from?.focus?.({preventScroll: true}); } catch {}
  }};
  layers.push(L0);
  back.addEventListener('pointerdown', e => { if (e.target === back) back.dataset.d = '1'; });
  back.addEventListener('click', e => { if ((e.target === back && back.dataset.d) || e.target.closest('[data-x]')) L0.close(); delete back.dataset.d; });
  (box.querySelector('[autofocus]') || box).focus({preventScroll: true});
  return L0;
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || keyCap || !layers.length || document.querySelector('.obo-back')) return;
  e.preventDefault(); e.stopPropagation(); layers[layers.length - 1].close();
}, true);
const sheetHtml = (title, body, foot) => `<div class="sh"><h2>${esc(title)}</h2><button class="ib" data-x aria-label="${esc(t('close'))}">${ic('x')}</button></div><div class="sb">${body}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
function openSheet(title, body, opt = {}) { return openLayer('sheet ' + (opt.cls || ''), sheetHtml(title, body, opt.foot), opt); }

/* 確認と文字入力 */
function askBox(msg, o = {}) {
  return new Promise(res => {
    const L1 = openLayer('ask', `<p>${esc(msg).replace(/\n/g, '<br>')}</p><div class="sf"><button class="q" data-x>${esc(o.no || t('a.cancel'))}</button><button class="go" data-ok autofocus>${esc(o.ok || 'OK')}</button></div>`, {back: 'mid', onClose: v => res(v === true)});
    L1.box.querySelector('[data-ok]').onclick = () => L1.close(true);
  });
}
function askText(title, val = '', o = {}) {
  return new Promise(res => {
    const L1 = openLayer('ask', `<label class="fld"><span>${esc(title)}</span><input type="text" autofocus ${o.list ? `list="${o.list}"` : ''}></label><div class="sf"><button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok>${esc(o.ok || t('a.save'))}</button></div>`, {back: 'mid', onClose: v => res(typeof v === 'string' ? v : null)});
    const i = L1.box.querySelector('input'); i.value = val; i.select();
    const ok = () => { const v = i.value.trim(); if (v) L1.close(v); };
    L1.box.querySelector('[data-ok]').onclick = ok;
    i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
  });
}

/* 小さな吹き出し(メニュー) */
let pop = null, popFrom = null;
function closePop() { if (!pop) return; pop.remove(); pop = null; popFrom?.setAttribute('aria-expanded', 'false'); popFrom = null; removeEventListener('pointerdown', popOut, true); }
// スマホでは、外を押したら閉じるだけにする(下のボタンまで押されないように)
function popOut(e) { if (!pop || pop.contains(e.target) || wide() && popFrom?.contains(e.target)) return; closePop(); if (wide()) return; const f = x => { x.stopPropagation(); x.preventDefault(); }; addEventListener('click', f, {capture: true, once: true}); setTimeout(() => removeEventListener('click', f, true), 400); }
function openPop(anchor, html, bind, cls = '') {
  if (pop && popFrom === anchor) { closePop(); return null; }
  closePop();
  pop = el('pop ' + cls, html); popFrom = anchor; document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 < innerWidth / 2 ? r.left : r.right - w)) + 'px';
  pop.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
  anchor.setAttribute('aria-expanded', 'true'); bind?.(pop);
  setTimeout(() => addEventListener('pointerdown', popOut, true), 0);
  return pop;
}
addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { e.stopImmediatePropagation(); closePop(); } }, true);
// items: [{ic,label,sub,on,run} | '-' | {head} | '(' と ')'(はさんだ所だけ、長いときに動く)]
function openMenu(anchor, items) {
  items = items.filter(Boolean);
  openPop(anchor, items.map((m, i) => m === '-' ? '<hr>' : m === '(' ? '<div class="mls">' : m === ')' ? '</div>' : m.head ? `<h5>${esc(m.head)}</h5>` : `<button data-i="${i}" class="mi${m.on ? ' on' : ''}" ${m.off ? 'disabled' : ''}>${m.ic ? ic(m.ic) : '<i class="i"></i>'}<span>${esc(m.label)}${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</span>${m.on ? ic('check') : ''}</button>`).join(''), p => {
    p.setAttribute('role', 'menu');
    p.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; closePop(); items[+b.dataset.i].run(); };
  }, 'menu');
}

/* 一覧から1つ選ぶ。items:[{v,label,sub,group}] extra:先頭に出す選択肢 */
function openPicker(title, items, o = {}) { // o.multi: いくつでも選べて、配列で返す
  return new Promise(res => {
    const got = new Set(), L1 = openLayer('sheet pick', sheetHtml(title, `<label class="find"><span>${ic('search')}</span><input type="search" ${wide() ? 'autofocus' : ''} placeholder="${esc(t('osel.search'))}"></label><div class="pl"></div>`, o.multi ? `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-go disabled></button>` : ''), {onClose: v => res(v && 'v' in v ? v.v : undefined)});
    const q = L1.box.querySelector('input'), list = L1.box.querySelector('.pl'), go = L1.box.querySelector('[data-go]');
    const all = [...(o.extra || []).map(x => ({...x, act: true})), ...items], isOn = x => o.multi ? got.has(x.v) : x.v === o.cur;
    const row = (x, k) => `<button data-k="${k}" class="pr${isOn(x) ? ' on' : ''}${x.act ? ' act' : ''}">${o.multi ? `<i class="ck">${ic('check')}</i>` : ''}<span>${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>${!o.multi && isOn(x) ? ic('check') : ''}</button>`;
    const draw = () => {
      const f = norm(q.value), top = list.scrollTop; let h = '', g = null;
      all.forEach((x, k) => {
        if (f && !x.act && !norm(x.label + ' ' + (x.sub || '') + ' ' + (x.group || '')).includes(f)) return;
        if (!x.act && x.group != null && x.group !== g) { g = x.group; h += `<h5>${esc(g)}</h5>`; }
        h += row(x, k);
      });
      list.innerHTML = h || `<p class="none">${t('osel.none')}</p>`; list.scrollTop = top; if (go) { go.disabled = !got.size; go.textContent = o.go(got.size); }
    };
    q.oninput = draw; draw();
    q.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { const b = list.querySelector('.pr:not(.act)') || list.querySelector('.pr'); if (b && q.value) b.click(); } };
    list.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const v = all[+b.dataset.k].v; if (!o.multi) return L1.close({v}); got.has(v) ? got.delete(v) : got.add(v); draw(); };
    if (go) go.onclick = () => L1.close({v: [...got]});
    list.querySelector('.on')?.scrollIntoView({block: 'center'});
  });
}
const pickTrack = (title, o = {}) => {
  const out = [];
  for (const c of [...new Set(tracks.flatMap(catsOf))].sort(catCmp)) for (const x of tracks) if (catsOf(x).includes(c)) out.push({v: x.id, label: x.title, sub: [fmt(tLen(x)), ownersOf(x.id).join('、')].filter(Boolean).join('  '), group: catLabel(c)});
  return openPicker(title, out, o);
};
const pickSkater = (title, o = {}) => openPicker(title, skaters.map(s => ({v: s.id, label: s.name, sub: s.club})), o);

function guard() { if (locked()) { toast(t('prac.locked')); return true; } return false; }

/* ========== 画面の切り替え ==========
   並んでいる5つは、実際の仕事の順番。曲 → スケーター → じゅんび → 曲かけ → きろく
   迷ったときの目印は1つだけ:黄色いボタンが「つぎに押すところ」。1つの画面に2つ以上は出さない */
const VIEWS = ['songs', 'sk', 'prep', 'rink', 'rec'];
let view = 'prep', prepTab = 'mem', pickSrc = 'sk', selMode = false, dg = null, dgEnd = 0, booted = false; // booted:全部のファイルを読み終えて、動き始めた
function setView(v) {
  if (!VIEWS.includes(v)) v = 'rink'; if (locked() && v !== 'rink') { toast(t('prac.locked')); return; }
  if (v !== view) { toastOff(); closePop(); if (selMode) selOff(); pickOff(); }
  view = v; document.body.dataset.view = v; document.body.dataset.prep = prepTab; if (v === 'songs' || v === 'sk') { libView = v; put('kv', v, 'libView').catch(() => {}); $('q').value = libQ[v]; }
  navMark(); placeClock(); renderAll(); requestAnimationFrame(() => { sizeRink(); marquee(); dkSet(); if (v === 'rec') $('rec').scrollTop = 0; });
}
// いまの場所の下に引かれた線は、押したところまで滑っていく
function navMark() {
  document.querySelectorAll('#nav button').forEach(b => { const on = b.dataset.v === view; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  navLine();
  const hint = !tracks.length ? 'songs' : unassigned().length && !skaters.length ? 'sk' : ''; document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('nh', x.dataset.v === hint && view !== hint));
}
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); };
$('mini').onclick = () => setView('rink'); $('brand').onclick = () => openPlan();
// 上の段(ロゴ・メニュー・時計・ボタン)が重ならないようにする。幅は、文字の大きさ・言葉・「オフライン」などの表示の有無で変わるので、
// 画面の幅の数字では決めずに実際のすき間を測り、足りなければ、大事でない物から順に小さくする(ft1〜ft8。中身は style.css)
const FT = 8, inkOf = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()).filter(r => r.width);
function fitTop() {
  const c = document.body.classList; for (let i = 1; i <= FT; i++) c.remove('ft' + i); if (c.contains('nodata')) return;
  const wide1 = innerWidth >= 900, need = wide1 ? 12 : 2, room = () => { const g = [inkOf('#top>*'), wide1 && getComputedStyle($('nav')).visibility !== 'hidden' ? inkOf('#nav button') : [], inkOf('#tools>*')].filter(x => x.length); return Math.min(...g[0].map(r => r.left), innerWidth - Math.max(...g.at(-1).map(r => r.right)), ...g.slice(1).map((x, i) => Math.min(...x.map(r => r.left)) - Math.max(...g[i].map(r => r.right)) - need)); };
  for (let i = 1; i <= FT && room() < 0; i++) c.add('ft' + i); navLine();
}
const navLine = () => { const b = $('nav').querySelector('.on'), m = $('navM'); if (b) { m.style.transform = `translateX(${b.offsetLeft}px)`; m.style.width = b.offsetWidth + 'px'; } };
addEventListener('resize', () => { if (!booted) return; fitTop(); navMark(); sizeRink(); marquee(); placeClock(); });
{ const o = new ResizeObserver(() => fitTop()); for (const x of ['top', 'nav', 'tools', 'clock']) o.observe($(x)); document.querySelectorAll('#top>*, #nav button, #tools>*').forEach(e => o.observe(e)); document.fonts?.ready.then(fitTop); }
new ResizeObserver(() => booted && sizeRink()).observe($('rink'));
// 知らせなどを置く高さ。下の操作が隠れているときは、下のメニューの上
// お知らせを出す高さ。下に並ぶボタン(流す・メニュー・順番のきめかた・黄色いボタン)を隠さない所にする
const dkSet = () => {
  const r = $('dock').getBoundingClientRect(), n = $('nav').getBoundingClientRect(); let y = r.height ? r.top : n.top > innerHeight / 2 ? n.top : innerHeight;
  for (const e of [$('how'), $('pBar'), document.querySelector('.atf')]) { const h = e?.getBoundingClientRect(); if (h?.height && h.top > innerHeight / 2) y = Math.min(y, h.top + 2); } document.body.style.setProperty('--dk', innerHeight - y + 'px');
};
for (const x of ['dock', 'nav', 'how']) new ResizeObserver(dkSet).observe($(x));
const libOpen = () => view === 'songs' || view === 'sk';
function applyLook() {
  const h = document.documentElement.dataset; h.mode = S.mode; h.fs = S.fs; h.den = S.den; h.tint = has() ? S.tint : 'ice'; placeClock();
  const c = $('clb'), i = c.querySelector('img'), l = logoImg(); c.hidden = !S.club.trim() && !l; i.hidden = !l; if (l) i.src = l; else i.removeAttribute('src'); c.querySelector('b').textContent = S.club.trim();
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = getComputedStyle(document.body).backgroundColor; });
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => applyLook());
const noData = () => !tracks.length && !skaters.length && !pls.some(p => p.ids.length);
// はじめの画面を出すか。曲もスケーターもなくても、出欠表だけを使っている人には出さない(go = 1:出欠表だけを使う 0:はじめの画面にもどした)
const helloOn = () => noData() && LS.get('go') !== '1' && (LS.get('go') === '0' || !attAny());
function renderAll() { document.body.classList.toggle('nodata', helloOn()); renderLibHead(); renderLib(); renderSk(); renderPl(); renderPrep(); renderStage(); renderRec(); navMark(); }
// お試し・契約の状態が変わったとき
function licUi() {
  const c = $('lic'), s = LIC.st; c.hidden = s === 'paid' && !LIC.late; c.className = 'lic ' + s; c.innerHTML = `<span>${s === 'trial' ? t('p.licTrial', {n: LIC.left}) : s === 'paid' ? t('p.licLate') : t('p.licEnd')}</span>`; document.body.classList.toggle('basic', !has()); $('hN').textContent = t('p.helloN', {n: PLAN.days}); $('hN').hidden = s !== 'trial';
  applyLook(); applyEq(); applyTrackGain(); uiSnd(); renderAll(); if (setL) renderSetBody();
}

/* ========== リンク(いま流れている人)==========
   枠はリンクのフェンス。曲が進むと線がフェンスに沿って伸び、1周すると終わる。氷の上には、その曲だけの軌跡が描かれていく */
function sizeRink() {
  const r = $('rink').getBoundingClientRect(); if (!r.width) return;
  const p = 5, w = r.width - p * 2, h = r.height - p * 2, R = Math.min(h * 0.32, w * 0.3, 150), cx = p + w / 2;
  const d = `M${cx} ${p}H${p + w - R}a${R} ${R} 0 0 1 ${R} ${R}V${p + h - R}a${R} ${R} 0 0 1 ${-R} ${R}H${p + R}a${R} ${R} 0 0 1 ${-R} ${-R}V${p + R}a${R} ${R} 0 0 1 ${R} ${-R}Z`;
  $('boards').setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); for (const id of ['bdT', 'bdP']) { $(id).setAttribute('d', d); $(id).setAttribute('pathLength', '1000'); }
  $('rink').style.setProperty('--rr', (R + p) + 'px'); fitTrace(); fitName(); placeClock();
}
function fitName() {
  const box = $('now'), n = box.querySelector('.nn'); box.style.zoom = '';
  if (n) { n.style.fontSize = ''; const max = parseFloat(getComputedStyle(n).fontSize), w = n.scrollWidth, cw = n.clientWidth; if (w > cw) n.style.fontSize = Math.max(16, Math.floor(max * cw / w)) + 'px'; }
  // 高さが足りないときは、全体を少しちぢめて、フェンスの線にかからないようにする
  const H = $('rink').clientHeight, k = [...box.children].map(x => x.getBoundingClientRect()).filter(r => r.height); if (!H || !k.length || document.body.classList.contains('big')) return;
  const need = Math.max(...k.map(r => r.bottom)) - Math.min(...k.map(r => r.top)), room = H - Math.max(26, H * .08); if (need > room) box.style.zoom = Math.max(.55, room / need).toFixed(3);
}
function entView(e, prog) {
  if (isSk(e)) { const s = skById(e.slice(2)), pk = skPick(s, prog), x = byId(pk.tid); return {s, name: s?.name || t('deletedSk'), club: s?.club || '', pg: pk.prog, song: x ? songName(x, s) : t('noSong'), tr: x}; }
  const x = byId(e); return {s: null, name: x ? x.title : t('deletedSong'), club: '', pg: null, song: x && x.cats.length ? catText(x) : '', tr: x};
}
// いまの人の FP と SP を並べ、押せばその人の曲だけ切り替わる
function duo(cur, v) {
  const s = isSk(cur.e) ? skById(cur.e.slice(2)) : null, F = s && byId(s.fp), P = s && byId(s.sp);
  if (!F || !P || gapT || cdT) return `<div class="nm">${pgTag(v.pg)}<em>${esc(v.song)}</em></div>`;
  return `<div class="duo" role="group" aria-label="${esc(t('a.duoT', {n: s.name}))}">${[['FP', F], ['SP', P]].map(([k, x]) => `<button class="${k}${v.pg === k ? ' on' : ''}" data-duo="${k}" aria-pressed="${v.pg === k}" title="${esc(t('a.duoT', {n: s.name}))}">${pgTag(k)}<em class="lb">${esc(songName(x, s))}</em></button>`).join('')}</div>`;
}
async function switchNow(pg) {
  const p = curP(); if (qi < 0) { if (!p?.ids.length) return; queue = p.ids.slice(); ctx = {type: 'pl', id: p.id}; if (shuffle) makeOrder(); await playAt(firstIdx(p), false, pg); }
  else { const on = isPlaying() || wantPlay; if (on) await new Promise(r => fadeOutThen(r)); await playAt(qi, on, pg); }
  const s = skById(queue[qi]?.slice(2)); if (s) toast(t('a.duoDone', {n: s.name, p: t(pg === 'FP' ? 'a.free' : 'a.short')}));
}
const nextBrk = up => { const p = pls.find(x => x.id === ctxPl()); return !shuffle && p && up[0] && !up[0].wrap ? brkBetween(p, qi, up[0].i)[0] : null; }; // つぎが休憩なら、それを返す
function renderStage() {
  const now = $('now'), after = $('after'), p = curP(); document.body.classList.toggle('idle', qi < 0 && !brk); setPP(); drawCues(); boardPost(); $('rink').classList.toggle('brk', !!brk);
  let up = upcoming(3), cur = null, lab = '', idle = false; const cp = ctx?.type === 'pl' ? pls.find(x => x.id === ctx.id) : null;
  const nx = (l, name, meta, cls = '') => `<div class="af ${cls}"><span class="al">${l}</span><div class="ab"><b>${name}</b><div class="am">${meta}</div></div></div>`, per = (u, l, cls) => { const w = entView(u.e, u.prog); return nx(l, esc(w.name), `${pgTag(w.pg)}<em>${esc(w.song)}</em>${u.wrap && ctx?.type === 'pl' ? `<span class="wr">${t('roundN', {n: u.round})}</span>` : ''}`, cls); };
  if (brk) { // 休憩・整氷・練習時間
    const b = brkNow(), q = pls.find(x => x.id === brk.pl), more = brk.list[brk.n + 1], e = q?.ids[brk.to]; $('rink').dataset.pg = ''; now.className = 'bk'; fitTrace();
    now.innerHTML = `<div class="ns"><b class="st">${t('p.brkOn')}</b></div><div class="nn">${esc(brkName(b))}</div><div class="nr"><b class="n" id="nRest"></b><span id="nRestL"></span></div><div class="bkb"><button class="q" data-a="b-">−1${t('p.minS')}</button><button class="q" data-a="b+">+1${t('p.minS')}</button></div>`;
    after.innerHTML = more ? nx(t('nextLabel'), esc(brkName(more)), `<em>${minTxt(more.min)}</em>`, 'a0') : e ? per({e, prog: q.prog || 'FP'}, t('nextLabel'), 'a0') : ''; uiTime(); fitName(); miniBar(brkName(b), null); return;
  }
  if (qi >= 0 && queue[qi] != null) cur = {e: queue[qi], prog: nowPg || cp?.prog || 'FP', round: cp?.round || 1, i: qi, pl: cp};
  else if (p?.ids.length) { const f = firstIdx(p); cur = {e: p.ids[f], prog: p.prog || 'FP', round: p.round || 1, i: f, pl: p}; idle = true; up = p.ids.slice(f + 1).filter(e => !isRest(p.id, e)).slice(0, 2).map(e => ({e, prog: p.prog || 'FP', round: p.round || 1})); }
  if (!cur) {
    now.className = 'first'; after.innerHTML = ''; $('rink').dataset.pg = ''; $('etch').innerHTML = ''; tNow = null; miniBar('', null);
    now.innerHTML = `<h1>${t('p.noOrdT')}</h1><p>${t('p.noOrdD')}</p><button class="go big" data-a="prep">${ic('prep')}${t('p.toPrep')}</button>`; fitName(); return;
  }
  const nb = gapT ? null : idle ? null : nextBrk(up); if (gapT && up.length) { const n = up.shift(); cur = {...n, pl: cp}; lab = t('nextSoon'); } // 曲間のあいだは、次に流れる人をリンクに上げておく
  const v = entView(cur.e, cur.prog), n = cur.pl ? cycleEnd(cur.pl) : queue.length, cv = cdT ? cdLeft : schNear(), call = evOn() && evCall && !isPlaying() && !gapT && au.currentTime <= trS(v.tr) + 0.5, note = plusOf(v.s).note;
  if (!lab) lab = cv ? t('a.starting') : call ? t('p.evCall') : idle || (au.paused && au.currentTime <= trS(v.tr) + 0.5) ? t('a.ready') : au.paused ? t('a.paused') : t('a.playing');
  $('rink').dataset.pg = v.pg || ''; $('stage').classList.toggle('solo', !S.nextBig); now.className = (cv ? 'cd ' : '') + (call ? 'call' : '');
  now.innerHTML = `<div class="ns"><b class="st">${lab}</b>${cur.pl ? `<span>${t('roundN', {n: cur.round})}</span>` : ''}<span>${t('a.posOf', {n: cur.i + 1, m: n})}</span>${v.club ? `<span class="cb0">${esc(v.club)}</span>` : ''}${tempo !== 1 ? `<button class="tp" data-a="cue">${ic('gauge')}${Math.round(tempo * 100)}%</button>` : ''}${loopR ? `<button class="tp" data-a="cue">${ic('loop')}${t('p.looping')}</button>` : ''}</div>
    ${cv ? `<div class="cdn n" role="status">${cv}</div>` : ''}<div class="nn">${esc(v.name)}</div>${duo(cur, v)}
    <div class="nr"><b class="n" id="nRest"></b><span id="nRestL"></span></div>${call ? `<button class="q" data-a="recall">${ic('horn')}${t('p.evAgain')}</button>` : note && has() ? `<p class="nt">${esc(note)}</p>` : ''}`;
  const L2 = nb ? [nx(t('nextLabel'), esc(brkName(nb)), `<em>${minTxt(nb.min)}</em>`, 'a0'), ...up.slice(0, 1).map(u => per(u, t('a.then'), 'a1'))] : up.slice(0, 2).map((u, k) => per(u, k ? t('a.then') : t('nextLabel'), 'a' + k));
  after.innerHTML = !S.nextBig ? '' : L2.length ? L2.join('') : `<div class="af a0"><span class="al">${t('nextLabel')}</span><div class="ab"><b class="dim">${t('a.lastOne')}</b></div></div>`;
  fitTrace(); uiTime(); fitName(); miniBar(v.name, v.pg, v.s); marquee();
}
function miniBar(n, pg, s) { $('mini').innerHTML = n ? `${s ? avatar(s) : ''}<b>${esc(n)}</b>${pgTag(pg)}<span class="n" id="miT"></span>` : `<b class="dim">${t('p.miniNone')}</b>`; }
const updNextBar = () => renderStage();
$('now').onclick = e => {
  const d = e.target.closest('[data-duo]'); if (d) { if (!d.classList.contains('on')) withConfirm(d, () => switchNow(d.dataset.duo)); return; }
  const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'prep') setView('prep'); if (a === 'b-') brkAdd(-60); if (a === 'b+') brkAdd(60); if (a === 'cue') openCue(); if (a === 'recall') { evCall = Date.now(); const s = skById(queue[qi]?.slice(2)); if (s) callSkater(s, nowPg, qi + 1); }
};
function updateNp() {
  const e = qi >= 0 ? queue[qi] : null; if (e != null) { const v = entView(e, nowPg || progOf(ctxPl())); document.title = `${v.name}${v.pg ? ' ' + v.pg : ''} - ${t('appName')}`; } else document.title = t('appName');
  if (isPlaying()) evCall = 0; renderStage();
}

/* 進み具合(再生中は1秒に数回よばれるので軽く) */
let seeking = false, lastP = 0;
function uiTime() {
  const tr = byId(nowTid()), s0 = trS(tr), end = curEndAt(), cur = au.currentTime || 0, live = !!curUrl && !gapT && !brk, bn = brkNow();
  const prog = bn ? 1 - brkLeft() / (bn.min * 60) : live && end > s0 ? Math.max(0, Math.min(1, (cur - s0) / (end - s0))) : 0, b = $('bdP');
  b.classList.toggle('jump', Math.abs(prog - lastP) > 0.03); lastP = prog; b.style.strokeDasharray = `${Math.max(0, prog) * 1000} 1000`; b.style.opacity = prog > 0.001 ? 1 : 0; $('ordList').querySelector('.oi.now')?.style.setProperty('--p', prog * 100 + '%');
  if (!seeking) { $('tCur').textContent = fmt(brk ? 0 : cur); $('seek').value = brk || !au.duration ? 0 : cur / au.duration * 1000; fill($('seek')); drawWv(); }
  $('tDur').textContent = fmt(brk ? 0 : au.duration || byId(nowTid())?.dur || byId(resolve(curP()?.ids[0] || '', curPl))?.dur || 0);
  const r = $('nRest'), m = $('miT'), L0 = $('nRestL'); let a = '', l = '';
  if (bn) { a = hms(brkLeft()); l = t('a.left'); }
  else if (gapT) { a = Math.max(0, Math.ceil((gapEnd - Date.now()) / 1000)); l = t('a.secTo'); }
  else if ($('now').classList.contains('call')) { a = Math.ceil(evLeft()); l = t('p.evSec'); $('now').classList.toggle('over', evLeft() <= 0); }
  else if (live && qi >= 0) { const el = S.tm === 'el'; a = fmt(Math.max(0, el ? cur - s0 : (end - cur) / tempo)); l = t(el ? 'opt.tm.el' : 'a.left'); }
  else { const p = curP(); a = p?.ids.length ? fmt(entryDur(p.ids[firstIdx(p)], p.id)) : ''; l = t('a.length'); }
  if (r) { r.textContent = a; L0.textContent = l; } if (m) m.textContent = qi >= 0 || bn ? a : ''; drawTrace();
}
setInterval(() => { if (gapT || evCall && !isPlaying()) uiTime(); }, 250);
/* 曲の波形。流し終えた所は明るく、流さない所(無音カット・曲切りの先)はごく薄く描く */
let wvV = null, wvId = null, wvAt = 0, wvKey = '';
window.uiWave = again => { const id = nowTid(), v = S.wvs === 'line' ? null : waveOf(id); if (!again && id === wvId && !!v === !!wvV) return; wvId = id; wvV = v; wvKey = ''; $('wvB').classList.toggle('has', !!v); if (v) { wvAt = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : performance.now(); (function grow() { drawWv(); if (performance.now() - wvAt < 460) requestAnimationFrame(grow); })(); } };
// 波形を描く。a0〜a1 が流す範囲、at が今の位置(どれも左からの長さ)、k は現れるときの進み(0〜1)
function paintWave(g, v, W, H, style, at, a0, a1, k, cols = ['#fff', '#ffffff59', '#ffffff21']) {
  const m = H / 2, L = v.length, lv = (i, n) => { const p = Math.floor(i / n * L), q = Math.max(p + 1, Math.floor((i + 1) / n * L)); let x = 0; for (let j = p; j < q && j < L; j++) x = Math.max(x, v[j]); return x; }, ez = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, k * 1.9 - u * 0.9)), 3);
  if (style === 'soft') { // 1本のなめらかな帯
    const n = Math.max(8, Math.floor(W / 7)), h = []; for (let i = 0; i <= n; i++) h.push(lv(Math.min(i, n - 1), n)); const s = h.map((x, i) => (h[Math.max(0, i - 1)] + 2 * x + h[Math.min(n, i + 1)]) / 4), y = i => Math.max(0.8, s[i] * (m - 1) * ez(i / n)), P = new Path2D(); P.moveTo(0, m - y(0));
    for (let i = 0; i < n; i++) P.quadraticCurveTo(i / n * W, m - y(i), (i + 0.5) / n * W, m - (y(i) + y(i + 1)) / 2); P.lineTo(W, m - y(n)); P.lineTo(W, m + y(n)); for (let i = n; i > 0; i--) P.quadraticCurveTo(i / n * W, m + y(i), (i - 0.5) / n * W, m + (y(i) + y(i - 1)) / 2); P.lineTo(0, m + y(0)); P.closePath();
    for (const [x0, x1, c] of [[0, a0, 2], [a0, Math.max(a0, Math.min(at, a1)), 0], [Math.max(a0, Math.min(at, a1)), a1, 1], [a1, W, 2]]) if (x1 > x0) { g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, H); g.clip(); g.fillStyle = cols[c]; g.fill(P); g.restore(); } return;
  }
  const P = W < 260 ? 3 : 4, n = Math.floor(W / P), S3 = [new Path2D(), new Path2D(), new Path2D()]; g.lineWidth = P / 2; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = i * P + P / 2, h = Math.max(0.6, lv(i, n) * (m - 1.5) * ez(i / n)), l = S3[x < a0 || x > a1 ? 2 : x <= at ? 0 : 1]; l.moveTo(x, m - h); l.lineTo(x, m + h); }
  for (const c of [1, 2, 0]) { g.strokeStyle = cols[c]; g.stroke(S3[c]); }
}
function drawWv() {
  if (!wvV) return; const cv = $('wv'), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  const dpr = devicePixelRatio || 1, tr = byId(wvId), full = au.duration || tr?.dur || 0, at = $('seek').value / 1000 * W, a0 = full ? trS(tr) / full * W : 0, a1 = full && nowTid() === wvId ? curEndAt() / full * W : W, k = Math.min(1, (performance.now() - wvAt) / 420), ink = (getComputedStyle(cv).color.match(/\d+/g) || [0, 0, 0]).slice(0, 3), key = [W, H, dpr, Math.round(at * dpr), a0 | 0, a1 | 0, k, S.wvs, ink].join();
  if (key === wvKey) return; wvKey = key; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); paintWave(g, wvV, W, H, S.wvs, at, a0, a1, k, [1, .34, .13].map(x => `rgba(${ink},${x})`));
}
new ResizeObserver(() => { wvKey = ''; drawWv(); }).observe($('wv'));
function curEndAt() { // 今の曲がどこで終わるか(秒)
  const tr = byId(nowTid()); if (!tr) return au.duration || 0;
  const full = au.duration || tr.dur || 0; let end = full - trE(tr); if (limit) end = Math.min(end, trS(tr) + limit); return end;
}

/* ========== 下の操作 ========== */
function setPP() {
  const on = !!cdT || !au.paused, b = $('bPP'), p = curP(), can = !!brk || qi >= 0 || !!p?.ids.length, mid = qi >= 0 && au.currentTime > trS(byId(nowTid())) + 0.5;
  b.innerHTML = `${ic(on ? 'pause' : 'play')}<span class="lb">${cdT ? t('prac.cancelCd') : on ? t('prac.pause') : brk ? t('p.brkGo') : mid ? t('p.resume') : t('p.play')}</span>`;
  b.classList.toggle('wait', !on && can && !brk); b.setAttribute('aria-label', t('playPause')); document.body.classList.toggle('playing', on);
  const u = brk ? null : upcoming(1)[0], bk = u && nextBrk([u]), nm = brk ? (brk.list[brk.n + 1] ? brkName(brk.list[brk.n + 1]) : entName(pls.find(x => x.id === brk.pl)?.ids[brk.to] || '')) : bk ? brkName(bk) : u ? entName(u.e) : ''; $('nxN').textContent = nm;
}
const withConfirm = (btn, fn) => { if (pracOn) tapConfirm(btn, () => { snap(); fn(); }); else fn(); };
$('bPP').onclick = () => { evCall = 0; if (isPlaying() || cdT || !brk) toggle(); else withConfirm($('bPP'), toggle); renderStage(); };
$('bNext').onclick = () => withConfirm($('bNext'), goNext);
$('bPrev').onclick = () => withConfirm($('bPrev'), goPrevSk);
$('bStop').onclick = () => { emergencyStop(); renderStage(); };
$('bAgain').onclick = () => withConfirm($('bAgain'), goAgain); $('bBack10').onclick = back10; $('bCue').onclick = () => openCue();
// 「まえの人」は、名前のとおり必ず1人前へ(曲の頭に戻すのは「もう1回」)
function goPrevSk() { if (brk) return prev(); if (qi < 0) return; const tr = byId(nowTid()); const go = () => { if (au.currentTime > trS(tr) + 3) au.currentTime = trS(tr); prev(); }; logOp(t('op.prev')); isPlaying() ? fadeOutThen(go) : go(); }
au.addEventListener('emptied', () => setPP());
au.addEventListener('playing', () => { evCall = 0; const l = S.snd === 'os' && au.currentTime < trS(byId(nowTid())) + 1 && $('bSnd').querySelector('.oslogo'); if (l) { l.classList.remove('run'); void l.getBoundingClientRect(); l.classList.add('run'); } renderStage(); });
au.addEventListener('loadedmetadata', () => { drawCues(); uiTime(); });
$('seek').oninput = () => { seeking = true; fill($('seek')); drawWv(); $('tCur').textContent = fmt($('seek').value / 1000 * (au.duration || 0)); };
$('seek').onchange = () => { seeking = false; if (loopR) setLoop(null); seekTo($('seek').value / 1000 * (au.duration || 0)); };
$('cues').onclick = e => { const b = e.target.closest('[data-cue]'), tr = byId(nowTid()); if (b && tr) playCue(cuesOf(tr)[+b.dataset.cue]); };
$('vol').oninput = () => setVol(+$('vol').value);
function uiVol() { $('vol').value = volume; fill($('vol')); }
$('pwGo').onclick = resumeFromWarn; $('pwX').onclick = hidePlayWarn;
function uiGaps() { $('bTune').classList.toggle('set', !!limit || shuffle || repeat === 2); }
const stepper = (k, v) => `<span class="stp"><button data-s="${k}-" aria-label="−">−</button><b>${v}</b><button data-s="${k}+" aria-label="＋">+</button></span>`;
function openTune(a) { // 流し方
  const sw = (k, on, l) => `<button class="sw${on ? ' on' : ''}" data-s="${k}" role="switch" aria-checked="${on}" aria-label="${esc(l)}"><i></i></button>`, row = (l, d, c) => `<div class="tr"><span>${l}${d ? `<small>${d}</small>` : ''}</span>${c}</div>`;
  const body = () => `<h3>${t('p.tuneT')}</h3>` + row(t('p.tNext'), t('p.tNextD'), sw('an', S.autoNext, t('p.tNext'))) + row(t('gap'), t('gapT'), stepper('g', secTxt(gap))) + row(t('p.tRound'), t('p.tRoundD'), sw('ro', repeat === 1, t('p.tRound'))) + row(t('p.tLimit'), t('a.limitD'), stepper('l', limTxt(limit))) + row(t('p.tOne'), '', sw('r1', repeat === 2, t('p.tOne'))) + row(t('shuffle'), '', sw('sh', shuffle, t('shuffle'))) + `<button class="tx" data-s="more">${t('p.tMore')}</button>`;
  openPop(a, body(), p => {
    p.onclick = e => {
      const s = e.target.closest('button')?.dataset.s; if (!s) return;
      if (s === 'an') { S.autoNext = !S.autoNext; saveS(); } if (s === 'g-') setGap(gap - 0.5); if (s === 'g+') setGap(gap + 0.5); if (s === 'l-') stepLimit(-1); if (s === 'l+') stepLimit(1); if (s === 'ro') setRepeat(repeat === 1 ? 0 : 1); if (s === 'r1') setRepeat(repeat === 2 ? 0 : 2); if (s === 'sh') setShuffle(!shuffle);
      if (s === 'more') { closePop(); return openSettings('play'); } renderPl(); p.innerHTML = body();
    };
  }, 'tunep');
}
$('bTune').onclick = () => openTune($('bTune'));
$('bMore').onclick = () => openMenu($('bMore'), [{ic: 'flag', label: t('p.cueT'), sub: t('p.cueS'), run: openCue}, {ic: 'tune', label: t('p.tuneT'), sub: `${t('gap')} ${secTxt(gap)}`, run: () => openTune($('bMore'))}, {ic: 'eq', label: t('a.sndT'), sub: S.snd === 'os' ? OS_NAME[S.osMd] : t(S.snd === 'eq' ? 'a.sndEq' : 'a.sndOff'), run: () => openSettings('sound')}, '-', {ic: 'board', label: t('p.bd'), sub: t('p.bdHereD'), run: () => need('board') && bigOn(true)}, {ic: 'timer', label: t('a.schT'), run: openSched}]);
$('bGo').onclick = () => { if (!curP()?.ids.length) return toast(t('a.needOrder'), 3500); setView('rink'); };
$('bBoard').onclick = () => openBoard($('bBoard')); $('bigX').onclick = () => bigOn(false); $('lic').onclick = () => openPlan();

/* ========== 「おとばこ」「おとばこα」と行き来したとき ========== */
const shareNote = () => hasOrig() ? '\n\n' + t('a.sharedDel') : '';
function afterSync() { dropUndo(); for (const [set, get] of [[sel, byId], [skSel, skById]]) for (const x of [...set]) if (!get(x)) set.delete(x); pruneQueue(); if (qi >= 0 && curUrl && au.paused && !gapT && !brk && !wantPlay && au.currentTime < 1) playAt(qi, false); renderAll(); updateNp(); storage(); }
// 読み直しの最中なら待つ。並びが変わっていたら、番号がずれるのでその操作はやめて知らせる
async function changedNow() { if (syncP && await syncP) { toast(t('a.synced'), 3500); return true; } return false; }
const syncSoon = () => { if (document.hidden) return; if (booted) attSync(); if (!dg) syncShared().then(c => { if (c) toast(t('a.synced'), 3500); }); };
addEventListener('focus', syncSoon); document.addEventListener('visibilitychange', syncSoon);

/* ========== 順番 ========== */
async function newPl(name) { const p = {id: uid(), name, ids: [], prog: 'FP', round: 1, cycle: 0}; pls.push(p); await put('playlists', p); await selectPl(p.id); return p; }
async function selectPl(id) { curPl = id; pickOff(); undoBtn(); await put('kv', curPl, 'curPl'); renderPl(); renderPrep(); renderStage(); }
async function setProg(pg) {
  const p = curP(); if (!p || p.prog === pg) return; const here = ctxPl() === p.id && qi >= 0, busy = isPlaying() || wantPlay || !!gapT || !!brk;
  await patchPl(p, {prog: pg}); logOp(t('op.prog', {p: pg}));
  if (here && !busy && isSk(queue[qi])) await playAt(qi, false); // 止まっているときは、いまの人の曲もその場で入れ替える
  renderPl(); renderPrep(); updateNp(); toast(t(here && busy && !gapT ? 'a.progNext' : 'a.progAll', {p: t(pg === 'FP' ? 'a.free' : 'a.short')}));
}
async function nextRound(p) { await patchPl(p, {round: (p.round || 1) + 1, prog: (p.prog || 'FP') === 'FP' ? 'SP' : 'FP'}); logOp(t('op.round', {n: p.round, p: p.prog})); toast(t('roundNext', {n: p.round, p: p.prog}), 3500); }
async function setCycle(n) {
  const p = curP(); if (!p) return; p.cycle = n >= p.ids.length || n <= 0 ? 0 : n; await put('playlists', p);
  if (shuffle && ctxPl() === p.id) makeOrder(); renderPl(); renderStage(); toast(p.cycle ? t('cycleSet', {n: p.cycle}) : t('cycleAll'));
}
const entryDur = (e, plId) => effDur(tLen(byId(resolve(e, plId))));
/* いまから何秒後に始まるか。休憩・整氷もはさんで数える。{at:[秒|null], ends, bat:{休憩:秒}, end:秒, total:秒, playing, ce} */
function plan(p) {
  const ce = cycleEnd(p), playing = ctxPl() === p.id && (qi >= 0 || !!brk) && !shuffle, at = [], cum = [], ends = [], bat = {}, off = p.ids.map(e => isRest(p.id, e)); let c = 0, total = 0, any = false;
  const wait = evOn() || p.plus?.ev && has() ? 30 : 0; // 試合では、1人ずつ位置につく時間もみる
  p.ids.forEach((e, i) => { c += brkSec(p, i); if (!off[i]) { c += entryDur(e, p.id) + (any ? gap : 0) + wait; any = true; } cum.push(c); if (i < ce) total = c; });
  let x = 0, from = 0, skipB = false;
  if (playing) {
    if (brk && brk.pl === p.id) { x = brkLeft(); for (let k = brk.n + 1; k < brk.list.length; k++) { bat[brk.list[k].id] = x; x += brk.list[k].min * 60; } from = brk.to; skipB = true; }
    else { x = gapT ? Math.max(0, (gapEnd - Date.now()) / 1000) : Math.max(0, curEndAt() - (au.currentTime || 0)) / tempo + gap; from = qi + 1; ends[qi] = gapT ? 0 : x - gap; }
    for (let i = 0; i < from; i++) at.push(null);
  }
  let end = playing && !brk ? Math.max(0, x - gap) : 0;
  for (let i = from; i < p.ids.length; i++) {
    if (!(skipB && i === from)) for (const b of brkAt(p, i)) { bat[b.id] = x; x += b.min * 60; }
    if (off[i]) { at.push(null); continue; } x += wait; at.push(x); x += entryDur(p.ids[i], p.id); ends[i] = x; if (i < ce) end = x; x += gap;
  }
  return {at, cum, end, ends, bat, total, playing, ce};
}
let lastNow = '', lastProg = '', lastCut = -2;
// この巡で流すプログラム。全員の曲が一度に入れ替わる
function progSw(p, prog) {
  const sk = (p?.ids || []).filter(isSk).map(e => skById(e.slice(2))).filter(Boolean), box = $('progSeg'); box.dataset.on = prog;
  for (const b of box.querySelectorAll('button')) { const k = b.dataset.p, on = k === prog; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('small').textContent = sk.length ? t('a.nReg', {n: sk.filter(s => byId(s[k.toLowerCase()])).length, m: sk.length}) : ''; }
  const key = (p?.id || '') + prog; if (lastProg && lastProg !== key && lastProg.slice(0, -2) === p?.id) { const l = $('ordList'); l.classList.remove('flip'); void l.offsetWidth; l.classList.add('flip'); setTimeout(() => l.classList.remove('flip'), 900); } lastProg = key;
}
// 一覧の行。人と休憩を、出る順に並べたもの
const rowsOf = p => { const a = []; for (let i = 0; i <= p.ids.length; i++) { for (const b of brkAt(p, i)) a.push({k: 'b', b, i}); if (i < p.ids.length) a.push({k: 'e', e: p.ids[i], i}); } return a; };
function renderPl() {
  if (dg?.on) return; const p = curP(), list = $('ordList'), none = !p?.ids.length, prog = p?.prog || 'FP';
  $('plName').querySelector('b').textContent = p ? p.name : t('a.noPlName'); progSw(p, prog); $('rndRow').hidden = none; $('bPick').hidden = none || locked() || pickMode; $('bGo').disabled = none; $('bGo').classList.toggle('go', !none && !isPlaying());
  $('rndN').textContent = none ? '' : t('roundN', {n: p.round || 1}); for (const i of [...plSelSet]) if (!p || i >= p.ids.length) plSelSet.delete(i); if (none || locked()) pickMode = false; $('order').classList.toggle('picking', pickMode);
  if (none) { list.innerHTML = `<div class="empty">${ic('list')}<p>${t(view === 'prep' ? 'p.emptyOrd' : 'p.emptyOrd2')}</p>${view === 'prep' ? '' : `<button class="q" data-gp>${ic('prep')}${t('p.toPrep')}</button>`}</div>`; $('cSum').textContent = ''; $('bTill').innerHTML = ''; ordBar(); prTimes(null); return; }
  const ce = cycleEnd(p), playing = ctxPl() === p.id ? qi : -1, bn = brk?.pl === p.id ? brkNow().id : null, top = list.scrollTop, pl = plan(p), tp = tillPlan(p, pl); lastCut = tp ? tp.cut : -1;
  list.innerHTML = rowsOf(p).map((r, k) => {
    if (r.k === 'b') return `<div class="oi br${bn === r.b.id ? ' now' : ''}${playing >= r.i ? ' done' : ''}" style="--n:${Math.min(k, 14)}" data-r="${k}" data-b="${r.b.id}" role="button" tabindex="0"><span class="ox"><b class="n" data-bat></b></span><span class="om"><span class="ot">${ic(BRK[r.b.k]?.[0] || 'timer')}${esc(brkName(r.b))}</span></span><small class="ol n">${minTxt(r.b.min)}</small>${locked() ? '' : `<span class="gr" title="${t('dragTitle')}">${ic('grip')}</span>`}</div>`;
    const i = r.i, e = r.e, rest = isRest(p.id, e), now = i === playing && !bn, v = entView(e, now && nowPg ? nowPg : prog), lack = isSk(e) && v.tr && v.pg !== prog && !byId(v.s?.[prog.toLowerCase()]), done = playing >= 0 && !shuffle && (i < playing || bn && i <= playing);
    return `${i === ce && ce < p.ids.length ? `<div class="cyc"><span>${t('a.cycLine', {n: ce})}</span><button data-cyc>${t('a.cycOff')}</button></div>` : ''}${i === lastCut ? `<div class="cut"><b class="n">${clock(new Date(tp.end))}</b><span>${t('p.cut')}</span></div>` : ''}<div class="oi${now ? ' now' : ''}${done ? ' done' : ''}${i >= ce ? ' offc' : ''}${lastCut >= 0 && i >= lastCut ? ' over' : ''}${plSelSet.has(i) ? ' sel' : ''}${v.tr ? '' : ' bad'}${rest ? ' rest' : ''}" style="--n:${Math.min(k, 14)};--c:${v.s ? colOf(v.s) : 'var(--sub)'}" data-r="${k}" data-i="${i}" role="button" aria-pressed="${plSelSet.has(i)}" tabindex="0">
      <span class="ox"><i class="cb">${ic('check')}</i>${now ? `<b class="pi">${ic(au.paused ? 'pause' : 'play')}</b>` : done ? `<b class="pi">${ic('check')}</b>` : '<b class="n" data-at></b>'}<small class="n">${t('a.nth', {n: `<i class="num">${i + 1}</i>`})}</small></span>
      <span class="om"><span class="ot">${esc(v.name)}${clubTag(v.club)}</span><span class="os">${pgTag(v.pg)}<em>${esc(v.tr || !isSk(e) ? v.song : t('noSongReg'))}</em>${lack ? `<span class="lack">${t('a.lack', {p: prog})}</span>` : ''}</span></span>
      ${rest ? `<button class="rs is" data-rest="${i}" title="${t('a.restOff')}"><span class="lb">${t('a.rest1')}</span>${ic('x')}</button>` : locked() ? (done ? '' : `<button class="rs" data-rest="${i}" title="${t('a.restT')}"><span class="lb">${t('a.restS')}</span></button>`) : `<small class="ol n">${v.tr ? fmt(entryDur(e, p.id)) : '—'}</small>`}${locked() ? '' : `<span class="gr" title="${t('dragTitle')}">${ic('grip')}</span>`}</div>`;
  }).join('') + (view === 'prep' && !locked() && has() ? `<button class="addb" data-addb>${ic('ice')}${t('p.brkAddB')}</button>` : '');
  list.scrollTop = top; const nk = p.id + playing + (bn || ''); if (nk !== lastNow && list.clientHeight) { lastNow = nk; const r = list.querySelector('.oi.now'); if (r) list.scrollTop = Math.max(0, r.offsetTop - r.offsetHeight * 1.15); } // 次の人に変わったら、その行が見えるところまで送る
  renderCalc(pl); ordBar(); marquee();
}
function renderCalc(pl0) {
  const p = curP(); if (!p || !p.ids.length) { $('cSum').textContent = ''; prTimes(null); return; }
  const pl = pl0?.at ? pl0 : plan(p), nowMs = Date.now(), hm = s => clock(new Date(nowMs + s * 1000)), sh = shuffle && ctxPl() === p.id, tp = tillPlan(p, pl); if (!pl0?.at && (tp ? tp.cut : -1) !== lastCut && !dg?.on) return renderPl();
  document.querySelectorAll('#ordList .oi').forEach(r => { const b = r.querySelector('[data-at],[data-bat]'); if (!b) return; if (r.dataset.b) { const s = pl.bat[r.dataset.b]; b.textContent = sh || s == null ? '' : hm(s); return; } const i = +r.dataset.i; b.textContent = sh ? '' : S.rowTime === 'cum' ? fmt(pl.cum[i]) : pl.at[i] == null || i >= pl.ce ? '' : hm(pl.at[i]); });
  const one = plSelSet.size === 1 ? [...plSelSet][0] : -1, n = p.ids.slice(0, pl.ce).filter((e, i) => !isRest(p.id, e) && (!pl.playing || i > qi || brk)).length;
  $('cSum').innerHTML = sh ? t('shuffling') : one >= 0 && pl.ends[one] != null ? `${t('a.toN', {n: one + 1})} <b class="n">${hmTxt(pl.ends[one])}</b><b class="n end">${hm(pl.ends[one])}</b>${t('a.ends')}` : `${pl.playing ? t('p.nLeft', {n}) : t('a.nPeople', {n})} <b class="n">${hmTxt(pl.playing ? pl.end : pl.total)}</b><b class="n end">${hm(pl.end)}</b>${t('a.ends')}`;
  $('bTill').className = tp ? tp.cut >= 0 ? 'till over' : 'till ok' : 'till'; $('bTill').innerHTML = `${ic('timer')}<span>${!tp ? t('p.till') : tp.cut >= 0 ? t('p.tillCut', {h: clock(new Date(tp.end)), n: p.ids.slice(tp.cut, pl.ce).filter(e => !isRest(p.id, e)).length}) : tp.rounds > 0 && !pl.playing ? t(tp.rest ? 'p.tillR' : 'p.tillR0', {h: clock(new Date(tp.end)), r: tp.rounds, n: tp.rest}) : t('p.tillOk', {h: clock(new Date(tp.end))})}</span>`;
  prTimes(pl);
}
$('bTill').onclick = () => { if (!guard()) openTill($('bTill')); };

/* 順番の変更はすべてここを通す(いま流している人を見失わない・元に戻せる) */
const undoS = [];
const undoBtn = () => { $('bUndo').disabled = !undoS.some(u => u.id === curPl) || locked(); };
/* items:[{e, from}] from=-1 は新しく入れたもの。o.brk=休憩の並び、o.brkPos=休憩は場所を変えない、どちらも無ければ「その人の前」にくっついて動く */
async function setOrder(p, items, o = {}) {
  const here = ctx?.type === 'pl' && ctx.id === p.id && qi >= 0, map = items.map(x => x.from), raw = p.plus?.brk || [], n0 = p.ids.length;
  const nb = o.brk || (o.brkPos ? raw.map(b => ({...b, at: Math.min(b.at, items.length)})) : raw.map(b => { for (let a = b.at; a < n0; a++) { const k = map.indexOf(a); if (k >= 0) return {...b, at: k}; } return {...b, at: items.length}; }));
  const lost = here && !map.includes(qi); if (lost && (isPlaying() || wantPlay || gapT || brk)) { toast(t('a.nowKeep')); return false; }
  if (brk?.pl === p.id) { const k = map.indexOf(brk.to); if (k >= 0) brk.to = k; else { toast(t('p.brkKeep')); return false; } }
  const before = lost ? map.filter(f => f >= 0 && f < qi).length : 0;
  if (!o.undo) { undoS.push({id: p.id, ids: p.ids.slice(), cycle: p.cycle || 0, map: map.slice(), brk: raw}); if (undoS.length > 40) undoS.shift(); }
  p.ids = items.map(x => x.e); if (raw.length || nb.length) { p.plus = {...p.plus, brk: nb.length ? nb : undefined}; if (!nb.length) delete p.plus.brk; }
  if (lost) queue = p.ids.slice(); else remapQueue(p, map); if (o.cycle != null) p.cycle = o.cycle; if (!p.cycle || p.cycle >= p.ids.length) p.cycle = 0;
  await put('playlists', p); if (lost) { if (queue.length) playAt(Math.min(before, queue.length - 1), false); else { qi = -1; clearSrc(); } }
  renderPl(); renderPrep(); updateNp(); undoBtn(); return true;
}
const asItems = p => p.ids.map((e, i) => ({e, from: i}));
// 並べ替えた行(人と休憩)から、順番と休憩の場所を作り直す
function setRows(p, rows, o = {}) { const items = [], bk = []; for (const r of rows) r.k === 'e' ? items.push({e: r.e, from: r.i ?? -1}) : bk.push({...r.b, at: items.length}); return setOrder(p, items, {...o, brk: bk}); }
async function undoOrder() {
  if (guard()) return; let k = undoS.length - 1; while (k >= 0 && undoS[k].id !== curPl) k--; if (k < 0) return; const u = undoS[k], p = curP(), alive = e => isSk(e) ? skById(e.slice(2)) : byId(e);
  const items = u.ids.map((e, i) => ({e, from: u.map.indexOf(i)})).filter(x => alive(x.e)); pickOff(); if (await setOrder(p, items, {undo: true, cycle: u.cycle, brk: u.brk || []})) { undoS.splice(k, 1); undoBtn(); toast(t('a.undone')); }
}
$('bUndo').onclick = undoOrder; const undoAct = () => ({label: t('a.undo'), run: undoOrder});
const flash = (a, b) => { const rows = $('ordList').querySelectorAll('.oi'); for (let i = a; i < b; i++) rows[i]?.classList.add('flash'); rows[b - 1]?.scrollIntoView({block: 'nearest'}); };
// 順番に入れる。gap=一覧のすき間の番号(無ければ最後)
async function addEntries(entries, label, gap0) {
  if (!entries.length || guard()) return; await syncP; const p = curP() || await newPl(t('p.plNew', {d: new Date().toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric'})})), rows = rowsOf(p), at = Math.min(gap0 ?? rows.length, rows.length), pos = rows.slice(0, at).filter(r => r.k === 'e').length;
  rows.splice(at, 0, ...entries.map(e => ({k: 'e', e, i: -1}))); const cyc = p.cycle && pos < p.cycle ? p.cycle + entries.length : p.cycle || 0; if (!(await setRows(p, rows, {cycle: cyc}))) return;
  flash(at, at + entries.length); if (view !== 'prep' || entries.length > 1 || gap0 != null) toast(entries.length > 1 ? t('a.addedMany', {n: entries.length, a: pos + 1, b: pos + entries.length}) : t('a.added', {x: label, n: pos + 1}), 2600, undoAct());
}
let quiet = false; // 続けて動かすときは、選んだままにして知らせない
async function moveR(rs, to) { // rs:動かす行、to:入れたいすき間(どちらも一覧の行の番号)
  if (guard() || await changedNow()) return; const p = curP(); if (!p) return; const all = rowsOf(p); rs = [...rs].sort((a, b) => a - b); const set = new Set(rs), head = all.slice(0, to).filter((_, k) => !set.has(k)), mv = rs.map(k => all[k]), tail = all.filter((_, k) => k >= to && !set.has(k)), rows = [...head, ...mv, ...tail]; if (rows.every((r, k) => r === all[k])) return;
  const had = new Set(plSelSet), ord = rows.filter(r => r.k === 'e').map(r => r.i); if (!(await setRows(p, rows))) return; plSelSet.clear(); if (pickMode) ord.forEach((i, k) => { if (had.has(i)) plSelSet.add(k); }); renderPl();
  if (quiet) return; flash(head.length, head.length + mv.length); const a = mv.find(r => r.k === 'e'), b = a ? ord.indexOf(a.i) + 1 : 0; toast(a ? mv.length > 1 ? t('a.movedMany', {n: mv.length, b}) : t('moved', {a: a.i + 1, b}) : t('p.brkMoved'), 2400, undoAct());
}
const rOf = i => rowsOf(curP()).findIndex(r => r.k === 'e' && r.i === i), rAfter = i => i < 0 ? 0 : rOf(i) + 1;
async function removeRows(idx) {
  if (guard() || await changedNow()) return; const p = curP(); if (!p) return; const set = new Set(idx), items = asItems(p).filter(x => !set.has(x.from)), cut = p.cycle ? [...set].filter(i => i < p.cycle).length : 0;
  if (!(await setOrder(p, items, {cycle: p.cycle ? p.cycle - cut : 0}))) return; pickOff(); renderPl(); toast(t('a.removed', {n: set.size}), 2400, undoAct());
}
// お休み:順番に残したまま飛ばす。いま流れている人なら、次の人へ進む
async function restRows(idx, on) {
  const p = curP(); if (!p) return; const ents = [...new Set(idx.map(i => p.ids[i]))], cur = ctxPl() === p.id && qi >= 0 && !brk ? queue[qi] : null, live = isPlaying() || wantPlay || !!gapT;
  setRest(p.id, ents, on); pickOff(); logOp(t(on ? 'a.restLog' : 'a.restLogOff', {n: ents.map(e => entView(e).name).join('、')}));
  if (on && ents.includes(cur)) { if (gapT) {} else if (live) goNext(); else { const k = openIdx(queue, p.id, qi + 1, cycleEnd(p)), j = k >= 0 ? k : openIdx(queue, p.id, 0, cycleEnd(p)); if (j >= 0) await playAt(j, false); } }
  if (brk?.pl === p.id && isRest(p.id, p.ids[brk.to])) { const j = openIdx(p.ids, p.id, brk.to, cycleEnd(p)); if (j >= 0) brk.to = j; }
  renderPl(); renderPrep(); updateNp(); toast(on ? t('a.restDone', {n: ents.length > 1 ? t('a.nPeople', {n: ents.length}) : entView(ents[0]).name}) : t('a.restBack', {n: ents.length > 1 ? t('a.nPeople', {n: ents.length}) : entView(ents[0]).name}), 2600, on ? {label: t('a.back'), run: () => restRows(p.ids.map((e, i) => ents.includes(e) ? i : -1).filter(i => i >= 0), false)} : null);
}
const playFrom = i => { const p = curP(); if (p && i >= 0 && isRest(p.id, p.ids[i])) setRest(p.id, [p.ids[i]], false); if (p) userStart(p.ids.slice(), i, {type: 'pl', id: p.id}); };

/* 何人かをまとめて選ぶ。「えらぶ」を押しているあいだだけ、チェックと下のボタンが出る */
function pickOff() { pickMode = false; plSelSet.clear(); }
$('bPick').onclick = () => { pickMode = true; renderPl(); };
function paintPick() { document.querySelectorAll('#ordList .oi[data-i]').forEach(x => { const on = plSelSet.has(+x.dataset.i); x.classList.toggle('sel', on); x.setAttribute('aria-pressed', on); }); ordBar(); renderCalc(); }
function pickTap(i, range) {
  if (range && plSelSet.size) { const a = Math.min(...plSelSet, i), b = Math.max(...plSelSet, i); for (let k = a; k <= b; k++) plSelSet.add(k); } else plSelSet.has(i) ? plSelSet.delete(i) : plSelSet.add(i); paintPick();
}
function ordBar() {
  const b = $('ordBar'), n = plSelSet.size; b.hidden = !pickMode || locked(); if (b.hidden) return; const p = curP(), here = ctxPl() === p?.id && qi >= 0, all = n === p.ids.length, btn = (a, i, l, off) => `<button data-a="${a}" ${off || !n ? 'disabled' : ''}>${ic(i)}<span>${l}</span></button>`;
  b.innerHTML = `<div class="obh"><b aria-live="polite">${n ? t('a.pickN', {n}) : t('p.pick0')}</b><button class="q" data-a="all">${t(all ? 'a.unpick' : 'a.pickAll')}</button><button class="go" data-a="done">${t('a.done')}</button></div><div class="obg">` + btn('next', 'nextup', t('a.toNext'), !here || shuffle) + btn('top', 'top', t('a.toTop')) + btn('up', 'up', t('moveUp')) + btn('dn', 'down', t('moveDown')) + btn('end', 'bottom', t('a.toEnd')) + btn('rest', 'moon', n && [...plSelSet].every(i => isRest(p.id, p.ids[i])) ? t('a.restOff') : t('a.rest1')) + btn('rm', 'x', t('a.takeOff')) + '</div>';
}
$('ordBar').onclick = async e => {
  const a = e.target.closest('button')?.dataset.a, p = curP(); if (!a || !p) return; if (a === 'done') { pickOff(); return renderPl(); } if (a === 'all') { const all = plSelSet.size === p.ids.length; plSelSet.clear(); if (!all) p.ids.forEach((_, k) => plSelSet.add(k)); return paintPick(); }
  const idx = [...plSelSet].sort((x, y) => x - y), rs = idx.map(rOf), n = rowsOf(p).length; quiet = true;
  try { if (a === 'next') await moveR(rs.filter(x => x !== rOf(qi)), rAfter(qi)); if (a === 'top') await moveR(rs, 0); if (a === 'end') await moveR(rs, n); if (a === 'up' && rs[0] > 0) await moveR(rs, rs[0] - 1); if (a === 'dn' && rs.at(-1) < n - 1) await moveR(rs, rs.at(-1) + 2); } finally { quiet = false; }
  if (a === 'rest') restRows(idx, !idx.every(x => isRest(p.id, p.ids[x]))); if (a === 'rm') removeRows(idx);
};
/* 行を押すと、その人にできることが、言葉つきのボタンで全部出る */
function openRow(r, i) {
  const p = curP(), e = p.ids[i], v = entView(e, p.prog || 'FP'), here = ctxPl() === p.id && qi >= 0, me = here && i === qi && !brk, k = +r.dataset.r, n = rowsOf(p).length, rest = isRest(p.id, e), it = (a, c, l, off) => `<button data-a="${a}" ${off ? 'disabled' : ''}>${ic(c)}<span>${l}</span></button>`;
  const acts = locked() ? it('play', 'play', t('a.playFrom')) + it('rest', 'moon', t(rest ? 'a.restOff' : 'a.rest1')) : (me ? it('again', 'again', t('a.again')) : it('play', 'play', t('a.playFrom'))) + it('next', 'nextup', t('a.toNext'), !here || me || shuffle || i === qi + 1) + it('rest', 'moon', t(rest ? 'a.restOff' : 'a.rest1')) + it('up', 'up', t('moveUp'), k === 0) + it('dn', 'down', t('moveDown'), k === n - 1) + it('end', 'bottom', t('a.toEnd'), k === n - 1) + it('brk', 'ice', t('p.brkHere')) + it('ins', 'add', t('p.insHere')) + it('rm', 'x', t('a.takeOff'));
  openPop(r, `<div class="rwh">${v.s ? avatar(v.s) : `<span class="emw">${emblem(v.tr?.id)}</span>`}<div><b>${t('a.nth', {n: i + 1})} ${esc(v.name)}</b><small>${v.pg ? v.pg + '  ' : ''}${esc(v.song)}</small></div></div><div class="rwg">${acts}</div>${locked() ? '' : `<div class="row">${i + 1 < p.ids.length || p.cycle ? `<button class="tx" data-a="cyc">${t('a.cycHere', {n: i + 1})}</button>` : ''}<span class="sp"></span><button class="q" data-a="ed">${ic(v.s ? 'person' : 'note')}${t(v.s ? 'p.openSk' : 'p.openSong')}</button></div>`}`, b => {
    b.onclick = async x => { const a = x.target.closest('[data-a]')?.dataset.a; if (!a) return; closePop();
      if (a === 'play') { snap(); playFrom(i); } if (a === 'again') goAgain(); if (a === 'next') moveR([k], rAfter(qi)); if (a === 'rest') restRows([i], !rest); if (a === 'up') moveR([k], k - 1); if (a === 'dn') moveR([k], k + 2); if (a === 'end') moveR([k], n); if (a === 'rm') removeRows([i]); if (a === 'cyc') setCycle(i + 1); if (a === 'ed') v.s ? openSkater(v.s.id) : openSong(e);
      if (a === 'brk') openBrk($('ordList').querySelector(`[data-i="${i}"]`) || r, i); if (a === 'ins') { const g = await openPicker(t('p.insT', {n: v.name}), [...skaters.map(s => ({v: 's:' + s.id, label: s.name, sub: s.club, group: t('skaters')})), ...tracks.map(y => ({v: y.id, label: y.title, sub: fmt(tLen(y)), group: t('songs')}))], {multi: true, go: m => t('p.insGo', {n: m})}); if (g?.length) addEntries(g, entName(g[0]), k + 1); } };
  }, 'rowp');
}
$('ordList').onclick = e => {
  if (Date.now() - dgEnd < 60) return; if (e.target.closest('[data-gp]')) return setView('prep'); if (e.target.closest('[data-cyc]')) { if (!guard()) setCycle(0); return; } const ab = e.target.closest('[data-addb]'); if (ab) return openBrk(ab, curP().ids.length);
  const rb = e.target.closest('[data-rest]'); if (rb) { const i = +rb.dataset.rest, p = curP(), on = !isRest(p.id, p.ids[i]), live = ctxPl() === p.id && i === qi && (isPlaying() || wantPlay); on && live ? withConfirm(rb, () => restRows([i], true)) : restRows([i], on); return; }
  const r = e.target.closest('.oi'); if (!r) return; if (r.dataset.b) { if (!locked() && !pickMode) { const b = brks(curP()).find(x => x.id === r.dataset.b); if (b) openBrk(r, b.at, b.id); } return; } const i = +r.dataset.i; pickMode ? pickTap(i, e.shiftKey) : openRow(r, i);
};
// 最初から:いつでも押せる。途中で押したときは、元の場所へ戻れるようにしておく
function fromTop() {
  const p = curP(); if (!p?.ids.length) { toast(t('a.needOrder'), 3500); return; } const was = !brk && curUrl && qi >= 0 && (qi > 0 || au.currentTime > 5) ? {q: queue.slice(), c: ctx, i: qi, s: au.currentTime, pg: nowPg, on: isPlaying() || wantPlay} : null, f = firstIdx(p);
  pickOff(); const go = () => startQueue(p.ids.slice(), f, {type: 'pl', id: p.id}, true); isPlaying() ? fadeOutThen(go) : (cdArm = Date.now(), go()); logOp(t('playFromTop')); if (view !== 'rink') setView('rink');
  toast(t('a.topDone'), 2400, was && !pracOn ? {label: t('a.back'), run: async () => { brkOff(); cancelGap(); if (cdT) cancelCd(); queue = was.q; ctx = was.c; if (shuffle) { qi = was.i; makeOrder(); } await playAt(was.i, was.on, was.pg); const go2 = () => seekTo(was.s); au.readyState ? go2() : au.addEventListener('loadedmetadata', go2, {once: true}); renderAll(); }} : null);
}
$('ordList').onkeydown = e => { const r = e.target.closest('.oi'); if (!r) return; if ((e.key === 'Enter' || e.key === ' ') && e.target === r) { e.preventDefault(); e.stopPropagation(); r.click(); } if ((e.key === 'Delete' || e.key === 'Backspace') && plSelSet.size) { e.preventDefault(); removeRows([...plSelSet]); } };
addEventListener('keydown', e => {
  if (layers.length || e.target.closest?.('input,select,textarea')) return; if (e.key === 'Escape' && pickMode && !pop && !dg?.on) { e.preventDefault(); e.stopPropagation(); pickOff(); return renderPl(); } if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); view === 'rec' && recTab === 'att' ? attUndo() : undoOrder(); }
  if (e.altKey && plSelSet.size && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); e.stopPropagation(); $('ordBar').querySelector(`[data-a=${e.key === 'ArrowUp' ? 'up' : 'dn'}]`)?.click(); }
}, true);
$('progSeg').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.p !== (curP()?.prog || 'FP')) withConfirm(b, () => setProg(b.dataset.p)); };
$('plName').onclick = () => openMenu($('plName'), [...pls.map(p => ({ic: p.plus?.ev ? 'trophy' : 'list', label: p.name, sub: t('a.nPeople', {n: p.ids.length}), on: p.id === curPl, run: () => selectPl(p.id)})), pls.length ? '-' : null, {ic: 'add', label: t('p.newPl'), run: async () => { if (guard()) return; const n = await askText(t('p.newPlQ'), t('p.plNew', {d: new Date().toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric'})}), {ok: t('a.make')}); if (n) newPl(n); }}, {ic: 'trophy', label: t('p.evT'), sub: t('p.evS'), run: openEvent}]);
$('bPlMenu').onclick = () => {
  const p = curP(), hasP = !!p?.ids.length; openMenu($('bPlMenu'), [
    {ic: 'fromtop', label: t('playFromTop'), off: !hasP, run: () => fromTop()}, {ic: 'timer', label: t('a.schT'), sub: t('p.schS'), off: !hasP, run: openSched}, {ic: 'image', label: t('p.shOrd'), sub: t('p.shOrdD'), off: !hasP, run: shareOrder}, '-',
    {ic: 'ice', label: t('p.brkAddB'), off: !hasP || locked(), run: () => openBrk($('bPlMenu'), p.ids.length)}, {ic: 'trophy', label: t('p.evT'), sub: t('p.evS'), off: !hasP || locked(), run: openEvent}, {ic: 'repeat', label: t('a.round1'), off: !p, run: async () => { await patchPl(p, {prog: 'FP', round: 1}); renderPl(); updateNp(); toast(t('roundResetDone')); }}, '-',
    {ic: 'edit', label: t('rename'), off: !p, run: async () => { if (guard()) return; const n = await askText(t('renPlQ'), p.name); if (n) { await patchPl(p, {name: n}); renderPl(); } }},
    {ic: 'copy', label: t('a.dup'), off: !p, run: async () => { if (guard()) return; const q = {...p, id: uid(), name: t('a.dupName', {n: p.name}), ids: p.ids.slice(), prog: 'FP', round: 1, ...(p.plus ? {plus: {...p.plus, demo: undefined}} : {})}; pls.push(q); await put('playlists', q); await selectPl(q.id); toast(t('a.duped')); }},
    {ic: 'x', label: t('a.clearAll'), off: !hasP || locked(), run: () => removeRows(p.ids.map((_, i) => i))},
    {ic: 'trash', label: t('delPlT'), off: !p || locked(), run: async () => { if (guard() || !(await askBox(t('delPlQ', {n: p.name}) + shareNote(), {ok: t('a.del')}))) return; if (brk?.pl === p.id) brkOff(); await del('playlists', p.id); pls = pls.filter(x => x !== p); if (ctx?.id === p.id) ctx = null; await selectPl(pls[0]?.id || null); updateNp(); }}]);
};

/* ========== つかんで動かす(順番の並べ替え・「じゅんび」の人や曲を、順番の好きな場所へ) ========== */
// 行は、どこでもつかめる。マウスはすぐ、指は少し長押し(一覧を指で送る動きと分けるため)。右端の点々なら、指でもすぐ動く
document.addEventListener('pointerdown', e => {
  if (e.button > 0 || dg || locked()) return; const r = e.target.closest('#ordList .oi, #pList .pt, #pList .ps'); if (!r) return;
  const own = r.classList.contains('oi'), touch = e.pointerType !== 'mouse', grip = !!e.target.closest('.gr'); if (e.target.closest('input,select,label') || own && e.target.closest('button') || !own && (!wide() || r.disabled)) return;
  const L0 = $('ordList'), imm = !touch || own && (grip || L0.scrollHeight <= L0.clientHeight + 1); dg = {r, own, touch, imm, sx: e.clientX, sy: e.clientY, id: e.pointerId, on: false, to: -1}; if (grip) e.preventDefault();
  if (!imm) dg.timer = setTimeout(() => { if (dg && !dg.on) { dg.armed = true; r.classList.add('hold'); try { navigator.vibrate?.(15); } catch {} } }, own ? 230 : 300);
});
function dgLoad(r) {
  if (r.classList.contains('oi')) { const k = +r.dataset.r, i = +r.dataset.i, idx = r.dataset.i != null && plSelSet.has(i) ? [...plSelSet].map(rOf).sort((a, b) => a - b) : [k]; return {idx, n: idx.length}; }
  const e = r.dataset.e; return {ents: [e], n: 1, name: entName(e)};
}
function dgBegin() {
  const d = dg; d.on = true; clearTimeout(d.timer); d.r.classList.remove('hold'); Object.assign(d, dgLoad(d.r)); closePop(); if (d.own) return dgOwn(d);
  d.g = el('dgh', '<b></b><span></span>'); d.g.firstChild.textContent = d.name; document.body.appendChild(d.g); d.line = el('dline'); document.body.classList.add('dragging'); $('order').classList.add('drop'); dgLoop(d);
}
function dgLoop(d) { const loop = () => { if (dg !== d) return; if (d.scr) { $('ordList').scrollTop += d.scr; dgMove(d.x, d.y); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
// 並べ替え:つかんだ行が指について動き、ほかの行がよけて、入る場所を空けて見せる
function dgOwn(d) {
  const list = $('ordList'), b = d.r.getBoundingClientRect(); d.dy = d.sy - b.top;
  const g = d.g = d.r.cloneNode(true); g.className = d.r.className.replace(/\b(sel|done|hold|flash|offc|over)\b/g, '') + ' dgr' + (d.idx.length > 1 ? ' many' : ''); g.style.cssText = `left:${b.left}px;width:${b.width}px;height:${b.height}px;--c:${d.r.style.getPropertyValue('--c')}`; g.setAttribute('aria-hidden', 'true'); if (d.n > 1) g.appendChild(el('dgn', String(d.n)));
  list.classList.add('reord'); const rows = d.rows = [...list.querySelectorAll('.oi')], lt = list.getBoundingClientRect(); d.S = rows.map(r => r.getBoundingClientRect().top - lt.top + list.scrollTop); d.H = rows.map(r => r.offsetHeight + 2);
  d.gi = d.idx.indexOf(+d.r.dataset.r); d.un = rows.map((_, i) => i).filter(i => !d.idx.includes(i)); d.st = -1; d.off = d.idx.slice(0, d.gi).reduce((s, i) => s + d.H[i], 0); document.body.appendChild(g); d.line = el('dline'); document.body.classList.add('dragging'); d.idx.forEach(i => rows[i].classList.add('lift')); dgLoop(d);
}
function dgSlide(y) {
  const d = dg, list = $('ordList'), lr = list.getBoundingClientRect(), top = y - d.dy, k = 56; d.y = y; d.g.style.transform = `translateY(${Math.max(lr.top - 26, Math.min(lr.bottom - 26, top))}px) scale(1.02)`;
  d.scr = y < lr.top + k ? -Math.ceil((lr.top + k - y) / 5) : y > lr.bottom - k ? Math.ceil((y - lr.bottom + k) / 5) : 0;
  const at = top - lr.top + list.scrollTop; let yy = d.S[0], st = 0, best = 1e9; for (let j = 0; j <= d.un.length; j++) { const q = Math.abs(yy + d.off - at); if (q < best) { best = q; st = j; } if (j < d.un.length) yy += d.H[d.un[j]]; } if (st === d.st) return; d.st = st;
  let pos = d.S[0], c = 0; [...d.un.slice(0, st), ...d.idx, ...d.un.slice(st)].forEach(o => { const r = d.rows[o], dy = pos - d.S[o]; r.style.transform = Math.abs(dy) < 0.5 ? '' : `translateY(${dy}px)`; pos += d.H[o]; const num = r.querySelector('.num'); if (num) { num.textContent = ++c; if (o === d.idx[d.gi]) { const gn = d.g.querySelector('.num'); if (gn) gn.textContent = c; } } });
  d.to = st < d.un.length ? d.un[st] : d.rows.length;
}
function dgMove(x, y) {
  if (dg.own) { dg.x = x; return dgSlide(y); } const d = dg, list = $('ordList'); d.x = x; d.y = y; d.g.style.transform = `translate(${x + 14}px,${y - (d.touch ? 62 : 20)}px)`;
  const o = $('order').getBoundingClientRect(), inside = x >= o.left && x <= o.right && y >= o.top && y <= o.bottom, lab = d.g.querySelector('span'); d.g.classList.toggle('ok', inside);
  if (!inside) { d.to = -1; d.scr = 0; d.line.remove(); lab.textContent = t('a.dropHint'); return; }
  const rows = [...list.querySelectorAll('.oi')]; let before = null; for (const r of rows) { const b = r.getBoundingClientRect(); if (y < b.top + b.height / 2) { before = r; break; } }
  if (before) list.insertBefore(d.line, before); else { const a = list.querySelector('.addb'); a ? list.insertBefore(d.line, a) : list.appendChild(d.line); } d.to = before ? rows.indexOf(before) : rows.length;
  lab.textContent = t('a.toNum', {n: rows.slice(0, d.to).filter(r => r.dataset.i != null).length + 1}); const lr = list.getBoundingClientRect(), k = 52; d.scr = y < lr.top + k ? -Math.ceil((lr.top + k - y) / 4) : y > lr.bottom - k ? Math.ceil((y - lr.bottom + k) / 4) : 0;
}
addEventListener('pointermove', e => {
  if (!dg || e.pointerId !== dg.id) return; if (!dg.on) { const m = Math.hypot(e.clientX - dg.sx, e.clientY - dg.sy); if (!dg.imm && !dg.armed) { if (m > 10) dgStop(); return; } if (m < 6) return; dgBegin(); }
  e.preventDefault(); dgMove(e.clientX, e.clientY);
}, {passive: false});
addEventListener('touchmove', e => { if (dg && (dg.on || dg.armed || dg.own && dg.imm)) e.preventDefault(); }, {passive: false});
addEventListener('contextmenu', e => { if (dg?.touch) e.preventDefault(); });
function dgStop() {
  const d = dg; dg = null; if (!d) return null; clearTimeout(d.timer); d.r.classList.remove('hold'); if (!d.on) { if (d.armed) dgEnd = Date.now(); return null; }
  dgEnd = Date.now(); $('ordList').classList.remove('reord'); d.g.remove(); d.line.remove(); document.body.classList.remove('dragging'); $('order').classList.remove('drop'); document.querySelectorAll('.lift').forEach(x => x.classList.remove('lift')); return d;
}
addEventListener('pointerup', async e => { if (!dg || e.pointerId !== dg.id) return; const d = dgStop(); if (!d) return; if (d.to < 0) return renderPl(); if (d.own) await moveR(d.idx, d.to); else await addEntries(d.ents, d.name, d.to); renderPl(); });
addEventListener('pointercancel', e => { if (dg && e.pointerId === dg.id) { dgStop(); renderPl(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && dg?.on) { e.stopPropagation(); dgStop(); renderPl(); } }, true);
addEventListener('click', e => { if (dgEnd && Date.now() - dgEnd < 60) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ========== じゅんび(きょう来ている人を選び、順番を決める)==========
   名前を押すと順番に入り、番号がつく。もう一度押すと外れる。順番は、右(スマホでは「順番」)にすぐ出る */
let pClub = '';
const PSRC = {sk: () => skaters.filter(s => !pClub || (pClub === NOONE ? !s.club : s.club === pClub)), songs: () => tracks.filter(x => !pClub || (pClub === NOONE ? !skaters.some(s => s.songs.includes(x.id)) : catsOf(x).includes(pClub)))};
function renderPrep() {
  if (view !== 'prep' || dg?.on) return; const p = curP(), ids = p?.ids || [], sk = pickSrc === 'sk', at = new Map(), box = $('pList'), top = box.scrollTop, prog = p?.prog || 'FP', live = ctxPl() === p?.id && qi >= 0 && (isPlaying() || wantPlay || gapT || brk) ? qi : -1; ids.forEach((e, i) => { if (!at.has(e)) at.set(e, i); });
  $('pSrc').innerHTML = [['sk', t('skaters')], ['songs', t('songs')]].map(([k, l]) => `<button data-k="${k}" class="${pickSrc === k ? 'on' : ''}" aria-pressed="${pickSrc === k}">${l}</button>`).join('');
  const cl = sk ? clubs() : [...new Set(tracks.flatMap(x => x.cats))].sort(catCmp), all = sk ? skaters : tracks; if (pClub && pClub !== NOONE && !cl.includes(pClub)) pClub = '';
  const ch = cl.length > (sk ? 1 : 0) || !sk && tracks.some(x => !skaters.some(s => s.songs.includes(x.id))) ? [['', t('all')], ...cl.map(c => [c, c]), ...(sk ? skaters.some(s => !s.club) ? [[NOONE, t('noClub')]] : [] : [[NOONE, t('p.noOwner')]])] : [], list = PSRC[pickSrc](), ent = x => (sk ? 's:' : '') + x.id, at0 = sk ? attNow() : () => '', away = x => at0(x.id) === 'n', come = list.filter(x => !away(x)), on = come.filter(x => at.has(ent(x))).length;
  $('pChips').innerHTML = all.length ? `<div class="chs">${ch.map(([v, l]) => `<button data-f="${esc(v)}" class="${v === pClub ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>${sk && come.length ? `<button class="q sm" data-all>${on === come.length ? t('p.allOut') : t('p.allIn')}</button>` : ''}` : '';
  $('demoB').hidden = !LS.get('demo'); $('how').hidden = !skaters.length; const nP = new Set(ids.filter(isSk)).size; $('pCnt').textContent = !nP ? '' : L === 'en' && !wide() ? nP : t('a.nPeople', {n: nP});
  $('pBar').innerHTML = `<button class="q" data-a="ord" ${ids.length ? '' : 'disabled'}>${ic('list')}<span>${prepTab === 'mem' ? t('p.seeOrd', {n: ids.length}) : t('p.seeMem')}</span></button><button class="${ids.length && !isPlaying() ? 'go' : 'pri'}" data-a="go" ${ids.length ? '' : 'disabled'}>${ic('rink')}<span>${t('p.toRink')}</span></button>`;
  if (!all.length) { box.innerHTML = `<div class="empty">${ic(sk ? 'person' : 'note')}<p>${t(sk ? tracks.length ? 'p.noSk1' : 'p.noSk0' : 'a.emptySongs')}</p><button class="go big" data-a="${sk ? tracks.length ? 'assign' : 'newsk' : 'imp'}">${ic(sk ? tracks.length ? 'link' : 'add' : 'add')}${t(sk ? tracks.length ? 'a.fromSongs' : 'a.newSk' : 'a.impFiles')}</button></div>`; return; }
  const st = has() ? statMap(30) : new Map(); box.className = 'list ' + (sk ? 'pts' : 'pss');
  box.innerHTML = sk ? list.map(s => { const e = 's:' + s.id, i = at.get(e), x = byId(skPick(s, prog).tid), n = st.get(s.id)?.n || 0, rest = p && isRest(p.id, e), q = at0(s.id); return `<button class="pt${i != null ? ' on' : ''}${rest ? ' rest' : ''}${q === 'n' && i == null ? ' away' : ''}" data-e="${e}" style="--c:${colOf(s)}" aria-pressed="${i != null}" ${i != null && i <= live ? 'data-past' : ''}>${i != null ? `<i class="av no n">${i + 1}</i>` : avatar(s)}<span class="pb"><b>${esc(s.name)}</b><small>${rest ? t('a.rest1') : q === 'n' || q === 'l' ? `<em class="at3 ${q}">${amk(q)}${t('at.' + q)}</em>` : !x ? `<em class="wn">${t('p.noSongS')}</em>` : has() && n ? t('p.cnt30', {n}) : esc(songName(x, s))}</small></span></button>`; }).join('') + `<button class="pt add" data-a="newsk">${ic('add')}<span class="pb"><b>${t('p.addSk')}</b></span></button>`
    : list.map(x => { const i = at.get(x.id); return `<button class="ps${i != null ? ' on' : ''}" data-e="${x.id}" aria-pressed="${i != null}">${i != null ? `<i class="av no n">${i + 1}</i>` : `<span class="emw">${emblem(x.id)}</span>`}<b>${esc(x.title)}</b><small class="n">${x.dur ? fmt(tLen(x)) : '—'}</small></button>`; }).join('');
  box.scrollTop = top;
}
$('prep').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, p = curP();
  if (b.dataset.k && b.parentElement.id === 'pSrc') { pickSrc = b.dataset.k; pClub = ''; $('pList').scrollTop = 0; return renderPrep(); } if (b.dataset.f != null) { pClub = b.dataset.f; return renderPrep(); } if (b.dataset.how) return reorder(b.dataset.how);
  if (a === 'ord') { prepTab = prepTab === 'mem' ? 'ord' : 'mem'; document.body.dataset.prep = prepTab; renderPrep(); return renderPl(); } if (a === 'go') return setView('rink'); if (a === 'newsk') return openSkater(null); if (a === 'assign') return guard() || openAssign(unassigned().map(x => x.id)); if (a === 'imp') return $('fFiles').click(); if (a === 'demoX') return demoEnd(); if (a === 'ev') return openEvent();
  if ('all' in b.dataset) { const at0 = attNow(), l = PSRC.sk().filter(s => at0(s.id) !== 'n').map(s => 's:' + s.id), ids = new Set(p?.ids || []), add = l.filter(x => !ids.has(x)); return add.length ? addEntries(add, entName(add[0])) : removeRows(p.ids.map((x, i) => l.includes(x) ? i : -1).filter(i => i >= 0)); }
  const x = b.dataset.e; if (!x || guard()) return; const i = p ? p.ids.indexOf(x) : -1; if (i < 0) { await addEntries([x], entName(x)); return; }
  const idx = p.ids.map((y, k) => y === x ? k : -1).filter(k => k >= 0); if (ctxPl() === p.id && idx.includes(qi) && (isPlaying() || wantPlay || gapT)) return toast(t('a.nowKeep')); await removeRows(idx);
};
async function demoEnd() { if (!(await askBox(t('p.dmQ'), {ok: t('p.dmOk')}))) return; if (!(await loadJs('demo.js', () => window.Demo))) return; await window.Demo.clear(); prepTab = 'mem'; pickSrc = 'sk'; setView('prep'); renderAll(); updateNp(); toast(t('p.dmDone'), 3500); }

/* ========== はじめの画面 ========== */
$('hello').onclick = async e => {
  const b = e.target.closest('[data-a]'), a = b?.dataset.a; if (!a) return; if (a === 'files') $('fFiles').click(); if (a === 'restore') { bkMode = 'restore'; $('fBk').click(); } if (a === 'sk') openSkater(null); if (a === 'scan') openScan(); if (a === 'att') { LS.set('go', '1'); recTab = 'att'; LS.set('recTab', 'att'); renderAll(); setView('rec'); }
  if (a === 'demo') {
    if (b.disabled) return; b.disabled = true; initAudio(); const s = b.querySelector('small'), was = s.textContent; try { if (!(await loadJs('demo.js', () => window.Demo))) throw new Error('demo'); await window.Demo.make(p => { s.textContent = t('p.dmMake', {p: Math.round(p * 100)}); b.style.setProperty('--p', p * 100 + '%'); }); setView('prep'); } catch (x) { logErr('app', x, 'demo'); toast(errText(x), 5000); } b.disabled = false; s.textContent = was; b.style.removeProperty('--p');
  }
};

/* ========== 曲とスケーターの一覧 ========== */
const NOONE = '\u0001', libQ = {songs: '', sk: ''}, libF = {songs: '', sk: ''};
const ownersOf = id => skaters.filter(s => s.songs.includes(id)).map(s => s.name);
const unassigned = () => { const has0 = new Set(skaters.flatMap(s => s.songs)); return tracks.filter(x => !has0.has(x.id)); };
const clubs = () => [...new Set(skaters.map(s => s.club).filter(Boolean))].sort((a, b) => ordCmp({text: a, id: a}, {text: b, id: b}));
function visibleTracks() { const q = norm(libQ.songs), c = libF.songs, un = c === NOONE ? new Set(unassigned()) : null; return tracks.filter(x => (!c || (un ? un.has(x) : catsOf(x).includes(c))) && (!q || norm(x.title + ' ' + x.file + ' ' + ownersOf(x.id).join(' ')).includes(q))); }
function visibleSk() { const q = norm(libQ.sk), c = libF.sk; return skaters.filter(s => (!c || (c === NOONE ? !s.club : s.club === c)) && (!q || norm(s.name + ' ' + (s.yomi || '') + ' ' + s.club).includes(q))); }
const pickedIds = sk => { const set = sk ? skSel : sel, vis = (sk ? visibleSk() : visibleTracks()).map(x => x.id).filter(x => set.has(x)); return vis.concat([...set].filter(x => !vis.includes(x))); };
function selOff() { selMode = false; sel.clear(); skSel.clear(); }
function clearPicked() { selOff(); renderLibHead(); renderLib(); renderSk(); }
function renderLibHead() {
  $('nSongs').textContent = tracks.length || ''; $('nSk').textContent = skaters.length || ''; if (!libOpen()) return; const sk = libView === 'sk'; $('libT').textContent = t(sk ? 'skaters' : 'songs');
  $('q').placeholder = t(sk ? 'a.findSk' : 'a.findSong'); $('sortL').textContent = t('sort.' + S.sortDir); $('bAddSrc').innerHTML = `${ic('add')}<span>${t(sk ? 'a.newSk' : 'a.import')}</span>`; const none = !(sk ? skaters : tracks).length; $('bAddSrc').className = none ? 'go' : 'pri'; $('bSel').hidden = none; $('bSel').classList.toggle('on', selMode); $('bSel').querySelector('span').textContent = t(selMode ? 'p.selEnd' : 'a.pick'); $('bSort').hidden = none; $('bNote').hidden = !sk; $('lib').querySelector('.find').hidden = none;
  $('clubList').innerHTML = clubs().map(c => `<option value="${esc(c)}">`).join(''); let ch;
  if (sk) { const cl = clubs(); if (libF.sk && libF.sk !== NOONE && !cl.includes(libF.sk)) libF.sk = ''; ch = [['', t('all'), skaters.length], ...cl.map(c => [c, c, skaters.filter(s => s.club === c).length])]; if (cl.length && skaters.some(s => !s.club)) ch.push([NOONE, t('noClub'), skaters.filter(s => !s.club).length]); }
  else { const cs = [...new Set(tracks.flatMap(catsOf))].sort(catCmp), un = unassigned().length; if (libF.songs && libF.songs !== NOONE && !cs.includes(libF.songs)) libF.songs = ''; if (libF.songs === NOONE && !un) libF.songs = ''; ch = [['', t('all'), tracks.length]]; if (un) ch.push([NOONE, t('a.unassigned'), un]); if (cs.length > 1 || cs[0] !== UNC) ch.push(...cs.map(c => [c, catLabel(c), tracks.filter(x => catsOf(x).includes(c)).length])); }
  const f = libF[libView], n = sk ? visibleSk().length : visibleTracks().length;
  $('chips').innerHTML = !none && (ch.length > 2 || ch.length > 1 && !sk || selMode) ? `<div class="chs">${ch.map(([v, l, c]) => `<button data-f="${esc(v)}" class="${v === f ? 'on' : ''}">${esc(l)}<i>${c}</i></button>`).join('')}</div>${selMode && n ? `<button class="tx" data-all>${t('selectAll')}</button>` : ''}` : '';
}
$('chips').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const sk = libView === 'sk'; if ('all' in b.dataset) { const v = sk ? visibleSk() : visibleTracks(), set = sk ? skSel : sel, all = v.every(x => set.has(x.id)); v.forEach(x => all ? set.delete(x.id) : set.add(x.id)); } else { libF[libView] = b.dataset.f; $('libList').scrollTop = 0; }
  const sx = $('chips').querySelector('.chs')?.scrollLeft || 0; renderLibHead(); const c2 = $('chips').querySelector('.chs'); if (c2) c2.scrollLeft = sx; renderLib(); renderSk();
};
$('q').oninput = () => { libQ[libView] = $('q').value; renderLibHead(); renderLib(); renderSk(); };
$('bSel').onclick = () => { selMode ? selOff() : selMode = true; renderLibHead(); renderLib(); renderSk(); };
$('bSort').onclick = () => openMenu($('bSort'), ['asc', 'desc', 'added'].map(v => ({label: t('sort.' + v), on: S.sortDir === v, run: () => { S.sortDir = v; saveS(); sortTracks(); renderAll(); }})));
const impMenu = a => openMenu(a, [{ic: 'note', label: t('a.impFiles'), sub: t('a.impFilesD'), run: () => $('fFiles').click()}, isIOS ? null : {ic: 'folder', label: t('importDir'), sub: t('a.impDirD'), run: () => $('fDir').click()}, {ic: 'phone', label: t('link.choose'), sub: t('a.impPhoneD'), run: receiveDlg}, '-', {ic: 'backup', label: t('a.fromBackup'), sub: t('a.fromBackupD'), run: () => { openSettings('backup'); bkMode = 'restore'; $('fBk').click(); }}]);
$('bAddSrc').onclick = () => { if (guard()) return; libView === 'sk' ? openSkater(null) : impMenu($('bAddSrc')); };
$('bNote').onclick = () => openNote();
$('fFiles').onchange = e => { importFiles(e.target.files); e.target.value = ''; };
$('fDir').onchange = e => { importFiles(e.target.files); e.target.value = ''; };
$('fBk').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f && await isNote(f)) return noteFile(); if (bkMode === 'check') bkCheckOnly(f); else bkRestore(f); };
function flagsOf(tr) {
  let h = ''; if (needsConv(tr)) h += `<button class="flag" data-a="conv">${ic('convert')}${t('cv.row', {k: convExt(tr)})}</button>`;
  if (S.silence && silFound(tr) && tr.silDec !== 'keep') h += tr.silDec === 'cut' ? `<button class="flag cut" data-a="sil">${ic('cut')}${t('silCutShort')}</button>` : `<button class="flag" data-a="sil">${ic('wave')}${t('silShort', {s: Math.max(tr.silH || 0, tr.silT || 0).toFixed(1)})}</button>`; return h;
}
function songRow(x, now) {
  const own = skaters.filter(s => s.songs.includes(x.id)).map(s => `<span class="own">${s.fp === x.id ? pgTag('FP') : s.sp === x.id ? pgTag('SP') : ''}${esc(s.name)}</span>`).join(''), on = sel.has(x.id);
  return `<div class="lr${on ? ' sel' : ''}${x.id === now ? ' now' : ''}" data-id="${x.id}" role="button" ${selMode ? `aria-pressed="${on}"` : ''} tabindex="0">${selMode ? `<span class="ck">${ic('check')}</span>` : ''}<button class="emb" data-a="play" title="${t('playThis')}" aria-label="${esc(t('playThis') + ' ' + x.title)}">${emblem(x.id)}${ic('play')}</button>
    <div class="lm"><div class="lt">${esc(x.title)}</div><div class="ls">${own || `<span class="own no">${t('p.noOwner')}</span>`}${flagsOf(x)}</div></div><span class="ld n">${x.dur ? fmt(tLen(x)) : t('unplayable')}</span>${selMode ? '' : `<span class="go1">${ic('right')}</span>`}</div>`;
}
function renderLib() {
  if (libView !== 'songs') return; renderBar(); if (view !== 'songs') return; renderLibHead(); const list = $('libList'), v = visibleTracks(), now = nowTid(), top = list.scrollTop; list.className = 'list songs';
  if (!v.length) { list.innerHTML = tracks.length ? `<div class="empty"><p>${t('noMatchSong')}</p></div>` : `<div class="empty">${ic('note')}<h2>${t('p.songs0T')}</h2><p>${t('a.firstD')}</p><div class="fb"><button class="go big" data-a="imp">${ic('add')}${t('a.impFiles')}</button><button class="q big" data-a="phone">${ic('phone')}${t('link.choose')}</button></div>${noData() ? `<button class="tx" data-a="hello">${t('p.helloBack')}</button>` : ''}</div>`; return; }
  const groups = {}; if (libF.songs) groups[libF.songs] = v; else for (const x of v) for (const c of catsOf(x)) (groups[c] ||= []).push(x); const keys = Object.keys(groups).sort(catCmp), plain = libF.songs || (keys.length === 1 && keys[0] === UNC), sum = a => t('countSongs', {n: a.length, d: fmt(a.reduce((s, x) => s + tLen(x), 0))});
  if (S.catView === 'icon' && !plain && !libQ.songs) { list.innerHTML = `<div class="tiles s-${S.catIcon}">${keys.map(c => `<button class="tile" data-cat="${esc(c)}">${ic('folder')}<b>${esc(catLabel(c))}</b><small>${t('nSongs', {n: groups[c].length})}</small></button>`).join('')}</div>`; return; }
  const un = unassigned().length, tip = un && !libQ.songs && !selMode && (!libF.songs || libF.songs === NOONE) ? `<div class="hint"><span>${t('p.unasD', {n: un})}</span><button class="go" data-a="assignAll">${ic('person')}${t('a.assignGo')}</button></div>` : '';
  list.innerHTML = tip + keys.map(c => { const a = groups[c], shut = !plain && collapsed.has(c) && !libQ.songs; return plain ? `<div class="rows">${a.map(x => songRow(x, now)).join('')}</div>` : `<div class="gh${shut ? ' shut' : ''}" data-cat="${esc(c)}"><button data-a="fold" aria-expanded="${!shut}">${ic('chev')}<b>${esc(catLabel(c))}</b><small>${sum(a)}</small></button>${selMode ? `<button class="tx" data-a="pickCat">${t('p.pickCat')}</button>` : ''}</div>${shut ? '' : `<div class="rows">${a.map(x => songRow(x, now)).join('')}</div>`}`; }).join('');
  list.scrollTop = top; marquee();
}
/* 登録した曲の一覧。曲ごとに FP / SP を押して決める */
function skSongs(s) {
  const a = s.songs.map(byId).filter(Boolean);
  return `<div class="sgs">${a.length ? a.map(x => `<div class="sg" data-tid="${x.id}"><button class="emb" data-a="play" aria-label="${t('playThis')}" title="${t('playThis')}">${emblem(x.id)}${ic('play')}</button><div class="sgt"><b>${esc(songName(x, s))}</b><small class="n">${fmt(tLen(x))}</small></div>${['FP', 'SP'].map(k => `<button class="tg ${k}${s[k.toLowerCase()] === x.id ? ' on' : ''}" data-a="tg" data-k="${k}" aria-pressed="${s[k.toLowerCase()] === x.id}" title="${t(k === 'FP' ? 'a.asFP' : 'a.asSP')}">${k}</button>`).join('')}<button class="ib" data-a="rmSong" aria-label="${t('removeFromSk')}" title="${t('removeFromSk')}">${ic('x')}</button></div>`).join('') : `<p class="mut">${t('a.noSongYet')}</p>`}
    <button class="q reg" data-a="reg">${ic('add')}${t('a.regSong')}</button>${a.length && !byId(s.sp) ? `<span class="mut">${t('a.spHint')}</span>` : ''}</div>`;
}
const skFields = (s, isNew) => `<label class="fld"><span>${t('name')}</span><input type="text" data-f="name" maxlength="40" value="${esc(s.name)}" ${isNew ? 'autofocus' : ''}></label><label class="fld"><span>${t('club')}</span><input type="text" data-f="club" list="clubList" value="${esc(s.club)}" placeholder="${t('clubEx')}"></label>${S.yomiOn || s.yomi ? `<label class="fld"><span>${t('yomi')}</span><input type="text" data-f="yomi" value="${esc(s.yomi || '')}"></label>` : ''}`;
// 曲をまとめて登録する。FP/SP は曲名の印から、無ければ空いているほうへ
async function regSongs(s) {
  const has = new Set(s.songs), nm = norm(s.name), un = new Set(unassigned().map(x => x.id)), out = [], put1 = (x, g) => { if (!has.has(x.id)) { has.add(x.id); out.push({v: x.id, label: x.title, sub: [fmt(tLen(x)), ownersOf(x.id).join('、')].filter(Boolean).join('  '), group: g}); } };
  if (nm) for (const x of tracks) if (norm(x.title).includes(nm)) put1(x, t('a.gMatch')); for (const x of tracks) if (un.has(x.id)) put1(x, t('a.unassigned')); for (const x of tracks) put1(x, t('a.gRest'));
  if (!out.length) { toast(t('a.noMoreSong'), 3500); return false; }
  const ids = await openPicker(t('a.regFor', {n: s.name || t('a.newSk')}), out, {multi: true, go: n => t('a.regGo', {n})}); if (!ids?.length) return false;
  const g = ids.map(id => [id, PG_RE.find(([, r]) => r.test(byId(id).title.normalize('NFKC')))?.[0]]);
  for (const [id] of g) if (!s.songs.includes(id)) s.songs.push(id);
  for (const [id, k] of g) if (k && !byId(s[k.toLowerCase()])) setSlot(s, k.toLowerCase(), id);
  for (const [id] of g) if (s.fp !== id && s.sp !== id && !PG_RE.some(([, r]) => r.test(byId(id).title.normalize('NFKC')))) { if (!byId(s.fp)) setSlot(s, 'fp', id); else if (!byId(s.sp)) setSlot(s, 'sp', id); }
  return true;
}
// 曲の一覧で押されたボタン。中身が変わったら true
async function skAct(s, b) {
  const a = b.dataset.a, id = b.closest('[data-tid]')?.dataset.tid;
  if (a === 'play') { playPreview(id); return false; }
  if (a === 'reg') return regSongs(s);
  if (a === 'tg') { const k = b.dataset.k.toLowerCase(); setSlot(s, k, s[k] === id ? null : id); return true; }
  if (a === 'rmSong') { s.songs = s.songs.filter(x => x !== id); if (s.fp === id) s.fp = null; if (s.sp === id) s.sp = null; return true; }
  return false;
}
function renderSk() {
  if (libView !== 'sk') return; renderBar(); if (view !== 'sk') return; sortSk(); renderLibHead();
  const list = $('libList'), v = visibleSk(), nowE = qi >= 0 && !brk ? queue[qi] : null, top = list.scrollTop, m = has() ? statMap(30) : null; list.className = 'list sks';
  if (!v.length) { list.innerHTML = skaters.length ? `<div class="empty"><p>${t('noMatchSk')}</p></div>` : `<div class="empty">${ic('person')}<h2>${t('p.sk0T')}</h2><p>${t('a.emptySk')}</p><div class="fb"><button class="go big" data-a="${unassigned().length ? 'assignAll' : 'newSk'}">${ic(unassigned().length ? 'link' : 'add')}${t(unassigned().length ? 'a.fromSongs' : 'a.newSk')}</button>${unassigned().length ? `<button class="q big" data-a="newSk">${ic('add')}${t('a.newSk')}</button>` : ''}</div></div>`; return; }
  const slot = (s, k) => { const x = byId(s[k.toLowerCase()]); return `<span class="slot ${k}${x ? '' : ' no'}">${pgTag(k)}<em>${x ? esc(songName(x, s)) : t('a.notReg')}</em></span>`; };
  list.innerHTML = `<div class="skg">${v.map(s => { const on = skSel.has(s.id), n = m?.get(s.id)?.n || 0, nt = plusOf(s).note; return `<div class="skc${on ? ' sel' : ''}${nowE === 's:' + s.id ? ' now' : ''}" data-id="${s.id}" role="button" ${selMode ? `aria-pressed="${on}"` : ''} tabindex="0">${selMode ? `<span class="ck">${ic('check')}</span>` : ''}${avatar(s)}<div class="skh"><b>${esc(s.name)}</b><small>${esc(s.club) || t('noClub')}</small></div>${m ? `<span class="skn" title="${t('p.cnt30', {n})}"><b class="n">${n}</b><small>${t('p.times')}</small></span>` : ''}<div class="slots">${slot(s, 'FP')}${slot(s, 'SP')}</div>${nt && has() ? `<p class="skt">${ic('note2')}<span>${esc(nt)}</span></p>` : ''}</div>`; }).join('')}</div>`; list.scrollTop = top;
}
function renderBar() {
  const sk = libView === 'sk', n = sk ? skSel.size : sel.size, b = $('libBar'); b.hidden = !selMode || !libOpen(); if (b.hidden) return; const btn = (a, i, l) => `<button data-a="${a}" ${n ? '' : 'disabled'}>${ic(i)}<span>${l}</span></button>`;
  b.innerHTML = `<span class="cnt">${n ? t(sk ? 'selSk' : 'selSongs', {n}) : t('p.pick1')}</span>${btn('add', 'add', t('a.addOrder'))}${sk ? '' : btn('assign', 'person', t('a.assign')) + btn('cat', 'tag', t('a.cat'))}${btn('del', 'trash', t('a.del'))}<button class="ib" data-a="clr" aria-label="${t('p.selEnd')}" title="${t('p.selEnd')}">${ic('x')}</button>`;
}
$('libBar').onclick = async e => {
  const a = e.target.closest('[data-a]')?.dataset.a, sk = libView === 'sk'; if (!a) return; if (a === 'clr') return clearPicked(); if (guard()) return; const ids = pickedIds(sk);
  if (a === 'add') { await addEntries(sk ? ids.map(x => 's:' + x) : ids, sk ? skById(ids[0])?.name : byId(ids[0])?.title); clearPicked(); } if (a === 'assign') openAssign(ids); if (a === 'cat') openCats(ids); if (a === 'del') sk ? delSkaters(ids) : delSongs(ids);
};
$('libList').onclick = async e => {
  const b = e.target.closest('[data-a]'), a = b?.dataset.a, sk = libView === 'sk', tile = e.target.closest('.tile'); if (tile) { libF.songs = tile.dataset.cat; $('libList').scrollTop = 0; renderLibHead(); renderLib(); return; }
  if (a === 'hello') { LS.set('go', '0'); return renderAll(); } if (a === 'imp') return $('fFiles').click(); if (a === 'phone') return receiveDlg(); if (a === 'newSk') return openSkater(null); if (a === 'assignAll') return guard() || openAssign(unassigned().map(x => x.id));
  const g = e.target.closest('.gh'); if (g) { const c = g.dataset.cat; if (a === 'fold') { collapsed.has(c) ? collapsed.delete(c) : collapsed.add(c); put('kv', [...collapsed], 'collapsed'); } if (a === 'pickCat') { const v = visibleTracks().filter(x => catsOf(x).includes(c)), all = v.every(x => sel.has(x.id)); v.forEach(x => all ? sel.delete(x.id) : sel.add(x.id)); } renderLib(); return; }
  const r = e.target.closest('.lr,.skc'); if (!r) return; const id = r.dataset.id; if (a === 'play') return playPreview(id);
  if (selMode) { const s = sk ? skSel : sel; s.has(id) ? s.delete(id) : s.add(id); r.classList.toggle('sel', s.has(id)); r.setAttribute('aria-pressed', s.has(id)); return renderBar(); }
  if (sk) return openSkater(id); const tr = byId(id); if (!tr) return; if (a === 'conv') return convert([id]); if (a === 'sil') return silPop(b, tr); openSong(id);
};
$('libList').onkeydown = e => { if (e.target.matches('.lr,.skc') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); e.target.click(); } };
/* 試し聞き。いまの順番の場所を覚えておき、終わったら元へ戻す */
let pv = null;
async function playPreview(id) {
  if (ctx?.type === 'lib' && nowTid() === id && (isPlaying() || wantPlay)) return pvEnd(); if (ctx?.type === 'pl' && (isPlaying() || gapT || brk) && !(await askBox(t('a.previewQ', {n: brk ? brkName(brkNow()) : entName(queue[qi])}), {ok: t('playThis')}))) return;
  if (ctx?.type === 'pl') { pv = {q: queue.slice(), c: ctx, i: brk ? brk.to : qi, s: brk ? 0 : au.currentTime, pg: brk ? null : nowPg}; brkOff(); } userStart([id], 0, {type: 'lib'});
}
async function pvEnd() {
  if (ctx?.type !== 'lib') return false; wantPlay = false; try { au.pause(); } catch {} const w = pv; pv = null; if (!w || w.i < 0 || !pls.some(p => p.id === w.c.id)) { ctx = null; queue = []; qi = -1; clearSrc(); renderAll(); updateNp(); return true; }
  queue = w.q; ctx = w.c; await playAt(w.i, false, w.pg); const go = () => seekTo(w.s); if (w.s > 1) au.readyState ? go() : au.addEventListener('loadedmetadata', go, {once: true}); renderAll(); return true;
}
async function renameDlg(id) { if (guard()) return; const tr = byId(id); if (!tr) return; const v = await askText(t('editTitle'), tr.title); if (!v) return; tr.title = v; await put('tracks', tr); sortTracks(); renderAll(); updateNp(); toast(t('renamed', {v})); }
async function setSil(tr, a) { tr.silDec = a; await put('tracks', tr); renderAll(); toast(a === 'cut' ? t('silCutDone') : t('silKeepDone')); }
function silPop(anchor, tr) { openPop(anchor, `<b>${esc(tr.title)}</b><p>${t('silMsg', {h: (tr.silH || 0).toFixed(1), e: (tr.silT || 0).toFixed(1)})}</p><p class="mut">${tr.silDec === 'cut' ? t('silNowCut') : t('silAsk')}</p><div class="row"><button class="q" data-a="keep">${t('silKeep')}</button><button class="go" data-a="cut">${t('silCut')}</button></div>`, p => { p.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) { closePop(); setSil(tr, a); } }; }, 'msg'); }

/* ========== 曲のページ(この曲についてのことは、全部ここ)========== */
function openSong(id) {
  if (guard()) return; const tr = byId(id); if (!tr) return; const L1 = openSheet(t('p.songT'), '', {cls: 'song', foot: `<button class="q" data-a="del">${ic('trash')}${t('a.del')}</button><span class="sp"></span><button class="q" data-a="ord">${ic('add')}${t('a.addOrder')}</button><button class="pri" data-x>${t('close')}</button>`}), b = L1.box.querySelector('.sb'), row = (l, d, c) => `<div class="set-r"><div class="set-l"><b>${l}</b>${d ? `<span class="set-d">${d}</span>` : ''}</div><div class="set-c">${c}</div></div>`;
  const draw = () => {
    const own = skaters.filter(s => s.songs.includes(id)), g = tr.gainDb || 0, a = autoDb(tr), on = ctx?.type === 'lib' && nowTid() === id && isPlaying(), cu = cuesOf(tr);
    b.innerHTML = `<div class="soh"><button class="emb lg${on ? ' on' : ''}" data-a="play" aria-label="${esc(t('playThis'))}">${emblem(id)}${ic(on ? 'pause' : 'play')}</button><div><b>${esc(tr.title)}</b><small class="n">${tr.dur ? fmt(tr.dur) : t('unplayable')}</small></div><button class="q sm" data-a="ren">${ic('edit')}${t('rename')}</button></div>`
      + (needsConv(tr) ? `<div class="hint"><span>${t('p.needCv', {k: convExt(tr)})}</span><button class="go" data-a="conv">${ic('convert')}${t('a.convert')}</button></div>` : '')
      + row(t('p.owner'), own.length ? own.map(s => `<span class="own">${s.fp === id ? pgTag('FP') : s.sp === id ? pgTag('SP') : ''}${esc(s.name)}</span>`).join('') : t('p.noOwner'), `<button class="q sm" data-a="asg">${t(own.length ? 'change' : 'a.assign')}</button>`)
      + row(t('p.vol'), a ? t('p.volAuto', {d: (a > 0 ? '+' : '') + a}) : S.level && has() ? t(tr.plus?.lu == null ? 'p.volWait' : 'p.volFit') : t('p.volOff'), `<span class="stp"><button data-g="-1" aria-label="−">−</button><b class="n">${g > 0 ? '+' : ''}${g}dB</b><button data-g="1" aria-label="＋">+</button></span>`)
      + ((tr.silH || 0) >= SIL_H || (tr.silT || 0) >= SIL_T ? row(t('a.silence'), t('silMsg', {h: (tr.silH || 0).toFixed(1), e: (tr.silT || 0).toFixed(1)}), `<span class="seg"><button data-sl="keep" class="${tr.silDec === 'cut' ? '' : 'on'}">${t('silKeep')}</button><button data-sl="cut" class="${tr.silDec === 'cut' ? 'on' : ''}">${t('silCut')}</button></span>`) : '')
      + row(t('p.cueT'), cu.length ? cu.map(c => `${esc(cueName(c))} ${fmt(c.t)}`).join('、') : t('p.cueSong'), '') + row(t('a.cat'), esc(catText(tr)), `<button class="q sm" data-a="cat">${t('change')}</button>`) + (tr.dur && !needsConv(tr) ? row(t('p.edT'), t('p.edD'), `<button class="q sm" data-a="edit">${ic('cut')}${t('open')}</button>`) : '');
  };
  draw(); const iv = setInterval(() => { if (!b.isConnected) return clearInterval(iv); const x = b.querySelector('.emb'), on = ctx?.type === 'lib' && nowTid() === id && isPlaying(); if (x && x.classList.contains('on') !== on) draw(); }, 300);
  L1.box.addEventListener('click', async e => {
    const x = e.target.closest('button'), a = x?.dataset.a; if (!x) return; if (x.dataset.g) { tr.gainDb = Math.max(-12, Math.min(12, (tr.gainDb || 0) + +x.dataset.g)); if (nowTid() === id) applyTrackGain(); put('tracks', tr); return draw(); } if (x.dataset.sl) { await setSil(tr, x.dataset.sl); return draw(); }
    if (a === 'play') { await playPreview(id); setTimeout(draw, 120); } if (a === 'ren') { await renameDlg(id); draw(); } if (a === 'conv') { L1.close(); convert([id]); } if (a === 'asg') { L1.close(); openAssign([id]); } if (a === 'cat') { L1.close(); openCats([id]); } if (a === 'ord') { L1.close(); addEntries([id], tr.title); toast(t('p.ordOk', {x: tr.title})); }
    if (a === 'del') { if (await delSongs([id])) L1.close(); } if (a === 'edit') { if (!need('edit')) return; if (!(await loadJs('edit.js', () => window.openEdit))) return toast(t('link.noMod')); L1.close(); window.openEdit(id); }
  });
}
/* 分類:選んだ曲をどの分類に入れるか。1曲が複数の分類に入れる */
function openCats(ids) {
  const list = ids.map(byId).filter(Boolean);
  const L1 = openSheet(t('a.catT', {n: list.length}), `<p class="mut">${t('a.catD')}</p><div class="pl"></div><button class="q" data-a="new">${ic('add')}${t('a.newCat')}</button>`, {cls: 'pick', foot: `<button class="go" data-x>${t('a.done')}</button>`, onClose: () => { selOff(); renderAll(); }});
  const pl = L1.box.querySelector('.pl');
  const draw = () => {
    const cs = [...new Set(tracks.flatMap(x => x.cats))].sort(catCmp);
    pl.innerHTML = cs.map(c => { const n = list.filter(x => x.cats.includes(c)).length; return `<button class="pr${n === list.length ? ' on' : ''}" data-c="${esc(c)}"><span>${esc(c)}${n && n < list.length ? `<small>${t('a.someIn', {n})}</small>` : ''}</span>${n === list.length ? ic('check') : ''}</button>`; }).join('');
  };
  const set = async (c, add) => {
    const upd = list.map(x => normTrack({...x, cats: add ? [...x.cats.filter(v => v !== c), c] : x.cats.filter(v => v !== c)}));
    await txm(['tracks'], 'readwrite', ts => { upd.forEach(x => ts.put(x)); }); upd.forEach(u => Object.assign(byId(u.id), u)); sortTracks(); draw();
  };
  L1.box.addEventListener('click', async e => {
    const c = e.target.closest('[data-c]')?.dataset.c; if (c != null) return set(c, !list.every(x => x.cats.includes(c)));
    if (e.target.closest('[data-a=new]')) { const v = sNorm(await askText(t('catName'), '', {ok: t('a.make')}) || ''); if (v && !UNCAT_WORDS.has(v)) set(v, true); }
  });
  draw();
}
async function delSongs(ids) {
  const hit = nowTid() && ids.includes(nowTid()) && (isPlaying() || wantPlay);
  if (!(await askBox(t('delSongsQ', {n: ids.length}) + (hit ? '\n\n' + t('delPlaying') : '') + shareNote(), {ok: t('a.del')}))) return false;
  const gone = new Set(ids), plUp = pls.filter(p => p.ids.some(x => gone.has(x))).map(p => ({...p, ids: p.ids.filter(x => !gone.has(x))}));
  const skUp = skaters.filter(s => s.songs.some(x => gone.has(x)) || gone.has(s.fp) || gone.has(s.sp)).map(s => ({...s, songs: s.songs.filter(x => !gone.has(x)), fp: gone.has(s.fp) ? null : s.fp, sp: gone.has(s.sp) ? null : s.sp}));
  try { await txm(['tracks', 'files', 'playlists', 'skaters'], 'readwrite', (ts, fs, ps, ss) => { ids.forEach(id => { ts.delete(id); fs.delete(id); }); plUp.forEach(p => ps.put(p)); skUp.forEach(x => skPut(ss, x)); }); } catch { return toast(t('saveFail')); }
  const wasNow = nowTid();
  tracks = tracks.filter(x => !gone.has(x.id)); plUp.forEach(u => Object.assign(pls.find(p => p.id === u.id), u)); skUp.forEach(u => Object.assign(skById(u.id), u));
  dropUndo(); logOp(t('op.delSongs', {n: ids.length})); selOff(); if (ctx?.type === 'lib') await pvEnd(); pruneQueue();
  if (wasNow && gone.has(wasNow) && qi >= 0 && isSk(queue[qi])) { wantPlay = false; try { au.pause(); } catch {} if (nowTid()) playAt(qi, false); else clearSrc(); }
  renderAll(); updateNp(); storage(); return true;
}
async function delSkaters(ids) {
  if (!(await askBox((ids.length > 1 ? t('a.delSksQ', {n: ids.length}) : t('delSkQ', {n: skById(ids[0])?.name})) + shareNote(), {ok: t('a.del')}))) return false;
  const gone = new Set(ids.map(x => 's:' + x)), plUp = pls.filter(p => p.ids.some(x => gone.has(x))).map(p => ({...p, ids: p.ids.filter(x => !gone.has(x))}));
  await txm(['skaters', 'playlists'], 'readwrite', (ss, ps) => { ids.forEach(id => ss.delete(id)); plUp.forEach(p => ps.put(p)); });
  skaters = skaters.filter(s => !ids.includes(s.id)); plUp.forEach(u => Object.assign(pls.find(p => p.id === u.id), u)); selOff(); ids.forEach(i => del('kv', voiceKey(i)).catch(() => {}));
  dropUndo(); pruneQueue(); renderAll(); updateNp(); return true;
}
const dropUndo = () => { undoS.length = 0; pickOff(); for (const p of pls) if (p.cycle >= p.ids.length) p.cycle = 0; undoBtn(); };

/* ========== スケーターの登録・編集(この人についてのことは、全部ここ)========== */
const saveSk = async s => { await put('skaters', s); sortSk(); renderAll(); if (curUrl && au.paused && qi >= 0 && queue[qi] === 's:' + s.id && au.currentTime < 1) playAt(qi, false); };
function setSlot(s, k, id) {
  const o = k === 'fp' ? 'sp' : 'fp'; s[k] = id || null;
  if (id) { if (!s.songs.includes(id)) s.songs.push(id); if (s[o] === id) s[o] = null; }
}
function openSkater(id) {
  if (guard()) return; let s = id ? skById(id) : {id: uid(), name: '', club: libF.sk && libF.sk !== NOONE ? libF.sk : skaters.length ? skaters.at(-1).club : '', songs: [], fp: null, sp: null, plus: {c: freeCol()}}, isNew = !id; if (!s) return;
  const L1 = openSheet(isNew ? t('a.newSk') : t('p.skT'), '', {cls: 'skp', onClose: () => { recNow?.stop(); }, foot: `${isNew ? '' : `<button class="q" data-a="del">${ic('trash')}${t('a.del')}</button>`}<span class="sp"></span>${isNew ? `<button class="q" data-a="again">${t('a.saveNext')}</button>` : ''}<button class="${isNew ? 'go' : 'pri'}" data-a="ok">${isNew ? t('a.regist') : t('a.done')}</button>`}), body = L1.box.querySelector('.sb');
  const read = () => { for (const f of ['name', 'club', 'yomi']) { const i = body.querySelector(`[data-f=${f}]`); if (i) s[f] = i.value.trim(); } const n = body.querySelector('[data-f=note]'); if (n) { s.plus = {...s.plus, note: n.value.trim() || undefined}; if (!s.plus.note) delete s.plus.note; } };
  const draw = () => {
    const m = isNew ? null : statMap(30).get(s.id), v = plusOf(s).v;
    body.innerHTML = `<div class="skf0"><button class="avb" data-a="col" aria-label="${esc(t('p.col'))}" title="${esc(t('p.col'))}">${avatar(s, 'lg')}</button><div class="two">${skFields(s, isNew)}</div></div><h3>${t('a.regdSongs')}</h3><p class="mut">${t('a.regdD')}</p>${skSongs(s)}`
      + (has() ? `<h3>${t('p.note')}</h3><textarea data-f="note" rows="2" maxlength="80" placeholder="${esc(t('p.noteP'))}">${esc(plusOf(s).note || '')}</textarea><h3>${t('p.callT')}</h3><p class="mut">${t(v ? 'p.recHas' : 'p.recNo')}</p><div class="row wrap"><button class="q" data-a="rec">${ic('mic')}<span>${t(v ? 'p.recRe' : 'p.rec')}</span></button><button class="q" data-a="hear">${ic('horn')}${t('p.hear')}</button>${v ? `<button class="q" data-a="recX">${ic('trash')}${t('p.recDel')}</button>` : ''}</div>${isNew ? '' : `<h3>${t('p.navRec')}</h3><div class="row wrap"><span>${t('p.cnt30', {n: m?.n || 0})}${m?.last ? '  ' + t('p.lastAt', {d: mdName(dayOf(m.last))}) : ''}</span><button class="q sm" data-a="hist">${ic('chart')}${t('p.seeMore')}</button></div>`}` : '');
  };
  draw(); if (isNew) body.querySelector('[data-f=name]').focus();
  const commit = async () => { read(); if (!s.name) { if (isNew) { toast(t('a.needName')); body.querySelector('[data-f=name]').focus(); return false; } s.name = skById(id).name || t('skDefault', {n: 1}); } if (isNew) { skaters.push(s); isNew = false; } await saveSk(s); return true; };
  body.onchange = async e => { if (e.target.dataset.f && !isNew) { const old = s.name; read(); if (!s.name) { s.name = old; e.target.value = old; } await saveSk(s); } }; body.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input[data-f]') && !e.isComposing) e.target.blur(); };
  L1.box.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; read(); if (a === 'ok') { if (await commit()) L1.close(); return; }
    if (a === 'again') { if (await commit()) { toast(t('a.registered', {n: s.name})); s = {id: uid(), name: '', club: s.club, songs: [], fp: null, sp: null, plus: {c: freeCol()}}; isNew = true; draw(); body.querySelector('[data-f=name]').focus(); } return; } if (a === 'del') { if (await delSkaters([s.id])) L1.close(); return; }
    if (a === 'col') return openPop(b, `<div class="cols" role="group" aria-label="${esc(t('p.col'))}">${COLS.map((c, i) => `<button data-c="${i}" class="${colOf(s) === c ? 'on' : ''}" style="--c:${c}" aria-label="${i + 1}">${colOf(s) === c ? ic('check') : ''}</button>`).join('')}</div>`, p => { p.onclick = async x => { const c = x.target.closest('[data-c]')?.dataset.c; if (c == null) return; closePop(); s.plus = {...s.plus, c: +c}; draw(); if (!isNew) await saveSk(s); }; }, 'msg');
    if (a === 'rec') { if (isNew && !(await commit())) return; return voiceRec(s, b, () => { if (body.isConnected) draw(); }); } if (a === 'hear') { if (isNew) return void say(s.name); const o = S.callWho; S.callWho = 'rec'; await callSkater(s, byId(s.fp) ? 'FP' : 'SP'); S.callWho = o; return; } if (a === 'recX') { await del('kv', voiceKey(s.id)); await setPlus('skaters', s, {v: undefined}); return draw(); } if (a === 'hist') { L1.close(); return recSkater(s.id); }
    if (!(await skAct(s, b))) return; draw(); if (!isNew) await saveSk(s);
  });
}
/* ========== 曲をスケーターに割り当てる(ファイル名から見当をつける)========== */
const PG_RE = [['SP', /(^|[^a-z])(sp|short)([^a-z]|$)|ショート|しょーと/i], ['FP', /(^|[^a-z])(fp|fs|free)([^a-z]|$)|フリー|ふりー/i]];
function guessOf(tr) {
  const src = tr.title.normalize('NFKC'), pg = PG_RE.find(([, r]) => r.test(src))?.[0] || null;
  const hit = skaters.filter(s => s.name && norm(src).includes(norm(s.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (hit) return {sk: hit.id, pg};
  const parts = src.replace(/(^|[^A-Za-z])(SP|FP|FS|short|free)(?=[^A-Za-z]|$)/gi, '$1 ').replace(/ショート|フリー/g, ' ').split(/[\s_\-‐–—・、,.()[\]{}「」【】]+/).filter(x => x && !/^\d+$/.test(x));
  // FP/SP の印か区切りがあるときだけ、名前らしい部分を新しいスケーターの候補にする
  if (!parts.length || (!pg && parts.length < 2)) return {sk: '', pg};
  return {sk: '', pg, name: parts.find(x => /^[ぁ-んー]{2,8}$/.test(x)) || (pg ? parts[0] : '')};
}
function openAssign(ids) {
  const rows = ids.map(byId).filter(Boolean).map(tr => { const g = guessOf(tr); return {tr, sk: g.sk, name: g.name || '', pg: g.pg}; });
  if (!rows.length) return;
  // 同じ人の2曲目以降は、空いているほうに入れる
  const used = {}; for (const r of rows) { const k = r.sk || (r.name && 'n:' + r.name); if (!k) { r.pg ||= 'FP'; continue; } const s = skById(r.sk), u = used[k] ||= {FP: s?.fp, SP: s?.sp}; if (!r.pg) r.pg = !u.FP ? 'FP' : !u.SP ? 'SP' : ''; if (r.pg) u[r.pg] = r.tr.id; }
  const L1 = openSheet(t('a.assignT'), `<p class="mut">${t('a.assignD')}</p><div class="asl"></div>`, {cls: 'wide', foot: `<label class="fld inl" data-nc hidden><span>${t('a.newClub')}</span><input type="text" list="clubList" data-club></label><span class="sp"></span><button class="q" data-x>${t('a.later')}</button><button class="go" data-a="ok"></button>`});
  const list = L1.box.querySelector('.asl'), okB = L1.box.querySelector('[data-a=ok]');
  const who = r => r.sk ? skById(r.sk)?.name : r.name;
  const draw = () => {
    list.innerHTML = rows.map((r, i) => `<div class="asr${who(r) ? '' : ' none'}" data-i="${i}"><div class="as1"><b>${esc(r.tr.title)}</b><small class="n">${fmt(tLen(r.tr))}</small></div>
      <button class="pickb${who(r) ? '' : ' no'}" data-a="who"><span>${who(r) ? esc(who(r)) : t('a.noOne')}</span>${!r.sk && r.name ? `<small>${t('a.newTag')}</small>` : ''}</button>
      <span class="seg">${['FP', 'SP', ''].map(p => `<button data-a="pg" data-p="${p}" class="${r.pg === p ? 'on' : ''}">${p || t('a.other')}</button>`).join('')}</span></div>`).join('');
    const n = rows.filter(who).length; okB.disabled = !n; okB.textContent = t('a.assignN', {n}); L1.box.querySelector('[data-nc]').hidden = !rows.some(r => !r.sk && r.name);
  };
  draw();
  L1.box.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const r = rows[b.closest('.asr')?.dataset.i];
    if (b.dataset.a === 'pg') { r.pg = b.dataset.p; draw(); }
    if (b.dataset.a === 'who') {
      const v = await pickSkater(t('a.whoFor', {s: r.tr.title}), {cur: r.sk || undefined, extra: [{v: '+', label: t('a.newSkName')}, ...[...new Set(rows.filter(x => !x.sk && x.name && x !== r).map(x => x.name))].map(n => ({v: 'n:' + n, label: n, sub: t('a.newTag')})), {v: '', label: t('a.noOne')}]});
      if (v === undefined) return;
      if (v === '+') { const n = await askText(t('a.newSkName'), r.name || '', {ok: t('a.decide')}); if (!n) return; const ex = skaters.find(s => norm(s.name) === norm(n)); r.sk = ex ? ex.id : ''; r.name = ex ? '' : n; }
      else if (v.startsWith('n:')) { r.sk = ''; r.name = v.slice(2); } else { r.sk = v; r.name = ''; }
      draw();
    }
    if (b.dataset.a === 'ok') {
      const club = L1.box.querySelector('[data-club]').value.trim(), made = {}, touched = new Set(); let n = 0;
      for (const r of rows) {
        let s = r.sk ? skById(r.sk) : null;
        if (!s && r.name) { s = made[norm(r.name)] ||= {id: uid(), name: r.name, club, songs: [], fp: null, sp: null, plus: {c: freeCol()}}; if (!skaters.includes(s)) skaters.push(s); }
        if (!s) continue; n++;
        if (r.pg) setSlot(s, r.pg.toLowerCase(), r.tr.id); else if (!s.songs.includes(r.tr.id)) s.songs.push(r.tr.id);
        touched.add(s);
      }
      await txm(['skaters'], 'readwrite', ss => { touched.forEach(s => skPut(ss, s)); });
      selOff(); L1.close(); sortSk(); renderAll(); updateNp();
      const list = [...touched]; if (!curP()?.ids.length) { prepTab = 'mem'; setView('prep'); return toast(t('p.asgNext', {n, m: list.length}), 6000); } toast(t('a.assigned', {n, m: list.length}), 6000, {label: t('a.toOrderAll'), run: () => { const inn = new Set(curP()?.ids || []); const add = list.filter(s => !inn.has('s:' + s.id)); add.length ? addEntries(add.map(s => 's:' + s.id), add[0].name) : toast(t('a.allIn')); }});
    }
  });
}
async function afterImport(ids) { await askConvert(ids); ids = ids.filter(byId); if (ids.length && !locked() && !layers.length) openAssign(ids); }

/* ========== スマホから受け取る(画面のコード)========== */
const loaded = {};
const loadJs = (src, ok) => ok() ? Promise.resolve(true) : (loaded[src] ||= new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = () => res(!!ok()); s.onerror = () => { delete loaded[src]; s.remove(); res(false); }; document.head.appendChild(s); }));
async function receiveDlg() {
  if (guard() || pvStop()) return;
  const cs = [...new Set(tracks.flatMap(x => x.cats))].sort(catCmp), last = LS.get('dest') || '';
  let cat = await openPicker(t('a.destT'), cs.map(c => ({v: c, label: c})), {cur: last || UNC, extra: [{v: UNC, label: t('uncat')}, {v: '+', label: t('a.newCat')}]});
  if (cat === undefined) return;
  if (cat === '+') { cat = sNorm(await askText(t('link.destNewQ'), '', {ok: t('a.decide')}) || ''); if (!cat) return; }
  if (cat === UNC || UNCAT_WORDS.has(cat)) cat = '';
  LS.set('dest', cat);
  if (!(await loadJs('optical.js', () => window.OtobacoOptical))) return toast(t('link.noMod'), 4500);
  await loadJs('qr.js', () => window.OBA_QR);
  const sink = receiveSink(cat);
  window.OtobacoOptical.openReceive({url: new URL('code.html', location.href).href.split('#')[0].split('?')[0], qr: window.OBA_QR, destLabel: catLabel(cat || UNC), onFile: sink.onFile, onDone: sink.onDone});
}
let dropN = 0;
addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { dropN++; $('drop').classList.add('on'); } });
addEventListener('dragleave', () => { if (--dropN <= 0) { dropN = 0; $('drop').classList.remove('on'); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dropN = 0; $('drop').classList.remove('on'); const f = [...(e.dataTransfer?.files || [])]; if (!f.length) return; if (f.length === 1 && f[0].name.endsWith(BK_EXT)) { openSettings('backup'); bkRestore(f[0]); } else importFiles(f); });
