// Only fixed app, placement and platform labels. Never forward search terms or URLs.
(() => {
  const debug = Array.isArray(window.SP_EVENTS_DEBUG) && window.SP_EVENTS_DEBUG;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  try { if (localStorage.getItem('sp.analytics.off') === '1') return; } catch {}
  if (!debug && (location.hostname !== 'www.snackpackuniverse.com' || navigator.webdriver ||
      /HeadlessChrome|ChromeHeadless|Lighthouse|PhantomJS/i.test(navigator.userAgent))) return;
  function count(action) {
    const path = '/storefront/' + action;
    if (debug) return debug.push(path);
    const params = new URLSearchParams({p:path,t:path,e:'true',rnd:Math.random().toString(36).slice(2)});
    fetch('https://snackpack.goatcounter.com/count?' + params, {
      mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true
    }).catch(()=>{});
  }
  const page = document.querySelector('.shop-offer')?.dataset.app;
  if (page || document.querySelector('.shop-grid')) count('view/' + (page || 'directory'));
  const campaign = (() => {
    if (page !== 'snack-haul') return;
    const q = new URLSearchParams(location.search);
    const source = q.get('utm_source');
    const medium = q.get('utm_medium');
    if (!(source === 'x' && medium === 'post' || source === 'youtube' && medium === 'short')) return;
    const id = q.get('utm_campaign');
    if (id === 'haul-landing-dec26' || id === 'haul-spill-dec26') return 'haul/' + id + '/' + source + '/';
  })();
  if (campaign) count(campaign + 'view');
  const pdf = page === 'snackpack-1-abcs-alphabet' && location.hash === '#pdf-app';
  if (pdf) {
    history.replaceState(history.state, '', location.pathname + location.search);
    const opened = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', opened);
      count('pdf-abcs/open');
    };
    document.addEventListener('visibilitychange', opened);
    opened();
  }
  const guide = document.querySelector('.guide-choice')?.dataset.guide;
  function click(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a[data-platform][data-app]');
    if (!link) return;
    if (campaign && link.dataset.app === page && ['apple', 'play'].includes(link.dataset.platform)) {
      count(campaign + link.dataset.platform);
    }
    if (pdf && link.dataset.app === page && ['apple','play'].includes(link.dataset.platform)) {
      // The ordinary storefront click below remains the only overall tap.
      count('pdf-abcs/' + link.dataset.platform + '-tap');
    }
    if (guide && link.closest('.guide-choice')) {
      count(['guide',guide,link.dataset.app,link.dataset.platform].join('/'));
      return;
    }
    const place = link.closest('.shop-card') ? 'directory' : link.closest('.shop-end') ? 'end' :
      link.closest('.shop-offer') ? 'hero' : page ? 'detail' : 'home';
    count([place,link.dataset.app,link.dataset.platform].join('/'));
  }
  document.addEventListener('click',click);
  document.addEventListener('auxclick',click);
})();
