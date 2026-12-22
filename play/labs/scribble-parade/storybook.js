// One local spread per drawing. Keep the original scene aspect ratio for separate exports.
import * as store from "./store.js";
import * as host from "./host.js";
const $ = id => document.getElementById(id);

export function storybook(pictures, saveIndex) {
  const modal = $("storybook"), title = $("storyTitle"), gate = $("storyGate"), status = $("storyStatus");
  let pages = [], pos = 0, version = 0, record, sum, pending = Promise.resolve();
  const entries = () => pictures().filter(p => p.spread).sort((a,b) => b.spread - a.spread);
  function refresh() {
    const count = entries().length;
    $("library").hidden = !count;
    $("totalPages").textContent = count;
  }
  function add(p, paper, scene) {
    const key = "book-" + p.id;
    // toBlob snapshots both canvases before another drawing can replace them.
    const files = Promise.all([store.blob(paper, "image/jpeg"), scene ? store.blob(scene, "image/jpeg") : null]);
    pending = pending.then(async () => {
      const [drawing, photo] = await files;
      if (!pictures().includes(p)) return;
      if (!await store.put(key, {drawing, photo})) throw Error("book");
      p.spread = Date.now();
      if (!await saveIndex()) throw Error("index");
      refresh();
      return true;
    }).catch(() => { host.send("unsaved"); return false; });
    return pending;
  }
  function reset() {
    gate.hidden = true; $("answer").value = ""; status.textContent = "";
    $("exportChoice").value = $("exportChoice").hidden ? "drawing" : "both";
  }
  function close() {
    ++version; reset(); record = null;
    modal.close();
    $("spread").width = 1;
  }
  async function show(next) {
    reset();
    const ticket = ++version;
    pos = next;
    const page = pages[pos];
    title.value = page.title || "";
    $("pageNo").textContent = (pos + 1) + " / " + pages.length;
    $("older").disabled = pos === pages.length - 1;
    $("newer").disabled = pos === 0;
    record = null; $("exportPage").disabled = true;
    const c = $("spread");
    c.width = 1800; c.height = 900;
    try {
      const data = await store.get("book-" + page.id);
      const [left, right] = await Promise.all([data.drawing, data.photo].filter(Boolean).map(store.picture));
      try {
        if (version !== ticket) return;
        modal.classList.toggle("single", !right);
        $("exportChoice").hidden = !right;
        $("exportChoice").value = right ? "both" : "drawing";
        c.setAttribute("aria-label", right ? "Drawing and 3D scene" : "Colouring book picture");
        c.width = right ? 1800 : 900;
        const ctx = c.getContext("2d");
        ctx.drawImage(left,0,0,900,900);
        if (right) {
          // Keep the entire original, including tall ears and mid-jump poses.
          // Echo the scene colours into the margins of the square book page.
          const wash = document.createElement("canvas");
          wash.width = wash.height = 8;
          wash.getContext("2d").drawImage(right,0,0,8,8);
          ctx.drawImage(wash,900,0,900,900);
          ctx.fillStyle = "rgba(255,248,225,.45)";
          ctx.fillRect(900,0,900,900);
          const scale = 900 / Math.max(right.width,right.height);
          const w = right.width * scale, h = right.height * scale;
          ctx.drawImage(right,900+(900-w)/2,(900-h)/2,w,h);
        }
        const paper = c.parentElement;
        paper.classList.remove("leafing");
        void paper.offsetWidth;
        paper.classList.add("leafing");
        record = data; $("exportPage").disabled = false;
      } finally { left.close(); right?.close(); }
    } catch { if (ticket === version) status.textContent = "Couldn’t open this page."; }
  }
  async function read(id) {
    await pending;
    pages = entries();
    if (!pages.length || modal.open) return;
    modal.showModal();
    $("closeBook").focus();
    await show(Math.max(0, pages.findIndex(p => p.id === id)));
  }
  title.oninput = () => {
    const page = pages[pos];
    page.title = title.value.trim();
    saveIndex().then(ok => { if (!ok) status.textContent = "Couldn’t save the name."; });
  };
  title.onkeydown = e => { if (e.key === "Enter") title.blur(); };
  $("closeBook").onclick = close;
  modal.oncancel = e => { e.preventDefault(); close(); };
  $("older").onclick = () => show(pos+1);
  $("newer").onclick = () => show(pos-1);
  $("library").onclick = () => read();
  function challenge() {
    const a = 26 + Math.floor(Math.random()*40), b = 15 + Math.floor(Math.random()*20);
    sum = a+b;
    $("question").textContent = a + " + " + b + " = ";
    $("answer").value = "";
    gate.hidden = false; $("answer").focus(); gate.scrollIntoView({block:"nearest"});
  }
  function image() {
    const mode = record.photo ? $("exportChoice").value : "drawing";
    return mode === "both" ? store.blob($("spread"),"image/jpeg") : Promise.resolve(record[mode]);
  }
  $("exportPage").onclick = async () => {
    if (!host.isApp) { challenge(); return; }
    const ticket = version;
    const reader = new FileReader();
    reader.onload = () => { if (ticket === version) host.send("export-picture", reader.result); };
    reader.onerror = () => { status.textContent = "Couldn’t prepare this picture."; };
    reader.readAsDataURL(await image());
  };
  gate.onsubmit = async e => {
    e.preventDefault();
    if (gate.hidden || !record) return;
    if (Number($("answer").value) !== sum) { challenge(); status.textContent = "Try this one."; return; }
    gate.hidden = true; status.textContent = "";
    const kind = record.photo ? $("exportChoice").value : "drawing";
    try {
      const file = new File([await image()],"Scribble-"+kind+".jpg",{type:"image/jpeg"});
      if (e.submitter === $("sendFile") && navigator.canShare?.({files:[file]})) {
        await navigator.share({files:[file]});
      } else {
        const link = document.createElement("a");
        link.download = file.name; link.href = URL.createObjectURL(file); link.click();
        setTimeout(() => URL.revokeObjectURL(link.href),30000);
      }
    } catch (error) { if (error.name !== "AbortError") status.textContent = "Try saving the picture instead."; }
  };
  $("sendFile").hidden = true;
  try {
    if (!host.isApp && navigator.canShare?.({files:[new File(["x"],"picture.jpg",{type:"image/jpeg"})]})) $("sendFile").hidden = false;
  } catch { /* File sharing is optional. Download still works. */ }
  $("cancelGate").onclick = reset;
  return {refresh, add, read, close, active: () => modal.open, drop: async id => { await pending; await store.drop("book-"+id); }};
}
