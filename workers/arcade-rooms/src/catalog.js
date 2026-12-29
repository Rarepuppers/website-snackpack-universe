// Arcade profile catalogue: nickname words, avatars, badges, quick-chat lines.
// Nicknames are picked from these lists, never typed, so no bad name can exist.
// IDs are permanent: art can change, but never rename or reuse an ID.

export const ADJECTIVES = [
  "Jade", "Lucky", "Swift", "Brave", "Clever", "Sunny", "Mighty", "Quiet", "Happy", "Bold",
  "Cosmic", "Golden", "Silver", "Crimson", "Misty", "Merry", "Nimble", "Jolly", "Calm", "Bright",
  "Daring", "Gentle", "Keen", "Noble", "Rapid", "Royal", "Snappy", "Sparky", "Steady", "Witty",
  "Zesty", "Breezy", "Frosty", "Fuzzy", "Plucky", "Starry", "Thunder", "Velvet", "Wild", "Cheery",
  "Amber", "Arctic", "Atomic", "Blazing", "Bouncy", "Bubbly", "Cozy", "Crafty", "Dreamy", "Eager",
  "Epic", "Fancy", "Fearless", "Fizzy", "Gallant", "Giddy", "Glowing", "Grand", "Humble", "Icy",
  "Jumpy", "Kind", "Lively", "Loyal", "Lunar", "Magic", "Mellow", "Mystic", "Neon", "Peppy",
  "Polar", "Proud", "Quick", "Radiant", "Solar", "Speedy", "Stellar", "Turbo", "Zippy", "Sneaky",
];

export const NOUNS = [
  "Tiger", "Panda", "Fox", "Otter", "Falcon", "Dragon", "Koala", "Lynx", "Owl", "Penguin",
  "Rabbit", "Turtle", "Whale", "Wolf", "Badger", "Beaver", "Comet", "Dumpling", "Mango", "Noodle",
  "Pepper", "Pretzel", "Taco", "Waffle", "Biscuit", "Cookie", "Muffin", "Pickle", "Lotus", "Bamboo",
  "Lantern", "Ace", "Joker", "King", "Queen", "Spade", "Heart", "Diamond", "Club", "Rocket",
  "Alpaca", "Bison", "Camel", "Cheetah", "Dolphin", "Gecko", "Hedgehog", "Jaguar", "Kitten", "Lemur",
  "Llama", "Moose", "Narwhal", "Parrot", "Puffin", "Raccoon", "Robin", "Sloth", "Squirrel", "Toucan",
  "Walrus", "Yak", "Zebra", "Bagel", "Cupcake", "Donut", "Nacho", "Pancake", "Popcorn", "Sushi",
  "Toffee", "Meteor", "Planet", "Pebble", "Pixel", "Wizard", "Knight", "Rook", "Domino", "Puzzle",
];
// Words are only ever added. Removing one would leave players holding a name
// the server no longer accepts when they next change it.

// Numbers with known hateful or crude readings are never offered.
const BLOCKED_NUMBERS = new Set([14, 18, 69, 88]);
export const NUMBERS = Array.from({ length: 99 }, (_, i) => i + 1).filter((n) => !BLOCKED_NUMBERS.has(n));

export const styles = {
 Classic: ['Silver Midnight Sterling Noble','Falcon Echo Knight Ace'],
 Competitive:['Apex Iron Elite Rapid','Striker Vanguard Captain Champion'],
 Sophisticated:['Sterling Noble Velvet Grand','Regent Knight Marquis Sage'],
 Minimalist:['','Nova Onyx Atlas Ember Orion Sol Luna Kai'],
 Tactical:['Silent Grand Steady Royal','Rook Strategist Scout Bishop'],
 Adventure:['Northern Crimson Golden Wild','Ranger Voyager Pilot Pioneer'],
 Retro:['Turbo Neon Atomic Epic','Pixel Vector Circuit Arcade'],
 Sports:['Golden Elite Fleet Swift','Captain Playmaker Striker Keeper'],
 Nature:['Alpine Coastal Polar Arctic','Storm Drift Cedar Tide'],
 Fantasy:['Shadow Mystic Lunar Radiant','Warden Archer Wizard Dragon'],
 Playful:['Dancing Cheery Bouncy Cozy','Waffle Penguin Panda Otter'],
 'Sci-fi':['Quantum Stellar Solar Cosmic','Pilot Phantom Comet Meteor'],
}
for(const [a,n] of Object.values(styles)){
 for(const word of a.split(' '))if(word&&!ADJECTIVES.includes(word))ADJECTIVES.push(word)
 for(const word of n.split(' '))if(!NOUNS.includes(word))NOUNS.push(word)
}
export function validNickname(adj, noun, num) {
  return (adj==="" || ADJECTIVES.includes(adj)) && NOUNS.includes(noun) && (num === 0 || NUMBERS.includes(num));
}

