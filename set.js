// おとばこplus 設定・音質・診断・使い方・プラン・起動
'use strict';
/* ========== 設定 ========== */
const EQ_PRESETS = {flat: [0, 0, 0, 0, 0], bass: [6, 3, 0, 0, 1], vocal: [-2, 0, 3, 4, 2], rink: [-3, -2, 0, 2, 3], small: [4, 2, 0, 1, 2]};
const SET = [
  {id: 'play', n: 'p.set.play', icon: 'play', items: [{type: 'join'}, {k: 'autoNext', type: 'sw'}, {k: 'level', type: 'sw', plus: 1}, {k: 'cdOn', type: 'sw', extra: 'cd'}, {k: 'seekSec', type: 'seg', opts: [5, 10, 15]}]},
  {id: 'sound', icon: 'eq', items: [{type: 'sound'}]},
  {id: 'call', n: 'p.callT', icon: 'horn', items: [{k: 'call', type: 'seg', opts: ['off', 'name', 'full'], plus: 1, act: ['callTest', 'p.hear'], hide: () => S.call === 'off'}, {k: 'callWho', type: 'seg', opts: ['rec', 'tts'], when: () => S.call !== 'off'}, {type: 'callNote'}]},
  {id: 'look', n: 'a.lookT', icon: 'palette', items: [{type: 'tint'}, {k: 'mode', type: 'seg', opts: ['auto', 'light', 'dark']}, {k: 'fs', type: 'seg', opts: ['s', 'm', 'l', 'xl']}, {type: 'club'}, {type: 'clk'}, {type: 'wvs'}, {k: 'op', type: 'seg', opts: ['full', 'cut', 'off'], act: ['splashNow', 'a.look'], hide: () => S.op === 'off'}, {k: 'tm', type: 'seg', opts: ['left', 'el']}, {type: 'lookRes'}]},
  {id: 'display', icon: 'eye', items: [{k: 'wake', type: 'sw'}, {k: 'nextBig', type: 'sw'}, {k: 'rowTime', type: 'seg', opts: ['clock', 'cum']}, {k: 'den', type: 'seg', opts: ['compact', 'normal', 'comfy']}, {k: 'catView', type: 'seg', opts: ['list', 'icon']}, {k: 'catIcon', type: 'seg', opts: ['s', 'm', 'l'], when: () => S.catView === 'icon'}, {k: 'marquee', type: 'sw'}]},
  {id: 'prac', n: 'p.lock', icon: 'lock', items: [{k: 'pracConfirm', type: 'sw'}, {type: 'prac'}]},
  {id: 'tracks', icon: 'note', items: [{k: 'silence', type: 'sw', extra: 'scan'}, {k: 'smartSort', type: 'sw'}, {k: 'yomiOn', type: 'sw'}, {k: 'convQ', type: 'seg', opts: ['hi', 'lo'], extra: 'conv'}]},
  {id: 'keys', n: 'p.set.keys', icon: 'key', items: [{k: 'remote', type: 'sw'}, {type: 'keys'}]},
  {id: 'backup', icon: 'backup', items: [{type: 'backup'}, {k: 'bkAuto', type: 'sw'}, {k: 'bkRemind', type: 'seg', opts: [0, 7, 14, 30]}]},
  {id: 'lang', icon: 'globe', items: [{k: 'lang', type: 'seg', opts: ['ja', 'en', 'ko', 'zht', 'zhs']}]},
  {id: 'about', n: 'p.set.about', icon: 'info', items: [{type: 'about'}, {k: 'updMode', type: 'seg', opts: ['ask', 'auto']}, {type: 'diag'}]}
];
const setName = c => t(c.n || 'cat.' + c.id);
let setL = null, setCat = 'play';
function openSettings(cat) {
  closePop(); if (cat) setCat = cat === 'diag' ? 'about' : cat;
  if (!setL) {
    setL = openLayer('sheet set', `<nav id="setNav"></nav><div class="setm"><div class="sh"><h2 id="setT"></h2><button class="ib" data-x aria-label="${esc(t('close'))}">${ic('x')}</button></div><div class="sb" id="setB"></div></div>`, {onClose: () => { setL = null; keyCap = null; }});
    $('setNav').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { setCat = b.dataset.c; keyCap = null; renderSettings(); $('setB').scrollTop = 0; } };
    $('setB').addEventListener('click', onSetClick); $('setB').addEventListener('input', onSetInput);
  }
  renderSettings();
  if (cat) $('setB').scrollTop = 0;
}
function renderSettings() {
  if (!setL) return;
  $('setNav').innerHTML = SET.map(c => `<button data-c="${c.id}" class="${c.id === setCat ? 'on' : ''}">${ic(c.icon)}<span>${setName(c)}</span></button>`).join(''); $('setNav').querySelector('.on')?.scrollIntoView({block: 'nearest', inline: 'center'}); renderSetBody();
}
function swHtml(k) { return `<button class="sw${S[k] ? ' on' : ''}" data-sw="${k}" role="switch" aria-checked="${!!S[k]}" aria-label="${esc(t('set.' + k))}"><i></i></button>`; }
const segHtml = (k, opts) => `<span class="seg">${opts.map(v => `<button data-seg="${k}" data-v="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${esc(t('opt.' + k + '.' + v))}</button>`).join('')}</span>`;
const setRow = (b, d, c, more = '') => `<div class="set-r"><div class="set-l"><b>${b}</b>${d ? `<span class="set-d">${d}</span>` : ''}</div><div class="set-c">${c || ''}</div>${more}</div>`;
function renderSetBody() {
  if (!setL) return;
  const c = SET.find(x => x.id === setCat); $('setT').textContent = setName(c);
  $('setB').innerHTML = c.items.filter(i => !i.when || i.when()).map(it => {
    if (it.type === 'clk') return `<div class="set-r clkr"><div class="set-l"><b>${t('a.clkT')}</b><span class="set-d">${t('a.clkD')}</span></div><div class="clks">${['digi', 'rect', 'round', 'none'].map(k => `<button data-clk="${k}" class="${S.clk === k ? 'on' : ''}" aria-pressed="${S.clk === k}"><span class="cv">${k === 'digi' ? `<b class="n">${clock(new Date())}</b>` : k === 'none' ? '<i class="no"></i>' : `<span class="ana">${face(k)}</span>`}</span>${t('a.clk.' + k)}</button>`).join('')}</div></div>`;
    if (it.type === 'tint') return `<div class="tns" role="group" aria-label="${esc(t('a.tint'))}">${TINTS.map(k => `<button data-tn="${k}" data-tint="${k}" class="${S.tint === k ? 'on' : ''}" aria-pressed="${S.tint === k}"><span class="tm" aria-hidden="true"><i class="tr"><i></i><i></i></i><i class="to"><i></i><i></i><i></i></i><i class="td"><i></i><i></i></i></span><b>${TINT_NAME[k]}</b><small>${t('a.tint.' + k)}</small></button>`).join('')}</div>`;
    if (it.type === 'club') { const l = logoImg(); return `<div class="set-r clubr"><div class="set-l"><b>${t('a.clubT')}</b><span class="set-d">${t('a.clubD')}</span></div><div class="clubf"><button class="lgb${l ? ' has' : ''}" data-act="logoPick" aria-label="${esc(t(l ? 'a.logoCh' : 'a.logoAdd'))}">${l ? `<img src="${l}" alt="">` : ic('add') + `<span>${t('a.logo')}</span>`}</button><input type="text" id="clubIn" maxlength="24" autocomplete="off" placeholder="${esc(t('a.clubPh'))}" value="${esc(S.club)}" aria-label="${esc(t('a.clubT'))}">${l ? `<button class="tx" data-act="logoDel">${t('a.logoDel')}</button>` : ''}</div></div>`; }
    if (it.type === 'wvs') return `<div class="set-r clkr"><div class="set-l"><b>${t('a.wvsT')}</b><span class="set-d">${t('a.wvsD')}</span></div><div class="clks wvs">${['bar', 'soft', 'line'].map(k => `<button data-wvs="${k}" class="${S.wvs === k ? 'on' : ''}" aria-pressed="${S.wvs === k}"><span class="cv">${k === 'line' ? '<i class="ln"><i></i></i>' : `<canvas data-wvc="${k}"></canvas>`}</span>${t('a.wvs.' + k)}</button>`).join('')}</div></div>`;
    if (it.type === 'lookRes') return `<div class="set-r"><button class="q" data-act="lookRes">${ic('undo')}${t('a.lookRes')}</button></div>`;
    if (it.type === 'join') return joinHtml(); if (it.type === 'sound') return soundHtml();
    if (it.type === 'keys') return `<p class="set-d">${t('keysDesc')}</p>` + Object.keys(KEY_DEF).map(a => setRow(t('act.' + a), '', `<kbd class="${keyCap === a ? 'cap' : ''}">${keyCap === a ? t('pressKey') : S.keys[a] ? esc(keyLabel(S.keys[a])) : t('unset')}</kbd><button class="q sm" data-key="${a}">${t('change')}</button>`)).join('') + `<div class="set-r"><button class="q" data-act="keysReset">${t('resetDefault')}</button></div>`;
    if (it.type === 'backup') return setRow(t('bk.exp'), `${t('a.bkExpD')}<br>${t('bk.sum2', {a: tracks.length, b: skaters.length, c: pls.length, d: bkMB(tracks.reduce((x, y) => x + (y.size || 0), 0))})}<br>${esc(bkLastText())}`, `<button class="go" data-act="bkSave">${ic('backup')}${t('bk.save')}</button>${bkCanShare() ? `<button class="q" data-act="bkShare">${ic('share')}${t('bk.share')}</button>` : ''}`)
      + setRow(t('bk.imp'), t('a.bkImpD'), `<button class="q" data-act="bkPick">${ic('folder')}${t('bk.pick')}</button><button class="q" data-act="bkCheck">${ic('shield')}${t('bk.check')}</button>`)
      + (hasOrig() ? setRow(t('a.shareT'), t('a.shareD'), '') : '')
      + `<div class="bkprog" hidden><i class="bkbar"><i></i></i><button class="q sm" data-act="bkCancel">${t('bk.cancel')}</button></div><p class="bkmsg" aria-live="polite"></p>`;
    if (it.type === 'prac') { const s = readSessions(); return s.length ? setRow(t('prac.hist'), s.slice(-5).reverse().map(x => `${esc(new Date(x.t0).toLocaleString(LOCALE[L]))}　${t('prac.min', {n: Math.round((x.t1 - x.t0) / 60000)})}`).join('<br>'), '') : ''; }
    if (it.type === 'callNote') return `<p class="set-d">${t('p.callNote')}</p>`;
    if (it.type === 'diag') return `<h3 class="dgh3">${t('cat.diag')}</h3><div id="diagBody"><p class="set-d">${t('diag.loading')}</p></div>`;
    if (it.type === 'about') return setRow(t('appName'), `${t('version')} ${VERSION}<br>${esc(licLine())}`, `<button class="q" data-act="plan">${t('p.planSee')}</button>`) + setRow(t('a.help'), t('a.helpD'), `<button class="q" data-act="tut">${t('open')}</button>`) + setRow(t('storage'), esc(storeTxt), '');
    const k = it.k; let more = '';
    if (it.num && S[k]) more = `<div class="set-sub"><span>${t('set.' + it.num.k)}</span><span class="stp"><button data-num="${it.num.k}" data-d="-${it.num.step}" data-min="${it.num.min}" data-max="${it.num.max}">−</button><b>${secTxt(S[it.num.k])}</b><button data-num="${it.num.k}" data-d="${it.num.step}" data-min="${it.num.min}" data-max="${it.num.max}">+</button></span></div>`;
    if (it.extra === 'cd' && S.cdOn) more = `<div class="set-sub"><span>${t('set.cdSec')}</span>${segHtml('cdSec', [3, 5, 10])}</div>`;
    if (it.extra === 'conv') more = `<div class="set-sub" id="ffInfo"></div>`;
    if (it.extra === 'scan' && S.silence) more = `<div class="set-sub"><span id="scanInfo"></span><button class="q sm" data-act="scan">${t('scanNow')}</button></div>`;
    if (it.plus && !has()) return setRow(t('set.' + k), t('set.' + k + '.d'), `<button class="q sm" data-act="plan">${ic('lock')}${t('p.planS')}</button>`);
    return setRow(t('set.' + k), t('set.' + k + '.d'), (it.act && !it.hide?.() ? `<button class="q" data-act="${it.act[0]}">${ic('play')}${t(it.act[1])}</button>` : '') + (it.type === 'sw' ? swHtml(k) : segHtml(k, it.opts)), more);
  }).join('');
  $('setB').querySelectorAll('input[type=range]').forEach(fill); updScanInfo(); updConvUI();
  if (c.id === 'about') { diagBusy = false; diagFill(); }
  if (c.id === 'look') lookDraw(); if (c.id === 'backup') bkPaint(); if (c.id === 'play') drawJoin(); if (c.id === 'sound') startDeck();
}
const TINT_NAME = {ice: 'ICE BLUE', aurora: 'AURORA', sakura: 'SAKURA', twilight: 'TWILIGHT', noir: 'NOIR', gold: 'GOLD MEDAL'};
function lookDraw() { // 見本の波形と時計
  setHands(new Date()); const v = waveOf(nowTid()) || Array.from({length: 120}, (_, i) => 0.24 + 0.62 * Math.abs(Math.sin(i * 0.071) * Math.sin(i * 0.39 + 1)) + 0.12 * Math.sin(i * 1.7));
  document.querySelectorAll('[data-wvc]').forEach(cv => { const W = cv.clientWidth, H = cv.clientHeight, d = devicePixelRatio || 1; cv.width = W * d; cv.height = H * d; const g = cv.getContext('2d'); g.scale(d, d); paintWave(g, v, W, H, cv.dataset.wvc, W * 0.42, 0, W, 1); });
  const n = $('clubIn'); if (n) { n.oninput = () => { S.club = n.value; saveS(); applyLook(); }; n.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) n.blur(); e.stopPropagation(); }; }
}
function setTint(k) { if (k !== 'ice' && !need('look')) return; S.tint = k; saveS(); applyLook(); document.querySelectorAll('[data-tn]').forEach(b => { const on = b.dataset.tn === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
$('fLogo').onchange = async e => { // 小さくして、この端末に覚える
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f), im = new Image();
  try { im.src = u; await im.decode(); const w0 = im.naturalWidth || 256, h0 = im.naturalHeight || 256, k = Math.min(1, 256 / Math.max(w0, h0)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k)); const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height); LS.set('logo', cv.toDataURL('image/png')); if (!logoImg()) throw 0; applyLook(); renderSetBody(); toast(t('a.logoOk')); }
  catch { toast(t('a.logoNg'), 4000); } URL.revokeObjectURL(u);
};
function setVal(k, v) {
  S[k] = v; if (k === 'op') S.splash = v !== 'off'; saveS();
  if (['mode', 'fs', 'den', 'clock'].includes(k)) { applyLook(); requestAnimationFrame(sizeRink); }
  if (k === 'lang') { L = v; relabel(); renderSettings(); return; }
  if (k === 'level') applyTrackGain();
  if (k === 'smartSort') sortTracks(); if (k === 'silence' && v) scanSilence();
  if (k === 'call' && v !== 'off' && 'speechSynthesis' in window) speechSynthesis.getVoices();
  renderAll(); renderSetBody();
}
function onSetClick(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.sw) return setVal(d.sw, !S[d.sw]);
  if (d.seg) return setVal(d.seg, isNaN(+d.v) ? d.v : +d.v);
  if (d.num) return setVal(d.num, Math.max(+d.min, Math.min(+d.max, Math.round((S[d.num] + +d.d) * 2) / 2)));
  if (d.key) { keyCap = d.key; b.blur(); return renderSetBody(); }
  if (d.eqp) { S.eq = EQ_PRESETS[d.eqp].slice(); saveS(); applyEq(); return renderSetBody(); }
  if (d.clk) { S.clk = d.clk; S.clock = d.clk !== 'none'; saveS(); placeClock(); return renderSetBody(); }
  if (d.tn) return setTint(d.tn); if (d.wvs) { S.wvs = d.wvs; saveS(); uiWave(true); return renderSetBody(); }
  if (d.snd) return setSnd(d.snd); if (d.osm) return setOsMd(d.osm); if (d.lv) { S.osLv = d.lv; deckAt = performance.now(); saveS(); applyEq(); return renderSetBody(); }
  const a = d.act; if (!a) return;
  if (a === 'keysReset') { S.keys = {...KEY_DEF}; saveS(); renderSetBody(); }
  if (a === 'tut') { setL.close(); openHelp(); } if (a === 'scan') scanSilence(true); if (a === 'ffPrep') ffPrepare(); if (a === 'convAll') convert(tracks.filter(needsConv).map(x => x.id));
  if (a === 'bkSave') bkExport(false); if (a === 'bkShare') bkExport(true); if (a === 'bkCancel') bkStop = true;
  if (a === 'bkPick' || a === 'bkCheck') { bkMode = a === 'bkPick' ? 'restore' : 'check'; $('fBk').click(); }
  if (a === 'logoPick') $('fLogo').click(); if (a === 'logoDel') { LS.del('logo'); applyLook(); renderSetBody(); }
  if (a === 'lookRes') askBox(t('a.lookResQ'), {ok: t('a.lookResOk')}).then(y => { if (!y) return; Object.assign(S, {tint: 'ice', mode: 'auto', op: 'full', splash: true, wvs: 'bar', clk: 'digi', clock: true, tm: 'left'}); saveS(); applyLook(); uiWave(true); renderAll(); renderSetBody(); });
  if (a === 'splashNow') { setL.close(); playSplash(); }
  if (a === 'callTest') callSkater(skById((curP()?.ids.find(isSk) || '').slice(2)) || skaters[0] || {id: '', name: t('ex.skA')}, 'FP'); if (a === 'plan') { setL.close(); openPlan(); }
  if (a.startsWith('diag') || a === 'cacheRebuild') diagAct(a);
}
function onSetInput(e) { const r = e.target; if (r.dataset.jn) return joinInput(r); if (r.dataset.eq == null) return; S.eq[+r.dataset.eq] = +r.value; saveS(); applyEq(); fill(r); }
$('bSet').onclick = () => openSettings();

