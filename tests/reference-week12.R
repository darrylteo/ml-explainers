# Reference numbers for the Week 12 explainers (multiple testing; Kaplan-Meier), straight from R.
# Follows the Week 12 slides (Bonferroni, Holm, Benjamini-Hochberg) and the survival lab (survfit on heart.csv).
# Run:  Rscript tests/reference-week12.R
# Writes tests/reference-week12.json (what the tests compare against) and site/shared/multitest.js (the p-values
# the multiple-testing page draws; generated, do not edit by hand). Needs jsonlite and survival.
library(jsonlite)
library(survival)

## ---------------- multiple testing ----------------
# The five fund managers from the slides (ISLR2 Fund data, first 5 managers), p-values as printed (3 d.p.).
fund <- data.frame(manager = c("One", "Two", "Three", "Four", "Five"),
                   mean = c(3.0, -0.1, 2.8, 0.5, 0.3), s = c(7.4, 6.9, 7.5, 6.7, 6.8),
                   t = c(2.86, -0.10, 2.62, 0.53, 0.31), p = c(0.006, 0.918, 0.012, 0.601, 0.756))

# 100 drug candidates, each tested on 10 treated and 10 control mice with the slides' two-sample t-test
# (equal variances). M1 of them really work: their treated mice are shifted up by EFFECT standard deviations.
M <- 100; N <- 10; EFFECT <- 1.3; M1S <- c(0, 10, 30, 60); RUNS <- 5; ALPHAS <- c(0.01, 0.05, 0.1, 0.2)
experiment <- function(m1, seed) {
  set.seed(seed)
  works <- seq_len(M) <= m1
  p <- vapply(seq_len(M), function(j) {
    x <- rnorm(N, if (works[j]) EFFECT else 0); y <- rnorm(N)
    t.test(x, y, var.equal = TRUE)$p.value
  }, numeric(1))
  list(p = p, works = works)
}
drugs <- lapply(M1S, function(m1) lapply(seq_len(RUNS), function(k) experiment(m1, 1000 * m1 + k)))
names(drugs) <- M1S
methods <- c(none = "none", bonferroni = "bonferroni", holm = "holm", BH = "BH")
adjusted <- lapply(drugs, function(runs) lapply(runs, function(e) lapply(methods, function(mt) p.adjust(e$p, mt))))

# What each rule controls, over 2000 more experiments per setting: P(V >= 1) (FWER) and E(V / R) (FDR, 0 when R = 0).
# Same t-test, written as matrix arithmetic so it runs quickly; it equals t.test(var.equal = TRUE) exactly.
long_run <- function(m1, reps = 2000) {
  set.seed(77 + m1)
  works <- seq_len(M) <= m1
  out <- replicate(reps, {
    x <- matrix(rnorm(M * N), M) + EFFECT * works; y <- matrix(rnorm(M * N), M)
    sp <- sqrt(((N - 1) * apply(x, 1, var) + (N - 1) * apply(y, 1, var)) / (2 * N - 2))
    tt <- (rowMeans(x) - rowMeans(y)) / (sp * sqrt(2 / N))
    p <- 2 * pt(-abs(tt), 2 * N - 2)
    unlist(lapply(methods, function(mt) {
      rej <- p.adjust(p, mt) <= 0.05; V <- sum(rej & !works); R <- sum(rej)
      c(V >= 1, if (R) V / R else 0, sum(rej & works))
    }))
  })
  lapply(setNames(seq_along(methods), names(methods)), function(i) {
    r <- out[(i - 1) * 3 + 1:3, ]
    list(fwer = mean(r[1, ]), fdr = mean(r[2, ]), found = mean(r[3, ]))
  })
}
longrun <- lapply(M1S, long_run); names(longrun) <- M1S

