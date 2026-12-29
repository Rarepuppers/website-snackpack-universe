export function connect() {
  const host = document.getElementById('fc-host')
  if (!host) return
  host.onclick = () => {
    location.search = '?room=' + crypto.randomUUID().replaceAll('-', '')
  }
  if (!FC.room) {
    if (new URLSearchParams(location.search).has('host')) host.click()
    return
  }
  host.hidden = true
  const status = document.getElementById('fc-online')
  const game =
    document.querySelector('.game-stage') || document.getElementById('kick')
  status.hidden = false
  status.innerHTML =
    '<span>Joining…</span> <button>Copy invitation</button> <a href="./">Leave</a>'
  const label = status.querySelector('span')
  status.querySelector('button').onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(location.href)
      e.target.textContent = 'Copied'
    } catch {
      prompt('Invite link', location.href)
    }
  }
  if (!/^[a-f0-9]{32}$/.test(FC.room)) {
    label.textContent = 'Invalid invitation'
    return
  }
  game.inert = true
  const ws = new WebSocket(
    'wss://snackpack-football.snackpackuniverse.workers.dev/' +
      FC.slug +
      '/' +
      FC.room,
  )
  let finished = false
  ws.onopen = () => (label.textContent = 'Waiting for a friend')
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.start) {
      game.inert = false
      FC.send = (data) => {
        if (ws.readyState === 1) ws.send(JSON.stringify(data))
      }
      label.textContent = 'Player ' + (m.seat + 1) + ' · Friendly'
      if (!['kickabout', 'penalty-shootout'].includes(FC.slug)) {
        game.querySelector('[id$="-new"]')?.click()
        if (FC.slug === 'keepy-uppy') label.textContent += ' · 60s rally'
        label.textContent += ' · Compare your first scores'
      }
    }
    if (m.scores) {
      const [a, b] = m.scores
      finished = a != null && b != null
      label.textContent =
        'P1 ' +
        (a ?? '…') +
        ' – ' +
        (b ?? '…') +
        ' P2' +
        (finished
          ? a === b
            ? ' · Draw'
            : a > b
              ? ' · P1 wins'
              : ' · P2 wins'
          : '')
    }
    if (m.done || m.match?.done) finished = true
    document.dispatchEvent(new CustomEvent('friendly', { detail: m }))
  }
  ws.onclose = () => {
    if (!finished) {
      game.inert = true
      label.textContent = 'Room closed or unavailable. Start another friendly.'
    }
  }
  addEventListener('pagehide', () => ws.close(), { once: true })
}
