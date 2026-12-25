// おとばこplus お試しと利用コード
'use strict';
/* はじめて開いた日から、決めた日数(plan.txt。ふつうは30日)は、すべての機能を使える。
   そのあとは、利用コードがあれば続けて全部使え、無ければ基本の曲かけだけになる。

   守ること
   ・練習の途中では、ぜったいに止めない。切り替わるのは、アプリを開いたときか、3時間以上流していないときだけ
   ・曲・スケーター・順番・きろくは消さない。書き出しも、いつでもできる

   利用コード = "OBP1." + 内容 + "." + 署名
   署名は、kanri.html で作った合いかぎを持つ人だけが作れる。アプリは plan.txt の「公開かぎ」で本物かを確かめるので、ネットは要らない */
const DAY = 86400000, GRACE = 14; // GRACE:コードの期限がすぎてから、続けて使える日数
const PLAN = {price: '月額980円', days: 30, buy: '', contact: '', law: '', terms: '', privacy: '', key: '', stop: []};
const PLAN_KEYS = [['price', /価格|料金/], ['days', /お試し/], ['buy', /申し込み/], ['contact', /問い合わせ/], ['law', /特定商取引/], ['terms', /利用規約/], ['privacy', /プライバシー/], ['key', /公開かぎ/], ['stop', /停止/]];
function planParse(txt) {
  const o = {...PLAN, buy: '', contact: '', law: '', terms: '', privacy: '', key: '', stop: []};
  for (const line of String(txt || '').split(/\r?\n/)) {
    const m = /^\s*([^:：#]+)[:：]\s*(.*?)\s*$/.exec(line); if (!m) continue;
    const k = PLAN_KEYS.find(([, r]) => r.test(m[1]))?.[0]; if (!k) continue;
    if (k === 'days') { const n = parseInt(m[2].normalize('NFKC'), 10); if (n >= 0 && n <= 400) o.days = n; }
    else if (k === 'stop') o.stop = m[2].split(/[\s,、]+/).filter(Boolean);
    else if (k === 'price') { if (m[2]) o.price = m[2]; } else if (['buy', 'law', 'terms', 'privacy'].includes(k)) o[k] = /^https:\/\//.test(m[2]) ? m[2] : ''; else o[k] = m[2];
  }
  return o;
}
try { Object.assign(PLAN, planParse(LS.get('plan') || '')); } catch {}

const b64 = {
  enc: u => { let s = ''; for (const c of new Uint8Array(u)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
};
const codeOf = txt => /OBP1\.([\w-]{20,900})\.([\w-]{86})/.exec(String(txt || '').replace(/\s+/g, '')); // メールの文章ごと貼っても、中のコードを見つける
// 結果 {ok, why, d:{i:番号, n:クラブ名, u:'2027-12-31'}, code}
async function codeCheck(txt) {
  const m = codeOf(txt); if (!m) return {why: 'none'};
  if (!PLAN.key) return {why: 'nokey'};
  if (!self.crypto?.subtle) return {why: 'old'};
  try {
    const key = await crypto.subtle.importKey('raw', b64.dec(PLAN.key), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']);
    if (!(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, key, b64.dec(m[2]), new TextEncoder().encode('OBP1.' + m[1])))) return {why: 'bad'};
    const d = JSON.parse(new TextDecoder().decode(b64.dec(m[1])));
    if (!d.i || !/^\d{4}-\d\d-\d\d$/.test(d.u)) return {why: 'bad'};
    return {ok: true, d, code: m[0]};
  } catch (e) { logErr('license', e); return {why: 'bad'}; }
}

/* いまの状態。st: trial=お試し中 / paid=契約中 / basic=基本だけ */
const LIC = {st: 'trial', left: 30, until: 0, name: '', id: '', late: false, why: ''};
const has = () => LIC.st !== 'basic';
const dayStart = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return +d; };
const lic0 = {d: null, sim: false}; // 確かめ終わった利用コードの中身
// 端末の時計を戻しても延びないよう、いちばん進んだ日付も覚えておく
function licNow() { const n = Date.now(), m = +LS.get('seenT') || 0; if (n > m) LS.set('seenT', String(n)); return Math.max(n, m > n + 2 * DAY ? m : n); }
function licCalc() {
  const now = licNow(); let t0 = +LS.get('t0') || 0; if (!t0) { t0 = Date.now(); LS.set('t0', String(t0)); }
  const o = {st: 'basic', left: 0, until: 0, name: '', id: '', late: false, why: ''};
  if (lic0.sim) return {...o, why: 'trial'};
  if (lic0.d) {
    const end = +new Date(lic0.d.u + 'T23:59:59'), stop = PLAN.stop.includes(lic0.d.i);
    Object.assign(o, {name: lic0.d.n || '', id: lic0.d.i, until: end});
    if (!stop && now <= end + GRACE * DAY) return {...o, st: 'paid', left: Math.ceil((end - now) / DAY), late: now > end};
    o.why = stop ? 'stop' : 'end';
  } else o.why = 'trial';
  const te = dayStart(t0) + PLAN.days * DAY; // 夜おそくの貸切でも途中で切れないよう、最後の日の次の朝6時まで使える
  if (PLAN.days > 0 && now < te + 6 * 3600e3) return {...o, st: 'trial', left: Math.max(1, Math.ceil((te - now) / DAY)), until: te - 1};
  return o;
}
let lastBusy = Date.now();
const licBusy = () => isPlaying() || wantPlay || !!gapT || !!brk || (typeof pracOn !== 'undefined' && pracOn);
// 良くなるほうへはすぐに、減るほうへは、流していないときだけ切り替える
function licApply(first) {
  if (licBusy()) lastBusy = Date.now();
  const n = licCalc(), down = n.st === 'basic' && LIC.st !== 'basic';
  if (down && !first && Date.now() - lastBusy < 3 * 3600e3) return;
  const ch = n.st !== LIC.st || n.left !== LIC.left || n.name !== LIC.name; Object.assign(LIC, n);
  if (ch && !first && typeof licUi === 'function') licUi();
}
async function licLoad() {
  if (/^#trial-end$/.test(location.hash)) lic0.sim = true; // 売る人が、お試しが終わった画面を確かめるとき
  const c = LS.get('lic'); if (c) { const r = await codeCheck(c); if (r.ok) lic0.d = r.d; else if (r.why === 'nokey' && LS.get('licd')) { try { lic0.d = JSON.parse(LS.get('licd')); } catch {} } }
  licApply(true);
}
async function licSet(txt) {
  const r = await codeCheck(txt); if (!r.ok) return r;
  if (PLAN.stop.includes(r.d.i)) return {why: 'stop'};
  if (Date.now() > +new Date(r.d.u + 'T23:59:59') + GRACE * DAY) return {why: 'end'};
  lic0.d = r.d; lic0.sim = false; LS.set('lic', r.code); LS.set('licd', JSON.stringify(r.d)); licApply(true); return r;
}
function licDrop() { lic0.d = null; LS.del('lic'); LS.del('licd'); licApply(true); }
// 値段・申し込みページ・停止した人は plan.txt に書く。アプリの版を上げなくても、上げ直すだけで変わる
async function planLoad() {
  if (!navigator.onLine) return; try {
    const r = await fetch('plan.txt', {cache: 'no-cache'}); if (!r.ok) return; const txt = await r.text(); if (!/価格|公開かぎ/.test(txt)) return;
    const had = LS.get('plan'); LS.set('plan', txt); Object.assign(PLAN, planParse(txt));
    if (had !== txt && LS.get('lic')) { const v = await codeCheck(LS.get('lic')); lic0.d = v.ok ? v.d : null; }
    licApply(); if (typeof licUi === 'function') licUi();
  } catch {}
}
