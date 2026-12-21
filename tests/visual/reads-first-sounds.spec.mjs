import {test, expect} from '@playwright/test';
import fs from 'node:fs';
const {books} = JSON.parse(fs.readFileSync(new URL('../../data/web-books.json', import.meta.url)));
for (const slug of ['pat-it-pip', 'sip-pip', 'nap-nan', 'sit-tip']) {
  const book = books.find(b => b.id === 'web-' + slug);
  test(slug + ' · six sounds, read aloud, blending and anonymous events', async ({page}) => {
    await page.setViewportSize({width:320,height:720});
    await page.addInitScript(() => {
      window.SP_EVENTS_DEBUG = [];
      window.speechCalls = [];
      window.SpeechSynthesisUtterance = function(text) { this.text = text; };
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>[], speak:u=>window.speechCalls.push(u), cancel() {}
      }});
    });
    await page.goto('/read/'+slug+'/');
    await page.waitForFunction(()=>window.__spReadEvents);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
    const button = name=>page.getByRole('button',{name,exact:true});
    await expect(page.locator('.story-page-card')).toHaveCount(6);
    for (const [i,{text}] of book.pages.entries()) {
      expect(text).toMatch(/^[satpin .!,?]+$/i);
      const card = page.locator('#page-'+(i+1));
      await card.getByRole('button',{name:'Read to me',exact:true}).click();
      await expect.poll(()=>card.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
      expect(await page.evaluate(()=>window.speechCalls.at(-1).text)).toBe(text);
      await page.evaluate(()=>window.speechCalls.at(-1).onend());
    }
    const activity=page.locator('[data-first-sounds]');
    for(const word of book.targetWords){
      const letters=activity.locator('[data-sound-letter]');
      await expect(letters).toHaveText([...word]);
      for (const letter of await letters.all()) await letter.click();
      await expect(activity.locator('[data-sound-status]')).toContainText(word+'.');
      await activity.locator('[data-sound-next]').click();
    }
    await page.locator('a[download][href="./'+slug+'.pdf"]').first().click();
    await button('One page at a time').click();
    for(let n=1;n<6;n++) await button('Next').click();
    await button('The end').click();
    const events=await page.evaluate(()=>window.SP_EVENTS_DEBUG.filter(p=>p.startsWith('/books/')));
    expect(events.sort()).toEqual(['finish','listen','pdf','start'].map(name=>'/books/'+slug+'/'+name));
  });
}
