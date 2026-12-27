// おとばこplus 利用コード(数字16けた)の決まり。アプリ(license.js)と管理画面(kanri.html)の両方で使う
'use strict';
/* コード = 数字16けた。4けたずつ区切って見せる。最後の1けたは、打ちまちがいに気づくための数字(Damm の方法)。

   コードそのものは、公開する場所のどこにも書かない。書くのは「しるし」だけ。
     かぎ   = PBKDF2-SHA256(コード, 31万回) の先頭16バイト … 使っている端末だけが覚える
     しるし = SHA-256(かぎ) の先頭16バイト                … plan.txt と、下の EVER に書く
   しるしから、コードには戻せない */
const Codes = (() => {
  // 永年のコード。plan.txt に何が書いてあっても、ずっと使える(止めるときだけ、plan.txt の「停止した番号」に E1 などと書く)
  const EVER = {E1: 'glyTcAq2qLsHYeUXu3lxNA', E2: 'Yvdd743n4-lCwtCSg728Rg', E3: 'Ko9DJ4v9E-meeV4NYx4YUw',
    P1: 'A9FmUDO4Xx-IDLPa62roaA'}; // P で始まる番号は保護者向け。スマホでだけ使える
  // 保護者向けのコードは、はじめの4けただけで、残りは0(打つのは4けたで済む)。打ちまちがいを見つける数字は入っていない
  const short = s => /^\d{4}0{12}$/.test(s) && !/^0{4}/.test(s), phone = i => /^P/.test(i || '');
  const SALT = 'otobako-plus/1', N = 310000, T = ['0317598642', '7092154863', '4206871359', '1750983426', '6123045978', '3674209581', '5869720134', '8945362017', '9438617205', '2581436790'];
  const damm = s => { let c = 0; for (const x of s) c = +T[c][+x]; return c; };
  const ok = s => /^\d{16}$/.test(s) && (damm(s) === 0 || short(s));
  const utf = s => new TextEncoder().encode(s), b64 = u => { let s = ''; for (const c of new Uint8Array(u)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  // メールの文章ごと貼っても、中の番号を見つける。全角の数字や、つなぎの線の種類は問わない
  function find(txt) {
    const s = String(txt || '').normalize('NFKC'), f4 = /^\s*(\d{4})\s*$/.exec(s); let first = ''; if (f4) return f4[1] + '0'.repeat(12);
    for (const g of ['[ \\-‐-―−ー]?', '[\\s\\-‐-―−ー・.,_]*']) { // まず、ふつうの書き方だけをさがす。無ければ、行が分かれていても拾う
      const re = new RegExp(`(?:^|\\D)(\\d{4})${g}(\\d{4})${g}(\\d{4})${g}(\\d{4})(?!\\d)`, 'g'); let m;
      while ((m = re.exec(s))) { const c = m.slice(1).join(''); if (ok(c)) return c; first = first || c; re.lastIndex = m.index + 1; }
    } return first;
  }
  const fmt = c => String(c).replace(/(\d{4})(?=\d)/g, '$1-');
  function make() { // 新しい番号。同じ数字が4つ続く、打ちにくいものは使わない
    for (;;) { const r = [...crypto.getRandomValues(new Uint8Array(64))].filter(x => x < 250).map(x => x % 10).slice(0, 15); if (r.length < 15 || !r[0]) continue; const s = r.join(''), c = s + damm(s); if (!/(\d)\1{3}/.test(c)) return c; }
  }
  async function key(c) { const k = await crypto.subtle.importKey('raw', utf(c), 'PBKDF2', false, ['deriveBits']); return b64(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: utf(SALT), iterations: N}, k, 128)); }
  async function mark(k) { return b64((await crypto.subtle.digest('SHA-256', utf(k))).slice(0, 16)); }
  /* plan.txt の1行:「番号 期限 しるし」。期限は、止めるまで(open)・永年(ever)・日付 */
  const word = {open: '止めるまで', ever: '永年'}, line = (i, u, h) => `${i} ${word[u] || u} ${h}`;
  const parse = txt => { const o = {}; for (const m of String(txt || '').matchAll(/^[ \t]*([A-Z]?\d{1,5})[ \t]+(止めるまで|永年|\d{4}-\d\d-\d\d)[ \t]+([\w-]{22})[ \t]*\r?$/gm)) o[m[1]] = {u: m[2] === '永年' ? 'ever' : m[2] === '止めるまで' ? 'open' : m[2], h: m[3]}; return o; };
  return {EVER, phone, ok, find, fmt, make, key, mark, line, parse};
})();
