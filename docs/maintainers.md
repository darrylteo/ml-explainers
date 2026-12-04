# Maintainer reference

Detail behind `AGENTS.md` (the rules live there). Paths are from the project root.

## Shared files

Shared by every page, in `site/shared/`:

| File | What it does |
|---|---|
| `cosmos.css` | The dark "cosmos" theme: colour tokens, nebula background, static starfield with a few twinkling stars, glowing panels and buttons. Load it after the page's own `<style>`. |
| `sound.js` | `Sound`: generative ambient music (Web Audio, no audio files) with a hall reverb and ping-pong delay, plus effects tuned to the current chord. `Sound.mood('intro' / 'build' / 'forest' / 'predict')` sets how busy the music is; Music and Sound toggles are remembered per browser. |
| `math.js` | Typesets formulas with KaTeX (CDN, pinned 0.16.11) and shows a tooltip for each symbol. Write `<div data-tex="..." data-plain="...">`, wrap symbols as `\tip{key}{tex}`, and define `window.MATH_TIPS = { key: { name, def, val? } }` before loading it (tooltip text may hold `$…$`). Inside a container marked `data-im`, `$…$` in any text is inline KaTeX. `data-calc="tex"` (with `data-title`, `data-note`) shows how a number is computed on hover; `data-link="key"` fires an `mxlink` event so the page can light up what a sentence refers to. `MathTips.hits(canvas)` gives canvases the same tooltips (rect, circle, or a region split into cells). Falls back to the plain text if KaTeX can't load. |
| `fx.js` | `FX`: canvas glow sprites and ball trails, drawn with additive blending instead of `shadowBlur` so hundreds of balls stay at 60 fps. |
| `code.js` | `Code`: the R / Python script panel. `Code.mount(sel, { R: [[id, line], …], Python: [...] })`, then `Code.focus([ids])` lights the lines for the current step. Lines with the same id stay in step across languages. |
| `unsup.js` | `Unsup`: R-exact `scale`, `hclustWard` (ward.D2 merge, height, order), `cutree`, `cutHeight` and `prcomp`, for the clustering and PCA pages. Also loads in Node for the tests. |
| `pollution.js` | `POLLUTION`: the Week 10 `pollution.csv` (60 × 16), the 10 by-hand rows, R's PC signs and R's k-means labels (R's random starts can't be replayed in JS). |
| `stats.js` | `Stats`: R-exact `pAdjust` (none, bonferroni, holm, BH), `decide` (the walk each rule takes along the sorted p-values, as the slides state it), `km` (survfit on start–stop rows, with Greenwood's log-scale 95% band and the median) and `patients`. Also loads in Node for the tests. |
| `multitest.js` | `MULTITEST`: the 5 fund managers from the Week 12 slides and the simulated drug experiments (100 drugs, 5 runs for each of 0, 10, 30, 60 that really work) plus the long-run FWER/FDR table. **Generated** by `tests/reference-week12.R`; don't edit by hand. |
| `heart.js` | `HEART`: the Week 12 lab's `heart.csv` (172 rows, 103 patients). |
| `salmon.js` | `SALMON`: the dead-salmon scan, 8,064 voxels (112 × 72) of pure-noise t-tests (df 131), p-values to 6 significant digits. **Generated** by `tests/reference-week12.R`. |
| `mathtext.js` | `MathText`: canvas labels whose `$…$` parts are drawn in KaTeX's own fonts (italic letters and Greek, upright numbers, sub- and superscripts, `\hat`, TeX spacing). SVG labels use `<tspan class="mi">` (KaTeX_Math italic) and `class="mo"` (KaTeX_Main) instead. |
| `chibi.js` | `Chibi.draw(ctx, 'marine' or 'pekora', x, y, scale, pose)`: the two characters from the LLMs-for-ESD talk decks, with arms and legs for climbing, hopping, cheering and stopping. Fan art of Hololive talents, used non-commercially. |

## Deep links

The clustering, PCA and eigenvector pages accept deep links that jump to a step with the earlier ones done: `hierarchical-clustering/#merge`, `#all`, `#cut`, `#scale`; `pca/#spin`, `#three`, `#all`, `#map`; `eigenvectors/#stretch`, `#find`, `#spread`, `#repeat`; `multiple-testing/#bonferroni` (or `#sort`), `#holm`, `#bh`, `#drugs`, `#which`; `kaplan-meier/#follow`, `#hand`, `#whole`.

## What `npm test` covers

`tests/check.mjs` checks every number the clustering and PCA pages show against R (`tests/reference.json`): the data, `scale`, `hclust` merge/height/order for the raw, scaled and by-hand trees, `cutree` for k = 1–10, the `tapply` means, `prcomp` sdev/rotation/scores, the eigenvector page's `cov()` and eigenvalues, and PCA step 3's best PC2 when a learner keeps their own PC1. It also checks that `site/shared/pollution.js` matches `data/pollution.csv`. It exits 1 on any mismatch.

`tests/check-week12.mjs` checks the Week 12 pages against `tests/reference-week12.json`: `heart.js` against `data/heart.csv`; `pAdjust` against `p.adjust` for the fund managers and all 20 drug experiments; that the step-by-step rule rejects exactly what `p.adjust(p, m) <= α` rejects at every α the page offers; the slides' worked examples; `survfit`'s time, n.risk, n.event, n.censor, surv, std.err and 95% band at all 111 times; the median and its interval; S(365); the lab's by-hand fractions (102/103 … 88/89); and the page's per-patient lines and naive one-year estimates. It also checks what the pages draw and print, and the edges the real data never reaches: every line value (Bonferroni α/m, Holm α/(m+1−j), BH αj/m) for m = 5 and 100 at every α; that "under its line" agrees with p ≤ line at every rank; made-up p-values exactly on a line, between Holm's lines, above BH's line below a later hit, and tied; the salmon's counts (9 voxels under 0.001, none after Bonferroni, Holm or BH); the two-walks example, whose p-values cross BH's line more than once; toy survival curves that sit exactly on 0.5 (R's median is then a midpoint); and Ŝ, its band and n.risk on every whole day 0–1800 (`summary(km, times = 0:1800)`).

`tests/mathfont.mjs` checks that no page leaves a maths glyph (α, ≤, ×, −, subscripts, Ŝ …) as plain text: it must sit in `$…$`, `data-tex` or `data-calc`. Run `node tests/mathfont.mjs pca` to check one page. It reads glyphs only, so ASCII maths (`n = 5`, `<`) and SVG labels still need a look by eye. A signed number written with `−` passes, as it should: numbers stay in the text font. It also fails on TeX in a script string with a single backslash: in a JS string `\alpha` is just "alpha" and `\times` starts with a tab. Tags bound to `String.raw` (Kaplan–Meier's `T`) are exempt.

The gallery (`site/index.html`) has a search box: every word must appear in a card's title, text, tags or its `keys` (extra search words, such as the library and the language of the code panel). Words of one or two letters ("R") match whole words only. `?q=…` links to a search. Give a new explainer's entry `keys` too.

`tests/notation.mjs` checks every formula on every page: one `\tip` key per distinct symbol (z_ij and z_kj need two), and every key defined in `MATH_TIPS`.

## Week 12 notes

- `tests/reference-week12.R` writes numbers with 17 significant digits (`digits = I(17)`). jsonlite's `digits = NA` keeps only 15, which moved a p-value set exactly on Holm's line to just above it.
- The multiple-testing page's 100-drug experiments are simulated in `tests/reference-week12.R` (fixed seeds, `t.test(var.equal = TRUE)`, 10 mice per group, effect 1.3 SD). Change the design there, then `npm run reference` and `npm test`.
- Benjamini–Hochberg rejects every rank up to L, including p(L) itself (`<=`), as `p.adjust(p, "BH")` does. The Week 12 slide writes "p_j < p(L)", which would not reject p(L); the slide's own fund-manager example needs `<=`.
- Without `npm install`, `python -m http.server 8790 --directory site` serves the same static files (the `static` entry in `.claude/launch.json`).
