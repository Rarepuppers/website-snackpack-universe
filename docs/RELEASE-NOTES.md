# Release notes — snackpackuniverse.com

Cloudflare Pages serves production from main. See the [archive](archive/README.md) for earlier plans.

## 2026-12-31 — Snack Stacker demo in the Arcade

- The Arcade lists [Snack Stacker](../play/labs/snack-drop/), bringing it to 274 games. Play Classic and Arcade in the Pantry Box and solve the first three Orders.
- A **Get the full game** button appears on the menu, after the third Order and after each run. It opens Google Play, or the app page on iPhone and iPad.
- This page used to be an unlisted copy of the whole game. Pro, Daily Drop, the other crates and later Orders are now only in the app. Scores already saved in a browser are kept.
- `?dev=1` still opens every mode for testing. Run `node play/labs/snack-drop/dev/check-demo.mjs` after changing the demo.

## 2026-12-25 — Christmas greeting on the homepage

- On 25 and 26 December the homepage panel shows a Merry Christmas picture from the SnackPack Studios team and links to the Christmas stories. The New Year panel takes over on 27 December. Dates follow each visitor's own clock.

## 2026-12-25 — ABC and 123 artwork, a Scribble Parade clip and steadier pages

- SnackPack ABC and SnackPack 123 show their feature graphics again on the apps page, their own pages, the guides and link previews.
- The Scribble Parade page plays a 12-second clip of a coloured Corgi drawing landing in the meadow and bursting out as a 3D toy. It loops without sound and stays still for visitors who ask for less motion.
- The header and app filters hold their space, so the apps page no longer jumps while loading.
- Mathematics buttons and Snack Haul's "Free to start" line are readable on their dark backgrounds.

## 2026-12-25 — Shorter pages with fewer labels

- On phones, the homepage shows four apps from each store. "See all apps" opens the full list for that store.
- The small green labels above headings are gone from the homepage and app pages where they repeated the heading or the store buttons. Book levels, seasons, "Coming soon" and the World Cup archive label stay.

## 2026-12-25 — Brain Games Vol 2 on the App Store

- [Brain Games Vol 2](../apps/snackpack-brain-games-vol-2/) has App Store buttons and a QR code on its page, the homepage and its arcade games. The App Store calls it Thirteen & Ludo: Brain Games. iPhone players on those games now go to the App Store.
- The three Brain Games pages list the extra Arcade games: 15 in Vol 1, 16 in Vol 2 and 16 in Vol 3.
- Vol 1 has 26 games on Android too, now that Nertz is there.
- Atlas Quest, Oven to Order and Brain Games Vols 1 and 3 have a Short that loads YouTube only after a tap.
- Seven more app pages show Apple's app banner in Safari on iPhone and iPad.

## 2026-12-24 — Peg Pop Pinball on Google Play

- The [Peg Pop Pinball](../apps/peg-pop-pinball/) page has its Google Play link and QR code. The app directory, physics guide and Snackverse guide include it too.
- The [browser game](../play/labs/peg-pop-pinball/) is now on Play. The game count is now 192.
- When Apple releases the iPhone and iPad version, add its link to `data/app-catalog.json`, add its QR code and remove the "on its way" line.

## 2026-12-24 — Lilyhook Bay 1.3 and Zoo World 1.18

- The [Lilyhook Bay](../play/lilyhook-bay/) browser game has the rebuilt decorations and Make room for a full tank. The product, support and privacy pages match 1.3.0, which is public on both stores.
- The [Zoo World](../apps/snackpack-12-zoo-world/) page describes 1.18.0, with 174 animals, the smaller free start and six new screenshots.

## 2026-12-24 — 53 traditional games and six more modes

The game count is now 191. All rules, wording and art are our own.

- **Mahjong for four:** [Hong Kong Mahjong](../play/brain-games/hong-kong-mahjong/), [Sichuan Mahjong](../play/brain-games/sichuan-mahjong/), [Riichi Mahjong](../play/brain-games/riichi-mahjong/).
- **Trick and shedding games:** [Skat](../play/brain-games/skat/), [Sheepshead](../play/brain-games/sheepshead/), [Sueca](../play/brain-games/sueca/), [Tarneeb](../play/brain-games/tarneeb/), [Bid Euchre](../play/brain-games/bid-euchre/), [Pitch](../play/brain-games/pitch/), [Forty-Fives](../play/brain-games/forty-fives/), [King](../play/brain-games/king/), [Minibridge](../play/brain-games/minibridge/), [German Whist](../play/brain-games/german-whist/), [Getaway](../play/brain-games/getaway/), [Dou Dizhu](../play/brain-games/dou-dizhu/).
- **Family card games:** [Go Fish](../play/brain-games/go-fish/), [Old Maid](../play/brain-games/old-maid/), [Cheat](../play/brain-games/cheat/), [Pişti](../play/brain-games/pishti/), [Thirty-One](../play/brain-games/thirty-one/), [Six-Card Golf](../play/brain-games/six-card-golf/), [Kings in the Corners](../play/brain-games/kings-in-the-corners/), [Spite and Malice](../play/brain-games/spite-and-malice/), [Slapjack](../play/brain-games/slapjack/), [Snap](../play/brain-games/snap/), [Egyptian Rat Slap](../play/brain-games/egyptian-rat-slap/), [War](../play/brain-games/war/), [Beggar-My-Neighbour](../play/brain-games/beggar-my-neighbour/).
- **Solitaires:** [Eight Off Solitaire](../play/brain-games/eight-off/), [Seahaven Towers](../play/brain-games/seahaven-towers/), [Baker’s Dozen](../play/brain-games/bakers-dozen/), [Beleaguered Castle](../play/brain-games/beleaguered-castle/), [La Belle Lucie](../play/brain-games/la-belle-lucie/), [Crescent Solitaire](../play/brain-games/crescent/), [Black Hole Solitaire](../play/brain-games/black-hole/), [Elevens](../play/brain-games/elevens/), [Monte Carlo Solitaire](../play/brain-games/monte-carlo/), [Addiction Solitaire](../play/brain-games/addiction/), [Clock Solitaire](../play/brain-games/clock-solitaire/), [Poker Squares](../play/brain-games/poker-squares/). Most shuffles are test-played first and a deal that was just won is used. Crescent is dealt at random.
- **Boards:** [Xiangqi](../play/brain-games/xiangqi/), [Hnefatafl](../play/brain-games/hnefatafl/), [Surakarta](../play/brain-games/surakarta/), [Bagh Chal](../play/brain-games/bagh-chal/), [Senet](../play/brain-games/senet/), [Tock](../play/brain-games/tock/), [Nim](../play/brain-games/nim/), [Hus](../play/brain-games/hus/).
- **Dice, numbers and words:** [Liar’s Dice](../play/brain-games/liars-dice/), [Bunco](../play/brain-games/bunco/), [Ship, Captain and Crew](../play/brain-games/ship-captain-crew/), [Bingo](../play/brain-games/bingo/), [Hangman](../play/brain-games/hangman/).
- **Six more:** [Briscola](../play/brain-games/briscola/), [15 Puzzle](../play/brain-games/fifteen-puzzle/), [Fox and Geese](../play/brain-games/fox-and-geese/), [Word Ladder](../play/brain-games/word-ladder/), [Aces Up](../play/brain-games/aces-up/) and [Pig](../play/brain-games/pig/). Word Ladder has a new puzzle every day. Their rules text is in `scripts/web-tables.cjs`.
- Sichuan Mahjong, Bid Euchre, German Whist, Snap, Beggar-My-Neighbour and Hus are modes with their own pages. They have no tile and do not add to the count.
- Rules text and page copy are in `scripts/classic-games.cjs`.

