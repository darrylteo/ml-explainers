// Every mathematical symbol a page shows is set in the maths font: inside $…$ (inline KaTeX, or MathText on a canvas),
// a data-tex formula, or a data-calc tooltip. This finds maths glyphs left as plain text in a page's markup and
// script strings. Exit code 1 on any. Run: npm test
// Ignored: code panels (Code.mount), comments, data-plain fallbacks, and the separators · → ✓ ✕ ■ ↑ ↓.
import fs from 'node:fs';

// every explainer (run `node tests/mathfont.mjs pca` to audit one page)
const PAGES = process.argv.length > 2 ? process.argv.slice(2) : ['random-forest', 'xgboost', 'hierarchical-clustering', 'pca', 'eigenvectors', 'multiple-testing', 'kaplan-meier'];
const GLYPH = /[α-ωΑ-Ω≤≥≠≈×−±∑∏√∞ⱼ₀-₉₍₎⁰-⁹⁻Ŝŝ]/g;
let fails = 0, checked = 0;
for (const p of PAGES) {
  const src = fs.readFileSync(new URL(`../site/${p}/index.html`, import.meta.url), 'utf8');
  const lines = src.split('\n');
  let inCode = false, inBlock = false;
  lines.forEach((raw, n) => {
    let s = raw;
    if (/Code\.mount\(/.test(s)) inCode = true;
    if (inCode) { if (/^\}\);/.test(s.trim())) inCode = false; return; }
    if (inBlock) { if (s.includes('*/')) { inBlock = false; s = s.slice(s.indexOf('*/') + 2); } else return; }
    s = s.replace(/\/\*.*?\*\//g, '');
    if (s.includes('/*')) { inBlock = true; s = s.slice(0, s.indexOf('/*')); }
    s = s.replace(/(^|[^:\\])\/\/.*$/, '$1')                 // line comments (not URLs)
      .replace(/data-(plain|tex|calc|title|note)="[^"]*"/g, '')
      .replace(/\$\{/g, '{')                                  // a JS template's ${…} is not maths
      .replace(/\$[^$\n]*?\$/g, '');                          // inline maths
    checked++;
    const hits = s.match(GLYPH);
    if (hits) { fails++; console.log(`FAIL M ${p}:${n + 1}: ${[...new Set(hits)].join(' ')} as plain text: ${raw.trim().slice(0, 110)}`); }
  });
}
// M2: inside a <script>, TeX written in a JS string needs its backslash doubled: '\alpha' is "alpha" and
// '\times' starts with a tab, so the formula silently loses its symbols. Markup attributes take single backslashes.
const TEX = 'alpha|beta|gamma|lambda|eta|mu|sigma|ell|le|ge|leq|geq|ne|approx|times|cdot|pm|frac|dfrac|tfrac|sqrt|sum|prod|bar|hat|tilde|text|mathrm|mathbf|left|right|quad|qquad|tip|min|max|log|exp|in|infty|begin|end|bigcup|Big';
const SINGLE = new RegExp(`(^|[^\\\\])\\\\(${TEX})(?![a-zA-Z])`);
let bad = 0;
for (const p of PAGES) {
  const src = fs.readFileSync(new URL(`../site/${p}/index.html`, import.meta.url), 'utf8'), lines = src.split('\n');
  // tags bound to String.raw (const T = String.raw) keep single backslashes, as String.raw`…` does
  const rawTags = ['String\\.raw', ...[...src.matchAll(/const (\w+) = String\.raw;/g)].map(m => m[1])];
  const rawTpl = new RegExp(`(?:^|[^\\w.])(?:${rawTags.join('|')})\`[^\`]*\``, 'g');
  let inScript = false;
  lines.forEach((raw, n) => {
    if (/<script(?![^>]*\bsrc=)[^>]*>/.test(raw)) inScript = true;
    if (inScript) {
      const s = raw.replace(/(^|[^:\\])\/\/.*$/, '$1').replace(rawTpl, ' '), m = s.match(SINGLE);
      if (m) { bad++; console.log(`FAIL M2 ${p}:${n + 1}: \\${m[2]} has one backslash inside a script string: ${raw.trim().slice(0, 100)}`); }
    }
    if (/<\/script>/.test(raw)) inScript = false;
  });
}
console.log(`maths font: ${checked} lines on ${PAGES.length} pages, ${fails} with plain-text maths, ${bad} script strings with a lost backslash`);
process.exit(fails || bad ? 1 : 0);
