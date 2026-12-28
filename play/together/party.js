const prompts =
  'paper kite|steam train|campfire|ferris wheel|windmill|rocking horse|jumping frog|sleepy owl|electric guitar|waterfall|roller skates|balloon dog|snow globe|red panda|moon landing|concert pianist|sleepy dragon|pirate cat|magic carpet|penguin on skates|ice cream truck|robot chef|banana phone|tiny castle|spider web|giant pancake|dancing fish|golden crown|racing snail|hot air balloon|rainbow unicorn|moon rocket|snowman|jellyfish|lighthouse|fire engine|volcano|popcorn|penguin'.split(
    '|',
  )
const places =
  'zoo school beach bakery library aquarium cinema station museum hospital farm castle circus airport campsite'.split(
    ' ',
  )
const facts = [
  ['Keys on a standard piano', 88],
  ['Bones in a typical adult skeleton', 206],
  ['Minutes in a week', 10080],
  ['Faces on a cube', 6],
  ['Squares on a chessboard including larger squares', 204],
  ['Seconds in a day', 86400],
  ['Metres in a marathon', 42195],
  ['Pips on a pair of standard dice', 42],
  ['Teeth in a full adult set including wisdom teeth', 32],
  ['Days in 12 non-leap years', 4380],
]
const definitions = [
  ['petrichor', 'A scent after rain'],
  ['susurrus', 'A whispering rustle'],
  ['apricity', 'Warmth of winter sun'],
  ['aglet', 'Tip of a shoelace'],
  ['glabella', 'Space between eyebrows'],
  ['tittle', 'Dot above a lowercase i'],
  ['brontide', 'Rumble like distant thunder'],
  ['grawlix', 'Symbols replacing a swear word'],
]
export function party({
  s,
  g,
  i,
  t,
  n,
  all,
  init,
  rand,
  shuffle,
  next,
  end,
  v,
  grid,
  act,
  text,
  timer,
  range,
  icons,
  cmd,
}) {
  if (init) {
    s.word = shuffle(g === 5 ? places : prompts)[0]
    s.spy = rand(n)
    s.answers = []
    s.votes = []
    s.lines = []
    s.gallery = []
    s.live = all
    s.deck = shuffle(prompts)
    s.target = rand(11)
    if (g === 3) s.faces = shuffle(range(12)).slice(0, 2)
    if (g === 6) {
      s.roles = shuffle(['Wolf', 'Healer', 'Seer', ...all.slice(3).map(() => 'Villager')])
      s.info = all.map(() => '')
    }
    if (g === 7 || g === 9) s.fact = shuffle(g === 7 ? definitions : facts)[0]
    if (g === 8) {
      s.board = shuffle([...places, ...prompts]).slice(0, 16)
      s.colors = shuffle([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 0, 0, 0, 0, 0])
      s.open = []
      s.lead = [0, 1]
    }
    if (g === 10)
      s.scale = shuffle([
        'Cheap → Priceless',
        'Cold → Hot',
        'Ordinary → Magical',
        'Tiny → Huge',
        'Scary → Adorable',
      ])[0]
    if (g === 11 || g === 13)
      s.topic = shuffle([
        'Picnic food',
        'Pets',
        'Kitchen items',
        'Things at the beach',
        'Things that fly',
        'Things in a garden',
        'Animals',
        'Sports',
        'Things in space',
      ])[0]
    if (g === 12) s.pool = s.deck.slice(0, 6)
    if (g === 13) s.letters = shuffle('ABCDEFGHILMNOPRSTW').slice(0, 10)
    if ([0, 2, 12, 13, 14].includes(g)) timer()
    return
  }
  const me = icons[t],
    award = (p = t, a = 1) => (s.points[p] += a)
  const vote = () => {
    v.help = 'Vote for the hidden player. ' + s.answers.join(' · ')
    all
      .filter((p) => p !== t)
      .forEach((p) =>
        act(icons[p], () => {
          s.votes.push(p)
          next()
          if (!s.t) {
            let total = all.map((j) => s.votes.filter((x) => x === j).length),
              caught =
                total[s.spy] === Math.max(...total) &&
                total.filter((x) => x === total[s.spy]).length === 1
            all.filter((x) => (caught ? x !== s.spy : x === s.spy)).forEach((x) => award(x))
            end(
              icons[s.spy] +
                (caught ? ' was caught! ' : ' escaped! ') +
                s.word +
                ' · ' +
                all.map((x) => icons[x] + ' ' + total[x]).join(' · '),
            )
          }
        }),
      )
  }
  const draw = () => {
    if (!g || i === t) v.lines = s.lines
    v.help = 'Sketch without letters. Tap Done to pass it on.'
    if (i === t) v.secret = s.word
    act(
      'Stroke',
      (line) => {
        if (
          Array.isArray(line) &&
          line.length >= 5 &&
          line.length <= 401 &&
          line.length % 2 &&
          line.every((x) => Number.isInteger(x) && x >= 0 && x <= 600) &&
          s.lines.length < 60
        ) {
          let step = 2 * Math.ceil((line.length - 1) / 100)
          s.lines.push([line[0], ...line.slice(1).filter((_, j) => j % step < 2)])
        }
      },
      -1,
      1,
      'draw',
    )
    act('Undo', () => s.lines.pop())
    act('Done', () => {
      s.gallery.push({ word: s.word, lines: s.lines })
      s.phase = 1
      next()
      if (g && !s.t) finishRelay()
      delete s.deadline
    })
  }
  const finishRelay = () => {
    end('From “' + s.gallery[0].word + '” to “' + s.word + '”')
  }
  if (cmd === 'timeout' && s.deadline && Date.now() >= s.deadline) {
    v.changed = true
    delete s.deadline
    if (g === 0) {
      s.gallery.push({ word: s.word, lines: s.lines })
      s.phase = 1
      next()
    }
    if (g === 14) {
      all.filter((p) => p !== t).forEach((p) => award(p))
      end(me + ' caught the potato!')
    }
    if (g === 2 || g === 12) {
      next()
      if (g === 2 && !s.t) end('Time!')
      else {
        if (g === 2) {
          s.word = s.deck.pop()
          s.show = false
        }
        timer()
      }
    }
    if (g === 13) {
      s.letters.shift()
      next()
      if (!s.letters.length) end(s.answers.join(' · '))
      else timer()
    }
    return
  }
  if (g <= 1) {
    if (!s.phase) return draw()
    if (!g || i === t) v.lines = s.lines
    v.help = g ? 'Caption this drawing.' : 'What is the picture?'
    text(g ? 'Caption' : 'Guess', (x) => {
      if (!g) {
        s.answers.push(me + ' ' + x)
        if (x.toLowerCase() === s.word) {
          award()
          award(0)
          end('Correct! ' + s.word)
        } else if (!next()) end(s.word + ' · ' + s.answers.join(' · '))
        else s.log = s.answers.join(' · ')
      } else {
        s.word = x
        s.gallery.at(-1).caption = x
        s.lines = []
        s.phase = 0
        if (!next()) finishRelay()
      }
    })
    return
  }
  if (g === 2 || g === 12 || g === 14) {
    v.help =
      g === 2
        ? 'Hold the display facing friends. Ask for clues.'
        : g === 14
          ? 'Describe the prompt aloud. Pass when guessed!'
          : ['Describe without naming', 'Mime only', 'Give one word'][s.phase]
    if (g === 2) {
      if (i !== t || s.show) v.forehead = s.word
      act(s.show ? 'Guessed!' : 'Show to friends', () => {
        if (!s.show) {
          s.show = true
          return
        }
        award()
        s.show = false
        s.word = s.deck.pop()
        if (!next()) end('Everybody had a turn!')
        else timer()
      })
    } else {
      if (i === t) v.secret = g === 12 ? s.pool[0] : s.word
      act('Guessed • pass', () => {
        award()
        next()
        if (g === 14) {
          s.word = s.deck.pop()
          if (!s.deck.length) s.deck = shuffle(prompts)
        } else {
          s.pool.shift()
          if (!s.pool.length) {
            if (++s.phase === 3) return end('Three rounds complete')
            s.pool = shuffle(s.deck.slice(0, 6))
          }
          timer()
        }
      })
    }
    return
  }
  if (g === 3) {
    v.help = 'Ask a yes/no question or identify the other fruit.'
    if (i >= 0) v.secret = 'Your fruit ' + icons[s.faces[i]]
    grid(4, icons)
    if (s.q) {
      v.help = s.q
      for (let a of ['Yes', 'No'])
        act(a, () => {
          s.log = s.q + ' • ' + a
          s.q = ''
          next()
        })
    } else {
      text('Ask', (x) => {
        s.q = x
        next()
      })
      icons.forEach((x, j) =>
        act(
          x,
          () =>
            end(
              me + ' guessed ' + x + ' · ' + s.faces.map((k) => icons[k]).join(' '),
              s.faces[1 - t] === j ? t : 1 - t,
            ),
          j,
        ),
      )
    }
    return
  }
  if (g === 4 || g === 5) {
    if (i >= 0) v.secret = i === s.spy ? (g === 5 ? 'Tourist • blend in' : 'Impostor • bluff') : s.word
    if (s.phase) return vote()
    v.help =
      (g === 5 ? 'Describe something you hear here.' : 'Give a subtle clue.') +
      ' ' +
      s.answers.join(' · ')
    text('Clue', (x) => {
      s.answers.push(me + ' ' + x)
      if (!next()) s.phase = 1
    })
    return
  }
  if (g === 6) {
    if (i >= 0) v.secret = s.roles[i] + ' ' + s.info[i]
    const role = s.roles[t]
    v.help =
      (s.phase
        ? 'Discuss and vote out the wolf'
        : i === t
          ? {
              Wolf: 'Choose a victim',
              Healer: 'Protect someone',
              Seer: 'Inspect a player',
              Villager: 'Name a suspect privately as a decoy',
            }[role]
          : 'Night • make a private choice') +
      ' • Remaining ' +
      s.live.map((x) => icons[x]).join(' ')
    const check = () => {
      let wolf = s.roles.indexOf('Wolf'),
        won = !s.live.includes(wolf)
      if (won || s.live.length <= 2) {
        all.filter((p) => (won ? p !== wolf : p === wolf)).forEach((p) => award(p))
        end((won ? 'Village wins' : 'Wolf wins') + ' • Wolf ' + icons[wolf])
      }
    }
    s.live
      .filter((p) => p !== t || (!s.phase && role === 'Healer'))
      .forEach((p) =>
        act(icons[p], () => {
          if (!s.phase) {
            if (role === 'Wolf') s.kill = p
            if (role === 'Healer') s.save = p
            if (role === 'Seer')
              s.info[t] = icons[p] + (s.roles[p] === 'Wolf' ? ' is the wolf' : ' is safe')
          } else s.votes.push(p)
          let j = s.live.indexOf(t) + 1
          if (j < s.live.length) {
            s.t = s.live[j]
            return
          }
          if (s.phase) {
            let out = shuffle(s.live).sort(
              (a, b) => s.votes.filter((x) => x === b).length - s.votes.filter((x) => x === a).length,
            )[0]
            s.live = s.live.filter((x) => x !== out)
            s.log = icons[out] + ' voted out'
            s.votes = []
            s.phase = 0
          } else {
            if (s.kill !== s.save) s.live = s.live.filter((x) => x !== s.kill)
            s.log = s.kill === s.save ? 'Everyone survived' : icons[s.kill] + ' vanished'
            s.save = -1
            s.phase = 1
          }
          s.t = s.live[0]
          check()
        }),
      )
    return
  }
  if (g === 7 || g === 11) {
    v.help = g === 7 ? 'Define “' + s.fact[0] + '”' : 'What comes to mind? ' + s.topic
    if (!s.phase)
      text(g === 7 ? 'Invent a definition' : 'Answer', (x) => {
        s.answers.push(x)
        if (!next()) {
          s.phase = 1
          s.options = shuffle(g === 7 ? [...s.answers, s.fact[1]] : s.answers)
        }
      })
    else {
      v.help += g === 7 ? ' • Choose the real meaning' : ' • Vote for your favourite'
      ;[...new Set(s.options)]
        .filter((x) => g === 11 || x !== s.answers[t] || x === s.fact[1])
        .forEach((x) =>
          act(x, () => {
            s.votes.push(x)
            if (g === 7 && x === s.fact[1]) award(t, 2)
            else all.filter((p) => s.answers[p] === x).forEach((p) => award(p))
            if (!next())
              end(
                (g === 7 ? s.fact.join(' • ') : s.topic) +
                  ' • ' +
                  s.options.map((a) => a + ' ×' + s.votes.filter((b) => a === b).length).join(' · '),
              )
          }),
        )
    }
    return
  }
  if (g === 8) {
    const team = t % 2
    v.help =
      ['Blue', 'Gold'][team] +
      ' • ' +
      (s.phase ? 'Pick a word for “' + s.clue + '”' : 'Give a clue for your colour. Avoid the skull.')
    grid(
      4,
      s.board.map(
        (x, j) =>
          x +
          (s.open.includes(j) || (i === t && !s.phase) ? [' ⚪', ' 🔵', ' 🟡', ' ☠'][s.colors[j]] : ''),
      ),
    )
    if (!s.phase)
      text('Clue', (x) => {
        s.clue = x
        s.phase = 1
        s.t = all.find((j) => j % 2 === team && j !== t)
      })
    else
      s.board.forEach((x, j) => {
        if (!s.open.includes(j))
          act(
            x,
            () => {
              s.open.push(j)
              let c = s.colors[j]
              if (c && c < 3) all.filter((p) => p % 2 === c - 1).forEach((p) => award(p))
              if (c === 3 || Math.max(...s.points) >= 5) {
                if (c === 3) all.filter((p) => p % 2 !== team).forEach((p) => award(p, 6))
                end(c === 3 ? 'Skull!' : 'All signals found!')
              }
              s.lead[team] = t
              s.t = s.lead[1 - team]
              s.phase = 0
            },
            j,
          )
      })
    return
  }
  if (g === 9) {
    v.help = s.fact[0]
    text('Estimate', (x) => {
      if (!Number.isFinite(+x)) return
      s.answers.push(+x)
      if (!next()) {
        let d = s.answers.map((a) => Math.abs(a - s.fact[1]))
        all.filter((p) => d[p] === Math.min(...d)).forEach((p) => award(p))
        if (n === 1) s.points[0] = Math.max(0, 100 - Math.round((100 * d[0]) / s.fact[1]))
        end('Answer ' + s.fact[1] + ' • ' + s.answers.map((a, j) => icons[j] + a).join(' '))
      }
    })
    return
  }
  if (g === 10) {
    v.help = '0 → 10 • ' + s.scale
    if (!t) {
      if (!i) v.secret = 'Target ' + s.target
      text('Give a clue', (x) => {
        s.log = x
        next()
      })
    } else
      range(11).forEach((x) =>
        act(String(x), () => {
          let p = Math.max(0, 4 - Math.abs(x - s.target))
          award(t, p)
          award(0, p / (n - 1))
          if (!next()) {
            s.points[0] = Math.round(s.points[0])
            end(s.log + ' • ' + s.target)
          }
        }),
      )
    return
  }
  v.help = s.topic + ' • starts with ' + s.letters[0] + ' • ' + s.answers.join(' · ')
  text('Submit', (x) => {
    if (x[0].toUpperCase() !== s.letters[0]) return
    award()
    s.answers.push(x)
    s.letters.shift()
    if (!s.letters.length) end(s.answers.join(' · '))
    else {
      next()
      timer()
    }
  })
}
