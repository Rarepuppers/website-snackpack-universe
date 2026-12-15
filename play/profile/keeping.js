// The Arcade session never crosses the frame boundary.
(() => {
  const origin = "https://keepingup.snackpackuniverse.com";
  const api = window.SPAccount;
  if (parent === window || !api) return;
  addEventListener("message", async event => {
    if (event.origin !== origin || event.source !== parent) return;
    const {type,id,action,generation,revision,snapshot} = event.data || {};
    if (type !== "keeping-request" || !["preview","save","matches"].includes(action) || typeof id !== "string") return;
    const reply = data => parent.postMessage({type:"keeping-response",id,...data},origin);
    if (api.ageBlocked()) return reply({error:"blocked"});
    if (!api.signedIn()) return reply({error:"signedOut"});
    const session=api.session();
    try {
      const result = await api.keeping({action,generation,revision,snapshot});
      if (session !== api.session()) return reply({error:"changed"});
      reply({result});
    } catch (e) {
      reply({error:e.status===401?"signedOut":e.status===409?"changed":e.status===400?"invalid":"unavailable"});
    }
  });
})();