## 2026-12-24 — Koi-Koi, Canasta, Go, Cryptogram, Rummy and Pinochle

- [Canasta](../play/brain-games/canasta/), [Go](../play/brain-games/go/), [Cryptogram](../play/brain-games/cryptogram/), [Rummy](../play/brain-games/rummy/) and [Pinochle](../play/brain-games/pinochle/) are new. The game count is now 138.
- [Hand and Foot](../play/brain-games/hand-and-foot/) is a mode of Canasta.
- [Koi-Koi](../play/brain-games/koi-koi/) uses the rules and flower cards made for Brain Games Volume 3. The app version stays hidden until its own playtest passes.
- Go thinks in a worker, so the page stays responsive. Panda plays at a beginner's level.
- Cryptogram has 169 quotes from books out of copyright. `scripts/verify-quotes.mjs` checks each against the book's text.

## 2026-12-24 — Oh Hell, Whist, Idiot, Scorpion and three more modes

- [Oh Hell](../play/brain-games/oh-hell/), [Whist](../play/brain-games/whist/), [Idiot](../play/brain-games/idiot/) and [Scorpion Solitaire](../play/brain-games/scorpion-solitaire/) are new. Every Scorpion deal has a known solution. The game count is now 132.
- [Oware](../play/brain-games/oware/), [Spit](../play/brain-games/spit/) and [Count the Hand](../play/brain-games/count-the-hand/) are modes of Mancala, Speed and Cribbage.

## 2026-12-24 — New ways to play seven games

- [Tic-Tac-Toe](../play/brain-games/tic-tac-toe/), [Fives and Threes](../play/brain-games/fives-and-threes/), [Russian Solitaire](../play/brain-games/russian-solitaire/), [Sea Battle](../play/brain-games/sea-battle/), [Switch](../play/brain-games/switch/) with Dirty Sevens, [Colour Code](../play/brain-games/colour-code/) and [Escoba](../play/brain-games/escoba/) are free modes with their own pages. Each parent game links to its modes. The game count stays at 128.

## 2026-12-24 — President and eight classics with their own pages

- [President](../play/brain-games/president/) is new: four players, one quick round, a five round match with card swaps, or Daifugo rules where eights end the trick and four of a kind turns the ranking over.
- [Gin Rummy](../play/brain-games/gin-rummy/), [Mancala](../play/brain-games/mancala/), [Dots & Boxes](../play/brain-games/dots-and-boxes/), [Crazy Eights](../play/brain-games/crazy-eights/), [Five in a Row](../play/brain-games/five-in-a-row/), [Nine Men’s Morris](../play/brain-games/nine-mens-morris/), [Dominoes](../play/brain-games/dominoes/) and [Peg Solitaire](../play/brain-games/peg-solitaire/) each have their own address, title and tips. They sat on shared pages that asked search engines not to list them. Saved games carry over and old links move to the new pages.
- The other 44 games on shared pages are unchanged.

## 2026-12-24 — Yukon and Cribbage

- [Yukon Solitaire](../play/brain-games/yukon-solitaire/) has a Hint button, sends a card home on a second tap and says when no moves are left.
- [Cribbage](../play/brain-games/cribbage/) deals your hand sorted by rank.
- Both show your results on this device after a game: deals solved and fewest moves in Yukon, and games won in Cribbage. The rules and results come from the same source as the Brain Games apps.

## 2026-12-23 — A quiet tip line

- After a finished game, the share card can carry one line offering a tip. It needs three finished games first, appears at most once a week across the arcade and never in the same week as an app suggestion. “Not now” rests it for 30 days, “Don’t ask again” ends it, and opening any arcade tip link rests it for a year on that browser.
- It stays away from class links, weekday school hours, Snack Typer, Fact Sprint, and 2048 until its 27 December review. The [arcade privacy page](../privacy/arcade/) covers what it stores and counts.

## 2026-12-23 — Backgrounds for every game

- Table settings and Game settings now offer 26 backgrounds in three groups: Tables, Themes and Plain colours. Twelve pictures and seven colours are new, drawn by `scripts/build-table-tiles.mjs`. “Mix it up” picks a different one each visit.
- One choice is used for every game with the shared toolbar. Turning off “Use for every game” lets each game keep its own. Card games, Mahjong and Memory Match show the picture on the table; other games show it around the game. Tables already chosen for card games stay as they were.
- Settings also have the cream, light and dark page colours.
- Sound effects now start on for new players. A saved choice is kept, class links stay silent, and 2048 is unchanged until its 27 December review.
- The [games hub](../play/) shows how many people can play each game, and Help me pick suggests one from the games on show.

## 2026-12-23 — Card tables

- Winning any of the eleven card games now sends a burst of cards over the table with a “You win!” ribbon. It lasts about two seconds, never blocks a tap and stays still when reduced motion is on. Hearts, Spades, Big Two and Thirteen series wins gained the win sound the others had. Sound still starts off; it is in Table settings.
- [Solitaire](../play/solitaire/) has a board that fills the screen, full card faces, and cards that fly in, turn over when drawn and glide when moved.
- [Spider](../play/spider-solitaire/), [TriPeaks](../play/tripeaks/) and [Golf](../play/golf-solitaire/) now match it: the same large board, full faces and movement. A finished Spider run flies to its marker, and long columns close up to stay on screen.
- [Hearts](../play/hearts/) and [Spades](../play/spades/) have a larger table with your hand on it. Hands are dealt in, cards fly to each trick and then to its winner, and passed cards travel across the table. Bidding, passing and round scores now sit in the middle of the table.
- When every card left can go straight home, a glowing Finish button appears in Solitaire and FreeCell. In Solitaire the cards now fly up one at a time, lowest first.
- [Pyramid](../play/pyramid/), [Thirteen](../play/thirteen/), [Big Two](../play/big-two/) and [Rummy 500](../play/rummy-500/) have the same large table, full faces, dealing and card movement. Online Thirteen tables use it too.
- [Thirteen (Tiến Lên)](../play/thirteen/) now explains each moment. Hint suggests a strong play, Play names the cards you picked, and cards that can’t be played say why. Passes and chops show beside the player, and Pass lights up when nothing beats the table. The three-deal series is in the options panel. Online tables have the same help, apart from Hint and the series panel.
- All eleven card games have a new optional setting, SnackPack characters. It puts twelve friends on the jacks, queens and kings, and Foxy-Lox, Hop-Tart and Nutmeg play as the computer. It is off until you turn it on in Table settings.
- Table settings in all eleven card games now offer faster animations, four-colour suits and large numbers. A choice made in one game applies to the rest.
- Eleven card games share one toolbar, table settings and a single control row. FreeCell also gained one-tap moves and a fanned deal.
- Eight new card backs replace the lattice designs in Solitaire, Spider, TriPeaks and Golf, and are offered in the other card games too.

