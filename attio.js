// おとばこplus 出欠表を送る・きく・返事を読み取る
'use strict';
/* ========== 送る・書き出す ========== */
function openOut(b) {
  const M = attView(recM, attT, ''), up = M.days.filter(k => dd(k) >= attDay0()), fn = `${tbNm()} ${M.one ? '' : recM}`.trim();
  openMenu(b, [{ic: 'image', label: t('at.img'), sub: t('p.recImgD'), run: async () => shareSheet(await attCanvas(recM), fn)}, M.rows.length && M.days.length && {ic: 'oto', label: t('oc.out'), sub: t('oc.outD'), run: () => openOto(attSheet(recM))}, {ic: 'scan', label: t('oc.in'), sub: t('oc.inD'), run: openScan}, '-', {ic: 'grid', label: t('p.recCsv'), sub: t('p.recCsvD'), run: () => attCsv(fn)}, '-', up.length && {ic: 'msg', label: t('at.ask'), sub: t('at.askS'), run: () => openAsk('')}, {ic: 'paste', label: t('at.read'), sub: t('at.readS'), run: () => openRead('')}, attD && sesOf(dd(attD)).includes(attD) && {ic: 'share', label: t('at.resFor', {d: kName(attD)}), sub: t('at.resS'), run: () => openAttText(attD)}]);
}
const nameL = a => a.map(r => r.n + (r.x ? `(${r.x})` : '')).join(t('at.sep')), dayL = k => [kDay(k), attHm(k), DK(k)?.t].filter(Boolean).join(' ');
function attRes(k) { const ran = attRan(k), rows = attRowsOf(k), g = v => rows.filter(r => (attOf(k, r.id, attT, ran) || 'u') === v).map(r => ({n: r.n, x: DK(k)?.x?.[r.id]})); return t('at.resH', {t: tbNm()}) + '\n' + dayL(k) + '\n' + ['y', 'l', 'n', 'u'].map(v => [v, g(v)]).filter(([, a]) => a.length).map(([v, a]) => `\n${t('at.resL', {k: t('at.' + v), n: a.length, a: nameL(a)})}`).join(''); }
const txtFoot = () => { const can = self === top && !!navigator.share; return `<button class="${can ? 'q' : 'go'}" data-c>${ic('copy')}${t('p.copy')}</button>${can ? `<button class="go" data-s>${ic('share')}${t('p.send')}</button>` : ''}`; };
const txtBind = (b, x) => { b.querySelector('[data-c]').onclick = () => copyTxt(x.value); const s = b.querySelector('[data-s]'); if (s) s.onclick = () => navigator.share({text: x.value}).catch(e => { if (e?.name !== 'AbortError') copyTxt(x.value); }); };
function openAttText(k) { const L1 = openSheet(t('at.res'), `<p class="mut">${t('at.resD')}</p><textarea rows="9" class="att0">${esc(attRes(k))}</textarea>`, {cls: 'help', foot: txtFoot()}); txtBind(L1.box, L1.box.querySelector('textarea')); }

/* ========== 出欠をきく ==========
   返事のページ(reply.html)のリンクをつけると、相手は自分のスマホで ○△× を押すだけで返事の文ができる。
   サーバーは使わない。リンクに入るのは、表とクラブの名前・日にち・時間だけ(人の名前は入れない) */
