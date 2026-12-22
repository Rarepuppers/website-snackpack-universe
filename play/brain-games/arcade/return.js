'use strict'
// Only copy filter values. The destination always stays in the private arcade.
{
  const filters = new URLSearchParams(new URLSearchParams(location.search).get('browse') || '')
  const link = document.querySelector('.arcade-return')
  const url = new URL(link.href)
  for (const key of ['back','vol','type','show']) {
    if (filters.has(key)) url.searchParams.set(key, filters.get(key))
  }
  link.href = url.href
  // Related games sit after play. Bring the new game back into view on a tab switch.
  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0)
    const title = document.querySelector('h1')
    if (title) {
      title.tabIndex = -1
      title.focus({preventScroll: true})
    }
  })
}