export function nicknameText(adj, noun, num) {
  return (adj ? adj+" " : "") + noun + (num ? " " + num : "");
}

export function randomNickname(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  return { adj: pick(ADJECTIVES), noun: pick(NOUNS), num: pick(NUMBERS) };
}

// Unlock rules read a progress object (see progressFrom in accounts.js):
// signedIn, wins, starts, gamesTried, thirteenWins, onlineWins, daysPlayed, memberDays.
// supporter is the future one-time unlock; nobody has it yet.
const rule = (key, at, text) => ({ key, at, text });
const FREE = rule("signedIn", 1, "Free when you sign in");
const SUPPORTER = rule("supporter", 1, "Supporter unlock, coming later");

export const AVATARS = [
  ...[["runner","🏃","Runner"],["driver","🏎️","Racer"],["cosmonaut","🧑‍🚀","Astronaut"],["sleuth","🕵️","Detective"],["crest","🛡️","Shield"],["rook","♜","Rook"],["orbit","🪐","Orbit"],["joystick","🕹️","Retro"],["mountains","🏔️","Summit"],["wave","🌊","Wave"],["prism","🔷","Prism"],["compass","🧭","Explorer"]].map(([id,icon,name],i)=>({id,icon,name,unlock:i<8?FREE:rule("gamesTried",i-6,"Try "+(i-6)+" different games")})),
  { id: "fox", icon: "🦊", name: "Fox", unlock: FREE },
  { id: "cat", icon: "🐱", name: "Cat", unlock: FREE },
  { id: "dog", icon: "🐶", name: "Dog", unlock: FREE },
  { id: "panda", icon: "🐼", name: "Panda", unlock: FREE },
  { id: "frog", icon: "🐸", name: "Frog", unlock: FREE },
  { id: "owl", icon: "🦉", name: "Owl", unlock: FREE },
  { id: "penguin", icon: "🐧", name: "Penguin", unlock: rule("memberDays", 7, "Come back a week after joining") },
  { id: "turtle", icon: "🐢", name: "Turtle", unlock: rule("daysPlayed", 7, "Play on 7 different days") },
  { id: "tiger", icon: "🐯", name: "Tiger", unlock: rule("wins", 10, "Win 10 arcade games") },
  { id: "octopus", icon: "🐙", name: "Octopus", unlock: rule("gamesTried", 10, "Try 10 different games") },
  { id: "lion", icon: "🦁", name: "Lion", unlock: rule("onlineWins", 1, "Win a deal at an online table with another player") },
  { id: "bastion-pilot", icon: "🧑‍🚀", name: "Bastion pilot", unlock: rule("bastionWins", 3, "Win 3 Last Bastion runs") },
  { id: "dragon", icon: "🐉", name: "Dragon", unlock: rule("thirteenWins", 10, "Win 10 games of Thirteen") },
  { id: "koala", icon: "🐨", name: "Koala", unlock: rule("memberDays", 30, "Come back a month after joining") },
  { id: "whale", icon: "🐳", name: "Whale", unlock: rule("daysPlayed", 30, "Play on 30 different days") },
  { id: "dino", icon: "🦖", name: "Dinosaur", unlock: rule("starts", 100, "Start 100 games") },
  { id: "unicorn", icon: "🦄", name: "Unicorn", unlock: rule("wins", 50, "Win 50 arcade games") },
  { id: "eagle", icon: "🦅", name: "Eagle", unlock: rule("memberDays", 365, "Come back a year after joining") },
  { id: "crown", icon: "👑", name: "Crown", unlock: rule("memberDays", 730, "Come back two years after joining") },
  { id: "gem", icon: "💎", name: "Gem", unlock: SUPPORTER },
  { id: "star", icon: "🌟", name: "Star", unlock: SUPPORTER },
];

