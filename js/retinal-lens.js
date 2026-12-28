(() => {
  'use strict';

  const plate = document.querySelector('.image-plate');
  const replay = document.getElementById('replay-crop');
  if (!plate || !replay) return;
  const windows = Array.from(plate.querySelectorAll('.image-window'));
  if (windows.length !== 2) return;

  const meta = replay.closest('.figure-meta');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const zoom = 2.5;
  let u = .5;
  let v = .5;
  let pinned = false;
  let idleTimer = 0;
  let frame = 0;
  let replaying = false;
  let replayGeneration = 0;
  let started = false;

  plate.classList.add('paired-optics');
  plate.id ||= 'paired-retinal-views';
  plate.tabIndex = -1;
  const instruments = windows.map(view => {
    const source = view.querySelector('img');
    const lens = document.createElement('span');
    lens.className = 'frame-loupe';
    lens.setAttribute('aria-hidden', 'true');
    const sample = document.createElement('img');
    sample.src = source.currentSrc || source.src;
    sample.alt = '';
    sample.draggable = false;
    lens.append(sample);
    view.append(lens);
    return { view, source, lens, sample };
  });

  const actions = document.createElement('div');
  actions.className = 'optics-actions';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'inspect-images';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.setAttribute('aria-controls', plate.id);
  toggle.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8.3" cy="8.3" r="5.5"/><path d="m12.4 12.4 4.3 4.3M6.1 8.3h4.4M8.3 6.1v4.4"/></svg> Inspect images';
  const instructions = document.createElement('span');
  instructions.id = 'lens-instructions';
  instructions.className = 'optics-instructions';
  instructions.textContent = 'Two 2.5× lenses sample the same relative position within each frame. Cropping shifts the anatomy. Tap either photo or use the arrow keys to move. Escape closes the lenses.';
  const hint = document.createElement('span');
  hint.className = 'optics-use-hint';
  hint.hidden = true;
  toggle.setAttribute('aria-describedby', instructions.id);
  plate.setAttribute('aria-describedby', instructions.id);
  replay.before(actions);
  actions.append(toggle, replay);
  meta.classList.add('with-optics');
  meta.append(instructions, hint);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function paint() {
    frame = 0;
    if (!plate.hasAttribute('data-inspecting')) return;
    instruments.forEach(({ view, source, lens, sample }) => {
      const width = view.clientWidth;
      const height = view.clientHeight;
      const diameter = lens.offsetWidth;
      if (!width || !height || !diameter || !source.naturalWidth) return;
      const fit = Math.min(width / source.naturalWidth, height / source.naturalHeight);
      const displayWidth = source.naturalWidth * fit;
      const displayHeight = source.naturalHeight * fit;
      const x = u * width;
      const y = v * height;
      const radius = diameter / 2;
      // Keep the entire lens visible while allowing inspection up to the image edge.
      const left = clamp(x - radius, 2, width - diameter - 2);
      const top = clamp(y - radius, 2, height - diameter - 2);
      const sourceX = x - (width - displayWidth) / 2;
      const sourceY = y - (height - displayHeight) / 2;
      lens.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      sample.style.width = `${displayWidth * zoom}px`;
      sample.style.height = `${displayHeight * zoom}px`;
      sample.style.transform = `translate3d(${radius - sourceX * zoom}px, ${radius - sourceY * zoom}px, 0)`;
    });
  }

  function schedulePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function hide() {
    clearTimeout(idleTimer);
    plate.removeAttribute('data-inspecting');
  }

  function show() {
    if (replaying || !plate.getClientRects().length) return;
    plate.classList.remove('is-acquiring');
    plate.setAttribute('data-inspecting', '');
    clearTimeout(idleTimer);
    if (!pinned) idleTimer = setTimeout(hide, 2200);
    schedulePaint();
  }

  function pin(next, keyboard = false) {
    pinned = next;
    toggle.setAttribute('aria-pressed', String(next));
    hint.hidden = !next;
    if (!next) {
      hide();
      return;
    }
    hint.textContent = (coarse.matches ? '2.5× · Tap either photo to move.' : '2.5× · Move the pointer or use the arrow keys.') +
      ' Each lens follows the same frame position.';
    show();
    if (keyboard) plate.focus({preventScroll:true});
  }

  function positionFromPointer(event, view) {
    const bounds = view.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    u = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
    v = clamp((event.clientY - bounds.top) / bounds.height, 0, 1);
  }

  instruments.forEach(({view, source}) => {
    let touch;
    view.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || replaying) return;
      positionFromPointer(event, view);
      show();
    });
    view.addEventListener('pointerleave', () => { if (!pinned) hide(); });
    view.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') touch = {id:event.pointerId, x:event.clientX, y:event.clientY};
    }, {passive:true});
    view.addEventListener('pointercancel', () => { touch = undefined; });
    view.addEventListener('pointerup', event => {
      if (touch?.id !== event.pointerId) return;
      const deliberate = Math.hypot(event.clientX - touch.x, event.clientY - touch.y) < 9;
      touch = undefined;
      if (!deliberate || replaying) return;
      positionFromPointer(event, view);
      pin(true);
    }, {passive:true});
    source.addEventListener('load', schedulePaint);
  });

  toggle.addEventListener('click', event => {
    if (replaying) return;
    pin(!pinned, event.detail === 0);
  });
  function moveWithKeys(event) {
    if (!pinned) return;
    const step = event.shiftKey ? .14 : .035;
    const directions = {ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step]};
    if (!directions[event.key]) return;
    event.preventDefault();
    const [dx, dy] = directions[event.key];
    u = clamp(u + dx, 0, 1);
    v = clamp(v + dy, 0, 1);
    show();
  }
  plate.addEventListener('keydown', moveWithKeys);
  toggle.addEventListener('keydown', moveWithKeys);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !pinned) return;
    pin(false);
    if (plate.contains(document.activeElement)) toggle.focus({preventScroll:true});
  });
  function closeFromOutside(event) {
    if (pinned && !plate.contains(event.target) && !meta.contains(event.target)) pin(false);
  }
  document.addEventListener('pointerdown', closeFromOutside, {passive:true});
  document.addEventListener('focusin', closeFromOutside);
  replay.addEventListener('click', () => {
    pin(false);
    plate.classList.remove('is-acquiring');
    const generation = ++replayGeneration;
    const sweep = plate.querySelector('.crop-overlay')?.getAnimations() || [];
    replaying = sweep.length > 0;
    if (!replaying) return;
    Promise.allSettled(sweep.map(animation => animation.finished)).then(() => {
      if (generation === replayGeneration) replaying = false;
    });
  });
  if ('ResizeObserver' in window) new ResizeObserver(schedulePaint).observe(plate);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pin(false); plate.classList.remove('is-acquiring'); }
  });

  function motionAllowed() {
    return !reduce.matches && document.documentElement.dataset.motion !== 'off';
  }
  function introduce() {
    if (started || !motionAllowed() || document.hidden || plate.hasAttribute('data-inspecting')) return;
    started = true;
    plate.classList.add('is-acquiring');
    setTimeout(() => plate.classList.remove('is-acquiring'), 2250);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) { pin(false); return; }
      Promise.allSettled(instruments.map(({source}) => source.decode())).then(() => {
        if (!plate.getClientRects().length) return;
        const bounds = plate.getBoundingClientRect();
        if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
        introduce();
      });
    }, {threshold: .45});
    observer.observe(plate);
  }
  function syncMotion() { if (!motionAllowed()) plate.classList.remove('is-acquiring'); }
  reduce.addEventListener('change', syncMotion);
  document.addEventListener('portfolio:motionchange', syncMotion);
})();
