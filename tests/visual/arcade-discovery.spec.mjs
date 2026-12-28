import { test, expect } from '@playwright/test'

for (const width of [375, 1280]) {
  test('Arcade navigation, game rules and guide links fit at '+width,async({page})=>{
    await page.setViewportSize({width,height:820})
    const check = async path=>{
      await page.goto(path)
      await page.evaluate(()=>document.fonts.ready)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await expect(page.locator('h1').first()).toBeVisible()
    }
    await check('/play/')
    await expect(page.locator('.game-directory a')).toHaveCount(14)
    await expect(page.locator('[data-support]')).toBeVisible()
    await check('/play/together/oware/')
    await page.locator('summary').filter({hasText:'How to play Oware'}).click()
    await expect(page.locator('.night-guide')).toContainText('25 seeds')
    await check('/guides/how-to-play-oware/')
    await expect(page.locator('main .btn').first()).toHaveAttribute('href','/play/together/oware/')
    await check('/guides/free-card-games/')
    await expect(page.locator('main li')).toHaveCount(6)
  })
}
