// Preserve the direct link for visitors without dialog support or JavaScript.
(() => {
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  const link = document.querySelector('a[data-app-trailer]');
  if (!link) return;
  const id = new URL(link.href).searchParams.get('v');
  if (!/^[\w-]{11}$/.test(id || '')) return;
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'app-trailer';
    dialog.setAttribute('aria-label', link.dataset.appTrailer);
    const bar = document.createElement('div');
    const fallback = document.createElement('a');
    fallback.href = link.href;
    fallback.textContent = 'Watch on YouTube ↗';
    fallback.target = '_blank';
    fallback.rel = 'noopener noreferrer';
    const close = document.createElement('button');
    close.type = 'button';
    close.autofocus = true;
    close.textContent = 'Close ×';
    close.addEventListener('click', () => dialog.close());
    bar.append(fallback, close);
    const player = document.createElement('iframe');
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.title = link.dataset.appTrailer;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
    dialog.append(bar, player);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
    event.preventDefault();
  });
})();
