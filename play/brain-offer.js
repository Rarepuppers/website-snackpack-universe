// Ordinary store links work without scripts. Device selection and local
// frequency limits are independent of consent to anonymous event counts.
(() => {
  const card = document.querySelector('.brain-offer');
  const tip = document.querySelector('.foot-support a');
  const support = document.querySelector('[data-support]');
  const dialog = document.querySelector('#support-arcade');
  if (new URLSearchParams(location.search).has('classroom')) {
    if (support) support.parentElement.hidden = true;
    dialog?.remove();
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
  const key = 'sp_arcade_offers_v1';
  // The first visit stays quiet across games and tabs, except that Thirteen
  // offers its app after the first finished game. A visit ends after
  // 30 minutes without a page load or a completed game. No IDs or history.
  function returning() {
    try {
      const now = Date.now();
      const visit = JSON.parse(localStorage.getItem('sp_arcade_visit') || '{}');
      const back = !!visit.back || (Number.isFinite(visit.last) && now - visit.last > 1800000);
      localStorage.setItem('sp_arcade_visit', JSON.stringify({last:now,back}));
      return back;
    } catch { return false; }
  }
  returning();
  const day = 86400000;
  const api = window.SnackPack = window.SnackPack || {};
  const signal = name => api.offerEvent?.(name);
  if (support && dialog?.showModal) {
    support.addEventListener('click', e => {
      e.preventDefault();
      dialog.showModal();
      signal('tip-menu-open');
    });
    dialog.querySelector('a').addEventListener('click', () => {
      signal('tip-menu-click');
      dialog.close();
    });
  }
  const schoolHours = date => date.getDay() > 0 && date.getDay() < 6 && date.getHours() >= 8 && date.getHours() < 15;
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

  // One quiet tip line inside the finished-game card, at most once a week and
  // never in the same week as an app suggestion. Opening Stripe is the most we
  // can know: it does not confirm a payment, so it only pauses the line.
  const suggestion = document.querySelector('.sp-suggestion');
  const slug = /^\/play\/([a-z0-9-]+)\/$/.exec(location.pathname)?.[1];
  // 2048 waits for its 27 December 2026 review. The two learning games are
  // mostly played by children, so they never ask.
  const night = location.pathname.startsWith('/play/together/');
  const asksTips = night || (tip && slug && !['2048','typing','math-facts','memory-match','snakes-and-ladders'].includes(slug));
  const platform = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'apple' : /Android/.test(navigator.userAgent) ? 'play' : null;
  let nightId;
  const tipSignal = action => night ? window.gameNightEvent?.(nightId, action) : signal(action);
  const tipAllowed = (state, now) => asksTips && !state.hide && !state.tipHide &&
    (state.finishes || 0) >= 3 && !(state.tipUntil > now);
  let line = null;
  let finishedAt = 0;
  function pauseTip(days, hide = false) {
    return update((state, now) => {
      state.tipUntil = Math.max(state.tipUntil || 0, now + days * day);
      if (hide) state.tipHide = true;
    });
  }
  function buildLine() {
    line = document.createElement('div');
    line.className = 'sp-tip-line';
    line.hidden = true;
    line.setAttribute('role', 'group');
    line.setAttribute('aria-label', 'Leave a tip');
    line.innerHTML = '<span>A tip helps cover server costs and keeps the games ad-free.</span>' +
      '<a target="_blank" rel="noopener">Leave a tip</a>' +
      '<button type="button">Not now</button>' +
      '<button type="button" data-never>Don’t ask again</button>';
    line.querySelector('a').href = night ? 'https://buy.stripe.com/14A00k7Gi4TF3wl6AL0VO04?client_reference_id=play-game-night-finish' : tip.href.replace(/-badge$/, '-finish');
    line.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const never = button.hasAttribute('data-never');
      pauseTip(30, never);
      pause(30, never);
      tipSignal(never ? 'tip-line-hide' : 'tip-line-dismiss');
      line.hidden = true;
      line.parentElement.querySelector('.sp-share-btn')?.focus({ preventScroll: true });
    });
    // The week starts when the line is seen, not when it is added below the board.
    if (window.IntersectionObserver) new IntersectionObserver(entries => {
      if (line.hidden || !entries.some(entry => entry.intersectionRatio >= 0.5)) return;
      tipSignal('tip-line-shown');
      update((state, now) => {
        state.until = Math.max(state.until || 0, now + 7 * day);
        state.last = 'tip';
      });
    }, { threshold: 0.5 }).observe(line);
  }
  // share-result.js calls this each time a game ends with a result to share.
  // The existing badge is the source of truth for the game, app and device.
  let inline;
  function showApp(mount, badge) {
    const row = document.createElement('div');
    inline = row;
    row.className = 'sp-tip-line sp-suggestion';
    const link = badge.cloneNode(false);
    link.removeAttribute('class');
    link.textContent = badge.getAttribute('aria-label') || 'Explore the offline app';
    const url = new URL(link.href);
    if (platform === 'apple') url.searchParams.set('ct', 'arcade-' + slug + '-result');
    else {
      const ref = new URLSearchParams(url.searchParams.get('referrer'));
      ref.set('utm_campaign', slug + '-result');
      url.searchParams.set('referrer', ref);
    }
    link.href = url.href;
    row.append(link);
    for (const hide of [false,true]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = hide ? 'Don’t ask again' : 'Not now';
      button.onclick = () => {
        pause(30, hide);
        signal(hide ? 'offer-hide' : 'offer-dismiss');
        row.remove();
        mount.querySelector('.sp-share-btn')?.focus({ preventScroll:true });
      };
      row.append(button);
    }
    mount.append(row);
    signal('offer-eligible');
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting && e.intersectionRatio >= .5 && !document.hidden)) {
          signal('offer-shown');
          observer.disconnect();
        }
      },{threshold:.5});
      observer.observe(row);
    }
  }
  api.askTip = (mount, game) => {
    if (night && !['contract-bridge','five-hundred','shanghai-rummy','double-solitaire','guandan','pusoy','yaniv','casino','four-hundred','hand-and-foot','oware'].includes(game)) return;
    nightId = game;
    if (!asksTips || navigator.userActivation?.hasBeenActive === false) return;
    if (Date.now() - finishedAt < 5000) return;
    finishedAt = Date.now();
    inline?.remove();
    if (line) line.hidden = true;
    return update((state, now) => {
      state.finishes = Math.min(3, (state.finishes || 0) + 1);
      if (!returning() || document.hidden || !mount.isConnected || state.hide || state.until > now || schoolHours(new Date(now))) return;
      const badge = platform && card?.hasAttribute('data-result-offer') && card?.querySelector('[data-store='+platform+']');
      if (badge && !suggestion) {
        state[slug] = Math.min(2, (state[slug] || 0) + 1);
        if (state[slug] >= 2 && !(state.last === 'app' && tipAllowed(state,now))) {
          state.last = 'app';
          state.until = now + 7 * day;
          return () => showApp(mount,badge);
        }
      }
      if (!tipAllowed(state, now)) return;
      if (suggestion && !suggestion.hidden) return;
      return () => {
        if (!line) buildLine();
        mount.append(line);
        line.hidden = false;
      };
    });
  };
  function tipTapped(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    if (!event.target.closest('a[href^="https://buy.stripe.com/"]')) return;
    pauseTip(365);
    pause(7);
    if (line && line.contains(event.target)) tipSignal('tip-line-click');
    if (line) line.hidden = true;
  }
  document.addEventListener('click', tipTapped);
  document.addEventListener('auxclick', tipTapped);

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

  const panel = document.getElementById('after-game');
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
      if (schoolHours(date)) return;
      const today = [date.getFullYear(), ...[date.getMonth()+1, date.getDate()].map(n => String(n).padStart(2,'0'))].join('-');
      if (state.hide || localStorage.getItem('sp_donate_shown_on') === today) return;
      if (source === 'thirteen' && String(window.SnackPackStore?.get('thirteen', 'app_reminder_deals')) === '3') return;
      state[source] = Math.min(2, (state[source] || 0) + 1);
      const due = returning() && state[source] >= 2;
      if (!(due || source === 'thirteen') || state.until > now || panel.hidden || !completed || document.hidden) return;
      // Take turns with the tip line, and never sit beside it.
      if ((line && !line.hidden) || (state.last === 'app' && tipAllowed(state, now))) return;
      state.until = now + 7 * day;
      state.last = 'app';
      return () => {
        signal('offer-eligible');
        box.hidden = false;
        if (source === 'thirteen') api.countAppReminderShown?.();
      };
    });
  };
})();
