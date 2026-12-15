(() => {
  const tables=window.PrivateTables;
  const byId=id=>document.getElementById(id);
  const status=byId("message"), round=byId("round"), controls=byId("atlas-controls");
  const add=(parent,tag,text)=>{
    const el=document.createElement(tag);
    if (text!=null) el.textContent=text;
    parent.append(el);
    return el;
  };
  if (!tables.id) return;
  add(controls,"a","All challenges").href=location.pathname;
  add(controls,"button","Manage invitations").onclick=()=>tables.manage().catch(e=>status.textContent=e.message);
  let current,form;
  byId("atlas-controls").before(Object.assign(document.createElement("strong"),{textContent:tables.label(tables.id)}));
  function select(parent,label,values) {
    const field=add(add(parent,"label",label),"select");
    for (const [value,name] of values) field.add(new Option(name,value));
    return field;
  }
  function setup() {
    if (form?.isConnected) return;
    if (!current.done) round.replaceChildren();
    form=add(round,"div");
    form.className="grid";
    const mode=select(form,"Play",[[0,"When ready"],[1,"Live · 30 s each"]]);
    const category=select(form,"Category",[["mixed","Mixed"],["flag","Flags"],["capital","Capitals"],["outline","Outlines"],["region","World regions"]]);
    const region=select(form,"Region",["World","Africa","Americas","Asia","Europe"].map(r=>[r,r]));
    const count=select(form,"Questions",[[10,10],[20,20]]);
    const hard=select(form,"Difficulty",[[0,"Three choices"],[1,"Four · nearby rivals"]]);
    const days=select(form,"Finish within",[[7,"7 days"],[1,"24 hours"]]);
    mode.onchange=()=>days.parentElement.hidden=mode.value==="1";
    category.onchange=()=>{region.disabled=category.value==="region"; if(region.disabled) region.value="World"; region.onchange();};
    region.onchange=()=>{
      const limited=["Africa","Americas"].includes(region.value);
      count.options[1].disabled=limited;
      if (limited) count.value="10";
    };
    const start=add(round,"button","Start challenge");
    start.id="start";
    start.onclick=()=>move({t:"start",live:!!+mode.value,category:category.value,region:region.value,
      count:+count.value,hard:!!+hard.value,days:+days.value});
  }
  function media(parent,q) {
    if (q.flag) {
      const img=add(parent,"img");
      const url="https://atlas.snackpackuniverse.com/"+q.flag;
      const index=current.index, revision=current.revision;
      const review=!!current.done;
      img.alt="Country flag";
      function load(retry) {
        const timeout=setTimeout(failed,6000);
        function failed() {
          clearTimeout(timeout);
          if (!img.isConnected || img.onerror!==failed) return;
          img.onerror=null;
          if (!retry) { load(true); return; }
          img.alt="Flag unavailable";
          if (review || !current?.question || current.index!==index || current.revision!==revision) return;
          if (!navigator.onLine) { status.textContent="Offline. Reconnect and reload to retry the flag."; return; }
          status.textContent="Flag unavailable. Requesting a skip for everyone…";
          move({t:"missingFlag",index});
        }
        img.onload=()=>clearTimeout(timeout);
        img.onerror=failed;
        img.src=url+(retry?"?retry=1":"");
      }
      load(false);
    }
    if (q.path) {
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 220 130");
      svg.setAttribute("aria-label","Country outline");
      const path=document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",q.path);
      svg.setAttribute("role","img");
      svg.classList.add("outline");
      svg.append(path);parent.append(svg);
      if (q.detail) {
        const toggle=add(parent,"button","Show full outline");
        let close=true;
        svg.setAttribute("viewBox",q.detail);
        svg.setAttribute("aria-label","Main islands, enlarged");
        toggle.onclick=()=>{
          close=!close;
          svg.setAttribute("viewBox",close?q.detail:"0 0 220 130");
          svg.setAttribute("aria-label",close?"Main islands, enlarged":"Full country outline");
          toggle.textContent=close?"Show full outline":"Enlarge main islands";
        };
      }
    }
  }
  function render(view) {
    const same=current && current.index===view.index && current.revision===view.revision && !!current.question===!!view.question;
    const focusNext=!!current && !same && (round.contains(document.activeElement) || document.activeElement===document.body);
    current=view;
    const players=byId("players");
    players.replaceChildren();
    for (const p of view.players) add(players,"span",(p.seat+1)+" · "+p.name+(p.seat===view.seat?" (you)":"")+
      (view.done ? (view.total ? " · "+p.score+"/"+view.total : "") : p.ready?" · "+(view.live?"answered":"finished"):p.here?" · here":" · away"));
    const warning=byId("voids");
    if (warning) warning.textContent=view.voided ? view.voided+" unavailable flag question"+(view.voided===1?"":"s")+" excluded for everyone." : "";
    if (view.locked) {
      status.textContent=view.live ? view.answered+" of "+view.players.length+" answered" : view.answered+" of "+view.players.length+" finished";
      if (same && round.querySelector(".grid button")) return;
      round.replaceChildren();
      if (!view.question) {const wait=add(round,"p","Answer saved. Waiting for the other players.");wait.tabIndex=-1;if(focusNext) wait.focus(); return;}
      add(round,"small","Question "+(view.index+1)+" of "+view.total);
      const heading=add(round,"h2",view.question.text);
      heading.tabIndex=-1;
      if(focusNext) heading.focus();
      media(round,view.question);
      const choices=add(round,"div");choices.className="grid";
      view.question.choices.forEach((name,choice)=>{
        add(choices,"button",name).onclick=()=>{
          if (choices.inert) return;
          heading.focus({preventScroll:true});
          choices.inert=true;
          status.textContent="Submitting answer…";
          move({t:"answer",index:view.index,choice});
        };
      });
    } else {
      if (view.done) {
        const best=Math.max(...view.players.map(p=>p.score));
        const leaders=view.players.filter(p=>p.score===best);
        status.textContent=!view.total ? "No questions counted. Start a new challenge." : (leaders.length>1?"Shared first place · ":"Winner · ")+leaders.map(p=>p.name+" ("+(p.seat+1)+")").join(", ");
        if (!same) {
          round.replaceChildren();
          const details=add(round,"details");
          const summary=add(details,"summary","Review answers");
          if(focusNext) summary.focus();
          for (const q of view.review) { add(details,"p",q.text+" "+q.answer); media(details,q); }
        }
      } else status.textContent=view.host?"Invite at least one friend before starting. Live games need everyone here.":"Waiting for the host to start.";
      if (view.host) setup();
    }
  }
  const submit=tables.connect(render,(message,fatal)=>{
    status.textContent=message;
    if (!fatal) { const grid=round.querySelector(".grid"); if(grid) grid.inert=false; }
    if (fatal) { current=null;round.replaceChildren();byId("players").replaceChildren(); }
  });
  function move(data) { submit({...data,revision:current.revision,roster:current.roster}); }
  setInterval(()=>{
    byId("clock").textContent=!current?.deadline ? "" : current.live ?
      Math.max(0,Math.ceil((current.deadline-current.offset-Date.now())/1000))+" seconds left" :
      "Closes "+new Date(current.deadline).toLocaleString();
  },250);
})();
