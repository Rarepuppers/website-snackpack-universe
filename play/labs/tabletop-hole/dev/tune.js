// ?tune=1: sliders for the numbers that decide how the hole feels. Web only.
const KNOBS = [
  ["speed","Speed",.8,4,.1], ["speedPerR","Speed with size",0,4,.1], ["pull","Pull",5,60,1],
  ["reach","Pull distance",.1,1,.05], ["growth","Growth (lower is faster)",15,80,1], ["growEase","Size-up snap",2,14,.5],
  ["frenzyCount","Frenzy bites",3,12,1], ["frenzyTime","Frenzy seconds",2,8,.5],
];
const VIEW = [["base","Camera height",2.5,9,.1], ["perRadius","Camera with size",2,12,.2]];

export function tune(balance, camera) {
  const panel = document.createElement("details");
  panel.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;max-height:80vh;overflow:auto;width:230px;padding:6px 8px;background:#fff8ecee;color:#3a2414;border:1px solid #a07754;border-radius:10px;font:600 12px/1.3 sans-serif";
  panel.innerHTML = "<summary style='min-height:32px;line-height:32px'>Tune</summary>";
  const add = (target, [key,label,min,max,step]) => {
    const row = document.createElement("label");
    row.style.cssText = "display:block;margin:6px 0";
    const name = document.createElement("span"), range = document.createElement("input");
    Object.assign(range,{ type:"range", min, max, step, value:target[key] });
    range.style.width = "100%";
    const show = () => { name.textContent = `${label} ${target[key]}`; };
    range.addEventListener("input",() => { target[key] = Number(range.value); show(); });
    show();
    row.append(name,range);
    panel.append(row);
  };
  KNOBS.forEach(knob => add(balance,knob));
  VIEW.forEach(knob => add(camera,knob));
  const out = document.createElement("textarea"), copy = document.createElement("button");
  out.readOnly = true; out.rows = 3; out.style.cssText = "width:100%;display:none";
  copy.textContent = "Copy values";
  copy.addEventListener("click",async () => {
    const pick = (target,list) => Object.fromEntries(list.map(([key]) => [key,target[key]]));
    out.value = JSON.stringify({ balance:pick(balance,KNOBS), camera:pick(camera,VIEW) });
    out.style.display = "block";
    try { await navigator.clipboard.writeText(out.value); copy.textContent = "Copied"; } catch { out.select(); }
  });
  panel.append(copy,out);
  document.body.append(panel);
}
