/*
 * MathText: canvas labels whose maths is set in KaTeX's own fonts, so a chart reads like the formulas beside it.
 *
 *   MathText.draw(ctx, 'line $\\alpha / m = 0.0100$', x, y, { size: 13, color: '#fff', base: '700 13px JetBrains Mono' })
 *   MathText.width(ctx, str, opts)
 *
 * Inside $…$: single letters and Greek are italic (KaTeX_Math), numbers and words upright (KaTeX_Main),
 * _x / _{…} subscripts, ^x / ^{…} superscripts, \hat{S}, Greek (\alpha … \phi, \Delta, \Sigma), \le \ge \cdot \times \pm \ell \ldots \, and \text{…}.
 * Relations and operators get TeX's spacing. Outside $…$ the text uses opts.base. y is the vertical middle.
 * The KaTeX stylesheet declares the fonts; MathText.load() asks the browser to fetch them.
 */
(function (root) {
  'use strict';
  const CMD = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', sigma: 'σ', phi: 'φ', varphi: 'φ',
    Delta: 'Δ', Sigma: 'Σ', le: '≤', ge: '≥', leq: '≤', geq: '≥', cdot: '·', times: '×', pm: '±',
    ell: 'ℓ', ldots: '…', approx: '≈', ne: '≠', to: '→', infty: '∞', prod: '∏', sum: 'Σ', lt: '<', gt: '>', min: 'min', max: 'max', log: 'log', exp: 'exp' };
  const REL = '=<>≤≥≈≠→', OP = '+−×·±/';
  const FONT_IT = s => `italic ${s}px KaTeX_Math`, FONT_RM = s => `${s}px KaTeX_Main`;

  // parse maths into runs: {t, it, sc, dy, hat, sp (em of space before), spa (after)}
  function parseMath(s, sc, dy, out) {
    let i = 0;
    const group = () => {                       // the next {…} or single character
      if (s[i] === '{') { let d = 0, j = i; do { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; } while (d && j < s.length); const g = s.slice(i + 1, j - 1); i = j; return g; }
      return s[i++] || '';
    };
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (c === '\\') {
        let j = i + 1; while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        let name = s.slice(i + 1, j); if (!name) { name = s[j]; j++; } i = j;
        if (name === ',') { out.push({ t: '', sp: .17 * sc }); continue; }
        if (name === 'hat') { const g = group(); out.push({ t: g, it: true, sc, dy, hat: true }); continue; }
        if (name === 'text' || name === 'mathrm') { out.push({ t: group(), it: false, sc, dy }); continue; }
        if (name === '!' ) continue;
        const sym = CMD[name] || name;
        if (/^[a-z]{2,}$/.test(sym)) { out.push({ t: sym, it: false, sc, dy, spa: .17 * sc }); continue; }
        pushChar(sym); continue;
      }
      if (c === '_' || c === '^') { i++; const g = group(); out.push({ t: '' }); parseMath(g, sc * .72, dy + (c === '_' ? .24 : -.4) * sc, out); continue; }
      if (/[A-Za-z]/.test(c)) {
        let j = i; while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
        const w = s.slice(i, j); i = j;
        out.push(w.length > 1 ? { t: w, it: false, sc, dy } : { t: w, it: true, sc, dy }); continue;
      }
      if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; out.push({ t: s.slice(i, j), it: false, sc, dy }); i = j; continue; }
      i++; pushChar(c === '-' ? '−' : c);
    }
    function pushChar(ch) {
      if (/[α-ω]/.test(ch)) out.push({ t: ch, it: true, sc, dy });
      else if (REL.includes(ch)) out.push({ t: ch, it: false, sc, dy, sp: .28 * sc, spa: .28 * sc });
      else if (OP.includes(ch)) {
        const prev = out.length ? out[out.length - 1].t : '', unary = !prev || REL.includes(prev) || OP.includes(prev) || prev === '(' || prev === ',';
        const g = unary ? 0 : (ch === '/' ? .05 : .22) * sc;      // a sign (−5) sits tight; a binary operator gets TeX's space
        out.push({ t: ch, it: false, sc, dy, sp: g, spa: g });
      }
      else out.push({ t: ch, it: false, sc, dy, spa: ch === ',' ? .17 * sc : 0 });
    }
    return out;
  }
  function layout(ctx, str, o) {
    const size = o.size || 13, msize = size * (o.mscale || 1.12), base = o.base || `600 ${size}px Space Grotesk, sans-serif`;
    const parts = String(str).split('$'), runs = [];
    parts.forEach((p, k) => {
      if (!p) return;
      if (k % 2 === 0) runs.push({ t: p, font: base, dy: 0 });
      else parseMath(p, 1, 0, []).forEach(r => runs.push({ t: r.t, font: (r.it ? FONT_IT : FONT_RM)(msize * (r.sc || 1)), dy: (r.dy || 0) * msize, hat: r.hat, sp: (r.sp || 0) * msize, spa: (r.spa || 0) * msize }));
    });
    let x = 0;
    runs.forEach(r => { x += r.sp || 0; ctx.font = r.font; r.x = x; r.w = ctx.measureText(r.t).width; x += r.w + (r.spa || 0); });
    return { runs, width: x, size };
  }
  function width(ctx, str, o) { return layout(ctx, str, o || {}).width; }
  function draw(ctx, str, x, y, o) {
    o = o || {}; const L = layout(ctx, str, o);
    const x0 = o.align === 'center' ? x - L.width / 2 : o.align === 'right' ? x - L.width : x;
    ctx.save(); ctx.fillStyle = o.color || '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const yb = y + L.size * .36;
    L.runs.forEach(r => {
      if (!r.t) return;
      ctx.font = r.font; ctx.fillText(r.t, x0 + r.x, yb + r.dy);
      if (r.hat) {                                  // a circumflex over the letter
        const cx = x0 + r.x + r.w * .58, top = yb + r.dy - L.size * 1.02, hw = r.w * .3;
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, L.size / 13); ctx.beginPath();
        ctx.moveTo(cx - hw, top + L.size * .14); ctx.lineTo(cx, top); ctx.lineTo(cx + hw, top + L.size * .14); ctx.stroke();
      }
    });
    ctx.restore();
    return L.width;
  }
  function load() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['italic 16px KaTeX_Math', '16px KaTeX_Main'].map(f => document.fonts.load(f, 'αx0'))).catch(() => {});
  }
  root.MathText = { draw, width, load, parse: s => parseMath(s, 1, 0, []) };
})(typeof window !== 'undefined' ? window : globalThis);
