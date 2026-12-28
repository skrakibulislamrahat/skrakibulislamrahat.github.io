/* Small interactions throughout the portfolio. The scientific images stay untouched. */
(() => {
  'use strict';

  const root = document.documentElement;
  const motionControl = document.getElementById('motion-toggle');
  const rainControl = document.getElementById('retina-rain');
  const portrait = document.getElementById('portrait-hello');
  const note = document.getElementById('hello-note');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const precisePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const preferenceKey = 'rahat-motion';
  let preference = null;
  try { preference = localStorage.getItem(preferenceKey); } catch {}

  // The browser or OS may change its preference while the page is open.
  function applyMotion() {
    const enabled = !reducedMotion.matches && preference !== 'off';
    root.dataset.motion = enabled ? 'on' : 'off';
    if (motionControl) {
      motionControl.textContent = enabled ? 'Motion on' : 'Motion off';
      motionControl.setAttribute('aria-label', 'Site motion');
      motionControl.setAttribute('aria-pressed', String(enabled));
      motionControl.setAttribute('aria-disabled', String(reducedMotion.matches));
      motionControl.title = reducedMotion.matches
        ? 'Reduced motion is enabled on your device'
        : (enabled ? 'Turn site motion off' : 'Turn site motion on');
    }
    if (!enabled) clearRain();
    document.dispatchEvent(new CustomEvent('portfolio:motionchange', {
      bubbles: true,
      detail: { enabled, motion: root.dataset.motion }
    }));
  }

  motionControl?.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    preference = root.dataset.motion === 'on' ? 'off' : 'on';
    try { localStorage.setItem(preferenceKey, preference); } catch {}
    applyMotion();
  });
  reducedMotion.addEventListener('change', applyMotion);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) {
      preference = event.newValue;
      applyMotion();
    }
  });

  let rainLayer;
  let rainTimer;
  let lastRain = -Infinity;

  function clearRain() {
    clearTimeout(rainTimer);
    rainLayer?.remove();
    rainLayer = undefined;
  }

  function rain(count) {
    if (root.dataset.motion !== 'on' || document.hidden) return;
    if (performance.now() - lastRain < 850) return;
    clearRain();
    lastRain = performance.now();
    rainLayer = document.createElement('div');
    rainLayer.className = 'retina-weather';
    rainLayer.setAttribute('aria-hidden', 'true');
    const width = document.documentElement.clientWidth;
    const total = width < 580 ? Math.ceil(count * .65) : count;
    const glyphs = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const glyph = document.createElement('img');
      glyph.src = 'assets/retina-doodle.svg';
      glyph.alt = '';
      glyph.draggable = false;
      const size = 21 + Math.random() * 24;
      glyph.style.width = size + 'px';
      glyph.style.height = size + 'px';
      // Stratifying the starting positions keeps a short shower spread over the page.
      glyph.style.left = (i + Math.random()) / total * 100 + '%';
      glyph.style.setProperty('--rain-drift', (Math.random() - .5) * Math.min(width * .32, 220) + 'px');
      glyph.style.setProperty('--rain-spin', (Math.random() - .5) * 360 + 'deg');
      glyph.style.animationDelay = Math.random() * 380 + 'ms';
      glyph.style.animationDuration = 1500 + Math.random() * 1100 + 'ms';
      glyphs.append(glyph);
    }
    rainLayer.append(glyphs);
    document.body.append(rainLayer);
    rainTimer = setTimeout(clearRain, 3200);
  }

  let rainButtonTimer;
  rainControl?.addEventListener('click', () => {
    if (root.dataset.motion === 'on') {
      rain(36);
      return;
    }
    // An immediate, stationary doodle also works for visitors who prefer no motion.
    rainControl.classList.add('retina-stamp');
    clearTimeout(rainButtonTimer);
    rainButtonTimer = setTimeout(() => rainControl.classList.remove('retina-stamp'), 2600);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearRain();
  });

  if (portrait && note) {
    const portraitLine = portrait.closest('.portrait-line');
    if (portraitLine && note.parentElement !== portraitLine) portraitLine.append(note);
    const greetings = ['Salam! Thanks for stopping by.', 'Looking closer? I do that too.', 'You found the retinas.'];
    let taps = 0;
    let greetingTimer;
    let tapAnimation;
    portrait.addEventListener('click', () => {
      const index = taps++ % greetings.length;
      note.textContent = greetings[index];
      note.classList.add('is-speaking');
      clearTimeout(greetingTimer);
      greetingTimer = setTimeout(() => note.classList.remove('is-speaking'), 3000);
      if (root.dataset.motion !== 'on') return;
      tapAnimation?.cancel();
      tapAnimation = portrait.animate?.(
        [{transform:'translateY(0)'}, {transform:'translateY(-3px)',offset:.35}, {transform:'translateY(0)'}],
        {duration:300, easing:'ease-out'}
      );
      if (index === 2) rain(18);
    });
    document.addEventListener('portfolio:motionchange', () => {
      if (root.dataset.motion === 'off') tapAnimation?.cancel();
    });
  }

  const projects = document.getElementById('projects');
  if (projects) {
    let currentCard;
    let frame = 0;
    let x;
    let y;
    function clearLight() {
      currentCard?.classList.remove('is-lit');
      currentCard = undefined;
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function lightCard() {
      frame = 0;
      if (!currentCard) return;
      const bounds = currentCard.getBoundingClientRect();
      currentCard.style.setProperty('--light-x', x - bounds.left + 'px');
      currentCard.style.setProperty('--light-y', y - bounds.top + 'px');
      currentCard.classList.add('is-lit');
    }
    projects.addEventListener('pointermove', event => {
      if (!precisePointer.matches || root.dataset.motion !== 'on' || event.pointerType === 'touch') return;
      const card = event.target.closest('.project');
      if (card !== currentCard) {
        clearLight();
        currentCard = card;
      }
      if (!card) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(lightCard);
    }, {passive:true});
    projects.addEventListener('pointerleave', clearLight);
    projects.addEventListener('pointercancel', clearLight);
    precisePointer.addEventListener('change', clearLight);
    document.addEventListener('portfolio:motionchange', clearLight);
  }

  if ('IntersectionObserver' in window) {
    const arrivals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (root.dataset.motion === 'on') entry.target.classList.add('has-arrived');
        arrivals.unobserve(entry.target);
      }
    }, {threshold:.18});
    document.querySelectorAll('.section-heading, .record-strip').forEach(el => arrivals.observe(el));
  }

  const header = document.querySelector('.site-header');
  if (header && CSS.supports('animation-timeline', 'scroll()')) {
    const readingLine = document.createElement('span');
    readingLine.className = 'portfolio-reading-line';
    readingLine.setAttribute('aria-hidden', 'true');
    header.append(readingLine);
  }
  applyMotion();
})();
