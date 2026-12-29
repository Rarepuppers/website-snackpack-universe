import { test, expect } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.route('https://static.cloudflareinsights.com/**', (r) => r.abort())
  page.on('pageerror', (e) => {
    throw e
  })
})
test('both football searches surface the entire collection', async ({
  page,
}) => {
  await page.goto('/play/')
  for (const q of ['soccer', 'football']) {
    await page.getByRole('searchbox').first().fill(q)
    await expect(page.locator('#games a.game-tile:visible')).toHaveCount(11)
  }
})
test('Cup enrolment, retry, reload, out-of-order result and title defence', async ({
  page,
}) => {
  await page.goto('/play/football/')
  await expect(page.locator('#lineup a')).toHaveCount(11)
  await page.locator('#ladder a').click()
  await expect(page.locator('.fc.strip').first()).toContainText('Cup ·')
  await page.evaluate(() => FC.result(4))
  expect(await page.evaluate(() => FC.read('cup', null))).toBeNull()
  await page.goto('/play/penalty-shootout/?cup')
  await page.evaluate(() => FC.result(1))
  expect(await page.evaluate(() => FC.read('cup', null))).toBeNull()
  for (let i = 0; i < 8; i++) {
    await page.goto('/play/football/')
    await page.locator('#ladder a').click()
    await expect(page.locator('.fc.strip').first()).toContainText('Cup ·')
    await page.evaluate(() => FC.result(FC.stage[3]))
    expect(await page.evaluate(() => FC.read('cup').step)).toBe(i + 1)
  }
  await page.goto('/play/football/')
  await expect(page.locator('#medals')).toContainText('1 cup')
  await page.locator('#again').click()
  await expect(page.locator('#medals')).toContainText('0/8')
})
for (const width of [320, 390, 1200])
  test('Kickabout controls and layout ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/play/kickabout/')
    await page.locator('#start').click()
    await page.keyboard.down('KeyD')
    await page.keyboard.down('KeyK')
    await expect(page.locator('#clock')).toHaveText('1:29')
    await page.keyboard.up('KeyD')
    await page.keyboard.up('KeyK')
    await page.locator('#pause').click()
    await expect(page.locator('#pause')).toHaveText('Resume')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy()
    await page.screenshot({ path: test.info().outputPath('field' + width + '.png') })
    await page.locator('#pause').click()
    await page.locator('#quit').click()
    await expect(page.locator('#start')).toBeVisible()
  })
test('kit tour and picture sprint', async ({ page }) => {
  await page.goto('/play/flag-frenzy/')
  await page.getByText(/World tour/).click()
  await page.locator('details.fc button').click()
  await expect(page.locator('details.fc button')).toHaveText('Next')
  await page.goto('/play/soccer-trivia-sprint/')
  await page.locator('[data-category=kits]').evaluate((b) => b.click())
  await expect(page.locator('#trivia-question svg')).toBeVisible()
})
test('local penalty choices are held until both lock in', async ({ page }) => {
  await page.goto('/play/penalty-shootout/?duel')
  const buttons = page.locator('#pk-pad button')
  await buttons.first().click()
  await expect(page.locator('#pk-status')).toContainText('Pass to player two')
  await buttons.last().click()
  await expect(page.locator('#pk-you')).toHaveText('1')
})
test('daily replay has identical starting targets and score comparison', async ({
  page,
}) => {
  await page.goto('/play/target-shooting-arena/?matchday')
  const values = () => page.evaluate(() => [FC.random(), FC.random()])
  const initial = await values()
  await page.reload()
  expect(await values()).toEqual(initial)
})
test('collection fits on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/play/football/')
  await page.screenshot({ path: test.info().outputPath('collection.png') })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy()
})
test('Cup advances from real Keepy-Uppy touches and a drop', async ({
  page,
}) => {
  await page.clock.install()
  await page.goto('/play/keepy-uppy/?cup')
  for (let i = 0; i < 5; i++) {
    await page.locator('#ku-kick').click()
    await page.clock.runFor(120)
  }
  await page.clock.runFor(4000)
  await expect(page.locator('#fc-result')).toContainText('Through to')
})
test('Kickabout plays through to a real final whistle', async ({ page }) => {
  // Render at 10 Hz for the long match. Physics still advances at 50 Hz.
  await page.clock.install()
  await page.addInitScript(() => {
    window.requestAnimationFrame = (cb) =>
      setTimeout(() => cb(performance.now()), 100)
  })
  await page.goto('/play/kickabout/')
  await page.locator('#start').click()
  await page.clock.runFor(119000)
  await expect(page.locator('#fc-result')).toBeVisible()
})
test('practice flight and slow motion', async ({ page }) => {
  await page.goto('/play/free-kick-curl/?training')
  await page.locator('#fk-shoot').click()
  await expect(page.locator('.fc .replay')).toBeVisible()
  await page.locator('.fc .replay').click()
  await expect(page.locator('dialog.fc canvas')).toBeVisible()
})

test('Matchday changes grounds and ball skins without restarting, then carries the ground into the Cup', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() =>
    localStorage.setItem('fc.record.keepy-uppy', '10'),
  )
  await page.goto('/play/keepy-uppy/')
  expect(await page.evaluate(() => Matchday.loaded)).toBe(true)
  await page.evaluate(
    () => new Promise((resolve) => SnackSoccerAssets.onReady(resolve)),
  )
  const frame = () => page.locator('#ku-canvas').evaluate((c) => c.toDataURL())
  const pick = async (key, count) => {
    const images = new Set()
    for (let i = 0; i < count; i++) {
      await page
        .locator('[data-fc=' + key + ']')
        .selectOption(String(i), { force: true })
      images.add(await frame())
    }
    expect(images.size).toBe(count)
  }
  await pick('ground', 6)
  await pick('ball', 3)
  await page.goto('/play/football/')
  await expect(page.locator('[data-fc=ground]')).toHaveValue('5')
  await expect(page.locator('.matchday-banner')).toBeVisible()
})
test('Missing Matchday players fall back to the original human art and allow a penalty', async ({
  page,
}) => {
  await page.route('**/football/players.webp', (r) => r.abort())
  const actors = page.waitForResponse(
    (r) => r.url().includes('/soccer-actors.') && r.ok(),
  )
  await page.goto('/play/penalty-shootout/')
  expect(await page.evaluate(() => Matchday.loaded)).toBe(false)
  await actors
  await page.evaluate(
    () => new Promise((resolve) => SnackSoccerAssets.onReady(resolve)),
  )
  await page.locator('#pk-pad button').first().click()
  await expect(page.locator('#pk-role')).toHaveText('Dive to save')
})
