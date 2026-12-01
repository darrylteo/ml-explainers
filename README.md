# ML Explainers

[![The ML Explainers gallery: seven explainer cards on a dark starfield](docs/gallery.png)](https://ml-explainers.sutdpm.workers.dev)

Hands-on, animated explainers for teaching machine learning and statistics. Each one starts with a small example worked by hand, then watches the algorithm repeat the recipe at full scale. A code panel beside each step shows the matching R or Python line.

**Live:** https://ml-explainers.sutdpm.workers.dev

| Explainer | What the learner does |
|---|---|
| [Random Forest](site/random-forest/index.html) | Draws a bootstrap sample, splits Tree 1 by choosing between 2 random features (with the Gini reduction shown for each), watches 499 more trees grow, then drops a new row through all 500 plinko-style and takes the mode. |
| [XGBoost](site/xgboost/index.html) | Starts from the mean, builds 3 trees on the residuals by choosing splits (gain shown for all 5 features), watches the other 97 rounds with Python `XGBRegressor` defaults, sees the outlier's residual go to zero (compared with a random forest), then drops a new row through all 100 trees and sums the outputs. |
| [Hierarchical clustering](site/hierarchical-clustering/index.html) | Merges 10 cities from `pollution.csv` one pair at a time by Ward's rule (with the merge cost shown), watches `hclust` merge all 60 on 16 columns, drags a cut line across the dendrogram to choose k, then switches `scale()` off and sees density take over. |
| [PCA](site/pca/index.html) | Turns a screen between two suns until 10 planets' shadows spread widest (PC1), adds PC2, finds PC1 in a 3-D cloud and then PC2 and PC3 with the same suns, compares four views, reads the 16 components, then turns the PC1–PC2 map into a landscape of any column and plays "guess where this city sits". |
| [Eigenvectors](site/eigenvectors/index.html) | Watches the spread matrix of the same 10 cities stretch a ring of arrows, hunts for the two arrows it does not turn, sees that their stretch is the shadows' spread from the PCA page, then repeats A·v until any arrow swings to PC1 (the power method). |
| [Multiple testing](site/multiple-testing/index.html) | Opens with the dead-salmon fMRI study (8,064 voxels of noise, 9 "active" until corrected), then takes the 5 fund managers from the Week 12 slides through Bonferroni, Holm's staircase (climbed up) and Benjamini–Hochberg's ramp (walked down), shows when the two walks disagree, tests 100 simulated drugs, and ends with which rule to use when. |
| [Kaplan–Meier](site/kaplan-meier/index.html) | Opens with three real patients from the Week 12 lab's Stanford heart-transplant data (one dies, one is censored, one receives a transplant), follows all 103, compares two wrong one-year estimates, plays the curve's first 12 days with three questions (including the lab's 88/89), then reads the full `survfit` curve, its 95% band and the median. |

Each explainer is a single HTML file with no build step: open it in a browser, or host the `site/` folder anywhere.
