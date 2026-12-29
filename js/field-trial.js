(() => {
  'use strict';

  const app = document.getElementById('field-trial');
  const data = window.FIELD_TRIAL_DATA;
  if (!app || !data) return;

  const brushHost = document.createElement('div');
  brushHost.id = 'border-brush';
  let brushControl;
  const chapters = ['One eye', 'More eyes', 'New photos'];
  const cohort = document.createElement('div');
  cohort.id = 'trial-cohort';
  const initial = () => ({ chapter: 0, triggeredWarning: false, triedNoise: false, triedNew: false });
  let state = initial();

  const source = (url, text) => '<a href="' + url + '">' + text + ' ↗</a>';
  const percent = score => (score * 100).toFixed(score < .001 ? 3 : 1) + '%';

  function control(text, action, classes = 'ft-primary') {
    return '<button type="button" class="' + classes + '" data-action="' + action + '">' + text + '</button>';
  }
  function progress() {
    return '<nav class="ft-progress" aria-label="Choose a chapter">' +
      chapters.map((text, index) => '<button type="button" class="ft-step" data-chapter="' + index + '"' +
        (index === state.chapter ? ' aria-current="step"' : '') + '><span class="ft-step-no">0' +
        (index + 1) + '</span><span class="ft-step-name">' + text + '</span></button>').join('') + '</nav>';
  }
  function updateBrush(snapshot) {
    const output = app.querySelector('.ft-brush-readout');
    if (!snapshot?.ready || !output) return;
    const score = window.BRUSH_TRIAL?.probabilities[snapshot.zoneMask];
    if (!Number.isFinite(score)) return;
    const warning = score >= .5;
    const verdict = warning ? 'False alarm' : 'No warning';
    const label = output.querySelector('#brush-verdict');
    if (label.textContent !== verdict) label.textContent = verdict;
    output.dataset.warning = String(warning);
    output.querySelector('#brush-score').textContent = percent(score);
    output.querySelector('.ft-score-fill').style.width = (100 * score) + '%';
    if (warning) state.triggeredWarning = true;
    const discovery = app.querySelector('#brush-discovery');
    discovery.hidden = !state.triggeredWarning;
    if (state.triggeredWarning) {
      const message = warning
        ? 'You triggered a false alarm by changing the border. Try erasing some speckles.'
        : 'You cleared the warning. Through both verdicts, the eye tissue stayed exactly the same.';
      if (discovery.textContent !== message) discovery.textContent = message;
    }
  }
  function oneEye() {
    return '<section class="ft-scene ft-case ft-easy ft-brush-scene" aria-labelledby="ft-heading"><div class="ft-copy">' +
      '<p class="ft-kicker">Outside the Retina</p><h1 id="ft-heading" class="ft-title" tabindex="-1">Can you <i>fool the AI?</i></h1>' +
      '<p class="ft-deck">This eye was graded free of diabetic eye disease. Drag across its dark corners to add speckles. Can you make the AI raise a false alarm?</p>' +
      '<div class="ft-actions"><button id="brush-next" type="button" class="ft-secondary" data-action="more">Try more photos →</button></div>' +
      '<details class="ft-research-detail"><summary>How the scores work</summary><p>Each stroke changes one or more of ten border patches. ' +
      'I ran all 1,024 patterns through three trained versions of EfficientNet-B0. The meter shows their average disease score for the exact picture on screen. At 50%, the AI raises a warning. The retinal tissue stays the same.</p><p>' +
      source(data.sources.report, 'Read the study') + ' · ' +
      source('https://github.com/skrakibulislamrahat/skrakibulislamrahat.github.io/blob/main/scripts/score_brush_patterns.py', 'Reproduce the brush scores') + '</p></details></div>' +
      '<div class="ft-brush-game"><div class="ft-brush-readout"><div class="ft-brush-verdict"><span>AI verdict</span><strong id="brush-verdict" role="status">Loading…</strong></div>' +
      '<div class="ft-brush-meter"><div class="ft-brush-numbers"><span>Disease score</span><strong id="brush-score">—</strong></div>' +
      '<div class="ft-score-track" aria-hidden="true"><i class="ft-score-fill"></i></div><small>Warning at 50%</small></div></div>' +
      '<div data-brush-slot></div><p id="brush-discovery" hidden></p></div></section>';
  }
  function moreEyes() {
    return '<section class="ft-scene ft-cohort ft-easy" aria-labelledby="ft-heading"><div class="ft-chapter-head">' +
      '<h1 class="ft-title" id="ft-heading" tabindex="-1">What about <i>other eyes?</i></h1>' +
      '<p class="ft-deck">See what happens when you add speckles to the edges of many photos at once.</p></div>' +
      '<div data-cohort-slot></div><footer class="ft-footer">' +
      control('← One eye', 'one', 'ft-secondary') + '<span data-continue' + (state.triedNoise ? '' : ' hidden') + '>' +
      control('See the final test →', 'last') + '</span></footer></section>';
  }

  function average(runs, field, column) {
    return runs.reduce((sum, run) => sum + run[field][column], 0) / runs.length;
  }
  function rankingRow(label, spokenValue, score) {
    const hasResult = score !== null;
    return '<div class="ft-ranking-row' + (hasResult ? ' has-result' : ' is-pending') + '">' +
      '<div class="ft-ranking-label"><span>' + label + '</span><strong>' + spokenValue + '</strong></div>' +
      '<div class="ft-ranking-track" aria-hidden="true">' + (hasResult ? '<i style="width:' + (score * 100).toFixed(2) + '%"></i>' : '') + '</div></div>';
  }
  function ranking() {
    const runs = data.models.efficientnet.runs;
    return '<figure class="ft-console ft-chart-console ft-ranking"><figcaption>Chance of picking the eye with damage</figcaption>' +
      rankingRow('First photo collection', 'Almost every time', average(runs, 'nativeAuc', 0)) +
      rankingRow('New photo collection', state.triedNew ? 'About 6 times in 10' : 'Try the test', state.triedNew ? average(runs, 'auc', 0) : null) +
      '</figure>';
  }
  function testDetails() {
    const rows = Object.values(data.models).flatMap(model => ['Original frames','Cropped frames'].map((training, column) =>
      '<tr><th scope="row">' + model.label + ' · ' + training + '</th><td>' + average(model.runs, 'nativeAuc', column).toFixed(4) +
      '</td><td>' + average(model.runs, 'auc', column).toFixed(4) + '</td></tr>')).join('');
    return '<details class="ft-research-detail"><summary>See the measurements</summary><p>The bars show mean ROC-AUC over three training runs of the original-frame EfficientNet-B0. Its scores came from 550 held-out APTOS photographs and 1,744 processed Messidor-2 photographs. ROC-AUC measures the chance that a randomly chosen affected eye receives a higher score than an unaffected one, with half credit for ties.</p>' +
      '<table><caption>Average ROC-AUC across three runs</caption><thead><tr><th scope="col">Model and training</th><th scope="col">APTOS</th><th scope="col">Messidor-2</th></tr></thead><tbody>' +
      rows + '</tbody></table><p>' + source(data.sources.native, 'APTOS results') + ' · ' +
      source(data.sources.external, 'Messidor-2 results') + ' · ' + source(data.sources.report, 'Read the study') + '</p></details>';
  }
  function newPhotos() {
    return '<section class="ft-scene ft-transfer ft-easy" aria-labelledby="ft-heading"><div class="ft-copy">' +
      '<h1 id="ft-heading" class="ft-title" tabindex="-1">Will it work on <i>new photos?</i></h1>' +
      '<p class="ft-deck">Take two photos at random, one eye with damage from diabetes and one without. How often does the computer pick the eye with damage?</p>' +
      (state.triedNew ? '<div class="ft-story-result ft-verdict" role="region" tabindex="-1" aria-label="What happened"><h2>New photos made it harder.</h2>' +
        '<p>The same computer now picked the damaged eye only about six times in ten.</p>' +
        '<p>Training it on cropped photos reduced false alarms from noisy borders, but its average result on the new collection was slightly worse.</p></div>' : '') +
      '<div class="ft-actions">' + (state.triedNew ? control('Play again', 'restart') +
        '<a class="ft-secondary" href="../">Back to the portfolio</a>' : control('Try the new photos', 'test')) + '</div>' +
      (state.triedNew ? testDetails() : '') + '</div>' + ranking() + '</section>';
  }

  function render(focus) {
    const chaptersToRender = [oneEye, moreEyes, newPhotos];
    app.innerHTML = '<div class="ft-shell">' + progress() + chaptersToRender[state.chapter]() + '</div>';
    const brushSlot = app.querySelector('[data-brush-slot]');
    if (brushSlot) {
      brushSlot.replaceWith(brushHost);
      if (!brushControl) brushControl = window.mountBorderBrush(brushHost, {onChange: updateBrush});
      updateBrush(brushControl.getState());
    }
    const slot = app.querySelector('[data-cohort-slot]');
    if (slot) {
      slot.replaceWith(cohort);
      if (!cohort.dataset.ready) window.mountTrialCohort?.(cohort);
    }
    const target = focus && app.querySelector(focus);
    if (target) target.focus({preventScroll:true});
  }
  function openChapter(index) {
    state.chapter = index;
    render('#ft-heading');
    app.scrollIntoView({block:'start', behavior:'instant'});
  }
  document.addEventListener('trial:cohortchange', event => {
    if (event.detail.discovered || event.detail.applied) state.triedNoise = true;
    const next = app.querySelector('[data-continue]');
    if (next) next.hidden = !state.triedNoise;
  });
  app.addEventListener('click', event => {
    const trigger = event.target.closest('button');
    if (!trigger || trigger.closest('#trial-cohort, #border-brush')) return;
    if (trigger.dataset.chapter !== undefined) {
      openChapter(Number(trigger.dataset.chapter));
      return;
    }
    switch (trigger.dataset.action) {
      case 'one':
        openChapter(0);
        break;
      case 'more':
        openChapter(1);
        break;
      case 'last':
        openChapter(2);
        break;
      case 'test':
        state.triedNew = true;
        render('.ft-story-result');
        break;
      case 'restart':
        state = initial();
        brushControl?.reset();
        document.dispatchEvent(new Event('trial:restart'));
        openChapter(0);
        break;
    }
  });
  render();
})();
