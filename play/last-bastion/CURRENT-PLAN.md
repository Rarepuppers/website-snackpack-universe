# Last Bastion · Web follow-up

[Play Night Ferry](https://www.snackpackuniverse.com/play/last-bastion/?exodus=1&operation=ferry) · [3.0 release notes](RELEASE-NOTES.md) · [Verification record](archive/NIGHT-FERRY-QA.md) · [Past plans](archive/README.md)

## Baseline

3.0.0 adds Night Ferry to Fleet Ops. Keep Arcade free and ad-free. Preserve the existing origin, schema 17 saves and earned unlocks. Continue on the website while we test whether people want another run. Mobile, store billing and Steam distribution are outside this release.

The [implementation plan](archive/previous-plans/NIGHT-FERRY.md) is complete through automated verification. The following checks still need observed play or hardware evidence.

## Next checks in priority order

1. **Returning players.** Use a disposable exported pre-update profile to resume a campaign, then check linked progress across two desktop browsers. Verify Daily and Expedition remain intact. Keep the export before any rollback because older builds cannot open an active ferry.
2. **First run and replay.** Ask five new players to find Night Ferry from the menu without help. Record time to launch, whether they can describe the rescue tradeoff and whether they choose another run after debrief. Target four finding it within a minute and three voluntarily replaying. Avoid drawing retention conclusions from missing Arcade events.
3. **Balance and rewards.** Compare Veteran Tactician and Assault on matched rescue routes. The simulation cleared 6 and 18 of 20 respectively. Watch the champion fight and escort losses before tuning. Confirm all three Archive transmissions, same-seed retry and Dawn after a four-crew win.
4. **Controls and performance.** Check a physical controller, remapped controls, sound levels, reduced motion and sustained frame pacing on another desktop browser. Record the browser, hardware, session length and any stalls in [playtest evidence](playtest-evidence/README.md).

Revisit a touch prototype after these checks demonstrate repeat play. Keep keyboard and controller requirements visible until a complete touch session is playable.
