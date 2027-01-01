// The link still opens YouTube with a modifier key or without JavaScript.
document.querySelectorAll(".trailer-screen > a[data-video]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const player = document.createElement("iframe");
    player.title = link.dataset.title;
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.allowFullscreen = true;
    player.referrerPolicy = "strict-origin-when-cross-origin";
    player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0&playsinline=1`;
    if (link.hasAttribute("data-tall")) player.className = "tall";
    link.replaceWith(player);
    player.focus();
  });
});
