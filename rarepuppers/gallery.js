const filters = document.querySelector("[data-animal-filters]");
if (filters) {
  const buttons = [...filters.querySelectorAll("[data-animal]")];
  const cards = [...document.querySelectorAll("[data-category]")];
  const count = document.querySelector("[data-gallery-count]");

  function showCategory(category) {
    let visible = 0;
    for (const card of cards) {
      card.hidden = category !== "all" && card.dataset.category !== category;
      if (!card.hidden) visible++;
    }
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.animal === category));
    }
    count.textContent = `${visible} ${visible === 1 ? "photo" : "photos"}`;
  }

  const initial = new URL(location.href).searchParams.get("animal");
  showCategory(buttons.some(button => button.dataset.animal === initial) ? initial : "all");
  filters.hidden = false;

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const category = button.dataset.animal;
      const url = new URL(location.href);
      if (category === "all") url.searchParams.delete("animal");
      else url.searchParams.set("animal", category);
      history.replaceState(history.state, "", url);
      showCategory(category);
    });
  }
}
