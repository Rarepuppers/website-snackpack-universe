// Keep searches on this page. A nickname or landmark leads to its parent entry.
(() => {
  function openVisit() {
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  openVisit();
  addEventListener("hashchange", openVisit);
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#visit-"]');
    if (link && link.hash === location.hash) openVisit();
  });

  const panel = document.getElementById("codex-search");
  const input = panel.querySelector("input");
  const status = panel.querySelector("p");
  const list = panel.querySelector("ul");
  const directory = JSON.parse(document.getElementById("codex-directory").textContent);
  const normal = value => value.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
  function search() {
    const query = normal(input.value);
    list.replaceChildren();
    const matches = [];
    if (query) {
      for (const [kind, name, href, ...aliases] of directory) {
        const label = [name, ...aliases].find(s => normal(s) === query)
          ?? [name, ...aliases].find(s => normal(s).includes(query));
        if (label) matches.push({ kind, name, href, label, exact: normal(label) === query });
      }
    }
    matches.sort((a, b) => b.exact - a.exact || a.name.localeCompare(b.name));
    for (const { kind, name, href, label } of matches) {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = href;
      link.textContent = label === name ? name : label + " · " + name;
      const type = document.createElement("small");
      type.textContent = kind;
      li.append(type, link);
      list.append(li);
    }
    list.hidden = !matches.length;
    status.textContent = !input.value.trim() ? "" : matches.length
      ? matches.length + (matches.length === 1 ? " match" : " matches")
      : "No matches. Try a shorter name.";
  }
  input.addEventListener("input", search);
  panel.hidden = false;
  search();
})();
