const questions = [
  ['Kitchen', 'What makes bread dough rise?', 'Yeast', 'Salt', 'Oil', 'Rice'],
  ['Kitchen', 'What is tofu made from?', 'Soybeans', 'Corn', 'Wheat', 'Milk'],
  ['Kitchen', 'Which is a citrus fruit?', 'Pomelo', 'Papaya', 'Pear', 'Plum'],
  [
    'Kitchen',
    'What gives pesto its familiar green colour?',
    'Basil',
    'Pepper',
    'Garlic',
    'Pine nuts',
  ],
  ['Nature', 'Which animal lays eggs?', 'Platypus', 'Koala', 'Whale', 'Dolphin'],
  ['Nature', 'Which is a marsupial?', 'Wombat', 'Badger', 'Otter', 'Hare'],
  ['Nature', 'Which animal has three hearts?', 'Octopus', 'Shark', 'Gull', 'Tiger'],
  ['Nature', 'What do caterpillars become?', 'Butterflies or moths', 'Beetles', 'Wasps', 'Snails'],
  [
    'Space',
    'Which is the largest planet in our solar system?',
    'Jupiter',
    'Earth',
    'Mars',
    'Neptune',
  ],
  ['Space', 'Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Mars', 'Earth'],
  ['Space', 'What is the Sun?', 'Star', 'Moon', 'Planet', 'Galaxy'],
  ['Space', 'Which planet has a moon named Titan?', 'Saturn', 'Mars', 'Earth', 'Venus'],
  ['Places', 'Capital of Australia?', 'Canberra', 'Darwin', 'Sydney', 'Melbourne'],
  ['Places', 'The Nile flows into which sea?', 'Mediterranean', 'Red', 'Black', 'Coral'],
  ['Places', 'Which city is in Japan?', 'Kyoto', 'Seoul', 'Hanoi', 'Manila'],
  ['Places', 'Where is Lisbon?', 'Portugal', 'Spain', 'Italy', 'France'],
  ['Numbers', 'How many sides in a heptagon?', '7', '6', '8', '9'],
  ['Numbers', 'How many minutes in a quarter day?', '360', '240', '120', '720'],
  ['Numbers', 'Which is a prime number?', '23', '21', '27', '33'],
  ['Numbers', 'What is a dozen dozen?', '144', '120', '24', '132'],
  ['Arts', 'Which instrument has pedals and keys?', 'Piano', 'Flute', 'Guitar', 'Viola'],
  [
    'Arts',
    'Which paint colours mix to make green?',
    'Blue and yellow',
    'Red and blue',
    'Red and white',
    'Blue and red',
  ],
  ['Arts', 'Who painted the Mona Lisa?', 'Leonardo', 'Monet', 'Picasso', 'Dalí'],
  ['Arts', 'A trio has how many performers?', '3', '2', '4', '5'],
]
questions.push(
  ['Kitchen', 'What is the main ingredient in hummus?', 'Chickpeas', 'Potatoes', 'Mango', 'Rice'],
  ['Kitchen', 'Which tool drains pasta?', 'Colander', 'Whisk', 'Grater', 'Peeler'],
  ['Nature', 'Which is a flightless bird?', 'Emu', 'Parrot', 'Swift', 'Eagle'],
  ['Nature', 'Which insect makes honey?', 'Honeybee', 'Flea', 'Earwig', 'Dragonfly'],
  ['Space', 'Which is the red planet?', 'Mars', 'Mercury', 'Jupiter', 'Venus'],
  ['Space', 'What orbits Earth about once a month?', 'Moon', 'Sun', 'Venus', 'Pluto'],
  ['Places', 'Which city has the Eiffel Tower?', 'Paris', 'London', 'Rome', 'Vienna'],
  ['Places', 'Which continent contains Kenya?', 'Africa', 'Asia', 'Europe', 'Australia'],
  ['Numbers', 'How many edges does a cube have?', '12', '8', '6', '16'],
  ['Numbers', 'How many degrees make a right angle?', '90', '180', '45', '60'],
  ['Arts', 'Which is a woodwind instrument?', 'Clarinet', 'Tuba', 'Harp', 'Banjo'],
  ['Arts', 'Who wrote Romeo and Juliet?', 'Shakespeare', 'Dickens', 'Austen', 'Homer'],
)
// Keep six subjects. Even a group choosing the same subject every round sees fresh questions.
questions.push(
  ['Kitchen', 'Which seed is popped to make popcorn?', 'Corn', 'Wheat', 'Rice', 'Oats'],
  ['Kitchen', 'Which tool is best for beating egg whites?', 'Whisk', 'Peeler', 'Sieve', 'Tongs'],
  [
    'Kitchen',
    'What makes bread dough rise during proofing?',
    'Carbon dioxide',
    'Oxygen',
    'Nitrogen',
    'Steam',
  ],
  ['Kitchen', 'Which fruit is dried to make prunes?', 'Plum', 'Pear', 'Apricot', 'Grape'],
  ['Nature', 'What does a tadpole grow into?', 'Frog', 'Butterfly', 'Turtle', 'Lizard'],
  ['Nature', 'Which animal builds a lodge with sticks?', 'Beaver', 'Bat', 'Mole', 'Seal'],
  ['Nature', 'Which is a mammal?', 'Dolphin', 'Trout', 'Shark', 'Octopus'],
  ['Nature', 'Which plant part absorbs most water from soil?', 'Root', 'Flower', 'Fruit', 'Seed'],
  [
    'Space',
    'Which planet comes after Earth moving away from the Sun?',
    'Mars',
    'Venus',
    'Saturn',
    'Mercury',
  ],
  ['Space', 'What is the name of our galaxy?', 'Milky Way', 'Andromeda', 'Whirlpool', 'Sombrero'],
  ['Space', 'Which planet is closest to the Sun?', 'Mercury', 'Mars', 'Earth', 'Neptune'],
  [
    'Space',
    'What passes between Earth and the Sun in a solar eclipse?',
    'Moon',
    'Jupiter',
    'Mars',
    'Saturn',
  ],
  ['Places', 'Which country is home to Mount Fuji?', 'Japan', 'Peru', 'Nepal', 'Canada'],
  [
    'Places',
    'Which ocean separates Africa from Australia?',
    'Indian',
    'Atlantic',
    'Arctic',
    'Southern',
  ],
  [
    'Places',
    'What is the capital of New Zealand?',
    'Wellington',
    'Auckland',
    'Dunedin',
    'Hamilton',
  ],
  [
    'Places',
    'Which continent contains Brazil?',
    'South America',
    'North America',
    'Asia',
    'Africa',
  ],
  ['Numbers', 'How many seconds in two and a half minutes?', '150', '125', '160', '180'],
  ['Numbers', 'What is half of three quarters?', '3/8', '1/4', '3/2', '2/3'],
  ['Numbers', 'Complete the squares · 1, 4, 9, 16, …', '25', '20', '24', '36'],
  ['Numbers', 'How many diagonals does a square have?', '2', '3', '4', '8'],
  ['Arts', 'How many strings on a standard violin?', '4', '5', '6', '8'],
  ['Arts', 'Which tool holds a canvas upright?', 'Easel', 'Palette', 'Kiln', 'Chisel'],
  [
    'Arts',
    'What do you call a play performed entirely in song with an orchestra?',
    'Opera',
    'Mime',
    'Sketch',
    'Recital',
  ],
  ['Arts', 'What does a potter use to fire clay?', 'Kiln', 'Loom', 'Easel', 'Lathe'],
)
const topics = [...new Set(questions.map((q) => q[0]))]
const phrases =
  'A PIECE OF CAKE|UNDER THE WEATHER|A STORM IN A TEACUP|FULL OF BEANS|CATCH A FALLING STAR|THE EARLY BIRD|BREAK THE ICE|THE LAST STRAW|A SUNNY AFTERNOON|MOONLIGHT PICNIC|THE SECRET GARDEN|ON THE TIP OF MY TONGUE|RAINING CATS AND DOGS|MUSIC TO MY EARS|ONCE IN A BLUE MOON'.split(
    '|',
  )
