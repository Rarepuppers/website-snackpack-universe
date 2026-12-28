export function pairing(r) {
  const n = r.players.length,
    f = r.format,
    table = r.players.map((p, j) => ({ j, w: 0, l: 0, played: 0 }))
  const matches = r.matches || []
  for (const [a, b, w] of matches) {
    for (const j of [a, b])
      if (table[j]) {
        table[j].played++
        if (j === w) table[j].w++
        else if (w >= 0) table[j].l++
      }
  }
  const ranked = table.sort((a, b) => b.w - a.w || a.l - b.l || a.j - b.j)
  const best = f === 'Best of 3' ? 2 : f === 'Best of 5' ? 3 : 0
  let pair, champion
  if (best) {
    if (ranked[0].w >= best) champion = ranked[0].j
    else pair = [0, 1]
  } else if (f === 'King of the Table') {
    let last = matches.at(-1),
      king = last && last[2] >= 0 ? last[2] : 0
    let next = table.filter((x) => x.j !== king).sort((a, b) => a.played - b.played)[0]
    if (next) pair = [king, next.j]
  } else if (f === 'Single elimination' || f === 'Double elimination') {
    let live = table
      .filter((p) => p.l < (f === 'Double elimination' ? 2 : 1))
      .sort((a, b) => a.played - b.played || a.l - b.l)
    if (live.length === 1) champion = live[0].j
    else pair = live.slice(0, 2).map((p) => p.j)
  } else {
    let order = table
      .slice()
      .sort((a, b) => a.played - b.played || (f === 'Swiss' ? b.w - a.w : a.j - b.j))
    for (let p of order) {
      let q = order.find(
        (x) => x !== p && !matches.some(([a, b]) => [a, b].includes(p.j) && [a, b].includes(x.j)),
      )
      if (q) {
        pair = [p.j, q.j]
        break
      }
    }
    if (!pair || (f === 'Swiss' && matches.length >= Math.ceil(Math.log2(n)) * Math.ceil(n / 2)))
      champion = ranked[0].j
  }
  return { pair, champion, ranked }
}
