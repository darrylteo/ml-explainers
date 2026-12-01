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
console.log(`maths font: ${checked} lines on ${PAGES.length} pages, ${fails} with plain-text maths`);
process.exit(fails ? 1 : 0);