# The dead salmon (Bennett et al. 2009): 8064 voxels, each a one-sample t-test with 131 degrees of freedom, tested
# at p < 0.001. Here every voxel is pure noise, so every voxel that lights up is a false alarm.
VOX_COLS <- 112; VOX_ROWS <- 72; VOX <- VOX_COLS * VOX_ROWS
set.seed(2009)
salmon_p <- vapply(seq_len(VOX), function(v) t.test(rnorm(132))$p.value, numeric(1))
salmon_p <- signif(salmon_p, 6)          # what the page stores; every count below is from these stored values
salmon <- list(cols = VOX_COLS, rows = VOX_ROWS, m = VOX, threshold = 0.001,
               lit = sum(salmon_p < 0.001), expected = VOX * 0.001, fwer_naive = 1 - (1 - 0.001)^VOX,
               bonferroni_line = 0.05 / VOX,
               bonferroni = sum(p.adjust(salmon_p, "bonferroni") <= 0.05), holm = sum(p.adjust(salmon_p, "holm") <= 0.05),
               BH = sum(p.adjust(salmon_p, "BH") <= 0.05), min_p = min(salmon_p))

## ---------------- Kaplan-Meier ----------------
heart <- read.csv("data/heart.csv")
km <- survfit(Surv(start, stop, event) ~ 1, data = heart)
s <- summary(km, censored = TRUE)
med <- quantile(km, 0.5)
year <- summary(km, times = 365)
# one line per patient (a transplant splits a patient into two rows): when follow-up ended, how, and when the heart came
pts <- do.call(rbind, lapply(split(heart, heart$id), function(d) data.frame(
  id = d$id[1], end = max(d$stop), died = d$event[which.max(d$stop)],
  tx = if (any(d$transplant == 1)) min(d$start[d$transplant == 1]) else NA)))
# two wrong ways to estimate "alive at day 365", for comparison with Kaplan-Meier
dead365 <- sum(pts$died == 1 & pts$end <= 365); known_alive365 <- sum(!(pts$died == 1 & pts$end <= 365) & pts$end >= 365)
# every whole day the page can show (the whole-study cursor snaps to days)
daily <- summary(km, times = 0:1800, extend = TRUE)

## ---------------- edge cases the real data never hits ----------------
# the lines each rule draws, straight from the slides' formulas, for every m and alpha the pages use
rule_lines <- function(m, a) list(none = rep(a, m), bonferroni = rep(a / m, m), holm = a / (m + 1 - seq_len(m)), BH = a * seq_len(m) / m)
lines <- lapply(c(5, 100), function(m) lapply(setNames(ALPHAS, ALPHAS), function(a) rule_lines(m, a)))
names(lines) <- c("5", "100")
# p-values that sit exactly on a line, or between Holm's line and the next rank's, or above BH's line below a hit
a <- 0.05; m5 <- 5; j <- 1:5
edges <- list(
  on_bonferroni = c(a / m5, 0.2, 0.3, 0.4, 0.5),
  on_holm = a / (m5 + 1 - j),
  on_bh = a * j / m5,
  holm_between = c(0.009, 0.013, 0.02, 0.6, 0.7),            # rank 2 sits between a/4 and a/3
  bh_step_up = c(0.004, 0.025, 0.026, 0.039, 0.9),           # ranks 2-3 above their lines, rank 4 under
  just_over = c(a / 5 * (1 + 1e-12), 0.5, 0.6, 0.7, 0.8),
  ties = c(0.01, 0.01, 0.02, 0.02, 0.5))
edge_adjusted <- lapply(edges, function(p) lapply(methods, function(mt) p.adjust(p, mt)))
# survival curves that sit exactly on 0.5, where R's median is a midpoint
toys <- list(
  half_then_drop = data.frame(start = 0, stop = c(1, 2, 3, 4), event = c(1, 1, 0, 1)),
  half_to_end = data.frame(start = 0, stop = c(1, 2, 3, 4), event = c(1, 1, 0, 0)),
  half_long = data.frame(start = 0, stop = c(1, 2, 4, 4, 6, 9), event = c(1, 1, 1, 0, 0, 1)),
  start_stop = data.frame(start = c(0, 0, 0, 0, 2, 0), stop = c(2, 2, 3, 4, 5, 7), event = c(1, 0, 0, 1, 1, 0)))
