// Checks that the Week 12 explainers' maths (site/shared/stats.js) and data (site/shared/multitest.js,
// site/shared/heart.js) give exactly R's numbers (tests/reference-week12.json, written by tests/reference-week12.R).
// Exit code 1 on any mismatch.  Run: npm test
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../site/shared/stats.js');
const MT = require('../site/shared/multitest.js');
const ref = JSON.parse(fs.readFileSync(new URL('./reference-week12.json', import.meta.url), 'utf8'));
const box = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('../site/shared/heart.js', import.meta.url), 'utf8'), box);
const HEART = box.window.HEART;

let fails = 0, passes = 0;
function check(id, ok, msg) { if (ok) { passes++; return; } fails++; console.log(`FAIL ${id}: ${msg}`); }
const maxDiff = (a, b) => a.length !== b.length ? Infinity : Math.max(0, ...a.map((v, i) => Math.abs(v - b[i])));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TOL = 1e-12;
const METHODS = ['none', 'bonferroni', 'holm', 'BH'];

/* ---------------- multiple testing ---------------- */
// M1: the page's data file holds R's p-values and truth exactly
check('M1 fund', same(MT.fund.map(r => r.p), ref.fund.p), 'fund p-values differ from tests/reference-week12.R');
for (const m1 of ref.drugs_m1) ref.drugs[m1].forEach((e, k) => {
  check(`M1 drugs m1=${m1} run ${k + 1}`, maxDiff(MT.drugs[m1][k].p, e.p) === 0 && same(MT.drugs[m1][k].works, e.works), 'p-values differ');
});
check('M1 longrun', same(MT.longrun, ref.drugs_longrun), 'long-run table differs from R');

// M2: pAdjust equals R's p.adjust, for the fund managers and every drug experiment
for (const mt of METHODS) {
  check(`M2 fund ${mt}`, maxDiff(S.pAdjust(ref.fund.p, mt), ref.fund_adjusted[mt]) < TOL, `p.adjust(${mt}) off`);
  for (const m1 of ref.drugs_m1) ref.drugs[m1].forEach((e, k) => {
    const d = maxDiff(S.pAdjust(e.p, mt), ref.drugs_adjusted[m1][k][mt]);
    check(`M2 drugs m1=${m1} run ${k + 1} ${mt}`, d < TOL, `p.adjust(${mt}) off by ${d}`);
  });
}

// M3: the step-by-step rule the page animates rejects exactly what R rejects (p.adjust(p, method) <= alpha),
// at every alpha the page offers
const ALPHAS = [...new Set([...ref.drugs_alphas, 0.05])];
for (const mt of METHODS) for (const a of ALPHAS) {
  const want = ref.fund_adjusted[mt].map(v => v <= a);
  check(`M3 fund ${mt} a=${a}`, same(S.decide(ref.fund.p, mt, a).reject, want), 'rejections differ from R');
  for (const m1 of ref.drugs_m1) ref.drugs[m1].forEach((e, k) => {
    const w = ref.drugs_adjusted[m1][k][mt].map(v => v <= a);
    check(`M3 drugs m1=${m1} run ${k + 1} ${mt} a=${a}`, same(S.decide(e.p, mt, a).reject, w), 'rejections differ from R');
  });
}
// M4: the slides' worked examples (Week 12 lectures 1 and 2)
{
  const names = r => r.reject.map((x, i) => x ? ref.fund.manager[i] : null).filter(Boolean).join(',');
  check('M4 Bonferroni rejects One', names(S.decide(ref.fund.p, 'bonferroni', .05)) === 'One', 'slide 21');
  const h = S.decide(ref.fund.p, 'holm', .05);
  check('M4 Holm rejects One, Three; stops at rank 3', names(h) === 'One,Three' && h.cut === 2 && h.walk.length === 3, 'slide 23');
  const b = S.decide(ref.fund.p, 'BH', .05);
  check('M4 BH rejects One, Three; walks down 5,4,3,2', names(b) === 'One,Three' && same(b.walk, [4, 3, 2, 1]), 'lecture 2');
  check('M4 FWER of 5 tests', Math.abs(1 - .95 ** 5 - ref.fund_fwer_naive) < TOL, '1 - 0.95^5');
}
// M5: at least one experiment shows BH rejecting a p-value above its own line (the page points it out)
{
  let found = 0;
  for (const m1 of ref.drugs_m1) ref.drugs[m1].forEach(e => {
    const d = S.decide(e.p, 'BH', .05); found += d.rejRank.filter((r, k) => r && !d.ok[k]).length;
  });
  check('M5 BH above-line case exists', found > 0, 'no experiment shows step-up rejecting above the line');
}

