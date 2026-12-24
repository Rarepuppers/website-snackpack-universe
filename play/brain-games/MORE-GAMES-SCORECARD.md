# Website-only games and modes · scorecard

24 December 2026. One card for the games in [scripts/more-games.cjs](../../scripts/more-games.cjs), which share one table, one test and one source of page text. The [plan](../../docs/archive/MORE-GAMES-2026-12-24.md) has the rules version, computer opponent and special cases for each.

- **Names:** traditional names only. No trademark clearance claim. Battleship, Mastermind and Uno are brand names and are not used.
- **Demand:** no independent search-volume claim. Our Search Console shows no searches for these games yet. Established browser versions exist for all of them.
- **Source and tests:** original rules in `play/brain-games/ports/`. `tests/arcade/more-games-rules.mjs` plays many computer games of each mode and checks special cases. `tests/arcade/more-games.cjs` plays each mode through the page at phone size and checks saving, finishing and layout.
- **Risks:** phone fit with large hands, long rules and computer strength. Difficult games say so on the page.
- **Art:** shared cards, tiles, felt and portraits. Tiles are 144px and drawn from our own game pieces. No separate social picture.
- **Fit:** free, no ads, no sign-in, saves on the device. Only Cryptogram has a daily puzzle. Random deals are the point of the others.
- **Quotes:** Cryptogram uses lines from books out of copyright. `scripts/verify-quotes.mjs` checks each against the book's Project Gutenberg text.
- **Computer strength:** Go plays at a beginner's level and says so. The others make sensible moves but do not count every card.
- **Counting:** a mode of another game has its own page but no tile, and does not add to the game count.
- **Measure:** starts, finishes and repeat play after two full weeks. Drop the tile, not the page, for any game nobody starts.
- **Second round, 24 December:** 53 more traditional pages in `scripts/classic-games.cjs` use the same tests and limits. Board rivals search for under a second a move and are casual players. Rivals only use cards they could see. Most solitaire shuffles are test-played before they are dealt.
