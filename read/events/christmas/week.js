(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const all = sel => [...document.querySelectorAll(sel)];
  const count = label => window.SPReadCount?.("christmas", label);
  const cards = all("[data-dec]");
  const dates = all("[data-date]");
  const tonight = document.querySelector("[data-read-tonight]");
  let day, manual = history.state?.christmasDay, timer;
  const today = () => {
    const now = new Date();
    return now.getMonth() === 11 ? now.getDate() : 0;
  };
  const key = d => "sp.christmas."+new Date().getFullYear()+"."+d;
  function stars() {
    try {
      for (const button of dates) {
        const done = localStorage.getItem(key(button.dataset.date)) === "1";
        button.classList.toggle("done",done);
        button.setAttribute("aria-label",button.getAttribute("aria-label").replace(", complete","")+(done?", complete":""));
      }
      const done = dates[day-19].classList.contains("done");
      $("finished").setAttribute("aria-pressed",String(done));
      $("finished").textContent = done ? "★ Day complete" : "☆ Mark day complete";
    } catch { $("finished").hidden = true; }
  }
  function refresh() {
    const n = today(), live = n >= 19 && n <= 25;
    day = dates.some(b=>Number(b.dataset.date)===manual) ? manual : live ? n : 19;
    tonight.hidden = live || Boolean(manual);
    $("week-note").textContent = (n && n<19 ? "Preview · " : live ? "" : "Explore all seven days · ")+"19–25 December · Pick any day";
    $("today").hidden = !manual;
    $("today").textContent = live ? "Back to today" : "Show tonight’s pick";
    for (const [i,card] of cards.entries()) {
      const active = day === 19+i;
      card.hidden = !active;
      card.querySelector("a").toggleAttribute("data-tonight",active && tonight.hidden);
      dates[i].setAttribute("aria-pressed",String(active));
      if (n===19+i) dates[i].setAttribute("aria-current","date");
      else dates[i].removeAttribute("aria-current");
    }
    const letter = $("letter"), current = n>=1 && n<=24;
    letter.textContent = current ? "Open today’s letter · "+n : "24 Advent letters";
    letter.href = current ? "../../twenty-four-letters-before-christmas/#page-"+n : "#advent-twenty-four-letters-before-christmas";
    const countdown = document.querySelector("[data-event-countdown]");
    if (!n) countdown.textContent="Free Christmas picture books";
    if (n) countdown.textContent = n<24 ? (25-n)+" days to Christmas Day" : n===24 ? "Christmas Day is tomorrow" : n===25 ? "Today is Christmas Day" : "Read all year round";
    // Keep an open calendar in sync when the local day changes.
    all("[data-advent-tile]").forEach((tile,i)=>{
      const now=new Date();
      const locked=n ? i>=n : now.getMonth()===10 && now.getDate()>=15;
      if(i+1===n) tile.setAttribute("aria-current","date");
      else tile.removeAttribute("aria-current");
      if(!locked) {
        tile.removeAttribute("data-advent-locked");
        tile.removeAttribute("title");
        tile.querySelector("small")?.remove();
        tile.setAttribute("aria-label","Day "+(i+1)+(i+1===n?", today":""));
      }
    });
    stars();
    clearTimeout(timer);
    const local = new Date();
    timer = setTimeout(refresh,new Date(local.getFullYear(),local.getMonth(),local.getDate()+1)-local+150);
  }
  function select(value) {
    manual = value;
    history.replaceState({...history.state,christmasDay:value},"");
    refresh();
    count("select-"+day);
  }
  $("dates").hidden = $("week-tools").hidden = false;
  dates.forEach(b=>b.onclick=()=>select(Number(b.dataset.date)));
  $("dates").firstElementChild.onclick = ()=>select(day===19?25:day-1);
  $("dates").lastElementChild.onclick = ()=>select(day===25?19:day+1);
  $("today").onclick = ()=>select(null);
  $("finished").onclick = ()=>{
    try {
      if ($("finished").getAttribute("aria-pressed")==="true") localStorage.removeItem(key(day));
      else localStorage.setItem(key(day),"1");
      stars();
    } catch { $("finished").hidden=true; }
  };
  $("letter").addEventListener("click",()=>count("letter-open"));
  for (const card of cards) {
    card.querySelector("a").addEventListener("click",()=>count("story-"+card.dataset.dec));
    card.querySelector(".x-go").addEventListener("click",()=>count("activity-"+card.dataset.dec));
  }
  function openLinked() {
    const el = $(location.hash.slice(1));
    if (el?.matches("#play details")) {
      el.open = true;
      el.scrollIntoView();
    }
  }
  window.addEventListener("hashchange",openLinked);
  window.addEventListener("pageshow",refresh);
  document.addEventListener("visibilitychange",()=>{ if (!document.hidden) refresh(); });
  for (const link of all('.x-day a[href^="#"]')) link.addEventListener("click",()=>{
    const target = $(link.hash.slice(1));
    if (target?.matches("details")) target.open=true;
  });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries=>{
      for (const {target,intersectionRatio} of entries) if (intersectionRatio>=.5 && !document.hidden)
        count("view-"+(target.dataset.dec || target.dataset.xView));
    },{threshold:.5});
    [...cards,...all("[data-x-view]")].forEach(el=>observer.observe(el));
  }
  refresh();

  // All game state is local to this page. No moves or artwork are sent.
  function tools(parent) {
    const row = document.createElement("div");
    row.className="x-tools";
    parent.append(row);
    return row;
  }
  function button(parent,text,fn) {
    const b = document.createElement("button");
    b.type="button";
    b.textContent=text;
    b.onclick=fn;
    parent.append(b);
    return b;
  }
  function status(parent) {
    const p = document.createElement("p");
    p.className="x-message";
    p.setAttribute("role","status");
    parent.append(p);
    return p;
  }
  function tree() {
    const game = $("tree-game");
    const palette = tools(game);
    const colours = {Berry:"#d93951",Gold:"#ffca49",Pine:"#188663",Sky:"#56b6ef",Plum:"#9755b0",Snow:"#ffffff"};
    let chosen="Pine", topper="Star", pattern="Star";
    const changes=[];
    for (const [label,fill] of Object.entries(colours)) {
      const b=button(palette,label,()=>{
        chosen=label;
        for (const item of palette.children) item.setAttribute("aria-pressed",String(item===b));
      });
      b.insertAdjacentHTML("afterbegin",`<span class="swatch" style="background:${fill}"></span>`);
      b.setAttribute("aria-pressed",String(label===chosen));
    }
    const patterns=tools(game);
    for (const name of ["Star","Heart","Plain"]) {
      const pick=button(patterns,name+" bauble",()=>{
        pattern=name;
        for (const b of patterns.children) b.setAttribute("aria-pressed",String(b===pick));
      });
      pick.setAttribute("aria-pressed",String(pattern===name));
    }
    const shapes = [
      ["Topper","M180 10l12 26 28 3-21 20 6 28-25-14-25 14 6-28-21-20 28-3Z"],
      ["Trunk","M151 327h58v69h-58Z"],
      ["Lower branches","M180 132L33 350Q180 380 327 350Z"],
      ["Middle branches","M180 100L58 266Q180 294 302 266Z"],
      ["Upper branches","M180 68L89 185Q180 208 271 185Z"],
      ["Left present","M35 352h88v62H35Z"],["Right present","M237 345h87v69h-87Z"]
    ];
    const ribbon="M79 352v62M35 377h88M280 345v69M237 371h87";
    const ornaments=[[180,144],[132,230],[228,230],[97,315],[180,315],[263,315]];
    game.insertAdjacentHTML("beforeend",`<svg viewBox="0 0 360 435" aria-label="Christmas tree colouring picture" role="group">
    ${shapes.map(([name,d])=>`<path data-part="${name}" d="${d}"/>`).join("")}
    <path d="${ribbon}" stroke="#34231d" stroke-width="4" pointer-events="none"/>
    ${ornaments.map(([x,y],i)=>`<circle data-part="Bauble ${i+1}" cx="${x}" cy="${y}" r="22"/>`).join("")}</svg>`);
    const parts=all("#tree-game [data-part]");
    const controls=tools(game);
    const note=status(game);
    function paint(el,name,style="Plain") {
      el.dataset.pattern=style;
      if (el.matches("circle")) {
        const icon=el.marker ??= document.createElementNS("http://www.w3.org/2000/svg","text");
        icon.setAttribute("x",el.getAttribute("cx"));
        icon.setAttribute("y",Number(el.getAttribute("cy"))+8);
        icon.setAttribute("text-anchor","middle");
        icon.setAttribute("pointer-events","none");
        icon.setAttribute("font-size","26");
        icon.setAttribute("aria-hidden","true");
        icon.setAttribute("fill",["Pine","Plum","Berry"].includes(name)?"white":"#35241f");
        icon.textContent=style==="Star"?"★":style==="Heart"?"♥":"";
        el.after(icon);
      }
      el.dataset.colour=name;
      el.setAttribute("fill",colours[name]);
      el.setAttribute("aria-label",el.dataset.part+", "+name+", "+style);
    }
    for (const part of parts) {
      part.setAttribute("role","button");
      part.setAttribute("tabindex","0");
      paint(part,"Snow");
      part.onclick=()=>{
        const style=part.matches("circle") ? pattern : "Plain";
        if (part.dataset.colour===chosen && part.dataset.pattern===style) return;
        count("tree-start");
        changes.push([part,part.dataset.colour,part.dataset.pattern]);
        paint(part,chosen,style);
        note.textContent=part.dataset.part+" · "+chosen;
        if (parts.filter(el=>el.dataset.part.startsWith("Bauble")).every(el=>el.dataset.colour!=="Snow")) {
          note.textContent="All six baubles are glowing! Try another colour or print your tree.";
          count("tree-complete");
        }
      };
      part.onkeydown=e=>{if ([" ","Enter"].includes(e.key)) {e.preventDefault();part.onclick();}};
    }
    button(controls,"Change topper",()=>{
      topper=topper==="Star"?"Heart":"Star";
      parts[0].setAttribute("d",topper==="Star"?shapes[0][1]:"M180 84 C70 14 162 -5 180 29 C198 -5 290 14 180 84Z");
      note.textContent=topper+" on top";
    });
    button(controls,"Undo colour",()=>{if(changes.length){paint(...changes.pop());note.textContent="Last colour undone.";}});
    button(controls,"Reset",()=>{
      changes.length=0;
      topper="Star";
      parts[0].setAttribute("d",shapes[0][1]);
      parts.forEach(el=>paint(el,"Snow"));
      note.textContent="Ready to colour again.";
    });
    button(controls,"Print my tree",()=>window.print());
  }
  function parcels() {
    const host=$("parcel-game");
    const names=["Professor Hooten","Hen-Berry","Pork-ulele","Luckybug"];
    const items=[
      ["Stripes","Long, silent, a bit heavier","repeating-linear-gradient(45deg,#fff 0 6px,#ac2438 6px 12px)"],
      ["Stars","Small, light, jingles","#ffde85"],
      ["Dots","Small, light, silent, paw print","radial-gradient(#326472 30%,white 32%) 0 0/12px 12px"],
      ["Plain","Large, very heavy, jingles, paw print","#96d8bf"]
    ];
    const answer=[0,3,1,2];
    const hints=["Only Stripes is long.","Only Plain is very heavy.","Two gifts jingle. Hen-Berry needs one of them.","Which paw print is left after Hen-Berry’s turn?"];
    const undo=[];
    let selected=0, simple=false, slots=[],hint=0;
    const mode=button(tools(host),"Try easy matching",()=>{
      simple=!simple;
      mode.textContent=simple?"Try the clues":"Try easy matching";
      reset();
    });
    function group(label) {
      const box=document.createElement("fieldset");
      box.innerHTML=`<legend>${label}</legend>`;
      host.append(box);
      return box;
    }
    const friends=group("1 · Choose a friend");
    const gifts=group("2 · Pick a parcel");
    const note=status(host);
    const row=tools(host);
    const save=()=>undo.push([selected,slots.slice()]);
    names.forEach((name,i)=>button(friends,name,()=>{selected=i;draw();note.textContent="Choose a parcel for "+name+"."; }));
    items.forEach(([title,desc,pattern],i)=>{
      const b=button(gifts,title,()=>{
        count("parcel-start");
        save();
        const owner=slots.indexOf(i);
        if(owner!==-1) slots[owner]=-1;
        slots[selected]=i;
        note.textContent=title+" for "+names[selected]+".";
        const next=slots.indexOf(-1);
        if(next>=0) {
          selected=next;
          note.textContent+=" Next up, "+names[next]+".";
        } else if (slots.every((v,j)=>v===answer[j])) {
          note.textContent="All four gifts delivered! Everyone has the right parcel.";
          count("parcel-complete");
        } else note.textContent="Some gifts are mixed up. Try a hint or move a parcel.";
        draw();
      });
      b.insertAdjacentHTML("afterbegin",`<span aria-hidden="true" class="parcel" style="--pattern:${pattern};color:#30231a">${i===1?"★ ★":""}</span>`);
      b.insertAdjacentHTML("beforeend",`<small>${desc}</small>`);
    });
    function draw() {
      names.forEach((name,i)=>{
        const b=friends.children[i+1];
        b.textContent=name+(simple?" · Find "+items[answer[i]][0]:"")+" — "+(items[slots[i]]?.[0]||"no parcel");
        b.setAttribute("aria-pressed",String(i===selected));
        gifts.children[i+1].setAttribute("aria-pressed",String(slots[selected]===i));
      });
    }
    function reset() {
      slots=names.map(()=>-1);
      hint=selected=undo.length=0;
      note.textContent="Start with Professor Hooten.";
      draw();
    }
    button(row,"Hint",()=>{note.textContent=hints[hint++%hints.length];});
    button(row,"Undo",()=>{if(undo.length){[selected,slots]=undo.pop();draw();note.textContent="Last parcel moved back."; }});
    button(row,"Play again",reset);
    reset();
  }
  function delivery() {
    const host=$("santa-game");
    host.innerHTML=`<svg viewBox="0 0 360 180" aria-label="The Christmas Eve sky" role="img">
    <rect width="360" height="180" fill="#152e50"/><circle cx="291" cy="46" r="26" fill="#fff4ca"/>
    <path fill="#c6e8f1" d="M0 125Q130 72 360 146V180H0Z"/>
    <path fill="#ba4839" d="M240 89h27v-25h17v29h-21v60h-90V94Z"/>
    <path fill="#fff" d="M150 102L216 50 287 102Z"/><path fill="#ffdf86" d="M192 114h20v20h-20zM228 114h20v39h-20z"/>
    <g fill="#fee8aa" font-size="20"><text x="30" y="30">✦</text><text x="125" y="48">✧</text><text x="320" y="105">✦</text></g>
    <path d="M22 60h31l-4 43H26Z" fill="#d9f3fe" stroke="#183854" stroke-width="2"/>
    <path d="M25 70h25l-3 30H28Z" fill="white"/><g id="basket"></g></svg>`;
    const note=status(host), controls=tools(host);
    let cookies=0;
    function prompt() {
      cookies=0;
      $("basket").replaceChildren();
      note.textContent="Tap three times to leave three cookies beside the milk.";
      controls.replaceChildren();
      const add=button(controls,"Add a cookie",()=>{
        count("delivery-start");
        const x=35+cookies*43;
        $("basket").insertAdjacentHTML("beforeend",`<g transform="translate(${x} 130)"><circle r="19" fill="#e6ae62" stroke="#6b361d" stroke-width="2"/><path d="M-10 -7h6v6h-6zM4 4h6v6H4zM4 -11h5v5H4z" fill="#6b361d"/></g>`);
        cookies++;
        note.textContent=cookies+" of 3 cookies.";
        if(cookies<3) return;
        add.remove();
        note.textContent="The treats are ready. How should Santa bring the presents inside?";
        for(const route of ["Chimney","Front door"]) button(controls,route,()=>{
          note.textContent=(route==="Chimney"?"Santa lands softly on the roof. Down he goes!":"A reindeer nudges the door. Santa tiptoes inside.")+" The little reindeer gets a carrot. Santa sips the milk and leaves a parcel. Good night!";
          $("basket").innerHTML='<g fill="#ffdf86"><rect x="66" y="88" width="62" height="55"/><rect x="59" y="82" width="76" height="12"/></g><path stroke="#ae2234" stroke-width="8" d="M97 82v61M66 109h62"/>';
          controls.replaceChildren();
          button(controls,"Try another route",prompt).focus();
          count("delivery-complete");
        });
        controls.firstChild.focus();
      });
    }
    prompt();
  }
  function shadows() {
    const host=$("shadow-game");
    const note=status(host);
    const choices=tools(host);
    const toys=[
      ["train","a long engine on two wheels",'<path d="M5 57V32H16V9H29V32H51V12H85V57Z"/><circle cx="22" cy="63" r="10"/><circle cx="70" cy="63" r="10"/>'],
      ["ball","a round ball",'<circle cx="45" cy="40" r="33"/>'],
      ["rocket","a pointed top and two fins",'<path d="M45 4Q65 22 60 46L78 69 54 60H36L12 69 30 46Q25 22 45 4Z"/>']
    ];
    let round;
    function play() {
      choices.replaceChildren();
      if (round===toys.length) {
        note.textContent="All three toys found! Now try a real shadow with a torch.";
        button(choices,"Play again",()=>{round=0;play();}).focus();
        count("shadows-complete");
        return;
      }
      note.textContent="Find the "+toys[round][0]+".";
      const order=[0,1,2];
      for(let i=2;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
      }
      for(const i of order) {
        const b=button(choices,"",()=>{
          count("shadows-start");
          if(i===round) {round++;play();}
          else note.textContent="Try again. Look for "+toys[round][1]+".";
        });
        b.setAttribute("aria-label",toys[i][1]);
        b.innerHTML=`<svg width="74" height="66" viewBox="0 0 90 80" fill="currentColor" aria-hidden="true">${toys[i][2]}</svg>`;
      }
      if (round) choices.firstChild.focus();
    }
    round=0;
    play();
  }
  shadows();
  tree();
  parcels();
  delivery();
  openLinked();
})();
