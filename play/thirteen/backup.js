(() => {
  const read=(key,fallback)=>JSON.parse(localStorage.getItem("sp_thirteen_"+key) || "null") ?? fallback;
  const keyFor=variant=>"save_"+variant.replace(/-/g,"_");
  function local() {
    window.prepareThirteenBackup(false);
    const saves={};
    const entries=Object.keys(localStorage).filter(k=>k.startsWith("sp_thirteen_save_"))
      .map(k=>JSON.parse(localStorage.getItem(k))).filter(x=>x?.variant)
      .sort((a,b)=>b.updatedAt-a.updatedAt);
    for (const entry of entries.slice(0,12)) saves[entry.variant]=entry;
    const records={};
    for (const level of ["easy","normal","sharp"]) records[level]=read("record_"+level,{won:0,lost:0});
    return {v:1,wins:read("wins",0),records,saves,practice:read("practice",{}),daily:read("days",[]),series:read("series",null)};
  }
  function combine(primary,other) {
    const out=structuredClone(primary);
    if (!other) return out;
    out.wins=Math.max(out.wins,other.wins);
    out.daily=[...new Set([...out.daily,...other.daily])].sort().slice(-400);
    for (const [id,value] of Object.entries(other.practice)) {
      if (!out.practice[id] || value==="solo") out.practice[id]=value;
    }
    for (const [level,r] of Object.entries(other.records)) {
      const a=out.records[level];
      if (!a || r.won+r.lost>a.won+a.lost || (r.won+r.lost===a.won+a.lost && r.won>a.won)) out.records[level]=r;
    }
    out.series ||= other.series;
    for (const [variant,entry] of Object.entries(other.saves)) {
      if (Object.keys(out.saves).length<12) out.saves[variant] ||= entry;
    }
    return out;
  }
  function restore(data) {
    const patch={wins:data.wins,practice:data.practice,days:data.daily};
    if (data.series) patch.series=data.series;
    for (const [level,r] of Object.entries(data.records)) patch["record_"+level]=r;
    for (const [variant,entry] of Object.entries(data.saves)) patch[keyFor(variant)]=entry;
    const prior=Object.keys(patch).map(k=>["sp_thirteen_"+k,localStorage.getItem("sp_thirteen_"+k)]);
    localStorage.setItem("sp_thirteen_recovery",JSON.stringify(prior));
    try {
      for (const [k,v] of Object.entries(patch)) localStorage.setItem("sp_thirteen_"+k,JSON.stringify(v));
    } catch (e) {
      undo(prior);
      throw e;
    }
    window.prepareThirteenBackup(true);
    location.reload();
  }
  function undo(prior) {
    for (const [k,v] of prior) {
      if (!/^sp_thirteen_(wins|days|practice|series|record_[a-z]+|save_[a-z0-9_]+)$/.test(k)) continue;
      if (v===null) localStorage.removeItem(k); else localStorage.setItem(k,v);
    }
  }
  function describe(node,body,title,data) {
    node(body,"h3",title);
    if (!data) { node(body,"p","No backup yet."); return; }
    node(body,"p",data.wins+" wins · "+Object.keys(data.practice).length+" practice activities · "+data.daily.length+" daily results");
    if (data.series) node(body,"small",data.series.board.mode+" · Series deal "+data.series.deal+" of 3");
    for (const entry of Object.values(data.saves)) node(body,"small",entry.variant+" · "+new Date(entry.updatedAt).toLocaleString());
  }
  window.thirteenBackup=async({sheet,node,button})=>{
    const body=sheet("Solo cloud backup");
    const account=SPAccount.session();
    const remote=await SPAccount.thirteen({action:"preview"});
    const here=local();
    describe(node,body,"This device",here);
    describe(node,body,"Cloud"+(remote.updated?" · "+new Date(remote.updated).toLocaleString():""),remote.data);
    node(body,"p","Back up manually. Your choice decides which matching deals and series to keep. Progress records combine. Up to 12 saved deals are included. Online hands stay at the table.");
    const request=async(action,data)=>{
      if (SPAccount.session()!==account) throw Error("Account changed. Reopen your backup.");
      return SPAccount.thirteen({action,data,generation:remote.generation,revision:remote.revision});
    };
    button(body,"Back up this device",async()=>{
      if (remote.data && !confirm("Replace matching cloud deals and series with this device’s versions?")) return;
      const snapshot=combine(local(),remote.data);
      if (remote.data) localStorage.setItem("sp_thirteen_previous_cloud",JSON.stringify({
        generation:remote.generation,revision:remote.revision+1,data:remote.data
      }));
      await request("save",snapshot);
      body.replaceChildren();node(body,"p","Backup saved.");
    });
    if (remote.data) {
      button(body,"Restore from cloud",async()=>{
        if (!confirm("Replace matching local deals and series? A recovery copy will stay on this device.")) return;
        const fresh=await request("preview");
        if (fresh.generation!==remote.generation || fresh.revision!==remote.revision) throw Error("Backup changed. Preview again.");
        restore(combine(remote.data,local()));
      });
      const prior=read("previous_cloud",null);
      if (prior?.generation===remote.generation && prior.revision===remote.revision) {
        button(body,"Undo last cloud replacement",async()=>{
          if (!confirm("Put the previous backup back in the cloud? Local games stay unchanged.")) return;
          await request("save",prior.data);
          localStorage.removeItem("sp_thirteen_previous_cloud");
          body.replaceChildren();node(body,"p","Previous backup restored.");
        });
      }
      button(body,"Delete cloud backup",async()=>{
        if (!confirm("Delete your Thirteen cloud backup and keep local games?")) return;
        await request("delete");
        localStorage.removeItem("sp_thirteen_previous_cloud");
        body.replaceChildren();node(body,"p","Cloud backup deleted.");
      });
    }
    if (read("recovery",null)) button(body,"Undo last restore",()=>{
      if (!confirm("Restore the games saved before the last cloud restore?")) return;
      undo(read("recovery"));
      localStorage.removeItem("sp_thirteen_recovery");
      window.prepareThirteenBackup(true);
      location.reload();
    });
  };
})();
