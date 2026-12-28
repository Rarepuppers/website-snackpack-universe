(() => {
  for (const book of document.querySelectorAll(".little-book")) {
    const pages = [...book.querySelectorAll(".little-page")];
    const back = book.querySelector("[data-back]");
    const next = book.querySelector("[data-next]");
    const end = book.querySelector("[data-end]");
    const mode = book.querySelector("[data-mode]");
    let index = 0;
    let all = false;
    function render() {
      pages.forEach((page, i) => { page.hidden = !all && i !== index; });
      back.hidden = all;
      back.disabled = index === 0;
      next.hidden = all || index === pages.length - 1;
      end.hidden = !next.hidden;
      mode.hidden = false;
      mode.textContent = all ? "One page at a time" : "All pages";
    }
    function turn(step) {
      index += step;
      render();
      if (next.hidden) end.focus({preventScroll:true});
      else if (back.disabled) next.focus({preventScroll:true});
      book.scrollIntoView({block:"start"});
    }
    back.onclick = () => turn(-1);
    next.onclick = () => turn(1);
    mode.onclick = () => { all = !all; render(); };
    function open() {
      if (location.hash !== "#" + book.id) return;
      for (const image of book.querySelectorAll("img")) image.loading = "eager";
      index = 0;
      all = false;
      render();
      book.focus({preventScroll:true});
      book.scrollIntoView({block:"start"});
    }
    window.addEventListener("hashchange", open);
    open();
  }
})();