/* ---------------- Kaplan-Meier ---------------- */
// K1: heart.js holds exactly data/heart.csv
{
  const lines = fs.readFileSync(new URL('../data/heart.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
  const cols = lines[0].split(','), rows = lines.slice(1).map(l => l.split(',').map(Number));
  check('K1 heart.js = heart.csv', same(cols, HEART.cols) && same(rows, HEART.rows), 'site/shared/heart.js differs from data/heart.csv');
  check('K1 counts', HEART.rows.length === ref.km.records && new Set(HEART.rows.map(r => r[6])).size === ref.km.patients, 'rows / patients');
}
// K2: survfit's table, every time point
const K = S.km(HEART.rows), R = ref.km;
check('K2 times', same(K.time, R.time), 'event and censoring times differ');
for (const f of ['n_risk', 'n_event', 'n_censor']) check(`K2 ${f}`, same(K[f], R[f]), `${f} differs from summary(km)`);
for (const f of ['surv', 'std_err', 'lower', 'upper']) {
  const d = maxDiff(K[f], R[f]); check(`K2 ${f}`, d < 1e-12, `${f} off by ${d}`);
}
check('K2 median and its interval', K.median === R.median && K.median_lower === R.median_lower && K.median_upper === R.median_upper,
  `${K.median} (${K.median_lower}, ${K.median_upper}) vs R ${R.median} (${R.median_lower}, ${R.median_upper})`);
{
  const k = K.at(365);
  check('K2 S(365)', Math.abs(K.surv[k] - R.year_surv) < TOL, `${K.surv[k]} vs ${R.year_surv}`);
  const risk365 = HEART.rows.filter(r => r[0] < 365 && 365 <= r[1]).length;
  check('K2 at risk on day 365', risk365 === R.year_risk, `${risk365} vs ${R.year_risk}`);
}
// K3: the lab's by-hand products (2SurvivalAnalyses.Rmd): 102/103, 99/102, 96/99, ..., then 88/89 on day 12
{
  const f = t => { const i = K.time.indexOf(t); return i < 0 ? null : K.factor[i].join('/'); };
  check('K3 lab fractions', f(1) === '102/103' && f(2) === '99/102' && f(3) === '96/99' && f(9) === '90/91' && f(11) === '90/90' && f(12) === '88/89',
    [1, 2, 3, 9, 11, 12].map(t => `${t}: ${f(t)}`).join(', '));
}
// K4: one line per patient, and the two naive estimates the page compares with Kaplan-Meier
{
  const P = S.patients(HEART.rows, 6), RP = ref.patients;
  check('K4 patients', same(P.map(p => p.id), RP.id) && same(P.map(p => p.end), RP.end) && same(P.map(p => +p.died), RP.died)
    && same(P.map(p => p.tx), RP.tx), 'per-patient end, death or transplant day differs from R');
  const dead = P.filter(p => p.died && p.end <= 365).length, alive = P.filter(p => !(p.died && p.end <= 365) && p.end >= 365).length;
  check('K4 naive 365', dead === ref.naive365.dead && alive === ref.naive365.known_alive
    && Math.abs(alive / (alive + dead) - ref.naive365.drop_censored) < TOL && Math.abs(1 - dead / P.length - ref.naive365.censored_as_alive) < TOL,
    `dead ${dead}, known alive ${alive}`);
}

/* ---------------- what the pages draw and print, and the edges the real data never reaches ---------------- */
// L1: every line the page draws, labels and puts in the table equals the slides' formula as R computes it
for (const [m, byA] of Object.entries(ref.lines)) for (const [a, byM] of Object.entries(byA)) for (const mt of METHODS) {
  const p = Array.from({ length: +m }, (_, k) => (k + 1) / (+m + 1));         // any p-values: the lines depend on m and alpha only
  const got = S.decide(p, mt, +a).lines, want = byM[mt];
  check(`L1 lines m=${m} a=${a} ${mt}`, maxDiff(got, want) < 1e-15, `line values off by ${maxDiff(got, want)}`);
  check(`L1 line() m=${m} a=${a} ${mt}`, want.every((v, k) => Math.abs(S.line(mt, +m, +a, k + 1) - v) < 1e-15), 'Stats.line differs');
}
// L2: "under its line" (what the question box marks right) agrees with p <= line at every rank of every data set
{
  let bad = 0;
  const sets = [ref.fund.p, ...Object.values(ref.edges)];
  for (const m1 of ref.drugs_m1) ref.drugs[m1].forEach(e => sets.push(e.p));
  for (const p of sets) for (const mt of METHODS) for (const a of ALPHAS) {
    const d = S.decide(p, mt, a);
    d.sorted.forEach((v, k) => { if (Math.abs(v - d.lines[k]) > 1e-12 * d.lines[k] && d.ok[k] !== (v <= d.lines[k])) bad++; });
  }
  check('L2 under() = p <= line', bad === 0, `${bad} ranks disagree`);
}
// E1: p-values exactly on a line, between Holm's lines, above BH's line under a later hit, and ties:
// the walk rejects exactly what p.adjust(p, method) <= alpha rejects
for (const [name, p] of Object.entries(ref.edges)) for (const mt of METHODS) {
  check(`E1 ${name} ${mt} adjusted`, maxDiff(S.pAdjust(p, mt), ref.edge_adjusted[name][mt]) < TOL, 'p.adjust differs');
  for (const a of ALPHAS) {
    const want = ref.edge_adjusted[name][mt].map(v => v <= a);
    check(`E1 ${name} ${mt} a=${a}`, same(S.decide(p, mt, a).reject, want), `rejects ${S.decide(p, mt, a).reject} vs R ${want}`);
  }
}
// E2: Kaplan-Meier on toy data that sits exactly on 0.5 (R's median is then a midpoint) and on start-stop rows
for (const [name, T] of Object.entries(ref.toys)) {
  const k = S.km(T.rows);
  check(`E2 ${name} time/n.risk`, same(k.time, T.time) && same(k.n_risk, T.n_risk), 'risk table differs');
  check(`E2 ${name} surv`, maxDiff(k.surv, T.surv) < 1e-12, 'surv differs');
  check(`E2 ${name} median`, k.median === T.median && k.median_lower === T.median_lower && k.median_upper === T.median_upper,
    `${k.median} (${k.median_lower}, ${k.median_upper}) vs R ${T.median} (${T.median_lower}, ${T.median_upper})`);
}
// K5: every whole day the whole-study step can show: summary(km, times = 0:1800)
{
  const D = ref.km.daily; let bad = [];
  D.time.forEach((t, i) => {
    const r = S.kmAt(K, t);
    if (r.n !== D.n_risk[i] || Math.abs(r.s - D.surv[i]) > 1e-12 || Math.abs(r.lo - D.lower[i]) > 1e-12 || Math.abs(r.hi - D.upper[i]) > 1e-12) bad.push(t);
  });
  check('K5 every day 0-1800', bad.length === 0, `${bad.length} days differ, first ${bad.slice(0, 5)}`);
}

// M6: the page's "why the direction matters" example crosses the BH line more than once: walking up (stop at the
// first p over its line) rejects rank 1 only; BH's walk down stops at rank 4 and rejects ranks 1-4, as p.adjust does
{
  const p = MT.dir, d = S.decide(p, 'BH', .05), firstOver = d.ok.indexOf(false);
  check('M6 direction data', same(p, ref.edges.bh_step_up), 'multitest.js dir differs from the R edge case');
  check('M6 up stops at rank 2', firstOver === 1, `first over at rank ${firstOver + 1}`);
  check('M6 down stops at rank 4', d.cut === 4 && same(d.reject, ref.edge_adjusted.bh_step_up.BH.map(v => v <= .05)), `cut ${d.cut}`);
  check('M6 under and over alternate', same(d.ok, [true, false, true, true, false]), String(d.ok));
}
// S1: the dead salmon: the page's voxels, the count under 0.001 and what each correction leaves
{
  const SAL = require('../site/shared/salmon.js'), R = ref.salmon;
  check('S1 salmon grid', SAL.cols * SAL.rows === R.m && SAL.p.length === R.m, 'voxel count');
  check('S1 salmon lit at p < 0.001', SAL.p.filter(v => v < R.threshold).length === R.lit, `${SAL.p.filter(v => v < R.threshold).length} vs R ${R.lit}`);
  check('S1 salmon min p', Math.min(...SAL.p) === R.min_p, 'smallest p-value');
  for (const mt of ['bonferroni', 'holm', 'BH']) check(`S1 salmon ${mt}`, S.decide(SAL.p, mt, .05).count === R[mt], `${S.decide(SAL.p, mt, .05).count} vs R ${R[mt]}`);
  check('S1 salmon Bonferroni line', Math.abs(S.line('bonferroni', R.m, .05, 1) - R.bonferroni_line) < 1e-20, 'alpha / m');
  check('S1 salmon FWER', Math.abs(1 - (1 - .001) ** R.m - R.fwer_naive) < TOL, '1 - 0.999^m');
}

console.log(`week 12: ${passes} checks passed, ${fails} failed (R: ${ref.r_version})`);
process.exit(fails ? 1 : 0);
