// Keep both links usable without scripts or on desktop. Device selection
// is independent of consent to anonymous arcade counts.
(() => {
  const offer = document.querySelector('.brain-offer');
  if (!offer) return;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apple) offer.dataset.device = 'apple';
  else if (/Android/i.test(navigator.userAgent)) offer.dataset.device = 'play';
})();
