// A separate practice deck leaves the 2026 daily sequence and streak untouched.
const kits = [
  ['Italy', '#1264db', '#fff', 'Four men’s world titles through 2022', 'Rome'],
  ['Hungary', '#ba1235', '#18874d', 'Finalists in 1938 and 1954', 'Budapest'],
  ['Chile', '#e92940', '#1647b5', 'Hosted the 1962 finals', 'Santiago'],
  ['Wales', '#cc1433', '#fff', 'Reached the quarter-finals in 1958', 'Cardiff'],
  ['Greece', '#fff', '#147adc', 'European champions in 2004', 'Athens'],
  ['Denmark', '#d91a35', '#fff', 'European champions in 1992', 'Copenhagen'],
  [
    'Cameroon',
    '#01854a',
    '#fae04b',
    'Reached the quarter-finals in 1990',
    'Yaoundé',
  ],
  [
    'Nigeria',
    '#6bbb38',
    '#fff',
    'Won men’s Olympic football gold in 1996',
    'Abuja',
  ],
  ['Peru', '#fff', '#e72542', 'Reached the quarter-finals in 1970', 'Lima'],
  ['China', '#ce1d19', '#ffcf44', 'Played in the 2002 finals', 'Beijing'],
  ['Costa Rica', '#e42041', '#113083', 'Quarter-finalists in 2014', 'San José'],
  [
    'Jamaica',
    '#ffdc21',
    '#087b4a',
    'Made their men’s finals debut in 1998',
    'Kingston',
  ],
  ['Brazil', '#ffdc22', '#07944a', 'Won their fifth title in 2002', 'Brasília'],
  ['Japan', '#1532a1', '#fff', 'Co-hosted the 2002 finals', 'Tokyo'],
  [
    'France',
    '#143299',
    '#ed2134',
    'Lifted the trophy in 1998 and 2018',
    'Paris',
  ],
  [
    'Spain',
    '#d32b28',
    '#ffdc21',
    'Won their first men’s title in 2010',
    'Madrid',
  ],
]
function shirt([, body, trim]) {
  return (
    '<svg width="106" height="94" viewBox="0 0 106 94" role="img" aria-label="Shirt colours"><path d="M34 8L6 24L15 45L28 40V85H78V40L91 45L100 24L72 8Q53 30 34 8Z" fill="' +
    body +
    '" stroke="' +
    trim +
    '" stroke-width="5"/><path d="M34 15L74 70" stroke="' +
    trim +
    '" stroke-width="7"/></svg>'
  )
}
if (FC.slug === 'flag-frenzy') {
  const panel = document.createElement('details')
  panel.className = 'fc strip'
  panel.innerHTML =
    '<summary>World tour · 16 historic teams</summary><small>Men’s football · practice outside the 2026 daily</small><div></div>'
  document.querySelector('.game-stage').before(panel)
  let i = 0,
    score = 0
  const deck = [...kits]
  for (let j = deck.length - 1; j > 0; j--) {
    let k = Math.floor(Math.random() * (j + 1))
    ;[deck[k], deck[j]] = [deck[j], deck[k]]
  }
  function render() {
    const target = deck[i],
      view = panel.querySelector('div')
    if (!target) {
      view.innerHTML =
        '<p>Tour complete · ' + score + '/16</p><button>Another tour</button>'
      view.querySelector('button').onclick = () => {
        score = i = 0
        render()
      }
      return
    }
    view.innerHTML =
      shirt(target) +
      '<p>Kit clue ' +
      (i + 1) +
      '/16 · ' +
      target[3] +
      '</p><select aria-label="Team">' +
      kits
        .map((k) => k[0])
        .sort()
        .map((s) => '<option>' + s + '</option>')
        .join('') +
      '</select> <button>Guess</button><p role="status"></p>'
    const b = view.querySelector('button')
    b.onclick = () => {
      const ok = view.querySelector('select').value === target[0]
      score += Number(ok)
      view.querySelector('[role=status]').textContent =
        (ok ? 'Correct! ' : 'It was ') + target[0] + ' · ' + target[4]
      b.textContent = 'Next'
      b.onclick = () => {
        i++
        render()
      }
    }
  }
  render()
}
