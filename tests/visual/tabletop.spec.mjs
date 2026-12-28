import {test,expect} from '@playwright/test'

test('Surakarta keeps counters apart and traces the actual capture rail',async({page})=>{
  await page.setViewportSize({width:360,height:760})
  await page.goto('/play/brain-games/surakarta/')
  await expect(page.locator('.bd-piece')).toHaveCount(24)
  const gap=await page.locator('.bd-piece').evaluateAll(pieces=>{
    const [a,b]=pieces.map(p=>p.getBoundingClientRect())
    return b.left-a.right
  })
  expect(gap).toBeGreaterThan(2)
  await page.evaluate(()=>{
    const key='sp.port.surakarta.v1',saved=JSON.parse(localStorage.getItem(key))
    saved.state.pos.fill(0)
    saved.state.pos[11]=1
    saved.state.pos[4]=2
    localStorage.setItem(key,JSON.stringify(saved))
  })
  await page.reload()
  await page.locator('#spot-11').click()
  await expect(page.locator('.capture-rail').first()).toHaveAttribute('d',/A10\.4/)
  await page.locator('#spot-4').click()
  await expect(page.locator('#spot-4 .coral')).toHaveCount(1)
  await expect(page.locator('.bd-piece')).toHaveCount(1)
})

test('Mancala renders the stones and sows only after confirmation',async({page})=>{
  await page.goto('/play/brain-games/mancala/')
  await expect(page.locator('.pit .gem')).toHaveCount(48)
  const pit=page.locator('[data-pit="2"]')
  await pit.click()
  await expect(pit).toHaveText('4')
  await page.getByRole('button',{name:'Sow 4 stones'}).click()
  await expect(pit).toHaveText('0')
  await expect(page.locator('.store.you')).toContainText('1')
  await expect(page.locator('.pit .gem:not(.flight)')).toHaveCount(47)
})

test('surface and motion preferences persist independently of the game mode',async({page})=>{
  await page.goto('/play/brain-games/nine-mens-morris/')
  await page.getByRole('button',{name:'Table settings'}).click()
  await page.getByRole('button',{name:'Ceramic'}).click()
  await page.getByRole('combobox',{name:'Motion'}).selectOption('off')
  await page.getByRole('button',{name:'Done'}).click()
  await page.locator('#new').click()
  await expect(page.locator('dialog select')).not.toHaveValue('off')
  await page.goto('/play/brain-games/farkle/')
  await expect(page.locator('body')).toHaveAttribute('data-surface','tiles')
  await expect(page.locator('body')).toHaveAttribute('data-motion','off')
  await page.getByRole('button',{name:'Roll six dice'}).click()
  await expect(page.locator('.part.die')).toHaveCount(6)
  expect(await page.locator('#table').evaluate(t=>t.getAnimations({subtree:true}).length)).toBe(0)
})
