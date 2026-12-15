// Local, read-only report. Never publish output or join individual visitors.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {homedir} from 'node:os';

const option = key => process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3);
const date = new Intl.DateTimeFormat('sv-SE',{timeZone:'Australia/Sydney'}).format(new Date());
const day = offset=>new Date(Date.parse(date)+offset*86400000).toISOString().slice(0,10);
const start=day(-28),end=day(-1);
const run=(exe,args)=>execFileSync(exe,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:900000});
function section(title, report) {
  console.log('\n'+title);
  try { report(); }
  catch { console.log('Unavailable. Check the source report and local credentials.'); process.exitCode=1; }
}
console.log('SnackPack discovery and sales  •  '+date);
console.log('Independent aggregate sources with different reporting delays. No individual attribution.');
section('1. Bing AI Performance · Microsoft Copilots and partners',()=>{
  const file=option('citations');
  if (!file) return console.log('No export supplied. Use --citations=/private/path/bing.json for the Pages table.');
  const {from,to,pages,total}=JSON.parse(readFileSync(file,'utf8'));
  if(!from || !to || !Number.isFinite(total) || !Array.isArray(pages)) throw Error();
  console.log(from,to,total,'citations across all pages. Sample of cited pages:');
  console.table(pages);
});
section('2. Assistant referrals · Cloudflare · rolling 30 days, rounded and may include bots',()=>{
  const sources=JSON.parse(run(process.execPath,['scripts/report-referrals.mjs','--days=30','--discovery','--no-write']));
  if(!Object.keys(sources).length) console.log('No assistant referrers returned.');
  for(const [host,{views,pages}] of Object.entries(sources)) {
    console.log(host,views,'pageviews');
    for(const [path,count] of pages) console.log(' ',count,path);
  }
});
section('3. Anonymous website events · '+start+' to '+end+' Sydney',()=>{
  const counts=JSON.parse(run(process.execPath,['scripts/read-site-events.mjs','--discovery','--from',start,'--to',end]));
  const rows=Object.entries(counts).map(([path,count])=>({path,count})).sort((a,b)=>b.count-a.count);
  if(!rows.length) return console.log('No matching events returned.');
  console.table(rows);
  console.log('Absent events are unreported. Offers, taps and game starts are separate counts.');
});
section('4. All channels · installs, first-time downloads and sales',()=>{
  const root=process.env.SNACKPACK_UNIVERSE_DIR || resolve('..');
  const script=join(root,'scripts/monitor/scorecard.py');
  const python=process.env.SNACKPACK_MONITOR_PYTHON || join(homedir(),'.venvs/snackpack-monitor/bin/python');
  const report=option('scorecard') ? readFileSync(option('scorecard'),'utf8') :
    run(existsSync(python)?python:'python3',[script,'--days','28','--no-save']);
  if(!report.includes('SNACKPACK SCORECARD') || !report.includes('2. APPS')) throw Error();
  console.log(report.split('4. FAVOURITE GAMES')[0].trim());
  if(report.includes('MISSING DATA')) console.log('MISSING DATA'+report.split('MISSING DATA').at(-1));
});
