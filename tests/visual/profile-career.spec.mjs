import { test, expect } from '@playwright/test'

test('profile separates personal finishes from opt-in standings and clears them on sign-out', async ({page}) => {
  await page.route('**/play/profile/', route => route.fulfill({
    contentType: 'text/html',
    body: '<main id="career"></main><script type="module" src="career.js"></script>'
  }))
  await page.addInitScript(() => {
    window.arcadeProfile = {profile: {}}
    window.actions = []
    window.SPAccount = {
      session: () => 'local-fixture',
      arcade: async ({action, on}) => {
        window.actions.push(action)
        if (action === 'careerJoin') return {joined:on}
        if (action === 'careerBoard') return {week:0, rows:[]}
        return {
          today: 100, online: [], recent: [], joined: false,
          records: [{ game:'keepy-uppy', all:{finished:1, best:80}, days:{99:{finished:1,best:80}} }]
        }
      }
    }
  })
  await page.goto('/play/profile/')
  await expect(page.locator('#career-overview')).toContainText('35 XP')
  await page.locator('a[href="#competition"]').click()
  await expect(page.locator('#season-join')).toHaveAttribute('aria-pressed','false')
  await expect(page.locator('#season-game option')).toHaveCount(3)
  expect(await page.evaluate(() => window.actions)).toEqual(['career'])
  await page.locator('#season-join').click()
  await expect(page.locator('#season-join')).toHaveAttribute('aria-pressed','true')
  await page.locator('#season-load').click()
  await expect(page.locator('#season-message')).toContainText('No qualifying wins')
  await page.evaluate(() => window.dispatchEvent(new Event('career-clear')))
  await expect(page.locator('#career')).toBeEmpty()
})

test('real profile at phone and desktop widths keeps signed-out activity private', async ({page}) => {
  const privateCalls = []
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/me')) privateCalls.push(r.method()) })
  await page.route('**/catalog', route => route.fulfill({json: {googleClientId: "local-fixture", avatars: [], badges: [], adjectives: [], nouns: [], numbers: []}}))
  await page.goto('/play/profile/')
  for (const width of [320, 1280]) {
    await page.setViewportSize({width, height: 800})
    await expect(page.locator('#pf-signin')).toBeVisible()
    await expect(page.locator('#career')).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(privateCalls).toEqual([])
  expect(errors).toEqual([])
})
