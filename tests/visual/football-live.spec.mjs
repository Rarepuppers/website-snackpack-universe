import { test, expect } from '@playwright/test'
test.skip(
  process.env.FOOTBALL_LIVE !== '1',
  'Explicit two-client verification against the deployed referee',
)
for (const game of [
  'kickabout',
  'penalty-shootout',
  'keepy-uppy',
  'target-shooting-arena',
  'crossbar-challenge',
  'free-kick-curl',
  'dribble-rush',
  'soccer-trivia-sprint',
]) {
  test('private match ' + game, async ({ browser, baseURL }) => {
    const players = await Promise.all([browser.newPage(), browser.newPage()])
    const errors = []
    const origin = 'https://www.snackpackuniverse.com'
    const invite =
      origin +
      '/play/' +
      game +
      '/?room=' +
      crypto.randomUUID().replaceAll('-', '')
    try {
      for (const p of players) {
        p.on('pageerror', (e) => errors.push(e.message))
        // Test the build being prepared for Pages against the deployed football service.
        await p.route(origin + '/**', async (route) => {
          const response = await route.fetch({
            url: route.request().url().replace(origin, baseURL),
          })
          await route.fulfill({ response })
        })
        await p.route('https://static.cloudflareinsights.com/**', (r) =>
          r.abort(),
        )
        await p.goto(invite)
      }
      for (const p of players)
        await expect(p.locator('#fc-online')).toContainText('Player', {
          timeout: 10000,
        })
      if (game === 'penalty-shootout') {
        await players[0].locator('#pk-pad button').first().click()
        await players[1].locator('#pk-pad button').last().click()
        for (const p of players)
          await expect
            .poll(async () =>
              p.evaluate(
                () =>
                  Number(document.querySelector('#pk-you').textContent) +
                  Number(document.querySelector('#pk-cpu').textContent),
              ),
            )
            .toBe(1)
      } else if (game === 'kickabout') {
        for (const p of players)
          await expect(p.locator('#clock')).not.toHaveText('1:30')
      } else {
        await players[0].evaluate(() => FC.result(31))
        await players[1].evaluate(() => FC.result(32))
        for (const p of players)
          await expect(p.locator('#fc-online')).toContainText('wins')
      }
      expect(errors).toEqual([])
    } finally {
      await Promise.all(players.map((p) => p.close()))
    }
  })
}
