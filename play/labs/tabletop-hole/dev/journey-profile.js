// QA only. Append after game.js in a disposable study bundle. No production import.
(async () => {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const $ = id => document.getElementById(id);
  const rows = [];
  const label = document.createElement("pre");
  label.style.cssText = "position:fixed;z-index:99999;top:2%;left:10%;color:white;background:#132732;padding:8px;font:10px/1.12 monospace;pointer-events:none";
  const report = text => {
    label.textContent = text;
    localStorage.setItem("journey_profile",text);
  };
  const key = window.TabletopHoleHost ? "th_proto_v1" : "journey_study_v2", before = localStorage.getItem(key);
  try {
    while (!window.__th || (!$("go") && !$("journey"))) await frame();
    $("journey")?.click();
    const app = window.__th;
    if (!app.game.level.journey) return;
    const host = window.TabletopHoleHost;
    if (host) {
      const send = host.send.bind(host);
      host.send = (type,data) => { if (type !== "save" && type !== "haptic") send(type,data); };
    }
    document.body.append(label);
    await Promise.all([app.view.modelsReady,app.view.journeyArtReady]);
    if (app.view.reduceMotion.matches && $("preview-zoom")?.getAttribute("aria-pressed") !== "true") $("preview-zoom")?.click();
    for (let run=0;run<=10;run++) {
      if (run) { $("pause").click(); $("restart").click(); }
      while ($("go").disabled) await frame();
      $("go").click();
      for (let i=0;i<12;i++) await frame();
      const g=app.game, rand=app.TH.rng(11), mem={};
      // Fast forward between reveals. Exclude the bot burst from presentation times.
      for (let stage=1;stage<=(run ? 1 : g.layers.length);stage++) {
        for (let i=0;i<10000 && g.stage<stage;i++) g.step(app.TH.botInput(g,"expert",rand,mem));
        if (g.stage!==stage) throw Error("Stage unreachable");
        const start=performance.now();
        let last=await frame();
        const entry=(performance.now()-start).toFixed(1);
        if ($("skip-reveal").hidden) throw Error("Missing reveal");
        const time=g.time, samples=[];
        while (!$("skip-reveal").hidden) {
          const now=await frame();
          if (document.hidden || g.time!==time) throw Error("Interrupted reveal");
          samples.push(now-last);
          last=now;
        }
        samples.sort((a,b)=>a-b);
        // Let the actual game run between zooms. Keep the bot burst outside the window.
        const play=[];
        for(let n=0;n<75;n++){
          const stamp=await frame();
          if(document.hidden || g.stage!==stage) throw Error("Interrupted play sample");
          play.push(stamp-last);
          last=stamp;
        }
        play.sort((a,b)=>a-b);
        const {geometries,textures}=app.view.renderer.info.memory;
        const length=localStorage.getItem(key)?.length || 0;
        rows.push([run,stage,samples.length,samples[Math.ceil(samples.length*.95)-1].toFixed(1),
          samples.at(-1).toFixed(1),geometries,textures,length,entry,play[Math.ceil(play.length*.95)-1].toFixed(1),play.at(-1).toFixed(1)].join(" "));
        report("run area frames p95 max geom tex save entry play95 peak\n"+rows.join("\n"));
        if (length>=65536) throw Error("Native save limit exceeded");
      }
    }
    report("DONE run area frames p95 max geom tex save entry play95 peak\n"+rows.join("\n"));
  } catch (error) { report("FAILED "+error.message+"\n"+rows.join("\n")); }
  finally {
    if (before===null) localStorage.removeItem(key);
    else localStorage.setItem(key,before);
  }
})();
