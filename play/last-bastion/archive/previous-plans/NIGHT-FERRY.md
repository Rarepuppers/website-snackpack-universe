# Last Bastion 3.0.0 · Night Ferry

[Aftermath results](AFTERMATH.md) · [QA guide](../../QA-READINESS.md) · [Release notes](../../RELEASE-NOTES.md)

## Candidate status at handoff

Steps 1–4 implemented for the website. [Verification and remaining playtests](../NIGHT-FERRY-QA.md) cover the final objective corrections, limits of automated results and release sequence. See the [current plan](../../CURRENT-PLAN.md) for outstanding playtests and release status.

## Audit and release decision

Desktop Arcade first. Preserve the same URL, Phaser runtime, guest and linked saves, settings, remapping and all earned Hangar unlocks. No native listing, IAP catalogue, ad SDK or paid tier identified. Keep the entire game free, offline-capable after caching and without ads. No purchase, restore, price or entitlement migration applies. Introducing a lock on an established free site would break the promise on About. Consider a paid native package only after evidence of repeat play and a successful touch prototype. Decide audience and billing gates then. Keep mission upgrades earnable.

The nine recent releases separate product work, executable checks and hardware evidence. Apply that distinction here. The Arcade monitor treats absent discovery and start events as potentially untracked. No reliable player cohort, review sample, revenue or conversion baseline was available. Use observed play before forecasting commercial demand.

## What needs work

- A new player gets three large mode cards. The campaign is a small Aftermath shortcut overlapping Hangar by 22 logical pixels. About describes it further down, but search copy and the opening pitch sell generic waves. The visor art already reads as sci-fi. Lead with a decision about passengers and a direct path to play.
- Drafting, movement, telegraphed attacks and distinct guardian silhouettes give combat depth. The valuable choices between fights are buried in a 24-contact commitment. Nine operations already compete for attention. Custom length leaks into Long Drop. Service descriptions promise a shop that Liberation does not grant. A lost run gives damage totals without a practical next step.
- The previous 100-seed cautious Recruit samples ranged from 50 Scout to 95 Medic clears. Tactician lost 29 early Hordes. Preserve advanced difficulty, legacy checkpoints, Weekly parity and the existing two-point Scout shield. Offer a gentler first route and compare all five pilots.
- Keep existing backgrounds, pixel insignia, encounter effects and sound library. Focus new feedback on the ferry manifest, legibility, mute, reduced motion and keyboard focus. The bridge polls controllers continuously. Check hidden tabs and loading. Browser timing cannot establish battery life or controller comfort.
- Fleet summaries share a bounded JSON slot inside schema 17. Keep records bounded and optional. Preserve export, storage failure recovery, separate daily and expedition state, and the existing privacy and account boundary. No new tracking.

## Delivery order and acceptance

1. P0 · Resolve menu geometry, Custom leakage and inaccurate rewards. Verify Long Drop stays at 20 after a five-wave custom selection. Keep old operations readable.
2. P1 · After save review, add Night Ferry. Four decisions and a guardian, a choice between rescuing crews and preparing for danger, seeded alternatives, visible consequences, a perfect rescue reward, personal records and same-seed retries. Cover all 16 paths, extraction, defeat and reload. No Campaign ending credit.
3. P1 · Teach through route previews and a changing convoy display. Include actionable debrief advice and a direct public link. Check compact and desktop layouts, keyboard, mute and motion preferences. No new remote assets.
4. P1 · Simulate both rescue and supply strategies for every pilot. Investigate timeouts and pilots with fewer than half Recruit clears in the sample. Rebuild tracked assets and run the Last Bastion verification lanes. Record failures separately from manual gates.
5. Release gate · On a preview, have five new players find the ferry unaided, explain one tradeoff and play through a debrief. Aim for four finding it in one minute and three choosing a second run. Check real controller navigation, audio mix and sustained frame pacing. Publish only after approval. Revisit mobile after repeat play, readable touch combat and a sustainable performance budget.

[Brotato](https://store.steampowered.com/app/1942280/Brotato/) makes a short build experiment easy to repeat. [FTL](https://store.steampowered.com/app/212680/FTL_Faster_Than_Light/) makes the fate of a crew matter across encounters. Night Ferry combines short attempts with visible rescue consequences inside the existing evacuation story.