const rpCan = () => self === top && location.protocol === 'https:';
function rpLink(ks) {
  // 1行め 表の名前、2行め クラブ、3行め ことば、4行めから「260105.08.12;1900-2030~内容」。時間と内容が同じ日をまとめて、リンクを短くする
  const by = new Map(), h = s => (s || '').replace(':', ''), ln = s => s.replace(/\s+/g, ' ').trim(); for (const k of ks) { const a = DK(k) || {}, q = (a.f ? h(a.f) + '-' + h(a.e) : '') + (a.t || kLab(k) && !a.f ? '~' + ln(a.t || kLab(k)) : ''), d = dd(k).replace(/-/g, '').slice(2), l = by.get(q) || by.set(q, []).get(q); l.push(d); }
  const o = [ln(tbNm()), ln(S.club), L, ...[...by].map(([q, l]) => l.map((d, i) => !i || d.slice(0, 2) !== l[i - 1].slice(0, 2) ? d : d.slice(2, 4) !== l[i - 1].slice(2, 4) ? d.slice(2) : d.slice(4)).join('.') + (q ? ';' + q : '')), '.']; // 最後の「.」は、途中で切れていないことの目印
  let b = ''; for (const c of new TextEncoder().encode(o.join('\n'))) b += String.fromCharCode(c); return new URL('reply.html', location.href).href.split(/[?#]/)[0] + '#' + btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function openAsk(k0) {
  const t0 = attDay0(), up = attView(recM, attT, '').days.filter(k => dd(k) >= t0); let one = !!k0, ln = rpCan(); if (!k0) k0 = up[0]; if (!k0) return; const many = up.length > 1;
  const L1 = openSheet(t('at.ask'), `${many ? `<span class="seg ask2">${[['1', kName(k0)], ['', t('at.askM', {n: up.length})]].map(([v, l]) => `<button data-r="${v}">${esc(l)}</button>`).join('')}</span>` : ''}<p class="mut">${t('at.askD')}</p>${rpCan() ? `<div class="tbz"><div><b>${t('at.askL')}</b><span>${t('at.askLD')}</span></div><button class="sw on" data-ln role="switch" aria-checked="true" aria-label="${esc(t('at.askL'))}"><i></i></button></div>` : `<p class="set-d">${t('at.askPv')}</p>`}<textarea rows="10" class="att0"></textarea>${rpCan() ? `<button class="tx" data-see>${t('at.askSee')}</button>` : ''}`, {cls: 'help askS', foot: txtFoot()}), b = L1.box, x = b.querySelector('textarea');
  const ks = () => one ? [k0] : up, draw = () => { const l = ks(), rn = l.map(k => [k, attRan(k)]), who = attView(recM, attT).rows.filter(r => !r.old && rn.some(([k, m]) => !attOf(k, r.id, attT, m))).map(r => r.n); x.value = [t('at.askH', {t: tbNm()}), ...l.map(dayL), '', ln ? t('at.askT1') + '\n' + rpLink(l) : t(one ? 'at.askT2' : 'at.askT3'), ...(who.length ? ['', t('at.askU', {n: who.join(t('at.sep'))})] : [])].join('\n'); b.querySelectorAll('[data-r]').forEach(e => e.classList.toggle('on', !!e.dataset.r === one)); };
  b.addEventListener('click', e => { const c = e.target.closest('button'); if (!c) return; if (c.dataset.r != null) { one = !!c.dataset.r; draw(); } if ('ln' in c.dataset) { ln = !ln; c.classList.toggle('on', ln); c.setAttribute('aria-checked', ln); draw(); } if ('see' in c.dataset) window.open(rpLink(ks()), '_blank', 'noopener'); }); txtBind(b, x); draw();
}

/* ========== 返事を読み取る ==========
   ・返事のページで作った文は、名前 → 日ごとの ○△× の順に並んでいるので、そのまま正確に読める
   ・ふつうの文(「さくら、27日は19時から行きます」など)も、名前・日にち・ことばから見当をつける
   ・表に書くのは、人が内容を見て「入れる」を押してから */
const RM = {'○': 'y', '◯': 'y', '〇': 'y', '⭕': 'y', '△': 'l', '▲': 'l', '🔺': 'l', '×': 'n', '✕': 'n', '✖': 'n', '❌': 'n', x: 'n', X: 'n'}, RMK = '○◯〇⭕△▲🔺×✕✖❌';
const RW = { // 日本語・英語・韓国語・中国語
  n: 'けっせき|欠席|お?休み|おやすみ|やすみ|休む|休ませ|(?:行|い)け(?:ません|ない|なく|ず|そうに?も?ない)|行かない|行きません|いきません|(?:出|来)られ(?:ません|ない|なく|ず)|来れ(?:ません|ない)|(?:出席|参加)でき(?:ません|ない|なく|ず)|(?:出席|参加)しま?せん|(?:出席|参加)しない|不参加|出ません|無理|難しい|むずかしい|厳しい|キャンセル|きゃんせる|\\babsent\\b|\\bmiss(?:ing)?\\b|\\bcan(?:.?t|not)\\b|\\bnot (?:coming|going|able|be)\\b|\\bunable\\b|\\bwon.?t\\b|\\bwill not\\b|결석|불참|못|수\\s?없|쉽니다|쉴게|쉬겠|缺席|請假|请假|不能|不去|不來|不来|去不了|來不了|来不了|不會|不会|不可|不參加|不参加|無法|无法|沒辦法|没办法',
  l: '遅刻|遅れ|おくれ|早退|途中|早め|午後から|午前だけ|\\d{1,2}(?:時|:\\d\\d)(?:半|\\d{1,2}分)?(?:ごろ|頃|くらい|ぐらい)?\\s*(?:から|まで|に着|につ|到着|着)|\\blate\\b|\\bleav\\w* early\\b|\\b(?:from|until|till|after) \\d{1,2}(?::\\d\\d)?(?![\\d/:]|st|nd|rd|th)(?:\\s?[ap]\\.?m\\b)?|지각|조퇴|늦|\\d{1,2}시(?:\\s?반|\\s?\\d{1,2}분)?\\s?(?:부터|까지)|遲到|迟到|晚到|晚點|晚点|早走|先走|\\d{1,2}[點点](?:半|\\d{1,2}分)?(?:到|才|以後|以后|之後|之后|走)',
  y: 'しゅっせき|出席|参加|(?:行|い)きます|(?:行|い)けます|行く|出ます|(?:出|来)られます|来れます|来ます|(?<![だとおでづ])きます|滑ります|すべります|伺います|うかがいます|大丈夫|だいじょうぶ|\\b(?:ok|present|will come|coming|be there|can come|make it|attend(?:ing|s)?|yes)\\b|출석|참석|참가|갑니다|갈게|가요|수\\s?있|옵니다|參加|會去|会去|會來|会来|能去|能來|能来|可以|沒問題|没问题'
};
const RMON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', RREL = {'今日': 0, 'きょう': 0, '本日': 0, '今天': 0, '오늘': 0, today: 0, '明日': 1, 'あした': 1, '明天': 1, '내일': 1, tomorrow: 1, '明後日': 2, 'あさって': 2, '後天': 2, '后天': 2, '모레': 2};
const RT = new RegExp(`(?<md>\\d{1,2})\\s*[/月월]\\s*(?<dy>\\d{1,2})[日號号일]?|\\b(?<mn>${RMON})[a-z]*\\.?\\s*(?<mx>\\d{1,2})(?:st|nd|rd|th)?\\b|(?<!\\d|\\d:)(?<d>\\d{1,2})(?:[日號号일]|(?:st|nd|rd|th)\\b)(?<nth>目)?|(?<rel>${Object.keys(RREL).sort((a, b) => b.length - a.length).join('|')})|(?<wd>[月火水木金土日])曜|(?:星期|週|周|禮拜|礼拜)(?<wz>[一二三四五六日天])|(?<wk>[일월화수목금토])요일|\\b(?<we>mon|tue|wed|thu|fri|sat|sun)(?:s|nes|rs|ur)?(?:days?)?\\b|(?<rest>それ以外|ほか|他|あと|残り|其他|나머지|\\bothers?\\b|\\bthe rest\\b)|(?<all>ぜんぶ|全部|すべて|全て|全日|毎回|每次|모두|전부|\\ball\\b)|(?<n>${RW.n}|[×✕✖❌])|(?<l>${RW.l}|[△▲🔺])|(?<y>${RW.y}|[○◯〇⭕])|(?<num>(?<!\\d|\\d[:/.])\\d{1,2}(?=\\s*(?:[,、・と&はもが]|$)))`, 'giu');
const rWd = g => g.wd ? '日月火水木金土'.indexOf(g.wd) : g.wz ? '日一二三四五六天'.indexOf(g.wz) % 7 : g.wk ? '일월화수목금토'.indexOf(g.wk) : g.we ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(g.we) : -1;
const rNorm = s => String(s).normalize('NFKC').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).toLowerCase(); // 文字の数を変えずに、カナ・大文字小文字をそろえる
const rGiv = g => /[a-z]/.test(g[0]) ? g[0] : g.at(-1); // 姓と名に分かれているときの、名のほう。英語の名前は、前が名
function rdNames() { // 文の中から探す名前。姓と名のあいだに空きがあるときは、名だけでも(ほかに同じ名がいなければ)さがす
  const l = attView(recM, attT, '').rows.filter(r => !r.old).map(r => [r.id, r.n]), al = Object.entries(TB.al).filter(([, i]) => l.some(r => r[0] === i)).map(([n, i]) => [i, n]), out = [], cnt = {}; for (const [, n] of l) { const g = rNorm(n).split(/\s+/); if (g.length > 1) cnt[rGiv(g)] = (cnt[rGiv(g)] || 0) + 1; }
  for (const [id, n] of [...l, ...al]) { const q = rNorm(n).trim(), g = q.split(/\s+/), re = s => [...s.replace(/\s+/g, '')].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'); out.push({id, len: q.replace(/\s+/g, '').length, re: re(q)}); if (g.length > 1 && rGiv(g).length > 1 && cnt[rGiv(g)] === 1) out.push({id, len: rGiv(g).length, re: re(rGiv(g))}); } return out.sort((a, b) => b.len - a.len);
}
// 返事に書かれた名前が、表のだれか。ぴったりでないときは fz(たしかめてもらう)
function rdWho(raw) { const q = norm(raw).replace(/(ちゃん|くん|さん|君|様|님|씨)$/, ''), l = attView(recM, attT, '').rows.filter(r => !r.old); if (!q) return {id: '', raw}; const e = l.find(r => norm(r.n) === q) || TB.al[norm(raw)] && l.find(r => r.id === TB.al[norm(raw)]); if (e) return {id: e.id, raw}; const c = l.filter(r => { const n = norm(r.n), g = rGiv(rNorm(r.n).trim().split(/\s+/)); return n.length > 1 && (q.includes(n) || n.includes(q) && q.length > 1) || g.length > 1 && q.endsWith(g); }); return {id: c.length === 1 ? c[0].id : '', raw, fz: 1}; }
function rdParse(txt, k0) {
  const t0 = attDay0(), days = (() => { const s = new Set(attView(recM, attT, '').days); if (!attOne()) for (const k of attKeys()) s.add(k); if (k0) s.add(k0); return [...s].sort(kCmp(attT)); })(), up = attView(recM, attT, '').days.filter(k => dd(k) >= t0), got = new Map(), rest = [], NM = rdNames();
  const near = (m, d) => { const l = days.filter(k => +k.slice(5, 7) === m && +k.slice(8, 10) === d); return l.sort((a, b) => Math.abs(wkd(a) - wkd(t0)) - Math.abs(wkd(b) - wkd(t0))).filter((k, i, a) => dd(k) === dd(a[0])); };
  const put1 = (who, k, v, x) => { const q = who.id || 'raw:' + norm(who.raw); if (!got.has(q)) got.set(q, {id: who.id || '', raw: who.raw || '', fz: !!who.fz, m: new Map()}); got.get(q).m.set(k, {v, x: x || ''}); };
  const uniq = [...new Set(days.map(dd))], all = () => k0 ? [k0] : up;
  /* 1つの文から、日とようすを読む。out:[[日(null は、日の指定なし), しるし, ひとこと]] pend:ようすが書かれていない日 miss:表にない日
     まず、日・ようす・「ほか」などの印に分けてから、順番を見て組み合わせる */
  const read = s => {
    const tk = [], miss = [], out = []; let dated = false;
    for (const m of s.matchAll(RT)) {
      const g = m.groups, bef = s.slice(0, m.index), aft = s.slice(m.index + m[0].length), day = l => { if (!l.length) miss.push(m[0]); tk.push({k: 'd', l, no: /^\s*(?:以外|を?除|をのぞ|は抜き|빼고|이외|제외|之外)/.test(aft) ? 'a' : /\b(?:except|but not|other than)(?: for)?(?: on)?(?: the)?\s*$|除了\s*$/.test(bef) ? 'b' : ''}); };
      if (g.num) { if (!dated) continue; g.d = g.num; } if (g.mn) { g.md = RMON.split('|').indexOf(g.mn) + 1; g.dy = g.mx; } // 「1/5、7、9は」のように、日だけつづけて書いたものも読む
      if (g.md || g.d) {
        dated = true; const c = (k0 ? days : up.length ? up : days).filter(k => +k.slice(8, 10) === +g.d); let l = g.md ? near(+g.md, +g.dy) : g.nth ? days.filter(k => dd(k) === uniq[g.d - 1]) : c.filter(k => dd(k) === dd(c[0]));
        // 「27日から」はその日より後ぜんぶ、「27日まで」はその日まで
        if (l.length && (/^(?:から|以降|부터|이후|以後|以后|起|開始|开始)/.test(aft) || /\bfrom (?:the )?$/.test(bef))) l = days.filter(k => dd(k) >= dd(l[0])); else if (l.length && (/^(?:まで|까지|為止|为止)/.test(aft) || /\b(?:until|till) (?:the )?$/.test(bef))) l = days.filter(k => dd(k) <= dd(l[0]) && dd(k) >= t0); day(l); continue;
      }
      if (g.rel) { if (!k0) { const d = dayOf(+wkd(t0) + RREL[g.rel] * DAY + 12 * 3600e3); day(days.filter(k => dd(k) === d)); } continue; }
      const w = rWd(g); if (w >= 0) { if (!k0 && !(tk.at(-1)?.k === 'd' && /\d(?:[日號号일]|st|nd|rd|th)?,?\s*\(?\s*$/.test(bef)) && !/^\)?,?\s*(?:\d{1,2}\s*[/月월]|\d{1,2}(?:st|nd|rd|th))/.test(aft)) day(up.filter(k => wkd(k).getDay() === w)); continue; } // 「1/5(火)」の曜日は、日にちのそえ書き
      if (g.rest || g.all) { tk.push({k: g.rest ? 'r' : 'a'}); continue; }
      tk.push({k: 's', v: g.n ? 'n' : g.l ? 'l' : 'y', x: g.l && /\d|早|午|途中/.test(m[0]) ? m[0].replace(/\s+/g, /[a-z]/.test(m[0]) ? ' ' : '') : ''});
    }
    // ふつうは「5日は欠席」の順。「欠席は5日と7日」のように、ようすから始まって日で終わる文は、逆に組み合わせる
    const cut = tk.findIndex(x => x.k === 'r'), kd = (cut < 0 ? tk : tk.slice(0, cut)).filter(x => /[ds]/.test(x.k)), rev = kd[0]?.k === 's' && kd.at(-1).k === 'd', chg = /変更|やっぱり|やはり|ようになり/.test(s); let pend = [], neg = [], had = false, rst = '', last = null;
    const but = () => up.filter(k => !neg.includes(k)), left = () => up.filter(k => !out.some(o => o[0]?.includes(k)) && !pend.includes(k));
    for (const x of tk) {
      if (x.k === 'd') {
        const o = rev && out.at(-1); last = null; if (x.no === 'a') { neg.push(...(o ? o[0] || [] : pend), ...x.l); pend = []; } else if (x.no || neg.length && !had) neg.push(...x.l); else if (o) o[0] = [...(o[0] || []), ...x.l]; else { pend.push(...x.l); had = true; }
        if (o && neg.length) { o[0] = but(); neg.not = o; } continue;
      }
      if (x.k !== 's') { rst = rst === 'r' ? 'r' : x.k; continue; }
      if (last && !had && !rst && !neg.length) { const o = last[1]; last[1] = x.v === 'n' ? 'n' : o === 'n' ? chg ? x.v : o : o === 'l' || x.v === 'l' ? 'l' : x.v; if (x.x && last[1] === x.v) last[2] = x.x; continue; } // 「参加予定でしたが、欠席します」
      if (rst === 'r' && !had && !out.some(o => o[0])) rst = ''; last = [neg.length ? but() : rst === 'r' ? [...pend, ...left()] : rst ? up : had ? pend : null, x.v, x.x]; if (neg.length && x.v !== 'l') out.push([neg, x.v === 'y' ? 'n' : 'y', '']); out.push(last); pend = []; neg = []; had = false; rst = ''; // 「7日以外は出席」なら、7日は欠席
    }
    if (neg.not && neg.not[1] !== 'l') out.push([neg, neg.not[1] === 'y' ? 'n' : 'y', '']); return {out, miss, pend};
  };
  const lay = (r, l) => { for (const o of r.out) if (!o[0]) o[0] = l; return r; }, apply = (who, r) => { for (const [ks, v, x] of r.out) for (const k of ks || base || all()) put1(who, k, v, x); };
  let cur = null, blk = false, wait = [], left = 0, base = null; // base:「1/5」とだけ書いた行のあとに、名前が続くとき
  for (const line of String(txt || '').split(/\r?\n/)) {
    let s = line.normalize('NFKC').replace(/\ufe0f/g, '').trim(); if (!s) { cur = base = null; continue; } const hd = /【([^】]*)】/.exec(s);
    if (hd && !/返事|確認|reply|check|답장|확인|回覆|回复|确认/i.test(hd[1]) && read(rNorm(hd[1])).out.length) s = s.replace(/[【】]/g, ' '); // 「【欠席】めい」のような、見出しつきの書き方
    else if (hd && !rdWho(hd[1]).id) { blk = true; cur = base = null; wait = []; continue; }
    const d = new RegExp(`^(\\d{1,2})[/月](\\d{1,2})日?\\s*(?:\\([^)]*\\))?\\s*(\\d{1,2}:\\d\\d)?\\s*(?:(\\S{1,60})\\s+)?([${RMK}xX])(?![a-z])\\s*(.*)$`, 'u').exec(s);
    if (d && cur) { let l = near(+d[1], +d[2]); if (l.length > 1) { const nm = d[4] && norm(d[4]), f = l.filter(k => d[3] ? hmS(DK(k)?.f) === hmS(d[3]) : nm && [DK(k)?.t, kLab(k)].some(x => x && norm(x) === nm)); l = f.length ? f : l; } if (l.length) put1(cur, l[0], RM[d[5]], d[6].trim().slice(0, 30)); else rest.push({s: line.trim(), r: null, w: t('at.rdDay', {d: `${+d[1]}/${+d[2]}`})}); continue; }
    const q = rNorm(s).replace(/^\d{1,2}:\d\d\s+/, m => ' '.repeat(m.length)), hit = [], HI = /[ぁ-ん]/, LA = /[a-z]/; for (const n of NM) for (const m of q.matchAll(new RegExp(n.re, 'gu'))) {
      const p = q[m.index - 1] || '', x = q[m.index + m[0].length] || ''; if (LA.test(m[0][0]) && LA.test(p) || LA.test(m[0].at(-1)) && LA.test(x) || n.len < 2 && (p.trim() || !/^[\s、,:はも]?$/.test(x)) || HI.test(m[0][0]) && HI.test(p) && !/[のはとがもでや]/.test(p) || HI.test(m[0].at(-1)) && HI.test(x) && !/[はがもをにのとへやでよねさちくだかおいきあ]/.test(x)) continue; // 「まりこ」の中の「りこ」、「さくらこ」の中の「さくら」は、別の人
      if (!hit.some(h => m.index < h.b && m.index + m[0].length > h.a)) hit.push({a: m.index, b: m.index + m[0].length, id: n.id}); } hit.sort((a, b) => a.a - b.a);
    if (blk && !cur && s.length <= 40 && !(hit.length && [...q.matchAll(RT)].some(m => m.groups.y || m.groups.l || m.groups.n))) { cur = rdWho(s); continue; } // 返事のページの文は、見出しや空の行のつぎが名前
    const lostT = a => { if (a.length) rest.push({s: line.trim(), r: null, w: t('at.rdDay', {d: [...new Set(a)].join('、')})}); };
    if (hit.length) {
      cur = null; const seg = hit.map((h, i) => ({id: h.id, r: read(q.slice(h.b, hit[i + 1]?.a ?? q.length))})), pre = read(q.slice(0, hit[0].a)), ms = [...pre.miss, ...seg.flatMap(x => x.r.miss)]; if (pre.out.length && !seg.some(x => x.r.out.length)) seg.at(-1).r = pre; // 「参加できません。りこ」
      for (let i = seg.length - 2; i >= 0; i--) if (!seg[i].r.out.length) { const a = seg[i].r, own = a.pend.length || a.miss.length; seg[i].r = {...a, out: seg[i + 1].r.out.map(([ks, v, x]) => [own ? a.pend : ks, v, x])}; } // 「さくらは5日、めいは7日お休みします」
      if (!seg.some(x => x.r.out.length)) { wait = seg.map(x => x.id); left = 3; if (pre.pend.length) base = pre.pend; const own = seg.at(-1).r.pend; if (own.length) base = own; lostT(ms); continue; }
      const ex = k0 ? [] : pre.out.filter(o => o[0]), f = seg[0].r; if (ex.length && f !== pre && f.out.length) seg[0].r = {...f, out: [...ex, ...f.out.map(([ks, v, x]) => [ks || up.filter(k => !ex.some(e => e[0].includes(k))), v, x])]}; // 「2日は厳しいですが、さくらは参加します」
      for (const x of seg) { if (pre.pend.length || pre.miss.length) lay(x.r, pre.pend); apply({id: x.id}, x.r); } lostT(ms); wait = []; continue; // 「5日、さくらはお休みします」
    }
    const r = read(q); if (!r.out.length) { if (r.pend.length) base = r.pend; if (left > 0) left--; else wait = []; continue; } if (wait.length && left > 0) { wait.forEach(id => apply({id}, r)); left--; continue; } if (cur) { apply(cur, r); continue; } rest.push({s: line.trim(), r: base ? lay(r, base) : r});
  }
  return {list: [...got.values()].filter(x => x.m.size), rest, up};
}
function openRead(k0) {
  const clip = self === top && !!navigator.clipboard?.readText, set = new Map(); let P = {list: [], rest: []};
  const L1 = openSheet(t('at.read'), `<p class="mut">${t('at.readD')}</p>${clip ? `<button class="q rdp" data-p>${ic('paste')}${t('at.readP')}</button>` : ''}<textarea rows="5" class="att0 rdt" placeholder="${esc(t('at.readE'))}"></textarea><div class="rdl"></div>`, {cls: 'help rd', foot: `<button class="q" data-x>${t('a.cancel')}</button><button class="go" data-ok disabled></button>`}), b = L1.box, x = b.querySelector('textarea'), out = b.querySelector('.rdl'), go = b.querySelector('[data-ok]');
  const people = attView(recM, attT, '').rows.filter(r => !r.old), who = e => e.raw && set.has(e.raw) ? set.get(e.raw) : e.id || '+', opt = (v, l, c) => `<option value="${esc(v)}" ${v === c ? 'selected' : ''}>${esc(l)}</option>`;
  const rows = () => [...P.list.map(e => ({...e, to: who(e)})), ...P.rest.flatMap((e, i) => { const v = set.get('?' + i + e.s); return e.r && v ? [{id: v, raw: '', to: v, m: new Map(e.r.out.flatMap(([ks, m, m2]) => (ks || (k0 ? [k0] : P.up)).map(k => [k, {v: m, x: m2}])))}] : []; })].filter(e => e.to !== '-' && e.m.size);
  const draw = () => {
    P = rdParse(x.value, k0); const mk = e => [...e.m].sort((p, q) => kCmp(attT)(p[0], q[0])).map(([k, o]) => `<span>${esc(kName(k))}${amk(o.v)}${o.x ? `<small>${esc(o.x)}</small>` : ''}</span>`).join('');
    out.innerHTML = P.list.map((e, i) => { const r = people.find(p => p.id === who(e)); return `<div class="rdr">${pAv(r || {n: e.raw, id: e.raw})}<div><b>${esc(r?.n || e.raw)}</b>${r && e.raw && norm(e.raw) !== norm(r.n) ? `<small>${esc(e.raw)}</small>` : ''}${r && !e.fz ? '' : `<select data-i="${i}" aria-label="${esc(t('at.rdWho'))}">${opt('+', t('at.rdNew'), who(e))}${people.map(p => opt(p.id, t('at.rdSame', {n: p.n}), who(e))).join('')}${opt('-', t('at.rdNo'), who(e))}</select>`}</div><p>${mk(e)}</p></div>`; }).join('')
      + (P.rest.length ? `<h3>${t('at.rdRest')}</h3>${P.rest.slice(0, 12).map((e, i) => `<div class="rdq"><q>${esc(e.s.slice(0, 90))}</q>${e.r ? `<select data-q="${i}" aria-label="${esc(t('at.rdWho'))}">${opt('', t('at.rdWho'), set.get('?' + i + e.s) || '')}${people.map(p => opt(p.id, p.n, set.get('?' + i + e.s) || '')).join('')}</select>` : `<small>${esc(e.w || '')}</small>`}</div>`).join('')}` : '') || (x.value.trim() ? `<p class="mut">${t('at.rdNone')}</p>` : '');
    const n = rows().length; go.disabled = !n; go.textContent = n ? t('at.rdGo', {n}) : t('at.rdGo0');
  };
  x.oninput = draw; out.onchange = e => { const s = e.target; if (s.dataset.i) set.set(P.list[s.dataset.i].raw, s.value); if (s.dataset.q) { const q = P.rest[s.dataset.q]; set.set('?' + s.dataset.q + q.s, s.value); } draw(); };
  const p = b.querySelector('[data-p]'); if (p) p.onclick = () => navigator.clipboard.readText().then(v => { if (v.trim()) { x.value = (x.value.trim() ? x.value.trimEnd() + '\n\n' : '') + v; draw(); } }).catch(() => toast(t('at.rdNoP'), 4500));
  go.onclick = async () => {
    const l = rows(), fresh = []; for (const e of l) if (e.to === '+') { e.to = 'g' + uid(); fresh.push([e.to, sNorm(e.raw).slice(0, 40)]); } const al = l.filter(e => e.raw && !fresh.some(([i]) => i === e.to) && norm(e.raw) !== norm(pOf(e.to)?.n || '')).map(e => [norm(e.raw), e.to]), tid = attT;
    if (fresh.length || al.length) tbPut(r => { const T = tid ? r.list.find(q => q.id === tid) : r.main; for (const [i, n] of fresh) { r.gs[i] = {n}; if (T) T.mem = [...(T.mem || []).filter(q => q !== i), i]; } for (const [n, i] of al) r.al[n] = i; });
    const by = new Map(); for (const e of l) for (const [k, o] of e.m) { if (!by.has(k)) by.set(k, []); by.get(k).push([e.to, o]); } await Promise.all([...by.keys()].map(k => attLoad(k.slice(0, 7))));
    const op = attStep(() => { for (const [k, a] of by) attPut(k, o => { delete o.off; for (const [i, v] of a) { o.m[i] = v.v; o.x = {...o.x, [i]: v.x}; } }); }); L1.close(); attAll(); toast(t('at.rdDone', {n: l.length}), 5000, {label: t('a.undo'), run: () => attUndo(op)});
  };
  draw(); if (wide()) x.focus();
}

/* ========== 画像と、表のファイル ========== */
// 画像に出すものだけを取り出す。この端末で画像にするときも、コードで別の端末へ送るときも、同じこの形を使う(どちらで作っても同じ画像になる)
function attSheet(ym) {
  const M = attView(ym); return {ti: `${tbNm()}  ${M.one ? tbSpan(attT) : ymName(ym)}`, sub: (attClub && attClub !== NOONE ? attClub : S.club.trim()) || '', one: M.one, past: M.past.length, days: M.days.map(k => ({k, lab: kLab(k)})), rows: M.rows.map(r => ({n: r.n, c: r.s ? COLS.indexOf(colOf(r.s)) : -1, m: M.days.map(k => M.at(k, r.id) || '')}))};
}
async function sheetCanvas(M) {
  await Promise.all(['400 24px Seed', '700 24px Seed', '400 24px SeedN', '700 24px SeedN'].map(f => document.fonts.load(f, 'あ1').catch(() => {}))); const nd = M.days.length, two = M.days.some(d => d.lab), cw = Math.max(two ? 78 : 62, Math.min(104, 640 / Math.max(1, nd))), mg = document.createElement('canvas').getContext('2d'), nw = (mg.font = '700 32px Seed,sans-serif', Math.max(310, Math.min(640, Math.ceil(Math.max(0, ...M.rows.map(r => mg.measureText(r.n).width))) + 96))), sw = M.past ? 130 : 20, W = Math.max(1080, Math.round(120 + nw + nd * cw + sw)), rh = Math.max(58, Math.min(80, 1500 / Math.max(1, M.rows.length))), y0 = 268, hh = two ? 122 : 96, H = Math.round(y0 + hh + (M.rows.length + 1) * rh + 130), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), x0 = 60 + nw;
  await sheetHead(g, W, M.ti, M.sub || t('appName'), M.from && !(M.sub && M.sub === S.club.trim())); const X = i => x0 + i * cw + cw / 2, line = y => { g.fillStyle = '#e3ebf1'; g.fillRect(60, y, W - 120, 2); };
  M.days.forEach(({k, lab}, i) => { const w = wkCls(k), mo = M.one && (!i || M.days[i - 1].k.slice(0, 7) !== k.slice(0, 7)); if (i % 2) { g.fillStyle = '#f4f8fb'; g.fillRect(X(i) - cw / 2, y0, cw, hh + (M.rows.length + 1) * rh); } g.textAlign = 'center'; g.fillStyle = w === 'su' ? SPC : w === 'sa' ? FPC : SUBC; g.font = '400 24px Seed,sans-serif'; g.fillText(wkd(k).toLocaleDateString(LOCALE[L], {weekday: 'short'}), X(i), y0 + 36); g.fillStyle = INK; g.font = `700 ${mo ? 29 : 36}px SeedN,Seed,sans-serif`; g.fillText((mo ? +k.slice(5, 7) + '/' : '') + +k.slice(8, 10), X(i), y0 + 76); if (lab) { g.fillStyle = SUBC; g.font = '400 21px Seed,sans-serif'; g.fillText(fitT(g, lab, cw - 6), X(i), y0 + 104); } });
  g.textAlign = 'right'; g.fillStyle = SUBC; g.font = '700 25px Seed,sans-serif'; if (M.past) g.fillText(t('at.y'), W - 66, y0 + 72); g.textAlign = 'left'; g.lineWidth = 5.5; g.lineCap = 'round'; g.lineJoin = 'round';
  M.rows.forEach((r, k) => {
    const y = y0 + hh + k * rh, m = y + rh / 2; line(y); g.fillStyle = COLS[r.c] || '#8a9bad'; rr(g, 60, m - 21, 50, 42, 15); g.fill(); g.fillStyle = '#fff'; g.font = '700 24px Seed,sans-serif'; g.textAlign = 'center'; g.fillText(initial(r.n), 85, m + 9); g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 32px Seed,sans-serif'; g.fillText(fitT(g, r.n, nw - 84), 128, m + 11);
    M.days.forEach((d, i) => { const v = r.m[i], c = X(i), s = 15; g.beginPath(); if (v === 'y') { g.strokeStyle = FPC; g.arc(c, m, s, 0, 7); } else if (v === 'l') { g.strokeStyle = '#9a5b00'; g.moveTo(c, m - s); g.lineTo(c + s + 1, m + s - 3); g.lineTo(c - s - 1, m + s - 3); g.closePath(); } else if (v === 'n') { g.strokeStyle = SPC; g.moveTo(c - 12, m - 12); g.lineTo(c + 12, m + 12); g.moveTo(c + 12, m - 12); g.lineTo(c - 12, m + 12); } if (v) g.stroke(); });
    if (M.past) { g.textAlign = 'right'; const z = '/' + M.past; g.font = '400 24px SeedN,Seed,sans-serif'; const zw = g.measureText(z).width; g.fillStyle = SUBC; g.fillText(z, W - 66, m + 12); g.fillStyle = INK; g.font = '700 36px SeedN,Seed,sans-serif'; g.fillText(r.m.slice(0, M.past).filter(v => v === 'y' || v === 'l').length, W - 68 - zw, m + 12); g.textAlign = 'left'; }
  });
  const yb = y0 + hh + M.rows.length * rh; g.fillStyle = INK; g.fillRect(60, yb, W - 120, 3); g.fillStyle = SUBC; g.font = '700 26px Seed,sans-serif'; g.fillText(t('at.cnt'), 66, yb + rh / 2 + 10); g.textAlign = 'center'; g.fillStyle = INK; g.font = '700 32px SeedN,Seed,sans-serif'; M.days.forEach((d, i) => { const n = M.rows.filter(r => r.m[i] === 'y' || r.m[i] === 'l').length; if (n) g.fillText(n, X(i), yb + rh / 2 + 12); }); g.textAlign = 'left';
  footT(g, W, H, `○ ${t('at.y')}   △ ${t('at.l')}   × ${t('at.n')}`); return cv;
}
const attCanvas = ym => sheetCanvas(attSheet(ym));
function attCsv(fn) {
  if (pvStop()) return; const M = attView(), q = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`, mk = {y: '○', l: '△', n: '×'}, sum = a => M.past.length ? a : []; // まだ1日も始まっていない表には、出席の数を書かない
  const l = [[t('name'), t('club'), ...M.days.map(k => kName(k)), ...sum([t('at.y'), t('at.dayN')])], ...M.rows.map(r => [r.n, r.g ? t('at.guest') : r.club, ...M.days.map(k => [mk[M.at(k, r.id)] || '', DK(k)?.x?.[r.id]].filter(Boolean).join(' ')), ...sum([r.y, M.past.length])]), [t('at.cnt'), '', ...M.days.map(k => M.cnt(k)), ...sum(['', ''])]]; bkDownload(new File(['\ufeff' + l.map(a => a.map(q).join(',')).join('\r\n')], fn.replace(/[\\/:*?"<>|\s]+/g, '_') + '.csv', {type: 'text/csv'})); toast(t('p.shSaved'));
}

/* ========== おとばこコード:出欠表を、ほかの端末のカメラで読み取る ==========
   コードの中に、出欠表そのもの(名前・日にち・○△×)が入っている。通信もサーバーも使わないので、ネットのない所でも送れる。
   読み取った端末では、元の端末と同じ画像を作る。その端末の出欠の記録には、足さない */
const OC_PG = [0x30, ...Array.from({length: 70}, (_, i) => 0x4e + i)]; // よく使う文字(カタカナと漢字)の上の桁。日本語の名前が、1文字1〜2バイトで入る
const ocStr = s => { const o = []; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i), p = OC_PG.indexOf(c >> 8); if (c >= 0x20 && c < 0x7f) o.push(c); else if (c >= 0x3041 && c <= 0x3096) o.push(0x80 + c - 0x3041); else if (p >= 0) o.push(p < 32 ? p : 0xd6 + p - 32, c & 255); else o.push(0xff, c >> 8, c & 255); } return o; };
const ocTxt = b => { let s = ''; for (let i = 0; i < b.length; i++) { const c = b[i]; s += String.fromCharCode(c >= 0x20 && c < 0x7f ? c : c >= 0x80 && c < 0xd6 ? c - 0x80 + 0x3041 : c === 0xff ? b[++i] << 8 | b[++i] : OC_PG[c < 32 ? c : c - 0xd6 + 32] << 8 | b[++i]); } return s; };
const OC_D0 = Date.UTC(2020, 0, 1), dayNo = k => { const [y, m, d] = dd(k).split('-').map(Number); return (Date.UTC(y, m - 1, d) - OC_D0) / 864e5; };
function ocPack(M) {
  const o = [1], n = v => { while (v > 127) { o.push(v & 127 | 128); v >>>= 7; } o.push(v); }, s = v => { const b = ocStr(v.slice(0, 60)); n(b.length); for (const x of b) o.push(x); }; let q = 0;
  o.push(M.one ? 1 : 0); n(Math.floor(Date.now() / 60000)); n(M.past); s(M.ti); s(M.sub); n(M.days.length); for (const d of M.days) { const k = dayNo(d.k); n((k - q) * 2 + (d.lab ? 1 : 0)); q = k; if (d.lab) s(d.lab); } n(M.rows.length); for (const r of M.rows) { o.push(r.c + 1); s(r.n); }
  let b = 0, c = 0; for (const r of M.rows) for (const m of r.m) { b = b << 2 | '-yln'.indexOf(m || '-'); if (++c === 4) { o.push(b); b = c = 0; } } if (c) o.push(b << 2 * (4 - c)); return Uint8Array.from(o);
}
function ocOpen(u) { // 中身がおかしいときは、エラーになる
  let i = 2; const n = () => { let v = 0, m = 1, b; do { b = u[i++]; if (b == null) throw new Error('oc'); v += (b & 127) * m; m *= 128; } while (b & 128); return v; }, s = () => { const l = n(); if (i + l > u.length) throw new Error('oc'); return ocTxt(u.subarray(i, i += l)); }; if (u[0] !== 1) return null;
  const at = n() * 60000, past = n(), ti = s(), sub = s(), days = [], rows = []; let q = 0, same0 = 1; for (let c = n(); c--;) { const v = n(), d = v >> 1; same0 = d || !days.length ? 1 : same0 + 1; q += d; const k = new Date(OC_D0 + q * 864e5).toISOString().slice(0, 10); days.push({k: same0 > 1 ? k + '~' + same0 : k, lab: v & 1 ? s() : ''}); }
  for (let c = n(); c--;) rows.push({c: u[i++] - 1, n: s(), m: []}); if (i + Math.ceil(rows.length * days.length / 4) > u.length) throw new Error('oc'); let c = 0; for (const r of rows) for (let d = 0; d < days.length; d++, c++) r.m.push(['', 'y', 'l', 'n'][u[i + (c >> 2)] >> 6 - 2 * (c & 3) & 3]); return {one: !!(u[1] & 1), at, past, ti, sub, days, rows, from: true};
}
const ocLoad = () => loadJs('otocode.js', () => window.OtoCode);
async function openOto(M) {
  if (!(await ocLoad())) return toast(t('link.noMod'), 4500); const data = ocPack(M); let big = false, code, i = 0, tm = 0, lock = null; const L1 = openSheet(t('oc.t'), `<div class="oto"><div class="otf"><canvas role="img" aria-label="${esc(t('oc.t'))}"></canvas></div><div class="ots"><p class="otn"><b>${esc(M.ti)}</b><span>${t('oc.sum', {r: M.rows.length, d: M.days.length})}</span></p><ol><li>${t('oc.h1')}</li><li>${t('oc.h2')}</li><li>${t('oc.h3')}</li></ol><p class="otm" hidden></p><button class="tx" data-big></button><p class="set-d">${t('oc.priv')}</p></div></div>`, {cls: 'wide otos', onClose: () => { clearInterval(tm); ro.disconnect(); removeEventListener('resize', draw); lock?.release?.().catch(() => {}); }}), b = L1.box, cv = b.querySelector('canvas'), f = b.querySelector('.otf');
  const draw = () => { const r = Math.min(3, devicePixelRatio || 1), sp = OtoCode.span(code.n), u = Math.max(2, Math.floor(f.clientWidth * r / sp)); OtoCode.draw(cv, code, i, u); cv.style.width = sp * u / r + 'px'; }; // 1マスを、ちょうど画素の整数倍にして、にじませない
  const set = () => { code = OtoCode.encode(1, data, big ? 61 : 93); i = 0; const n = code.frames.length, m = b.querySelector('.otm'); m.hidden = n < 2; m.textContent = t('oc.multi', {n}); b.querySelector('[data-big]').textContent = t(big ? 'oc.small' : 'oc.big'); b.querySelector('[data-big]').hidden = !big && code.n <= 61 && n < 2; clearInterval(tm); if (n > 1) tm = setInterval(() => { i = (i + 1) % n; draw(); }, 650); draw(); };
  const ro = new ResizeObserver(() => code && draw()); set(); ro.observe(f); addEventListener('resize', draw); b.querySelector('[data-big]').onclick = () => { big = !big; set(); }; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
}
async function otoDone(u, kind) { // 読み取れた中身を、画像にする
  let M = null; try { M = kind === 1 && ocOpen(u); } catch {} if (!M) return toast(t('oc.newer'), 6000); const cv = await sheetCanvas(M); shareSheet(cv, M.ti.replace(/\s+/g, ' '), {t: t('oc.done'), d: t('oc.doneD', {h: `${mdName(dayOf(M.at))} ${clock(new Date(M.at))}`})});
}
async function openScan() {
  if (!(await ocLoad())) return toast(t('link.noMod'), 4500); let st = null, on = true, busy = false, tm = 0; const join = new OtoCode.Join(), L1 = openSheet(t('oc.in'), `<div class="osc"><div class="osv"><video playsinline muted autoplay></video><i></i></div><p class="osm" role="status">${t('oc.wait')}</p></div>`, {cls: 'oscs', foot: `<button class="q" data-ph>${ic('image')}${t('oc.photo')}</button>`, onClose: () => { on = false; clearTimeout(tm); document.removeEventListener('visibilitychange', vis); stop(); }}), b = L1.box, v = b.querySelector('video'), msg = (k, a) => { const m = b.querySelector('.osm'), s = t(k, a); if (Date.now() < hold && /aim|near|still/.test(k)) return; hold = /noPh|phMany|newer/.test(k) ? Date.now() + 6000 : 0; if (m.textContent !== s) m.textContent = s; }; let hold = 0;
  const stop = () => { st?.getTracks().forEach(x => x.stop()); st = null; }, cv = document.createElement('canvas'), g = cv.getContext('2d', {willReadFrequently: true});
  const hit = r => { const u = join.add(r); if (r.newer) return msg('oc.newer'); if (!u) { msg('oc.got', {i: join.n, n: r.tot}); return; } if (!on) return; on = false; navigator.vibrate?.(60); L1.close(); otoDone(u, r.kind); };
  const cam = async () => { // 外側のカメラを使う。パソコンでは、ついているカメラ
    if (st || !on || self !== top) return self !== top && msg('oc.noCam'); try { st = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}}); } catch { return msg('oc.noCam'); } if (!on) return stop(); const s = st.getVideoTracks()[0].getSettings?.() || {}; v.classList.toggle('mir', s.facingMode === 'user' || !s.facingMode && matchMedia('(hover:hover)').matches); v.srcObject = st; v.play().catch(() => {}); st.getVideoTracks()[0].onended = () => { st = null; }; msg('oc.aim'); clearTimeout(tm); loop();
  };
  let miss = 0; const loop = () => { if (!on || !st) return; const w = v.videoWidth, h = v.videoHeight, t0 = performance.now(); if (w && !v.paused) { const m = Math.min(w, h), z = Math.min(m, 1200); if (cv.width !== z) cv.width = cv.height = z; g.drawImage(v, (w - m) / 2, (h - m) / 2, m, m, 0, 0, z, z); let r = null; try { r = OtoCode.read(g.getImageData(0, 0, z, z)); } catch (e) { logErr('oto', e); } if (r?.data) { miss = 0; hit(r); } else if (r) { if (++miss > 4) msg(r.cell < 4.2 ? 'oc.near' : 'oc.still'); } else if (++miss > 12 && join.n < 1) msg('oc.aim'); } tm = setTimeout(loop, Math.max(40, (performance.now() - t0) * .8)); };
  const vis = () => { if (document.hidden) stop(); else cam(); }; document.addEventListener('visibilitychange', vis);
  b.querySelector('[data-ph]').onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = async () => { const x = f.files[0]; if (!x || busy) return; busy = true; msg('oc.look'); try { const r = await otoPhoto(x); if (r && r.tot > 1) msg('oc.phMany', {n: r.tot}); else if (r) hit(r); else msg('oc.noPh'); } catch { msg('oc.noPh'); } busy = false; }; f.click(); }; cam();
}
async function otoPhoto(f) { // 撮った写真や、画面の写しから読む。大きすぎる写真は、大きさを変えながら試す
  const u = URL.createObjectURL(f), im = new Image(); im.src = u; try { await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } const cv = document.createElement('canvas'), g = cv.getContext('2d', {willReadFrequently: true}), W = im.naturalWidth, H = im.naturalHeight; for (const z of [1400, 2200, 3200, 900]) { const k = Math.min(1, z / Math.max(W, H)); cv.width = Math.round(W * k); cv.height = Math.round(H * k); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); const r = OtoCode.read(g.getImageData(0, 0, cv.width, cv.height)); if (r?.data) return r; await new Promise(q => setTimeout(q, 0)); } return null;
}
