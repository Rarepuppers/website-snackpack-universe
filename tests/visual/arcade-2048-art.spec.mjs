import {test, expect} from "@playwright/test";

for (const n of [3,4,5]) {
  test("2048 fits long tile values and aligns cells on a "+n+"x"+n+" board", async ({page}) => {
    await page.setViewportSize({width:320,height:844});
    await page.addInitScript(n => {
      localStorage.setItem("sp_2048_size",String(n));
      const variant = n === 4 ? "default" : "size-"+n;
      // Synthetic layout fixture, including high values after continuing past 2048.
      const values = n === 3 ? [2,4,8,16,32,64,128,256,512] :
        [2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768,65536,131072,262144];
      const grid = Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>{
        const id = n*r+c+1, v = values[id-1];
        return v ? {r,c,id,v} : null;
      }));
      localStorage.setItem("sp_2048_save_"+variant.replace("-","_"),JSON.stringify({
        schemaVersion:1,gameVersion:1,variant,updatedAt:Date.now(),
        payload:{grid,uid:30,score:30000,over:false,won:n>3,history:[]}
      }));
    },n);
    await page.goto("/play/2048/");
    await page.getByRole("button",{name:"Resume game",exact:true}).click();
    await page.evaluate(() => document.fonts.ready);
    const board = page.locator("#g-board");
    await expect(board).toHaveAttribute("data-n",String(n));
    for (const [width,theme] of [[320,"dark"],[390,"cream"],[1280,"light"]]) {
      await page.setViewportSize({width,height:844});
      await page.evaluate(theme => document.documentElement.dataset.theme=theme,theme);
      if (n===4) await expect(board.locator(".g2048-tile")).toHaveCount(16);
      const errors = await board.evaluate(board => {
        const cells = board.querySelectorAll(".g2048-cell");
        const bounds = board.getBoundingClientRect();
        const errors = [];
        if (Math.abs(bounds.width-bounds.height)>1 || bounds.left<0 || bounds.right>innerWidth) errors.push("board");
        board.querySelectorAll(".g2048-tile").forEach((tile,i)=>{
          const box = tile.getBoundingClientRect(), cell = cells[i].getBoundingClientRect();
          const digits = tile.querySelector("span").getBoundingClientRect();
          // Include the far edges of the actual bottom-right tile at each viewport.
          if (i===15 && cells.length===16 &&
              Math.abs(box.right-cell.right)+Math.abs(box.bottom-cell.bottom)>=2) errors.push("corner");
          if (Math.abs(box.x-cell.x)>1 || Math.abs(box.y-cell.y)>1 ||
              digits.left < box.left+1 || digits.right > box.right-1 || digits.height > box.height ||
              tile.textContent !== tile.dataset.v) errors.push(tile.dataset.v);
        });
        return errors;
      });
      expect(errors).toEqual([]);
    }
  });
}