## 2026-12-23 — Board and dice games

- [Chess](../play/chess/), [Checkers](../play/checkers/), [Reversi](../play/reversi/), [Connect 4](../play/connect-4/), [Backgammon](../play/backgammon/), [Snakes & Ladders](../play/snakes-and-ladders/) and [Dice Score](../play/five-dice/) now share the card games' toolbar: share, how to play, settings and restart, with levels and players behind one button.
- Boards are larger and fit the first screen. On a wide screen Dice Score puts the dice beside the whole scorecard.
- Pieces glide to their squares, trapped Reversi discs turn over, and Snakes & Ladders tokens slide. This is off for players who ask for reduced motion.
- Piece colours moved to Game settings, and Resign in Chess to the options panel. Large pieces is gone from Checkers, Reversi and Connect 4, because every board is now that size or bigger where the screen allows.

## 2026-12-23 — Puzzle and word games

- [Block Puzzle](../play/block-puzzle/), [Chess Puzzles](../play/chess-puzzles/), [Crossword](../play/crossword/), [Kakuro](../play/kakuro/), [Killer Sudoku](../play/killer-sudoku/), [Mahjong](../play/mahjong/), [Memory Match](../play/memory-match/), [Minesweeper](../play/minesweeper/), [Picross](../play/picross/), [SnackWords](../play/snackwords/), [Sokoban](../play/sokoban/), [Sudoku](../play/sudoku/), [Water Sort](../play/water-sort/) and [Word Search](../play/word-search/) now share the same toolbar, with levels, themes and the daily behind one button.
- Boards are larger and fit the first screen. On a wide screen, number pads, blocks and word lists sit beside the board.
- Restart brings back the same puzzle in Crossword, Kakuro, Killer Sudoku, Mahjong, Picross, Sokoban, Sudoku, Water Sort and Word Search. It asks first when there is progress to lose.
- Chess Puzzles pieces and Sokoban crates glide. This is off for players who ask for reduced motion.
- Clear faces, Colour patterns and SnackWords hard mode moved to Game settings. Minesweeper's middle level is now called Medium.
- Sudoku no longer offers to resume a board nobody had started.

## 2026-12-23 — Lilyhook Bay joins the arcade

- [Lilyhook Bay](../play/lilyhook-bay/) now has a full arcade page: title bar, pause, full screen, sharing, how to play, questions, its own tile and share card.
- The game loads when the player presses Go fishing. Progress saved before this change carries on.
- Sound starts off, like the other arcade games, and follows the arcade sound setting.

## 2026-12-23 — Action, soccer and timed games

- Nineteen more games have the shared title bar: share, how to play, settings and restart. They are [Pinball](../play/pinball/), [Asteroid Destroyer](../play/asteroid-destroyer/), [Brick Breaker](../play/brick-breaker/), [Cascade](../play/cascade/), [Flappy Snacky](../play/flappy-snacky/), [Snacky Worm](../play/snacky-worm/), [Table Tennis](../play/table-tennis/), the eight soccer skill games, [Soccer Trivia Sprint](../play/soccer-trivia-sprint/), [Flag Frenzy](../play/flag-frenzy/), [Fact Sprint](../play/math-facts/) and [Snack Typer](../play/typing/).
- Opening a panel holds the game. A run already under way waits behind its Resume button, and the clocks in Fact Sprint and Snack Typer stop.
- Scores and buttons take fewer lines on phones, so the playing area starts higher.
- Pause, Focus play and the touch controls are unchanged. The sound button moved to Game settings.

## 2026-12-19 — Good Luck Parking store links

- [Good Luck Parking](../apps/good-luck-parking/) now links to the App Store and Google Play, with QR codes, a Smart App Banner and the standard newsletter form. It joins the apps directory, the driving games guide and the sitemap.
- [Snack Karts](../apps/snack-karts/) and [Who’s Hiding?](../apps/whos-hiding/) now link to Google Play with QR codes, and their guides name both platforms.
- The homepage counts are now 24 on Google Play and 12 on the App Store. The App Store count had been out of date.

## 2026-12-18 — Decodable guide and Thirteen on iPhone

