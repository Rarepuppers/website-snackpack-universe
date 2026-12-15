# Thirteen and Atlas Quest · maintenance plan · 16 December 2026

Private rooms are enabled on Workers Free. Keep guest invitations, profiles, optional solo backups and private match state separate. The [Worker guide](workers/arcade-rooms/README.md) describes deployment and recovery. The [previous rollout](docs/archive/THIRTEEN-ATLAS-ROLLOUT-2026-12-16.md) links to the earlier records. See the [Atlas plan](https://github.com/Rarepuppers/snackpack-universe/blob/main/website-atlas-quest/docs/PLAN.md) for solo progress and source reviews.

## What shipped

- Both games support five hosted and ten joined rooms per account per game. Each room has a stable preset name and short ID. The dashboard prioritises turns and unanswered questions, with the last activity that renewed the room and its expiry. Connection notices distinguish a retry from successful recovery.
- Thirteen keeps online hands on the server. A manual backup shows saved times and matching deals or series before replacement. Changing accounts, updating the cloud copy or changing local progress after preview requires a new preview. Use Undo after an unwanted replacement.
- Atlas keeps existing challenges on bank 1. New rounds use bank 2 with revised US and New Zealand projections. A failed flag retries once. A participating browser that still cannot load its current flag requests exclusion for all players. Shared skips reduce the possible score. Use capitals or regions on unreliable connections.

## Verification and remaining work

The local suite passed 47 Worker tests. Browser checks covered eight simultaneous players, two-browser flag failures, keyboard focus, guest resume, account changes, seat handover, offline recovery and conflicting saves. The 13-card opening hand fit 320, 390 and 430 CSS pixels. Production verification covers public assets and routing. No production test accounts were created.

1. Check a real Google-linked host with invited guests on Android Chrome and iPhone Safari. Include a suspended tab, old-device lockout, interrupted sync, high contrast, screen-reader announcements and a returning offline Atlas player. Use disposable saves for storage exhaustion. The simulated runs leave these checks open.
2. Monitor failed images, unexpected skips, scheduler errors and D1 usage. Review at half of any daily allowance. The 16 December rolling 24-hour sample for the Arcade database was 643 rows read and 90 written. Stay on Free. During a serious incident disable the capability and preserve stored data.
3. On 3 January 2027 review aggregate repeat play, human tables and capacity. Revisit Brain Games Vol 2 near ten daily starts, twenty monthly friend tables and weekly games with multiple humans. Defer ranked play, new variants, monetisation, seasonal artwork, free text, voice and public Atlas matchmaking.