/* ========== 曲のつなぎ(フェードアウト → 曲間 → フェードイン)========== */
function joinHtml() {
  const col = (k, sec, max) => `<div class="jc${sec && !S[k] ? ' off' : ''}"><div class="jh"><b>${t(sec ? 'set.' + k : 'gap')}</b>${sec ? swHtml(k) : ''}</div><div class="jv"><input type="range" data-jn="${sec || 'gap'}" min="${sec ? 0.5 : 0}" max="${sec ? max : Math.max(max, gap)}" step="0.5" value="${sec ? S[sec] : gap}" ${sec && !S[k] ? 'disabled' : ''} aria-label="${esc(t(sec ? 'set.' + sec : 'gap'))}"><output class="n">${secTxt(sec ? S[sec] : gap)}</output></div></div>`;
  return `<section class="join"><h3>${t('a.joinT')}</h3><svg id="joinG" viewBox="0 0 640 132" aria-hidden="true"></svg><div class="jcs">${col('fadeOut', 'fadeOutSec', 5)}${col('gap', '', 10)}${col('fadeIn', 'fadeInSec', 5)}</div><p class="set-d">${t('a.joinD')}</p></section>`;
}
function joinInput(r) { const k = r.dataset.jn, v = +r.value; if (k === 'gap') setGap(v); else { S[k] = v; saveS(); } fill(r); r.nextElementSibling.textContent = secTxt(v); drawJoin(); }
function drawJoin() {
  const g = document.getElementById('joinG'); if (!g) return;
  // 横軸は秒。3つの区間が入るように、全体を同じ縮尺で描く
  const fo = S.fadeOut ? S.fadeOutSec : 0, fi = S.fadeIn ? S.fadeInSec : 0, gp = Math.min(gap, 10), k = Math.min(34, 420 / Math.max(6, fo + gp + fi)), w = (fo + gp + fi) * k, x0 = 320 - w / 2, x1 = x0 + fo * k, x2 = x1 + gp * k, x3 = x2 + fi * k, mid = 56;
  let h = '';
  for (let i = 0, x = 4; x < 638; i++, x += 7) {
    if (x > x1 && x < x2) continue; const a = x < x0 || x > x3 ? 1 : x <= x1 ? 1 - (x - x0) / (x1 - x0) : (x - x2) / (x3 - x2);
    const n = 0.42 + 0.34 * Math.abs(Math.sin(i * 1.7)) + 0.24 * Math.abs(Math.sin(i * 0.61 + 1)), y = Math.max(1.5, n * 44 * a); h += `<path d="M${x} ${mid - y}V${mid + y}" class="${x < x1 || (x <= x1 + 1 && fo) ? 'wa' : 'wb'}${a < 1 ? ' fd' : ''}"/>`;
  }
  const line = `M0 ${mid - 48}H${x0}L${x1} ${fo ? mid : mid - 48}${fo ? '' : `V${mid}`}H${x2}${fi ? `L${x3} ${mid - 48}` : `V${mid - 48}`}H640`;
  const br = (a, b, s) => b - a > 3 ? `<path class="br" d="M${a + 1.5} 112V118H${b - 1.5}V112"/><text x="${(a + b) / 2}" y="131">${s}</text>` : '';
  g.innerHTML = h + `<path class="ev" d="${line}"/>` + br(x0, x1, secTxt(fo)) + br(x1, x2, secTxt(gap)) + br(x2, x3, secTxt(fi));
}