export const BADGES = [
  { id: "welcome", icon: "🎟️", name: "Welcome", unlock: rule("signedIn", 1, "Sign in") },
  { id: "first-win", icon: "🏅", name: "First win", unlock: rule("wins", 1, "Win any arcade game") },
  { id: "wins-10", icon: "🥉", name: "10 wins", unlock: rule("wins", 10, "Win 10 arcade games") },
  { id: "wins-50", icon: "🥈", name: "50 wins", unlock: rule("wins", 50, "Win 50 arcade games") },
  { id: "wins-100", icon: "🥇", name: "100 wins", unlock: rule("wins", 100, "Win 100 arcade games") },
  { id: "bastion-held", icon: "🛡️", name: "Held the line", unlock: rule("bastionWins", 1, "Win a Last Bastion run") },
  { id: "thirteen-10", icon: "♠️", name: "Thirteen regular", unlock: rule("thirteenWins", 10, "Win 10 games of Thirteen") },
  { id: "thirteen-50", icon: "🃏", name: "Thirteen master", unlock: rule("thirteenWins", 50, "Win 50 games of Thirteen") },
  { id: "online-1", icon: "🌐", name: "Online winner", unlock: rule("onlineWins", 1, "Win a deal at an online table with another player") },
  { id: "online-10", icon: "🏆", name: "Table champion", unlock: rule("onlineWins", 10, "Win 10 deals at online tables with other players") },
  { id: "explorer-10", icon: "🧭", name: "Explorer", unlock: rule("gamesTried", 10, "Try 10 different games") },
  { id: "explorer-25", icon: "🗺️", name: "Globetrotter", unlock: rule("gamesTried", 25, "Try 25 different games") },
  { id: "days-7", icon: "📅", name: "Regular", unlock: rule("daysPlayed", 7, "Play on 7 different days") },
  { id: "days-30", icon: "🔥", name: "Devoted", unlock: rule("daysPlayed", 30, "Play on 30 different days") },
  { id: "days-100", icon: "💯", name: "Centurion", unlock: rule("daysPlayed", 100, "Play on 100 different days") },
  { id: "member-week", icon: "🌱", name: "One week", unlock: rule("memberDays", 7, "Come back a week after joining") },
  { id: "member-month", icon: "🌿", name: "One month", unlock: rule("memberDays", 30, "Come back a month after joining") },
  { id: "member-year", icon: "🌳", name: "One year", unlock: rule("memberDays", 365, "Come back a year after joining") },
  { id: "member-2y", icon: "🎂", name: "Two years", unlock: rule("memberDays", 730, "Come back two years after joining") },
  { id: "supporter", icon: "💖", name: "Supporter", unlock: SUPPORTER },
];

export const GUEST = { name: "Player", avatar: "guest", icon: "👤" };
export const COMPUTER = { name: "Computer", avatar: "computer", icon: "💻" };

// Preset quick-chat. Players send an ID; the server only relays IDs on this list.
export const SAYINGS = [
  { id: "hi", text: "Hi! 👋" },
  { id: "gl", text: "Good luck!" },
  { id: "nice", text: "Nice play!" },
  { id: "bomb", text: "Bomb! 💣" },
  { id: "close", text: "So close!" },
  { id: "oops", text: "Oops 😅" },
  { id: "thinking", text: "Thinking… 🤔" },
  { id: "gg", text: "Good game!" },
  { id: "again", text: "One more?" },
  { id: "thanks", text: "Thanks! 🙏" },
];
export const SAYING_IDS = new Set(SAYINGS.map((s) => s.id));

export function unlocked(item, progress) {
  return (progress[item.unlock.key] || 0) >= item.unlock.at;
}

export function catalog() {
  return { styles, adjectives: ADJECTIVES, nouns: NOUNS, numbers: NUMBERS, avatars: AVATARS, badges: BADGES, guest: GUEST, computer: COMPUTER, sayings: SAYINGS };
}
