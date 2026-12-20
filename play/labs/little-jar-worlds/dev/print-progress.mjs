import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({args:['--use-angle=metal','--enable-gpu']});
try{
  for(const width of [320,390]){
    const p=await browser.newPage({offline:true,viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.addInitScript(()=>{
      window.ReactNativeWebView={postMessage(s){
        const m=JSON.parse(s);
        if(m.type==='save')window.saved=m.data;
      }};
    });
    const tap=async(...ids)=>{for(const id of ids)await p.tap('#'+id)};
    const done={bits:3,sent:true,read:true};
    const jars=['woodland','build','cloud','sunstone','stillwater','nook','hollow','bakery'].map(worldId=>({worldId,log:[],stamps:['first']}));
    const data={v:3,jars,slot:0,savedAt:1,reduced:true,stamps:['welcome','crossing','sun','picnic','pond','evening'],post:{rain:done}};
    async function open(save,full){
      await p.goto(pathToFileURL(process.argv[2]).href+'?q='+(width===320?'low':'high'));
      await p.waitForFunction(()=>window.JarHost);
      await p.evaluate(([s,a])=>JarHost.start(JSON.stringify(s),a,'1.1.0'),[save,full]);
      await tap('journal','journal-post');
    }
    const goal=p.locator('#post-progress');
    const hidden=async()=>assert.equal(await p.locator('#post-progress,#post-print').count(),0);
    await open(data,true);
    await hidden();
    await tap('mail-mist','post-back');
    assert.match(await goal.innerText(),/2\/8 stamps · 1\/4 replies read/);
    const saved=await p.evaluate(()=>window.saved);
    saved.post={mist:{bits:3},stars:done,ferry:done,rain:done};
    saved.savedAt+=10000;
    await open(saved,true);
    assert.match(await goal.innerText(),/Send a copy.*8\/8 stamps · 3\/4 replies read.*Saffron/s);
    assert.equal(await p.locator('#post-day').count(),0);
    assert(await p.evaluate(()=>document.querySelector('#sheet').scrollWidth<=document.querySelector('#sheet').clientWidth));
    if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+'/progress'+width+'.png'});
    await tap('post-progress','send-copy','post-back');
    assert.match(await goal.innerText(),/Read reply/);
    await open(await p.evaluate(()=>window.saved),true);
    await tap('post-progress','post-reply','post-back','post-back');
    assert.equal(await goal.count(),0);
    await tap('post-print');
    assert.equal(await p.locator('#post-printout').count(),1);
    await p.evaluate(()=>JarHost.access(false));
    await tap('journal','journal-post');
    await hidden();
    assert.deepEqual(errors,[]);
    await p.close();
    console.log(width,'print guidance, delivery, reload, print and relock passed');
  }
}finally{await browser.close()}
