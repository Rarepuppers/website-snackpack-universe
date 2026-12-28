(() => {
  const figure = document.querySelector('.sh-scenes');
  const image = figure.querySelector('img');
  const choices = figure.querySelectorAll('a');
  for (const link of choices) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const shot = document.querySelector('.sh-shots img[src="' + link.getAttribute('href') + '"]');
      if (!shot) return;
      event.preventDefault();
      image.src = link.href;
      image.alt = shot.alt;
      figure.querySelector('figcaption').textContent = link.dataset.tip;
      for (const item of choices) item.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'true');
    });
  }
})();
