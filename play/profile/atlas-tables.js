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
    category.onchange=()=>{region.disabled=category.value==="region"; if(region.disabled) region.value="World";};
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
      img.src="https://atlas.snackpackuniverse.com/"+q.flag;
      img.alt="Country flag";
      img.onerror=()=>status.textContent="Flag unavailable. Reconnect and refresh.";
    }
    if (q.path) {
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 220 130");
      svg.setAttribute("aria-label","Country outline");
      const path=document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",q.path);
      svg.append(path);parent.append(svg);
    }
  }
  function render(view) {
    const same=current && current.index===view.index && current.revision===view.revision && !!current.question===!!view.question;
    current=view;
    const players=byId("players");
    players.replaceChildren();
    for (const p of view.players) add(players,"span",(p.seat+1)+" · "+p.name+(p.seat===view.seat?" (you)":"")+
      (view.done ? " · "+p.score+"/"+view.total : p.here?" · here":" · away"));
    if (view.locked) {
      status.textContent=view.live ? view.answered+" of "+view.players.length+" answered" : view.answered+" of "+view.players.length+" finished";
      if (same && round.querySelector("button")) return;
      round.replaceChildren();
      if (!view.question) {add(round,"p","Answers locked. Waiting for the other players."); return;}
      add(round,"small","Question "+(view.index+1)+" of "+view.total);
      add(round,"h2",view.question.text);
      media(round,view.question);
      const choices=add(round,"div");choices.className="grid";
      view.question.choices.forEach((name,choice)=>{
        add(choices,"button",name).onclick=()=>move({t:"answer",index:view.index,choice});
      });
    } else {
      if (view.done) {
        const best=Math.max(...view.players.map(p=>p.score));
        const leaders=view.players.filter(p=>p.score===best);
        status.textContent=(leaders.length>1?"Shared first place · ":"Winner · ")+leaders.map(p=>p.name+" ("+(p.seat+1)+")").join(", ");
        if (!same) {
          round.replaceChildren();
          const details=add(round,"details");
          add(details,"summary","Review answers");
          for (const q of view.review) { add(details,"p",q.text+" "+q.answer); media(details,q); }
        }
      } else status.textContent=view.host?"Invite at least one friend before starting. Live games need everyone here.":"Waiting for the host to start.";
      if (view.host) setup();
    }
  }
  const submit=tables.connect(render,(message,fatal)=>{
    status.textContent=message;
    if (fatal) { current=null;round.replaceChildren();byId("players").replaceChildren(); }
  });
  function move(data) { submit({...data,revision:current.revision,roster:current.roster}); }
  setInterval(()=>{
    byId("clock").textContent=!current?.deadline ? "" : current.live ?
      Math.max(0,Math.ceil((current.deadline-current.offset-Date.now())/1000))+" seconds left" :
      "Closes "+new Date(current.deadline).toLocaleString();
  },250);
})();
