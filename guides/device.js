// The complete links work without JS. Never direct an unsupported device to a different app.
(() => {
  const card = document.querySelector('.guide-choice');
  if (!card) return;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const platform = apple ? 'apple' : /Android/i.test(navigator.userAgent) ? 'play' : '';
  if (new URLSearchParams(location.search).get('classroom') === '1' ||
      (platform && !card.querySelector('[data-platform="'+platform+'"]'))) {
    card.hidden = true;
    return;
  }
  if (platform) {
    for (const link of card.querySelectorAll('a[data-platform]')) link.hidden = link.dataset.platform !== platform;
    for (const code of card.querySelectorAll('img')) code.hidden = true;
  }
})();
