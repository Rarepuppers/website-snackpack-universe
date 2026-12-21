const path=require("node:path");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {chromium}=require(require.resolve("playwright",{paths:[path.resolve(process.argv[2])]}));
(async()=>{
 const browser=await chromium.launch();
 try{
 for(const length of ["single","race"])for(const [width,rules,level] of [[320,"draw","casual"],[390,"block","sharp"],[1200,"draw","standard"]]){
 const page=await browser.newPage({viewport:{width,height:width===320?568:844}});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on("pageerror",err=>errors.push(err.message));
 await page.addInitScript(()=>{let seed=1234;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
 await page.clock.install();
 await page.clock.pauseAt(new Date(Date.now()+1000));
 await page.goto(pathToFileURL(path.join(__dirname,"index.html")).href);
 await page.selectOption("#length",length);
 await page.selectOption("#rules",rules);
 await page.selectOption("#level",level);
 await page.click("#restart");
 const tested=new Set();
 for(let i=0;i<1000;i++){
 const status=await page.evaluate(()=>[game.phase,game.turn,game.scores,game.hand,document.documentElement.scrollWidth,game.line.length]);
 if(status[4]>width)throw Error("overflow");
 const state=status[0]+(status[0]==="playing"?status[1]:"");
 if(i>0&&status[0]!=="gameover"&&!tested.has(state)){
   const snapshot=await page.evaluate(()=>JSON.stringify(game));
   await page.reload();
   assert.equal(await page.evaluate(()=>JSON.stringify(game)),snapshot);
   if(state==="playing1"){
     await page.click('summary')
     await page.getByText(/Close the rules to resume/).waitFor()
     await page.clock.runFor(1200);
     assert.equal(await page.evaluate(()=>JSON.stringify(game)),snapshot);
     await page.click('summary')
     await page.getByText(/CPU thinking/).waitFor()
   }
   tested.add(state);
 }
 if(i===6&&process.argv[3])await page.screenshot({path:path.resolve(process.argv[3],"dom-"+length+"-"+width+".png"),fullPage:true});
 if(status[0]==="gameover"){
 assert.equal(tested.size,length==="single"?2:3);
 assert.equal(await page.evaluate(()=>game.singleHand),length==="single");
 assert.equal(await page.evaluate(()=>localStorage.getItem(saveKey)),null);
 console.log(width,status,Array.from(tested));
 await page.click("#actions button");
 if(await page.evaluate(()=>game.hand!==1||game.scores.some(Boolean)))throw Error("reset");
 break;
 }
 if(i===999)throw Error("timeout");
 if(status[0]==="playing"&&status[1])await page.clock.runFor(560);
 else {
 const target=page.locator("#actions button, #rack button:enabled").first();
 if(width===320)await target.press("Enter");else await target.click();
 if(await page.locator("#rack [aria-pressed=true]").count())await page.locator("#actions button").first().press("Enter");
 }
 }
 await page.evaluate(()=>localStorage.setItem(saveKey,'{"broken":true}'));
 await page.reload();
 assert.equal(await page.evaluate(()=>game.hands[0].length),7);
 await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw Error("no storage")};});
 await page.reload();
 assert.match(await page.textContent("#save-note"),/unavailable/);
 assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{await browser.close()}
})();
