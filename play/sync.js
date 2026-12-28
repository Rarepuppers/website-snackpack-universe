import { library } from './library-data.js'
const api = window.SPAccount
const storage = () => (sessionStorage.getItem('sp_tab_only') ? sessionStorage : localStorage)
const get = (key, d) => {
  try {
    return JSON.parse(storage().getItem(key)) ?? d
  } catch {
    return d
  }
}
const put = (key, v) => storage().setItem(key, JSON.stringify(v))
const account = () => api.signedIn() && api.cached()?.profile?.libraryKey
let chain = Promise.resolve()
export function refresh(changes = {}) {
  const key = account()
  if (!key) return Promise.resolve({})
  const task = async () => {
    if (account() !== key) return {}
    const queue = 'arc-queue-' + key
    const request = (changes) => api.arcade({ action: 'settings', changes })
    let { items } = await request([])
    if (account() !== key) return {}
    const on = changes.sync ?? items.sync?.value
    const snapshot = on ? get(queue, []) : []
    const edits = Object.fromEntries(
      snapshot.filter(([id]) => Object.hasOwn(library, id)).map(([id, v]) => ['star:' + id, v]),
    )
    if (items.history?.value && changes.history == null) {
      const newest = get('sp_recent', [])[0]?.slug
      const recent = items.recent?.value || []
      if (newest && Object.hasOwn(library, newest) && recent[0] !== newest)
        changes.recent = [newest, ...recent.filter((g) => g !== newest)].slice(0, 12)
    }
    const list = Object.entries({ ...edits, ...changes }).map(([item, value]) => ({
      item,
      value,
      version: items[item]?.version || 0,
    }))
    while (list.length) {
      const data = await request(list.splice(0, 60))
      items = data.items
      if (data.conflicts.length)
        throw Error('Another device changed this library. Refresh to retry.')
    }
    if (key !== account()) return {}
    const left = get(queue, []).slice(snapshot.length)
    const stars = new Set(
      Object.keys(items)
        .filter((k) => k.startsWith('star:') && items[k].value)
        .map((x) => x.slice(5)),
    )
    for (const [id, v] of left) v ? stars.add(id) : stars.delete(id)
    put('arc-daily-' + key, !!items.daily?.value)
    put(queue, left)
    put('arc-stars-' + key, [...stars])
    put('arc-sync-' + key, !!on)
    put('arc-prefs-' + key, {
      portrait: items.portrait?.value,
      plan: items.plan?.value,
      visual: items.visual?.value,
    })
    window.dispatchEvent(new Event('library-updated'))
    return { items, stars: [...stars], on, key }
  }
  chain = chain.catch(() => {}).then(task)
  return chain
}
window.addEventListener('online', () => refresh().catch(() => {}))
