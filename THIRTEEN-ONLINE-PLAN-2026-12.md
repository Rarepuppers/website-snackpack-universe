# Thirteen and Atlas Quest online plan · 16 December 2026

## Release decision

Keep persistent tables and solo backup in preview. Merging the website does not migrate D1 or enable the Worker. Existing public matchmaking, temporary friend tables, guest play, optional Google profiles and Atlas progress sync remain available independently.

The [Worker guide](workers/arcade-rooms/README.md) covers test setup, routes and retention. The [launch record](docs/archive/THIRTEEN-ONLINE-2026-12-03.md) and [build history](docs/archive/THIRTEEN-ONLINE-PLAN-2026-12-03-build.md) preserve earlier decisions. The Atlas repository maintains the [learning and content plan](https://github.com/Rarepuppers/snackpack-universe/blob/main/website-atlas-quest/docs/PLAN.md).

| Feature | Implemented in preview | Next proof |
|---|---|---|
| My Tables | Five hosted and ten joined per game, invitations, guest seats, transfer, resume and recent results | Test a four-person family table across real phones and a shared browser. Verify the old device loses control and a changed account cannot restore another seat. |
| Thirteen | Standard and Classic, three-deal series, timed and untimed turns, server-owned hands | Confirm reconnect before and after grace, host absence, explicit resignation and bot cover. Verify a closed browser never causes a human move in untimed play. |
| Solo backup | Manual preview, save, restore, undo, delete and stale-write protection | Compare conflicting same-mode deals, completed series, practice and daily records. Test interruption, quota exhaustion and account changes between preview and confirmation. |
| Atlas | Two to eight seats, flags, outlines, capitals and regions, live and asynchronous scoring | Check media failures, expiry, ties, late answers, reconnects and keyboard focus. Require comparable results across input types before adding timed map taps. |

## Before enabling

1. Engineering runs migration 0006 after Keeping Up 0005 in a disposable database. Verify existing profiles, six-letter rooms and both games' previous saves. Simulate a deleted account and verify guest keys expire with their room.
2. Exercise scheduled work every minute in staging. Confirm unattended live tables finish, stale rooms disappear, and a failed cleanup run recovers. Load-test eight active players plus idle tabs. Record Worker requests, D1 rows read and written, peak latency and retry errors. Keep the free plan and revisit usage before half a free limit. If polling dominates, switch active updates to the existing WebSocket infrastructure before wider release.
3. QA signs in with real eligible test profiles on Android Chrome and iPhone Safari. Check slow networks, suspended tabs, offline solo play, mobile keyboard access, high contrast and screen-reader announcements. Confirm no hidden hands, answers or invitation secrets reach analytics.
4. Release only after these checks. Keep the Worker switch off if a check fails. Preserve stored data and revert the capability switch to stop new sessions during an incident. Keep invites private, picked names, preset chat and profile deletion. No free text, voice, public profiles or tracking unlocks.

## Polish after testing

- Show a familiar table name from a short preset list beside the existing short ID. Prioritize rooms awaiting your move. Show last activity and expiry before asking anyone to archive or close a room.
- Test a clear reconnect banner, a visible last-saved time and a plain-language diff for conflicting deals. Never choose an unfinished hand from timestamps alone.
- Retain the jade table, card faces and existing avatar catalogue. Review the thirteen-card opening hand at 320, 390 and 430 pixels. Commission new art only for demonstrated contrast or recognition problems. Reuse the existing Atlas flag and outline sources.
- On 3 January 2027 review aggregate repeat play, human tables and capacity. Revisit Brain Games Vol 2 only near ten daily starts, twenty monthly friend tables and weekly games with multiple humans. Keep ranked play, new rule variants, monetisation, seasonal artwork and public Atlas matchmaking deferred.
