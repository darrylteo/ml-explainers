/*
 * LaTeX everywhere, with tooltips.
 *
 *   <div data-tex="\tip{G}{G} = 1 - \sum_k p_k^2" data-plain="G = 1 − Σ p_k²"></div>   a display formula
 *   text with $p_{(j)} \le \alpha$ in it                    inline maths, inside any container marked data-im
 *   <span data-calc="\frac{0.05}{4} = 0.0125" data-title="Holm's line at rank 2">…</span>   hover: how a number is made
 *   <span data-link="median">…</span>                     hover or click: the page highlights what the text refers to
 * Glossary: window.MATH_TIPS = { G: { name: 'Gini impurity', def: '… $p_k$ …', val: '…' }, … } (set before this script)
 *
 * \tip{key}{tex} wraps a symbol; hovering, focusing or tapping it shows the glossary entry. Tooltip text may hold
 * $…$ maths too. Canvases register hover regions with MathTips.hits(canvas). Needs KaTeX (CDN, before this file);
 * without it the plain text is shown.
 */
(function () {
  'use strict';
  const OPTS = {
    throwOnError: false, strict: false,
    trust: ctx => ctx.command === '\\htmlClass',
    macros: { '\\tip': '\\htmlClass{mxt-#1}{#2}' },
  };
  let tipEl = null, current = null, mode = null;   // mode: 'sym' | 'calc' | 'canvas'

  const tex = (s, display) => {
    if (!window.katex) return s;
    try { return window.katex.renderToString(s, Object.assign({ displayMode: !!display }, OPTS)); } catch (e) { return s; }
  };
  // "$…$" inside a string → KaTeX HTML (for tooltip text and canvas tooltips)
  const dollars = s => String(s).replace(/\$([^$]+)\$/g, (m, t) => tex(t, false));

  function keyOf(el) { for (const c of el.classList) if (c.startsWith('mxt-')) return c.slice(4); return null; }
  function symbolAt(target) { return target && target.closest ? target.closest('[class*="mxt-"]') : null; }
  // KaTeX lays invisible layout spans over parts of fractions, so the element under the pointer is not always the
  // symbol. Instead pick the smallest symbol in this formula whose box contains the pointer.
  function symbolAtPoint(x, y, target) {
    const f = target && target.closest ? (target.closest('[data-tex]') || target.closest('.im') || target.closest('.mcard')) : null; if (!f) return null;
    let best = null, area = Infinity;
    f.querySelectorAll('[class*="mxt-"]').forEach(s => {
      const r = s.getBoundingClientRect();
      if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) { const a = r.width * r.height; if (a < area) { area = a; best = s; } }
    });
    return best;
  }

  function el() {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'mathtip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    return tipEl;
  }
  // place the tooltip below a box (or above it, and left of the screen edge, when there is no room)
  function place(r) {
    const t = el(), tw = t.offsetWidth, th = t.offsetHeight, m = 10;
    let x = r.left + r.width / 2 - tw / 2, y = r.bottom + m;
    if (y + th > window.innerHeight - m) y = r.top - th - m;
    x = Math.max(m, Math.min(window.innerWidth - tw - m, x));
    t.style.left = x + 'px'; t.style.top = Math.max(m, y) + 'px';
  }
  function showHTML(html, box, m) {
    const t = el(); t.innerHTML = html; t.classList.add('show'); mode = m; place(box);
  }
  function show(sym) {
    const key = keyOf(sym), entry = (window.MATH_TIPS || {})[key];
    if (!entry) return;
    if (current && current !== sym) current.classList.remove('mx-on');
    sym.classList.add('mx-on'); current = sym;
    showHTML(`<b>${dollars(entry.name)}</b><span>${dollars(entry.def)}</span>${entry.val ? `<em>${dollars(entry.val)}</em>` : ''}`, sym.getBoundingClientRect(), 'sym');
  }
  // a calculation: a title, the arithmetic as a display formula, and an optional note
  function calcHTML(title, calc, note) {
    return `${title ? `<b>${dollars(title)}</b>` : ''}${calc ? `<div class="calc">${tex(calc, true)}</div>` : ''}${note ? `<span>${dollars(note)}</span>` : ''}`;
  }
  function showCalc(node) {
    if (current && current !== node) current.classList.remove('mx-on');
    node.classList.add('mx-on'); current = node;
    showHTML(calcHTML(node.dataset.title, node.dataset.calc, node.dataset.note), node.getBoundingClientRect(), 'calc');
  }
  function hide() { if (tipEl) tipEl.classList.remove('show'); if (current) current.classList.remove('mx-on'); current = null; mode = null; }

  // text → page links: hovering or tapping [data-link] tells the page which part of the picture or table to light up
  let linkOn = null;
  function link(key, on, click) { window.dispatchEvent(new CustomEvent('mxlink', { detail: { key, on, click: !!click } })); }

  function inlineDollars(root) {
    if (!window.katex) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeValue.indexOf('$') < 0 || (n.parentElement && n.parentElement.closest('.katex, code, pre, script, style, textarea, .code, [data-tex], .noim'))
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const parts = n.nodeValue.split(/\$([^$]+)\$/); if (parts.length < 3) return;
      const frag = document.createDocumentFragment();
      parts.forEach((p, i) => {
        if (i % 2 === 0) { if (p) frag.appendChild(document.createTextNode(p)); return; }
        const s = document.createElement('span'); s.className = 'im';
        try { window.katex.render(p, s, Object.assign({ displayMode: false }, OPTS)); } catch (e) { s.textContent = p; }
        frag.appendChild(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  function render(root) {
    root = root || document.body;
    root.querySelectorAll('[data-tex]').forEach(el => {
      const display = el.dataset.display !== 'inline';
      if (!window.katex) { el.textContent = el.dataset.plain || el.dataset.tex; el.classList.add('math-plain'); return; }
      try { window.katex.render(el.dataset.tex, el, Object.assign({ displayMode: display }, OPTS)); }
      catch (e) { el.textContent = el.dataset.plain || el.dataset.tex; el.classList.add('math-plain'); }
    });
    // $…$ is read as maths only inside containers that opt in with data-im (so a stray dollar elsewhere stays text)
    (root.closest && root.closest('[data-im]') ? [root] : root.querySelectorAll('[data-im]')).forEach(inlineDollars);
    root.querySelectorAll('[class*="mxt-"]').forEach(s => {
      const entry = (window.MATH_TIPS || {})[keyOf(s)];
      if (!entry) return;
      s.tabIndex = 0; s.setAttribute('role', 'button'); s.setAttribute('aria-label', entry.name.replace(/\$/g, ''));
    });
    root.querySelectorAll('[data-calc],[data-link]').forEach(s => { if (!s.hasAttribute('tabindex')) s.tabIndex = 0; });
  }

  /* canvases: each frame the page registers hover regions; the tooltip follows the pointer */
  function hits(canvas) {
    let list = [], on = null;
    // the topmost region under the pointer; a region with cell(x, y) splits itself into cells (null: no cell here)
    const find = (x, y) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const h = list[i];
        if (!(h.r != null ? (x - h.x) ** 2 + (y - h.y) ** 2 <= h.r * h.r : x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)) continue;
        if (!h.cell) return { h, key: h.key };
        const c = h.cell(x, y); if (c != null) return { h, key: h.key + ':' + c, c };
      }
      return null;
    };
    function at(e) {
      const r = canvas.getBoundingClientRect(), f = find(e.clientX - r.left, e.clientY - r.top);
      if (!f) { if (on) { on = null; if (mode === 'canvas') hide(); canvas.style.cursor = ''; api.onHover && api.onHover(null); } return; }
      const h = f.h;
      if (!on || f.key !== on.key) {
        on = { key: f.key, c: f.c }; const html = typeof h.html === 'function' ? h.html(f.c) : h.html;
        if (current) current.classList.remove('mx-on'); current = null;
        showHTML(html, { left: e.clientX - 1, right: e.clientX + 1, width: 2, top: e.clientY - 14, bottom: e.clientY + 14 }, 'canvas');
        canvas.style.cursor = 'help'; api.onHover && api.onHover(on);
      } else place({ left: e.clientX - 1, right: e.clientX + 1, width: 2, top: e.clientY - 14, bottom: e.clientY + 14 });
    }
    canvas.addEventListener('mousemove', at);
    canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') at(e); });
    canvas.addEventListener('mouseleave', () => { on = null; if (mode === 'canvas') hide(); api.onHover && api.onHover(null); });
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && on) { on = null; } });   // a drag starts fresh
    const api = {
      clear() { list = []; },
      // key identifies the region across frames (so the tooltip is not rebuilt every frame)
      rect(key, x, y, w, h, html, cell) { list.push({ key, x, y, w, h, html, cell }); },
      circle(key, x, y, r, html) { list.push({ key, x, y, r, html }); },
      get hovered() { return on && on.key; },
      onHover: null,
    };
    return api;
  }

  document.addEventListener('mousemove', e => {
    if (e.target && e.target.tagName === 'CANVAS') return;           // canvases manage their own tooltips
    const s = symbolAtPoint(e.clientX, e.clientY, e.target);
    if (s) { if (s !== current) show(s); }
    else {
      const c = e.target && e.target.closest ? e.target.closest('[data-calc]') : null;
      if (c) { if (c !== current) showCalc(c); }
      else if (current || mode === 'calc' || mode === 'sym') hide();
    }
    const l = e.target && e.target.closest ? e.target.closest('[data-link]') : null, k = l ? l.dataset.link : null;
    if (k !== linkOn) { if (linkOn) link(linkOn, false); linkOn = k; if (k) link(k, true); }
  }, { passive: true });
  document.addEventListener('focusin', e => {
    const s = symbolAt(e.target); if (s) return show(s);
    const c = e.target.closest && e.target.closest('[data-calc]'); if (c) showCalc(c);
    const l = e.target.closest && e.target.closest('[data-link]'); if (l) link(l.dataset.link, true);
  });
  document.addEventListener('focusout', e => {
    if (symbolAt(e.target) || (e.target.closest && e.target.closest('[data-calc]'))) hide();
    const l = e.target.closest && e.target.closest('[data-link]'); if (l) link(l.dataset.link, false);
  });
  document.addEventListener('click', e => {                          // tap support, and click-to-show for links
    if (e.target && e.target.tagName === 'CANVAS') return;
    const s = symbolAtPoint(e.clientX, e.clientY, e.target) || symbolAt(e.target);
    if (s) { show(s); return; }
    const c = e.target.closest && e.target.closest('[data-calc]');
    if (c) showCalc(c); else if (current) hide();
    const l = e.target.closest && e.target.closest('[data-link]'); if (l) link(l.dataset.link, true, true);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', () => { if (mode !== 'canvas') hide(); }, true);

  window.MathTips = { render, hits, calcHTML, tex, dollars, hide };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => render()); else render();
})();
