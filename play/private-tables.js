(() => {
  "use strict";
  const api = window.SPAccount;
  const game = location.pathname.includes("atlas-tables") ? "atlas" : "thirteen";
  const atlas = game === "atlas";
  const id = new URLSearchParams(location.search).get("table");
  const invite = new URLSearchParams(location.hash.slice(1)).get("invite");
  const home = location.pathname;
  const title = atlas ? "Private challenges" : "My Tables";
  const link = key => home + "?table=" + encodeURIComponent(key);
  const names = atlas ? ["Compass","Summit","Horizon","Glacier","Island","Lagoon","Canyon","Harbour"]
    : ["Jade","Ruby","Pearl","Opal","Amber","Coral","Sapphire","Topaz"];
  const label = key => names[parseInt(key.slice(0,2),16)%names.length]+" · "+key.slice(0,6).toUpperCase();
  const date = time => new Date(time).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  const pending = r => !!r.locked && (atlas ? r.position<r.total && !r.answered :
    !r.resigned && r.winner==null && r.turn===r.seat);
  const device = crypto.randomUUID();
  const modal = document.createElement("dialog");
  modal.className = "pt-dialog";
  modal.setAttribute("aria-labelledby","pt-title");
  document.body.append(modal);
  function node(parent,tag,text) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  }
  function button(parent,text,fn) {
    const b = node(parent,"button",text);
    b.type = "button";
    b.className = "btn-game";
    b.onclick = async () => {
      b.disabled = true;
      try { await fn(); }
      catch (error) { notice.textContent = error.message; }
      finally { b.disabled=false; }
    };
    return b;
  }
  let notice;
  function sheet(name) {
    modal.replaceChildren();
    const header = node(modal,"header");
    node(header,"h2",name).id = "pt-title";
    button(header,"Close",()=>modal.close());
    const body = node(modal,"section");
    notice = node(modal,"p");
    notice.setAttribute("role","status");
    if (!modal.open) modal.showModal();
    return body;
  }
  function guestKey(key) {
    try { return localStorage.getItem("pt-guest-"+game+"-"+key); } catch { return null; }
  }
  const call = (action,fields={})=>{
    const guest=guestKey(fields.id||id);
    return api.rooms({game,id,action,guest,asGuest:!!guest,...fields});
  };
  function signIn(body) {
    node(body,"p","Sign in with your Arcade profile to host and resume on another device.");
    if (!api.ageBlocked()) {
      const a=node(body,"a","Open Arcade profile");
      a.href="/play/profile/";
      a.target="_blank";
      a.rel="noopener";
    }
  }
  async function list() {
    const body=sheet(title);
    let keys=[];
    try { keys=Object.keys(localStorage); } catch { /* no guest keys on this device */ }
    for (const k of keys.filter(k=>k.startsWith("pt-guest-"+game+"-"))) {
      const key=k.slice(("pt-guest-"+game+"-").length);
      const row=node(body,"article");
      node(row,"strong","Guest · "+label(key));
      button(row,"Resume",()=>location.assign(link(key)));
      button(row,"Forget",()=>{ if (confirm("Forget this device’s guest key? You may lose the seat.")) {localStorage.removeItem(k);row.remove();} });
    }
    if (!api.signedIn()) { signIn(body); return; }
    const result=await call("list");
    const items=node(body,"div");
    if (!result.rooms.length) node(items,"p","No rooms yet. Create one and share a private link.");
    for (const room of result.rooms.sort((a,b)=>Number(pending(b))-Number(pending(a)))) {
      const row=node(items,"article");
      const text=node(row,"div");
      node(text,"strong",label(room.id));
      const status = !room.locked ? (room.done || room.winner!=null ? "Finished" : "Lobby")
        : atlas ? (pending(room)?"Your question":"Waiting")+" · "+Math.min(room.position+1,room.total)+" of "+room.total
        : room.resigned ? "Computer playing" : room.winner!=null ? "Between deals" :
          pending(room) ? "Your turn" : room.timed ? "Live" : "Play when ready";
      if (pending(room)) row.classList.add("pt-due");
      node(text,"small",[room.hosting?"Host":"Member", room.members+"/"+(atlas?8:4),room.mode,status].filter(Boolean).join(" · "));
      node(text,"small","Active "+date(room.expires-30*86400000)+" · Expires "+date(room.expires));
      button(row,room.locked?"Resume":"Open",()=>location.assign(link(room.id)));
      button(row,"Manage",()=>manage(room.id));
    }
    button(body,atlas?"Create challenge":"Create table",async()=>location.assign(link((await call("create")).id))).disabled=result.rooms.filter(r=>r.hosting).length>=5;
    button(body,"Refresh",list);
    node(body,"small","Up to five hosted and ten joined rooms. Inactive rooms expire after 30 days.");
    if (!atlas) button(body,"Solo cloud backup",()=>window.thirteenBackup({sheet,node,button}));
  }
  async function manage(key) {
    const info = await call("details",{id:key});
    const body=sheet(label(key));
    node(body,"small","Expires "+date(info.expires));
    const self=info.members.find(m=>m.self);
    const request=(action,extra)=>call(action,{id:key,revision:info.revision,...extra});
    node(body,"p",info.locked?"Seats are fixed until the match ends.":"Share a private invitation with people you know.");
    for (const m of info.members) {
      const row=node(body,"article");
      node(row,"span",(m.seat+1)+" · "+m.name+(m.self?" (you)":"")+(m.hosting?" · Host":""));
      if (!info.locked && self.hosting && m.guest) button(row,"Free guest seat",async()=>{
        if (!confirm("Remove this guest seat?")) return;
        await request("removeGuest",{seat:m.seat}); await manage(key);
      });
      if (!info.locked && self.hosting && !m.self && !m.guest) button(row,"Make host",async()=>{
        if (!confirm("Transfer this room and cancel its invitation?")) return;
        await request("transfer",{seat:m.seat}); await manage(key);
      });
    }
    if (info.history?.length) {
      const details=node(body,"details");
      node(details,"summary","Recent results");
      for (const item of info.history) node(details,"p",new Date(item.finished).toLocaleDateString()+" · "+item.summary);
    }
    if (self.guest && api.signedIn()) button(body,"Link seat to this profile",async()=>{
      if (!confirm("Use the signed-in profile for this guest seat? Live matches must finish first.")) return;
      await request("link",{asGuest:false});
      localStorage.removeItem("pt-guest-"+game+"-"+key);
      location.reload();
    });
    if (self.hosting) {
      if (!info.locked) {
        const opt=node(body,"label");
        const guests=node(opt,"input"); guests.type="checkbox";
        opt.append(" Allow guests on this link");
        const share=node(body,"div");
        button(body,"New invitation",async()=>{
          const data=await request("invite",{guests:guests.checked});
          info.revision=data.revision;
          share.replaceChildren();
          const field=node(share,"input");
          field.readOnly=true;
          field.setAttribute("aria-label","Private invitation");
          field.value=location.origin+home+"#invite="+data.invite;
          button(share,"Copy link",async()=>{
            field.select();
            await navigator.clipboard.writeText(field.value);
            notice.textContent="Link copied.";
          });
          node(share,"small","Valid for seven days. Creating a link replaces the previous invitation.");
        });
      }
      button(body,"Revoke invitation",async()=>{await request("revoke");await manage(key);notice.textContent="Invitation revoked.";});
    }
    if (!info.locked) button(body,self.hosting?"Close room":"Leave room",async()=>{
      if (!confirm(self.hosting?"Close this room for everyone?":"Give up this seat?")) return;
      await request(self.hosting?"close":"leave");
      location.assign(home+"#tables");
    });
    if (!id) button(body,title,list);
  }
  function accept() {
    const body=sheet(atlas?"Geography invitation":"Thirteen invitation");
    node(body,"p","Join this private room? Other players will see your Arcade nickname or a guest seat.");
    if (!api.signedIn()) signIn(body);
    button(body,api.signedIn()?"Join room":"Join as guest",async()=>{
      const pending="pt-pending-"+game;
      const guest=api.signedIn()?null:(sessionStorage.getItem(pending)||crypto.randomUUID());
      if (guest) sessionStorage.setItem(pending,guest);
      const result=await call("join",{invite,guest});
      if (guest) {
        localStorage.setItem("pt-guest-"+game+"-"+result.id,guest);
        sessionStorage.removeItem(pending);
      }
      location.replace(link(result.id));
    });
  }

  function connect(render,report) {
    const banner=document.createElement("p");
    banner.className="pt-connection";
    banner.setAttribute("role","status");
    (document.getElementById(atlas?"message":"r-status"))?.before(banner);
    let recovering=false, hide;
    function reconnect() {
      if (stopped) return;
      recovering=true;
      clearTimeout(hide);
      banner.textContent="Reconnecting… Check the table before playing again.";
    }
    window.addEventListener("offline",reconnect);
    window.addEventListener("online",()=>update());
    let stopped=false, busy=false, timer, previous="", claimed=false, queued=null;
    let socket, retryAt=0, failures=0, dirty=false, wakeTimer;
    function refresh() {
      if (busy || document.hidden) { dirty=true; return; }
      if (wakeTimer) return;
      wakeTimer=setTimeout(()=>{wakeTimer=null;update();},100);
    }
    function watch() {
      if (socket || stopped || Date.now()<retryAt || !window.WebSocket) return;
      try {
        const stream=new WebSocket(api.url.replace(/^http/,"ws")+"/watch/"+id,"seat-"+device);
        socket=stream;
        stream.onopen=()=>{ failures=0; refresh(); };
        stream.onmessage=event=>{ if (event.data==="refresh") refresh(); };
        stream.onclose=()=>{
          if (socket!==stream) return;
          socket=null;
          retryAt=Date.now()+Math.min(60000,3000*2**Math.min(failures++,5));
          if (!stopped) refresh();
        };
      } catch { retryAt=Date.now()+60000; }
    }
    async function update(move) {
      if (stopped) return;
      if (busy) { if (move && !queued) queued=move; else if (!move) dirty=true; return; }
      clearTimeout(timer);
      busy=true;
      let wait=2000;
      try {
        const next=await call(!claimed?"claim":move?"move":"poll",{device,move});
        if (recovering) {
          recovering=false;
          banner.textContent="Reconnected. Table updated.";
          hide=setTimeout(()=>banner.textContent="",3500);
        }
        claimed=true;
        watch();
        const {now,...state}=next;
        const signature=JSON.stringify(state);
        if (signature!==previous || move) {
          render({...state,offset:now-Date.now()});
          previous=signature;
        }
        // The active-seat window is 15s. Only untimed games can sleep longer.
        if (socket?.readyState===1) wait=state.locked && (atlas ? !state.live : state.playing && state.async) ? 60000 : 10000;
        else if (state.done || state.winner!=null) wait=6500;
        else if ((state.async && !state.deadline) || (atlas && !state.live)) wait=4500;
        if (state.deadline) wait=Math.max(150,Math.min(wait,state.deadline-now+60));
      } catch (e) {
        stopped=[401,403,404,423].includes(e.status);
        previous="";
        if (stopped) banner.textContent="";
        else if (!e.status || e.status>=500) reconnect();
        report(e.message,stopped);
        wait=stopped?0:2500;
      } finally {
        busy=false;
        if (!stopped && queued) { const next=queued; queued=null; update(next); }
        else if (stopped) socket?.close();
        else if (dirty && !document.hidden) { dirty=false; refresh(); }
        else timer=setTimeout(()=>update(),document.hidden?Math.max(wait,12000):wait);
      }
    }
    document.addEventListener("visibilitychange",()=>{if(!document.hidden) { dirty=false; update(); }});
    window.addEventListener("pagehide",()=>{stopped=true;clearTimeout(timer);socket?.close();});
    window.addEventListener("pageshow",event=>{if(event.persisted) location.reload();});
    window.addEventListener("storage",e=>{
      if (!e.key || e.key==="sp_arcade_session") location.reload();
    });
    update();
    return move=>update(move);
  }
  window.PrivateTables={ id,connect,manage:()=>manage(id),list,label };
  function discover() {
    api.catalog().then(config=>{
    if (!config.privateRooms) {
      if (atlas) document.getElementById("message").textContent="Private challenges are unavailable here.";
      return;
    }
    const mount=document.querySelector(atlas?"#atlas-controls":".th-friends-dialog .th-actions");
    if (!mount) return;
    button(mount,title,async()=>{
      mount.closest("dialog")?.close();
      await list();
    });
    if (invite) accept();
    else if (location.hash==="#tables" || atlas) return list();
    }).catch(e=>{
      if(notice) notice.textContent=e.message;
      else if (atlas || invite || location.hash==="#tables") node(sheet(title),"p","Could not reach Arcade. Reconnect and reload.");
    });
  }
  if (!id) {
    if (atlas || invite || location.hash==="#tables") discover();
    else document.addEventListener("DOMContentLoaded",()=>{
      document.getElementById("t-open-online")?.addEventListener("click",discover,{once:true});
    });
  }
})();
