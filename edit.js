// おとばこplus 曲づくり(切る・つなぐ・フェード)
// 元の曲はそのまま残し、使うところだけを1本にして、新しい曲として保存する。すべてこの端末の中で行い、ネットには何も送らない
'use strict';
(() => {
  const SR = 44100, MIN = 1, JOIN = [0.012, 1, 3], bufs = new Map(); // MIN:1か所の最短の長さ(秒)
  const tm = s => { s = Math.max(0, Math.round(s * 10) / 10); const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };

  /* ---------- 音 ---------- */
  async function open(id) { // 曲を開いて、波形と音の立ち上がりを調べる
    if (bufs.has(id)) return bufs.get(id);
    const f = await getOne('files', id); if (!f?.blob) throw new Error(t('a.noBlob')); const buf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await f.blob.arrayBuffer());
    const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, n = Math.ceil(a.length / 441), rms = new Float32Array(n), on = new Float32Array(n); let p = 0, prev = 0;
    for (let i = 0; i < n; i++) { let s = 0, h = 0; const e = Math.min(a.length, (i + 1) * 441); for (let j = i * 441; j < e; j++) { const x = (a[j] + b[j]) / 2, d = x - p; p = x; s += x * x; h += d * d; } rms[i] = Math.sqrt(s / 441); const v = Math.log(1e-7 + h); on[i] = Math.max(0, v - prev); prev = v; if (!(i & 4095)) await new Promise(r => setTimeout(r)); }
    const o = {buf, dur: buf.duration, rms, on, wave: null}; bufs.set(id, o); return o;
  }
  const wave = (o, k) => { if (o.wave?.length === k) return o.wave; const v = new Float32Array(k), m = o.rms.length; let x = 1e-6; for (let i = 0; i < k; i++) { const p = Math.floor(i / k * m), q = Math.max(p + 1, Math.floor((i + 1) / k * m)); let s = 0; for (let j = p; j < q; j++) s = Math.max(s, o.rms[j]); v[i] = s; x = Math.max(x, s); } for (let i = 0; i < k; i++) v[i] = Math.pow(v[i] / x, 0.8); return o.wave = v; };
  // 切るところは、すぐ近くのいちばん静かなところへ少しだけ寄せる(ことばや音の途中で切れにくくする)
  function quiet(o, s, lo, hi) { const c = Math.round(s * 100), r = 6; let b = c, v = Infinity; for (let i = Math.max(0, c - r); i <= Math.min(o.rms.length - 1, c + r); i++) { const x = o.rms[i] * (1 + 0.04 * Math.abs(i - c)); if (x < v) { v = x; b = i; } } const x = b / 100; return x >= lo && x <= hi ? x : s; }
  // つなぎ目で拍をそろえる:前の曲がそのまま続いたと考えて、音の立ち上がりがいちばん重なるずれを探す
  function beat(A, b, B, a) {
    const W = 400, R = 45, get = (o, c) => { const v = new Float32Array(W * 2); let s = 0; for (let i = 0; i < W * 2; i++) { v[i] = o.on[c - W + i] || 0; s += v[i]; } s /= W * 2; let q = 0; for (let i = 0; i < W * 2; i++) { v[i] -= s; q += v[i] * v[i]; } return [v, Math.sqrt(q) || 1]; };
    const blur = o => { if (o.on2) return o; const n = o.on.length, r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = o.on[i] + 0.7 * ((o.on[i - 1] || 0) + (o.on[i + 1] || 0)) + 0.35 * ((o.on[i - 2] || 0) + (o.on[i + 2] || 0)); return {on: r}; };
    const [x, nx] = get(blur(A), Math.round(b * 100)), B2 = blur(B); let best = -1, at = 0, base = 0; for (let d = -R; d <= R; d++) { const [y, ny] = get(B2, Math.round(a * 100) + d); let s = 0; for (let i = 0; i < W * 2; i++) s += x[i] * y[i]; s /= nx * ny; if (!d) base = s; if (s > best) { best = s; at = d; } }
    return {d: at / 100, r: best, base};
  }

  window.openEdit = async id0 => {
    const tr0 = byId(id0); if (!tr0) return; let parts = [], joins = [], fi = 0, fo = 2, goal = 0, goalOn = false, dirty = false, dead = false, play = null, busy = false;
    const L1 = openSheet(t('p.ed.T'), `<div class="empty">${ic('cut')}<p>${t('p.ed.load')}</p></div>`, {cls: 'wide edit', foot: `<button class="q" data-a="all"></button><span class="sp"></span><button class="go" data-a="save" disabled>${ic('check')}${t('p.ed.save')}</button>`, onClose: () => { dead = true; stop(); bufs.clear(); }}), box = L1.box, sb = box.querySelector('.sb'), close0 = L1.close;
    L1.close = async v => { if (busy) return; if (dirty && !dead && !(await askBox(t('p.ed.exitQ'), {ok: t('close')}))) return; close0(v); };
    const all = box.querySelector('[data-a=all]'), save = box.querySelector('[data-a=save]');
    const len = p => p.b - p.a, jn = i => Math.min(joins[i], len(parts[i]) / 2, len(parts[i + 1]) / 2), starts = () => { const o = [0]; for (let i = 1; i < parts.length; i++) o.push(o[i - 1] + len(parts[i - 1]) - jn(i - 1)); return o; }, total = () => { const o = starts(); return o.at(-1) + len(parts.at(-1)); };
    try { const o = await open(id0); if (dead) return; parts = [{id: id0, a: Math.min(trS(tr0), o.dur - MIN), b: Math.max(MIN, o.dur - trE(tr0))}]; } catch (e) { logErr('edit', e); if (!dead) { close0(); toast(t('p.ed.ng', {e: errText(e)}), 5000); } return; }
    save.disabled = false;

    /* 鳴らす・書き出すの両方で使う。from〜to(できあがりの時刻)を、ctx の t0 から鳴らす */
    function put1(ctx, dest, t0, from, to) {
      const O = starts(), T = total(), out = []; parts.forEach((p, i) => {
        const o = O[i], e = o + len(p), s = Math.max(o, from), z = Math.min(e, to); if (z - s < 0.005) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufs.get(p.id).buf; src.connect(g); g.connect(dest);
        const j0 = i ? jn(i - 1) : 0, j1 = i < parts.length - 1 ? jn(i) : 0, sn = x => Math.sin(Math.max(0, Math.min(1, x)) * Math.PI / 2), gain = x => (j0 && x < o + j0 ? sn((x - o) / j0) : 1) * (j1 && x > e - j1 ? sn((e - x) / j1) : 1) * (fi && x < fi ? sn(x / fi) ** 1.5 : 1) * (fo && x > T - fo ? sn((T - x) / fo) ** 1.7 : 1);
        const at = x => t0 + x - from, q = g.gain; q.setValueAtTime(gain(s), Math.max(0, at(s))); const seg = [[o, o + j0], [e - j1, e], [0, fi], [T - fo, T]].filter(([x, y]) => y > x).map(([x, y]) => [Math.max(s, x), Math.min(z, y)]).filter(([x, y]) => y > x).sort((x, y) => x[0] - y[0]); let last = s;
        for (const [x, y] of seg) { if (x > last) { q.linearRampToValueAtTime(gain(x), at(x)); last = x; } const n = Math.max(2, Math.ceil((y - Math.max(x, last)) / 0.02)), b0 = Math.max(x, last); for (let k = 1; k <= n; k++) { const u = b0 + (y - b0) * k / n; q.linearRampToValueAtTime(gain(u), at(u)); } last = Math.max(last, y); }
        src.start(at(s), p.a + s - o, z - s); out.push(src);
      }); return out;
    }
    function stop() { if (!play) return; const p = play; play = null; p.src.forEach(s => { try { s.stop(); } catch {} s.disconnect(); }); cancelAnimationFrame(p.raf); paint(); foot(); }
    async function hear(from, to, tag, soft) { // soft:つまみを放したときの試し聞き。曲かけの途中なら鳴らさない
      const same = play?.tag === tag && !soft; stop(); if (same) return; if (isPlaying() || wantPlay) { if (soft || !(await askBox(t('p.ed.stopQ'), {ok: t('p.ed.hear')}))) return; wantPlay = false; au.pause(); }
      initAudio(); if (!actx) return; try { await actx.resume(); } catch {} from = Math.max(0, from); to = Math.min(total(), to); const g = actx.createGain(); g.gain.value = volume; g.connect(actx.destination); const t0 = actx.currentTime + 0.06, me = play = {tag, from, to, t0, src: put1(actx, g, t0, from, to), raf: 0};
      const loop = () => { if (play !== me) return; if (actx.currentTime > t0 + to - from) { stop(); return; } paint(); me.raf = requestAnimationFrame(loop); }; loop(); foot();
    }
    const head = () => play ? play.from + Math.max(0, actx.currentTime - play.t0) : -1;

    /* ---------- 画面 ---------- */
    const seg = (k, opts, v) => `<span class="seg" data-k="${k}">${opts.map(([x, l]) => `<button data-v="${x}" class="${x === v ? 'on' : ''}" aria-pressed="${x === v}">${l}</button>`).join('')}</span>`, stp = (k, i, l) => `<div class="edt"><span>${l}</span><span class="stp"><button data-n="${k}" data-i="${i}" data-d="-1" aria-label="−">${ic('minus')}</button><b class="n" data-tm="${k}${i}"></b><button data-n="${k}" data-i="${i}" data-d="1" aria-label="＋">${ic('add')}</button></span></div>`;
    function draw() {
      const top = sb.scrollTop, m = parts.length > 1;
      sb.innerHTML = `<div class="edh"><div><small>${t('p.ed.len')}</small><b class="n" id="edL"></b></div><div class="edg"><small>${t('p.ed.goal')}</small><div>${goalOn ? `<span class="stp"><button data-a="g-" aria-label="−">${ic('minus')}</button><b class="n" id="edG"></b><button data-a="g+" aria-label="＋">${ic('add')}</button></span><button class="ib" data-a="g0" aria-label="${esc(t('p.ed.goal0'))}">${ic('x')}</button>` : `<button class="q sm" data-a="g1">${ic('timer')}${t('p.ed.goalSet')}</button>`}</div></div><p id="edS" role="status"></p></div>
        ${parts.map((p, i) => `${i ? `<div class="edj"><b>${t('p.ed.join')}</b>${seg('j' + (i - 1), JOIN.map((x, k) => [x, t('p.ed.j' + k)]), joins[i - 1])}<button class="q sm" data-a="beat" data-i="${i - 1}">${ic('note')}${t('p.ed.beat')}</button><button class="q sm" data-a="hj" data-i="${i - 1}"></button></div>` : ''}
        <div class="edp" data-p="${i}"><div class="edn">${m ? `<i>${i + 1}</i>` : ''}<b>${esc(byId(p.id)?.title || '')}</b><span class="n" data-len="${i}"></span>${m ? `<button class="ib" data-a="up" data-i="${i}" aria-label="${esc(t('moveUp'))}" ${i ? '' : 'disabled'}>${ic('up')}</button><button class="ib" data-a="dn" data-i="${i}" aria-label="${esc(t('moveDown'))}" ${i < parts.length - 1 ? '' : 'disabled'}>${ic('down')}</button><button class="ib" data-a="rm" data-i="${i}" aria-label="${esc(t('a.takeOff'))}">${ic('x')}</button>` : ''}</div>
          <div class="edw" data-w="${i}"><canvas></canvas><span class="edr"></span><button class="edk s" data-k2="a" aria-label="${esc(t('p.ed.s'))}"></button><button class="edk e" data-k2="b" aria-label="${esc(t('p.ed.e'))}"></button><i class="cup" hidden></i></div>
          <div class="edc">${stp('a', i, t('p.ed.s'))}${stp('b', i, t('p.ed.e'))}<button class="q sm" data-a="hp" data-i="${i}"></button></div></div>`).join('')}
        <p class="set-d edd">${t('p.ed.d')}</p>
        <div class="fb eda"><button class="q" data-a="same">${ic('add')}${t('p.ed.same')}</button><button class="q" data-a="other">${ic('add')}${t('p.ed.other')}</button></div>
        <div class="tr"><div>${t('p.ed.fi')}</div>${seg('fi', [[0, t('p.ed.f0')], ...[1, 2, 3].map(x => [x, secTxt(x)])], fi)}</div><div class="tr"><div>${t('p.ed.fo')}</div>${seg('fo', [[0, t('p.ed.f0')], ...[1, 2, 3, 5].map(x => [x, secTxt(x)])], fo)}</div>`;
      sb.scrollTop = top; paint(); foot(); sizes();
    }
    function sizes() { box.querySelectorAll('.edw').forEach(w => { const c = w.querySelector('canvas'), W = c.clientWidth, H = c.clientHeight, d = devicePixelRatio || 1, i = +w.dataset.w; if (!W) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d); g.strokeStyle = getComputedStyle(w).color; g.lineWidth = 2; g.lineCap = 'round'; const k = Math.floor(W / 4), v = wave(bufs.get(parts[i].id), k); g.beginPath(); for (let x = 0; x < k; x++) { const h = Math.max(0.8, v[x] * (H / 2 - 3)); g.moveTo(x * 4 + 2, H / 2 - h); g.lineTo(x * 4 + 2, H / 2 + h); } g.stroke(); }); }
    function foot() { all.innerHTML = play?.tag === 'all' ? `${ic('stop')}${t('p.ed.stop')}` : `${ic('play')}${t('p.ed.all')}`; box.querySelectorAll('[data-a=hj]').forEach(b => { b.innerHTML = play?.tag === 'j' + b.dataset.i ? ic('stop') + t('p.ed.stop') : ic('play') + t('p.hear'); }); box.querySelectorAll('[data-a=hp]').forEach(b => { b.innerHTML = play?.tag === 'p' + b.dataset.i ? ic('stop') + t('p.ed.stop') : ic('play') + t('p.ed.hear'); }); }
    function paint() { // つまみ・時刻・長さ・いまの位置
      if (!parts.length || !sb.querySelector('.edh')) return; const T = total(), h = head(), O = starts();
      parts.forEach((p, i) => { const w = sb.querySelector(`[data-w="${i}"]`), D = bufs.get(p.id).dur, x = p.a / D * 100, y = p.b / D * 100; if (!w) return; w.style.setProperty('--a', x + '%'); w.style.setProperty('--b', y + '%'); sb.querySelector(`[data-tm=a${i}]`).textContent = tm(p.a); sb.querySelector(`[data-tm=b${i}]`).textContent = tm(p.b); sb.querySelector(`[data-len="${i}"]`).textContent = tm(len(p)); const c = w.querySelector('.cup'), on = h >= O[i] && h < O[i] + len(p); c.hidden = !on; if (on) c.style.left = (p.a + h - O[i]) / D * 100 + '%'; });
      sb.querySelector('#edL').textContent = fmt(T); const s = sb.querySelector('#edS'), G = sb.querySelector('#edG'); if (G) G.textContent = fmt(goal); if (!goalOn) { s.textContent = ''; s.className = ''; } else { const d = Math.round(T) - goal, ok = Math.abs(d) <= 10; s.className = ok ? 'ok' : 'ng'; s.innerHTML = ok ? ic('check') + t('p.ed.ok') : t(d > 0 ? 'p.ed.over' : 'p.ed.under', {n: Math.abs(d) - 10}); }
    }
    const setA = (i, k, v) => { const p = parts[i], D = bufs.get(p.id).dur; if (k === 'a') p.a = Math.max(0, Math.min(p.b - MIN, v)); else p.b = Math.min(D, Math.max(p.a + MIN, v)); dirty = true; paint(); };
    let ast = null; const audit = (i, k) => { clearTimeout(ast); ast = setTimeout(() => { if (dead) return; const O = starts(), p = parts[i], o = O[i]; k === 'a' ? hear(o, o + Math.min(2.2, len(p)), 'x', true) : hear(Math.max(o, o + len(p) - 2.2), o + len(p), 'x', true); }, 260); };

    let dr = null; sb.addEventListener('pointerdown', e => { const w = e.target.closest('.edw'); if (!w || e.button > 0) return; e.preventDefault(); const r = w.getBoundingClientRect(), i = +w.dataset.w, p = parts[i], D = bufs.get(p.id).dur, u = (e.clientX - r.left) / r.width * D, k = e.target.closest('[data-k2]')?.dataset.k2 || (Math.abs(u - p.a) <= Math.abs(u - p.b) ? 'a' : 'b'); stop(); dr = {i, k, r, D, off: e.target.closest('[data-k2]') ? u - p[k] : 0, id: e.pointerId}; w.setPointerCapture?.(e.pointerId); w.classList.add('dr'); setA(i, k, u - dr.off); });
    sb.addEventListener('pointermove', e => { if (dr && e.pointerId === dr.id) setA(dr.i, dr.k, (e.clientX - dr.r.left) / dr.r.width * dr.D - dr.off); });
    const up = e => { if (!dr || e.pointerId !== dr.id) return; const {i, k} = dr, p = parts[i], o = bufs.get(p.id); dr = null; sb.querySelectorAll('.edw').forEach(w => w.classList.remove('dr')); setA(i, k, k === 'a' ? quiet(o, p.a, 0, p.b - MIN) : quiet(o, p.b, p.a + MIN, o.dur)); audit(i, k); }; sb.addEventListener('pointerup', up); sb.addEventListener('pointercancel', up);
    sb.addEventListener('keydown', e => { const k = e.target.closest('[data-k2]'); if (!k || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); const i = +k.closest('.edw').dataset.w; setA(i, k.dataset.k2, parts[i][k.dataset.k2] + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1)); audit(i, k.dataset.k2); });

    box.addEventListener('click', async e => {
      const x = e.target.closest('button'); if (!x || busy) return; const a = x.dataset.a, i = +x.dataset.i;
      if (x.dataset.n) { stop(); setA(i, x.dataset.n, Math.round(parts[i][x.dataset.n] * 10) / 10 + +x.dataset.d * 0.1); return audit(i, x.dataset.n); }
      const g = x.closest('[data-k]'); if (g && x.dataset.v != null) { const k = g.dataset.k, v = +x.dataset.v; stop(); if (k === 'fi') fi = v; else if (k === 'fo') fo = v; else { joins[+k.slice(1)] = v; } dirty = true; draw(); return; }
      if (a === 'g1') { goalOn = true; goal ||= Math.max(60, Math.round(total() / 10) * 10); draw(); } if (a === 'g0') { goalOn = false; draw(); } if (a === 'g-') { goal = Math.max(20, goal - 5); paint(); } if (a === 'g+') { goal = Math.min(600, goal + 5); paint(); }
      if (a === 'all') return hear(0, 1e9, 'all'); if (a === 'hp') { const o = starts()[i]; return hear(o, o + len(parts[i]), 'p' + i); } if (a === 'hj') { const o = starts()[i + 1], j = jn(i); return hear(o - 4, o + j + 4, 'j' + i); }
      if (a === 'beat') { const p = parts[i], q = parts[i + 1], r = beat(bufs.get(p.id), p.b - jn(i), bufs.get(q.id), q.a); if (r.r < 0.18) return toast(t('p.ed.beatNg'), 3500); if (!r.d || r.r - r.base < 0.03) toast(t('p.ed.beat0'), 2800); else { stop(); setA(i + 1, 'a', q.a + r.d); toast(t('p.ed.beatOk', {n: Math.abs(r.d).toFixed(2)}), 3200); } const o = starts()[i + 1]; return hear(o - 4, o + jn(i) + 4, 'j' + i, true); }
      if (a === 'up' || a === 'dn') { stop(); const k = i + (a === 'up' ? -1 : 1); [parts[i], parts[k]] = [parts[k], parts[i]]; dirty = true; draw(); } if (a === 'rm') { stop(); parts.splice(i, 1); joins.splice(Math.max(0, i - 1), 1); dirty = true; draw(); }
      if (a === 'same' || a === 'other') {
        stop(); let id = parts.at(-1).id; if (a === 'other') { id = await openPicker(t('p.ed.other'), tracks.filter(y => y.dur && !needsConv(y)).map(y => ({v: y.id, label: y.title, sub: fmt(tLen(y))}))); if (!id) return; x.disabled = true; toast(t('p.ed.load')); }
        try { const o = await open(id); if (dead) return; const l = parts.at(-1), y = byId(id), from = a === 'same' && l.b < o.dur - 5 ? l.b : a === 'same' ? 0 : Math.min(trS(y), o.dur - MIN); parts.push({id, a: from, b: Math.min(o.dur, a === 'same' ? Math.max(from + 20, o.dur) : o.dur - trE(y))}); joins.push(JOIN[1]); dirty = true; draw(); sb.querySelector(`[data-p="${parts.length - 1}"]`)?.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (er) { logErr('edit', er); x.disabled = false; toast(t('p.ed.ng', {e: errText(er)}), 5000); }
      }
      if (a === 'save') make();
    });
    addEventListener('resize', function f() { if (dead) return removeEventListener('resize', f); sizes(); });

    /* ---------- 保存 ---------- */
    async function make() {
      stop(); const name = await askText(t('p.ed.name'), `${tr0.title} ${fmt(total()).replace(':', '-')}`, {ok: t('a.save')}); if (!name || dead) return; busy = true; save.disabled = all.disabled = true; const say = p => { save.textContent = t('p.ed.busy', {p: Math.round(p * 100)}); }; say(0.02); box.classList.add('busy');
      try {
        const T = total(), oc = new OfflineAudioContext(2, Math.ceil(T * SR), SR); put1(oc, oc.destination, 0, 0, T); const out = await oc.startRendering(); say(0.3); const wav = await toWav(out, p => say(0.3 + p * 0.2)); let blob = null; if (!cvBusy) blob = await toMp3(wav.slice(0), T, p => say(0.5 + p * 0.45));
        const f = blob ? new File([blob], name + '.mp3', {type: 'audio/mpeg'}) : new File([wav], name + '.wav', {type: 'audio/wav'}); say(0.97); const r = await importFiles([f], {quiet: true}); busy = false; dirty = false; if (!r.added.length) { box.classList.remove('busy'); save.disabled = all.disabled = false; save.innerHTML = ic('check') + t('p.ed.save'); return toast(r.skipped ? t('p.ed.dup') : t('p.ed.ng', {e: r.failed[0]?.why || ''}), 5000); }
        const y = byId(r.added[0]); y.title = name; y.cats = [...tr0.cats]; await patchTrack(y); close0(); scanSilence(); setView('songs'); openSong(y.id); toast(t('p.ed.done', {x: name}), 4500); logOp(t('op.import', {n: 1}));
      } catch (e) { logErr('edit', e, 'make'); busy = false; box.classList.remove('busy'); save.disabled = all.disabled = false; save.innerHTML = ic('check') + t('p.ed.save'); toast(t('p.ed.ng', {e: errText(e)}), 6000); }
    }
    draw();
  };
  const patchTrack = async y => { sortTracks(); await put('tracks', y); renderAll(); };

  async function toWav(b, onP) { // 16bit。つないだ所で音が割れないよう、いちばん大きい音に合わせて下げる
    const L = b.getChannelData(0), R = b.getChannelData(1), n = L.length, out = new ArrayBuffer(44 + n * 4), v = new DataView(out), s = (o, x) => { for (let i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); }; let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const k = (pk > 0.985 ? 0.985 / pk : 1) * 32767;
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
    const I = new Int16Array(out, 44, n * 2); for (let i = 0; i < n; i++) { I[i * 2] = Math.round(L[i] * k); I[i * 2 + 1] = Math.round(R[i] * k); if (!(i & 0x3ffff)) { onP(i / n); await new Promise(r => setTimeout(r)); } } return out;
  }
  async function toMp3(data, dur, onP) { // 変換部品(WMA を MP3 にするのと同じもの)が使えるときだけ。無ければ WAV のまま保存する
    try { if (!(await ffHas()) && !(navigator.onLine && await ffPrepare())) return null; } catch { return null; }
    cvBusy = true; try {
      const w = await ffStart(); return await new Promise((ok, ng) => { w.onmessage = e => { const m = e.data; if (m.id !== 'edit') return; if (m.type === 'prog') { let p = m.p; if (!(p >= 0 && p <= 1) && m.t > 0) p = m.t / 1e6 / dur; onP(Math.max(0, Math.min(1, p || 0))); } if (m.type === 'done') ok(new Blob([m.out], {type: 'audio/mpeg'})); if (m.type === 'err') ng(new Error(m.log || 'convert')); }; w.onerror = e => ng(new Error(e.message || 'worker')); w.postMessage({type: 'conv', id: 'edit', data, ext: 'wav', br: S.convQ === 'lo' ? '128k' : '256k'}, [data]); });
    } catch (e) { logErr('convert', e, 'edit'); return null; } finally { ffStop(); cvBusy = false; updConvBox(); }
  }
})();
