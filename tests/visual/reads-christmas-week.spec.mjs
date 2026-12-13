import {test,expect} from "@playwright/test";

const shelf="/read/events/christmas/";
test.use({timezoneId:"Australia/Sydney",serviceWorkers:"block",viewport:{width:390,height:844}});
test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>{window.SP_EVENTS_DEBUG=[];});
  await page.clock.setFixedTime(new Date("2026-12-19T00:30:00+11:00"));
});
test("the letter stays first and an entire week is available at once",async({page})=>{
  await page.goto(shelf);
  const letter=page.locator("#letter");
  await expect(letter).toHaveAttribute("href",/christmas\/#page-19$/);
  await expect(page.locator("[data-advent-tile]")).toHaveCount(24);
  await expect(page.locator("[data-advent-locked]")).toHaveCount(5);
  await expect(page.locator("[data-tonight]:visible")).toHaveCount(1);
  for (const width of [320,390,1366]) {
    await page.setViewportSize({width,height:844});
    expect((await letter.boundingBox()).y).toBeLessThan(700);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  for(let day=19;day<=25;day++) {
    await page.locator('[data-date="'+day+'"]').click();
    const card=page.locator("[data-dec]:visible");
    await expect(card).toHaveAttribute("data-dec",String(day));
    const target=await card.locator(".x-go").first().getAttribute("href");
    await expect(page.locator(target)).toHaveCount(1);
  }
  await page.locator("#finished").click();
  await page.reload();
  await expect(page.locator('[data-date="25"]')).toHaveClass(/done/);
  await page.locator("#today").click();
  await expect(page.locator("[data-dec]:visible")).toHaveAttribute("data-dec","19");
  await letter.click();
  await expect(page).toHaveURL(/christmas\/#page-19$/);
});
test("parcel matching accepts only the unique solution and allows undo",async({page})=>{
  await page.goto(shelf+"#parcels");
  const solutions=await page.evaluate(()=>{
    const root=document.getElementById("parcel-game");
    const gifts=root.querySelectorAll("fieldset:last-of-type button");
    const again=root.querySelector(".x-tools:last-child button:last-child");
    const winners=[];
    function visit(order) {
      if (order.length<4) {
        for(let i=0;i<4;i++) if(!order.includes(i)) visit([...order,i]);
        return;
      }
      again.click();
      order.forEach(i=>gifts[i].click());
      if(root.querySelector('[role="status"]').textContent.includes("delivered")) winners.push(order);
    }
    visit([]);
    return winners;
  });
  expect(solutions).toEqual([[0,3,1,2]]);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(page.locator("#parcel-game [role=status]")).toContainText("back");
  await page.getByText("Try easy matching").click();
  await expect(page.locator("#parcel-game")).toContainText("Find Stripes");
});
test("tree keyboard colouring, choice of topper, reset and print layout",async({page})=>{
  await page.goto(shelf);
  await page.locator('[data-dec="19"] .x-go').click();
  const ball=page.locator("#tree-game circle").first();
  await ball.press("Enter");
  await expect(ball).toHaveAttribute("data-colour","Pine");
  await page.getByText("Undo colour").click();
  await expect(ball).toHaveAttribute("data-colour","Snow");
  await page.getByText("Heart bauble").click();
  for (const b of await page.locator("#tree-game circle").all()) await b.click();
  await expect(page.locator("#tree-game [role=status]")).toContainText("six baubles");
  await page.getByText("Change topper").click();
  await page.emulateMedia({media:"print"});
  await expect(page.locator("#tree-game svg")).toBeVisible();
  await expect(page.locator("#week")).toBeHidden();
  await page.emulateMedia({media:"screen"});
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await expect(ball).toHaveAttribute("data-colour","Snow");
});
test("shadow shapes and both Santa routes work with storage blocked",async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,"localStorage",{get(){throw Error("off");}});});
  await page.goto(shelf+"#shadows");
  for (const name of [/engine/,/round ball/,/pointed/]) await page.getByRole("button",{name}).click();
  await expect(page.locator("#shadow-game")).toContainText("All three");
  await page.locator("#delivery summary").click();
  for(const route of ["Chimney","Front door"]) {
    for(let n=0;n<3;n++) await page.getByText("Add a cookie").click();
    await page.getByRole("button",{name:route}).click();
    await expect(page.locator("#santa-game")).toContainText("Good night");
    await page.getByRole("button",{name:"Try another route"}).click();
  }
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG.filter(p=>p==="/library/christmas/delivery-complete"))).toHaveLength(1);
});
test("Christmas colouring samples and original packs are available without JavaScript",async({browser})=>{
  const page=await browser.newPage({javaScriptEnabled:false});
  try {
    await page.goto(shelf);
    await expect(page.locator("[data-dec]:visible")).toHaveCount(7);
    await expect(page.locator("#printables article")).toHaveCount(10);
    await expect(page.locator('#printables a[download]')).toHaveCount(24);
  } finally { await page.close(); }
});

test("the December preview and January archive show a single tonight pick in California",async({browser,baseURL})=>{
  const page=await browser.newPage({baseURL,timezoneId:"America/Los_Angeles"});
  try {
    for (const [month,d] of [[12,14],[12,18],[12,19],[12,21],[12,24],[12,25],[12,26],[1,2]]) {
      const local=`2026-${String(month).padStart(2,"0")}-${d.toString().padStart(2,"0")}T23:30:00-08:00`;
      await page.clock.setFixedTime(new Date(local));
      await page.goto(shelf);
      await expect(page.locator("[data-tonight]:visible")).toHaveCount(1);
      const active=month===12 && d>=19 && d<=25;
      expect(await page.locator("[data-read-tonight]").isVisible()).toBe(!active);
      if(active) await expect(page.locator("[data-dec]:visible")).toHaveAttribute("data-dec",String(d));
      const target=await page.locator("#letter").getAttribute("href");
      expect(target.endsWith(month===12 && d<=24?"#page-"+d:"#advent-twenty-four-letters-before-christmas")).toBe(true);
    }
  } finally {await page.close();}
});
