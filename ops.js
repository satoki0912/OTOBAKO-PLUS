// おとばこplus 流れる文字・時計・予約再生・画面をつけたまま・ロック・キーとリモコン
'use strict';
/* ========== 見切れた文字を流して表示 ========== */
const MQ_SEL = '#ordList .oi.now .os em, #now .nm em, #after .am em';
let mqT = 0;
function marquee() {
  cancelAnimationFrame(mqT); mqT = requestAnimationFrame(() => {
    for (const x of document.querySelectorAll(MQ_SEL)) {
      const o = x.firstElementChild; if (o?.classList.contains('mq')) o.replaceWith(...o.childNodes); x.classList.remove('mqon');
      const over = x.scrollWidth - x.clientWidth; if (!S.marquee || over <= 3) continue;
      const w = document.createElement('span'); w.className = 'mq'; w.append(...x.childNodes); x.appendChild(w); x.classList.add('mqon');
      w.style.setProperty('--d', `-${over + 6}px`); w.style.setProperty('--t', `${Math.max(5, over / 28 + 3).toFixed(1)}s`);
    }
  });
}

/* ========== 時計 ========== */
const LOCALE = {ja: 'ja-JP', en: 'en-US', ko: 'ko-KR', zht: 'zh-TW', zhs: 'zh-CN'};
/* 文字盤。rect:角の丸い長方形(目盛りも角丸の枠に沿う) / round:昔ながらの丸い掛け時計 */
function face(k) {
  let m = ''; const P = Math.PI;
  if (k === 'rect') {
    // 中心から伸ばした線が、角丸の枠(半幅 a・半高 b・角 r)とぶつかる所を探す
    const hit = (th, a, b, r) => { const x = Math.sin(th), y = -Math.cos(th), ins = s => { const X = Math.abs(x * s), Y = Math.abs(y * s); if (X > a || Y > b) return false; const u = X - (a - r), v = Y - (b - r); return u <= 0 || v <= 0 || u * u + v * v <= r * r; }; let lo = 0, hi = 90; for (let i = 0; i < 22; i++) { const s = (lo + hi) / 2; ins(s) ? lo = s : hi = s; } return [x * lo, y * lo]; };
    for (let i = 0; i < 60; i++) { const th = i * P / 30, h = i % 5 === 0, q = i % 15 === 0, A = hit(th, 54, 40, 21), d = h ? (q ? 0 : 9) : 0; if (h && !q) { const l = Math.hypot(...A), f = (l - d) / l; m += `<path class="tk" d="M${A[0].toFixed(2)} ${A[1].toFixed(2)}L${(A[0] * f).toFixed(2)} ${(A[1] * f).toFixed(2)}"/>`; } else if (!h) m += `<circle class="dt" cx="${A[0].toFixed(2)}" cy="${A[1].toFixed(2)}" r=".95"/>`; }
    m += [['12', 0, -27.5], ['3', 47, 5.6], ['6', 0, 38.6], ['9', -47, 5.6]].map(([n, x, y]) => `<text x="${x}" y="${y}">${n}</text>`).join('');
    return `<svg class="ck-rect" viewBox="-64 -50 128 100" aria-hidden="true"><rect class="rim" x="-62" y="-48" width="124" height="96" rx="29"/><rect class="fc" x="-59" y="-45" width="118" height="90" rx="26"/>${m}<g data-h="h"><path class="hd" d="M0 5V-21"/></g><g data-h="m"><path class="hd mn" d="M0 5V-33"/></g><g data-h="s"><path class="sc" d="M0 9V-36"/></g><circle class="pin" r="3.1"/><circle class="pin2" r="1.2"/></svg>`;
  }
  for (let i = 0; i < 60; i++) { const a = i * P / 30, h = i % 5 === 0, s = Math.sin(a), c = -Math.cos(a), r1 = 41.5, r2 = h ? 36.6 : 38.8; m += `<path class="${h ? 'tk' : 'tm'}" d="M${(s * r1).toFixed(2)} ${(c * r1).toFixed(2)}L${(s * r2).toFixed(2)} ${(c * r2).toFixed(2)}"/>`; }
  for (let i = 1; i <= 12; i++) { const a = i * P / 6; m += `<text class="${i % 3 ? 'nx' : ''}" x="${(Math.sin(a) * 28.6).toFixed(2)}" y="${(-Math.cos(a) * 28.6 + 4).toFixed(2)}">${i}</text>`; }
  return `<svg class="ck-round" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="rim" r="49"/><circle class="rim2" r="45.4"/><circle class="fc" r="43.6"/>${m}<g data-h="h"><path class="hd" d="M-1.9 7L-2.7 -13L0 -23.5L2.7 -13L1.9 7Z"/></g><g data-h="m"><path class="hd" d="M-1.5 8L-2 -20L0 -36L2 -20L1.5 8Z"/></g><g data-h="s"><path class="sc" d="M0 13V-37"/><circle class="sd" cy="9" r="2.6"/></g><circle class="pin" r="2.7"/><circle class="pin2" r="1"/></svg>`;
}
const setHands = d => { const s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); document.querySelectorAll('.ana [data-h]').forEach(g => { const k = g.dataset.h; g.style.transform = `rotate(${k === 's' ? s * 6 : k === 'm' ? s / 10 : s / 120}deg)`; }); };
// 広い画面の曲かけでは、リンクの右上の角(空いている所)に大きく掛ける。ほかの画面では上の帯に小さく出す
let clkNow = '';
function placeClock() {
  const an = S.clk === 'rect' || S.clk === 'round', r = an && wide() && view === 'rink' ? $('rink').getBoundingClientRect() : null, big = !!r?.width && r.height > 260, key = S.clk + big;
  $('clock').hidden = S.clk === 'none'; $('clkT').hidden = an; $('clkS').hidden = !an || big; $('clkB').hidden = !big;
  if (big) { const s = Math.max(78, Math.min(118, r.height * .23)), w = S.clk === 'rect' ? s * 1.18 : s; $('clkB').style.cssText = `width:${w}px;left:${r.right - w + 4}px;top:${r.top - 8}px`; }
  if (key !== clkNow) { clkNow = key; $('clkS').innerHTML = an && !big ? face(S.clk) : ''; $('clkB').innerHTML = big ? face(S.clk) : ''; setHands(new Date()); }
}
function tickClock() {
  const d = new Date(); $('clkT').innerHTML = `${pad2(d.getHours())}:${pad2(d.getMinutes())}<i>${pad2(d.getSeconds())}</i>`;
  try { $('clkD').textContent = d.toLocaleDateString(LOCALE[L], {month: 'numeric', day: 'numeric', weekday: 'short'}); } catch {}
  setHands(d); schTick(); wakeTick(); if (d.getSeconds() % 30 === 0) licApply();
  if (pracOn) $('prEl').textContent = fmt((Date.now() - pracT0) / 1000);
  if (d.getSeconds() === 0 && au.paused) renderCalc();
  setTimeout(tickClock, 1005 - d.getMilliseconds());
}