- [PR 232](https://github.com/Rarepuppers/website-snackpack-universe/pull/232) narrowed the printable decodable guide to phonics books and recorded the Google indexing check.
- [PR 230](https://github.com/Rarepuppers/website-snackpack-universe/pull/230) offers Brain Games Vol. 1 to Thirteen players on iPhone and iPad.

## 2026-12-13 — Reads, games and discovery

- `123afbda` added activity shortcuts, resource search, five printable collections in total, a permanent colouring gallery, two practice sheets and anonymous library events. The original 77 individual PDFs are intact.
- `8710e0f7` added verified daily boards and replay-first app suggestions with classroom exclusions and footer support. `077c0698` and `aae95abb` improved puzzle logic, practice and mobile play.
- `e94ecc30` updated discovery and store links. Review the [Reads](../READ-PLAN-2026-10.md) and [arcade](../docs/archive/ARCADE-2026-12-24.md) plans before expanding either pilot.

## 2026-12-12 - Neat Pack on Google Play, Snack Haul QR codes on the homepage

- [Neat Pack](../apps/neat-pack/) is live on Google Play: its page gains the Google Play badge and QR code, and the homepage and apps index list it under New on Google Play. The homepage count is now 19 on Google Play.
- The homepage Snack Haul spotlight shows App Store and Google Play QR codes, as the apps index does.

## 2026-12-10 - Snack Karts, Snack Stacker and Tilt Survivors store links

- New [Snack Karts](../apps/snack-karts/) page for its App Store release.
- [Snack Stacker](../apps/snack-stacker/) is indexed and [Tilt Survivors](../apps/tilt-survivors/) names both stores; both gain Google Play QR codes.
- The homepage and apps index show the new iOS and Google Play games. The homepage counts are now 18 on Google Play (Snack Haul had been left out) and 8 on the App Store.

## 2026-12-03 - Thirteen online tables and optional arcade profiles

Plan: [`THIRTEEN-ONLINE-PLAN-2026-12.md`](../THIRTEEN-ONLINE-PLAN-2026-12.md).

- [c3f63b3f](https://github.com/Rarepuppers/website-snackpack-universe/commit/c3f63b3f) added Play online to [Thirteen](../play/thirteen/): open tables with computer seats that other people take at the next deal, friend tables with codes and a host turn timer, and preset quick-chat. It also added the optional [arcade profile](../play/profile/) and updated the [arcade privacy page](../privacy/arcade/).
- [1880f064](https://github.com/Rarepuppers/website-snackpack-universe/commit/1880f064) switched on Google sign-in (13+ only; only a hashed account ID is kept).
- [9e3e4d6f](https://github.com/Rarepuppers/website-snackpack-universe/commit/9e3e4d6f) added the header sign-in chip on arcade pages, the profile welcome box, seat preview, recently unlocked row and unlock progress, and doubled the nickname words to 80 of each.

## 2026-12-03 - Homepage names both app stores

Plan: [`IOS-APPS-PLAN-2026-12.md`](../IOS-APPS-PLAN-2026-12.md).

- The homepage hero says "15 apps on Google Play, 4 on the App Store", the stats row gains a "Live on the App Store" card, and the app section eyebrow names both stores.
- Homepage app schema marks ABC, Brain Games and Spelling as iOS and Android.
- The apps index intro mentions iPhone and iPad, and its app list marks Brain Games, ABC and Spelling as also on iPhone.

## 2026-12-03 - All four iOS apps linked across the site

Plan: [`IOS-APPS-PLAN-2026-12.md`](../IOS-APPS-PLAN-2026-12.md).

- [2bd4119](https://github.com/Rarepuppers/website-snackpack-universe/commit/2bd4119) (#71): ABC, Snack Haul and Spelling went live on the App Store. Their app pages, the apps index and the homepage carry App Store badges, App Store QR codes and updated copy and schema; the homepage iOS section became four equal "Available now" cards.
- [a0c8b67](https://github.com/Rarepuppers/website-snackpack-universe/commit/a0c8b67) (#72): `/go/` pages, the arcade prompt and the Snack Haul web demo send iPhone and iPad visitors to the App Store for those four apps.
- [57990dc](https://github.com/Rarepuppers/website-snackpack-universe/commit/57990dc) (#79): Snack Haul's in-app purchase text names the App Store on iOS (reaches players with the next app builds).
- [cf8cfe7](https://github.com/Rarepuppers/website-snackpack-universe/commit/cf8cfe7) (#80): Smart App Banners on the Brain Games, ABC, Snack Haul and Spelling app pages, and the iOS plan of record.

## 2026-11-29 - Christmas reads and iOS apps

Shipped in [78aa591](https://github.com/Rarepuppers/website-snackpack-universe/commit/78aa591). The homepage switches from Thanksgiving to Christmas on the day after US Thanksgiving in the visitor’s time zone. The Thanksgiving shelf remains available year-round. The Christmas banner links to the existing collection and uses its published illustration.

The iOS section sits below the homepage hero. Brain Games Vol. 1 has its official icon and App Store download badge. ABC Learn to Read, Snack Haul and ABC Sentences & Spelling are listed as coming soon. Verify each public Apple listing before promoting it to available.

## 2026-11-29 - Arcade accessibility, game saves and Thirteen guide

- [209453b](https://github.com/Rarepuppers/website-snackpack-universe/commit/209453b) improved FreeCell help and shared game-status contrast.
- [6551629](https://github.com/Rarepuppers/website-snackpack-universe/commit/6551629) fixed Thirteen, 2048 and Killer Sudoku save and input behavior and added reminder displays and first-move counts.
- [b942795](https://github.com/Rarepuppers/website-snackpack-universe/commit/b942795) added quick rules, a worked opening trick and a guide-to-game count. See the [arcade plan](../docs/archive/ARCADE-2026-12-24.md#decisions-still-open) for the late-December review. Live browser checks verified the event requests. GoatCounter receipt was unverified.

## 2026-11-26 - Credit footer on every printed book page

Plan: [`READ-PLAN-2026-10.md`](archive/READS-2026-11-delivery.md) "Printable credit footer".

- This release: 63 book PDFs print "title · © 2026 SnackPack Studios · Free at
  snackpackuniverse.com/read" on every page, and the cover adds "Free to copy
  for home and classroom use. Not for resale." The three collections were
  rebuilt from them. Page counts are unchanged. The five packager-built event
  books and Captain Beakon's Bell are unchanged and listed as remaining work.
  `docs/ART-BRIEF-WEB-BOOKS-2026-11-06.md` archived (all delivered).

## 2026-11-27 - Thirteen quick guide and reusable classroom dailies

Shipped in `49f722bd` and `88e959ae`.
[Check website](https://github.com/Rarepuppers/website-snackpack-universe/actions/runs/45927005045)
passed 426 browser checks. The
[completed art brief](archive/CODEX-PROMPT-ARCADE-ART-2026-11-26.md) is archived.

- [Thirteen](../play/thirteen/) has a collapsible "How to play in 60 seconds"
  box in the title strip, keeping the hand on screen. Thirteen and 2048 keep
  their titles after the early matched-window Search Console read.
- [Teacher links](../for-teachers/) can be copied once and used for the new
  Snack Typer and Fact Sprint daily each day. GoatCounter reports starts
  and daily finishes from those links using a fixed classroom label.
- Snack Typer counts keyboard and IME input in its typing box as a start.
  Practice rounds launched from a daily link stay out of the daily count.
- The early GoatCounter read supports keeping Hearts featured. The
  26–27 November data had zero Honduras book starts and zero classroom-game
  daily finishes, so the Spanish option and weekly pack stay off the release.
- The arcade, Daily page and related-game cards use painted Snack Typer and
  Fact Sprint tiles. Both games plus Rummy 500, Block Puzzle, Brick Breaker,
  Chess and Killer Sudoku have new share cards.

## 2026-11-26 - Classroom arcade: event counts, Snack Typer and Fact Sprint

Plan of record: [`ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md`](archive/ARCADE-2026-11-delivery.md).
The site's biggest real audience is a Honduran school; the top Cloudflare
"games" (Solitaire, Last Bastion, Killer Sudoku) were a headless bot.

- `e8a7afc0` Anonymous GoatCounter counts extended: play-time band, daily
  completions, hub tile and position, and book start/finish/Read to me/PDF.
  Nothing is sent under Global Privacy Control, Do Not Track or automation.
  [`/privacy/arcade/`](../privacy/arcade/) now covers `/read/` too.
- `1401b2e3` Hub featured row follows real play (Thirteen, 2048, Connect 4,
  Snacky Worm, Pinball); a "Play with a friend" row and filter; homepage
  "Read a story → / Play a game →"; the Thirteen rules guide retitled for
  "13 rules"; the tip popup waits until after school hours. `348713d2`
  adopted the hub baselines from CI.
- `5d5fd62f` [Snack Typer](../play/typing/): typing practice by keyboard row,
  then sentences from 10 story books that link back to each book.
  `scripts/read-site-events.mjs` reads the GoatCounter counts.
- This release: [Fact Sprint](../play/math-facts/): math facts practice
  (add, subtract, times tables, division) with missed facts coming back and a
  60-second sprint; each lesson links a number story. `/for-teachers/` lists
  both games and names GoatCounter. Five finished arcade plans archived.
- Follow-up: `/for-teachers/` gains "Links for your class" (today's dailies,
  two starter books, Copy buttons); the site header no longer stays pinned on
  screens under 480 px tall, where it covered most of the page; the Snack Haul
  spotlight tests now match the launched page.
- Generator catch-up: breadcrumbs on 79 pages that had none (characters,
  animals and others) and WebP for 181 images on 66 pages, ~3 MB lighter.
- 2048 gains 3×3 and 5×5 boards, a best per size and a daily 4×4 (no undo);
  tiles now line up exactly with their cells (they sat 7.5 px short).
- Snack Typer and Fact Sprint are on the Daily page (29 dailies) and the
  homepage hero; Hearts replaces Pinball in the featured row.
- Pyramid and TriPeaks now share their own painted cards (delivered 18 Oct,
  never switched on). Codex prompt for the next art batch:
  [arcade art brief](archive/CODEX-PROMPT-ARCADE-ART-2026-11-26.md).
- `ff0c14b0` adopted the six 2048 screenshots (size switch) from CI. Then the
  two 4K Last Bastion review tests get a longer timeout: they timed out twice
  on CI's software renderer while every check in them passed. Plan updated
  with the 26 Nov Search Console detail for the 4 Dec title read.
- `9689fe37` passed [all website checks](https://github.com/Rarepuppers/website-snackpack-universe/actions/runs/45768097321).
  All six shipped 2048 baselines matched the original CI artifact. The hub
  screenshots passed with their existing baselines, and the deployed arcade
  pages and share images matched Git.
- The GoatCounter reader now reports Honduras book starts, finishes and
  finish rates, plus Honduras game time bands and daily completions. The
  plan records the interim Search Console comparison and the December reads.

## 2026-11-20 - Thanksgiving, Christmas, and New Year on the homepage

Homepage and book changes are in `5cc656d2` and `51b5abed`. The
[Thanksgiving release](https://github.com/Rarepuppers/website-snackpack-universe/pull/9)
and [New Year release](https://github.com/Rarepuppers/website-snackpack-universe/pull/11)
add four picture books, 50 Thanksgiving story pages, 50 New Year story pages,
four story PDFs, 16 colouring pages and two activity sheets.

- On the visitor’s local calendar, Thanksgiving runs from seven days before
  the fourth Thursday in November through December 1, Christmas runs December
  2–25, and New Year runs December 26–January 7. The calendar repeats annually.
- The [holiday bookshelf](../read/events/) is always linked from the homepage.
  Count Together, Thank-you Leaves and the five midnight clocks are available
  year-round with the event stories.
- The combined publication checks cover all 68 books and 595 story pages.
  All 63 homepage and Reads browser tests passed, including the midnight
  switch, keyboard and enlarged-text layout, event navigation, and art files.

## 2026-10-20 - Complete offline books, two questions and practical printing

Published in `3b542981`. Full CI and Pages pass; all 29 reader cases pass on
the live site, and 150 served-file hashes match the reviewed commit.

- Save or remove individual books or the full shelf, with cancellation/retry
  and complete-file/current-story checks. Unsaved books offline return clearly
  to the bookshelf. Shared/game caches are preserved; no cache-version bump.
- Add Luckybug's Art Gallery and Corgi's Countryside Run: 52 books / 299 pages.
  App-first Corgi grammar and stale secondary-quiz corrections are included.
- Both source questions now appear in all 27 Spelling readers and PDFs. Exact
  quiz/explanation guards catch an importer boundary defect found by PDF review.
- Keyboard/focus/reduced-motion polish, phone thumbnail checks, PDF sizes and
  printed counts, direct print links and precise question-only page ranges.
- Rebuilt collections include a Windows UTF-8 contents fix. Source/app parity,
  printable contents and 29 browser scenarios protect the delivery.

See [delivery evidence](archive/READS-QUALITY-DELIVERY-2026-10-20.md).

## 2026-10-19 - Find, resume and print the next book

Published in `5b954f6b` (PDF binary repair `ef2b436d`). All 50 book pages
and new resources verified live: 111 exact committed-file hashes; all 20
reader scenarios pass against the public site. Pages run `39223063397` passed.

- Bookshelf search works with age/type filters and shareable query links.
  A Start here chooser helps families pick a comfortable reading path.
- Reading position and normal/larger story text are remembered only on the
  device, with explicit Resume, Start again and Forget controls. One-page
  mode includes text size; enlarged text fits narrow readers. Read-aloud
  stale-event handling and visible failure feedback are improved.
- Added Mountain Climb, Coral Reef and Slow and Steady, taking the shelf to
  50 books / 291 story pages / 50 individual PDFs. Coral Reef's four-plus-four
  arm picture is corrected in its owning app too.
- Added three printable collections with contents/bookmarks and individual
  downloads, and related-book choices for quiet/kindness/skill stories.
- Decodable imports preserve reviewed layouts and pinned art. Maintained
  source/art/PDF publication checks and real-output mutation tests run in CI.

## 2026-10-19 - Four illustrated short reads

Published in `7077125b`; all four live books and their PDF/art hashes verified.

- Added Ted-E-Bear's Blanket Fort, Wise Owl's Library Day, Meow-inara's
  Moonlight Story and Centi-Peed's Garden Race: 16 pages copied from their
  Spelling app sources, with the corrected primary questions and explanations.
- Reviewed character art includes Ted's crown/bee apron, Meow-inara's round
  tabby/red pendant and brown centipede Centi-Peed's horned helmet/red boots.
- All four have printable story-and-question PDFs, responsive art, social
  cards, reader controls, offline-manifest entries and attributed app links.
  The shelf is now 47 books / 279 story pages / 47 PDFs.
- Website publication only. App-source repairs remain in the monorepo;
  installed apps receive them with a later native app release.

## 2026-10-18 — Printable books now include the story

- Every printable PDF on the shelf now has the words under each picture.
  Until today, 34 of the 43 PDFs printed the pictures and the questions page
  only, so a printed copy couldn't be read on its own. All 43 now carry every
  page's text.
- *Lionnaise and the Dragon:* the question at the end now matches the story
  ("Why did the dragon open the way across the bridge?") and explains the
  answer.

## 2026-10-18 - Complete ABC book, lagoon repair and stronger short reads

Published in `902f1005` (local implementation commit `5461f678`).

- The shelf reaches 43 books and 43 printable PDFs. Panda-Cake's complete
  A-Z book adds the first ABC group and filter, with an illustration on all
  26 pages. Twenty-one new pictures complete the gaps and replace three
  mismatched pages. The app retains all 26 source sentences unchanged.
- Cereal-Swimmer's Number-Line Lagoon completes the free Counting set after
  a full audit and six new pictures: exact bubbles/fish counts, visible
  number sequences, one backwards fish and seven of ten gate spaces.
- Four short reads now use more concrete dialogue and endings, written in
  the Spelling app first. Six end questions ask why/how, with explanations;
  seven affected books are re-imported from the app verbatim.
- The PDF builder now includes story text below artwork. Nine PDFs rebuilt;
  the complete ABC printable is 2.71 MB. Responsive art, sharing, offline
  manifest, social cards and next-book links include both new books.
- Alphabet imports require all 26 current app words and reviewed art hashes;
  rejection tests run in CI. No app builds or submissions. More Pro/Zoo
  releases and the other four ABC books wait for the 15 November review.

## 2026-10-18 — Two more counting stories (41 on the shelf)

- *Corgi-on-the-Cob's Ten-Frame Picnic* (ages 3–5): seeing groups on a
  ten-frame and making ten, as a gust scatters the picnic treats.
- *Honey-Beats and the Number Neighbours* (ages 4–6): the numbers before,
  after and between, up to twenty, on a moonlit stepping-stone path.
- Both from SnackPack 123 Counting, with a tap-to-answer question on every
  page. They were held back because their pictures didn't match the words; all
  twelve pages were redrawn first, and the app gets the same pictures in its
  next update.

## 2026-10-17 — Corrected pictures in five books

- **Ted-E-Bear and the Button Trail:** pages 2 to 6 are new. Ted now looks the
  same on every page, the bridge really has 5 planks against 7, page 5 shows
  the nine napkins and page 6 shows the picnic where Ted finds his button.
  The book also gets the tap-to-answer questions the other counting stories
  have.
- **Luckybug and the Market Morning Mix-Up:** Luckybug and Hen-Berry look the
  same on every page, and the eggs, flowers, jam jars and signs match the sums.
- **Biscuit-Bouncer and the Parcel Parade:** page 6 shows Biscuit-Bouncer
  again, not a different dog.
- **Baby Bulldogs at the Playground:** Luckybug is in the picture drawing the
  chalk line.
- **Fe-Line-Mignon's Moonlit Café:** Meow-inara carries the croissants, and
  the guests' tables really do join into one long curve with room for the
  kitten.
- The corrected pictures have new web addresses, so anyone who read these books
  before sees the new ones straight away, not a saved copy of the old ones.

## 2026-10-17 — Eight new books (39 on the shelf)

- **Three counting stories** from SnackPack 123 Counting, each with a
  tap-to-answer question on every page: *Panda-Cake's Market Basket* (counting
  and making ten, ages 3–4), *Sub-Zero and the Snowflake Post* (number order,
  ages 4–5) and *Luckybug's Pairing Parade* (odd and even numbers, ages 4–6).
- **Four number stories** from SnackPack Basic Math: *Ted-E-Bear and the
  Lantern That Needed a Half* (halves and doubles, Year 1), *Booklava and the
  Number That Lost Its Place* (place value, Year 2), *Pork-ulele and the
  Clockwork Concert* (telling the time, Year 2) and *Vincent Van Mouse and the
  Mural in Proportion* (ratio and scale, Year 6).
- **A read-aloud picture book**, *Ted-E-Bear and the Pocketful of Sounds* from
  SnackPack ABC: a nervous reader learns to begin with one small sound. Each
  page has a first sound to find and a line to say together. It starts a new
  "Read-aloud picture books" group on the shelf.
- All eight were held back until their pictures were fixed: missing pages
  drawn, characters kept the same from page to page, clocks set to the right
  time and every counted thing drawn the right number of times. 37 new
  pictures in all, and the same fixes reach the apps in their next updates.

## 2026-10-17 — The bookshelf and the header on a phone

- **The free books and games are near the top of the homepage.** On a phone they
  used to start about 16,500 px and 22,600 px down, behind the full list of
  apps; now the bookshelf comes straight after the welcome and the arcade
  after that. Desktop gets the same order.
- **The bookshelf fits a phone.** Two books a row, each card just the cover,
  title and stage, so the first books show on the first screen and the whole
  shelf is about a third as long (8,600 px instead of 26,800). The type and
  age filters sit on one scrolling line each; "Save the bookshelf for offline"
  moves to the end of the shelf. Phones also download smaller cover images.
- **Each book starts sooner.** A smaller title area, and a cover picture no
  taller than about two-fifths of the screen. Where the cover is only page 1
  again, it is left out on phones, so the story begins straight away.
- **A slimmer header everywhere on phones and tablets.** The menu used to wrap
  into a second row and stay pinned at about 155 px, a fifth of a phone screen
  on every page. It is now one pinned row of about 51 px: the SnackPack logo,
  then the links on a single line you can swipe sideways. Desktop is unchanged.
- Fix: the Animal Architects cover was stretched tall (355 × 600 for a 3:2
  picture) on every screen size. Covers too small to need a WebP copy now get
  the same sizing as the rest.

## 2026-10-16 — Animal Architects, the first animal fact book

- **Animal Architects: Built by Nature**, from SnackPack Zoo World: nine pages on
  how beavers, honeybees, weaverbirds, rabbits, octopuses, meerkats and ants
  build their homes, and the problem each home solves. Free, with Read to me,
  one-page mode, a printable PDF and a question at the end.
- Every picture is original SnackPack art. Most Zoo World books use stock
  wildlife photos, which this shelf does not republish, so six new pages were
  made for this book. The importer refuses any page that isn't recorded as
  original art.
- The facts are checked against the Smithsonian National Zoo, the US
  Geological Survey and the San Diego Zoo, linked at the end of the book.
- A new **Animal fact books** group and an **Animals** filter on the bookshelf.
  The pictures show at their full shape, uncropped.
- Fix: a book cover small enough to skip its WebP copy no longer leaves the
  bookshelf card pointing at a missing image.

## 2026-10-16 — Correct US grades on the number stories

- The four number stories gave the wrong US grade beside the UK year: they
  said Year 1 = Grade 1, but US grades run one year behind (Year 1 is
  Kindergarten, Year 2 is Grade 1, Year 3 is Grade 2, Year 4 is Grade 3).
  Fixed on each book's label, search description and schema.
- Fixed at the source too: the Basic Math app's book data had the same
  mistake (the app itself showed the right grade), and its content check now
  catches any mismatched pair, so a future import can't bring it back.

## 2026-10-16 — Richer book details for search engines (Phase C5)

- Each book page now tells search engines and assistants its age range, number
  of pages, language (British English), that it is an e-book with a printable
  PDF, and what it teaches: the subject, the phonics stage, Reading Trail step
  or UK school year, and the topic or sounds it covers. This helps match searches
  such as "decodable reader stage 2" or "Year 3 maths story".
- Generated from the shelf list, and checked in CI, so new books get it
  automatically. Nothing visible on the pages changes.

## 2026-10-16 — Read to me speed (Phase C4)

- A **Speed: slow / normal** button now sits beside every "Read to me" button.
  Slow (the default, as before) suits a child following each word; normal suits
  an adult reading along.
- One tap changes the speed for the whole book, and a page that is being read
  restarts at the new speed. The choice is remembered on that device, and
  nothing leaves the device.
- No service worker bump, so bookshelves that readers saved for offline stay
  saved.

## 2026-10-16 — Questions page in every printable book (Phase C3)

- Every "Print this book (PDF)" now ends with a **questions page**: the talk
  prompt for each page (or, in the number stories, the maths question with its
  choices), then the question to ask at the end of the book.
- All the answers sit together below a dotted line, so a printed copy can be
  folded to hide them and used as a quiz. The answers always stay on one page.
- The questions are taken from each book's web page when the PDF is built, so
  the printed copy can't drift from the online one. The PDFs grew by only a few
  KB each and still fit A4 and US Letter.

## 2026-10-15 — Bookshelf filters and "New" badges (Phase C2)

- The bookshelf can be filtered by **type** (Phonics, Stories, Maths) and by
  **age** (3–4, 5–6, 7–8, 9–10). Groups and stage shortcuts with nothing left
  in them hide themselves, a line says "Showing N of 29 books", and an empty
  combination offers a one-tap reset.
- Filters live in the address bar (for example `/read/?type=maths&age=7-8`),
  so a parent or teacher can share exactly the books that suit a child.
- Books added in the last 30 days carry a **New** badge, worked out from the
  reader's own date, so it never goes stale.
- Ages come from the apps where they record one (Basic Math, 1-2-3 Counting);
  phonics books follow the usual UK phonics timing. Without JavaScript the
  filters stay hidden and the full shelf shows.

## 2026-10-15 — Lighter pictures on phones, tablets and desktops (Phase C1)

- Every /read/ picture now comes in 480, 800 and 960 px WebP sizes as well as
  the original, and the browser picks the smallest one that is still sharp for
  the screen. The `sizes` hints match the layout as measured on a phone, a
  tablet and a desktop.
- Measured image data per visit: **−66%** on desktops and tablets, **−26%** on
  2× phones, **−10%** on 2.6× phones (−30% on the landscape books). 3× iPhones
  are unchanged, because they genuinely need the full resolution.
- "Save the bookshelf for offline" still saves only the originals (22.8 MB).
  The service worker (`snackpack-arcade-v23`) now shows the saved original when
  an offline page asks for a smaller size, which was tested by saving, going
  offline and opening a book.
- CI checks every book page offers the sizes (`build-read-responsive.mjs --check`).

## 2026-10-15 — Short reads: 12 new four-page stories (Phase B2)

- A new **Short reads** group: twelve free illustrated stories from SnackPack
  Sentences & Spelling, each with a talk prompt on every page and a question at
  the end. Friendship and kindness (Baby Bulldogs at the Playground,
  Fe-Line-Mignon's Moonlit Café, Octo-Pop's Ocean Adventure, Hen-Berry's
  Helping Day, Ham-and-Cheese's Big Maze), adventures and mysteries
  (Stripe-Scout's Trail Clues, Lionnaise and the Dragon, Polly Roger's Pirate
  Cove, Foxy-Lox's Mystery Trail), and nature and the night sky (Nutmeg's Garden
  Morning, Captain Beakon's Star Watch, Nutmeg's Four Seasons). The shelf is
  now 29 books.
- Chosen from all 60 free short reads after reading every one and checking the
  art. Science books with factual errors, and books whose characters change
  design mid-book, were left out (details in `READ-PLAN-2026-10.md`). Five more
  are approved and held until the 15 November re-measure.
- The printable-readers guide's title and heading now count only the phonics
  books (12), which is what "decodable readers ... for early phonics practice"
  claims. The descriptions count every early reader (29).
- Fix: long hyphenated names (Fe-Line-Mignon, Ham-and-Cheese) no longer
  overflow their bookshelf cards.

## 2026-10-15 — /read/ content review fixes (Phase A)

- **Ted-E-Bear's Short-Vowel Kit now matches the app.** Its web text had been
  hand-imported in August, before the app rewrote it, and it had drifted on all
  five pages to include words a short-vowel reader cannot decode yet (props,
  clips, grins, snug). It is now generated from the app by
  `import-reading-trail-book.mjs`, as is Hen-Berry's Digraph Dash, so neither
  can drift again. All 13 phonics books were re-checked against the app: every
  page matches.
- **End-of-book questions on every decodable.** Nan and Pip, Ten Red Hens, The
  Cat and the Rat, Bug in a Cup and Dog in the Fog each end with a question and
  a sound-it-out answer, like Pip Sits. The "For grown-ups" notes are kept below.
- **Real image descriptions.** The 38 pictures in those five books had their
  sentence as alt text, so screen readers heard each line twice. Every one now
  describes what the picture shows. On Reading Trail books the title picture
  repeats page 1, so it is now marked decorative.
- **The printable-readers guide is current.** Its title, heading, description
  and schema now say 17, and are kept in step with the shelf by
  `build-read-shelf.mjs`. The original eight cards are unchanged; a generated
  "More on the shelf" grid adds the Reading Trail, the number stories and the
  sound cards.

## 2026-10-15 — CI guards the bookshelf; World Cup automation off

- `site-check.yml` now runs `build-read-shelf.mjs --check`, so a book added or
  reordered by hand (which would silently break the hub groups, the "Next story"
  chain, the ItemList schema, the homepage section or the offline manifest)
  fails CI instead of shipping.
- The `Update World Cup data` workflow is disabled (by Mark). It had kept
  running several times a day since the tournament ended on 2026-07-19.

## 2026-10-15 — Housekeeping: Brain Games count, docs, archive

- **Brain Games Vol 1 now says 24 games everywhere, as the app does.** On
  2026-10-08 the site was cut to "17" when seven games were briefly removed from
  the app. The app restored all 24 the same day (Solitaire, FreeCell, Hearts,
  Spades, Gin Rummy, Euchre and Pinball came back), but the site was never
  updated. Fixed at the source (`data/game-counts.json`) plus the hand-written
  lineups on `/apps/`, the Brain Games page and `llms.txt`.
  `build-game-counts.mjs --check` is green again.
- **The `/read/` plan was rewritten as a short current plan.** The day's build
  log moved to `docs/archive/`. Archived as finished or obsolete: the August
  `/read/` expansion plan, the App 7 launch checklist and the World Cup data
  automation notes.
- **Outreach drafts in `LINK-BUILDING-PLAN.md` were corrected before anyone
  posts them.** The shelf is 17 books, not 8. The FreeCell pool is 1,991
  solver-verified deals, not 73 (re-verified today: 1,991 solved, 0
  unsolvable). "Nothing tracked" is now "no cookies (just an anonymous page
  count)", because the site does use Cloudflare's cookie-free analytics.
- `scripts/README.md` documents the new `/read/` scripts.
- **Site checks green again.** The six arcade-hub visual baselines had been
  stale since 2026-10-12, when the hub gained the intended "New to Last Bastion?
  See the modes and controls" link. They were refreshed from CI's own Linux
  renders, following the procedure in `scripts/README.md`: the artifact commit
  matches `main`, and the images were inspected. The only content change is that
  link plus the Brain Games count.

## 2026-10-15 — Number stories shelf (`d5e522ef`)

- Four free illustrated maths stories from SnackPack Basic Math, one per school
  year: **Luckybug** (Year 1, adding and subtracting to 20), **Biscuit-Bouncer**
  (Year 2, adding, subtracting, measuring and sharing), **Hop-Tart** (Year 3,
  times tables and remainders) and **Centi-Peed** (Year 4, negative numbers).
  Together with Ted-E-Bear's Button Trail they form a new "Number stories"
  group. The shelf is now 17 books.
- A "Try it" question on every page. Tap an answer: a wrong one invites another
  go, the right one opens the explanation. With JavaScript off, or printed, the
  choices are a plain list with "Show the answer". Read to me also reads the
  question.
- All nine free Basic Math books were read in full and every picture checked.
  Five were **held back** for fixes in the app: Pork-ulele (page 1's clock shows
  the wrong time), Wise Owl (a mis-worded question and a muddled explanation of
  primes), Ted-E-Bear's Lantern and Booklava (characters change design
  mid-book) and Vincent Van Mouse (3 pages without art).
- Verified in Playwright on a phone, a tablet and desktop, with JavaScript on
  and off. All pages, PDFs and share cards confirmed live. Submitted to Google,
  Bing and IndexNow.

## 2026-10-15 — Reading aids (`ea6efe03`)

- **Read to me** on every book page: the browser's own voice (British English
  where available, a little slower) reads the page aloud and lights up each
  word as it is spoken.
- **One page at a time**: a full-screen picture-book mode with Back/Next, arrow
  keys, swipe and Esc, full screen on phones and tablets.
- **Stage shortcuts** at the top of the bookshelf.
- **Save the bookshelf for offline**: one button stores every book page and
  picture (about 11 MB; PDFs excluded) so the shelf opens with no signal. The
  status is read from the device's actual cache, never a remembered flag.
- Service worker cache bumped (`snackpack-arcade-v22`).
- Verified end to end on the live site: saved the shelf, went offline and
  opened a book with its art and reading tools. Read to me was tested with a
  stand-in speech engine, because test browsers have no voices. Not yet heard
  on a real device.

## 2026-10-15 — Sharing (`41d0adfa`)

- **"Share this book"** beside "Begin the story" and again at the end of every
  book. It opens the phone's share sheet, or copies the link on desktop, and
  always shares the clean book address.
- A **1200×630 share card** for every book, so chat previews show the whole
  cover with the title (58–94 KB each). The portrait covers used to be cropped.
- The bookshelf's share image went from a 1.3 MB PNG to a 126 KB JPEG.
- Bookshelf search title is now "Free Decodable Readers & Printable Phonics
  Books", with a matching description.
- The homepage storybooks section now shows six real free books from the shelf,
  instead of covers that linked to app pages.

## 2026-10-15 — Reading Trail complete (`0995cf92`)

- Reading Trail steps 3–6 published free, as approved by Mark: **Stripe-Scout's
  Blend Bridge** (blends), **Sub-Zero's Magic-E Lantern** (magic e),
  **Meow-inara's Vowel-Team Duet** (vowel teams) and **Quill-Berry's Ending
  Clues** (word endings). The path now runs unbroken from s a t p i n to word
  endings.
- Practice words are highlighted by each book's spelling pattern. Alt text
  describes the actual pictures.
- Phonics sound cards grew to eight sheets.

## 2026-10-15 — Sound cards (`9ee34645`)

- **`/read/sound-cards/`**: printable sound, word and tricky-word cards for each
  stage, exactly one A4 or Letter page per stage, black on white in every
  theme. Linked from the bookshelf and the printable-readers guide.

## 2026-10-15 — Digraph Dash (`6afc6d9c`)

- **Hen-Berry's Digraph Dash** (sh, ch, th, wh), the first step after Stage 3.
  It is free in SnackPack Sentences & Spelling, and all five pages are
  illustrated.

## 2026-10-15 — Reading path (`7d2942da`)

- The bookshelf is ordered as a reading path: Stage 1, then 2, then 3, then
  further stories.
- Every book ends with a link to the next one.
- `ItemList` structured data lists the books for search engines and assistants.
- Breadcrumb structured data was added to the Earth Science and Space Math app
  pages.
- The shelf is generated from one list (`scripts/build-read-shelf.mjs`), so new
  books slot in without hand edits.


## 20 October 2026 - Reads discovery and two reviewed books

The 54-book / 307-page shelf adds Pork-ulele's Picnic Song and Captain Beakon's Air Show, with 54 PDFs totalling 379 printed pages. Saved-book card status and a device-only filter use actual cache completeness; phonics preparation/claims, distinct next choices and a six-group homepage improve discovery. Seven candidate pictures retained; one canonical-character correction delivered app-first. Full source, browser, PDF and publication evidence: [delivery record](archive/READS-DISCOVERY-DELIVERY-2026-10-20.md). App source corrections do not establish a native/store release. The 15 November decision gate is unchanged.
