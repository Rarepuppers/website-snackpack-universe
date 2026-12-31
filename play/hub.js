(function () {
  "use strict";

  // Anonymous hub tile counts. See game-events.js and /privacy/arcade/.
  var events = document.createElement("script");
  events.src = "/play/game-events.js";
  events.async = true;
  document.head.appendChild(events);

  var grid = document.querySelector("#games .game-grid");
  if (!grid) return;

  var categories = {
    cards: ["solitaire", "spider-solitaire", "freecell", "tripeaks", "pyramid", "golf-solitaire", "thirteen", "big-two", "hearts", "spades", "rummy-500"],
    puzzles: ["math-cages", "target-numbers", "memory-lights", "dice-lanes", "train-tracks", "domino-pairs", "sokoban", "chess-puzzles", "math-facts", "atlas-quest", "sudoku", "killer-sudoku", "minesweeper", "kakuro", "picross", "water-sort", "2048", "cascade", "block-puzzle", "memory-match"],
    word: ["word-grid", "word-tiles", "word-groups", "honeycomb", "word-squares", "snackwords", "crossword", "word-search", "typing"],
    board: ["tile-rummy", "word-tiles", "walls", "carrom", "fives-and-threes", "mahjong", "checkers", "chess", "connect-4", "reversi", "snakes-and-ladders", "five-dice", "backgammon"],
    arcade: ["snack-stacker", "peg-pop-pinball", "lilyhook-bay", "pinball", "table-tennis", "asteroid-destroyer", "brick-breaker", "flappy-snacky", "snacky-worm"],
    soccer: ["kickabout", "flag-frenzy", "soccer-trivia-sprint", "keepy-uppy", "target-shooting-arena", "free-kick-curl", "crossbar-challenge", "goalkeeper-hero", "penalty-shootout", "dribble-rush", "header-hero"],
    together: ["connect-4", "checkers", "reversi", "table-tennis", "backgammon", "snakes-and-ladders", "five-dice", "thirteen"],
    daily: ["word-grid", "math-cages", "target-numbers", "memory-lights", "dice-lanes", "tile-rummy", "word-tiles", "walls", "carrom", "fives-and-threes", "word-ladder", "cryptogram", "star-battle", "tents", "hashi", "akari", "binairo", "shikaku", "skyline", "magic-square", "fifteen-puzzle", "peg-solitaire", "train-tracks", "word-groups", "domino-pairs", "honeycomb", "word-squares", "pinball", "snackwords", "sudoku", "killer-sudoku", "sokoban", "chess-puzzles", "typing", "math-facts", "word-search", "freecell", "mahjong", "pyramid", "tripeaks", "solitaire", "golf-solitaire", "memory-match", "thirteen", "five-dice", "hearts", "spades", "rummy-500", "big-two", "backgammon", "minesweeper", "water-sort", "block-puzzle", "flag-frenzy", "crossword", "kakuro", "picross"]
  };
  // Featured leads with what people actually play. Thirteen and 2048 are the
  // two games found from search (Search Console 22 Oct – 19 Nov: 139 and 9
  // clicks); Connect 4 and Snacky Worm are what classes open (GoatCounter: 75%
  // and 73% of starts from the Honduran school); Hearts replaced Pinball on
  // 26 Nov under plan rule R1 (10 starts from outside Honduras against
  // Pinball's 7 in total, 6–26 Nov). Solitaire's Cloudflare views were a bot.
  var featuredFirst = ["thirteen", "2048", "connect-4", "snacky-worm", "hearts"];
  function featuredRank(record) { var i = featuredFirst.indexOf(record.slug); return i < 0 ? featuredFirst.length : i; }
  // The December 2026 traditional games, by shelf.
  var classicCards = ["hong-kong-mahjong","riichi-mahjong","skat","sheepshead","sueca","tarneeb","pitch","forty-fives","king","minibridge","getaway","dou-dizhu","go-fish","old-maid","cheat","pishti","thirty-one","six-card-golf","kings-in-the-corners","spite-and-malice","slapjack","egyptian-rat-slap","war"];
  var classicPatience = ["eight-off","seahaven-towers","bakers-dozen","beleaguered-castle","la-belle-lucie","crescent","black-hole","elevens","monte-carlo","addiction","clock-solitaire","poker-squares"];
  var classicBoards = ["xiangqi","hnefatafl","surakarta","bagh-chal","senet","tock","nim","liars-dice","bunco","ship-captain-crew","bingo"];
  var classics = classicCards.concat(classicPatience, classicBoards, ["hangman"]);
  var recentAdded = ["snack-stacker", "hand-and-foot", "oware", "great-oak-timeline", "snack-quiz-live", "spin-and-solve", "forbidden-words", "who-said-that", "caption-chaos", "secret-celebrity", "double-trouble", "trivia-treasure-trail", "midnight-missions", "would-you-rather", "most-likely-to", "two-truths-and-a-fib", "snack-charades", "quick-draw-duel", "sound-detective", "contract-bridge", "five-hundred", "shanghai-rummy", "double-solitaire", "spoons", "guandan", "pusoy", "trash", "yaniv", "casino", "four-hundred", "left-right-centre-dice", "snackpack-road-trip", "kitchen-rush", "pantry-heist", "island-rescue", "tabletop-tanks", "marble-mayhem", "ice-cream-empire", "snackpack-escape-room","doodle-dash", "scribble-relay", "whats-on-my-head", "mystery-faces", "snack-impostor", "undercover-tourist", "moonlight-village", "bluff-dictionary", "secret-signals", "perfect-guess", "spectrum-social", "survey-showdown", "fishbowl", "alphabet-panic", "pass-the-potato", "colour-code", "word-chain", "hot-or-cold-words", "globe-detective", "tile-scramble", "hidden-armies", "rotating-marbles", "stained-glass", "mosaic-workshop", "four-seasons", "secret-mansion", "tabletop-mini-golf"].concat(["word-grid", "math-cages", "target-numbers", "memory-lights", "dice-lanes", "tile-rummy", "word-tiles", "walls", "carrom", "fives-and-threes", "train-tracks", "word-groups", "domino-pairs", "honeycomb", "word-squares"].concat(classics, ["peg-pop-pinball","briscola","fifteen-puzzle","fox-and-geese","word-ladder","aces-up","pig", "koi-koi", "canasta", "go", "cryptogram", "rummy", "pinochle", "oh-hell", "whist", "idiot", "scorpion-solitaire", "president", "lilyhook-bay", "sevens","durak","royal-game-of-ur","forty-thieves","scopa","bulls-and-cows","canfield","mexican-train","hex","shut-the-box","farkle","yukon-solitaire","cribbage","ultimate-tic-tac-toe","chinese-checkers","ludo","speed","euchre","battleships","bubble-shooter","math-facts", "typing", "big-two", "chess", "killer-sudoku", "brick-breaker", "block-puzzle", "rummy-500", "backgammon", "hearts", "spades", "five-dice", "water-sort", "spider-solitaire", "tripeaks", "pyramid", "snackwords", "flag-frenzy", "dribble-rush", "header-hero"]));
  var library = window.arcadeLibrary;
  var extras = new Map();
  var aliases = { briscola:"italian trick taking trumps", "fifteen-puzzle":"15 puzzle sliding numbers tiles slider", "fox-and-geese":"fox geese hunt trap chase", "word-ladder":"doublets word chain letter puzzle", "aces-up":"patience solitaire four aces", pig:"dice race to 100 push your luck", "xiangqi":"chinese chess", "hong-kong-mahjong":"mahjong sichuan four player", "riichi-mahjong":"japanese mahjong", "king":"rifki barbu", "pishti":"pisti pishti", "thirty-one":"scat blitz 31", "cheat":"i doubt it bluff bs", "minibridge":"bridge", "getaway":"bhabhi thulla", "dou-dizhu":"fight the landlord", "egyptian-rat-slap":"ers slap", "slapjack":"snap", "war":"battle beggar my neighbour", "beleaguered-castle":"citadel patience", "addiction":"gaps montana patience", "elevens":"tens thirteens", "hnefatafl":"viking chess tafl tablut brandubh", "bagh-chal":"tigers and goats", "tock":"pachisi marbles", "liars-dice":"perudo dudo bluff", "hangman":"word guess balloons", "skat":"german cards", "sheepshead":"schafkopf", "pitch":"high low jack game", "forty-fives":"45 irish", "six-card-golf":"golf cards", "spite-and-malice":"cat and mouse", "monte-carlo":"weddings patience", "crescent":"patience", "la-belle-lucie":"patience fan", "whist":"trick partner trump german whist", "senet":"egypt egyptian", "bunco":"bunko", "koi-koi":"hanafuda flower cards japanese koi", canasta:"hand and foot samba meld", rummy:"rummi sets runs meld", pinochle:"penuchle bezique bid", cryptogram:"code cipher quote word decode cryptoquote", go:"baduk weiqi stones territory", "oh-hell":"nomination whist contract trick bidding blackout", idiot:"palace shed castle", "scorpion-solitaire":"scorpion patience", mancala:"oware awale hus", speed:"spit", cribbage:"count the hand practice", "ultimate-tic-tac-toe":"tic tac toe noughts and crosses", dominoes:"fives and threes all fives muggins", "yukon-solitaire":"russian solitaire", battleships:"sea battle", "crazy-eights":"switch dirty sevens two four jacks", president:"daifugo daihinmin scum capitalism climbing", sevens:"fan tan parliament seven domino cards", durak:"fool russian attack defend trump", "royal-game-of-ur":"ur ancient mesopotamia dice race rosette", "forty-thieves":"40 thieves patience napoleon", scopa:"escoba fifteen italian cards settebello primiera", "bulls-and-cows":"colour code color bulls cows codebreaker number logic digits", canfield:"demon patience solitaire", hex:"connection strategy board", "mexican-train":"mexican train dominoes dominos", thirteen:"tien len tiến lên", solitaire:"klondike patience", "connect-4":"connect four four in a row", reversi:"othello", "five-dice":"yahtzee", picross:"nonograms" };
  categories.brain = [];
  categories.cards.push.apply(categories.cards, classicCards.concat(classicPatience));
  categories.board.push.apply(categories.board, classicBoards);
  categories.word.push("hangman","word-ladder");
  categories.cards.push("briscola","aces-up");
  categories.puzzles.push("fifteen-puzzle");
  categories.board.push("fox-and-geese","pig");
  categories.puzzles.push("elevens","poker-squares","addiction");
  categories.cards.push("koi-koi","canasta","rummy","pinochle","oh-hell","whist","idiot","scorpion-solitaire","president","sevens","durak","canfield","forty-thieves","scopa");
  categories.puzzles.push("bulls-and-cows");
  categories.board.push("royal-game-of-ur","hex","mexican-train");
  categories.together.push("fox-and-geese","pig","hex","royal-game-of-ur","xiangqi","hnefatafl","surakarta","bagh-chal","senet","nim");
  categories.strategy = ["tile-rummy", "word-tiles", "walls", "carrom", "fives-and-threes", "fox-and-geese","briscola","pig","aces-up","xiangqi","hnefatafl","surakarta","bagh-chal","nim","riichi-mahjong","hong-kong-mahjong","skat","sheepshead","sueca","tarneeb","minibridge","dou-dizhu","spite-and-malice","go","canasta","pinochle","oh-hell","whist","president","sevens","durak","royal-game-of-ur","forty-thieves","scopa","hex","mexican-train","canfield","last-bastion","chess","chess-puzzles","checkers","reversi","backgammon","connect-4","thirteen","big-two","spades","hearts"];
  var localTables = ["fox-and-geese","pig","xiangqi","hnefatafl","surakarta","bagh-chal","senet","nim","go","mancala","dots-and-boxes","gomoku","morris","ludo","farkle","ultimate-tic-tac-toe","chinese-checkers"];
  var cpuTables = localTables.concat(classicCards, classicBoards, ["fox-and-geese","briscola","pig","koi-koi","canasta","rummy","pinochle","oh-hell","whist","idiot","president","sevens","durak","royal-game-of-ur","scopa","hex","mexican-train","crazy-eights","dominoes","gin-rummy","speed","euchre","cribbage"]);
  (window.arcadeGames || []).forEach(function (g) {
    if (extras.has(g.id)) return;
    extras.set(g.id,g);
    categories.brain.push(g.id);
    var category = g.category === "Cards" ? "cards" : g.category === "Arcade" ? "arcade" : g.category === "Table" ? "board" : "puzzles";
    categories[category].push(g.id);
    if (g.category === "Chess" || g.id==="battleships" || g.id==="yukon-solitaire" || (g.id!=="speed" && cpuTables.includes(g.id))) categories.strategy.push(g.id);
    if (localTables.includes(g.id)) categories.together.push(g.id);
  });
  var tiles = Array.from(grid.querySelectorAll(":scope > .game-tile"));
  var records = [];


  function slugFor(tile) {
    if (tile.dataset.catalogId) return tile.dataset.catalogId;
    var url = new URL(tile.href, location.href);
    if (url.origin === "https://atlas.snackpackuniverse.com" || url.pathname === "/atlas-quest/") return "atlas-quest";
    if (url.pathname === "/play/labs/peg-pop-pinball/") return "peg-pop-pinball";
    if(url.pathname.startsWith("/play/together/"))return url.pathname.split("/")[3];
    var match = url.pathname.match(/\/play\/([^/]+)\/?$/);
    return match ? match[1] : "";
  }
  function readJSON(key, fallback) {
    try { var value = JSON.parse(localStorage.getItem(key) || "null"); return value == null ? fallback : value; }
    catch (error) { return fallback; }
  }
  function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {} }

  // Count people, not CPU seats. Snakes & Ladders' four-seat mode has three bots.
  categories.party=["doodle-dash", "scribble-relay", "whats-on-my-head", "mystery-faces", "snack-impostor", "undercover-tourist", "moonlight-village", "bluff-dictionary", "secret-signals", "perfect-guess", "spectrum-social", "survey-showdown", "fishbowl", "alphabet-panic", "pass-the-potato"];
  categories.puzzles.push(...["colour-code", "word-chain", "hot-or-cold-words", "globe-detective"]);
  categories.board.push(...["tile-scramble", "hidden-armies", "rotating-marbles", "stained-glass", "mosaic-workshop", "four-seasons", "secret-mansion", "tabletop-mini-golf"]);
  categories.word.push(...["word-chain", "hot-or-cold-words", "tile-scramble"]);
  categories.daily.push(...["colour-code", "word-chain", "hot-or-cold-words", "globe-detective"]);
  categories.together=Array.from(new Set(categories.together.concat(["doodle-dash", "scribble-relay", "whats-on-my-head", "mystery-faces", "snack-impostor", "undercover-tourist", "moonlight-village", "bluff-dictionary", "secret-signals", "perfect-guess", "spectrum-social", "survey-showdown", "fishbowl", "alphabet-panic", "pass-the-potato", "colour-code", "word-chain", "hot-or-cold-words", "globe-detective", "tile-scramble", "hidden-armies", "rotating-marbles", "stained-glass", "mosaic-workshop", "four-seasons", "secret-mansion", "tabletop-mini-golf", "connect-4", "chess", "checkers", "ludo", "snakes-and-ladders", "dominoes", "battleships", "tile-rummy", "word-tiles", "five-dice", "backgammon", "mexican-train", "farkle", "shut-the-box", "dots-and-boxes", "reversi", "mancala", "chinese-checkers", "walls", "bingo", "hearts", "spades", "big-two", "crazy-eights", "gin-rummy", "rummy-500", "euchre", "cribbage", "canasta", "president", "go-fish", "old-maid", "sevens", "durak", "six-card-golf"])));
  categories.party.push(...["snack-quiz-live", "spin-and-solve", "forbidden-words", "who-said-that", "caption-chaos", "secret-celebrity", "double-trouble", "trivia-treasure-trail", "midnight-missions", "would-you-rather", "most-likely-to", "two-truths-and-a-fib", "snack-charades", "quick-draw-duel", "sound-detective"]);
  categories.board.push(...["left-right-centre-dice", "snackpack-road-trip", "kitchen-rush", "pantry-heist", "island-rescue", "tabletop-tanks", "marble-mayhem", "ice-cream-empire", "snackpack-escape-room"]);
  categories.cards.push(...["contract-bridge", "five-hundred", "shanghai-rummy", "double-solitaire", "spoons", "guandan", "pusoy", "trash", "yaniv", "casino", "four-hundred"]);
  categories.daily.push(...["snack-quiz-live", "spin-and-solve", "trivia-treasure-trail", "sound-detective", "snackpack-escape-room", "snackpack-road-trip", "tabletop-mini-golf", "tile-scramble", "stained-glass", "mosaic-workshop", "four-seasons", "secret-mansion", "perfect-guess", "alphabet-panic"]);
  categories.together.push(...["hand-and-foot", "oware", "great-oak-timeline", "snack-quiz-live", "spin-and-solve", "forbidden-words", "who-said-that", "caption-chaos", "secret-celebrity", "double-trouble", "trivia-treasure-trail", "midnight-missions", "would-you-rather", "most-likely-to", "two-truths-and-a-fib", "snack-charades", "quick-draw-duel", "sound-detective", "contract-bridge", "five-hundred", "shanghai-rummy", "double-solitaire", "spoons", "guandan", "pusoy", "trash", "yaniv", "casino", "four-hundred", "left-right-centre-dice", "snackpack-road-trip", "kitchen-rush", "pantry-heist", "island-rescue", "tabletop-tanks", "marble-mayhem", "ice-cream-empire", "snackpack-escape-room", "sudoku", "killer-sudoku", "minesweeper", "2048", "picross", "kakuro", "word-search", "word-grid", "honeycomb", "word-groups", "word-squares", "train-tracks", "domino-pairs", "math-cages", "target-numbers", "go", "xiangqi", "morris", "hex", "gomoku", "ultimate-tic-tac-toe", "carrom", "pig", "liars-dice", "bunco", "speed", "cheat", "oh-hell", "whist", "pinochle"]);
  categories.local = categories.together.filter(function (slug) { return !["thirteen","moonlight-village","secret-signals","scribble-relay","snack-impostor","undercover-tourist","bluff-dictionary","survey-showdown","hearts","spades","euchre"].includes(slug); });
  categories.online = ["hand-and-foot", "oware", "great-oak-timeline", "snack-quiz-live", "spin-and-solve", "forbidden-words", "who-said-that", "caption-chaos", "secret-celebrity", "double-trouble", "trivia-treasure-trail", "midnight-missions", "would-you-rather", "most-likely-to", "two-truths-and-a-fib", "snack-charades", "quick-draw-duel", "sound-detective", "contract-bridge", "five-hundred", "shanghai-rummy", "double-solitaire", "spoons", "guandan", "pusoy", "trash", "yaniv", "casino", "four-hundred", "left-right-centre-dice", "snackpack-road-trip", "kitchen-rush", "pantry-heist", "island-rescue", "tabletop-tanks", "marble-mayhem", "ice-cream-empire", "snackpack-escape-room", "sudoku", "killer-sudoku", "minesweeper", "2048", "picross", "kakuro", "word-search", "word-grid", "honeycomb", "word-groups", "word-squares", "train-tracks", "domino-pairs", "math-cages", "target-numbers", "go", "xiangqi", "morris", "hex", "gomoku", "ultimate-tic-tac-toe", "carrom", "pig", "liars-dice", "bunco", "speed", "cheat", "oh-hell", "whist", "pinochle","thirteen", "doodle-dash", "scribble-relay", "whats-on-my-head", "mystery-faces", "snack-impostor", "undercover-tourist", "moonlight-village", "bluff-dictionary", "secret-signals", "perfect-guess", "spectrum-social", "survey-showdown", "fishbowl", "alphabet-panic", "pass-the-potato", "colour-code", "word-chain", "hot-or-cold-words", "globe-detective", "tile-scramble", "hidden-armies", "rotating-marbles", "stained-glass", "mosaic-workshop", "four-seasons", "secret-mansion", "tabletop-mini-golf", "connect-4", "chess", "checkers", "ludo", "snakes-and-ladders", "dominoes", "battleships", "tile-rummy", "word-tiles", "five-dice", "backgammon", "mexican-train", "farkle", "shut-the-box", "dots-and-boxes", "reversi", "mancala", "chinese-checkers", "walls", "bingo", "hearts", "spades", "big-two", "crazy-eights", "gin-rummy", "rummy-500", "euchre", "cribbage", "canasta", "president", "go-fish", "old-maid", "sevens", "durak", "six-card-golf"];
  categories.solo = Array.from(new Set([].concat(categories.cards, categories.puzzles,
    categories.board, categories.arcade, categories.word, categories.soccer)));
  categories.solo.push("last-bastion",...["snack-quiz-live", "spin-and-solve", "trivia-treasure-trail", "sound-detective", "snackpack-road-trip", "island-rescue", "snackpack-escape-room"]);
  categories.cpu = cpuTables.concat(["tile-rummy", "word-tiles", "walls", "carrom", "fives-and-threes", "thirteen","big-two","spades","hearts","rummy-500","connect-4","checkers","reversi","chess","backgammon","table-tennis","snakes-and-ladders"]);
  categories.cpu.push("rotating-marbles","stained-glass","mosaic-workshop","four-seasons","tabletop-mini-golf");
  categories.solo = categories.solo.filter(id => !["hidden-armies","secret-mansion","tile-scramble"].includes(id) && ( id==="speed" || !categories.cpu.includes(id)));
  // People at the game, not computer seats. The online table seats four.
  categories.cards.push('hand-and-foot')
  categories.board.push('oware')
  categories.party.push('great-oak-timeline')
  categories.cpu.push('oware')
  categories.solo.push('oware','great-oak-timeline')
  const footballOnline=['kickabout','penalty-shootout','free-kick-curl','target-shooting-arena','keepy-uppy','dribble-rush','crossbar-challenge','soccer-trivia-sprint']
  categories.local.push('kickabout','penalty-shootout','crossbar-challenge','target-shooting-arena')
  categories.online.push(...footballOnline)
  categories.together.push(...footballOnline)
  categories.cpu.push('kickabout','penalty-shootout')
  function people(slug) {
    if(footballOnline.includes(slug))return ["1–2",categories.local.includes(slug)?"Solo, local or online friendly":"Solo or online friendly"];
    const additions={"hand-and-foot":"4","oware":"1–2","great-oak-timeline":"1–8","snack-quiz-live": "1\u201312", "spin-and-solve": "1\u201312", "forbidden-words": "2\u201312", "who-said-that": "3\u201312", "caption-chaos": "3\u201312", "secret-celebrity": "3\u201312", "double-trouble": "3\u201312", "trivia-treasure-trail": "1\u201312", "midnight-missions": "5\u201312", "would-you-rather": "2\u201312", "most-likely-to": "2\u201312", "two-truths-and-a-fib": "3\u201312", "snack-charades": "2\u201312", "quick-draw-duel": "2\u201312", "sound-detective": "1\u201312", "contract-bridge": "4", "five-hundred": "4", "shanghai-rummy": "2\u20134", "double-solitaire": "2", "spoons": "3\u20138", "guandan": "4", "pusoy": "2\u20134", "trash": "2\u20134", "yaniv": "2\u20134", "casino": "2\u20134", "four-hundred": "4", "left-right-centre-dice": "2\u201312", "snackpack-road-trip": "1\u20136", "kitchen-rush": "2\u20136", "pantry-heist": "2\u20136", "island-rescue": "1\u20136", "tabletop-tanks": "2\u20136", "marble-mayhem": "2\u20138", "ice-cream-empire": "2\u20136", "snackpack-escape-room": "1\u20138"};
    if(additions[slug])return [additions[slug],additions[slug]+" players"];
    if (categories.party.includes(slug)) return [slug==="mystery-faces"?"2":slug==="moonlight-village"?"5–12":slug==="secret-signals"?"4–12":["scribble-relay","snack-impostor","undercover-tourist","bluff-dictionary","survey-showdown"].includes(slug)?"3–12":"2–12", "Private party game"];
    if (["colour-code","word-chain","hot-or-cold-words","globe-detective","tabletop-mini-golf","bingo"].includes(slug)) return ["1–12", "Solo or private table"];
    if (["hidden-armies","secret-mansion"].includes(slug)) return ["2", "Two players"];
    if (["tile-scramble"].includes(slug)) return ["2–4", "Private table"];
    if (["rotating-marbles","chess","checkers","connect-4","backgammon","battleships","dots-and-boxes","reversi","mancala","chinese-checkers","walls","gin-rummy","durak","cribbage"].includes(slug)) return ["1–2", "Solo or two players"];
    if (categories.online.includes(slug)) return ["1–4", "1 to 4 players, online with friends"];
    if (categories.local.includes(slug)) return ["1–2", "1 player, or 2 on one device"];
    return ["1", categories.cpu.includes(slug) ? "1 player against the computer" : "1 player"];
  }
  var favs = library ? library.stars() : readJSON("sp_favs", []);
  if (!Array.isArray(favs)) favs = [];

  tiles.forEach(function (tile, index) {
    var slug = slugFor(tile);
    var extra = extras.get(slug);
    var cats = Object.keys(categories).filter(function (cat) { return categories[cat].indexOf(slug) >= 0; });
    tile.dataset.cat = cats.join(" ");
    tile.dataset.slug = slug;
    var wrap = document.createElement("div");
    wrap.className = "game-tile-wrap";
    tile.parentNode.insertBefore(wrap, tile);
    wrap.appendChild(tile);
    var fav = document.createElement("button");
    fav.className = "game-favourite";
    fav.type = "button";
    fav.setAttribute("aria-label", "Add " + tile.querySelector("h3").textContent + " to favourites");
    fav.innerHTML = '<span aria-hidden="true">☆</span>';
    wrap.appendChild(fav);
    var seated = people(slug), badge = document.createElement("span");
    badge.className = "tile-people";
    badge.title = seated[1];
    badge.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16"><circle cx="8" cy="5" r="3"/><path d="M2 15c0-4 3-6 6-6s6 2 6 6z"/></svg><span aria-hidden="true">' + seated[0] + '</span><span class="sr-only">' + seated[1] + '</span>';
    tile.appendChild(badge);
    records.push({ href: tile.getAttribute("href"), tile: tile, wrap: wrap, fav: fav, slug: slug, index: index, title: tile.querySelector("h3").textContent.trim(), text: [tile.querySelector("h3").textContent,slug,tile.querySelector("p")?.textContent,categories.soccer.includes(slug) ? "soccer football" : "",aliases[slug],extra && extra.aliases,extra && extra.category,extra && "Vol "+extra.volume].join(" ").toLowerCase(), cats: cats });
    fav.addEventListener("click", function () {
      if (favs.indexOf(slug) >= 0) favs = favs.filter(function (item) { return item !== slug; });
      else favs.push(slug);
      if (library) library.saveStars(favs); else writeJSON("sp_favs", favs);
      render();
    });
  });

  var panel = document.createElement("div");
  panel.className = "arcade-tools";
  function categoryButton(cat) {
    var labels = { all: 'All games', brain: 'Brain Games', together: 'Multiplayer' };
    var name = labels[cat] || cat.charAt(0).toUpperCase() + cat.slice(1);
    return '<button type="button" data-category="' + cat + '" aria-pressed="' + (cat === 'all') + '">' + name + '</button>';
  }
  panel.innerHTML =
    '<div class="arcade-search-row">' +
      '<label class="arcade-search"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM15 15l6 6"/></svg><span class="sr-only">Search games</span><input type="search" placeholder="Search ' + tiles.length + ' games" autocomplete="off"></label>' +
      '<label class="arcade-sort"><span>Sort</span><select><option value="featured">Featured</option><option value="az">A to Z</option><option value="new">Recently added</option><option value="favourites">Favourites first</option></select></label>' +
      '<button type="button" class="hub-filter-toggle" aria-expanded="false" aria-controls="hub-options"><span>Filters</span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>' +
      '<button class="btn-game arcade-clear" type="button">Clear filters</button>' +
    '</div>' +
    '<div class="arcade-categories hub-library" role="group" aria-label="Game lists">' +
      ['all', 'favourites', 'recent'].map(categoryButton).join('') +
    '</div>' +
    '<div id="hub-options">' +
    '<div class="arcade-categories hub-genres" role="group" aria-label="Game categories">' +
      ['cards', 'puzzles', 'word', 'board', 'strategy', 'arcade', 'party', 'together', 'soccer', 'daily', 'brain'].map(categoryButton).join('') +
    '</div>' +
    '<div class="arcade-categories arcade-seats" role="group" aria-label="Players"><strong>Players</strong>' +
      '<button type="button" data-seats="solo" aria-pressed="false">Solo</button>' +
      '<button type="button" data-seats="local" aria-pressed="false">2 on one device</button>' +
      '<button type="button" data-seats="cpu" aria-pressed="false">Vs computer</button>' +
      '<button type="button" data-seats="online" aria-pressed="false">Online friends</button>' +
    '</div>' +
    '</div>' +
    '<div class="hub-count-row"><p class="arcade-result-count" aria-live="polite"></p><button type="button" class="hub-pick">Help me pick</button></div>' +
    '<p class="arcade-empty" hidden>No games match those filters. <button type="button">Show all games</button></p>';
  grid.parentNode.insertBefore(panel, grid);

  var toggle = panel.querySelector(".hub-filter-toggle");
  toggle.addEventListener("click", function () {
    toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  });

  var recentPanel = document.createElement("section");
  recentPanel.className = "arcade-recent";
  recentPanel.hidden = true;
  recentPanel.innerHTML = '<div class="arcade-recent-head"><div><span class="eyebrow">On this device</span><h3>Jump back in</h3></div><a href="./stats/">Your stats →</a></div><div class="arcade-recent-grid"></div>';
  panel.parentNode.insertBefore(recentPanel, grid);

  // Two players on one screen is how classes use the arcade (Honduras, Nov
  // 2026: Connect 4 was the most-opened game). Built from the hub's own tiles,
  // so a missing game simply drops out of the row.
  var together = [
    ["connect-4", "Two players, one screen"],
    ["checkers", "Two players, one screen"],
    ["reversi", "Two players, one screen"],
    ["thirteen", "Invite friends with a link"]
  ];
  var togetherPanel = document.createElement("section");
  togetherPanel.className = "arcade-recent arcade-together";
  togetherPanel.setAttribute("aria-labelledby", "arcade-together-title");
  togetherPanel.innerHTML = '<div class="arcade-recent-head"><div><span class="eyebrow">Two players</span><h3 id="arcade-together-title">Play with a friend</h3></div></div><div class="arcade-together-grid"></div>';
  var togetherGrid = togetherPanel.querySelector(".arcade-together-grid");
  together.forEach(function (pair) {
    var record = records.filter(function (r) { return r.slug === pair[0]; })[0];
    if (!record) return;
    var link = document.createElement("a");
    link.className = "arcade-recent-card";
    link.href = record.tile.href;
    var img = record.tile.querySelector("img");
    link.innerHTML = (img ? img.outerHTML : "") + '<span><strong>' + record.title + '</strong><small>' + pair[1] + '</small></span><b aria-hidden="true">→</b>';
    togetherGrid.appendChild(link);
  });
  if (togetherGrid.children.length) panel.parentNode.insertBefore(togetherPanel, grid);

  var input = panel.querySelector("input");
  var select = panel.querySelector("select");
  var count = panel.querySelector(".arcade-result-count");
  var empty = panel.querySelector(".arcade-empty");
  var activeCategory = "all", seats = "";

  function resumeParams(slug, variant) {
    var match;
    if (slug === "solitaire" && (match = /^draw-([13])-daily-([0-9]{4}-[0-9]{2}-[0-9]{2})$/.exec(variant))) {
      return { draw: match[1], daily: match[2] };
    }
    if (slug === "solitaire" && (match = /^draw-([13])$/.exec(variant))) {
      return { draw: match[1] };
    }
    if (slug === "freecell") {
      match = /^random-cells-([124])$/.exec(variant);
      if (match) return { cells: match[1] };
      match = /^daily-(-?\d+)-cells-([124])$/.exec(variant);
      if (match && Number.isSafeInteger(Number(match[1]))) return { daily: match[1], cells: match[2] };
    }
    return null;
  }
  function renderRecent() {
    var recent = library ? library.recent() : readJSON("sp_recent", []);
    if (!Array.isArray(recent)) recent = [];
    var bySlug = Object.create(null);
    records.forEach(function (record) { bySlug[record.slug] = record; });
    var items = recent.filter(function (item) { return item && bySlug[item.slug]; }).slice(0, 4);
    recentPanel.hidden = items.length === 0;
    var recentGrid = recentPanel.querySelector(".arcade-recent-grid");
    recentGrid.innerHTML = "";
    items.forEach(function (item) {
      var record = bySlug[item.slug];
      var link = document.createElement("a");
      link.className = "arcade-recent-card";
      var url = new URL(record.tile.href);
      var resume = window.SnackPackResume;
      var direct = item.slug === "solitaire" || item.slug === "freecell";
      var saved = resume && resume.latest(item.slug, direct ? function (entry) {
        return entry.schemaVersion === 1 && entry.gameVersion === 1 && resumeParams(item.slug, entry.variant);
      } : null);
      var params = saved && resumeParams(item.slug, saved.variant);
      if (params) Object.entries(params).forEach(function (entry) { url.searchParams.set(entry[0], entry[1]); });
      link.href = url.href;
      link.dataset.slug = item.slug;
      var img = record.tile.querySelector("img");
      var label = params ? "Resume saved game" : saved ? "Saved progress on this device" : "Play again";
      link.innerHTML = (img ? img.outerHTML : "") + '<span><strong>' + record.title + '</strong><small>' + label + '</small></span><b aria-hidden="true">→</b>';
      recentGrid.appendChild(link);
    });
  }
  // Compare each pair in the same slot for a week at a time. Keep the first
  // five familiar games stable. Use only device-local history for the next pick.
  function featureGames(history) {
    var week = Math.floor((Date.now() - Date.UTC(2026, 11, 27)) / 604800000);
    var pairs = [["word-ladder", "hangman"], ["canasta", "rummy"], ["hex", "gomoku"]];
    featuredFirst.length = 5;
    pairs.forEach(function (pair) { featuredFirst.push(pair[week & 1]); });
    var last = records.find(r => r.slug === history[0]);
    var genres = ["cards", "puzzles", "word", "board", "strategy", "arcade", "soccer"];
    var fresh = records.filter(r => !featuredFirst.includes(r.slug) && !history.includes(r.slug));
    var related = last && fresh.filter(r => genres.some(cat => last.cats.includes(cat) && r.cats.includes(cat)));
    var pool = related && related.length ? related : fresh;
    if (pool.length) featuredFirst.push(pool[Math.floor(Date.now() / 86400000) % pool.length].slug);
  }
  window.addEventListener('library-updated',function(){if(library){favs=library.stars();render()}})
  let discovery;
  function render() {
    var query = input.value.trim().toLowerCase();
    var visible = 0;
    var historyIds = (library ? library.recent() : []).map(item => item.slug);
    var home = !discovery?.active() && !query && !seats && activeCategory === "all" && select.value === "featured";
    if (home) featureGames(historyIds);
    else featuredFirst.length = 5;
    records.forEach(function (record) {
      var slot = featuredFirst.indexOf(record.slug);
      record.tile.dataset.discovery = query ? "search" : home && slot >= 5 ? (slot === 8 ? "suggested" : "rotation") : "";
      var matchesCategory = activeCategory === "recent" ? historyIds.includes(record.slug) :
        activeCategory === "favourites" ? favs.includes(record.slug) : activeCategory === "all" || record.cats.indexOf(activeCategory) >= 0;
      var matchesText = library ? library.matches(record.text,query) : record.text.includes(query);
      var daily = activeCategory === "daily" && matchesCategory;
      let target = record.href;
      if ((seats === "online" || activeCategory === "together" || seats === "local") && record.slug !== "thirteen" && categories.online.includes(record.slug) && !daily) target = "./together/?game=" + record.slug;
      if (daily) {
        const parts = target.split("#");
        target = parts[0] + (parts[0].includes("?") ? "&" : "?") + "daily=" + new Date().toISOString().slice(0, 10) +
          (record.slug === "thirteen" ? "&featured=1" : "") +
          (parts[1] ? "&board=" + encodeURIComponent(record.slug) + "#" + parts[1] : "");
      }
      if(discovery?.mode()==='4')target='./profile/?anytime='+record.slug
      if(discovery?.mode()==='3'&&categories.online.includes(record.slug)&&record.slug!=='thirteen')target='./together/?game='+record.slug
      record.tile.setAttribute("href", target);
      record.wrap.hidden = !((!discovery || discovery.test(record)) && matchesCategory && matchesText && (!seats || record.cats.includes(seats)));
      if (!record.wrap.hidden) visible++;
      var starred = favs.indexOf(record.slug) >= 0;
      record.fav.classList.toggle("is-favourite", starred);
      record.fav.querySelector("span").textContent = starred ? "★" : "☆";
      record.fav.setAttribute("aria-pressed", String(starred));
      record.fav.setAttribute("aria-label", (starred ? "Remove " : "Add ") + record.title + (starred ? " from favourites" : " to favourites"));
    });
    var ordered = records.slice();
    if (activeCategory === "recent" && select.value === "featured") ordered.sort((a,b)=>historyIds.indexOf(a.slug)-historyIds.indexOf(b.slug));
    else if (select.value === "az") ordered.sort(function (a, b) { return a.title.localeCompare(b.title); });
    else if (select.value === "new") ordered.sort(function (a, b) {
      const rank = record => recentAdded.includes(record.slug) ? recentAdded.indexOf(record.slug) : Infinity;
      return rank(a) - rank(b) || a.index - b.index;
    });
    else if (select.value === "favourites") ordered.sort(function (a, b) { return (favs.indexOf(b.slug) >= 0) - (favs.indexOf(a.slug) >= 0) || a.index - b.index; });
    else ordered.sort(function (a, b) { return featuredRank(a) - featuredRank(b) || a.index - b.index; });
    // Filtering should not detach the focused button or reload every picture.
    ordered.forEach(function (record,i) {
      if (grid.children[i] !== record.wrap) grid.insertBefore(record.wrap,grid.children[i]);
    });
    count.textContent = visible + (visible === 1 ? " game" : " games") + " shown" +
      (seats === "local" ? " · 2 people sharing one screen" :
       seats === "online" ? " · private rooms by invitation" :
       seats === "solo" ? " · 1 person, no computer opponent" : "");
    empty.hidden = visible !== 0;
    panel.querySelector(".hub-pick").hidden = visible === 0;
    var searching = discovery?.active() || !!seats || !!query || activeCategory !== "all" || select.value !== "featured";
    var applied = Array.from(panel.querySelectorAll('#hub-options [aria-pressed="true"]'), b => b.textContent);
    if(discovery){ discovery.update();applied.push(...discovery.labels()) }
    toggle.querySelector("span").textContent = applied.join(" · ") || "Filters";
    panel.querySelector(".arcade-clear").disabled = !searching;
    recentPanel.hidden = searching || !recentPanel.querySelector("a.arcade-recent-card");
    togetherPanel.hidden = searching;
  }
  function clearFilters() {
    discovery?.clear();
    seats = "";
    panel.querySelectorAll("[data-seats]").forEach(function (b) { b.setAttribute("aria-pressed","false"); });
    input.value = ""; select.value = "featured"; activeCategory = "all";
    panel.querySelectorAll("[data-category]").forEach(function (button) { button.setAttribute("aria-pressed", String(button.dataset.category === "all")); });
    render(); input.focus();
  }
  panel.querySelectorAll("[data-category]").forEach(function (button) {
    button.addEventListener("click", function () {
      activeCategory = button.dataset.category;
      panel.querySelectorAll("[data-category]").forEach(function (item) { item.setAttribute("aria-pressed", String(item === button)); });
      render();
    });
  });
  panel.querySelectorAll("[data-seats]").forEach(function (button) {
    button.addEventListener("click", function () {
      seats = seats === button.dataset.seats ? "" : button.dataset.seats;
      panel.querySelectorAll("[data-seats]").forEach(function (item) {
        item.setAttribute("aria-pressed", String(item.dataset.seats === seats));
      });
      render();
    });
  });
  input.addEventListener("input", render);
  select.addEventListener("change", render);
  panel.querySelector(".arcade-clear").addEventListener("click", clearFilters);
  empty.querySelector("button").addEventListener("click", clearFilters);
  // ── Help me pick ── one game from those on show, ones not played lately first.
  var picker = document.createElement("dialog"), offered = [];
  picker.className = "hub-picker";
  picker.setAttribute("aria-labelledby", "hub-picker-title");
  picker.innerHTML = '<p class="eyebrow">How about</p><div class="hub-picker-art"></div><h3 id="hub-picker-title" aria-live="polite"></h3><p class="hub-picker-text"></p><p class="hub-picker-people"></p>' +
    '<div class="hub-picker-actions"><a class="btn-game btn-game--primary">Play</a><button type="button" class="btn-game" data-another>Another</button><button type="button" class="btn-game" data-close>Close</button></div>';
  document.body.appendChild(picker);
  function pick() {
    var played = (library ? library.recent() : []).map(function (item) { return item.slug; });
    var shown = records.filter(function (record) { return !record.wrap.hidden; });
    if (!shown.length) return;
    if (offered.length >= shown.length || shown.every(function (record) { return offered.includes(record.slug); })) offered = offered.slice(-1);
    var left = shown.filter(function (record) { return !offered.includes(record.slug) || shown.length === 1; });
    var fresh = left.filter(function (record) { return !played.includes(record.slug); });
    var from = fresh.length ? fresh : left, choice = from[Math.floor(Math.random() * from.length)];
    offered.push(choice.slug);
    var img = choice.tile.querySelector("img"), art = picker.querySelector(".hub-picker-art");
    art.innerHTML = "";
    if (img) { img = img.cloneNode(); img.loading = "eager"; var source = choice.tile.querySelector("source"); if (source) img.src = source.srcset.split(" ")[0]; art.appendChild(img); }
    picker.querySelector("h3").textContent = choice.title;
    picker.querySelector(".hub-picker-text").textContent = (choice.tile.querySelector("p") || {}).textContent || "";
    picker.querySelector(".hub-picker-people").textContent = people(choice.slug)[1];
    picker.querySelector("a").href = choice.tile.href;
    picker.querySelector("a").dataset.slug = choice.slug;
    picker.querySelector("[data-another]").hidden = shown.length === 1;
    if (!picker.open) picker.showModal();
  }
  panel.querySelector(".hub-pick").addEventListener("click", function () { offered = []; pick(); });
  picker.querySelector("[data-another]").addEventListener("click", pick);
  picker.querySelector("[data-close]").addEventListener("click", function () { picker.close(); });
  picker.addEventListener("click", function (e) { if (e.target === picker) picker.close(); });

  function rememberView() {
    try {
      sessionStorage.setItem("sp.hub.view", JSON.stringify({
        category:activeCategory, seats, sort:select.value, query:input.value, y:scrollY, expanded:toggle.getAttribute("aria-expanded") === "true"
      }));
    } catch {}
  }
  var params = new URLSearchParams(location.search);
  var restore = params.get("back") === "1" || performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if (!restore && document.referrer) {
    var previous = new URL(document.referrer);
    restore = previous.origin === location.origin && previous.pathname.startsWith("/play/") && previous.pathname !== "/play/";
  }
  var view;
  if (restore) {
    try { view = JSON.parse(sessionStorage.getItem("sp.hub.view")); } catch {}
    if (view) {
      toggle.setAttribute("aria-expanded", String(!!view.expanded));
      input.value = view.query || "";
      select.value = view.sort;
      if (!select.value) select.value = "featured";
      panel.querySelectorAll("[data-category]").forEach(function (b) {
        if (b.dataset.category === view.category) activeCategory = view.category;
      });
      panel.querySelectorAll("[data-category]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.category === activeCategory)));
      panel.querySelectorAll("[data-seats]").forEach(function (b) {
        if (b.dataset.seats === view.seats) { seats=view.seats; b.setAttribute("aria-pressed","true"); }
      });
    }
  }
  document.addEventListener("click",function (e) {
    if (e.target.closest("a[href]")) rememberView();
  },true);
  window.addEventListener("pagehide",rememberView);
  window.addEventListener("pageshow",function (event) {
    if (event.persisted && library) {
      favs=library.stars();
      renderRecent(); render();
    }
    if (!event.persisted && view && Number.isFinite(view.y)) requestAnimationFrame(()=>scrollTo(0,view.y));
  });
  if(['cards','board'].includes(params.get('browse')))panel.querySelector('[data-category="'+params.get('browse')+'"]').click()
  renderRecent(); render();
  import('./discovery.js').then(m=>{discovery=m.install(panel,records,render);render()}).catch(()=>{})
}());
