# Forty Thieves Solitaire · website only

22 December 2026 · Traditional game name identified in the [My Game Closet catalogue](https://mygamecloset.com/sitemap.xml). Other browser editions exist. No independent search volume measured. Original SnackPack rules implementation and artwork.

Two shared decks, classic face options and an emerald felt table. The single pass and exposed cards distinguish this from Canfield. Test a constructed opening through all 104 placements, plus stock and undo on a random deal.

The browser shell runs locally without accounts, ads or a server opponent. Reuse its saves, keyboard controls and analytics. No daily schedule or app placement. The 144px tile uses our game pieces. No separate social illustration.

Run `node tests/arcade/web-tables-two.cjs` for the game and `node tests/arcade/unified.cjs` for discovery. Review starts, completions and repeat play after two complete weeks on the website.

## Rules

Build eight foundations from ace to king, two for each suit. Select the exposed card of a column or the waste, then a glowing destination. Stack one card at a time in descending order of the same suit. Any exposed card can fill an empty space. Draw one card at a time from the stock. There is no second pass. Use Hint for a possible placement or Undo to try another route. Some random deals cannot be won.
