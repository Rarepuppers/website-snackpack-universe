'use strict'
// Only copy filter values. The destination always stays in the private arcade.
{
  const filters = new URLSearchParams(new URLSearchParams(location.search).get('browse') || '')
  const link = document.querySelector('.arcade-return')
  const url = new URL(link.href)
  for (const key of ['q','vol','type','show']) {
    if (filters.has(key)) url.searchParams.set(key, filters.get(key))
  }
  link.href = url.href
}
