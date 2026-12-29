# Arcade release checks

On Windows and macOS use the website checkout, Node 24, npm ci and the Chromium version in the lockfile. Run `node scripts/visual-scope.mjs changed` before staging changes. This compares the working tree with HEAD and includes untracked files. Run `node --test workers/arcade-rooms/test/*.test.mjs` for account or results changes. Use `node scripts/visual-scope.test.mjs` and `node scripts/check-game-scopes.mjs` to verify selection.

- Changes to the profile run the dashboard and real guest journey. Account code adds events, records, funnel and football checks. Known account modules also run the database suite. Test-only server changes require no browser.
- The shared football controller covers all eleven games. Mixed changes use the union, with one execution per test. Unknown cross-site changes still request all checks.
- Keep account deletion, privacy boundaries, result validation, offline behaviour, game rules and responsive interactions. Exercise each distinct failure mode once. Add new cases for new behaviours, not each file touched.
- Sunday and manual checks retain the comprehensive suites and full simulations. Run the relevant family locally after changes. During investigation, rerun the failing test before repeating its group. Reuse unchanged evidence. Confirm the Pages release separately from slower regression monitoring.
- CI caches the lockfile-matched Chromium shell. A real launch probes runner dependencies and falls back to installing them if absent. Do not cache sessions, user profiles or test output.

## Selection baseline

For the Profile 2.0 file list (709b372a1), Playwright listed 865 cases before classification and 308 after. The additional guest case applies to both. The old browser groups took 422 and 425 seconds in parallel. The Brain Games job took 826 seconds including 281 seconds for Chromium. That job is no longer selected for this file list. These are historical timings and selection counts, not a promised duration.