/* ========== 音質 ========== */
const uiSnd = () => { $('bSnd').className = 'm-' + S.snd; $('bSnd').title = t('a.sndT') + (S.snd === 'os' ? ': ' + OS_NAME[S.osMd] : ''); $('bSnd').innerHTML = S.snd === 'os' && has() ? osLogo() : `${ic('eq')}<span class="lb">${t(S.snd === 'eq' ? 'a.sndEqS' : 'cat.sound')}</span>`; };
$('bSnd').onclick = () => openSettings('sound');
let sndIn = false; // OTOBAKOsound に替えた瞬間だけ、ロゴの線が走る
function setSnd(m) { if (m === 'os' && !need('sound')) return; sndIn = m === 'os' && S.snd !== 'os'; S.snd = m; S.eqOn = m === 'eq'; saveS(); applyEq(); uiSnd(); renderSetBody(); sndIn = false; logOp(t('a.sndT') + ': ' + (m === 'os' ? 'OTOBAKOsound' : t(m === 'eq' ? 'a.sndEq' : 'a.sndOff'))); }
const eqName = () => Object.keys(EQ_PRESETS).find(p => EQ_PRESETS[p].every((v, i) => v === S.eq[i]));
const osMini = m => { let d = ''; for (let i = 0; i <= 40; i++) { const f = 32 * Math.pow(500, i / 40), y = 12 - Math.max(-9, Math.min(9, osCurve(m, 'mid', f))) * 1.15; d += (i ? 'L' : 'M') + (i * 1.6).toFixed(1) + ' ' + y.toFixed(1); } return `<svg class="omc" viewBox="0 0 64 24" aria-hidden="true"><path d="M0 12H64"/><path d="${d}"/></svg>`; }; // そのモードの音色の形
function setOsMd(m) { if (S.osMd === m) return; S.osMd = m; deckAt = performance.now(); saveS(); applyEq(); document.querySelectorAll('[data-osm]').forEach(b => { const on = b.dataset.osm === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const n = document.getElementById('osNote'); if (n) n.textContent = osNote(); uiSnd(); logOp('OTOBAKOsound: ' + OS_NAME[m]); }
const osNote = () => t('a.osm.' + S.osMd + 'D') + (S.osMd === 'rink' ? (L === 'en' || L === 'ko' ? ' ' : '') + t('a.osNote') : '');
function soundHtml() {
  const m = S.snd, mode = (k, a, b) => `<button data-snd="${k}" class="md k-${k}${m === k ? ' on' : ''}" aria-pressed="${m === k}"><span class="mt">${a}</span><small>${b}</small></button>`, nm = eqName();
  const head = m === 'os' ? osLogo('big' + (sndIn ? ' in' : '')) : `<b class="dt">${t(m === 'eq' ? 'a.sndEq' : 'a.sndOff')}</b>`;
  const oms = m === 'os' ? `<div class="oms" role="group">${OS_MODES.map(k => `<button data-osm="${k}" class="${S.osMd === k ? 'on' : ''}" aria-pressed="${S.osMd === k}">${osMini(k)}<b>${OS_NAME[k]}</b><small>${t('a.osm.' + k)}</small></button>`).join('')}</div>` : '';
  let p = '';
  if (m === 'os') p = `<div class="osp"><p id="osNote" aria-live="polite">${osNote()}</p><div class="osl"><b>${t('a.osLv')}</b><span class="seg">${['lo', 'mid', 'hi'].map(l => `<button data-lv="${l}" class="${S.osLv === l ? 'on' : ''}">${t('a.osLv.' + l)}</button>`).join('')}</span></div></div>`;
  if (m === 'eq') p = `<div class="eqp"><div class="chs wrapc">${Object.keys(EQ_PRESETS).map(k => `<button data-eqp="${k}" class="${nm === k ? 'on' : ''}">${t('eqp.' + k)}</button>`).join('')}</div>
    <div class="fds">${EQF.map(([f], i) => `<div class="fd" data-fd="${i}" role="slider" tabindex="0" aria-label="${fName(f)}" aria-orientation="vertical" aria-valuemin="-12" aria-valuemax="12" aria-valuenow="${S.eq[i]}"><output class="n"></output><span class="fr"><i class="fl"></i><i class="kn"></i></span><b>${fName(f)}</b><small>${t('a.band' + i)}</small></div>`).join('')}</div></div>`;
  return `<div class="mds">${mode('os', osLogo(), t('a.sndOsD'))}${mode('eq', t('a.sndEq'), t('a.sndEqD'))}${mode('off', t('a.sndOff'), t('a.sndOffD'))}</div>
    <div class="deck m-${m}"><div class="dk-h">${head}${m === 'off' ? '' : `<button class="cmpb" id="sndHold">${t('a.hold')}</button>`}</div><canvas id="dkC"></canvas><div class="dk-f">${[60, 250, 1000, 4000, 12000].map(f => `<span style="left:${fx(f) * 100}%">${fName(f)}</span>`).join('')}</div>${oms}</div>${p}<p class="set-d">${t('a.sndTip')}</p>`;
}
const fName = f => f >= 1000 ? f / 1000 + 'kHz' : f + 'Hz', fx = f => Math.log(f / 40) / Math.log(16000 / 40), xf = x => 40 * Math.pow(400, x);
function paintFd(d) { const v = S.eq[+d.dataset.fd], y = (12 - v) / 24 * 100; d.querySelector('output').textContent = (v > 0 ? '+' : '') + v; d.setAttribute('aria-valuenow', v); d.querySelector('.kn').style.top = y + '%'; const f = d.querySelector('.fl'); f.style.top = Math.min(50, y) + '%'; f.style.height = Math.abs(50 - y) + '%'; }
function setFd(d, v) { v = Math.max(-12, Math.min(12, Math.round(v))); const i = +d.dataset.fd; if (S.eq[i] === v) return; S.eq[i] = v; paintFd(d); applyEq(); saveS(); const nm = eqName(); document.querySelectorAll('[data-eqp]').forEach(b => b.classList.toggle('on', b.dataset.eqp === nm)); }
let deckRun = 0, deckAt = -1e9;
// 音質ごとの色 [奥, 中, 先, 線]:OTOBAKOsound=金、自分で調整=氷の青、そのまま=灰色
const DECK = {os: ['#6b4312', '#e0a940', '#fff1cf', '#ffe9b8'], eq: ['#123c70', '#4f9dff', '#e4f2ff', '#cfe6ff'], off: ['#46525d', '#97a5b1', '#eef2f5', '#dbe1e6']};
function startDeck() {
  document.querySelectorAll('.fd').forEach(d => {
    paintFd(d); const r = d.querySelector('.fr'), at = e => { const b = r.getBoundingClientRect(); setFd(d, 12 - (e.clientY - b.top) / b.height * 24); };
    d.onpointerdown = e => { d.setPointerCapture(e.pointerId); d.dataset.on = 1; at(e); }; d.onpointermove = e => { if (d.dataset.on) at(e); }; d.onpointerup = d.onpointercancel = () => { delete d.dataset.on; }; d.ondblclick = () => setFd(d, 0);
    d.onkeydown = e => { const s = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1}[e.key]; if (s) { e.preventDefault(); setFd(d, S.eq[+d.dataset.fd] + s); } };
  });
  const h = document.getElementById('sndHold'); if (osHold) { osHold = false; applyEq(); }
  if (h) { const on = v => { if (osHold === v) return; osHold = v; applyEq(); h.classList.toggle('on', v); h.closest('.deck').classList.toggle('raw', v); h.textContent = t(v ? 'a.holding' : 'a.hold'); }; h.onpointerdown = e => { h.setPointerCapture(e.pointerId); on(true); }; h.onpointerup = h.onpointercancel = h.onblur = () => on(false); h.onkeydown = e => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); on(true); } }; h.onkeyup = () => on(false); h.oncontextmenu = e => e.preventDefault(); }
  // 氷の上に立つ音と、その映り込み。細い線を並べて大きさを、輪郭の線で形を見せる
  const id = ++deckRun, cv = document.getElementById('dkC'), g = cv.getContext('2d'), M = 112, v = new Float32Array(M), hold = new Float32Array(M), tone = new Float32Array(M); let data = null, last = 0, glow = 0, ca = 1, first = true;
  const curveOf = f => S.snd === 'os' ? osCurve(S.osMd, S.osLv, f) : S.snd === 'eq' ? EQF.reduce((a, [f0, ty], i) => a + bandDb(ty, f0, 0.9, S.eq[i], f), 0) : 0; let tKey = '', want = new Float32Array(M);
  const smooth = (P, y) => { P.moveTo(0, y(0)); for (let i = 0; i < M - 1; i++) { const W = cv.clientWidth, x = i / (M - 1) * W, x2 = (i + 1) / (M - 1) * W; P.quadraticCurveTo(x, y(i), (x + x2) / 2, (y(i) + y(i + 1)) / 2); } P.lineTo(cv.clientWidth, y(M - 1)); return P; };
  const frame = now => {
    if (id !== deckRun) return; if (!cv.isConnected) { osHold && (osHold = false, applyEq()); return; }
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const live = !!ana && !au.paused, mode = osHold ? 'off' : S.snd, col = DECK[mode], hz = ana ? actx.sampleRate / ana.fftSize : 1, B = Math.round(H * 0.76), up = 1 - Math.exp(-dt / 0.03), dn = 1 - Math.exp(-dt / 0.2), hd = 1 - Math.exp(-dt / 1.1); let low = 0;
    if (live) { data ||= new Float32Array(ana.frequencyBinCount); ana.getFloatFrequencyData(data); }
    const raw = new Float32Array(M);
    if (live) for (let i = 0; i < M; i++) { // 高い音ほど小さくなる分を足し、耳で聞いた印象に近づける
      const f = xf(i / (M - 1)), a = xf((i - 0.5) / (M - 1)) / hz, b = xf((i + 0.5) / (M - 1)) / hz; let d;
      if (b - a < 1.5) { const j = Math.floor(f / hz), k = f / hz - j; d = data[j] * (1 - k) + data[j + 1] * k; } else { d = -200; for (let j = Math.floor(a); j <= b && j < data.length; j++) if (data[j] > d) d = data[j]; }
      raw[i] = Math.max(0, Math.min(1, (d + 3.4 * Math.log2(f / 1000) + 82) / 60)) || 0;
    }
    for (let i = 0; i < M; i++) { const r = (raw[Math.max(0, i - 1)] + 2 * raw[i] + raw[Math.min(M - 1, i + 1)]) / 4, x = Math.pow(r, 1.55); v[i] += (x - v[i]) * (x > v[i] ? up : dn); hold[i] = Math.max(hold[i] + (v[i] - hold[i]) * hd, v[i]); if (i < M * 0.3) low += v[i] / (M * 0.3); }
    glow += (low - glow) * (1 - Math.exp(-dt / 0.06)); const top = B - 10, y = i => B - v[i] * top;
    const rs = W * 0.55, r = g.createRadialGradient(0, 0, 0, 0, 0, rs); r.addColorStop(0, col[1] + (Math.round(26 + glow * 96).toString(16).padStart(2, '0'))); r.addColorStop(1, col[1] + '00'); g.fillStyle = r; g.save(); g.translate(W / 2, B); g.scale(1, B / rs); g.fillRect(-W / 2, -rs, W, rs * 2); g.restore();
    const lg = g.createLinearGradient(0, B, 0, 8); lg.addColorStop(0, col[0]); lg.addColorStop(0.35, col[1]); lg.addColorStop(1, col[2]);
    const A = new Path2D(), R = new Path2D(), n = Math.floor(W / 4), off = (W - (n - 1) * 4) / 2; let any = false;
    for (let j = 0; j < n; j++) { const x = off + j * 4, q = x / W * (M - 1), k = Math.min(M - 2, Math.floor(q)), h = (v[k] + (v[k + 1] - v[k]) * (q - k)) * top; if (h < 1) continue; any = true; A.moveTo(x, B - 1); A.lineTo(x, B - h); R.moveTo(x, B + 3); R.lineTo(x, B + 3 + h * 0.3); }
    if (any) {
      g.lineWidth = 1.7; g.strokeStyle = lg; g.stroke(A);
      const rg = g.createLinearGradient(0, B, 0, H); rg.addColorStop(0, col[1] + '6b'); rg.addColorStop(1, col[1] + '00'); g.strokeStyle = rg; g.stroke(R);
      g.lineJoin = 'round'; g.strokeStyle = col[3] + '3d'; g.lineWidth = 1; g.stroke(smooth(new Path2D(), i => B - hold[i] * top - 2));
      const P = smooth(new Path2D(), y); g.strokeStyle = col[1] + '33'; g.lineWidth = 7; g.stroke(P); g.strokeStyle = col[2]; g.lineWidth = 1.6; g.stroke(P);
    }
    const bl = g.createLinearGradient(0, 0, W, 0); bl.addColorStop(0, col[1] + '00'); bl.addColorStop(0.5, col[2] + 'cc'); bl.addColorStop(1, col[1] + '00'); g.fillStyle = bl; g.fillRect(0, B, W, 1.2);
    // 音色の形。OTOBAKOsound では、止まっている間と、モードを替えた直後だけ見せる
    const ck = S.snd + S.osMd + S.osLv + S.eq; if (ck !== tKey) { tKey = ck; for (let i = 0; i < M; i++) want[i] = curveOf(xf(i / (M - 1))); }
    const ease = first ? 1 : 1 - Math.exp(-dt / 0.09); for (let i = 0; i < M; i++) tone[i] += (want[i] - tone[i]) * ease; first = false;
    const cw = mode === 'off' ? 0 : mode === 'eq' ? 1 : !live || now - deckAt < 1700 ? 1 : 0; ca += (cw - ca) * (1 - Math.exp(-dt / 0.16));
    if (ca > 0.02) { const m = B * 0.52, rg = mode === 'eq' ? 15 : 11; g.globalAlpha = ca; g.fillStyle = col[3] + '2e'; g.fillRect(0, m, W, 1); const P = smooth(new Path2D(), i => m - m * 0.92 * Math.tanh(tone[i] / rg)); g.strokeStyle = '#00000059'; g.lineWidth = 6; g.stroke(P); g.strokeStyle = mode === 'eq' ? '#fff' : col[2]; g.lineWidth = 2.4; g.stroke(P); g.globalAlpha = 1; }
    requestAnimationFrame(frame);
  }; requestAnimationFrame(frame);
}

