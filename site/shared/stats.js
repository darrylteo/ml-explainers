/*
 * Stats: R-exact multiple-testing corrections and the Kaplan-Meier estimator, for the Week 12 explainers.
 * Also loads in Node for the tests (tests/check-week12.mjs compares every number with R).
 *
 *   Stats.pAdjust(p, 'none' | 'bonferroni' | 'holm' | 'BH')   same arithmetic as R's p.adjust
 *   Stats.decide(p, method, alpha)   the rule as the slides state it: sorted p-values, each rank's line, the order the
 *                                    rule checks them in, where it stops, and which hypotheses it rejects
 *   Stats.km(rows)                   survfit(Surv(start, stop, event) ~ 1) on start-stop rows [start, stop, event, ...]
 *   Stats.patients(rows, idCol)      one entry per patient: follow-up end, died or not, transplant day
 */
(function (root) {
  'use strict';
  const Z975 = 1.959963984540054;               // qnorm(0.975), R's default 95% interval

  // R's order(): ascending, ties kept in their original order
  const order = p => p.map((v, i) => i).sort((a, b) => p[a] - p[b] || a - b);

  // p.adjust: bonferroni pmin(1, n * p); holm cummax((n - i + 1) * p[o]); BH cummin(n / i * p[o]) from the top
  function pAdjust(p, method) {
    const n = p.length, o = order(p), out = new Array(n);
    if (method === 'none') return p.slice();
    if (method === 'bonferroni') return p.map(v => Math.min(1, n * v));
    if (method === 'holm') {
      let run = 0;
      o.forEach((idx, i) => { run = Math.max(run, (n - i) * p[idx]); out[idx] = Math.min(1, run); });
      return out;
    }
    if (method === 'BH') {
      let run = Infinity;
      for (let i = n - 1; i >= 0; i--) { const idx = o[i]; run = Math.min(run, n / (i + 1) * p[idx]); out[idx] = Math.min(1, run); }
      return out;
    }
    throw new Error('unknown method ' + method);
  }

  // each rank's line: no correction alpha; Bonferroni alpha/m; Holm alpha/(m + 1 - j); BH alpha*j/m
  function line(method, m, alpha, j) {
    return method === 'bonferroni' ? alpha / m : method === 'holm' ? alpha / (m + 1 - j) : method === 'BH' ? alpha * j / m : alpha;
  }
  // "p(j) is on or under its line", written with p.adjust's arithmetic so ties at the line agree with R
  function under(method, m, alpha, j, pj) {
    return method === 'bonferroni' ? Math.min(1, m * pj) <= alpha
      : method === 'holm' ? (m + 1 - j) * pj <= alpha
      : method === 'BH' ? m / j * pj <= alpha
      : pj <= alpha;
  }

  /* The rule as a walk along the sorted p-values (ranks j = 1..m):
   *   none, Bonferroni: check every rank against its line
   *   Holm (step-down): from j = 1 up; stop at the first p(j) above its line (L); reject every rank before L
   *   BH (step-up):     from j = m down; stop at the first p(j) on or under its line (L); reject every rank up to L */
  function decide(p, method, alpha) {
    const m = p.length, o = order(p), sorted = o.map(i => p[i]);
    const lines = sorted.map((v, k) => line(method, m, alpha, k + 1));
    const ok = sorted.map((v, k) => under(method, m, alpha, k + 1, v));
    const walk = [];
    let cut = 0;                                     // ranks 1..cut are rejected
    if (method === 'holm') {
      cut = m;
      for (let k = 0; k < m; k++) { walk.push(k); if (!ok[k]) { cut = k; break; } }
    } else if (method === 'BH') {
      for (let k = m - 1; k >= 0; k--) { walk.push(k); if (ok[k]) { cut = k + 1; break; } }
    } else {
      for (let k = 0; k < m; k++) walk.push(k);
    }
    const rejRank = sorted.map((v, k) => (method === 'holm' || method === 'BH') ? k < cut : ok[k]);
    const reject = new Array(m);
    o.forEach((idx, k) => { reject[idx] = rejRank[k]; });
    return { m, alpha, method, order: o, sorted, lines, ok, walk, cut, rejRank, reject, count: rejRank.filter(Boolean).length };
  }

  /* Kaplan-Meier on start-stop rows, as survfit does: at each distinct stop time t,
   *   n.risk = rows with start < t <= stop, n.event = deaths at t, n.censor = rows ending at t without a death;
   *   S(t) = product of (1 - d/n); Greenwood's variance on the log scale; 95% interval exp(log S +/- 1.96 se). */
  function km(rows) {
    const times = [...new Set(rows.map(r => r[1]))].sort((a, b) => a - b);
    const out = { time: [], n_risk: [], n_event: [], n_censor: [], surv: [], std_err: [], lower: [], upper: [], factor: [] };
    let S = 1, gw = 0;
    for (const t of times) {
      let n = 0, d = 0, c = 0;
      for (const r of rows) {
        if (r[0] < t && t <= r[1]) n++;
        if (r[1] === t) { if (r[2] === 1) d++; else c++; }
      }
      S *= 1 - d / n;
      if (d) gw += d / (n * (n - d));
      const se = Math.sqrt(gw);
      out.time.push(t); out.n_risk.push(n); out.n_event.push(d); out.n_censor.push(c);
      out.surv.push(S); out.std_err.push(S * se); out.factor.push([n - d, n]);
      out.lower.push(Math.exp(Math.log(S) - Z975 * se)); out.upper.push(Math.min(1, Math.exp(Math.log(S) + Z975 * se)));
    }
    // quantile(km, 0.5): the first time the curve drops to 0.5 or below. If it sits exactly on 0.5, R takes the
    // midpoint between that time and the time it next drops below 0.5 (or its last time, if it never does).
    const TOL = Math.sqrt(2.220446049250313e-16);
    const q50 = curve => {
      for (let i = 0; i < curve.length; i++) {
        if (Math.abs(curve[i] - .5) < TOL) {
          let j = i + 1; while (j < curve.length && curve[j] >= .5 - TOL) j++;
          return (out.time[i] + out.time[Math.min(j, curve.length - 1)]) / 2;
        }
        if (curve[i] < .5) return out.time[i];
      }
      return null;
    };
    out.median = q50(out.surv); out.median_lower = q50(out.lower); out.median_upper = q50(out.upper);
    out.at = t => { let k = -1; for (let i = 0; i < out.time.length && out.time[i] <= t; i++) k = i; return k; };   // last step at or before t
    return out;
  }
  // summary(km, times = t): the curve and its band at t, and n.risk (the risk set at the first time on or after t)
  function kmAt(K, t) {
    const k = K.at(t);
    let r = 0; for (let i = 0; i < K.time.length; i++) if (K.time[i] >= t) { r = K.n_risk[i]; break; }
    return k < 0 ? { k, s: 1, lo: 1, hi: 1, n: r } : { k, s: K.surv[k], lo: K.lower[k], hi: K.upper[k], n: r };
  }

  function patients(rows, idCol) {
    const by = new Map();
    for (const r of rows) { const id = r[idCol]; if (!by.has(id)) by.set(id, []); by.get(id).push(r); }
    return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([id, rs]) => {
      const last = rs.reduce((a, b) => (b[1] > a[1] ? b : a));
      const txRow = rs.filter(r => r[5] === 1).sort((a, b) => a[0] - b[0])[0];
      return { id, end: last[1], died: last[2] === 1, tx: txRow ? txRow[0] : null };
    });
  }

  const Stats = { order, pAdjust, line, under, decide, km, kmAt, patients };
  if (typeof module === 'object' && module.exports) module.exports = Stats; else root.Stats = Stats;
})(typeof window !== 'undefined' ? window : globalThis);
