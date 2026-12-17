// Start journey-prototype.cjs and pass its local URL, optionally followed by a screenshot directory.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const [base, proof] = process.argv.slice(2);
const browser = await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:667,height:320},hasTouch:true});
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(base);
  async function optIn() {
    const button=page.locator("#preview-zoom");
    await button.waitFor();
    assert.equal(await button.getAttribute("aria-pressed"),"false");
    await page.locator("#zoom-note").waitFor();
    if (proof) await page.screenshot({path:proof+"/zoom-note.png"});
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"),"true");
  }
  await optIn();
  await page.evaluate(async()=>{
    const {view}=window.__th;
    await Promise.all([view.modelsReady,view.journeyArtReady]);
    for (const id of Object.keys(view.manifest.journey)) {
      if (!(/^(scene|edge)_/.test(id) ? view.decor[id] : view.models[id]))
        throw Error("Missing Blender model "+id);
    }
  });
  await page.locator("#go").waitFor();
  await page.evaluate(()=>localStorage.setItem("th_proto_v1","untouched"));
  await page.locator("#go").click()
  const step = async () => page.evaluate(()=>{
    const {game:g,TH:t}=window.__th, stage=g.stage, memory={},rand=t.rng(11)
    for(let i=0;i<10000&&stage===g.stage&&g.status==="playing";i++)g.step(t.botInput(g,"expert",rand,memory))
    return [g.stage,g.status,g.eaten]
  })
  for(let n=1;n<=17;n++){
    let [stage]=await step()
    assert.equal(stage,n)
    const skip=page.locator("#skip-reveal")
    await skip.waitFor()
    await skip.click()
    await skip.waitFor({state:"hidden"})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    assert.equal(await page.evaluate(()=>{
      const {game,view}=window.__th;
      return [...view.layerModels].some(([index,p])=>p.stage<game.stage && !p.packed && view.layerScenes[index].group.visible);
    }),false,"a swallowed board resurfaced during the next reveal")
    if(proof) {
      await page.waitForTimeout(600)
      await page.screenshot({path:proof+"/place-"+n+".png"})
    }
    if(n===5 || n===10 || n===16) {
      await page.reload()
      await page.locator("#preview-zoom").waitFor();
      assert.equal(await page.locator("#preview-zoom").getAttribute("aria-pressed"),"true");
      assert.equal(await page.locator("#zoom-note").count(),0);
      const resume=page.locator("#continue-journey")
      await resume.waitFor({timeout:10000})
      if(proof) await page.screenshot({path:proof+"/resume-"+n+".png"})
      assert.equal(await page.locator("#place-picker option").count(),n-1)
      await page.locator("#replay-place").click({trial:true})
      await resume.click()
      await page.locator("#pause").waitFor()
      assert.equal(await page.evaluate(()=>window.__th.game.stage),n)
    }
  }
  let end=await step()
  assert.deepEqual(end,[17,'over',775])
  await page.locator("#coffee-skip").waitFor()
  if(proof) {
    // Count presentation frames so software WebGL can run slower than wall time.
    await page.waitForFunction(()=>document.getElementById("coffee-skip").dataset.settled==="true")
    await page.screenshot({path:proof+"/coffee.png"})
  }
  await page.getByText("Back at Mabel’s").waitFor()
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("journey_study_v2")).journeyBest),19)
  await page.reload()
  await page.locator('#go').waitFor()
  assert.equal(await page.locator("#continue-journey").count(),0)
  assert.equal(await page.locator("#place-picker option").count(),17)
  assert.deepEqual(errors,[])
  await page.locator("#place-picker").selectOption("3")
  await page.locator("#replay-place").click()
  assert.equal(await page.evaluate(()=>window.__th.game.stage),3)
  assert.equal(await page.evaluate(()=>localStorage.getItem("th_proto_v1")),"untouched")
  console.log("775 cleared, coffee return, seventeen replay points, three reloads, bakery replay and isolated saves passed")
} finally { await browser.close() }