const clues = [
  'Dragon • fire, wings, castle',
  'Moon • night, star, sky',
  'Pizza • cheese, slice, crust',
  'Robot • machine, metal, computer',
  'Penguin • ice, bird, black',
  'Bicycle • wheels, ride, pedals',
  'Umbrella • rain, wet, cover',
  'Sandwich • bread, lunch, filling',
  'Elephant • trunk, tusk, big',
  'Volcano • lava, hot, mountain',
  'Marathon • running, race, distance',
  'Artist • paint, draw, picture',
]
const sounds = [
  'Bicycle bell',
  'Drum roll',
  'Slide whistle',
  'Clock',
  'Thunder',
  'Door chime',
  'Bubbles',
  'Train whistle',
]
const pick = (s, list) => list[s.index % list.length]
export function festival(c) {
  const {
    s,
    i,
    g,
    t,
    n,
    all,
    init,
    shuffle,
    rand,
    range,
    act,
    text,
    v,
    grid,
    next,
    end,
    timer,
    icons,
    cmd,
  } = c
  const respond = (p, value) => {
    s.answers[p] = value
    if (all.every((j) => s.answers[j] != null)) {
      s.answers = []
      return true
    }
    while (s.answers[s.t] != null) next()
    return false
  }
  if (init) {
    s.answers = []
    s.index = rand(120)
    s.round = 0
    s.used = []
    s.ink = all.map(() => [])
    s.spy = rand(n)
    s.pool = shuffle(clues)
    s.word = pick(s, phrases)
    s.deck = shuffle(sounds)
    s.quiz = shuffle(questions)
    s.votes = []
    s.options = []
    s.alive = all
    s.score = [0, 0]
    if ([64, 74].includes(g)) timer()
    if (g === 76) s.options = shuffle([s.deck[0], ...shuffle(s.deck.slice(1)).slice(0, 3)])
    if (g === 69) s.options = shuffle(s.quiz.find((q) => q[0] === topics[0]).slice(2))
    return
  }
  const simultaneous = () => {
    v.active = i >= 0 && s.answers[i] == null
    v.note = [s.log, all.filter((j) => s.answers[j] != null).length + '/' + n + ' locked in'].join(
      ' • ',
    )
  }
  const score = (p, x = 1) => (s.points[p] += x)
  if (g === 62 || g === 69 || g === 76) {
    if (g === 62 && !s.options.length) {
      v.help = 'Choose a subject • ' + (s.round + 1) + '/6'
      topics.forEach((topic) =>
        act(topic, () => {
          s.subject = topic
          s.current =
            s.quiz.find((q) => q[0] === topic && !s.used.includes(q[1])) ||
            s.quiz.find((q) => q[0] === topic)
          s.used.push(s.current[1])
          s.options = shuffle(s.current.slice(2))
        }),
      )
      return
    }
    const q =
      g === 76
        ? ['Sound', 'Listen and choose', s.deck[s.round]]
        : g === 69
          ? s.quiz.find((x) => x[0] === topics[s.round])
          : s.current
    if (g === 76) v.sound = sounds.indexOf(q[2])
    if (g === 69)
      grid(
        6,
        topics.map((x, j) => (j === s.round ? '🧭' : j < s.round ? '💎' : '🗝')),
      )
    v.help = q[0] + ' • ' + q[1]
    simultaneous()
    s.options.forEach((x) =>
      act(x, () => {
        const answers = [...s.answers]
        answers[i] = x
        if (respond(i, x)) {
          let right = all.filter((j) => answers[j] === q[2])
          right.forEach((p) => score(p))
          s.log = q[2] + ' • ' + (right.map((p) => icons[p]).join(' ') || 'Nobody guessed it')
          if (++s.round === 6) return end('Six rounds • ' + s.log)
          s.t = s.round % n
          s.options =
            g === 62
              ? []
              : g === 69
                ? shuffle(s.quiz.find((x) => x[0] === topics[s.round]).slice(2))
                : shuffle([
                    s.deck[s.round],
                    ...shuffle(sounds.filter((y) => y !== s.deck[s.round])).slice(0, 3),
                  ])
        }
      }),
    )
    return
  }
  if (g === 63) {
    v.spin = s.value || 0
    v.help =
      [...s.word].map((x) => (x === ' ' ? '   ' : s.used.includes(x) ? x : '▢')).join(' ') +
      ' • ' +
      (s.value ? 'Letter worth ' + s.value : 'Spin to earn points')
    if (!s.value)
      act('🎡 Spin', () => {
        s.value = 1 + rand(8)
      })
    else
      for (let x of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
        if (!s.used.includes(x))
          act(x, () => {
            s.used.push(x)
            let count = s.word.split(x).length - 1
            score(t, count * s.value)
            s.value = 0
            if (!count) next()
            if ([...s.word].every((l) => l === ' ' || s.used.includes(l))) end(s.word)
          })
    text('Solve phrase', (x) => {
      if (x.toUpperCase() === s.word) {
        score(t, 20)
        end(s.word)
      } else next()
    })
    return
  }
  if (g === 64 || g === 74) {
    const advance = () => {
      if (++s.round === n * 2) return end('Everyone performed twice')
      next()
      timer()
    }
    if (cmd === 'timeout' && Date.now() >= s.deadline) {
      v.changed = true
      advance()
      return
    }
    v.help =
      g === 64
        ? 'Describe the first word without using any of the three clues.'
        : 'Mime the prompt without talking.'
    if (i === t) v.secret = g === 64 ? s.pool[0] : 'Act like a ' + s.pool[0].split(' •')[0]
    const shift = () => s.pool.push(s.pool.shift())
    act('Guessed!', () => {
      score(t)
      shift()
    })
    act('Skip', shift)
    act('Next performer', advance)
    return
  }
  if (g === 70) {
    if (i >= 0) v.secret = i === s.spy ? 'Saboteur' : 'Crew'
    v.help =
      'Mission ' +
      (s.round + 1) +
      ' • ' +
      s.score.join(' vs ') +
      ' • ' +
      [
        'Nominate a scout',
        'Approve the scout?',
        'Scout chooses in secret',
        'Identify the saboteur',
      ][s.phase]
    if (!s.phase)
      all.forEach((j) =>
        act(icons[j], () => {
          s.scout = j
          s.phase = 1
          s.t = 0
        }),
      )
    else if (s.phase === 1) {
      v.help += ' ' + icons[s.scout]
      for (let a of ['Yes', 'No'])
        act(a, () => {
          s.votes.push(a)
          if (!next()) {
            let approved = s.votes.filter((x) => x === 'Yes').length > n / 2
            s.votes = []
            s.phase = approved ? 2 : 0
            s.t = approved ? s.scout : (s.scout + 1) % n
          }
        })
    } else if (s.phase === 2) {
      for (let a of ['Complete', 'Divert'])
        act(a, () => {
          let bad = t === s.spy && a === 'Divert'
          s.score[+bad]++
          s.log = bad ? 'Mission diverted' : 'Supplies secured'
          s.phase = ++s.round >= 3 ? 3 : 0
          s.t = s.phase ? 0 : (t + 1) % n
        })
    } else
      all.forEach((j) =>
        act(icons[j], () => {
          s.votes.push(j)
          if (!next()) {
            let won = s.votes.filter((x) => x === s.spy).length > n / 2 && s.score[0] >= 2
            all.filter((p) => (won ? p !== s.spy : p === s.spy)).forEach((p) => score(p))
            end((won ? 'Crew wins' : 'Saboteur wins') + ' • ' + icons[s.spy])
          }
        }),
      )
    return
  }
  if (g === 71 || g === 72) {
    let pair = pick(s, [
      ['Fly', 'Breathe underwater'],
      ['Beach', 'Snow'],
      ['Always sing', 'Always dance'],
      ['Sunrise', 'Sunset'],
      ['Read minds', 'Stop time'],
      ['Cake', 'Ice cream'],
      ['Space', 'Deep sea'],
      ['Tiny dragon', 'Giant cat'],
    ])
    v.help =
      g === 71
        ? 'Which would you choose?'
        : 'Most likely to ' +
          pick(s, [
            'adopt a penguin',
            'win a cooking show',
            'start a band',
            'get lost on a walk',
            'build a treehouse',
            'invent a new snack',
          ]) +
          '?'
    simultaneous()
    ;(g === 71 ? pair : all.map((j) => icons[j])).forEach((x, j) =>
      act(x, () => {
        s.votes[i] = j
        if (respond(i, j)) {
          let totals = (g === 71 ? pair : all).map((_, k) => s.votes.filter((v) => v === k).length)
          all.filter((p) => totals[s.votes[p]] === Math.max(...totals)).forEach((p) => score(p))
          s.log = (g === 71 ? pair : all.map((j) => icons[j]))
            .map((x, k) => x + ' ×' + totals[k])
            .join(' · ')
          if (++s.round === 5) end(s.log)
          s.index++
          s.votes = []
          s.t = 0
        }
      }),
    )
    return
  }
  if (g === 73) {
    if (!s.phase) {
      v.help = 'Tell ' + ['one truth', 'another truth', 'a fib'][s.used.length] + ' • keep it light'
      text('Save', (x) => {
        s.used.push(x)
        if (s.used.length === 3) {
          s.options = shuffle(s.used)
          s.phase = 1
          next()
        }
      })
    } else {
      v.help = 'Spot the fib'
      s.options.forEach((x) =>
        act(x, () => {
          score(x === s.used[2] ? t : 0)
          if (!next()) end('Fib • ' + s.used[2])
        }),
      )
    }
    return
  }
  const prompt = pick(s, clues).split(' •')[0]
  if (!s.phase) {
    v.help = {
      65:
        'What would you pack for ' +
        pick(s, ['the moon', 'a rainy picnic', 'a desert island', 'a midnight adventure']) +
        '?',
      66: 'Write a caption for this scene',
      67: 'Secretly name a famous person',
      68:
        'What is both ' +
        pick(s, [
          'tiny and powerful',
          'sweet and sticky',
          'quiet and terrifying',
          'silly and brave',
        ]) +
        '?',
      75: 'Draw a ' + prompt,
    }[g]
    if (g === 66)
      v.scene = pick(s, [
        'kitchen-rush',
        'pantry-heist',
        'island-rescue',
        'marble-mayhem',
        'ice-cream-empire',
      ])
    simultaneous()
    const submit = (x) => {
      s.used[i] = x
      if (respond(i, x)) {
        s.order = shuffle(all)
        s.phase = 1
        s.t = 0
      }
    }
    if (g === 75) {
      v.lines = s.ink[i] || []
      act(
        'Stroke',
        (a) => {
          if (
            Array.isArray(a) &&
            a.length <= 401 &&
            a.every((x) => Number.isInteger(x) && x >= 0 && x <= 600) &&
            s.ink[i].length < 32
          )
            s.ink[i].push(a.filter((_, j) => !j || (j - 1) % 8 < 2))
        },
        -1,
        1,
        'draw',
      )
      act('Undo', () => s.ink[i].pop())
      act('Submit sketch', () => submit(prompt))
    } else text('Submit', submit)
    return
  }
  if ([65, 67].includes(g)) {
    let owner = s.order[s.round]
    v.help = 'Who wrote “' + s.used[owner] + '”?'
    all.forEach((j) =>
      act(icons[j], () => {
        if (j === owner && t !== owner) score(t)
        if (!next()) {
          s.log = icons[owner] + ' • ' + s.used[owner]
          if (++s.round === n) end(s.log)
        }
      }),
    )
  } else {
    v.help = 'Vote for your favourite'
    if (g === 75)
      v.gallery = s.order.map((p, k) => ({ word: 'Sketch ' + (k + 1), lines: s.ink[p] }))
    s.order.forEach((p, k) => {
      if (p !== t)
        act(g === 75 ? 'Sketch ' + (k + 1) : s.used[p], () => {
          score(p)
          if (!next()) {
            if (g === 75) s.gallery = all.map((p) => ({ word: icons[p], lines: s.ink[p] }))
            end(s.used.map((x, k) => icons[k] + ' ' + x).join(' • '))
          }
        })
    })
  }
}
