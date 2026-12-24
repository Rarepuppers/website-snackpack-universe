# More games plan · 24 December 2026

Finished and archived on 24 December. Open work is in the [arcade plan](../../ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md).

Mark asked for a detailed plan for the 24 games picked from [My Game Closet's list](https://mygamecloset.com/): 2 new games, 13 modes and 9 for later. We build traditional rules with our own code, art and words. On 24 December he approved building and publishing all of it, so the waiting steps below no longer apply.

## Where we are

| Group | Games | Status |
| --- | --- | --- |
| New | President, Canasta | Built, website only |
| Modes | 13 of their games, which became 11 pieces of work for us | Built |
| Later | Oh Hell, Whist, Scorpion, Idiot, Cryptogram, Rummy, Pinochle, Go, Koi-Koi | Built |

**Changed while building.** Tic-Tac-Toe has no best of five. In Sea Battle you tap to move a ship instead of dragging it. Canasta was built without waiting for the President check.

Koi-Koi copies the rules and art of the hidden Volume 3 game. Its rules checks and the website's browser checks passed. The app's own playtest still has open items (relaunch, mute, unlock and reset on a phone), so the app version stays hidden.

**Not done.** No one has tried these games on a physical phone. Browser checks used phone-sized screens. Read starts, finishes and repeat play from 7 January 2027, using the check in step 3.

## Order

Size compares the work with President: **S** is less, **M** is about the same, **L** is more, **XL** is much more.

| Step | Build | Size | Why here |
| --- | --- | --- | --- |
| 1 | Tic-Tac-Toe, Fives and Threes, Russian Solitaire | S each | Most reuse. Tic-Tac-Toe and Dominoes are names people already know |
| 2 | Sea Battle | M | The two-player game people expect when they see Battleships |
| 3 | **Check President** after two full weeks | | Decides Canasta |
| 4 | Canasta, then Hand and Foot | XL, then M | One engine serves both |
| 5 | House rules for Crazy Eights, Colour Code, Escoba | S, S, M | Freshen games that already have players |
| 6 | Oh Hell, then Whist | M, S | Both can share the Hearts and Spades table |
| 7 | Scorpion, Idiot, Oware, Spit, Count the Hand | S to M | Pick by how their parent games are doing |
| 8 | Cryptogram, basic Rummy, Pinochle, Go | M to XL | Need new content or a strong computer player |
| On hold | Koi-Koi (Hanafuda) | | Built already. Waits for its playtest |

Build one step at a time. Stop after any step whose games find no players.

**Check for step 3.** Compare President with Sevens and Durak over the same two weeks: starts, share of rounds finished and repeat play. Go ahead with Canasta if President beats both on starts and matches them on finishes. Search Console should also show President with some impressions. If the numbers are too small to tell, wait two more weeks.

## Rules for every game

- **A mode or a page?** A mode lives in its parent game and does not raise our game count. If people search for it by name (Tic-Tac-Toe, Fives and Threes, Russian Solitaire, Sea Battle, Hand and Foot), it also gets its own address, title and tips, as in `scripts/classic-pages.cjs`.
- **Where the code goes.** Dominoes, Mancala, Crazy Eights, Speed, Yukon, Cribbage, Ultimate Tic-Tac-Toe and Battleships take their rules from the Brain Games apps. Changing those rules changes the apps' next update too, so each mode below starts website only, in its own file beside the parent. Move it into the app only after it earns a place.
- **Phone first.** Everything fits at 320 px with no sideways scrolling. Buttons are at least 44 px high. Cards the player must tap are at least 32 px on their short side.
- **Same look.** Slim title bar, one row of controls, pieces that glide, no motion when the player has asked for less. Use the shared deck, felt and court cards.
- **Saves.** Every mode saves to its own key and never touches the parent game's save.
- **Names.** Use traditional names. Avoid Battleship, Mastermind, Uno and other brand names in titles, addresses and artwork.
- **Finished means:** rules tests for each special case, 100 or more full computer games without a stall or lost card, a full game through the page's own buttons, reload and resume, layout at 320, 390 and 1280 px, a finished [scorecard](../../play/NEW-GAME-SCORECARD.md), release notes and a live check.

## New games

### President · done

Four players. One round, five rounds with card swaps, or Daifugo rules. [Play](../../play/brain-games/president/) · [Scorecard](../../play/brain-games/president/SCORECARD.md)

If it does well: add a harder computer player, then a joker option.

### Canasta · step 4 · XL

- **Version:** two players against the computer first. It is the easiest to read on a phone. Four players in partnerships comes second.
- **Rules:** two decks and four jokers, 108 cards. Fifteen cards each. Draw two, discard one. Jokers and twos are wild. Melds need three or more of a rank with at least two natural cards and no more than three wild cards. Seven or more make a canasta: 500 natural, 300 mixed. Red threes score 100 each and 800 for all four, and are replaced at once. Black threes block the pile. A wild discard freezes it. The first meld needs 50, 90 or 120 points depending on score, or 15 when behind zero. Going out needs two canastas and scores 100.
- **Length:** one deal, first to 3,000 or first to 5,000. Start with one deal.
- **Reuse:** the meld finder and scoring layout from Rummy 500, and the deck and table from the web games. The pile, wild card and first meld rules are new.
- **Phone:** group the hand by rank, so fifteen cards become about eight stacks with a count. Show melds as small tiles with rank, count and wild dots. A line above the hand shows progress to the first meld, such as "35 of 50".
- **Computer:** casual and standard. It keeps pairs, avoids feeding the pile, freezes it when behind and goes out when the count favours it.
- **Special cases to test:** a frozen pile needs a natural pair, no last card discarded without the right canastas, stock running out, a red three as the last draw, and first meld totals that count only cards laid down this turn.
- **Risk:** the rules are long. Ship a short first-game guide and explain every refused move in one line.

## Modes

### Tic-Tac-Toe, in Ultimate Tic-Tac-Toe · step 1 · S

- **Rules:** three in a row on one 3 × 3 board. Play the computer or a friend on one device. The first move alternates. Best of five is optional.
- **Reuse:** the win check, marks and two-player flow.
- **Computer:** easy makes mistakes, hard never loses. Say so, since a perfect game is a draw.
- **Test:** the hard level never loses from either side, across every possible game.

### Fives and Threes, in Dominoes · step 1 · S

- **Rules:** after each play add the two open ends, counting both halves of a double. Score a point for every five and every three that divides the total, so 15 scores eight. First to exactly 61. Add All Fives as a second option: score the total itself when it divides by five, first to 100.
- **Reuse:** the Dominoes engine, tiles and draw rules. Add scoring for each play and a new match target.
- **Phone:** show the open total beside the chain and a short "+8" after a scoring play.
- **Computer:** prefers scoring plays, then plays that leave the rival a poor total.
- **Test:** a score table for every total, the first tile being a double, and scores that would pass 61.

### Russian Solitaire, in Yukon · step 1 · S

- **Rules:** the Yukon deal and moves, but columns build down in the same suit. Only kings fill empty columns.
- **Reuse:** the Yukon deal, table, hint, undo and results. One placement rule changes.
- **Watch:** it is much harder to win. Say so on the picker. Promise a solvable deal only if a solver has checked it.
- **Test:** hints and "No moves left" follow the new rule. Results are kept apart from Yukon.

### Sea Battle, in Battleships · step 2 · M

- **Today:** ours is a one-player logic puzzle using row and column clues. The version most people know is missing.
- **Rules:** a 10 × 10 grid each and ships of 5, 4, 3, 3 and 2. Take turns firing. A hit does not earn another shot. Sink all five first. Offer an 8 × 8 quick game.
- **Reuse:** the ship art, water tiles and grid drawing. Placing ships, turns and the computer are new.
- **Phone:** show one large grid at a time with a small view of the other. Tap a cell, then Fire. Drag ships or tap to turn them, plus a Shuffle button.
- **Computer:** easy fires at random. Standard searches a checkerboard and follows up hits. Hard weighs where the remaining ships could still fit.
- **Test:** the computer only uses what it has seen, ships never overlap, and a sunk ship is announced once.
- **Name:** Sea Battle, not Battleship.

### House rules, in Crazy Eights · step 5 · S

Covers two of their games, **Switch** and **Dirty Sevens**, with three presets.

- **Classic:** as now.
- **Switch:** a two makes the next player draw two, an eight skips them, a jack reverses play and an ace calls the suit.
- **Dirty Sevens:** sevens stack. Each adds two cards to the penalty until someone cannot answer. A jack calls the suit and a three plays again.
- **Reuse:** the table, players and suit picker. Add pending draws, direction and an effect for each rank.
- **Phone:** show the direction and pending cards above the pile.
- **Test:** two-player reverse, a penalty with an empty stock, and going out on an action card.

### Colour Code, in Bulls and Cows · step 5 · S

Covers two of their games, **Hue Hunt** and **Rival Rows**.

- **Rules:** find four colours from six, with repeats allowed, in ten guesses. A solid dot is the right colour in the right place. A ring is the right colour elsewhere. Options: no repeats, or five colours from eight.
- **Second mode:** race the computer. You each crack the other's code in alternate turns.
- **Reuse:** guess history and saved games. Scoring must handle repeats, which today's version never sees.
- **Phone:** give every colour its own shape, so colour is never the only clue.
- **Computer:** keeps the codes that still fit every clue and guesses from those.
- **Test:** scoring for repeated colours in the code, the guess and both.

### Escoba, in Scopa · step 5 · M

- **Rules:** a 40-card deck, three cards each and four on the table. Capture cards that add up to exactly 15 with the card you play. Clearing the table is an escoba. Score escobas, most cards, most diamonds, the seven of diamonds and most sevens. First to 21, or one deal.
- **Reuse:** the Scopa deck, values, table and score sheet. The capture finder needs a new target and the scoring list changes.
- **Phone:** highlight every way to make 15, as Scopa does for sums.
- **Test:** the opening table already adding to 15 or 30, leftovers going to the last capturer, and tied categories.

### Hand and Foot, after Canasta · step 4 · M

- **Rules:** each player has two hands of eleven, the hand and then the foot. Draw two, discard one. Going out needs a set number of canastas. Start with two players, three natural or mixed books to go out, and one deal.
- **Reuse:** nearly all of Canasta. Add the second hand, more decks and its own targets.
- **Phone:** show the foot as one face-down stack until it is picked up.
- **Rules vary a lot.** Pick one common set, write it on the page and offer no switches at first.

### Oware, in Mancala · step 7 · M

- **Rules:** six pits a side and four seeds in each, with no store to sow into. Sow around the board, skipping the starting pit. Landing in a rival pit to make two or three captures it, and the same for the pits just before it. You must leave the rival a move when you can. A move that would take everything captures nothing. First to 25.
- **Reuse:** the board, stones and preview then confirm. The rules and computer are different.
- **Test:** sowing twelve or more seeds, feeding an empty side, capturing everything, and repeating positions.

### Spit, in Speed · step 7 · M

- **Rules:** each player builds five small piles and plays onto two centre piles, one rank up or down. When both are stuck, turn a new card each. Whoever clears first takes the smaller centre pile. The game ends when one player has no cards left.
- **Reuse:** the live timing, pause and centre piles from Speed.
- **Watch:** it is fast and fiddly on a phone. Build it only if Speed is being replayed. Include a relaxed pace.
- **Test:** pausing when the tab is hidden, both players playing the same pile, and rounds that end with very few cards.

### Count the Hand, in Cribbage · step 7 · S

- **Rules:** see four cards and the starter, then enter the score. Ten hands a round. Show each fifteen, pair, run, flush and nob after every answer.
- **Reuse:** the scoring from Cribbage. The new part is explaining each point and a number pad.
- **Best use:** a Practice button inside Cribbage, not a separate tile.
- **Test:** compare every explanation with the real score over thousands of hands, including 29 and 0.

## Later

| Game | Version to build | What we can reuse | Main work | Size | Build it when |
| --- | --- | --- | --- | --- | --- |
| Oh Hell | Four players. Hands go from seven cards down to one and back up. Bid the exact number of tricks. The dealer cannot make the bids add up. Ten points plus tricks for an exact bid | The Hearts and Spades table and card movement | A computer that bids well and then plays to hit its bid | M | First of this group, if Hearts and Spades keep their players |
| Whist | Four players in partnerships. The last card dealt sets trumps. A point for each trick over six, first to five | Nearly all of Spades without bidding | Trump choice and sensible partner play | S | Straight after Oh Hell |
| Scorpion Solitaire | Seven columns of seven, with three cards held back. Move any face-up card and everything on it. Build down in suit from king to ace | The Yukon table and moves | A new deal, the reserve, removing full suits and checked deals | S | If Russian Solitaire is played |
| Idiot | Three cards hidden, three shown and three in hand. Match or beat the pile. Twos reset it, tens and four of a kind clear it | President's table, sets and computer players | Three stages of cards and picking up a large pile on a phone | M | If President finds players |
| Cryptogram | One coded quote at a time, three lengths, letter hints | The on-screen keyboard and daily puzzle dates | 150 or more quotes that are out of copyright, each with a checked source | M | When someone can check the quotes |
| Rummy | Two to four players, seven or ten cards, lay sets and runs, first to 100 | Gin Rummy and Rummy 500 | Mostly telling it apart from the two we have | M | If Rummy 500 keeps growing |
| Pinochle | Four players in partnerships, 48 cards, one round of bidding, meld and then tricks | The Euchre and Spades tables | Meld scoring, bidding and strict follow rules | L | After Oh Hell and Whist show demand |
| Go | A 9 × 9 board first, then 13 × 13. Area scoring | The Five in a Row board | A computer worth playing. It needs its own background worker and careful end-of-game scoring | XL | Last. A weak computer would let the game down |
| Koi-Koi | Already built for Brain Games Vol 3 and hidden | The finished app game | Pass its playtest, then make the website copy | S | After the playtest passes |

## Skipped

Casino and betting games, party games that need a group, their own inventions and versions of modern branded games.

## Second round

Mark asked for the remaining traditional games on 24 December. 53 pages were built: 47 games and six modes, listed in the [release notes](../RELEASE-NOTES.md). Not built: Carrom, Swoop, Double Solitaire and group activities such as Spoons and Rock Paper Scissors. 15 Puzzle, Aces Up, Briscola, Fox and Geese, Pig and Word Ladder were built by Codex and went live in the same release.
