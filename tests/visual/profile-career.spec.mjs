import { test, expect } from '@playwright/test'

test('profile separates personal finishes from opt-in standings and clears them on sign-out', async ({
  page,
}) => {
  await page.route('**/play/profile/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main id="career"></main><script type="module" src="career.js"></script>',
    }),
  )
  await page.addInitScript(() => {
    window.arcadeProfile = { profile: {} }
    window.actions = []
    window.SPAccount = {
      session: () => 'local-fixture',
      arcade: async ({ action, on }) => {
        window.actions.push(action)
        if (action === 'careerJoin') return { joined: on }
        if (action === 'careerBoard') return { week: 0, rows: [] }
        return {
          today: 100,
          online: [],
          recent: [
            {
              game: 'chess',
              d: 100,
              finishes: 3,
              victories: 2,
              draws: 0,
              cooperative: 0,
              run: '-WW',
              last: 8640000000,
            },
          ],
          joined: false,
          records: [
            {
              game: 'keepy-uppy',
              all: { finished: 1, best: 80 },
              days: { 99: { finished: 1, best: 80 } },
            },
          ],
        }
      },
    }
  })
  await page.goto('/play/profile/')
  await expect(page.locator('#career-overview')).toContainText('35 XP')
  await page.locator('a[href="#career-records"]').click()
  await page.selectOption('#career-range', '7')
  await expect(page.locator('#career-stats')).toContainText(
    'Win streak 2 · best 2 (7d)',
  )
  await expect(page.locator('#career-stats')).toContainText('Best 80')
  await page.fill('#career-search', 'chess')
  await expect(page.locator('#career-stats li:visible')).toHaveCount(1)
  await page.locator('a[href="#competition"]').click()
  await expect(page.locator('#season-join')).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.locator('#season-game option')).toHaveCount(3)
  expect(await page.evaluate(() => window.actions)).toEqual(['career'])
  await page.locator('#season-join').click()
  await expect(page.locator('#season-join')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.locator('#season-load').click()
  await expect(page.locator('#season-message')).toContainText(
    'No qualifying wins',
  )
  await page.evaluate(() => window.dispatchEvent(new Event('career-clear')))
  await expect(page.locator('#career')).toBeEmpty()
})

test('real profile at phone and desktop widths keeps signed-out activity private', async ({
  page,
}) => {
  const privateCalls = []
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/me'))
      privateCalls.push(r.method())
  })
  await page.route('**/catalog', (route) =>
    route.fulfill({
      json: {
        googleClientId: 'local-fixture',
        avatars: [],
        badges: [],
        adjectives: [],
        nouns: [],
        numbers: [],
      },
    }),
  )
  await page.goto('/play/profile/')
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.locator('#pf-signin')).toBeVisible()
    await expect(page.locator('#career')).toBeHidden()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
  expect(privateCalls).toEqual([])
  expect(errors).toEqual([])
})

test('a real Brain Games finish survives reload once and guest records can be cleared independently', async ({
  page,
}) => {
  const privateCalls = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/me'))
      privateCalls.push(r.method())
  })
  await page.route('**/catalog', (route) =>
    route.fulfill({ json: { googleClientId: 'fixture' } }),
  )
  const path = '/play/brain-games/fifteen-puzzle/'
  await page.goto(path)
  await page.evaluate(() => {
    const board = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15]
    localStorage.setItem(
      'sp.port.fifteen-puzzle.v1',
      JSON.stringify({
        mode: 'classic',
        state: {
          board,
          history: [],
          route: [15],
          initial: board,
          solution: [15],
        },
        finished: false,
      }),
    )
  })
  await page.reload()
  await page.waitForFunction(() => !!window.SPAccount?.finish)
  await page.locator('#tile-15').click()
  const read = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('sp.device.record.fifteen-puzzle'))
          ?.all,
    )
  await expect.poll(read).toMatchObject({ wins: 1, finished: 1, fewest: 1 })
  await page.reload()
  await expect(page.locator('#status')).toContainText('Solved')
  expect((await read()).finished).toBe(1)
  await page.goto('/play/profile/')
  await page.locator('#device-records summary').click()
  await expect(page.locator('#device-list')).toContainText('Fewest moves 1')
  await page.locator('#device-save').uncheck()
  page.once('dialog', (d) => d.accept())
  await page.locator('#clear-device-records').click()
  await expect(page.locator('#device-list')).toContainText('No guest results')
  expect(
    await page.evaluate(
      () => !!localStorage.getItem('sp.port.fifteen-puzzle.v1'),
    ),
  ).toBe(true)
  expect(privateCalls).toEqual([])
})
