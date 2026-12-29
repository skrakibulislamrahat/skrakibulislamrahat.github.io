(() => {
  'use strict';

  const app = document.getElementById('field-trial');
  const data = window.FIELD_TRIAL_DATA;
  if (!app || !data) return;

  const eye = data.cases['no-dr'];
  const chapters = ['One eye', 'More eyes', 'New photos'];
  const cohort = document.createElement('div');
  cohort.id = 'trial-cohort';
  const initial = () => ({ chapter: 0, triedRing: false, viewingOriginal: true, triedNoise: false, triedNew: false });
  let state = initial();

  const source = (url, text) => '<a href="' + url + '">' + text + ' ↗</a>';
  const localPhoto = name => '../' + eye.images[name].replace(/^\/?/, '');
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
  function ringDetails() {
    return '<details class="ft-research-detail"><summary>See the recorded scores</summary><p>EfficientNet-B0 gave the original photo a diabetic retinopathy score of <strong>' +
      percent(eye.scores.raw.original) + '</strong>. With the ring, its score rose to <strong>' + percent(eye.scores.raw.ring) +
      '</strong>. Both stayed below the 50% warning cutoff used here.</p><p>This model learned from the original frames. The scores are averages of three training runs on the strongest ring edit. ' +
      source(data.sources.report, 'Photo in Figure 2') + ' · ' + source(data.sources.predictions, 'Prediction files') + '</p></details>';
  }
  function photo() {
    const look = state.viewingOriginal ? 'original' : 'ring';
    const caption = state.viewingOriginal ? 'Original photo' : 'Bright ring added';
    const alt = state.viewingOriginal
      ? 'Original retinal photograph of an eye graded as showing no damage from diabetes.'
      : 'Same retinal photograph with a bright ring added outside the eye tissue.';
    return '<figure class="ft-console ft-photo-console"><div class="ft-stage"><div class="ft-bed">' +
      '<img class="ft-after" src="' + localPhoto(look) + '" width="693" height="692" alt="' + alt + '">' +
      '</div></div><figcaption class="ft-console-foot ft-photo-status"><span>' + caption +
      (state.triedRing ? '' : '<small>The orange part is the back of the eye. Watch the dark corners.</small>') + '</span>' +
      (state.triedRing ? control(state.viewingOriginal ? 'Show the ring again' : 'See original', 'flip-photo', 'ft-photo-flip') : '') +
      '</figcaption></figure>';
  }
  function oneEye() {
    const answer = state.triedRing
      ? '<div class="ft-story-result ft-verdict" tabindex="-1" role="region" aria-label="What happened"><h2>Still no warning.</h2>' +
        '<p>The new border made the computer a little more suspicious of the very same eye.</p></div>'
      : '';
    return '<section class="ft-scene ft-case ft-easy" aria-labelledby="ft-heading"><div class="ft-copy">' +
      '<p class="ft-kicker">Outside the Retina</p><h1 id="ft-heading" class="ft-title" tabindex="-1">Can a border <i>fool AI?</i></h1>' +
      '<p class="ft-deck">This eye shows no damage from diabetes. The computer gave no warning. What happens if you add a ring around the eye?</p>' +
      answer + '<div class="ft-actions">' + (state.triedRing
        ? control('Try more photos →', 'more')
        : control('Change the border', 'ring')) + '</div>' +
      (state.triedRing ? ringDetails() : '') + '</div>' + photo() + '</section>';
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
    if (!trigger || trigger.closest('#trial-cohort')) return;
    if (trigger.dataset.chapter !== undefined) {
      openChapter(Number(trigger.dataset.chapter));
      return;
    }
    switch (trigger.dataset.action) {
      case 'ring':
        state.triedRing = true;
        state.viewingOriginal = false;
        render('.ft-story-result');
        break;
      case 'flip-photo':
        state.viewingOriginal = !state.viewingOriginal;
        render('[data-action="flip-photo"]');
        break;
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
        document.dispatchEvent(new Event('trial:restart'));
        openChapter(0);
        break;
    }
  });
  render();
})();
