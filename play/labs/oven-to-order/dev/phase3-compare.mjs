import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const [baseline,tuned,finished,directory]=process.argv.slice(2);
const playwright=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '.', 'package.json'))('playwright');
const browser=await playwright.chromium.launch({args:['--use-gl=angle','--use-angle=metal']});
const depotOnly=process.argv.includes('--depot-only');
const results={feel:{},stress:{}};

async function open(build,options,visit) {
  const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  await context.route(/^https?:/,route=>route.abort());
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(resolve(build));
  url.search=new URLSearchParams(options);
  try {
    await page.goto(url.href);
    const value=await visit(page);
    assert.deepEqual(errors,[]);
    return value;
  } finally { await context.close(); }
}

try {
  for (const [key,build] of depotOnly ? [] : Object.entries({baseline,tuned})) results.feel[key]=await open(build,{},async page=>{
    const tap=name=>page.getByRole('button',{name,exact:typeof name==='string'}).tap();
    const wait=text=>page.getByText(text,{exact:true}).waitFor({timeout:25000});
    await tap('Open Mabel’s Bakery');
    const start=Date.now();
    await tap('Flour'); await wait('Take flour to the mixer');
    await page.waitForFunction(()=>document.querySelector('#stack').textContent==='6 / 6');
    await page.screenshot({path:resolve(directory,'bakery-'+key+'-full-tray.png')});
    await tap('Mixer'); await wait('Take dough to an oven');
    await tap('Oven'); await wait('Stock a bread shelf');
    await tap(/^Bread shelf ·/);
    await tap(/^Collect \$/);
    await wait('Build second bread shelf');
    await tap(/^Second bread shelf ·/);
    await wait('1 / 19 built');
    await page.screenshot({path:resolve(directory,'bakery-'+key+'-first-pad.png')});
    return {firstPadWallSeconds:+((Date.now()-start)/1000).toFixed(2)};
  });

  const scenes=[
    ['baseline',baseline,{perf:20}],
    ['bakery',finished,{perf:20}],
    ['diner',finished,{perf:20,shop:'diner',stage:'finale'}],
    ['depot',finished,{perf:20,shop:'depot',stage:'finale'}],
  ];
  for (const [label,build,options] of depotOnly ? scenes.slice(-1) : scenes) results.stress[label]=await open(build,options,async page=>{
    const meter=page.locator('#meter[data-complete=true]');
    await meter.waitFor({timeout:45000});
    await page.screenshot({path:resolve(directory,label+'-stress.png')});
    return JSON.parse(await meter.getAttribute('data-stats'));
  });

  writeFileSync(resolve(directory,depotOnly ? 'depot-dispatch-stress.json' : 'browser-comparison.json'),JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
