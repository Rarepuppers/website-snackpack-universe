# Arcade and classroom plan · 14 December 2026

[Live arcade](https://www.snackpackuniverse.com/play/) · [November decisions](docs/archive/ARCADE-2026-11-delivery.md) · [Release notes](docs/RELEASE-NOTES.md)

The December puzzle, replay and store changes are live. Keep replay first. Limit the mobile store suggestion to 2048 and Thirteen after two eligible completed solo rounds. Preserve the classroom exclusions, opt-outs and cooldowns. Keep support in the footer. Leave the follow-up support experiment off.

## Decisions

- **27 December** — Check early results with the current day excluded. Review 2048 first moves, Snacky Worm second rounds, Thirteen store taps, Golf wins, Minesweeper progress and Spider phone play. Stop any prompt that disrupts play or appears in class.
- **4 January** — Compare 14–27 December with 29 November–12 December. Separate classroom, campaign and seasonal traffic. Use GoatCounter for starts and replay, Search Console for search and Cloudflare for delivery issues. Run `scripts/read-site-events.mjs` for both windows, then repeat with `--stores`.
- Compare eligible and visible offers, dismissals, hides and replay. Report permanent store badges separately. Extend observation below 100 visible offers per version. Verify installs, paid unlocks and completed donations independently.
- Review teacher daily links and repeat play for Snack Typer and Fact Sprint before investing in translations or new classroom games. Keep English for now. Revisit game placement and search titles using comparable periods.
- Use the [shared art brief](CODEX-ASSET-BRIEF-2026-10-17.md) for future scheduled games. Preserve existing shared app behaviour when changing game logic.

## Maintenance

Keep arcade screenshots aligned with reviewed Linux CI output. Test a full round, save and resume where supported, mobile controls, classroom exclusions and privacy choices. Check the featured order against the Thirteen test. Keep unrelated generator changes separate. The [November record](docs/archive/ARCADE-2026-11-delivery.md) retains game exceptions, deferred features and implementation details.
