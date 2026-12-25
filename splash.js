// おとばこplus 起動の演出
// 明るい氷の上を、青(FP)と赤(SP)の2本のエッジが別々の方向から滑ってきて、まん中で交わり「＋」になる。
// ＋ が右へよけると、うしろから OTOBAKO が出てくる。最後は、画面の左上のロゴの場所へ収まる。
// 設定で、フル(約2.5秒)・カット(ロゴだけ。約1.5秒)・なし を選べる。色は「きせかえ」と明るさに合わせる。
// 音は出さない(リンクのスピーカーにつながったまま開くことがあるため)。押すかキーで、いつでも飛ばせる。
(function () {
  // ロゴの形。1マス = ロゴの元の大きさ。＋ のまん中は (471, 23)、半分の長さは 36。logo.py で作る
  const GL = [[0.0, "M31.5 0C54.65 0 63 6.36 63 24C63 41.64 54.65 48 31.5 48C8.35 48 0 41.64 0 24C0 6.36 8.35 0 31.5 0ZM31.5 8.3C16.31 8.3 9.8 13.01 9.8 24C9.8 34.99 16.31 39.7 31.5 39.7C46.69 39.7 53.2 34.99 53.2 24C53.2 13.01 46.69 8.3 31.5 8.3Z"], [67.6, "M0 0H48V8.3H28.9V48H19.1V8.3H0Z"], [120.2, "M31.5 0C54.65 0 63 6.36 63 24C63 41.64 54.65 48 31.5 48C8.35 48 0 41.64 0 24C0 6.36 8.35 0 31.5 0ZM31.5 8.3C16.31 8.3 9.8 13.01 9.8 24C9.8 34.99 16.31 39.7 31.5 39.7C46.69 39.7 53.2 34.99 53.2 24C53.2 13.01 46.69 8.3 31.5 8.3Z"], [192.6, "M0 0H26.5C39.5 0 44.8 4 44.8 12C44.8 17.4 42.3 21 37.2 22.6C44.9 23.9 48.8 28 48.8 34.6C48.8 43.6 42.4 48 28.5 48H0ZM9.8 7.9V19.5H27.2C32.9 19.5 35.2 17.8 35.2 13.7C35.2 9.6 32.9 7.9 27.2 7.9ZM9.8 27V40.1H28C35.8 40.1 39 38.2 39 33.5C39 28.9 35.8 27 28 27Z"], [244.6, "M0 48L22.3 0H33.7L56 48H45.2L40.5 37.6H15.5L10.8 48ZM18.9 30H37.1L28 9.8Z"], [308.0, "M0 0H9.8V20.4L33.2 0H47.4L24.3 20L49.2 48H36.7L17.3 26L9.8 32.5V48H0Z"], [359.8, "M31.5 0C54.65 0 63 6.36 63 24C63 41.64 54.65 48 31.5 48C8.35 48 0 41.64 0 24C0 6.36 8.35 0 31.5 0ZM31.5 8.3C16.31 8.3 9.8 13.01 9.8 24C9.8 34.99 16.31 39.7 31.5 39.7C46.69 39.7 53.2 34.99 53.2 24C53.2 13.01 46.69 8.3 31.5 8.3Z"]], BL = "M433.56 26.60L434.83 27.21L436.08 27.46L437.33 27.65L438.57 27.81L439.81 27.94L441.05 28.07L442.28 28.19L443.52 28.31L444.76 28.42L445.99 28.44L447.21 28.32L448.44 28.21L449.66 28.10L450.88 27.99L452.10 27.89L453.33 27.79L454.55 27.69L455.77 27.60L457.00 27.51L458.22 27.42L459.45 27.34L460.67 27.25L461.90 27.18L463.12 27.10L464.35 27.04L465.57 26.97L465.91 26.95L466.76 17.97L466.17 18.04L464.95 18.18L463.73 18.32L462.51 18.47L461.29 18.62L460.07 18.78L458.85 18.94L457.63 19.11L456.41 19.28L455.20 19.45L453.98 19.63L452.76 19.82L451.54 20.01L450.33 20.20L449.11 20.40L447.90 20.60L446.68 20.81L445.47 21.02L444.26 21.38L443.06 21.84L441.87 22.31L440.67 22.79L439.48 23.29L438.28 23.80L437.09 24.35L435.90 24.93L434.72 25.58L433.56 26.60ZM481.36 26.45L481.53 26.44L482.76 26.43L483.99 26.42L485.23 26.41L486.46 26.41L487.70 26.41L488.93 26.41L490.17 26.42L491.42 26.43L492.66 26.45L493.92 26.47L495.18 26.49L496.44 26.51L497.72 26.54L499.01 26.57L500.31 26.61L501.63 26.64L502.97 26.68L504.34 26.72L505.74 26.77L507.19 26.81L508.68 26.85L505.32 15.91L504.35 15.89L503.33 15.88L502.27 15.87L501.17 15.88L500.05 15.89L498.91 15.90L497.75 15.92L496.58 15.95L495.40 15.98L494.20 16.02L493.00 16.06L491.80 16.10L490.59 16.15L489.37 16.20L488.16 16.26L486.94 16.32L485.72 16.39L484.50 16.46L483.27 16.54L482.05 16.62L481.68 16.64Z", RD = "M474.60 -14.44L473.82 -13.26L473.40 -12.06L473.05 -10.85L472.72 -9.65L472.42 -8.44L472.12 -7.23L471.83 -6.02L471.55 -4.81L471.27 -3.60L471.08 -2.38L471.03 -1.15L470.97 0.07L470.91 1.30L470.85 2.52L470.79 3.75L470.72 4.97L470.65 6.20L470.58 7.42L470.50 8.65L470.42 9.87L470.34 11.09L470.25 12.32L470.16 13.54L470.06 14.76L469.96 15.99L469.86 17.21L469.76 18.43L469.65 19.65L469.53 20.88L469.42 22.10L469.30 23.32L469.17 24.54L469.05 25.76L468.91 26.98L468.78 28.20L468.64 29.42L468.50 30.64L468.35 31.87L468.20 33.09L468.05 34.31L467.89 35.53L467.73 36.75L467.56 37.97L467.39 39.20L467.22 40.42L467.04 41.65L466.86 42.88L466.68 44.11L466.49 45.35L466.29 46.59L466.10 47.84L465.89 49.10L465.69 50.37L465.47 51.66L465.26 52.96L465.04 54.29L464.81 55.64L464.57 57.02L464.33 58.45L464.09 59.92L475.39 58.08L475.54 57.12L475.69 56.11L475.84 55.06L475.99 53.98L476.13 52.87L476.27 51.74L476.41 50.59L476.54 49.42L476.67 48.25L476.80 47.06L476.93 45.87L477.05 44.67L477.16 43.46L477.28 42.25L477.38 41.04L477.49 39.82L477.59 38.60L477.69 37.39L477.78 36.17L477.87 34.94L477.95 33.72L478.03 32.50L478.10 31.28L478.18 30.05L478.24 28.83L478.31 27.60L478.36 26.38L478.42 25.15L478.47 23.93L478.51 22.70L478.56 21.47L478.59 20.25L478.63 19.02L478.65 17.79L478.68 16.56L478.70 15.34L478.71 14.11L478.72 12.88L478.73 11.65L478.73 10.42L478.73 9.19L478.72 7.96L478.71 6.73L478.70 5.50L478.67 4.27L478.65 3.04L478.62 1.81L478.58 0.58L478.54 -0.66L478.50 -1.89L478.31 -3.13L478.02 -4.38L477.71 -5.63L477.40 -6.88L477.07 -8.13L476.72 -9.38L476.35 -10.64L475.94 -11.89L475.45 -13.15L474.60 -14.44Z", WW = 507, PX = 471, PY = 23, PH = 36, VB = [-1, -15, 511];
  const cl = x => Math.max(0, Math.min(1, x)), out = (x, n) => 1 - Math.pow(1 - cl(x), n), read = k => { try { return localStorage.getItem('obp.' + k) ?? localStorage.getItem('oba.' + k); } catch (e) { return null; } };
  const conf = () => { let s = {}; try { s = JSON.parse(read('settings') || '{}'); } catch (e) {} const l = read('logo') || ''; return {op: s.op === 'edge' ? 'cut' : s.op || 'full', club: (s.club || '').trim(), logo: /^data:image\//.test(l) ? l : ''}; };

  function play(done, force) {
    const cf = conf(), op = force || (cf.op === 'off' ? 'full' : cf.op), named = !!(cf.club || cf.logo), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, short = op === 'cut' || calm;
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), root = document.createElement('div'); root.id = 'splash'; root.setAttribute('aria-hidden', 'true'); root.innerHTML = '<div class="bk"><canvas></canvas></div><canvas class="lk"></canvas>';
    if (named) { const c = document.createElement('div'); c.className = 'spc'; if (cf.logo) { const i = new Image(); i.src = cf.logo; i.alt = ''; c.append(i); } if (cf.club) { const b = document.createElement('b'); b.textContent = cf.club; c.append(b); } root.append(c); }
    document.body.appendChild(root); const [ca, cb] = root.querySelectorAll('canvas'), a = ca.getContext('2d'), b = cb.getContext('2d'); for (const c of [ca, cb]) { c.width = W * dpr; c.height = H * dpr; }
    const col = v => { root.style.color = v; return getComputedStyle(root).color; }, INK = col('var(--ink)'), FP = col('var(--fp)'), SP = col('var(--sp)'), ET = col('var(--etch)'), SN = col('color-mix(in srgb,var(--etch) 80%,var(--ink))');
    // 氷:前の人たちの、うすい滑り跡
    a.scale(dpr, dpr); a.strokeStyle = ET; { let s = 11; const rn = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const R = 90 + rn() * Math.max(W, H) * 0.55, q = rn() * 6.3; a.globalAlpha = 0.16 + rn() * 0.34; a.lineWidth = 0.7 + rn(); a.beginPath(); a.arc(rn() * W, rn() * H, R, q, q + 0.5 + rn() * 1.5); a.stroke(); } a.globalAlpha = 1; }

    const cx = W / 2, cy = H * (named ? 0.45 : 0.48), h0 = Math.max(56, Math.min(128, Math.min(W, H) * 0.17)), k1 = Math.min(W * 0.76, 640, H * 1.5) / WW, x1 = cx - WW * k1 / 2, y1 = cy - PY * k1, glyph = GL.map(g => new Path2D(g[1])), pb = new Path2D(BL), pr = new Path2D(RD);
    // 2本のエッジが滑ってくる道。最後は ＋ の刃の跡に、まっすぐつながる
    const edge = (p0, p1, back, s, e) => { // s→e が ＋ の刃。back は、そこへまっすぐ入ってくる長さ
      const dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy), P = [p0, p1, [s[0] - dx / l * back, s[1] - dy / l * back], s], pts = [], L = [0];
      for (let i = 0; i <= 220; i++) { const t = i / 220, u = 1 - t; pts.push([0, 1].map(j => u * u * u * P[0][j] + 3 * u * u * t * P[1][j] + 3 * u * t * t * P[2][j] + t * t * t * P[3][j])); if (i) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
      return {pts, L, run: L[220], len: l, s, e};
    };
    const A = edge([-W * 0.62, H * 0.5], [-W * 0.52, H * 0.05], W * 0.3, [-1.04 * h0, 0.1 * h0], [h0, -0.045 * h0]), B = edge([W * 0.62, -H * 0.12], [W * 0.34, -H * 0.62], H * 0.24, [0.1 * h0, -1.04 * h0], [-0.035 * h0, h0]);
    const MP = 200, pt = []; const spray = (x, y, dx, dy, sp, r) => { if (pt.length > MP) pt.shift(); pt.push({x, y, vx: dx * sp, vy: dy * sp, l: 1, d: 1.6 + Math.random() * 2.2, r}); };
    const T = short ? {a: 0, b: 60, d: 240, mv: 250, end: calm ? 1100 : 1350} : {a: 0, b: 150, d: 900, mv: 1080, end: 2250}; if (named) T.end += 250;
    let tm = 0, last = 0, stop = false, leaving = false, raf = 0, hit = false;
    const pos = q => { const e = out(q, 4); return {e, x: cx + (x1 + PX * k1 - cx) * e, y: cy, h: h0 + (PH * k1 - h0) * e}; };
    function trail(E, u, c, fade) { // 近づいてくる細い線
      const p = u * (E.run + E.len), n = E.L.findIndex(l => l > p), m = n < 0 ? 220 : Math.max(1, n), at = i => [cx + E.pts[i][0], cy + E.pts[i][1]];
      if (fade > 0) { b.strokeStyle = c; b.lineCap = 'butt'; b.lineJoin = 'round'; for (const [w, k, f0] of [[1.5, 0.42, 0], [2.6, 0.4, 0.45]]) { const f = Math.floor(f0 * 220); if (m <= f + 1) continue; b.globalAlpha = fade * k; b.lineWidth = w; b.beginPath(); b.moveTo(...at(f)); for (let i = f + 1; i <= m; i++) b.lineTo(...at(i)); b.stroke(); } b.globalAlpha = 1; }
      const f = cl((p - E.run) / E.len), h = at(m); return f > 0 ? [cx + E.s[0] + (E.e[0] - E.s[0]) * f, cy + E.s[1] + (E.e[1] - E.s[1]) * f, E.e[0] - E.s[0], E.e[1] - E.s[1]] : [h[0], h[1], E.pts[m][0] - E.pts[m - 1][0], E.pts[m][1] - E.pts[m - 1][1]];
    }
    function draw() {
      const ua = out((tm - T.a) / T.d, 1.55), ub = out((tm - T.b) / T.d, 1.55), q = (tm - T.mv) / 620, P = pos(q), k = P.h / PH, bump = 1 + 0.05 * Math.sin(Math.PI * cl((tm - T.b - T.d) / 220)) * (short ? 0 : 1);
      b.setTransform(dpr, 0, 0, dpr, 0, 0); b.clearRect(0, 0, W, H);
      const fd = short ? 0 : 1 - cl((tm - T.d - 60) / 420), ha = trail(A, ua, FP, fd), hb = trail(B, ub, SP, fd);
      if (!short) for (const [u, h] of [[ua, ha], [ub, hb]]) if (h && u < 0.995 && u > 0.05) { const l = Math.hypot(h[2], h[3]) || 1; for (let i = 0; i < 2; i++) { const s = Math.random() < 0.5 ? -1 : 1; spray(h[0], h[1], -h[2] / l * 0.3 + s * h[3] / l * Math.random(), -h[3] / l * 0.3 - s * h[2] / l * Math.random(), 30 + 90 * Math.random(), 0.8 + Math.random() * 1.5); } }
      if (!hit && !short && tm > T.b + T.d - 40) { hit = true; for (let i = 0; i < 90; i++) { const z = Math.random() * 6.3, s = 60 + 420 * Math.pow(Math.random(), 1.8); spray(cx, cy, Math.cos(z), Math.sin(z), s, 0.8 + Math.random() * 2.2); } }
      b.fillStyle = SN; for (const o of pt) { b.globalAlpha = cl(o.l); b.beginPath(); b.arc(o.x, o.y, o.r, 0, 7); b.fill(); } b.globalAlpha = 1;
      // 名前は、＋ の左の縁から出てくる
      if (P.e > 0) { b.save(); b.beginPath(); b.rect(-10, 0, P.x - P.h * 1.02 + 10, H); b.clip(); b.translate(x1 + (cx - x1) * (1 - P.e), y1); b.scale(k1, k1); b.fillStyle = INK; GL.forEach((g, i) => { b.save(); b.translate(g[0], 0); b.fill(glyph[i]); b.restore(); }); b.restore(); }
      // ＋ は、エッジが通ったところまで見える
      const fa = short ? ua : cl((ua * (A.run + A.len) - A.run) / A.len), fb = short ? ub : cl((ub * (B.run + B.len) - B.run) / B.len);
      b.save(); b.translate(P.x, P.y); b.scale(k * bump, k * bump); b.translate(-PX, -PY);
      if (fa > 0) { b.save(); b.beginPath(); b.rect(PX - 45, PY - 60, 90 * fa, 120); b.clip(); b.fillStyle = FP; b.fill(pb); b.restore(); } if (fb > 0) { b.save(); b.beginPath(); b.rect(PX - 60, PY - 45, 120, 90 * fb); b.clip(); b.fillStyle = SP; b.fill(pr); b.restore(); } b.restore();
      if (q > 0.5) root.classList.add('on');
    }
    const finish = () => { if (stop) return; stop = true; cancelAnimationFrame(raf); removeEventListener('keydown', skip, true); root.remove(); done && done(); };
    function leave() {
      if (leaving) return; leaving = true; root.classList.add('bye'); root.style.pointerEvents = 'none'; removeEventListener('keydown', skip, true); const w = document.querySelector('#brand .wm'), q = w && w.getBoundingClientRect();
      if (q && q.width > 8 && !calm && tm > T.mv + 500) { const u = q.width / VB[2], s = u / k1, tx = q.left - VB[0] * u, ty = q.top - VB[1] * u; cb.style.transformOrigin = `${x1}px ${y1}px`; cb.style.transform = `translate(${tx - x1}px,${ty - y1}px) scale(${s})`; } else root.classList.add('near');
      setTimeout(finish, 430);
    }
    const skip = () => leave(); root.addEventListener('pointerdown', skip); addEventListener('keydown', skip, true);
    const frame = now => {
      if (stop) return; const dt = last ? Math.min(34, now - last) : 0; last = now; tm += dt; const s = dt / 1000, dr = Math.pow(0.05, s); for (const o of pt) { o.x += o.vx * s; o.y += o.vy * s; o.vx *= dr; o.vy *= dr; o.l -= s * o.d; }
      if (!leaving) draw(); if (tm > T.end && (document.body.classList.contains('ready') || tm > 8000)) leave(); raf = requestAnimationFrame(frame);
    };
    if (calm) { tm = T.mv + 700; draw(); setTimeout(leave, 900); } else raf = requestAnimationFrame(frame);
  }

  self.playSplash = play;
  let no = conf().op === 'off'; try { if (sessionStorage.getItem('obp.noSplash')) { sessionStorage.removeItem('obp.noSplash'); no = true; } const p = JSON.parse(localStorage.getItem('obp.prac') || 'null'); if (p && p.t0) no = true; } catch (e) {} // ロック中の開き直しと、更新での読み直しでは出さない
  if (!no && !document.hidden) play();
})();
