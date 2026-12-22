# Website test audit and plan

22 December 2026 · Baseline 7ec97919 · Review against 6f0e6e7b

## Why the job is large

[The launch run](https://github.com/Rarepuppers/website-snackpack-universe/actions/runs/50929446034/job/157218317997) reported 714 passes and four failures in 12.1 minutes of Playwright time. The default run collected 718 cases from 97 files. Only 36 compare image baselines (six surfaces × three themes × two sizes). The browser job also runs pure engine checks, gameplay, saved games, keyboard and touch input, responsive layout, offline reading, redirects and privacy checks. The arcade-prefixed files contributed 394 cases and the reads-prefixed files 162. These counts include parameterized cases.

The launch added a QR SVG. The previous workflow classified everything under assets as a full game change. By contrast, editing an app page alone could miss browser coverage. A wide change and a small storefront edit should have different costs.

## Accepted and implemented

| Input | Browser cases | Reason |
| --- | ---: | --- |
| Home, app pages, catalogue, guides, QR, redirects | 81 | Check navigation, app offers, reading discovery on the home page, campaign links, privacy, accessible reflow and no-JS handoff. A repeat of the launch selects 88.7% fewer cases. |
| Books, characters, animals and teacher content | 229 | Include the site checks and dependent typing and arithmetic exercises. A changed book can break a game. |
| Public arcade, shared styles or scripts, non-QR assets, snapshots, test infrastructure, new unclassified specs, manual dispatch | 684 | Preserve full cross-game and screenshot checks. Mixed changes take the widest applicable selection. |
| Documentation alone | 0 | Review links and copy. Dedicated Last Bastion and Tilt workflows keep their own triggers. |

These are collected case counts, not promised wall-clock savings. The site integrity job still runs for site changes. It checks generated catalogue output and the scope decision table before deployment checks. Compare elapsed time on equivalent runners after five launches. If the site selection regularly exceeds five minutes, profile the slowest specs before making another cut.

- **Remove 34 redundant geometry cases.** Homepage reflow drops from 18 to six combinations. Reader controls drop from 24 to eight, keeping every width and zoom, both books and both font sizes. Larger-text reading drops from nine combinations to three, retaining all three books, widths and palettes. Rotate palettes across cases. All 36 image comparisons remain. Restore a targeted combination if a new theme changes spacing or typography.
- **Keep the math test.** A wrong answer for 100 previously produced 99, which never triggered automatic submission. Change the leading digit while keeping the length. Read the next prompt after feedback clears. Seed 21 in the game shuffle reproduced the 10 × 10 case.
- **Fix the typing exercises.** Two lines had diverged from the published books. Keep the exact source, title, keyboard and link checks. Use the current sentences from The Cat and the Rat and Dog in the Fog.
- **Keep the terrarium no-JavaScript test.** The link changed from See to Get. Check its accessible product name in main and the exact destination. Retain the QR and fallback checks.
- **Keep full homepage parity.** The generated latest cards are followed by older cards. The gallery must include every listed Apple app. Commit 280bff3e added Tiny Tracks and Lilyhook Bay. The original test now passes unchanged. This corrects the earlier interpretation that the six latest cards were the whole section.

## Rejected

- Removing the failing checks, loosening snapshot tolerances, mass-updating images, or using retries to hide intermittent failures would obscure regressions.
- Reusing a browser process for cold network budgets risks cached results. Preserve isolation for those measurements. Keep distinct saves, offline recovery, consent, input and boundary tests even when they visit the same page.
- A nightly-only full suite would delay feedback on shared changes. Keep the full local default and manual workflow. Avoid an extra scheduled run.

## Maintenance

Run `node scripts/visual-scope.test.mjs` for routing examples. Pipe repo-relative filenames, one per line, into `node scripts/visual-scope.mjs classify`. Run `node scripts/visual-scope.mjs site`, `reads` or `all` with the selected mode. Append `--list` to inspect coverage. Use the CI Linux runner for screenshot baselines.

For a new failure, reproduce it at the affected revision and check the current public contract. Add the smallest assertion that detects the defect. For new shared dependencies, add a scope fixture and verify both path orders. Watch for missed cross-surface defects, re-run the full suite after routing changes and widen selection if a dependency was missed.
