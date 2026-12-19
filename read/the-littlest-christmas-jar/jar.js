// Each picture can be played independently, including after resuming a book.
(() => {
  const scenes = [
    ['Find the star on the hill.', 'A twinkle in the snow!', ['Star', 78, 9]],
    ['Tap the empty jar.', 'Plink! A tiny home for Christmas.', ['Jar', 72, 54]],
    ['Where should the moss go?', 'A soft spot for Snail.', ['Floor', 82, 74], ['Pillow', 34, 55]],
    ['Tap the fir to plant it.', 'Pat, pat. Safe in the moss!', ['Fir', 56, 54]],
    ['Find something red.', 'A berry for the lowest branch!', ['Berry', 65, 69]],
    ['Find something that rings.', 'Ting! A bell for the middle.', ['Bell', 50, 72]],
    ['Find the tree topper.', 'A star for the very top!', ['Straw star', 58, 56]],
    ['Who is tapping on the glass?', 'Snail brought a present!', ['Snail', 25, 75]],
    ['Give Snail three little pushes.', 'All the way up!', ['Push Snail', 48, 59]],
    ['Tap all three fireflies.', 'Three little lanterns!', ['Top firefly', 37, 41], ['Right firefly', 53, 50], ['Lower firefly', 42, 61]],
    ['Tap the star for a dance.', 'The whole tree sparkles!', ['Dance', 54, 17]],
    ['Tap the last light for bedtime.', 'Goodnight, Fern. Goodnight, Snail.', ['Last light', 74, 23]]
  ];
  const element = (tag, name, text) => {
    const el = document.createElement(tag);
    el.className = name;
    if (text) el.textContent = text;
    return el;
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const decorations = new Set();
  const cards = document.querySelectorAll('.story-page-card');
  const strings = ['Berry', 'Bell', 'Star'];
  const garlands = [];
  cards.forEach((card, index) => {
    const page = index + 1;
    const [prompt, reply, ...points] = scenes[index];
    const picture = card.querySelector('picture');
    const frame = element('div', 'jar-scene');
    picture.before(frame);
    frame.append(picture);
    const play = element('div', 'jar-play');
    const status = element('div', 'jar-status', prompt);
    status.setAttribute('role', 'status');
    const controls = element('div', 'jar-choices');
    play.append(status, controls);
    card.querySelector('.story-page-copy').append(play);
    const found = new Set();
    let pushes = 0;
    const targets = [];
    const spark = (x, y) => {
      const light = element('span', 'jar-light');
      light.style.left = x + '%';
      light.style.top = y + '%';
      frame.append(light);
      if (!reduced.matches) {
        const motion = light.animate([
          { opacity: 0, transform: 'scale(.35)' },
          { opacity: 1, transform: 'scale(1.3)', offset: .35 },
          { opacity: .75, transform: 'scale(1)' }
        ], {duration: 750});
        motion.onfinish = () => light.remove();
      } else setTimeout(() => light.remove(), 1000);
    };
    const reset = () => {
      pushes = 0;
      found.clear();
      frame.querySelectorAll('.jar-path').forEach(mark => mark.remove());
      status.textContent = prompt;
      frame.classList.remove('jar-night', 'jar-lit', 'jar-hint');
      targets.forEach(el => el.removeAttribute('aria-pressed'));
      helper.textContent = 'Show me';
      if (page >= 5 && page <= 7) {
        decorations.delete(page);
        updateGarlands();
      }
    };
    function activate(i) {
      if (helper.textContent === 'Play again') reset();
      const [, x, y] = points[i];
      if (page === 10 && found.has(i)) return;
      found.add(i);
      const hit = targets[i];
      hit.setAttribute('aria-pressed', 'true');
      spark(x, y);
      if (page === 9) {
        const step = element('span', 'jar-path', '✦');
        step.setAttribute('aria-hidden', 'true');
        step.style.left = (19 + 24 * pushes) + '%';
        step.style.top = (79 - 12 * pushes) + '%';
        frame.append(step);
        pushes++;
      }
      if (page === 9 && pushes < 3) {
        status.textContent = pushes === 1 ? 'Heave! Two more pushes.' : 'Ho! One more push.';
        spark(x + pushes * 9, y - pushes * 5);
        return;
      }
      if (page === 10 && found.size < 3) {
        status.textContent = found.size === 1 ? 'One is glowing. Find two more.' : 'Two are glowing. One more!';
        return;
      }
      if (page >= 5 && page <= 7) {
        decorations.add(page);
        updateGarlands();
      }
      if (page === 10 || page === 11) {
        frame.classList.add('jar-lit');
        for (const [a,b] of [[54,17],[36,36],[64,47],[28,57],[52,52],[73,37]]) spark(a,b);
      }
      if (page === 12) frame.classList.add('jar-night');
      frame.classList.remove('jar-hint');
      status.textContent = page === 3 && i === 0 ? 'A mossy carpet for dancing!' : reply;
      helper.textContent = 'Play again';
    }
    points.forEach(([label,x,y], i) => {
      const hit = element('button', 'jar-hit');
      hit.type = 'button';
      hit.setAttribute('aria-label', label);
      hit.style.left = x + '%';
      hit.style.top = y + '%';
      hit.addEventListener('click', () => activate(i));
      frame.append(hit);
      targets.push(hit);
      if (page === 3 || page === 9 || page === 10) {
        const btn = element('button', 'jar-option', page === 10 ? ['Top', 'Right', 'Low'][i] : label);
        if (page === 10) btn.setAttribute('aria-label', 'Light the ' + label.toLowerCase());
        btn.type = 'button';
        btn.addEventListener('click', () => activate(i));
        controls.append(btn);
      }
    });
    const helper = element('button', 'jar-option', 'Show me');
    helper.type = 'button';
    helper.addEventListener('click', () => {
      if (helper.textContent === 'Play again') reset();
      else if (frame.classList.contains('jar-hint')) activate(page === 10 ? points.findIndex((_,i) => !found.has(i)) : 0);
      else {
        frame.classList.add('jar-hint');
        helper.textContent = 'Help me play';
      }
    });
    controls.append(helper);
    if (page >= 5 && page <= 8) {
      const strip = element('div', 'jar-garland');
      garlands.push(strip);
      play.append(strip);
    }
  });
  function updateGarlands() {
    garlands.forEach(strip => {
      strip.textContent = strings.map((s,i) => (decorations.has(i+5) ? '✓ ' : '○ ') + s).join('   ·   ');
    });
  }
  updateGarlands();
})();
