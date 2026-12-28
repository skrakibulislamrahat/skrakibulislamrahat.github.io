(() => {
  'use strict';
  const host = document.getElementById('retina-inspector');
  if (!host || host.dataset.ready) return;
  host.dataset.ready = 'true';
  const cases = {
    dr: { label: 'DR present', grade: 2, id: 'f69400b316a7', prefix: 'retina', raw: [99.97337, 99.97124, 89.57955, 99.97641], clean: [99.89425, 99.13768, 95.64521, 99.86130] },
    'no-dr': { label: 'No DR', grade: 0, id: '1d37f1c8b6d8', prefix: 'retina-no-dr', raw: [0.00728, 4.37488, 77.92598, 1.79714], clean: [0.00058, 2.64508, 28.64952, 0.20153] }
  };
  const views = {
    crop: { label: 'Cropped', file: 'cropped' },
    gray: { label: 'Gray fill', file: 'gray', index: 1 },
    noise: { label: 'Exterior noise', index: 2 },
    ring: { label: 'Peripheral ring', file: 'ring', index: 3 }
  };
  const available = { dr: ['crop'], 'no-dr': ['crop', 'gray', 'ring', 'noise'] };
  const paper = 'https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts/blob/main/report/CS7830_Report.pdf';
  const predictions = 'https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts/tree/main/analysis/predictions';
  const path = (eye, file) => 'assets/research/' + cases[eye].prefix + '-' + file + '.jpg';
  const shapes = {
    lens: '<circle cx="10" cy="10" r="6"/><path d="m14.7 14.7 5.8 5.8M7.5 10h5m-2.5-2.5v5"/>',
    sweep: '<path d="M4.5 11a7.5 7.5 0 1 1 1.8 6M4 4.5V11h6.5"/>',
    blade: '<path d="m8.5 8-4 4 4 4m7-8 4 4-4 4"/>',
    curve: '<path d="M2 13h4l2.5-5L12 17l3-12 2.5 8H22"/>',
    arrow: '<path d="m7 10 5 5 5-5"/>',
    source: '<path d="M6 18 18 6M8 6h10v10"/>'
  };
  const icon = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + shapes[name] + '</svg>';
  host.innerHTML = [
    '<div class="ri-box">',
    '<div class="ri-stage"><div class="ri-plate">',
    '<div class="ri-imagebed"><img class="ri-after" width="693" height="692" alt="" draggable="false"><img class="ri-before" width="693" height="692" alt="" draggable="false"></div>',
    '<div class="ri-labels" aria-hidden="true"><span>Original</span><span class="ri-right-label">Cropped</span></div>',
    '<div class="ri-cut" aria-hidden="true"><i>' + icon('blade') + '</i></div>',
    '<input class="ri-range" type="range" min="0" max="100" step="1" value="46" aria-label="Original image revealed" aria-describedby="ri-caption">',
    '<div class="ri-glass" aria-hidden="true"><img class="ri-glass-after" alt=""><img class="ri-glass-before" alt=""></div>',
    '</div><div class="ri-scale" aria-hidden="true"></div>',
    '<div class="ri-stage-tools"><button class="ri-sweep" type="button" title="Sweep the comparison divider">' + icon('sweep') + '<span>Sweep</span></button>',
    '<button class="ri-magnify" aria-pressed="false" type="button" title="Inspect the photograph at 2.5× magnification">' + icon('lens') + '<span>2.5× loupe</span></button></div></div>',
    '<div class="ri-control"><div class="ri-eyes" role="group" aria-label="Choose an APTOS eye">',
    '<button type="button" data-eye="dr"><img alt="" src="' + path('dr', 'original') + '"><span>DR present</span></button>',
    '<button type="button" data-eye="no-dr"><img alt="" src="' + path('no-dr', 'original') + '"><span>No DR</span></button></div>',
    '<label class="ri-view"><span>Compare</span><select aria-label="Choose an image comparison"></select>' + icon('arrow') + '</label></div>',
    '<div class="ri-caption-row"><p id="ri-caption"></p><a class="ri-source" href="' + paper + '" title="View Figure 2 in the research report">Fig. 2' + icon('source') + '</a></div>',
    '<details class="ri-response" id="noise-test"><summary>' + icon('curve') + '<span class="ri-summary-title">Model response</span><span class="ri-summary-value"></span>' + icon('arrow') + '</summary>',
    '<div class="ri-results"><div class="ri-score-controls"><label>Training images<select class="ri-training"><option value="raw">Original frames</option><option value="clean">Cropped frames</option></select></label>',
    '<label>Background edit<select class="ri-condition"><option value="noise">Exterior noise</option><option value="gray">Gray fill</option><option value="ring">Peripheral ring</option></select></label></div>',
    '<div class="ri-record" aria-live="polite"><div><small>Original input</small><strong class="ri-score-original"></strong></div><span aria-hidden="true">→</span><div><small class="ri-edited-name"></small><strong class="ri-score-edited"></strong></div></div>',
    '<p class="ri-interpretation"></p><p class="ri-notes">EfficientNet-B0 predicted DR probability. Mean of three seeds at edit level 4. <a href="' + predictions + '">Prediction files ↗</a></p>',
    '</div></details></div>'
  ].join('');
  const get = (q) => host.querySelector(q);
  const plate = get('.ri-plate');
  const original = get('.ri-before');
  const after = get('.ri-after');
  const range = get('.ri-range');
  const opt = get('.ri-view select');
  const glass = get('.ri-glass');
  const mag = get('.ri-magnify');
  const sweep = get('.ri-sweep');
  const score = get('.ri-response');
  const training = get('.ri-training');
  const condition = get('.ri-condition');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersStill = () => reduced.matches || document.documentElement.dataset.motion === 'off';
  let eye = 'dr';
  let edit = 'crop';
  let split = 46;
  let zoom = false;
  let glassX = .5;
  let glassY = .5;
  let frame = 0;
  let pointer = null;

  function drawLens() {
    if (!zoom) return;
    const w = plate.clientWidth;
    const h = plate.clientHeight;
    const radius = glass.clientWidth / 2;
    if (!w || !radius || !h) return;
    // Keep the optical point under the pointer, including when the lens meets a border.
    const cx = Math.max(radius, Math.min(w - radius, glassX * w));
    const cy = Math.max(radius, Math.min(h - radius, glassY * h));
    glass.style.left = cx + 'px';
    glass.style.top = cy + 'px';
    glass.style.setProperty('--photo-width', w * 2.5 + 'px');
    glass.style.setProperty('--photo-height', h * 2.5 + 'px');
    glass.style.setProperty('--photo-left', (radius - glassX * w * 2.5) + 'px');
    glass.style.setProperty('--photo-top', (radius - glassY * h * 2.5) + 'px');
  }
  function setSplit(value) {
    split = Math.round(Math.min(100, Math.max(0, value)));
    range.value = split;
    range.setAttribute('aria-valuetext', split + '% original image revealed');
    plate.style.setProperty('--split', split + '%');
  }
  function stopSweep() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function toggleLens(on) {
    zoom = on;
    host.classList.toggle('ri-zoomed', on);
    mag.setAttribute('aria-pressed', String(on));
    if (on) {
      stopSweep();
      glassX = .5;
      glassY = .5;
    }
    drawLens();
  }
  const pct = (value) => (value < .1 ? value.toFixed(5) : value.toFixed(2)) + '%';
  function updateScore() {
    const test = views[condition.value];
    const values = cases[eye][training.value];
    get('.ri-score-original').textContent = pct(values[0]);
    get('.ri-score-edited').textContent = pct(values[test.index]);
    get('.ri-edited-name').textContent = test.label;
    get('.ri-summary-value').textContent = test.label + ' · ' + pct(values[test.index]);
    const grade = cases[eye].grade;
    const common = 'Both scores use the same grade-' + grade + ' eye.';
    get('.ri-interpretation').textContent = edit === condition.value && edit !== 'noise'
      ? common + ' The comparison above shows the scored background edit.'
      : common + (condition.value === 'noise' ? ' Figure 2 does not include the noise-edited photograph.' : ' The selected score comes from a separate edit of the original input.');
  }
  function updateEye(nextEye, nextEdit, announce = true) {
    const changedEye = eye !== nextEye;
    eye = nextEye;
    edit = nextEdit;
    const data = cases[eye];
    const reference = edit === 'noise';
    stopSweep();
    toggleLens(false);
    setSplit(46);
    host.dataset.case = eye;
    host.dataset.edit = edit;
    host.classList.toggle('ri-reference', reference);
    host.querySelectorAll('[data-eye]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.eye === eye)));
    opt.replaceChildren(...available[eye].map((view) => new Option(views[view].label, view)));
    opt.value = edit;
    // For the DR case Figure 2 supplies just one matched pair.
    opt.disabled = available[eye].length === 1;
    const raw = path(eye, 'original');
    const compared = reference ? raw : path(eye, views[edit].file);
    original.src = raw;
    after.src = compared;
    original.alt = 'Original APTOS fundus photograph, ' + data.label + ', grade ' + data.grade;
    after.alt = reference ? '' : views[edit].label + ' view of the same eye';
    get('.ri-glass-before').src = raw;
    get('.ri-glass-after').src = compared;
    get('.ri-right-label').textContent = views[edit].label;
    range.disabled = reference;
    sweep.disabled = reference;
    const captions = {
      dr: 'Grade 2 · Drag the divider to see how the crop changes the retinal field of view.',
      crop: 'Grade 0 · Original and cropped frames are pixel-identical for this eye.',
      gray: 'Grade 0 · Gray fill replaces the background outside the retinal field.',
      ring: 'Grade 0 · A gray ring follows the outer edge of the retinal field.',
      noise: 'Grade 0 · Original reference. The recorded noise test appears below.'
    };
    get('#ri-caption').textContent = captions[eye === 'dr' ? 'dr' : edit];
    if (edit !== 'crop') condition.value = edit;
    else if (changedEye) condition.value = 'noise';
    updateScore();
    if (announce) document.dispatchEvent(new CustomEvent('retina:inspection', { detail: { caseId: eye, edit } }));
  }
  host.querySelectorAll('[data-eye]').forEach((button) => button.addEventListener('click', () => {
    const nextEye = button.dataset.eye;
    if (eye !== nextEye) updateEye(nextEye, nextEye === 'dr' ? 'crop' : 'gray');
  }));
  opt.addEventListener('change', () => {
    updateEye(eye, opt.value);
    if (edit === 'noise') score.open = true;
  });
  training.addEventListener('change', updateScore);
  condition.addEventListener('change', () => {
    if (eye === 'no-dr') updateEye(eye, condition.value);
    else updateScore();
  });
  function noiseExample() {
    training.value = 'raw';
    updateEye('no-dr', 'noise');
    score.open = true;
  }
  document.addEventListener('retina:noise-example', noiseExample);
  window.addEventListener('hashchange', () => { if (location.hash === '#noise-test') noiseExample(); });
  mag.addEventListener('click', () => {
    toggleLens(!zoom);
    if (zoom) plate.focus({ preventScroll: true });
  });
  plate.tabIndex = -1;
  range.addEventListener('input', () => { stopSweep(); setSplit(Number(range.value)); });
  function locate(e) {
    const box = plate.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
    const y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
    if (zoom) { glassX = x; glassY = y; drawLens(); }
    else setSplit(x * 100);
  }
  plate.addEventListener('pointerdown', (e) => {
    if ((!zoom && range.disabled) || !e.isPrimary || e.button !== 0) return;
    stopSweep();
    pointer = e.pointerId;
    if (!zoom) range.focus({ preventScroll: true });
    plate.setPointerCapture(pointer);
    locate(e);
  });
  plate.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointer || (zoom && e.pointerType === 'mouse')) locate(e);
  });
  const release = () => { pointer = null; };
  plate.addEventListener('pointerup', release);
  plate.addEventListener('lostpointercapture', release);
  plate.addEventListener('pointercancel', release);
  plate.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && zoom) {
      toggleLens(false);
      mag.focus();
      return;
    }
    if (!zoom) return;
    const dirs = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
    if (!dirs[e.key]) return;
    e.preventDefault();
    const [dx, dy] = dirs[e.key];
    glassX = Math.max(0, Math.min(1, glassX + dx * .05));
    glassY = Math.max(0, Math.min(1, glassY + dy * .05));
    drawLens();
  });
  sweep.addEventListener('click', () => {
    stopSweep();
    toggleLens(false);
    if (prefersStill()) { setSplit(split >= 50 ? 0 : 100); return; }
    const start = performance.now();
    const from = split;
    const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
    function step(now) {
      const t = Math.min(1, (now - start) / 1850);
      if (t < .24) setSplit(from + (7 - from) * ease(t / .24));
      else if (t < .74) setSplit(7 + 86 * ease((t - .24) / .5));
      else setSplit(93 - 47 * ease((t - .74) / .26));
      frame = t < 1 ? requestAnimationFrame(step) : 0;
    }
    frame = requestAnimationFrame(step);
  });
  function motionChange() {
    if (prefersStill()) stopSweep();
    const action = prefersStill() ? 'Flip view' : 'Sweep';
    sweep.querySelector('span').textContent = action;
    sweep.title = prefersStill() ? 'Show the other image in full' : 'Sweep the comparison divider';
  }
  document.addEventListener('portfolio:motionchange', motionChange);
  reduced.addEventListener('change', motionChange);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSweep(); });
  if ('ResizeObserver' in window) new ResizeObserver(drawLens).observe(plate);
  motionChange();
  if (location.hash === '#noise-test') noiseExample();
  else updateEye(eye, edit);
  // A single reveal shows that the divider moves. A visitor takes control immediately.
  if (!prefersStill() && eye === 'dr' && 'IntersectionObserver' in window) {
    let visible = false;
    let ready = false;
    let done = false;
    const cancelIntro = () => {
      if (!done) { done = true; observer.disconnect(); stopSweep(); }
    };
    function reveal() {
      if (done || !ready || !visible || document.hidden || prefersStill()) return;
      const start = performance.now();
      const initial = split;
      function tick(now) {
        const t = Math.min(1, (now - start) / 1550);
        setSplit(initial + 30 * Math.pow(Math.sin(Math.PI * t), 2));
        if (t < 1) frame = requestAnimationFrame(tick);
        else { frame = 0; done = true; observer.disconnect(); }
      }
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .5;
      if (visible && !frame) reveal();
      else if (!visible && frame) cancelIntro();
    }, { threshold: [0, .5] });
    observer.observe(plate);
    Promise.all([original.decode(), after.decode()]).then(() => { ready = true; reveal(); }).catch(cancelIntro);
    for (const event of ['pointerdown', 'keydown', 'focusin']) host.addEventListener(event, cancelIntro, { once: true, capture: true });
    document.addEventListener('retina:inspection', cancelIntro, { once: true });
    reduced.addEventListener('change', cancelIntro, { once: true });
    document.addEventListener('portfolio:motionchange', cancelIntro, { once: true });
  }
})();
