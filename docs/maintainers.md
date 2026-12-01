# Maintainer reference

Detail behind `AGENTS.md` (the rules live there). Paths are from the project root.

## Shared files

Shared by every page, in `site/shared/`:

| File | What it does |
|---|---|
| `cosmos.css` | The dark "cosmos" theme: colour tokens, nebula background, static starfield with a few twinkling stars, glowing panels and buttons. Load it after the page's own `<style>`. |
| `sound.js` | `Sound`: generative ambient music (Web Audio, no audio files) with a hall reverb and ping-pong delay, plus effects tuned to the current chord. `Sound.mood('intro' / 'build' / 'forest' / 'predict')` sets how busy the music is; Music and Sound toggles are remembered per browser. |
| `math.js` | Typesets formulas with KaTeX (CDN, pinned 0.16.11) and shows a tooltip for each symbol. Write `<div data-tex="..." data-plain="...">`, wrap symbols as `\tip{key}{tex}`, and define `window.MATH_TIPS = { key: { name, def, val? } }` before loading it. Falls back to the plain text if KaTeX can't load. |
| `fx.js` | `FX`: canvas glow sprites and ball trails, drawn with additive blending instead of `shadowBlur` so hundreds of balls stay at 60 fps. |
| `code.js` | `Code`: the R / Python script panel. `Code.mount(sel, { R: [[id, line], …], Python: [...] })`, then `Code.focus([ids])` lights the lines for the current step. Lines with the same id stay in step across languages. |
| `unsup.js` | `Unsup`: R-exact `scale`, `hclustWard` (ward.D2 merge, height, order), `cutree`, `cutHeight` and `prcomp`, for the clustering and PCA pages. Also loads in Node for the tests. |
| `pollution.js` | `POLLUTION`: the Week 10 `pollution.csv` (60 × 16), the 10 by-hand rows, R's PC signs and R's k-means labels (R's random starts can't be replayed in JS). |
| `stats.js` | `Stats`: R-exact `pAdjust` (none, bonferroni, holm, BH), `decide` (the walk each rule takes along the sorted p-values, as the slides state it), `km` (survfit on start–stop rows, with Greenwood's log-scale 95% band and the median) and `patients`. Also loads in Node for the tests. |
| `multitest.js` | `MULTITEST`: the 5 fund managers from the Week 12 slides and the simulated drug experiments (100 drugs, 5 runs for each of 0, 10, 30, 60 that really work) plus the long-run FWER/FDR table. **Generated** by `tests/reference-week12.R`; don't edit by hand. |
| `heart.js` | `HEART`: the Week 12 lab's `heart.csv` (172 rows, 103 patients). |

## Deep links

The clustering, PCA and eigenvector pages accept deep links that jump to a step with the earlier ones done: `hierarchical-clustering/#merge`, `#all`, `#cut`, `#scale`; `pca/#spin`, `#three`, `#all`, `#map`; `eigenvectors/#stretch`, `#find`, `#spread`, `#repeat`; `multiple-testing/#sort`, `#bonferroni`, `#holm`, `#bh`, `#drugs`; `kaplan-meier/#follow`, `#hand`, `#whole`.

## What `npm test` covers

`tests/check.mjs` checks every number the clustering and PCA pages show against R (`tests/reference.json`): the data, `scale`, `hclust` merge/height/order for the raw, scaled and by-hand trees, `cutree` for k = 1–10, the `tapply` means, `prcomp` sdev/rotation/scores, the eigenvector page's `cov()` and eigenvalues, and PCA step 3's best PC2 when a learner keeps their own PC1. It also checks that `site/shared/pollution.js` matches `data/pollution.csv`. It exits 1 on any mismatch.

`tests/check-week12.mjs` checks the Week 12 pages against `tests/reference-week12.json`: `heart.js` against `data/heart.csv`; `pAdjust` against `p.adjust` for the fund managers and all 20 drug experiments; that the step-by-step rule rejects exactly what `p.adjust(p, m) <= α` rejects at every α the page offers; the slides' worked examples; `survfit`'s time, n.risk, n.event, n.censor, surv, std.err and 95% band at all 111 times; the median and its interval; S(365); the lab's by-hand fractions (102/103 … 88/89); and the page's per-patient lines and naive one-year estimates. It also checks what the pages draw and print, and the edges the real data never reaches: every line value (Bonferroni α/m, Holm α/(m+1−j), BH αj/m) for m = 5 and 100 at every α; that "under its line" agrees with p ≤ line at every rank; made-up p-values exactly on a line, between Holm's lines, above BH's line below a later hit, and tied; toy survival curves that sit exactly on 0.5 (R's median is then a midpoint); and Ŝ, its band and n.risk on every whole day 0–1800 (`summary(km, times = 0:1800)`).

`tests/notation.mjs` checks every formula on every page: one `\tip` key per distinct symbol (z_ij and z_kj need two), and every key defined in `MATH_TIPS`.

## Week 12 notes

- `tests/reference-week12.R` writes numbers with 17 significant digits (`digits = I(17)`). jsonlite's `digits = NA` keeps only 15, which moved a p-value set exactly on Holm's line to just above it.
- The multiple-testing page's 100-drug experiments are simulated in `tests/reference-week12.R` (fixed seeds, `t.test(var.equal = TRUE)`, 10 mice per group, effect 1.3 SD). Change the design there, then `npm run reference` and `npm test`.
- Benjamini–Hochberg rejects every rank up to L, including p(L) itself (`<=`), as `p.adjust(p, "BH")` does. The Week 12 slide writes "p_j < p(L)", which would not reject p(L); the slide's own fund-manager example needs `<=`.
- Without `npm install`, `python -m http.server 8790 --directory site` serves the same static files (the `static` entry in `.claude/launch.json`).
