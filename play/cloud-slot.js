// No automatic import or overwrite. A restore goes through the game's normal resume prompt.
export function install(slot) {
  const api = window.SPAccount
  if (!api?.signedIn() || document.getElementById('sp-cloud')) return
  const host =
    document.querySelector('.game-status')?.parentElement ||
    document.querySelector('main') ||
    document.body
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'sp-cloud'
  button.className = 'btn-game'
  button.textContent = 'Cloud save'
  button.style.cssText =
    'margin:8px;min-height:42px;background:#352443;color:#fff2cd;border-radius:16px;padding:10px 18px;border:1px solid #c39957;cursor:pointer'
  host.append(button)
  const dialog = document.createElement('dialog')
  dialog.style.cssText =
    'width:min(410px,93vw);border:2px solid #c1995a;background:#fff5df;color:#302239;border-radius:24px;padding:24px;line-height:1.5'
  dialog.innerHTML =
    '<form method="dialog"><button style="float:right" aria-label="Close">×</button></form><h2>Cloud save</h2><p role="status"></p><p>One private slot per game. Your device keeps its own saves. Choose the matching game mode before restoring.</p><div style="display:flex;gap:10px;flex-wrap:wrap"></div>'
  document.body.append(dialog)
  const info = dialog.querySelector('p'),
    actions = dialog.querySelector('div')
  const call = (data) => api.arcade({ action: 'cloud', game: slot.game, ...data })
  const pending = 'arc-pending-' + api.cached()?.profile?.libraryKey + '-' + slot.game
  const store = sessionStorage.getItem('sp_tab_only') ? sessionStorage : localStorage
  const describe = (entry) => entry.variant + ' · ' + new Date(entry.updatedAt).toLocaleString()
  const fail = (e) => {
    info.textContent = e.message + ' Reopen to check the latest version.'
  }
  function add(label, fn) {
    const b = button.cloneNode(false)
    b.removeAttribute('id')
    b.textContent = label
    b.onclick = async () => {
      b.disabled = true
      try {
        await fn()
      } catch (e) {
        fail(e)
      } finally {
        b.disabled = false
      }
    }
    actions.append(b)
  }
  async function inspect() {
    actions.replaceChildren()
    const variant = slot.variant()
    const local = slot.read(variant)
    const queued = JSON.parse(store.getItem(pending) || 'null')
    const { save } = await call({})
    const cloud = save?.data ? JSON.parse(save.data) : null
    const rev = save?.rev || 0
    info.textContent =
      'This device · ' +
      (local ? describe(local) : variant + ' · no save') +
      ' / Cloud · ' +
      (cloud ? describe(cloud) : 'empty')
    if (queued) {
      info.textContent +=
        queued.rev === rev
          ? ' · Upload queued'
          : ' · Cloud changed while offline. Compare before replacing.'
      if (queued.rev === rev)
        add('Send queued save', async () => {
          await call(queued)
          store.removeItem(pending)
          await inspect()
        })
      add('Discard queued upload', async () => {
        store.removeItem(pending)
        await inspect()
      })
    }
    if (local)
      add('Save to cloud', async () => {
        if (cloud && !confirm('Replace the cloud slot from ' + describe(cloud) + '?')) return
        const data = JSON.stringify(local)
        if (data.length > 110000) throw Error('Save exceeds the cloud slot size.')
        try {
          await call({ data, rev })
          store.removeItem(pending)
        } catch (e) {
          if (!navigator.onLine) store.setItem(pending, JSON.stringify({ data, rev }))
          throw e
        }
        await inspect()
      })
    if (cloud) {
      if (slot.valid(cloud, variant))
        add('Restore on device', () => {
          if (confirm('Replace this mode’s local save with the cloud copy?')) {
            slot.apply(cloud, variant, local)
            dialog.close()
          }
        })
      else info.textContent += ' · Different mode, expired or incompatible version'
      add('Delete cloud copy', async () => {
        if (confirm('Clear this cloud slot?')) {
          await call({ data: '', rev })
          store.removeItem(pending)
          await inspect()
        }
      })
    }
    store.setItem(pending + '-rev', String(rev))
  }
  button.onclick = async () => {
    slot.save()
    dialog.showModal()
    info.textContent = 'Checking saves…'
    try {
      await inspect()
    } catch (e) {
      fail(e)
      const rev = store.getItem(pending + '-rev'),
        local = slot.read(slot.variant())
      if (local && !navigator.onLine)
        add('Queue upload for review', () => {
          store.setItem(
            pending,
            JSON.stringify({ data: JSON.stringify(local), rev: Number(rev || 0) }),
          )
          info.textContent = 'Queued on this device. Reopen Cloud save when online to confirm.'
        })
    }
  }
}
