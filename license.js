// おとばこplus お試しと利用コード
'use strict';
/* はじめて開いた日から、決めた日数(plan.txt。ふつうは30日)は、すべての機能を使える。
   そのあとは、利用コード(数字16けた。codes.js)があれば続けて全部使え、無ければ基本の曲かけだけになる。

   守ること
   ・練習の途中では、ぜったいに止めない。切り替わるのは、アプリを開いたときか、3時間以上流していないときだけ
   ・曲・スケーター・順番・きろくは消さない。書き出しも、いつでもできる
   ・売る人が plan.txt を上げまちがえても、使っている人を止めない(コードの行が1つも無いときは、前のまま使える) */
const DAY = 86400000, GRACE = 14; // GRACE:コードの期限がすぎてから、続けて使える日数
const PLAN = {price: '月額980円', days: 30, buy: '', contact: '', law: '', terms: '', privacy: '', stop: [], codes: {}};
const PLAN_KEYS = [['price', /価格|料金/], ['days', /お試し/], ['buy', /申し込み/], ['contact', /問い合わせ/], ['law', /特定商取引/], ['terms', /利用規約/], ['privacy', /プライバシー/], ['stop', /停止/]];
function planParse(txt) {
  const o = {...PLAN, buy: '', contact: '', law: '', terms: '', privacy: '', stop: [], codes: Codes.parse(txt)};
  for (const line of String(txt || '').split(/\r?\n/)) {
    const m = /^\s*([^:：#]+)[:：]\s*(.*?)\s*$/.exec(line); if (!m) continue;
    const k = PLAN_KEYS.find(([, r]) => r.test(m[1]))?.[0]; if (!k) continue;
    if (k === 'days') { const n = parseInt(m[2].normalize('NFKC'), 10); if (n >= 0 && n <= 400) o.days = n; }
    else if (k === 'stop') o.stop = m[2].normalize('NFKC').toUpperCase().split(/[\s,、]+/).filter(Boolean);
    else if (k === 'price') { if (m[2]) o.price = m[2]; } else if (['buy', 'law', 'terms', 'privacy'].includes(k)) o[k] = /^https:\/\//.test(m[2]) ? m[2] : ''; else o[k] = m[2];
  }
  return o;
}
try { Object.assign(PLAN, planParse(LS.get('plan') || '')); } catch {}

/* いまの状態。st: trial=お試し中 / paid=契約中 / basic=基本だけ。u: open=止めるまで / ever=永年 / '2027-03-31' */
const LIC = {st: 'trial', left: 30, until: 0, u: '', id: '', late: false, why: ''};
const has = () => LIC.st !== 'basic';
// スマホかどうか。保護者向けのコードだけで使う(「PC版サイトを表示」にしていても分かるよう、画面の大きさも見る)
const isPhone = () => navigator.userAgentData?.mobile === true || /iPhone|iPod|Android.+Mobile/.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
const dayStart = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return +d; };
const lic0 = {d: null, c: '', sim: false}; // d:{i, u, gone} 確かめ終わった利用コード
// 端末の時計を戻しても延びないよう、いちばん進んだ日付も覚えておく
function licNow() { const n = Date.now(), m = +LS.get('seenT') || 0; if (n > m) LS.set('seenT', String(n)); return Math.max(n, m > n + 2 * DAY ? m : n); }
function licCalc() {
  const now = licNow(); let t0 = +LS.get('t0') || 0; if (!t0) { t0 = Date.now(); LS.set('t0', String(t0)); }
  const o = {st: 'basic', left: 0, until: 0, u: '', id: '', late: false, why: ''}, d = lic0.d;
  if (lic0.sim) return {...o, why: 'trial'};
  if (d) {
    const stop = d.gone || PLAN.stop.includes(d.i), pc = Codes.phone(d.i) && !isPhone(), end = /^\d/.test(d.u) ? +new Date(d.u + 'T23:59:59') : 0; Object.assign(o, {id: d.i, u: d.u, until: end});
    if (!stop && !pc && (!end || now <= end + GRACE * DAY)) return {...o, st: 'paid', left: end ? Math.ceil((end - now) / DAY) : 0, late: !!end && now > end};
    o.why = stop ? 'stop' : pc ? 'phone' : 'end';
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
  const ch = n.st !== LIC.st || n.left !== LIC.left || n.u !== LIC.u || n.id !== LIC.id; Object.assign(LIC, n);
  if (ch && !first && typeof licUi === 'function') licUi();
}
// しるしが合う番号をさがす。永年のコードは、アプリの中にもある
const licFind = h => { for (const i in Codes.EVER) if (Codes.EVER[i] === h) return {i, u: 'ever'}; for (const i in PLAN.codes) if (PLAN.codes[i].h === h) return {i, u: PLAN.codes[i].u}; return null; };
// 覚えているコードを、いまの plan.txt と照らしあわせる
async function licSync() {
  let o = null; try { o = JSON.parse(LS.get('lic') || 'null'); } catch { LS.del('lic'); } LS.del('licd'); if (!o?.k || !Codes.ok(o.c)) { lic0.d = null; lic0.c = ''; return; }
  lic0.c = o.c; const old = {i: o.i, u: o.u}; if (!self.crypto?.subtle) { lic0.d = old; return; }
  const f = licFind(await Codes.mark(o.k)); lic0.d = f || (Object.keys(PLAN.codes).length ? {...old, gone: true} : old); if (f && (f.i !== o.i || f.u !== o.u)) LS.set('lic', JSON.stringify({...o, ...f}));
}
async function licLoad() {
  if (/^#trial-end$/.test(location.hash)) lic0.sim = true; // 売る人が、お試しが終わった画面を確かめるとき
  await licSync().catch(e => logErr('license', e)); licApply(true);
}
// 結果 {ok} か {why}。typo=打ちまちがい / net=ネットが要る / bad=登録されていない / phone=スマホ専用 / stop / end / old
async function licSet(txt) {
  const c = Codes.find(txt); if (!c) return {why: 'none'}; if (!Codes.ok(c)) return {why: 'typo'}; if (!self.crypto?.subtle) return {why: 'old'};
  try {
    const k = await Codes.key(c), h = await Codes.mark(k); let d = licFind(h), got = true; if (!d || !Codes.EVER[d.i]) { got = await planLoad(true); d = licFind(h); } // 新しく足されたコードかもしれないので、いちばん新しい plan.txt も見る
    if (!d) return {why: got ? 'bad' : 'net'}; if (PLAN.stop.includes(d.i)) return {why: 'stop'}; if (Codes.phone(d.i) && !isPhone()) return {why: 'phone'};
    if (/^\d/.test(d.u) && Date.now() > +new Date(d.u + 'T23:59:59') + GRACE * DAY) return {why: 'end'};
    lic0.d = d; lic0.c = c; lic0.sim = false; LS.set('lic', JSON.stringify({c, k, ...d})); licApply(true); return {ok: true, d};
  } catch (e) { logErr('license', e); return {why: 'bad'}; }
}
function licDrop() { lic0.d = null; lic0.c = ''; LS.del('lic'); licApply(true); }
// 値段・申し込みページ・利用コードのしるし・停止した番号は plan.txt に書く。アプリの版を上げなくても、上げ直すだけで変わる
async function planLoad(now) {
  if (!navigator.onLine) return false; try {
    const r = await fetch('plan.txt', {cache: now ? 'reload' : 'no-cache'}); if (!r.ok) return false; const txt = await r.text(); if (!/価格/.test(txt)) return false;
    const had = LS.get('plan'); LS.set('plan', txt); Object.assign(PLAN, planParse(txt)); if (now) return true;
    if (had !== txt) await licSync(); licApply(); if (typeof licUi === 'function') licUi(); return true;
  } catch { return false; }
}
