// おとばこplus サンプル。曲もスケーターも入った状態で、すぐに触ってもらうためのもの
// 曲はすべて、ここで音を計算して作るオリジナル(ほかの曲は使っていない)。まとめて片づけられるよう、作ったものには plus.demo の印をつける
'use strict';
const Demo = (() => {
  const SR = 22050, MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], hz = m => 440 * Math.pow(2, (m - 69) / 12);
  /* 楽器。倍音ごとに「だんだん小さくなる波」を1回の足し算と2回の掛け算で作る(軽い) */
  const INST = {pf: {p: [1, 0.52, 0.3, 0.17, 0.1, 0.06, 0.03], d: 1.7}, box: {p: [1, 0.05, 0.34, 0.02, 0.14, 0.01, 0.06], d: 2.3}, bs: {p: [1, 0.62, 0.3, 0.14, 0.06], d: 2.6}, pz: {p: [1, 0.5, 0.3, 0.12], d: 7}};
  const SUS = {st: {p: [1, 0.55, 0.36, 0.26, 0.17, 0.12, 0.08, 0.05], a: 0.14, r: 0.28, v: 0.005}, ac: {p: [1, 0.85, 0.7, 0.4, 0.42, 0.2, 0.16, 0.1], a: 0.03, r: 0.07, v: 0.0025}, br: {p: [1, 0.9, 0.75, 0.55, 0.36, 0.22, 0.13, 0.07], a: 0.04, r: 0.09, v: 0.001}};
  function tone(B, t, f, dur, amp, inst) {
    const i0 = Math.round(t * SR); if (i0 < 0) return;
    if (INST[inst]) {
      const {p, d} = INST[inst], nd = Math.round(dur * SR), N = Math.min(B.length - i0, nd + Math.round(0.35 * SR));
      p.forEach((a, k) => {
        const w = 2 * Math.PI * f * (k + 1) * (1 + 0.00035 * k * k) / SR; if (w > 2.6 || !a) return; const dc = d * (1 + 0.45 * k) * Math.pow(f / 330, 0.55); let r = Math.exp(-dc / SR), y2 = 0, y1 = a * amp * Math.sin(w) * r, c1 = 2 * r * Math.cos(w), c2 = -r * r;
        for (let n = 1; n < N; n++) { if (n === nd) { r = Math.exp(-(dc + 14) / SR); c1 = 2 * r * Math.cos(w); c2 = -r * r; } B[i0 + n] += y1; const y = c1 * y1 + c2 * y2; y2 = y1; y1 = y; }
      }); return;
    }
    const {p, a: A, r: R, v} = SUS[inst], N = Math.min(B.length - i0, Math.round((dur + R) * SR)), nd = dur * SR, T = new Float32Array(N);
    for (const det of [0.9975, 1.0028]) p.forEach((a, k) => { const w = 2 * Math.PI * f * det * (k + 1) / SR; if (w > 2.4) return; const c = 2 * Math.cos(w); let y2 = 0, y1 = a * amp * 0.5 * Math.sin(w); for (let n = 1; n < N; n++) { T[n] += y1; const y = c * y1 - y2; y2 = y1; y1 = y; } });
    for (let n = 0; n < N; n++) { const s = n / SR, e = Math.min(1, s / A) * (n > nd ? Math.max(0, 1 - (n - nd) / (R * SR)) : 1); B[i0 + n] += T[n] * e * e * (3 - 2 * e) * (1 + v * 40 * Math.sin(2 * Math.PI * 5.2 * s) * Math.min(1, s * 2)); }
  }
  function room(B, wet) { // 小さなホールの響き
    const c = [0.0353, 0.0371, 0.0411, 0.0437].map(s => ({b: new Float32Array(Math.round(s * SR)), i: 0, l: 0})), ap = [0.0051, 0.0126].map(s => ({b: new Float32Array(Math.round(s * SR)), i: 0}));
    for (let n = 0; n < B.length; n++) { const x = B[n]; let s = 0; for (const k of c) { const y = k.b[k.i]; k.l += (y - k.l) * 0.55; k.b[k.i] = x + k.l * 0.8; if (++k.i === k.b.length) k.i = 0; s += y; } s *= 0.25; for (const k of ap) { const y = k.b[k.i], v = s + y * 0.5; k.b[k.i] = v; if (++k.i === k.b.length) k.i = 0; s = y - v * 0.5; } B[n] = x + s * wet; }
  }
  /* 作曲。短い形(モチーフ)を、和音の進行に合わせて動かしていく。モチーフ = [小節, 拍, 長さ, 和音の根音からの音の段] */
  const SONGS = [
    {t: '氷のワルツ', key: 62, sc: MAJ, bpm: 162, m: 3, lead: 'pf', A: [0, 5, 1, 4, 2, 5, 3, 4], B: [3, 4, 2, 5, 1, 4, 0, 0], form: 'ABABCA', a: [[0, 0, 2, 4], [0, 2, 1, 2], [1, 0, 1, 2], [1, 1, 1, 4], [1, 2, 1, 7]], b: [[0, 0, 1, 2], [0, 1, 1, 4], [0, 2, 1, 5], [1, 0, 3, 4]], bk: 'waltz'},
    {t: '赤いタンゴ', key: 57, sc: MIN, bpm: 118, m: 4, lead: 'ac', A: [0, 0, 3, 3, 4, 4, 0, 0], B: [5, 5, 3, 3, 4, 4, 0, 4], form: 'ABAA', a: [[0, 0, 0.5, 4], [0, 0.5, 0.5, 5], [0, 1, 1, 4], [0, 2, 0.5, 2], [0, 2.5, 0.5, 3], [0, 3, 1, 4], [1, 0, 1.5, 2], [1, 1.5, 0.5, 1], [1, 2, 1.5, 0]], b: [[0, 0, 1.5, 7], [0, 1.5, 0.5, 6], [0, 2, 1, 5], [0, 3, 1, 4], [1, 0, 2, 2], [1, 2, 1, 3], [1, 3, 1, 4]], bk: 'tango'},
    {t: '月明かりのノクターン', key: 61, sc: MAJ, bpm: 63, m: 4, lead: 'pf', A: [0, 5, 3, 4], B: [2, 5, 1, 4], form: 'ABCA', a: [[0, 0, 2, 4], [0, 2, 1, 7], [0, 3, 1, 5], [1, 0, 2.5, 4], [1, 2.5, 0.5, 3], [1, 3, 1, 2]], b: [[0, 0, 1.5, 7], [0, 1.5, 0.5, 6], [0, 2, 2, 4], [1, 0, 1, 5], [1, 1, 1, 4], [1, 2, 2, 2]], bk: 'noct'},
    {t: '風のマーチ', key: 65, sc: MAJ, bpm: 128, m: 4, lead: 'br', A: [0, 0, 3, 4, 0, 5, 1, 4], B: [3, 3, 0, 0, 1, 1, 4, 4], form: 'ABCA', a: [[0, 0, 0.75, 0], [0, 0.75, 0.25, 0], [0, 1, 1, 2], [0, 2, 1, 4], [0, 3, 1, 2], [1, 0, 1.5, 4], [1, 1.5, 0.5, 5], [1, 2, 1.5, 4]], b: [[0, 0, 1, 4], [0, 1, 0.5, 5], [0, 1.5, 0.5, 4], [0, 2, 1, 2], [0, 3, 1, 4], [1, 0, 2, 7], [1, 2, 1.5, 4]], bk: 'march'},
    {t: '雪のこもりうた', key: 67, sc: MAJ, bpm: 100, m: 3, lead: 'box', A: [0, 3, 0, 4, 0, 3, 4, 0], B: [5, 2, 3, 0, 1, 4, 0, 0], form: 'ABCA', a: [[0, 0, 1.5, 4], [0, 1.5, 0.5, 3], [0, 2, 1, 2], [1, 0, 2, 4], [1, 2, 1, 2]], b: [[0, 0, 1, 7], [0, 1, 1, 5], [0, 2, 1, 4], [1, 0, 3, 2]], bk: 'lull'},
    {t: '星空のボレロ', key: 60, sc: MIN, bpm: 80, m: 3, lead: 'st', A: [0, 0, 5, 5, 3, 3, 4, 4], B: [0, 6, 5, 4, 3, 5, 4, 0], form: 'ABB', a: [[0, 0, 1.5, 4], [0, 1.5, 0.5, 5], [0, 2, 1, 4], [1, 0, 1, 2], [1, 1, 0.5, 3], [1, 1.5, 0.5, 2], [1, 2, 1, 1]], b: [[0, 0, 2, 7], [0, 2, 1, 5], [1, 0, 1.5, 4], [1, 1.5, 0.5, 5], [1, 2, 1, 4]], bk: 'bolero'},
    {t: '春のスケルツォ', key: 67, sc: MAJ, bpm: 204, m: 3, lead: 'pz', A: [0, 0, 1, 1, 4, 4, 0, 4], B: [3, 3, 0, 0, 1, 1, 4, 4], form: 'ABACBDAA', a: [[0, 0, 0.5, 0], [0, 0.5, 0.5, 2], [0, 1, 0.5, 4], [0, 1.5, 0.5, 7], [0, 2, 1, 4], [1, 0, 1, 5], [1, 1, 1, 4], [1, 2, 1, 2]], b: [[0, 0, 1, 7], [0, 1, 0.5, 6], [0, 1.5, 0.5, 5], [0, 2, 1, 4], [1, 0, 2, 2], [1, 2, 1, 4]], bk: 'scher'},
    {t: 'さざ波', key: 64, sc: MIN, bpm: 84, m: 4, lead: 'st', A: [0, 5, 2, 6], B: [3, 0, 5, 4], form: 'ABABC', a: [[0, 0, 3, 4], [0, 3, 1, 2], [1, 0, 2, 4], [1, 2, 2, 3]], b: [[0, 0, 2, 7], [0, 2, 2, 5], [1, 0, 4, 4]], bk: 'wave'}
  ];
  const GAIN = {A: 0.56, B: 0.8, C: 1.08, D: 0.9};
  function compose(d) {
    const beat = 60 / d.bpm, bar = beat * d.m, secs = [...d.form], total = secs.reduce((n, s) => n + (s === 'A' ? d.A : d.B).length, 0), B = new Float32Array(Math.round((total * bar + bar + 2.6) * SR));
    const note = (deg, oct, ch) => { const i = ((deg % 7) + 7) % 7; let m = d.key + d.sc[i] + 12 * (Math.floor(deg / 7) + oct); if (d.sc === MIN && i === 6 && (ch === 4 || ch === 6)) m++; return hz(m); }; // 短調のVは、導音を半音上げる
    let b0 = 0; secs.forEach((s, si) => {
      const P = s === 'A' ? d.A : d.B, M = s === 'A' ? d.a : d.b, hi = s === 'C' ? 1 : 0, last = si === secs.length - 1, rise = d.bk === 'bolero' ? 0.36 + 0.8 * si / (secs.length - 1) : GAIN[s] * (si === 0 ? 0.85 : 1) * (last ? 1.12 : 1);
      P.forEach((ch, k) => {
        const t0 = (b0 + k) * bar, g = rise * (0.76 + 0.34 * Math.sin(Math.PI * (k + 0.4) / P.length)), root = ch > 4 ? ch - 7 : ch, T = (bt, deg, oct, len, a, i) => tone(B, t0 + bt * beat, note(root + deg, oct, ch), len * beat, a * g, i);
        for (const [mb, bt, ln, dg] of M) if (mb === k % 2 && !(last && k === P.length - 1 && bt > 0)) { T(bt, dg, hi, ln * 0.98, d.lead === 'st' ? 0.2 : d.lead === 'ac' || d.lead === 'br' ? 0.17 : 0.34, d.lead); if (hi && d.lead !== 'st') T(bt, dg, 0, ln * 0.95, 0.13, d.lead); if (last && d.lead === 'pf') T(bt, dg, 1, ln * 0.9, 0.12, 'pf'); }
        if (d.bk === 'waltz' || d.bk === 'scher') { T(0, 0, -2, 1.6, 0.36, 'bs'); for (const x of [1, 2]) for (const y of [2, 4, 7]) T(x, y, -1, 0.7, 0.1, d.bk === 'waltz' ? 'pf' : 'pz'); if (s !== 'A') for (const y of [2, 4]) T(0, y, -1, d.m, 0.05, 'st'); }
        if (d.bk === 'tango') { for (const [x, y] of [[0, 0], [1.5, 0], [2, 4], [3, 0]]) T(x, y, -2, 0.8, 0.36, 'bs'); for (const x of [0, 1, 2, 3]) for (const y of [2, 4, 7]) T(x, y, -1, 0.28, 0.075, 'pz'); if (s === 'B') for (const y of [0, 2]) T(0, y, 0, 3.6, 0.05, 'st'); }
        if (d.bk === 'noct') { for (let x = 0; x < 12; x++) T(x / 3, [0, 4, 7, 9, 7, 4][x % 6], -2, 1.3, x % 6 ? 0.13 : 0.24, 'pf'); if (hi || last) for (const y of [0, 2, 4]) T(0, y, -1, 3.8, 0.045, 'st'); }
        if (d.bk === 'march') { for (const [x, y] of [[0, 0], [2, 4]]) T(x, y, -2, 0.9, 0.38, 'bs'); for (const x of [1, 3, 3.5]) for (const y of [2, 4, 7]) T(x, y, -1, 0.3, 0.1, 'pz'); if (s !== 'A') for (const y of [0, 2, 4]) T(0, y, -1, 3.7, 0.05, 'st'); }
        if (d.bk === 'lull') { for (let x = 0; x < 6; x++) T(x / 2, [0, 4, 7, 9, 7, 4][x], -1, 1.4, 0.13, 'box'); for (const y of [0, 4]) T(0, y, -2, 2.9, 0.05, 'st'); }
        if (d.bk === 'bolero') { for (const x of [0, 0.5, 0.667, 0.833, 1, 1.5, 1.667, 1.833, 2, 2.5]) T(x, 0, -1, 0.2, 0.12, 'pz'); T(0, 0, -2, 1, 0.4, 'bs'); T(2, 4, -2, 0.8, 0.26, 'bs'); for (const y of [2, 4]) T(0, y, -1, 2.9, 0.05 + 0.03 * si, 'st'); if (si) for (const [mb, bt, ln, dg] of M) if (mb === k % 2) T(bt, dg, -1, ln, 0.09 * si, 'br'); }
        if (d.bk === 'wave') { for (let x = 0; x < 16; x++) T(x / 4, [0, 4, 7, 9, 11, 9, 7, 4][x % 8], -1, 1.1, 0.12 + (x % 8 ? 0 : 0.06), 'pf'); T(0, 0, -2, 3.8, 0.3, 'bs'); }
      }); b0 += P.length;
    });
    const te = b0 * bar; for (const [y, o, i, a] of [[0, -2, 'bs', 0.4], [0, -1, 'pf', 0.3], [2, 0, 'pf', 0.26], [4, 0, 'pf', 0.24], [7, 0, 'pf', 0.26], [0, -1, 'st', 0.06], [4, 0, 'st', 0.05]]) tone(B, te, note(y, o, 0), bar * 0.9 + 0.8, a * 0.46, i);
    room(B, 0.34); let pk = 0; for (let i = 0; i < B.length; i++) { B[i] = Math.tanh(B[i] * 0.62); const v = Math.abs(B[i]); if (v > pk) pk = v; } const k = 0.88 / (pk || 1), n = B.length, f = Math.round(1.4 * SR); for (let i = 0; i < n; i++) B[i] *= k * (i > n - f ? (n - i) / f : 1); return B;
  }
  function wav(B, name) {
    const n = B.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    const o = new Int16Array(b, 44); for (let i = 0; i < n; i++) o[i] = Math.max(-1, Math.min(1, B[i])) * 32767; return new File([b], name, {type: 'audio/wav'});
  }
  const PEOPLE = {ja: ['さくら', 'ゆい', 'はると', 'りこ', 'そうた', 'ひまり', 'あおい', 'めい'], en: ['Emma', 'Noah', 'Mia', 'Liam', 'Ava', 'Lucas', 'Zoe', 'Ella'], ko: ['서연', '지우', '하윤', '도윤', '민서', '예준', '수아', '지민'], zht: ['小櫻', '子涵', '宥翔', '品妍', '柏宇', '詠晴', '苡安', '思妤'], zhs: ['小樱', '子涵', '浩然', '欣怡', '宇航', '雨桐', '诗涵', '梓萱']};
  async function make(prog) {
    const who = PEOPLE[L] || PEOPLE.ja, club = [t('p.dmClub1'), t('p.dmClub2')], T = [];
    for (let i = 0; i < SONGS.length; i++) {
      prog(i / (SONGS.length + 1)); await new Promise(r => setTimeout(r, 20));
      const d = SONGS[i], name = t('p.dm.' + i), f = wav(compose(d), name + '.wav'), x = {id: uid(), title: name, file: name + '.wav', cats: [], dur: (f.size - 44) / 2 / SR, size: f.size, added: Date.now(), plus: {demo: 1}};
      if (i === 0) x.plus.cue = [{t: 17.8, n: t('p.c1')}, {t: 32.6, n: t('p.c2')}]; await txm(['files', 'tracks'], 'readwrite', (fs, ts) => { fs.put({id: x.id, blob: f}); ts.put(x); }); tracks.push(x); T.push(x);
    }
    const SK = who.map((n, i) => ({id: uid(), name: n, club: club[i % 3 ? 0 : 1], songs: [T[i].id, T[(i * 3 + 2) % 8].id].slice(0, i % 4 === 3 ? 1 : 2), fp: T[i].id, sp: i % 4 === 3 ? null : T[(i * 3 + 2) % 8].id, plus: {demo: 1, c: i, ...(i ? {} : {note: t('p.dmNote')})}}));
    await txm(['skaters'], 'readwrite', ss => { SK.forEach(s => ss.put(s)); }); skaters.push(...SK);
    const d = new Date(Date.now() + 40 * 60000); d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0); const p = {id: uid(), name: t('p.dmPl'), ids: SK.map(s => 's:' + s.id), prog: 'FP', round: 1, cycle: 0, plus: {demo: 1, till: pad2(d.getHours()) + ':' + pad2(d.getMinutes()), brk: [{id: uid(), k: 'ice', min: 10, name: '', at: 6}]}};
    pls.push(p); await put('playlists', p);
    // 3週間ぶんの、きろくの見本
    let seed = 7; const rd = () => (seed = seed * 16807 % 2147483647) / 2147483647, now = new Date(); for (let k = 23; k > 0; k--) { const x = new Date(now); x.setDate(x.getDate() - k); if (![2, 4, 6].includes(x.getDay())) continue; x.setHours(19, 5, 0, 0); let tm = +x; for (let g = 0; g < 2; g++) SK.forEach((s, i) => { if (rd() < 0.16 + (i === 3 ? 0.3 : 0) + g * 0.25) return; const pg = g && s.sp ? 'SP' : 'FP', y = byId(pg === 'SP' ? s.sp : s.fp); RUNS.push({id: uid(), t: tm, s: s.id, n: s.name, x: y.id, m: y.title, p: pg, r: rd() < 0.06 ? 38 : 100, pl: p.id, demo: 1}); tm += 95000 + rd() * 60000; }); }
    // 出欠の見本。来なかった人は欠席か、まだのまま。きょうと、つぎの練習日は、返事がそろう途中にしておく
    const dd = k => { const x = new Date(now); x.setDate(x.getDate() + k); return dayOf(+x); }, id = i => SK[i].id, put1 = (d, f) => { attPut(d, o => { o.demo = 1; o.t = t('at.dm'); o.f = '19:00'; o.e = '20:30'; f(o); }); };
    for (const k of new Set(RUNS.filter(r => r.demo).map(r => dayOf(r.t)))) { await attLoad(k.slice(0, 7)); const ran = attRan(k); put1(k, o => { SK.forEach((s, i) => { if (!ran.has(s.id)) { if (rd() < 0.8) o.m[s.id] = 'n'; } else if (rd() < 0.12) { o.m[s.id] = 'l'; if (i % 2) o.x = {...o.x, [s.id]: t('at.memoP').replace(/^.*?[:\uff1a]\s*/, '')}; } }); }); }
    await attLoad(dd(0).slice(0, 7)); put1(dd(0), o => { o.f = pad2(new Date(+d - 90 * 60000).getHours()) + ':00'; o.e = p.plus.till; [0, 1, 2, 4, 6].forEach(i => { o.m[id(i)] = 'y'; }); o.m[id(3)] = 'l'; o.x = {[id(3)]: t('at.memoP').replace(/^.*?[:\uff1a]\s*/, '')}; });
    let nx = 1; while (![2, 4, 6].includes(new Date(dd(nx) + 'T12:00:00').getDay())) nx++; await attLoad(dd(nx).slice(0, 7)); put1(dd(nx), o => { [0, 2, 3, 5].forEach(i => { o.m[id(i)] = 'y'; }); o.m[id(6)] = 'n'; });
    // もう1枚の表(合宿)と、登録していない人の見本。2日目は、朝と夜の2回
    const g1 = 'g' + uid(), g2 = 'g' + uid(), tb = uid(); tbPut(r => { r.gs[g1] = {n: t('at.dmG0'), demo: 1}; r.gs[g2] = {n: t('at.dmG1'), demo: 1}; r.main.mem = [...(r.main.mem || []), g1]; r.list.push({id: tb, n: t('at.dmT'), all: 0, mem: [...[0, 1, 2, 3, 5, 7].map(id), g1, g2], hid: [], auto: 1, c: Date.now(), demo: 1}); }); AD(tb).ms.set('*', Promise.resolve()); AD(tb).ok.add('*');
    const past = [...new Set(RUNS.filter(r => r.demo).map(r => dayOf(r.t)))].sort(); past.slice(-3).forEach(k => attPut(k, o => { o.m[g1] = 'y'; }, '')); let c0 = 2; while (new Date(dd(c0) + 'T12:00:00').getDay() !== 6) c0++;
    [[c0, '13:00', '16:00', 'yyyy.yyy'], [c0 + 1, '07:00', '08:30', 'yylyyn.y'], [c0 + 1, '18:00', '20:00', 'yyyy.yyy'], [c0 + 2, '09:00', '11:00', 'yy.nyy.y']].forEach(([n, f, e, m], i) => attPut(dd(n) + (i === 2 ? '~2' : ''), o => { Object.assign(o, {f, e, demo: 1}); [...[0, 1, 2, 3, 5, 7].map(id), g1, g2].forEach((x, j) => { if (m[j] !== '.') o.m[x] = m[j]; }); }, tb)); await attQ;
    for (const ym of new Set(RUNS.map(r => ymOf(r.t)))) await runsSave(ym); LS.set('demo', '1'); LS.set('seen', '1'); prog(1); curPl = p.id; await put('kv', curPl, 'curPl'); sortTracks(); sortSk(); storage(); setTimeout(scanSilence, 300);
  }
  async function clear() {
    if (isPlaying() || wantPlay) emergencyStop(); brkOff(); const T = tracks.filter(x => x.plus?.demo).map(x => x.id), K = skaters.filter(s => s.plus?.demo).map(s => s.id), P = pls.filter(p => p.plus?.demo).map(p => p.id), g = new Set([...T, ...K.map(k => 's:' + k)]), left = pls.filter(p => !P.includes(p.id) && p.ids.some(e => g.has(e))).map(p => ({...p, ids: p.ids.filter(e => !g.has(e))}));
    const fix = skaters.filter(s => !K.includes(s.id) && s.songs.some(x => g.has(x))).map(s => ({...s, songs: s.songs.filter(x => !g.has(x)), fp: g.has(s.fp) ? null : s.fp, sp: g.has(s.sp) ? null : s.sp}));
    await txm(['tracks', 'files', 'skaters', 'playlists'], 'readwrite', (ts, fs, ss, ps) => { T.forEach(k => { ts.delete(k); fs.delete(k); }); K.forEach(k => ss.delete(k)); P.forEach(k => ps.delete(k)); left.forEach(p => ps.put(p)); fix.forEach(s => skPut(ss, s)); });
    const ms = new Set(RUNS.filter(r => r.demo).map(r => ymOf(r.t))); RUNS = RUNS.filter(r => !r.demo && !K.includes(r.s)); for (const m of ms) await runsSave(m); 
    // 出欠からは、見本の人のしるしと、見本の練習日だけを消す(体験のあいだに自分でつけたものは残す)
    const GK = Object.keys(TB.gs).filter(i => TB.gs[i].demo), KK = [...K, ...GK], TK = TB.list.filter(x => x.demo).map(x => x.id); for (const x of await tx('kv', 'readonly', st => st.getAllKeys()).catch(() => [])) { const m = /^plus\.att\.(\d{4}-\d\d)$/.exec(x); if (m) await attLoad(m[1], ''); } for (const x of TB.list) await attLoad('', x.id); await attSync(true);
    for (const tid of tbIdsAll()) { if (TK.includes(tid)) continue; const D = AD(tid).d; for (const d of Object.keys(D)) { const a = D[d], mine = Object.keys(a.m).some(i => !KK.includes(i)); if (a.demo && !mine) attDrop(d, tid); else if (a.demo || KK.some(i => a.m[i] || a.x?.[i])) attPut(d, o => { for (const f of ['m', 'x']) for (const i of KK) if (o[f]) delete o[f][i]; if (o.demo) { delete o.demo; o.t = o.f = o.e = ''; } }, tid); } }
    for (const tid of TK) { AT.delete(tid); attWrite(() => del('kv', attKey('', tid))); } tbPut(r => { r.list = r.list.filter(x => !TK.includes(x.id)); for (const T of [r.main, ...r.list]) for (const f of ['mem', 'hid']) if (T[f]) T[f] = T[f].filter(i => !KK.includes(i)); for (const i of GK) delete r.gs[i]; for (const n in r.al) if (KK.includes(r.al[n])) delete r.al[n]; }); if (TK.includes(attT)) { attT = ''; LS.set('attT', ''); } attUn.length = 0; await attQ; for (const k of K) del('kv', voiceKey(k)).catch(() => {});
    tracks = tracks.filter(x => !T.includes(x.id)); skaters = skaters.filter(s => !K.includes(s.id)); pls = pls.filter(p => !P.includes(p.id)); left.forEach(u => Object.assign(pls.find(p => p.id === u.id), u)); fix.forEach(u => Object.assign(skById(u.id), u)); LS.del('demo'); curPl = pls.some(p => p.id === curPl) ? curPl : pls[0]?.id || null; await put('kv', curPl, 'curPl'); ctx = null; queue = []; qi = -1; clearSrc(); del('kv', 'last').catch(() => {}); dropUndo(); storage();
  }
  return {make, clear, compose, wav, SONGS};
})();
window.Demo = Demo;
