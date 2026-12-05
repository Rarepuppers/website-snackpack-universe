// Development-only preview of the exact game distribution files.
const audio = document.querySelector("audio");
const status = document.querySelector("#selected");
const manifest = await fetch(new URL("../models.json",import.meta.url)).then(response => response.json());
let active;
for (const [group,entries] of Object.entries(manifest.audio)) {
  const list = document.getElementById(group);
  for (const [id,path] of Object.entries(entries)) {
    const name = id.replaceAll("_"," ").replace(/^./,letter => letter.toUpperCase());
    const button = Object.assign(document.createElement("button"),{type:"button",textContent:name});
    button.setAttribute("aria-pressed","false");
    button.dataset.audio = id;
    button.addEventListener("click",async () => {
      active?.setAttribute("aria-pressed","false");
      active = button;
      active.setAttribute("aria-pressed","true");
      audio.loop = group === "music";
      audio.src = new URL(`../${path}`,import.meta.url);
      status.textContent = audio.loop ? `${name} · looping` : name;
      try { await audio.play(); }
      catch (error) {
        if (active === button && error.name !== "AbortError") status.textContent = `${name} could not play`;
      }
    });
    list.append(button);
  }
}
