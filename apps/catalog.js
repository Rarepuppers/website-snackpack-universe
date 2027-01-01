(() => {
  const form = document.querySelector('.shop-filters');
  const cards = [...document.querySelectorAll('.shop-card')];
  const {platform,category,q} = form.elements;
  const options = [...document.querySelectorAll('.weekly-option')];
  const week = Math.max(0, Math.floor((Date.now() - Date.UTC(2027,0,1)) / 604800000));
  const choice = week % (options.length + 1);
  if (choice) document.querySelector('.weekly').replaceWith(options[choice-1].content);
  const feature = document.querySelector('.weekly');
  function render() {
    const words = q.value.trim().toLowerCase().replace(/[’']/g,'').split(/\s+/);
    let count = 0, upcoming = 0;
    for (const card of cards) {
      const name = [...card.querySelector('.shop-detail').children].map(el=>el.textContent+' '+(el.dataset.search || '')).join(' ').toLowerCase().replace(/[’']/g,'');
      const badges = [...card.querySelectorAll('[data-platform]')];
      const both = platform.value === 'both';
      for (const badge of badges) badge.hidden = !both && !!platform.value && badge.dataset.platform !== platform.value;
      card.hidden = (both ? badges.length !== 2 : !card.hasAttribute('data-upcoming') && !badges.some(b=>!b.hidden)) || (category.value && category.value!==card.dataset.category) ||
        !words.every(word=>name.includes(word) || (word.length>3 && word.endsWith('s') && name.includes(word.slice(0,-1))));
      if (!card.hidden) {
        if (card.hasAttribute('data-upcoming')) upcoming++;
        else count++;
      }
    }
    if (feature) {
      feature.hidden = !!(category.value || q.value.trim());
      for (const badge of feature.querySelectorAll('[data-platform]')) {
        badge.hidden = ['apple','play'].includes(platform.value) && badge.dataset.platform !== platform.value;
      }
    }
    form.querySelector('output').textContent = [count && count+(count===1?' app':' apps'), upcoming && upcoming+' coming soon'].filter(Boolean).join(' · ') || 'No matches. Try another device or choose Show all.';
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    const legacy = {'#new-on-ios':'apple','#new-on-google-play':'play'};
    const device = /Android/.test(navigator.userAgent)?'play':
      /iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'apple':'';
    platform.value = params.get('platform') ?? legacy[location.hash] ?? device;
    category.value = params.get('category') || '';
    if (platform.selectedIndex<0) platform.selectedIndex=0;
    if (category.selectedIndex<0) category.selectedIndex=0;
    q.value = history.state?.catalogSearch || '';
    render();
  }
  function update() {
    const url = new URL(location.href);
    url.searchParams.set('platform',platform.value);
    if (category.value) url.searchParams.set('category',category.value);
    else url.searchParams.delete('category');
    history.replaceState({...history.state,catalogSearch:q.value},'',url);
    render();
  }
  form.addEventListener('input',update);
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('reset',()=>setTimeout(update,0));
  window.addEventListener('pageshow',restore);
  window.addEventListener('hashchange',restore);
  restore();
  form.hidden=false;
})();
