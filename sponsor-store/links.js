(() => {
  // Only the fixed tags emitted by the three status sites can select a route.
  const app = document.currentScript.dataset.sponsorApp;
  const query = new URLSearchParams(location.search);
  const source = query.get("utm_source");
  if (query.get("utm_medium") !== "sponsor" ||
      query.get("utm_campaign") !== "status_site_sponsor" ||
      query.get("utm_content") !== app) return;

  const stores = {
    "snack-haul": ["app-store", "google-play"],
    "tabletop-hole": ["app-store"],
  };
  const allowedSources = ["iscodexup.com", "isclaudeup.com", "isclaudedown.com"];
  if (!allowedSources.includes(source) || !stores[app] ||
      (app === "tabletop-hole" && source !== "iscodexup.com")) return;

  for (const link of document.querySelectorAll("a[data-sponsor-store]")) {
    const store = link.dataset.sponsorStore;
    if (stores[app].includes(store)) link.href = `/sponsor-store/${source}/${app}/${store}/`;
  }
})();