/* ========== 診断 ========== */
const SHELL = {db: 'otobako-plus-shell', store: 'f'};
async function shellStatus() { // オフライン用のファイルがそろっているか
  try {
    const d = await new Promise((res, rej) => { const r = indexedDB.open(SHELL.db); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => res(r.result); r.onerror = e => { e.preventDefault(); rej(r.error); }; });
    const keys = await idbRead(d, SHELL.store, st => st.getAllKeys()); d.close(); return keys.filter(k => k.startsWith(VERSION + '/')).length;
  } catch { return 0; }
}
async function diagInfo() {
  const d = {app: 'Otobako plus', version: VERSION, schema: SCHEMA, time: new Date().toISOString(), ua: navigator.userAgent, lang: L, online: navigator.onLine, practice: pracOn, plan: LIC.st, runs: RUNS.length}, l = await storageLevel();
  d.storage = l ? {usageMB: Math.round(l.usage / 1e6), quotaMB: Math.round(l.quota / 1e6), freeMB: Math.round(l.free / 1e6), low: l.low} : null;
  try { d.persisted = await navigator.storage.persisted(); } catch { d.persisted = null; }
  try { const r = await checkIntegrity(); d.integrity = {ok: r.ok, tracks: r.tracks, files: r.files, skaters: r.skaters, playlists: r.playlists, noFile: r.noFile.length, orphan: r.orphan.length, badRef: r.badSkRef + r.badPlRef}; } catch (e) { d.integrity = {ok: false, error: scrub(e?.message || e)}; }
  d.sw = !!navigator.serviceWorker?.controller; d.offlineFiles = await shellStatus(); d.converter = ffState; d.audio = actx?.state || 'none';
  const lb = lastBk(); d.lastBackup = lb ? new Date(lb).toISOString() : null; d.errors = readLog().slice(-20); return d;
}
let diagBusy = false;
async function diagFill() {
  if (!document.getElementById('diagBody') || diagBusy) return; diagBusy = true;
  try {
    const d = await diagInfo(), x = document.getElementById('diagBody'); if (!x) return;
    const row = (k, v, bad) => `<div class="dg${bad ? ' bad' : ''}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`, I = d.integrity, st = d.storage;
    x.innerHTML = row(t('diag.ver'), VERSION) + row(t('diag.storage'), st ? t('diag.storageV', {u: st.usageMB, q: st.quotaMB, f: st.freeMB}) : '—', st?.low) + row(t('diag.persist'), d.persisted ? t('diag.yes') : t('diag.no'), d.persisted === false)
      + row(t('diag.counts'), `${t('songs')} ${I.tracks ?? '?'} / ${t('skaters')} ${I.skaters ?? '?'} / ${t('playlist')} ${I.playlists ?? '?'}`) + row(t('diag.integ'), I.ok ? t('diag.ok') : t('diag.integBad', {a: I.noFile || 0, b: I.orphan || 0, c: I.badRef || 0}), !I.ok)
      + row(t('diag.offline'), d.sw && d.offlineFiles ? t('diag.ok') : t('diag.swOff'), !(d.sw && d.offlineFiles)) + row(t('diag.lastbk'), bkLastText()) + row(t('diag.conv'), t(ffState === 'ready' ? 'cv.st.ready' : ffState === 'error' ? 'cv.st.error' : 'cv.st.none'))
      + `<h3>${t('diag.errors')}</h3>` + (d.errors.length ? `<ul class="dlog">${d.errors.slice().reverse().map(e => `<li><small>${esc(new Date(e.t).toLocaleString())}</small> ${esc(e.a)}: ${esc(e.m)}${e.i ? ' (' + esc(e.i) + ')' : ''}</li>`).join('')}</ul>` : `<p class="set-d">${t('diag.noErr')}</p>`)
      + `<div class="row wrap">${I.ok ? '' : `<button class="pri" data-act="diagRepair">${t('diag.repair')}</button>`}<button class="q" data-act="diagRun">${t('diag.rerun')}</button><button class="q" data-act="diagExport">${t('diag.export')}</button><button class="q" data-act="diagClear">${t('diag.clear')}</button><button class="q" data-act="cacheRebuild">${t('diag.rebuild')}</button></div><p class="set-d">${t('diag.privacy')}</p><p class="bkmsg" id="diagMsg" aria-live="polite"></p>`;
  } catch (e) { const x = document.getElementById('diagBody'); if (x) x.textContent = e?.message || e; } finally { diagBusy = false; }
}
async function diagAct(a) {
  const msg = m => { const x = document.getElementById('diagMsg'); if (x) x.textContent = m; };
  if (a === 'diagRun') return diagFill();
  if (a === 'diagExport') { if (pvStop()) return; bkDownload(new File([JSON.stringify(await diagInfo(), null, 2)], `otobako-plus-diag-${bkStamp()}.json`, {type: 'application/json'})); return msg(t('diag.exported')); }
  if (a === 'diagClear') { LS.del('log'); return diagFill(); }
  if (a === 'diagRepair') { if (guard() || !(await askBox(t('diag.repairQ'), {ok: t('diag.repair')}))) return; try { const r = await repairData(); dropUndo(); renderAll(); msg(t('diag.repaired', {a: r.orphans, b: r.sk, c: r.pl})); setTimeout(diagFill, 1200); } catch (e) { msg(String(e?.message || e)); } return; }
  if (a === 'cacheRebuild') { if (!navigator.onLine) return msg(t('diag.needNet')); if (!(await askBox(t('diag.rebuildQ')))) return; try { const r = await navigator.serviceWorker?.getRegistration?.(); await r?.unregister(); await new Promise(res => { const q = indexedDB.deleteDatabase(SHELL.db); q.onsuccess = q.onerror = q.onblocked = res; }); } catch (e) { logErr('sw', e); } location.reload(); }
}

