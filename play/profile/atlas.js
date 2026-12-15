// This frame is the only connection between the two sites. The Arcade session stays here.
(() => {
  const origin = "https://atlas.snackpackuniverse.com";
  const api = window.SPAccount;
  if (parent === window || !api) return;
  addEventListener("message", async event => {
    if (event.origin !== origin || event.source !== parent) return;
    const { action, id, generation, snapshot } = event.data || {};
    if (!["preview","sync"].includes(action) || typeof id !== "string") return;
    const reply = data => parent.postMessage({ type:"atlas-response", id, ...data },origin);
    if (api.ageBlocked()) return reply({ error: "blocked" });
    if (!api.signedIn()) return reply({ error: "signedOut" });
    const session = api.session();
    try {
      const result = await api.atlas({action,generation,snapshot});
      if (session !== api.session()) return reply({error:"changed"});
      reply({result});
    } catch (e) {
      reply({error:e.status === 401 ? "signedOut" : e.status === 409 ? "changed" : "unavailable"});
    }
  });
})();