/* ========== 予約再生 ==========
   決めた時刻に、プレイリストを1番から流す。アプリを開いている間だけ働く。予約はこのアプリだけが覚える
   {id, pl:プレイリスト, at:時刻(ミリ秒), prog:'FP'|'SP', how:'after'=いまの曲が終わってから / 'now'=すぐ} */
let sched = [], schWait = null, schFired = 0, schPrep = '', schW = null, schAsk = false, leaveOk = false;
const schRead = () => { try { return (JSON.parse(LS.get('sched') || '[]') || []).filter(x => x?.id && x.pl && x.at > 0); } catch { return []; } };
const schSave = () => { sched.sort((a, b) => a.at - b.at); LS.set('sched', JSON.stringify(sched)); schUi(); };
const schPl = n => pls.find(x => x.id === n.pl);
const schBusy = () => isPlaying() || wantPlay || !!gapT || !!cdT || !!brk;
// ブラウザは、開いてから一度も触られていないページの音を止める。触られたかどうかを調べる
const schArmed = () => !!navigator.userActivation?.hasBeenActive || actx?.state === 'running';
const hms = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600); return h ? `${h}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`; };
const schNear = () => { const n = sched[0]; if (!n || schBusy()) return 0; const s = Math.ceil((n.at - Date.now()) / 1000); return s > 0 && s <= 10 ? s : 0; };
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// 押された瞬間に音の準備をしておく。iPhone は、一度でも押して鳴らした部品しか自動で鳴らせない
let primed = false;
function schPrime() {
  initAudio(); actx?.resume?.().catch(() => {}); if (primed || !isIOS || isPlaying()) return; primed = true;
  if (!curUrl) return; const at = au.currentTime; au.muted = true; au.play().then(() => { if (!wantPlay) { au.pause(); try { au.currentTime = at; } catch {} } au.muted = false; }).catch(() => { au.muted = false; primed = false; });
}
addEventListener('pointerdown', () => { if (sched.length) { schPrime(); setTimeout(schUi, 50); } }, true);
addEventListener('beforeunload', e => { if (sched.length && !leaveOk) e.preventDefault(); });
function schTick() {
  if (!document.body.classList.contains('ready')) return; const n = sched[0]; if (!n) return;
  const left = (n.at - Date.now()) / 1000; if (left <= 0) { schFire(n); return; }
  if (left <= 10.5) { if (schPrep !== n.id && !schBusy() && !layers.length) { schPrep = n.id; schReady(n); } renderStage(); }
  schUi();
}
// 10秒前に、最初の人の曲を用意して画面に出しておく
async function schReady(n) { const p = schPl(n); if (!p?.ids.length) return; await selectPl(p.id); if (p.prog !== n.prog) await patchPl(p, {prog: n.prog}); if (schBusy()) return; queue = p.ids.slice(); ctx = {type: 'pl', id: p.id}; if (shuffle) { qi = firstIdx(p); makeOrder(); } await playAt(firstIdx(p), false); renderPl(); }
async function schFire(n) {
  if (schAsk) return; const mine = schRead().some(x => x.id === n.id); sched = sched.filter(x => x !== n); if (!mine) { schUi(); return; } // 別の画面が先に始めた
  schSave(); const p = schPl(n), late = Date.now() - n.at; if (!p?.ids.length) { toast(t('a.schGone'), 7000); return; }
  if (late > 60000) { // 端末が眠っていたなど。急に鳴らさず、確かめる
    if (late > 6 * 3600e3) return; schAsk = true; const go = await askBox(t('a.schLate', {h: clock(new Date(n.at)), n: p.name}), {ok: t('a.schLateGo')}); schAsk = false; if (!go) return; n = {...n, how: 'now'};
  }
  const same = ctxPl() === p.id;
  if (schBusy() && same) { toast(t('a.schSame', {n: p.name}), 5000); return; }
  if (schBusy() && n.how !== 'now') { schWait = n; toast(t('a.schAfter', {n: p.name}), 5000); schUi(); return; }
  isPlaying() ? fadeOutThen(() => schRun(n)) : schRun(n);
}
function schGo() { const n = schWait; schWait = null; if (!n || !schPl(n)?.ids.length) { schUi(); return false; } schRun(n); return true; }
async function schRun(n) {
  const p = schPl(n); schFired = Date.now(); schWait = null; cancelCd(true); cancelGap(); hidePlayWarn(); limitHit = false;
  await selectPl(p.id); if (p.prog !== n.prog) await patchPl(p, {prog: n.prog}); logOp(t('a.schLog', {n: p.name}));
  if (openIdx(p.ids, p.id, 0, cycleEnd(p)) < 0) { toast(t('a.allRest'), 5000); return; }
  if (!locked() && !layers.length && view !== 'rink') setView('rink'); cdArm = 0; startQueue(p.ids.slice(), firstIdx(p), {type: 'pl', id: p.id}, true); toast(t('a.schStart', {n: p.name}), 4000); renderPl(); schUi();
}
function schCancel(id) {
  if (schWait) { schWait = null; schUi(); toast(t('a.schOff')); return; }
  const n = sched.find(x => x.id === id); if (!n) return; sched = sched.filter(x => x !== n); schSave(); renderStage();
  toast(t('a.schOff'), 2600, {label: t('a.back'), run: () => { if (n.at > Date.now()) { sched.push(n); schSave(); } }});
}
let schKey = '';
function schUi() {
  const n = schWait || sched[0], box = $('schP'); 
  // 裏に回ったときや画面が隠れたときも、時刻どおりに動かすための刻み
  if (sched.length && !schW) { try { schW = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),500)'], {type: 'text/javascript'}))); schW.onmessage = () => { if (document.hidden) schTick(); }; } catch {} } else if (!sched.length && schW) { schW.terminate(); schW = null; }
  const p = n && schPl(n); if (!p || (!curP()?.ids.length && !p)) { box.hidden = true; schKey = ''; return; }
  const arm = schArmed(), key = [n.id, !!schWait, arm, sched.length, L, p.name].join(); box.hidden = false;
  if (key !== schKey) { schKey = key; box.className = arm || schWait ? '' : 'warn'; box.innerHTML = schWait ? `${ic('clock')}<span>${esc(t('a.schAfterS', {n: p.name}))}</span><button data-c>${t('a.schCancel')}</button>` : !arm ? `${ic('clock')}<b class="n">${clock(new Date(n.at))}</b><span>${t('a.schTap')}</span>` : `${ic('clock')}<b class="n">${clock(new Date(n.at))}</b><span class="nm">${esc(p.name)}</span><span class="lf">${t('a.schIn')} <b class="n"></b></span><button data-c>${t('a.schCancel')}</button>`; }
  const l = box.querySelector('.lf b'); if (l) l.textContent = hms((n.at - Date.now()) / 1000);
}
$('schP').onclick = e => { const n = schWait || sched[0]; if (e.target.closest('[data-c]')) return schCancel(n?.id); if (!schWait) openSched(); };
function openSched() {
  if (!need('sched')) return;   const p0 = curP()?.ids.length ? curP() : pls.find(x => x.ids.length); if (!p0) return toast(t('a.needOrder'), 3500); closePop();
  const d0 = new Date(Date.now() + 6 * 60000); d0.setMinutes(Math.ceil(d0.getMinutes() / 5) * 5, 0, 0);
  const tv = d => pad2(d.getHours()) + ':' + pad2(d.getMinutes()), f = {pl: p0.id, time: tv(d0), prog: p0.prog || 'FP', how: 'after'}, L1 = openSheet(t('a.schT'), '', {cls: 'schs', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok>${t('a.schOk')}</button>`}), b = L1.box.querySelector('.sb');
  const at = () => { const m = /^(\d\d?):(\d\d)/.exec(f.time); if (!m) return 0; const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); return +d; };
  const sum = () => {
    const x = at(), p = pls.find(y => y.id === f.pl), o = b.querySelector('.schsum'); if (!x) { o.textContent = ''; return; }
    const tom = new Date(x).getDate() !== new Date().getDate(), k = firstIdx(p), pl = {...p, prog: f.prog}, live = p.ids.slice(0, cycleEnd(p)).filter(e => !isRest(p.id, e)), tot = live.reduce((s, e) => s + effDur(tLen(byId(resolve(e, p.id, f.prog)))), 0) + Math.max(0, live.length - 1) * gap;
    o.innerHTML = `<b>${t(tom ? 'a.schTom' : 'a.schToday')} ${clock(new Date(x))}</b><span>${t('a.schIn')} <b class="n">${hms((x - Date.now()) / 1000)}</b></span><span>${esc(t('a.schSum', {a: entView(p.ids[k], f.prog).name, n: live.length, e: clock(new Date(x + tot * 1000))}))}</span>`;
  };
  const seg = (k, o) => `<span class="seg" data-k="${k}">${o.map(([v, l]) => `<button data-v="${v}" class="${f[k] === v ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  const draw = () => {
    b.innerHTML = `${sched.length ? `<div class="schl">${sched.map(n => `<div><b class="n">${clock(new Date(n.at))}</b><span>${esc(schPl(n)?.name || '')}</span>${pgTag(n.prog)}<button class="q sm" data-del="${n.id}">${t('a.schCancel')}</button></div>`).join('')}</div>` : ''}
      <div class="scht"><input type="time" value="${f.time}" aria-label="${esc(t('a.schTime'))}" autofocus><div class="chs wrapc">${[5, 10, 30, 60].map(m => `<button data-m="${m}">${t('a.schM', {n: m})}</button>`).join('')}</div></div><div class="schsum" aria-live="polite"></div>
      <div class="set-r"><div class="set-l"><b>${t('playlist')}</b></div><select>${pls.filter(x => x.ids.length).map(x => `<option value="${x.id}" ${x.id === f.pl ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="set-r"><div class="set-l"><b>${t('a.schProg')}</b></div>${seg('prog', [['FP', 'FP'], ['SP', 'SP']])}</div>
      <div class="set-r"><div class="set-l"><b>${t('a.schHow')}</b></div>${seg('how', [['after', t('a.schHowA')], ['now', t('a.schHowN')]])}</div><p class="set-d">${t('a.schNote')}</p>`; sum();
  };
  draw(); const iv = setInterval(() => { if (!b.isConnected) clearInterval(iv); else sum(); }, 1000);
  b.oninput = e => { if (e.target.type === 'time') { f.time = e.target.value; sum(); } if (e.target.tagName === 'SELECT') { f.pl = e.target.value; f.prog = pls.find(x => x.id === f.pl).prog || 'FP'; draw(); } };
  b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.m) { const d = new Date(Date.now() + x.dataset.m * 60000 + 59999); f.time = tv(d); draw(); } if (x.dataset.v) { f[x.parentElement.dataset.k] = x.dataset.v; draw(); } if (x.dataset.del) { const n = sched.find(y => y.id === x.dataset.del); sched = sched.filter(y => y !== n); schSave(); draw(); } };
  L1.box.querySelector('[data-ok]').onclick = () => {
    const x = at(); if (!x) return toast(t('a.schBad')); if (sched.some(n => n.at === x)) return toast(t('a.schDup'), 4000);
    schPrime(); sched.push({id: uid(), pl: f.pl, at: x, prog: f.prog, how: f.how}); schSave(); wakeTick(); const p = pls.find(y => y.id === f.pl); logOp(t('a.schSetLog', {h: clock(new Date(x)), n: p.name})); L1.close(); renderStage(); toast(t('a.schSet', {h: clock(new Date(x)), n: p.name}), 4000);
  };
}

/* ========== 画面をつけたままにする(再生中・練習モード・予約があるとき)========== */
let wl = null, wlT = 0;
async function wakeTick() {
  const need = S.wake && !document.hidden && (pracOn || schBusy() || !!schWait || sched.length > 0);
  if (need && !wl && navigator.wakeLock && Date.now() > wlT) { wlT = Date.now() + 10000; try { const w = await navigator.wakeLock.request('screen'); wl = w; w.addEventListener('release', () => { if (wl === w) { wl = null; wlT = 0; } }); } catch {} }
  else if (!need && wl) { const w = wl; wl = null; wlT = 0; w.release().catch(() => {}); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wlT = 0; wakeTick(); schTick(); } });

/* ========== ロック(曲かけの途中の誤操作を防ぐ)==========
   編集と画面の移動を止め、「つぎの人」などは2回押して初めて動く。緊急停止も出る */
let pracOn = false, pracT0 = 0, prSnap = null;
const locked = () => pracOn;
const readSessions = () => { try { return JSON.parse(LS.get('sessions') || '[]'); } catch { return []; } };
function pracLook() { document.body.classList.toggle('prac', pracOn); document.body.classList.toggle('locked', locked()); $('bPrac').innerHTML = `${ic(pracOn ? 'lock' : 'unlock')}<span>${t(pracOn ? 'p.lockOff' : 'p.lock')}</span>`; if (pracOn && view !== 'rink') setView('rink'); renderPl(); renderStage(); undoBtn(); requestAnimationFrame(sizeRink); }
function openPrac() {
  const p = curP(); if (!p?.ids.length) return toast(t('a.needOrder'), 3500);
  closePop(); layers.slice().forEach(x => x.close()); pracOn = true; pracT0 = Date.now(); prSnap = null; pickOff();
  LS.set('prac', JSON.stringify({t0: pracT0})); logOp(t('op.pracStart', {p: p.name})); if (view !== 'rink') setView('rink'); pracLook(); toast(t('p.lockOn'), 4000);
}
async function pracEnd() {
  if (!(await askBox(t('p.lockQ'), {ok: t('p.lockOff')}))) return;
  const s = readSessions(); s.push({t0: pracT0, t1: Date.now(), ops: opsLog.filter(o => o.t >= pracT0).length}); LS.set('sessions', JSON.stringify(s.slice(-20))); LS.del('prac');
  logOp(t('op.pracEnd')); pracOn = false; pracLook(); toast(t('p.lockEnd', {m: Math.round((Date.now() - pracT0) / 60000)}), 3500);
}
function tapConfirm(btn, fn) {
  if (!S.pracConfirm) return fn();
  const lab = btn.querySelector('.lb') || btn;
  if (btn.dataset.arm) { clearTimeout(+btn.dataset.arm); delete btn.dataset.arm; btn.classList.remove('arm'); lab.textContent = btn.dataset.lab; fn(); return; }
  btn.dataset.lab = lab.textContent; btn.classList.add('arm'); lab.textContent = t('prac.again');
  btn.dataset.arm = String(setTimeout(() => { delete btn.dataset.arm; btn.classList.remove('arm'); lab.textContent = btn.dataset.lab; }, 3000));
}
function snap() { const p = curP(); prSnap = {pl: ctxPl(), qi, prog: p?.prog, round: p?.round}; }
async function undoNav() {
  const s = prSnap; if (!s) return toast(t('prac.noUndo')); const p = pls.find(x => x.id === s.pl) || curP(); if (!p) return;
  await patchPl(p, {prog: s.prog || 'FP', round: s.round || 1});
  if (ctx?.type === 'pl' && ctx.id === p.id && s.qi >= 0 && s.qi < queue.length) { brkOff(); cancelGap(); playAt(s.qi, false); }
  renderPl(); updateNp(); logOp(t('op.undo')); prSnap = null; toast(t('a.wentBack'), 3500);
}
function prTimes(pl) { $('prEnd').textContent = pl && !shuffle ? clock(new Date(Date.now() + pl.end * 1000)) : '--:--'; }
const opsHtml = () => opsLog.slice(-40).reverse().map(o => { const d = new Date(o.t); return `<li><b class="n">${pad2(d.getHours())}:${pad2(d.getMinutes())}</b><span>${esc(o.x)}</span></li>`; }).join('') || `<li>${t('a.noLog')}</li>`;
function renderOps() { const x = document.getElementById('opsUl'); if (x) x.innerHTML = opsHtml(); }
$('bPrac').onclick = () => pracOn ? pracEnd() : openPrac(); $('prUndo').onclick = undoNav;
$('prLog').onclick = () => openPop($('prLog'), `<ol class="ops" id="opsUl">${opsHtml()}</ol>`, null, 'msg');

/* ========== キーボード ========== */
const comboOf = e => (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + e.code;
const keyLabel = c => c.split('+').map(x => ({ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space'})[x] || x.replace(/^Key/, '').replace(/^Digit/, '')).join(' + ');
const ACTIONS = {
  play: () => { toggle(); renderStage(); }, next: goNext, prev: goPrev,
  fwd: () => { if (curUrl) seekTo(au.currentTime + S.seekSec); }, back: () => { if (curUrl) seekTo(au.currentTime - S.seekSec); },
  volUp: () => setVol(volume + 0.05), volDown: () => setVol(volume - 0.05),
  prog: () => { const p = curP(); if (p) setProg((p.prog || 'FP') === 'FP' ? 'SP' : 'FP'); }, stop: () => { emergencyStop(); renderStage(); }, again: goAgain
};
// プレゼン用のリモコン(ページ送りのボタン)でも動かせるようにする。キーの割り当てが無いときだけ働く
const REMOTE = {PageDown: 'next', PageUp: 'again', Period: 'play', KeyB: 'play', F5: 'play'};
let keyCap = null;
addEventListener('keydown', e => {
  if (keyCap) {
    e.preventDefault(); e.stopPropagation(); if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return;
    if (e.code !== 'Escape') { const c = comboOf(e); for (const k in S.keys) if (S.keys[k] === c) S.keys[k] = ''; S.keys[keyCap] = c; saveS(); }
    keyCap = null; renderSetBody(); return;
  }
  if (e.defaultPrevented || layers.length || document.querySelector('.obo-back') || e.target.closest?.('input:not([type=range]),select,textarea') || attKeyOn(e)) return; // 出欠表の中では、矢印や数字を表のために使う
  const c = comboOf(e), a = Object.keys(S.keys).find(k => S.keys[k] === c) || (S.remote && REMOTE[c]);
  if (a) { e.preventDefault(); e.stopPropagation(); if (e.repeat && !['fwd', 'back', 'volUp', 'volDown'].includes(a)) return; ACTIONS[a](); }
}, true);
