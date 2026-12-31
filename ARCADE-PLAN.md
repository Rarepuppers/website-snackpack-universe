# Phase 10 · Arcade maintenance and family play

Decision on 28 December 2026 · Pause catalogue and art expansion. Fix demonstrated problems immediately. Select at most one discretionary improvement after the first clean review. This is a plan, not a new release.

[Arcade](https://www.snackpackuniverse.com/play/) · [Daily](https://www.snackpackuniverse.com/play/daily/) · [Game Night](https://www.snackpackuniverse.com/play/together/) · [My Arcade Room](https://www.snackpackuniverse.com/play/profile/) · [Previous plan](docs/archive/ARCADE-2026-12-24.md)

## Brain Games boundary

Website Play owns online rooms, invites, accounts, Circles, cloud slots, spectators and Play Anytime. Volumes 1–3 offer offline play and local multiplayer on a shared device. Keep this distinction in hub copy, generators and future reviews. Do not infer missing features from unequal catalogues, player counts, daily rotations, access rules or save formats. Never send a guest to install an app to join a room.

For shared games, check the same rule variant before carrying across a fix. Keep shared engine tests, art, metadata and generated ports current. Preserve browser controls and separate online validation. The companion repository tracks each title in `reports/brain-games-audit.md`. A new web game stays on the web by default. Consider a themed Vol. 4 only after sustained genuine starts, finishes and return play across review windows, plus a good offline fit. No automatic port or launch.

## Why stop expanding

The grid has 272 destinations. The [account library](play/library-data.js) recognises 285 keys including 13 variants. The 75 dailies, 130 tables and 20 Play Anytime choices overlap. Keep distinct counts. All 16 games in [My Game Closet’s extended-turn list](https://mygamecloset.com/js/longgames.js) have counterparts here, including Battleships and Connect 4. Our four additional choices are Walls, Five in a Row, Oware and Royal Game of Ur. Both services offer one, three or seven days per turn. Rule variants may differ.

The [other catalogue](https://mygamecloset.com/) was unchanged from the previous review. The most useful difference is where [group boards](https://mygamecloset.com/js/groups.js) appear. Families can find them from Daily and puzzle results, then compare today and yesterday. Our weekly board is inside the profile. Do not duplicate existing variants. Keep Manni, trading and expedition ideas on hold. Skip casino expansion, public profiles, open chat, global rankings and another room art pack.

## 10A · Multiplayer reliability

1. Check the move deadline, especially multi-step actions, accepted holidays and finishing a game on another device. If a move goes stale, show the current board, whose turn it is and a clear explanation. Do not replay an action without its original revision and nonce.
2. Exercise a lost acknowledgement, duplicated tab, backgrounded phone, host handover and a revoked link. For a private game use two phones plus a TV. Check for exactly one accepted move and at most one verified result per eligible player. Make sure TV, recap and reconnect messages never show hands or draft moves.
3. Prioritise long partnership games, chess promotion and repetition, mandatory Backgammon dice, hidden fleets and simultaneous quiz answers. Add a regression to [Game Night tests](tests/game-night.mjs) or [account tests](workers/arcade-rooms/test/phase8.test.mjs) for each failure. Any lost move, save, private information or wrong-account write blocks promotion of the affected flow.

## 10B · Game Night

Observe five first-time hosts setting up with two, four and eight players across the sessions. Record whether they can join by QR, explain who needs another phone, start, let someone in late, change games and finish a night without coaching. Include a TV and a pass-and-play night. Record failures without player names, links or answers.

If two hosts encounter the same problem, fix that step first. Candidate changes are a lobby checklist naming the missing seat or readiness requirement, a substitute button for incompatible lineup entries and an intermission showing the next game, estimated time and preserved scores. Test a host refresh, a change of host, a shorter group and an interrupted night. Rehearsal must never alter results or consume a live seat.

## 10C · Game Circles

First discretionary candidate. Put a small **My circles** link on Daily and **Compare with my circle** after a finished puzzle. Keep Play again visible. Guests can continue instantly. Explain the account requirement only after they select a private option. Preserve the puzzle date and return path through sign-in.

Show Today, Yesterday and This week with the UTC boundary visible. Compare only matching puzzle IDs, dates, versions and difficulties. Default to completion. Hide answers, incomplete attempts and private players’ activity. Distinguish a missing stamp from a loss. Per-circle score sharing stays voluntary. Check Sunday to Monday, a new member, revoked invitations, a removed member, disabling sharing and deletion. Do not infer a friend list from invitations.

## 10D · My Arcade Room

Test whether players can find the next turn, the device save and the current cloud slot in ten seconds. If they cannot, place an action strip above the optional illustration with Your turn, Continue, Pending requests and Sync status. Use text and icons, keyboard focus and reduced motion. Keep the dashboard-only view and existing artwork.

For conflicts show game mode, revision and timestamps for both copies. Never silently replace a newer save. Preserve queued edits until the player reviews them. Test all five supported games on two devices, plus account switching, offline changes, tab-only sessions and deletion. Verify that guests cannot see the prior account’s activity. Expand cloud saves only after repeated demand and a validated restore path. Keep Google sign-in and the separate adult newsletter independent.

## 10E · Evidence and exit

The 28 December launch sample includes QA. Do not use it to infer retention. Count from 29 December through 11 January UTC. Review on 12 January 2027 after the last UTC day closes. Compare with 12–25 January only if collecting a second window would change a decision. Report denominators and missing data. No clean pre-release control exists.

Use the [private report](workers/game-night/README.md#phase-9-operations) per UTC day. Compare hosts, second joins, first rounds, completed nights, extra rounds, refusals, disconnects and estimated writes per finish. One night can span dates. Browser return hints cannot identify unique people. The report does not measure Circle discovery or successful cloud restores. Use voluntary observation for those. Confirm actual account usage separately before promoting a larger event.

- With at least 50 genuine hosted nights, investigate if fewer than 90% of joined rooms start. Treat aggregate counts as a screening signal. Confirm an actual failure before redesigning.
- With fewer nights, rely on the five observed sessions. If nobody is blocked and no issue repeats, stay in maintenance. If two families struggle with the same step, make one change and retest it.
- No new titles, subscription changes, extra tracking or paid infrastructure by default. Maintain enough headroom for twice the observed peak. Revisit the design if actual account use repeatedly reaches 75% of an allowance.

## January 2027 · Finding a game

The live grid showed 273 games on 30 December. Keep the catalogue steady through New Year and fix confirmed problems as they arise.

**31 December** — Added the Snack Stacker demo at Mark’s request, for 274 games. The page already existed unlisted. It is an app demo, so judge it by visits to `/go/arcade/snack-drop/` as well as plays. The pause on new titles stands.

**4 January** — During the discovery review below, check how quickly someone can start a game at 320 and 390 px. Try finding a specific title and choosing a game without a title in mind. Record where people hesitate.

**12 January** — Review those observations alongside multiplayer reliability and return play in 10E. Choose at most one optional change. Keep the existing Game Circles priority if families struggle to find their results.

| Priority | Option to revisit |
|---|---|
| High | Collapse advanced filters by default. Keep search, active filters and Clear filters visible. |
| High | Move **Help me pick** beside search so undecided players can use it before working through the filters. |
| Medium | Check release dates and retire stale **NEW** badges. |
| Medium | Shorten the long description below the grid and preserve useful links to collections and rules. |
| Medium | Try rotating seasonal collections in the football banner slot. Keep SnackPack Football easy to find year-round. |
| Medium | Use the Daily and puzzle result links in 10C to help families find private comparisons. |

## Decisions still open

Preserve the earlier classroom and discovery work independently of Phase 10. Confirm the 27 December review before treating it as done. On 4 January Sydney compare 14–27 December with 29 November–12 December and review 17–30 December for the 16 December additions. On 6–7 January review 23 December–5 January and the 24 December cohort separately from the original 54 titles.

Use `node scripts/read-site-events.mjs --from 2026-12-14 --to 2026-12-27` with the relevant dates, then repeat with `--stores`. Report time zone, source and device. Separate classroom, seasonal and campaign traffic. Check Klondike and 2048 first moves, Spider phone controls, Golf wins, Minesweeper progress, Snacky Worm replay and teacher links. Keep weekly and classic keeper attempts separate. Check the 2048 and shared Brain Games toolbars against current builds before scheduling changes. Investigate first-move or finish regressions at 320 and 390 px. Hold further changes if either falls.

App suggestions remain optional. Extend below 100 visible offers per version. Preserve dismissals, exclusions, cooldowns, replay access and existing saves. Keep the support experiment off. Keep any payment-to-profile linkage on hold pending demand and a separate privacy review. Preserve existing card art. Use the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md), [scorecard](play/NEW-GAME-SCORECARD.md) and [release checks](tests/arcade/RELEASE.md) for future approved work.
