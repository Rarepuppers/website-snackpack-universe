// Ordinary store links work without scripts. Device selection and local
// frequency limits are independent of consent to anonymous event counts.
(() => {
  const card = document.querySelector('.brain-offer');
  const tip = document.querySelector('.foot-support a');
  if (new URLSearchParams(location.search).get('classroom') === '1') {
    if (card) card.hidden = true;
    if (tip) tip.parentElement.hidden = true;
    return;
  }
  if (location.pathname === '/play/' && tip && document.referrer.startsWith(location.origin + '/play/last-bastion/')) {
    const back = document.createElement('a');
    back.href = tip.href.replace('play-hub-badge', 'play-last-bastion-return');
    back.className = 'text-link return-tip';
    back.textContent = 'Support ad-free games · One-time tip from US$3 via Stripe';
    back.target = '_blank';
    back.rel = 'noopener';
    document.querySelector('main h1')?.after(back);
  }
  if (!card) return;
  const source = card.dataset.arcadeSource;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const device = apple ? 'apple' : /Android/i.test(navigator.userAgent) ? 'play' : null;
  if (device) card.dataset.device = device;
  const box = document.querySelector('.sp-suggestion');
  if (device && box) box.dataset.device = device;
  if (apple && !card.querySelector('[data-store=apple]')) {
    card.hidden = true;
    return;
  }
  for (const link of document.querySelectorAll('a[data-store=play]')) {
    const route = /^\/go\/arcade\/([a-z0-9-]+)\/(braingames[23]?|basicmath|sentencesspelling)\/$/.exec(link.pathname);
    if (!route || link.origin !== location.origin) continue;
    const ref = 'utm_source=website&utm_medium=arcade&utm_campaign=' + route[1];
    link.href = 'https://play.google.com/store/apps/details?id=com.snackpackuniverse.' + route[2] +
      '&referrer=' + encodeURIComponent(ref);
  }

  const key = 'sp_arcade_offers_v1';
  const day = 86400000;
  const panel = document.getElementById('after-game');
  const api = window.SnackPack = window.SnackPack || {};
  const signal = name => api.offerEvent?.(name);
  // Serialize completions from simultaneous tabs. Fail closed on blocked storage.
  function update(change) {
    function run() {
      try {
        const state = JSON.parse(localStorage.getItem(key) || '{}');
        const afterSave = change(state, Date.now());
        localStorage.setItem(key, JSON.stringify(state));
        afterSave?.();
      } catch (_) { /* Permanent links remain available. */ }
    }
    if (navigator.locks) return navigator.locks.request(key, run).catch(() => {});
    run();
  }
  function pause(days, hide = false) {
    return update((state, now) => {
      state.until = Math.max(state.until || 0, now + days * day);
      if (hide) state.hide = true;
    });
  }
  function tapped(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    if (event.target.closest('a[data-store]')) pause(90);
  }
  document.addEventListener('click', tapped);
  document.addEventListener('auxclick', tapped);
  if (!box || !panel || !device) return;
  const slot = box.querySelector('[data-result-link]');
  if (slot) {
    const badge = card.querySelector('[data-store=' + device + ']');
    if (!badge) return;
    const link = badge.cloneNode(false);
    link.removeAttribute('class');
    link.removeAttribute('aria-label');
    link.textContent = apple ? 'Get it on the App Store' : 'Get it on Google Play';
    const listing = new URL(link.href);
    if (apple) listing.searchParams.set('ct', 'arcade-' + source + '-result');
    else {
      const ref = new URLSearchParams(listing.searchParams.get('referrer'));
      ref.set('utm_campaign', source + '-result');
      listing.searchParams.set('referrer', ref);
    }
    link.href = listing.href;
    slot.replaceWith(link);
  }
  let completed = false;
  api.resetOffer = () => {
    completed = false;
    box.hidden = true;
  };
  box.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const hide = button.hasAttribute('data-hide');
    pause(30, hide);
    signal(hide ? 'offer-hide' : 'offer-dismiss');
    box.hidden = true;
    panel.querySelector('[data-replay]')?.focus({ preventScroll: true });
  });
  api.roundComplete = () => {
    if (completed || panel.hidden) return;
    completed = true;
    return update((state, now) => {
      const date = new Date(now);
      const weekday = date.getDay() > 0 && date.getDay() < 6;
      if (weekday && date.getHours() >= 8 && date.getHours() < 15) return;
      const today = [date.getFullYear(), ...[date.getMonth()+1, date.getDate()].map(n => String(n).padStart(2,'0'))].join('-');
      if (state.hide || localStorage.getItem('sp_donate_shown_on') === today) return;
      if (source === 'thirteen' && String(window.SnackPackStore?.get('thirteen', 'app_reminder_deals')) === '3') return;
      state[source] = Math.min(2, (state[source] || 0) + 1);
      if (state[source] < 2 || state.until > now || panel.hidden || !completed || document.hidden) return;
      state.until = now + 7 * day;
      return () => {
        signal('offer-eligible');
        box.hidden = false;
        if (source === 'thirteen') api.countAppReminderShown?.();
      };
    });
  };
})();
