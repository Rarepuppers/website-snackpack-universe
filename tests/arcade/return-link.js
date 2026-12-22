'use strict'
// Accept a fixed destination, never a caller-provided return URL.
{
  const filters = new URLSearchParams(new URLSearchParams(location.search).get('browse') || '')
  const link = document.querySelector('.arcade-return')
  const url = new URL(link.href)
  for (const key of ['back','vol','type','show']) {
    if (filters.has(key)) url.searchParams.set(key, filters.get(key))
  }
  const fromHub = filters.get('hub') === '1'
  link.href = fromHub ? '/play/?back=1#games' : url.href
  if (fromHub) link.textContent = '‹ All online games'
}
