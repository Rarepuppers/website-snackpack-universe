(() => {
  const get = (id) => document.getElementById(id);
  const preview = get("worksheet-preview");
  const paper = get("editor-sheet");
  const paperSize = get("paper-size");
  const addButton = get("add-centre");
  const removeButton = get("remove-stamp");
  const downloadButton = get("download-pdf");
  const readyLink = get("ready-pdf");
  const status = get("editor-status");
  const choices = document.querySelectorAll(".editor-options input");
  const sizes = { small: 0.14, large: 0.26 };
  const params = new URLSearchParams(location.search);
  const stamps = [];
  let selected, drag, sheet, dimensions, stampImage, stampUrl, originalUrl, pdfLibrary;
  let size = "small", mirrored = false, serial = 0;

  function move(stamp, x, y) {
    const [width, height] = dimensions;
    const stampHeight = sizes[stamp.size] * width / height * stampImage.height / stampImage.width;
    const clamp = (value, fraction) => Math.min(1 - fraction / 2, Math.max(fraction / 2, value));
    stamp.x = clamp(x, sizes[stamp.size]);
    stamp.y = clamp(y, stampHeight);
    stamp.button.style.left = `${stamp.x * 100}%`;
    stamp.button.style.top = `${stamp.y * 100}%`;
    stamp.button.style.width = `${sizes[stamp.size] * 100}%`;
    stamp.button.style.height = `${stampHeight * 100}%`;
    stamp.button.firstElementChild.style.transform = stamp.mirrored ? "scaleX(-1)" : "";
    stamp.button.setAttribute("aria-label", `Character ${stamp.id}, ${stamp.size}, ${stamp.mirrored ? "mirrored" : "original"}`);
  }

  function select(stamp) {
    selected?.button.setAttribute("aria-pressed", "false");
    selected = stamp;
    removeButton.disabled = !selected;
    if (!selected) return;
    selected.button.setAttribute("aria-pressed", "true");
    size = selected.size;
    mirrored = selected.mirrored;
    for (const choice of choices) {
      choice.checked = choice.value === (choice.name === "stamp-size" ? size : mirrored ? "mirrored" : "original");
    }
  }

  function add(x, y) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "editor-stamp";
    const art = document.createElement("img");
    art.src = stampUrl;
    art.alt = "";
    art.draggable = false;
    button.append(art);
    paper.append(button);
    const stamp = { id: ++serial, button, size, mirrored, x, y };
    stamps.push(stamp);
    move(stamp, x, y);
    select(stamp);
    button.focus({ preventScroll: true });
    status.textContent = "Character added.";
  }

  function remove() {
    if (!selected) return;
    const index = stamps.indexOf(selected);
    selected.button.remove();
    stamps.splice(index, 1);
    select(stamps[index] ?? stamps[index - 1]);
    (selected?.button ?? addButton).focus({ preventScroll: true });
    status.textContent = "Character removed.";
  }

  function changePaper() {
    dimensions = sheet.sizes[paperSize.value];
    const path = `/read/printables/${sheet.month}-${paperSize.value}`;
    originalUrl = `${path}.pdf`;
    get("original-pdf").href = originalUrl;
    paper.style.aspectRatio = dimensions.join(" / ");
    preview.src = `${path}-sheet.webp`;
    for (const stamp of stamps) move(stamp, stamp.x, stamp.y);
  }

  async function loadBytes(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load a printable file");
    return response.arrayBuffer();
  }

  function loadPdfLibrary() {
    if (pdfLibrary) return pdfLibrary;
    pdfLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./vendor/pdf-lib-1.17.1.min.js";
      script.onload = () => resolve(window.PDFLib.PDFDocument);
      script.onerror = () => { script.remove(); reject(new Error("Could not load the PDF editor")); };
      document.head.append(script);
    }).catch(error => {
      pdfLibrary = undefined;
      throw error;
    });
    return pdfLibrary;
  }

  async function download() {
    const basePdf = originalUrl;
    const artwork = stamps.map(({ x, y, size, mirrored }) => ({ x, y, size, mirrored }));
    const filename = `snackpack-${sheet.month}-${paperSize.value}${artwork.length ? "-custom" : ""}.pdf`;
    downloadButton.disabled = true;
    status.textContent = "Preparing your PDF…";
    try {
      let bytes = await loadBytes(basePdf);
      if (artwork.length) {
        const [PDFDocument, characterBytes] = await Promise.all([loadPdfLibrary(), loadBytes(stampUrl)]);
        const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
        const art = await pdf.embedPng(characterBytes);
        const [page] = pdf.getPages();
        const { width, height } = page.getSize();
        for (const stamp of artwork) {
          const w = sizes[stamp.size] * width;
          const h = w * art.height / art.width;
          page.drawImage(art, {
            x: stamp.x * width + (stamp.mirrored ? w / 2 : -w / 2),
            y: (1 - stamp.y) * height - h / 2,
            width: stamp.mirrored ? -w : w,
            height: h,
          });
        }
        bytes = await pdf.save();
      }
      if (readyLink.href) URL.revokeObjectURL(readyLink.href);
      readyLink.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      readyLink.hidden = false;
      const link = document.createElement("a");
      link.href = readyLink.href;
      link.download = filename;
      document.body.append(link);
      link.click();
      window.SPReadCount?.(sheet.month, artwork.length ? "custom-pdf-ready" : "plain-pdf-ready");
      link.remove();
      status.textContent = "Your PDF is ready.";
    } catch {
      status.textContent = "The PDF could not be prepared. Try again or use the original PDF.";
    } finally {
      downloadButton.disabled = false;
    }
  }

  function enableTools() {
    addButton.addEventListener("click", () => add(0.5, 0.72));
    removeButton.addEventListener("click", remove);
    paperSize.addEventListener("change", changePaper);
    downloadButton.addEventListener("click", download);
    for (const choice of choices) {
      choice.addEventListener("change", () => {
        if (choice.name === "stamp-size") size = choice.value;
        else mirrored = choice.value === "mirrored";
        if (selected) {
          selected.size = size;
          selected.mirrored = mirrored;
          move(selected, selected.x, selected.y);
        }
      });
    }

    paper.addEventListener("click", event => {
      if (event.target.closest(".editor-stamp")) return;
      const rect = paper.getBoundingClientRect();
      add((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    });
    paper.addEventListener("focusin", event => {
      const stamp = stamps.find(candidate => candidate.button === event.target);
      if (stamp && stamp !== selected) select(stamp);
    });
    paper.addEventListener("pointerdown", event => {
      const stamp = stamps.find(candidate => candidate.button === event.target);
      if (!stamp || drag || event.button !== 0) return;
      select(stamp);
      stamp.button.focus({ preventScroll: true });
      stamp.button.setPointerCapture(event.pointerId);
      const rect = paper.getBoundingClientRect();
      drag = { id: event.pointerId, stamp, x: stamp.x, y: stamp.y, left: event.clientX, top: event.clientY, rect };
    });
    paper.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      move(drag.stamp, drag.x + (event.clientX - drag.left) / drag.rect.width, drag.y + (event.clientY - drag.top) / drag.rect.height);
    });
    paper.addEventListener("lostpointercapture", event => {
      if (drag?.id === event.pointerId) drag = undefined;
    });
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    paper.addEventListener("keydown", event => {
      if (event.target !== selected?.button) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        remove();
      } else if (Object.hasOwn(arrows, event.key)) {
        event.preventDefault();
        const [x, y] = arrows[event.key];
        const step = event.shiftKey ? 0.05 : 0.015;
        move(selected, selected.x + x * step, selected.y + y * step);
      }
    });
  }

  async function initialise() {
    const loading = get("editor-loading");
    loading.textContent = "Loading the drawing sheet…";
    try {
      const response = await fetch("./sheets.json");
      if (!response.ok) throw new Error("Could not load the worksheet list");
      const catalog = await response.json();
      const month = params.get("month");
      const found = catalog.sheets.find(item => item.month === month) ?? (!month && catalog.sheets[0]);
      if (!found) {
        loading.textContent = "This drawing sheet is unavailable. Choose a sheet from All printables.";
        return;
      }
      sheet = { ...found, sizes: catalog.sizes };
      stampUrl = `/read/printables/${sheet.month}-stamp.png`;
      stampImage = new Image();
      stampImage.src = stampUrl;
      await stampImage.decode();
      window.SPReadCount?.(sheet.month,"editor-start");
      paperSize.value = params.get("paper") === "letter" ? "letter" : "a4";
      get("sheet-title").textContent = sheet.title;
      get("sheet-month").textContent = `${sheet.label} · Drawing sheet editor`;
      changePaper();
      await preview.decode();
      enableTools();
      get("editor").hidden = false;
      loading.hidden = true;
    } catch {
      loading.textContent = "The drawing sheet could not load. Try reloading or return to All printables.";
    }
  }

  initialise();
})();