/* ========== 使い方 ========== */
const TUT_SEL = [null, '#nav [data-v=songs]', '#nav [data-v=sk]', '#pList', '#how', '#bTill', '#bPP', '#bCue', '#bPrac', '#nav [data-v=rec]', '[data-rt=att]', '.tbn'], TUT_VIEW = {1: 'songs', 2: 'sk', 3: 'prep', 4: 'prep', 5: 'prep', 6: 'rink', 7: 'rink', 8: 'rink', 9: 'rec', 10: 'rec', 11: 'rec'};
let tutHl = null;
function openTut(i = 0) {
  if (locked()) return toast(t('prac.locked')); const pages = TUT[L] || TUT.ja, back0 = view;
  const L1 = openLayer('sheet tut', '', {back: 'clear', onClose: () => { tutHl?.classList.remove('hl'); tutHl = null; LS.set('seen', '1'); setView(back0); }});
  const show = k => {
    i = Math.max(0, Math.min(pages.length - 1, k)); const [h, b] = pages[i]; prepTab = i === 5 ? 'ord' : 'mem'; if (i > 8) recTab = i > 9 ? 'att' : 'run'; setView(TUT_VIEW[i] || 'rink');
    L1.box.innerHTML = sheetHtml(h, b, `<span class="cnt">${i + 1} / ${pages.length}</span><span class="sp"></span>${i ? `<button class="q" data-g="-1">${t('prev')}</button>` : ''}<button class="pri" data-g="1">${i === pages.length - 1 ? t('a.done') : t('next')}</button>`).replace('class="pri" data-g', 'class="go" data-g');
    tutHl?.classList.remove('hl'); tutHl = TUT_SEL[i] ? document.querySelector(TUT_SEL[i]) : null; if (tutHl && !tutHl.getClientRects().length) tutHl = null; tutHl?.classList.add('hl');
    L1.box.classList.toggle('lft', !!tutHl && tutHl.getBoundingClientRect().left > innerWidth / 2 - 60);
  };
  L1.box.addEventListener('click', e => { const g = e.target.closest('[data-g]')?.dataset.g; if (!g) return; i + +g >= pages.length ? L1.close() : show(i + +g); });
  L1.box.addEventListener('keydown', e => { if (e.key === 'ArrowRight' && i < pages.length - 1) show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
  show(i); L1.box.focus();
}
// 入口:チュートリアル・Q&A・フィードバック
const fbEnv = {cfg: null};
function openHelp() {
  if (locked()) return toast(t('prac.locked'));
  const card = (k, i, a, b, cls = '') => `<button class="hbc ${cls}" data-hb="${k}">${ic(i)}<span><b>${t(a)}</b><small>${t(b)}</small></span>${ic('right')}</button>`;
  const L1 = openSheet(t('a.hbT'), '<div class="hb"></div>', {cls: 'help'}), draw = () => { const h = L1.box.querySelector('.hb'); if (h) h.innerHTML = card('tut', 'book', 'a.hbTut', 'a.hbTutD') + card('qa', 'qa', 'a.hbQa', 'a.hbQaD') + (fbEnv.cfg ? card('fb', 'mail', 'a.hbFb', navigator.onLine ? 'a.hbFbD' : 'a.fbOff') : ''); };
  draw(); fbLoad().then(draw); L1.box.addEventListener('click', e => { const k = e.target.closest('[data-hb]')?.dataset.hb; if (!k) return; L1.close(); k === 'tut' ? openTut(0) : k === 'qa' ? openQa() : openFb(); });
}
const QA_ACT = ['songs', 'sk', 'prep', 'prep', 'prep', '', '', 'att', 'att', 'att', 'att', 'att', 'att', '', '', 'sound', 'sound', 'display', '', 'backup', 'backup', 'plan', 'code'];
function openQa() {
  const list = QA[L] || QA.ja, L1 = openSheet(t('a.hbQa'), `<input type="search" class="qaq" placeholder="${esc(t('a.qaFind'))}" aria-label="${esc(t('a.qaFind'))}"><div class="qal">${list.map(([q, a], i) => `<details data-q="${i}"><summary>${q}${ic('chev')}</summary><div>${a}${QA_ACT[i] ? `<button class="q" data-go="${QA_ACT[i]}">${t('a.qaGo.' + QA_ACT[i])}</button>` : ''}</div></details>`).join('')}</div><p class="none" hidden>${t('a.qaNone')}</p>`, {cls: 'help qa', foot: `<button class="q" data-bk>${t('a.hbBack')}</button>${fbEnv.cfg ? `<button class="q" data-fb>${ic('mail')}${t('a.hbFb')}</button>` : ''}`}), box = L1.box;
  box.querySelector('.qaq').oninput = e => { const w = norm(e.target.value).split(/\s+/).filter(Boolean); let n = 0; box.querySelectorAll('details').forEach((d, i) => { const h = norm(list[i].join(' ').replace(/<[^>]+>/g, '')), ok = w.every(x => h.includes(x)); d.hidden = !ok; n += ok; }); box.querySelector('.none').hidden = n > 0; };
  box.addEventListener('click', e => { if (e.target.closest('[data-bk]')) { L1.close(); return openHelp(); } if (e.target.closest('[data-fb]')) { L1.close(); return openFb(); } const g = e.target.closest('[data-go]')?.dataset.go; if (!g) return; L1.close(); if (['sound', 'display', 'backup'].includes(g)) openSettings(g); else if (g === 'plan') openPlan(); else if (g === 'code') openCode(); else if (g === 'att') { recTab = 'att'; LS.set('recTab', 'att'); setView('rec'); } else setView(g); });
}
/* フィードバック。送り先は feedback.txt に書いた Google フォーム(事前入力したリンク)。アプリの版を上げなくても、いつでも変えられる */
function fbParse(txt) {
  const u = String(txt || '').match(/https:\/\/docs\.google\.com\/forms\/d\/e\/([\w-]{20,})\/viewform\?\S+/); if (!u) return null;
  const f = {}, rest = []; for (const [k, v] of new URL(u[0]).searchParams) { if (!/^entry\.\d+$/.test(k)) continue; const r = /種類/.test(v) ? 'type' : /内容/.test(v) ? 'text' : /返信/.test(v) ? 'to' : /端末/.test(v) ? 'info' : null; if (r && !f[r]) f[r] = k; else rest.push(k); }
  f.text ||= rest[0] || f.type || f.to || f.info; if (!f.text) return null; for (const r of ['type', 'to', 'info']) if (f[r] === f.text) delete f[r]; return {url: `https://docs.google.com/forms/d/e/${u[1]}/formResponse`, f, raw: u[0]};
}
fbEnv.cfg = fbParse(LS.get('fbUrl'));
async function fbLoad() { if (!navigator.onLine) return; try { const r = await fetch('feedback.txt', {cache: 'no-cache'}); if (!r.ok && r.status !== 404) return; fbEnv.cfg = r.ok ? fbParse(await r.text()) : null; fbEnv.cfg ? LS.set('fbUrl', fbEnv.cfg.raw) : LS.del('fbUrl'); } catch {} }
const fbInfo = () => [`おとばこplus ${VERSION} ${LIC.st}`, navigator.userAgent, `${innerWidth}x${innerHeight} @${devicePixelRatio}`, L, `${S.snd}${S.snd === 'os' ? '/' + S.osMd + '/' + S.osLv : ''}`, matchMedia('(display-mode:standalone)').matches ? 'app' : 'browser'].join(' | ');
async function fbSend(kind, text, to, info) {
  const c = fbEnv.cfg, b = new URLSearchParams(), body = [c.f.type ? '' : `【${kind}】`, text, to && !c.f.to ? `返信先: ${to}` : '', info && !c.f.info ? info : ''].filter(Boolean).join('\n'); b.set(c.f.text, body); if (c.f.type) b.set(c.f.type, kind); if (c.f.to) b.set(c.f.to, to); if (c.f.info) b.set(c.f.info, info);
  const ab = new AbortController(), tm = setTimeout(() => ab.abort(), 15000); try { await fetch(c.url, {method: 'POST', mode: 'no-cors', body: b, signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer'}); } finally { clearTimeout(tm); }
}
function openFb() {
  let d = {}; try { d = JSON.parse(LS.get('fbDraft') || '{}') || {}; } catch {} let kind = +d.k || 0; const KIND = ['不具合', '要望', '感想・その他'];
  const L1 = openSheet(t('a.hbFb'), `<div class="fbf"><span class="seg fbk" role="group">${[0, 1, 2].map(i => `<button data-k="${i}">${t('a.fbK' + i)}</button>`).join('')}</span><label class="fld"><span>${t('a.fbText')}</span><textarea id="fbT" rows="6" maxlength="2000" autofocus></textarea></label><label class="fld"><span>${t('a.fbTo')}</span><input type="text" id="fbC" maxlength="120" autocomplete="email"></label><label class="fbc"><input type="checkbox" id="fbI" ${d.i === false ? '' : 'checked'}><span>${t('a.fbInfo')}<small></small></span></label><p class="mut">${t('a.fbNote')}</p></div>`, {cls: 'help fb', foot: `<span class="fbs" role="status"></span><button class="go" data-send>${ic('mail')}${t('a.fbSend')}</button>`}), box = L1.box, q = x => box.querySelector(x), T0 = q('#fbT'), C = q('#fbC'), I = q('#fbI'), st = q('.fbs'), go = q('[data-send]'); let busy = false;
  T0.value = d.t || ''; C.value = d.c || ''; q('.fbc small').textContent = fbInfo();
  const save = () => LS.set('fbDraft', JSON.stringify({k: kind, t: T0.value, c: C.value, i: I.checked})), paint = () => { box.querySelectorAll('[data-k]').forEach(b => { const on = +b.dataset.k === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); T0.placeholder = t('a.fbP' + kind); go.disabled = busy || !navigator.onLine || !T0.value.trim(); if (!busy) st.textContent = navigator.onLine ? '' : t('a.fbOffD'); };
  const net = () => { if (!box.isConnected) { removeEventListener('online', net); removeEventListener('offline', net); return; } paint(); }; addEventListener('online', net); addEventListener('offline', net);
  box.addEventListener('input', () => { save(); paint(); }); box.addEventListener('click', async e => {
    const k = e.target.closest('[data-k]'); if (k) { kind = +k.dataset.k; save(); return paint(); } if (!e.target.closest('[data-send]') || go.disabled) return;
    busy = true; paint(); st.textContent = t('a.fbBusy');
    try { await fbSend(KIND[kind], T0.value.trim(), C.value.trim(), I.checked ? fbInfo() : ''); LS.del('fbDraft'); logOp(t('a.fbDone')); q('.sb').innerHTML = `<div class="fbok">${ic('check')}<b>${t('a.fbDone')}</b><p>${t('a.fbDoneD')}</p></div>`; q('.sf').innerHTML = `<button class="pri" data-x>${t('close')}</button>`; busy = false; }
    catch { busy = false; paint(); st.textContent = t('a.fbNg'); }
  }); paint();
}
$('bHelp').onclick = openHelp;

/* ========== プラン(お試し・申し込み・利用コード)========== */
const ymdName = ms => new Date(ms).toLocaleDateString(LOCALE[L], {year: 'numeric', month: 'long', day: 'numeric'});
const licLine = () => LIC.st === 'trial' ? t('p.lnTrial', {d: new Date(LIC.until).toLocaleDateString(LOCALE[L], {month: 'long', day: 'numeric'}), n: LIC.left}) : LIC.st === 'paid' ? LIC.u === 'ever' ? t(Codes.phone(LIC.id) ? 'p.lnPar' : 'p.lnEver') : LIC.late ? t('p.lnLate', {d: ymdName(LIC.until), n: GRACE + LIC.left}) : LIC.until ? t('p.lnPaid', {d: ymdName(LIC.until)}) : t('p.lnOpen') : t(LIC.why === 'stop' ? 'p.lnStop' : LIC.why === 'phone' ? 'p.cdPhone' : LIC.why === 'end' ? 'p.lnCode' : 'p.lnEnd');
const PLUS_F = [['even', 'f.auto'], ['chart', 'f.rec'], ['att', 'f.att'], ['image', 'f.share'], ['board', 'f.board'], ['trophy', 'f.ev'], ['horn', 'f.call'], ['flag', 'f.cue'], ['vol', 'f.lv'], ['cut', 'f.edit'], ['eq', 'f.os']];
// 「月額980円」の形なら、いまの言語の書き方にする
const priceTxt = () => { const m = /^月額\s*([\d,]+)\s*円$/.exec(PLAN.price.normalize('NFKC')); return m ? t('p.perMon', {n: m[1]}) : PLAN.price; };
const PLUS_AT = {auto: 0, records: 1, att: 2, share: 3, board: 4, event: 5, call: 6, cue: 7, level: 8, edit: 9, sound: 10, look: 10, sched: 0};
function openPlan(at) {
  closePop(); const paid = LIC.st === 'paid' && !LIC.late, k = PLUS_AT[at] ?? -1, link = (u, l) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${l}</a>` : '';
  const buy = paid ? '' : `<div class="plb"><div class="plp"><b>${esc(priceTxt())}</b><small>${t('p.plUnit')}</small></div>${PLAN.buy ? `<a class="go big" href="${esc(PLAN.buy)}" target="_blank" rel="noopener">${t('p.plBuy')}</a>` : `<p class="set-d">${t('p.plSoon')}</p>`}<button class="q big" data-a="code">${ic('key')}${t('p.plCode')}</button></div><div class="plpa">${ic('phone')}<div><b>${t('p.plPar')}</b><span>${t('p.plParD')}</span></div></div>`;
  const L1 = openSheet(t('appName'), `<div class="pls ${LIC.st}">${ic(paid ? 'check' : LIC.late ? 'clock' : LIC.st === 'trial' ? 'gift' : 'lock')}<div><b>${esc(licLine())}</b><span>${t(LIC.st === 'paid' ? 'p.plPaidD' : LIC.st === 'trial' ? 'p.plTrialD' : 'p.plEndD')}</span></div></div>${paid && lic0.c ? `<div class="plc">${Codes.phone(LIC.id) ? '' : `<p class="set-d">${t('p.plShowD')}</p>`}<button class="q" data-a="show">${ic('eye')}${t('p.plShow')}</button></div>` : ''}${k >= 0 && !has() ? `<p class="plw">${t('p.plNeed', {x: t(PLUS_F[k][1])})}</p>` : ''}${buy}
    <h3>${t(paid ? 'p.plF1' : 'p.plF')}</h3><ul class="plf">${PLUS_F.map(([i, x], n) => `<li class="${n === k && !has() ? 'on' : ''}">${ic(i)}<div><b>${t(x)}</b><span>${t(x + '.d')}</span></div></li>`).join('')}</ul><p class="set-d">${t('p.plKeep')}</p><p class="pll">${[link(PLAN.terms, t('p.plTerms')), link(PLAN.privacy, t('p.plPriv')), link(PLAN.law, t('p.plLaw'))].filter(Boolean).join('')}${PLAN.contact ? `<span>${t('p.plAsk')} ${esc(PLAN.contact)}</span>` : ''}${LIC.id ? `<span>${t('p.plId')} ${esc(LIC.id)}</span><button class="tx" data-a="drop">${t('p.plDrop')}</button>` : ''}</p>`, {cls: 'plan'});
  L1.box.addEventListener('click', async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'code') { L1.close(); openCode(); } if (a === 'show') L1.box.querySelector('.plc').innerHTML = `<b class="n">${Codes.fmt(lic0.c)}</b><button class="q" data-a="copy">${ic('copy')}${t('p.copy')}</button>`; if (a === 'copy') copyTxt(Codes.fmt(lic0.c)); if (a === 'drop' && await askBox(t('p.plDropQ'), {ok: t('p.plDrop')})) { licDrop(); L1.close(); licUi(); } });
}
const copyTxt = async (s, say = 'p.copied') => { try { await navigator.clipboard.writeText(s); } catch { const x = el('', ''); x.innerHTML = '<textarea style="position:fixed;opacity:0"></textarea>'; document.body.append(x); x.firstChild.value = s; x.firstChild.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} x.remove(); if (!ok) return toast(t('p.copyNg'), 5000); } toast(t(say)); };
const CODE_NG = {none: 'p.cdNone', typo: 'p.cdTypo', net: 'p.cdNet', old: 'p.cdOld', bad: 'p.cdBad', stop: 'p.cdStop', phone: 'p.cdPhone', end: 'p.cdEnd'};
async function codeUse(txt, wait = 0) {
  const r = await licSet(txt); if (!r.ok) return t(CODE_NG[r.why] || 'p.cdBad'); if (wait) await new Promise(x => setTimeout(x, wait)); licUi(); layers.slice().forEach(x => x.close());
  openSheet(t('p.cdOkT'), `<div class="fbok">${ic('check')}<b>${esc(t('p.cdOk'))}</b><p>${esc(LIC.u === 'ever' ? t(Codes.phone(LIC.id) ? 'p.lnPar' : 'p.cdEver') : LIC.until ? t('p.cdTill', {d: ymdName(LIC.until)}) : t('p.cdOpen'))}</p></div>`, {cls: 'help', foot: `<button class="go" data-x>${t('a.done')}</button>`}); return '';
}
/* ========== 利用コードを入れるテンキー ==========
   スマホの文字入力は出さない。上の板は小さなリンクで、1けた入れるごとに、フェンスの線が1周に近づく。
   キーは氷。押すと、エッジの跡が1本ついて残る */
const KP_CUT = ['M-4 44C22 52 66 40 104 14', 'M-4 18C30 8 74 26 104 50', 'M18 66C30 36 60 18 104 26', 'M-4 34C34 22 62 30 84 66', 'M30 -6C34 26 60 46 104 48', 'M-4 52C18 24 48 12 72 -6'];
function openCode() {
  let v = Array(16).fill(''), st = '', hold = null; const at = () => v.indexOf(''), clip = self === top && !!navigator.clipboard?.readText;
  const key = (k, h, i, lab) => `<button class="kk${/\d/.test(k) ? '' : ' fn'}" data-k="${k}"${lab ? ` aria-label="${esc(lab)}"` : ''}><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">${[0, 2, 4].map(d => `<path pathLength="1" d="${KP_CUT[(i + d) % 6]}"/>`).join('')}</svg><span>${h}</span></button>`;
  const L1 = openSheet(t('p.plCode'), `<p class="mut kpd">${t('p.cdD')}</p>
    <div class="kps"><svg class="kpr" aria-hidden="true"><path/><path/></svg><div class="kpg">${[0, 1, 2, 3].map(g => `${g ? '<s></s>' : ''}<button class="kg" data-g="${g}">${'<i></i>'.repeat(4)}</button>`).join('')}</div><p class="kpm" role="status" aria-live="polite"></p></div>
    <div class="kpb">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => key(k, k, k)).join('')}${clip ? key('p', `${ic('paste')}<small>${t('p.cdPaste')}</small>`, 1, t('p.cdPaste')) : '<i></i>'}${key(0, 0, 0)}${key('b', `${ic('bksp')}<small>${t('p.cdBk')}</small>`, 3, t('p.cdBk'))}</div>`, {cls: 'codes', onClose: () => { document.removeEventListener('keydown', kd, true); document.removeEventListener('paste', ps, true); up(); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('blur', up); }}), b = L1.box, S0 = b.querySelector('.kps'), msg = b.querySelector('.kpm'), ring = b.querySelectorAll('.kpr path'), slots = [...b.querySelectorAll('.kg i')];
  const say = (s, cls = '') => { st = cls; S0.className = 'kps ' + cls; msg.textContent = s; };
  const draw = () => { const n = v.filter(Boolean).length, a = at(); slots.forEach((e, i) => { e.textContent = v[i]; e.classList.toggle('at', i === a); }); b.querySelectorAll('.kg').forEach((g, i) => { const s = v.slice(i * 4, i * 4 + 4).join(''); g.setAttribute('aria-label', t('p.cdG', {n: i + 1, v: s ? [...s].join(' ') : t('p.cdG0')})); }); b.querySelectorAll('.kpg s').forEach((x, i) => x.classList.toggle('on', v.slice(i * 4, i * 4 + 4).every(Boolean))); ring[1].style.strokeDasharray = `${n} 16`; if (st !== 'ng') { if (four()) msg.innerHTML = `<button class="q sm" data-z>${t('p.cd4')}</button>`; else msg.textContent = n ? t('p.cdLeft', {n: 16 - n}) : t('p.cdHint'); } };
  const four = () => v.slice(0, 4).every(Boolean) && !v.slice(4).some(Boolean), go4 = () => { v.fill('0', 4); draw(); go(); }; // 保護者向けの番号は、はじめの4けただけ打って決定できる(残りは0)
  msg.onclick = e => { if (e.target.closest('[data-z]') && four()) go4(); };
  const go = async () => { say(t('p.cdWait'), 'wait'); const e = await codeUse(v.join(''), 620); if (!layers.includes(L1)) return; if (e) { say(e, 'ng'); try { navigator.vibrate?.([40, 50, 40]); } catch {} } };
  const put = k => {
    if (st === 'wait' || st === 'ok') return;
    if (k === 'b') { const a = at(), i = (a < 0 ? 16 : a) - 1; if (st === 'ng') say(''); if (i >= 0) v[i] = ''; return draw(); }
    if (k === 'p') return navigator.clipboard.readText().then(fill).catch(() => say(t('p.cdNoP'), 'ng'));
    const a = at(); if (a < 0) return; if (st === 'ng') say(''); v[a] = k; draw(); if (at() < 0) go();
  };
  const fill = txt => { if (st === 'wait') return; const c = Codes.find(txt); if (!c) return say(t('p.cdNone'), 'ng'); say(''); v = [...c]; draw(); go(); };
  const hit = k => { const e = b.querySelector(`.kk[data-k="${k}"]`); if (!e) return; const c = [...e.querySelectorAll('path')], n = (e.dataset.n = (+e.dataset.n || 0) + 1) - 1, x = c[n % 3]; c.forEach(y => y.classList.remove('now')); x.classList.remove('on'); void x.getBoundingClientRect(); x.classList.add('on', 'now'); e.classList.add('dn'); setTimeout(() => e.classList.remove('dn'), 110); try { navigator.vibrate?.(8); } catch {} };
  const pad = b.querySelector('.kpb'); // 指がかさなっても取りこぼさないよう、離したときではなく、触れたときに入れる
  pad.onpointerdown = e => { const x = e.target.closest('.kk'); if (!x || e.button) return; const k = x.dataset.k; if (k === 'p') return; e.preventDefault(); hit(k); put(k); if (k === 'b') { clearInterval(hold); const t0 = Date.now(); hold = setInterval(() => { if (Date.now() - t0 > 450) put('b'); }, 90); } };
  const up = () => clearInterval(hold); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
  pad.onclick = e => { const x = e.target.closest('.kk'); if (x && (x.dataset.k === 'p' || !e.detail)) { hit(x.dataset.k); put(x.dataset.k); } }; // 貼りつけと、キーボードや読み上げからの操作
  b.querySelector('.kpg').onclick = e => { const g = e.target.closest('.kg'); if (!g || st === 'wait') return; const i = g.dataset.g * 4; if (!v.slice(i, i + 4).some(Boolean)) return; if (st === 'ng') say(''); for (let k = i; k < i + 4; k++) v[k] = ''; draw(); };
  const kd = e => { if (layers.at(-1) !== L1 || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.normalize('NFKC'); if (/^\d$/.test(k)) { e.preventDefault(); e.stopPropagation(); hit(k); put(k); } else if (k === 'Enter' && four() && st !== 'wait') { e.preventDefault(); e.stopPropagation(); go4(); } else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); e.stopPropagation(); hit('b'); put('b'); } };
  const ps = e => { if (layers.at(-1) !== L1) return; e.preventDefault(); fill(e.clipboardData?.getData('text')); }; document.addEventListener('keydown', kd, true); document.addEventListener('paste', ps, true);
  const w = S0.clientWidth, h = S0.clientHeight, p = 4, R = Math.min(h * 0.4, 58), W = w - p * 2, H = h - p * 2, d = `M${w / 2} ${p}H${p + W - R}a${R} ${R} 0 0 1 ${R} ${R}V${p + H - R}a${R} ${R} 0 0 1 ${-R} ${R}H${p + R}a${R} ${R} 0 0 1 ${-R} ${-R}V${p + R}a${R} ${R} 0 0 1 ${R} ${-R}Z`;
  ring.forEach(x => { x.setAttribute('d', d); x.setAttribute('pathLength', '16'); }); S0.style.borderRadius = R + p + 'px'; draw();
}
// 案内メールのリンク(…/#k=16けたの数字)から開いたとき
async function licFromLink() { const m = /^#k=(.+)$/.exec(decodeURIComponent(location.hash || '')); if (!m) return; history.replaceState(null, '', location.pathname + location.search); const e = await codeUse(m[1]); if (e) toast(e, 7000); }
addEventListener('hashchange', licFromLink);
function openHi() { // おとばこ・αを使っていた人が、はじめて開いたとき
  const L1 = openSheet(t('p.hiT'), `<p class="hip">${t('p.hiD', {a: tracks.length, b: skaters.length})}</p><ul class="plf">${PLUS_F.slice(0, 5).map(([i, x]) => `<li>${ic(i)}<div><b>${t(x)}</b><span>${t(x + '.d')}</span></div></li>`).join('')}</ul><p class="set-d">${t('p.hiN', {n: PLAN.days})}</p>`, {cls: 'plan', foot: `<button class="q" data-t>${t('a.hbTut')}</button><button class="go" data-x>${t('p.hiGo')}</button>`}); L1.box.querySelector('[data-t]').onclick = () => { L1.close(); openTut(0); };
}
const lastPosAt = () => RUNS.reduce((m, r) => Math.max(m, r.t), 0); // さっきまで曲かけをしていたなら、開き直しても曲かけの画面から

/* ========== 起動 ========== */
let persistNG = false, storeTxt = '';
async function storage() { const l = await storageLevel(); if (!l) return; const mb = x => x > 1e9 ? (x / 1e9).toFixed(1) + 'GB' : Math.round(x / 1e6) + 'MB'; storeTxt = t('storeUse', {u: mb(l.usage), f: mb(l.free)}) + (persistNG ? ' ' + t('notPersistT') : ''); }
const netChip = () => { $('net').hidden = navigator.onLine; $('net').textContent = t('net.off'); $('net').title = t('net.offT'); };
addEventListener('online', netChip); addEventListener('offline', netChip);
function relabel() { applyI18n(); netChip(); uiGaps(); uiSnd(); setPP(); licUi(); renderAll(); updateNp(); storage(); pracLook(); }
function bkReminder() {
  if (!S.bkRemind || !tracks.length && !attAny()) return; let first = +LS.get('first') || 0; if (!first) { first = Date.now(); LS.set('first', String(first)); }
  if (LS.get('bkr') === new Date().toDateString()) return; const days = Math.floor((Date.now() - (lastBk() || first)) / 86400000);
  if (days >= S.bkRemind) { LS.set('bkr', new Date().toDateString()); setTimeout(() => toast(t('a.bkRemind', {n: days}), 8000, {label: t('a.open'), run: () => openSettings('backup')}), 2500); }
}
(async () => {
  booted = true; await licLoad(); applyLook(); applyI18n(); netChip(); tickClock(); setView('prep'); dkSet(); $('hTr').setAttribute('d', 'M' + Array.from({length: 361}, (_, i) => { const q = i / 360 * Math.PI * 2; return `${(600 + 545 * Math.sin(2 * q + 0.9)).toFixed(1)} ${(300 + 262 * Math.sin(3 * q + 0.35)).toFixed(1)}`; }).join('L')); $('hTr').setAttribute('pathLength', '1');
  try { db = await openDB(); } catch (e) { logErr('db', e, 'open'); toast(t('noStorage'), 8000); return; }
  try { if (navigator.storage?.persist && !(await navigator.storage.persist())) persistNG = true; } catch {}
  tracks = await getAll('tracks'); try { await migrate(); } catch (e) { logErr('db', e, 'migrate'); tracks.forEach(normTrack); } sortTracks();
  skaters = (await getAll('skaters')).map(skNorm); sortSk(); pls = (await getAll('playlists')).map(plNorm);
  curPl = await getOne('kv', 'curPl'); if (!pls.find(p => p.id === curPl)) curPl = pls[0]?.id || null;
  collapsed = new Set((await getOne('kv', 'collapsed')) || []); libView = (await getOne('kv', 'libView')) === 'sk' ? 'sk' : 'songs';
  const v = await getOne('kv', 'vol'), lm = await getOne('kv', 'limit'), g = await getOne('kv', 'gap'); if (v != null) volume = v; limit = LIMITS.includes(lm) ? lm : 0; gap = g != null ? g : 1;
  shuffle = !!(await getOne('kv', 'shuffle')); repeat = (await getOne('kv', 'repeat')) || 0; const last = await getOne('kv', 'last');
  await runsInit(); await colorAll(); uiVol(); uiSnd(); applyFadeVal(); fill($('seek')); uiGaps(); setPP(); licUi();
  if (last?.queue?.length) {
    ctx = last.ctx; queue = last.queue.filter(e => isSk(e) ? skById(e.slice(2)) : byId(e)); let i = queue.indexOf(last.queue[last.qi]);
    if (queue.length === last.queue.length) i = last.qi; // 同じ人が2回出る順番でも、続きの場所を正しく戻す
    if (i >= 0) { if (shuffle) { qi = i; makeOrder(); } playAt(i, false); }
  }
  if (qi >= 0 && lastPosAt() > Date.now() - 3 * 3600e3) setView('rink'); else if (noData() && !helloOn()) { recTab = 'att'; setView('rec'); } pracLook(); renderAll(); updateNp(); storage(); sizeRink(); document.body.classList.add('ready'); sched = schRead(); schSave();
  document.fonts?.ready.then(() => { fitName(); marquee(); });
  try { const r = JSON.parse(LS.get('prac') || 'null'); if (r?.t0) { pracOn = true; pracT0 = r.t0; pracLook(); } } catch {}
  try { const m = sessionStorage.getItem('obp.restored'); if (m) { sessionStorage.removeItem('obp.restored'); toast(m, 7000); } } catch {}
  if (LS.get('rst')) await rstClean().catch(() => {}); await healFiles().catch(e => logErr('save', e, 'heal'));
  setTimeout(scanSilence, 1500); setTimeout(hashBackfill, 4000);
  checkIntegrity().then(r => { if (!r.ok) { const n = r.noFile.length + r.orphan.length + r.badSkRef + r.badPlRef; logErr('db', 'integrity', String(n)); toast(t('integ.warn', {n}), 8000, {label: t('a.open'), run: () => openSettings('diag')}); } }).catch(e => logErr('db', e, 'integrity'));
  storageLevel().then(l => { if (l?.low) toast(t('store.low'), 7000); }); bkReminder();
  await planLoad(); licFromLink(); if (!LS.get('hi')) { LS.set('hi', '1'); if (tracks.length && LIC.st === 'trial' && !LS.get('demo')) openHi(); } // はじめて開いた、おとばこ・αの利用者へ
})();

/* ========== アプリの更新(再生中・練習中には勝手に切り替えない)========== */
if ('serviceWorker' in navigator && self === top && location.protocol.startsWith('http')) { // 下見の画面では使えないので、登録しない
  const had = !!navigator.serviceWorker.controller; let pend = false, going = false, bar = null;
  const go = () => { if (going) return; going = true; leaveOk = true; try { sessionStorage.setItem('obp.noSplash', '1'); } catch {} location.reload(); }, idle = () => !isPlaying() && !wantPlay && !pracOn;
  const offer = () => {
    if (S.updMode === 'auto' && idle() && !sched.length) return go(); if (bar) return;
    bar = el('upd', `<span>${t('upd.msg')}</span><button class="q" data-a="later">${t('upd.later')}</button><button class="pri" data-a="now">${t('upd.now')}</button>`); document.body.appendChild(bar);
    bar.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'later') { bar.remove(); bar = null; } if (a === 'now' && (idle() || await askBox(t('upd.confirmPlaying'), {ok: t('upd.now')}))) go(); };
  };
  setInterval(() => { if (pend && S.updMode === 'auto' && idle() && !sched.length) go(); }, 20000);
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(reg => {
    reg.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(e => { logErr('sw', e); if (navigator.onLine) toast(t('sw.prepFail'), 7000); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { toast(t('a.offlineOk'), 4000); return; } pend = true; offer(); });
}