toy_out <- lapply(toys, function(d) {
  k <- survfit(Surv(start, stop, event) ~ 1, data = d); q <- quantile(k, 0.5)
  list(rows = unname(as.matrix(d)), time = k$time, n_risk = k$n.risk, surv = k$surv,
       median = unname(q$quantile), median_lower = unname(q$lower), median_upper = unname(q$upper))
})

out <- list(
  r_version = R.version.string,
  fund = as.list(fund),
  fund_adjusted = lapply(methods, function(mt) p.adjust(fund$p, mt)),
  fund_fwer_naive = 1 - (1 - 0.05)^5,
  drugs_m = M, drugs_n = N, drugs_effect = EFFECT, drugs_m1 = M1S, drugs_alphas = ALPHAS,
  drugs = lapply(drugs, function(runs) lapply(runs, function(e) list(p = e$p, works = e$works))),
  drugs_adjusted = adjusted,
  drugs_longrun = longrun,
  salmon = salmon,
  km = list(time = s$time, n_risk = s$n.risk, n_event = s$n.event, n_censor = s$n.censor,
            surv = s$surv, std_err = s$std.err, lower = s$lower, upper = s$upper,
            median = unname(med$quantile), median_lower = unname(med$lower), median_upper = unname(med$upper),
            records = nrow(heart), patients = length(unique(heart$id)), events = sum(heart$event),
            year_surv = year$surv, year_risk = year$n.risk,
            daily = list(time = daily$time, n_risk = daily$n.risk, surv = daily$surv, lower = daily$lower, upper = daily$upper)),
  lines = lines, edges = edges, edge_adjusted = edge_adjusted, toys = toy_out,
  patients = list(id = pts$id, end = pts$end, died = pts$died, tx = pts$tx),
  naive365 = list(dead = dead365, known_alive = known_alive365,
                  drop_censored = known_alive365 / (known_alive365 + dead365),
                  censored_as_alive = 1 - dead365 / nrow(pts))
)
write(toJSON(out, digits = I(17), auto_unbox = TRUE, pretty = FALSE, na = "null"), "tests/reference-week12.json")

# the page's data file: the same p-values to full precision, plus the long-run table
js <- paste0(
  "/*\n * GENERATED by tests/reference-week12.R; do not edit by hand. Regenerate with: npm run reference\n",
  " * FUND: the five fund managers from the Week 12 slides. DRUGS: 100 simulated drug candidates per experiment,\n",
  " * ", RUNS, " experiments for each number that really work (", paste(M1S, collapse = ", "), "), p-values from R's t.test.\n",
  " * LONGRUN: FWER and FDR of each rule at 0.05 over 2000 further experiments per setting.\n */\n",
  "(function (root) {\n  const DATA = ",
  toJSON(list(fund = fund, m = M, n = N, effect = EFFECT, m1 = M1S, alphas = ALPHAS,
              drugs = lapply(drugs, function(runs) lapply(runs, function(e) list(p = e$p, works = e$works))),
              longrun = longrun, dir = edges$bh_step_up), digits = I(17), auto_unbox = TRUE, dataframe = "rows"),
  ";\n  if (typeof module === 'object' && module.exports) module.exports = DATA; else root.MULTITEST = DATA;\n",
  "})(typeof window !== 'undefined' ? window : globalThis);\n")
writeLines(js, "site/shared/multitest.js")

# the salmon's voxels, row by row (6 significant digits, as stored above)
writeLines(paste0(
  "/* GENERATED by tests/reference-week12.R; do not edit by hand. Regenerate with: npm run reference\n",
  " * The dead salmon: ", VOX, " voxels (", VOX_COLS, " x ", VOX_ROWS, "), each a one-sample t-test on pure noise (df 131). */\n",
  "(function (root) {\n  const DATA = ",
  toJSON(list(cols = VOX_COLS, rows = VOX_ROWS, p = salmon_p), digits = I(6), auto_unbox = TRUE),
  ";\n  if (typeof module === 'object' && module.exports) module.exports = DATA; else root.SALMON = DATA;\n",
  "})(typeof window !== 'undefined' ? window : globalThis);"), "site/shared/salmon.js")
cat("wrote tests/reference-week12.json, site/shared/multitest.js and site/shared/salmon.js\n")
