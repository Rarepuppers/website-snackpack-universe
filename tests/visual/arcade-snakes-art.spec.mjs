import {test,expect} from '@playwright/test';
for (const width of [320,390,1280]) {
  test("snakes-and-ladders readable routes and shared square at "+width, async ({page})=>{
    await page.setViewportSize({width,height:844});
    await page.addInitScript(()=>{
      localStorage.setItem("sp_snakes_and_ladders_mode","4p");
      const players=Array.from({length:4},(_,id)=>({id,name:id?"CPU "+id:"You",pos:10,isHuman:id===0}));
      localStorage.setItem("sp_snakes_and_ladders_save_4p",JSON.stringify({schemaVersion:1,gameVersion:1,variant:"4p",updatedAt:Date.now(),payload:{players,current:0,snakes:{97:78},ladders:{4:14}}}));
    });
    await page.goto("/play/snakes-and-ladders/");
    await page.getByRole("button",{name:"Resume game",exact:true}).click();
    const square=page.locator(".sl-sq").filter({hasText:/^10$/});
    const cell=await square.boundingBox();
    await expect(page.locator(".sl-token")).toHaveCount(4);
    for(const token of await page.locator(".sl-token").all()){
      const box=await token.boundingBox();
      for(const [axis,dim] of [["x","width"],["y","height"]]){
        expect(box[axis]).toBeGreaterThanOrEqual(cell[axis]-1);
        expect(box[axis]+box[dim]).toBeLessThanOrEqual(cell[axis]+cell[dim]+1);
      }
    }
    await page.locator("#s-new").click();
    await expect(page.locator(".sl-slide")).toHaveCount(7);
    await expect(page.locator(".sl-climb")).toHaveCount(8);
    await expect(page.locator(".sl-num")).toHaveCount(100);
    await expect(page.locator(".sl-climb").filter({hasText:/^28$/})).toHaveAttribute("title","Climb to 84");
    await expect(page.locator(".sl-slide").filter({hasText:/^88$/})).toHaveAttribute("title","Slide to 24");

  });
}

test("snakes-and-ladders Chaos labels each random route in the right direction", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("sp_snakes_and_ladders_mode", "chaos"));
  await page.goto("/play/snakes-and-ladders/");
  for (const cls of ["sl-slide", "sl-climb"]) {
    const starts = page.locator("." + cls);
    await expect(starts).toHaveCount(7);
    const signs = await starts.evaluateAll(cells => cells.map(cell =>
      Math.sign(Number(cell.title.split(" ").pop()) - Number(cell.textContent))
    ));
    expect(signs).toEqual(Array(7).fill(cls === "sl-slide" ? -1 : 1));
  }
});
