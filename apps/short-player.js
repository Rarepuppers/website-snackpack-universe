// Load YouTube only after a tap. Without scripts the link opens the Short.
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-short]");
  if (!link || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  const player = document.createElement("iframe");
  player.title = link.dataset.title;
  player.src = "https://www.youtube-nocookie.com/embed/" + link.dataset.short + "?autoplay=1&playsinline=1";
  player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  player.allowFullscreen = true;
  player.referrerPolicy = "strict-origin-when-cross-origin";
  link.replaceWith(player);
  player.focus();
});
