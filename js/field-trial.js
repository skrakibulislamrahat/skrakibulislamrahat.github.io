(() => {
  'use strict';
  const app = document.getElementById('field-trial');
  const data = window.FIELD_TRIAL_DATA;
  if (!app || !data) return;

  const eye = data.cases['no-dr'];
  const chapters = ['One eye', '550 eyes', 'A new dataset'];
  const edits = {
    ring: {label: 'Peripheral ring', short: 'ring', description: 'A bright ring is added around the edge.'},
    gray: {label: 'Gray surround', short: 'gray fill', description: 'The dark background is replaced with gray.'},
    noise: {label: 'Exterior noise', short: 'noise', description: 'Random noise is added outside the retinal field.'}
  };
  const models = data.models;
  const source = data.sources;
  const pct = probability => {
    const value = probability * 100;
    return value.toFixed(value > 0 && value < .01 ? 5 : value < 1 ? 3 : 2) + '%';
  };
  const asset = path => path.startsWith('../') ? path : '../' + path.replace(/^\/+/, '');
  const labelTraining = key => key === 'raw' ? 'Original frames' : 'Cropped frames';
  const initial = () => ({
    act: 0, unlocked: 0, edit: 'ring', training: 'raw', guess: 50, split: 50,
    attempts: {}, first: null, model: 'efficientnet', picks: {}, seed: 'mean',
    metric: 'sensitivity', cohort: null
  });
  let state = initial();
  const cohortElement = document.createElement('div');
  cohortElement.id = 'trial-cohort';
  let cohortReady = false;

  function stepper() {
    return '<nav class="ft-progress" aria-label="Experiment chapters">' + chapters.map((name, index) =>
      '<button class="ft-step" type="button" data-act="' + index + '"' +
      (index === state.act ? ' aria-current="step"' : '') +
      (index > state.unlocked ? ' disabled' : '') + '><span class="ft-step-no">' +
      '0' + (index + 1) + '</span><span class="ft-step-name">' + name + '</span></button>'
    ).join('') + '</nav>';
  }
  function button(label, action, css = 'ft-primary') {
    return '<button type="button" class="' + css + '" data-action="' + action + '">' + label + '</button>';
  }
  function chips(options, active, attribute, name, extraClass = '') {
    return '<div class="ft-choices ' + extraClass + '" role="group" aria-label="' + name + '">' +
      options.map(([key,label]) => '<button class="ft-chip" type="button" data-' + attribute +
        '="' + key + '" aria-pressed="' + (active === key) + '">' + label + '</button>').join('') + '</div>';
  }
  const guessKey = () => state.edit + '-' + state.training;
  const hasGuess = () => Object.hasOwn(state.attempts, guessKey());
  const mean = (runs, key, column) => runs.reduce((a, r) => a + r[key][column], 0) / runs.length;

  function photoConsole() {
    const hasEditImage = !!eye.images[state.edit];
    const original = asset(eye.images.original);
    const comparison = hasEditImage ? asset(eye.images[state.edit]) : original;
    const afterLabel = edits[state.edit].label;
    const slider = hasEditImage ? '<img class="ft-before" src="' + original + '" alt="" style="clip-path:inset(0 ' +
      (100-state.split) + '% 0 0)"><span aria-hidden="true" class="ft-divider" style="left:' + state.split + '%"><span>‹ ›</span></span>' +
      '<input class="ft-wipe" type="range" min="0" max="100" value="' + state.split +
      '" aria-label="Reveal original photograph" aria-valuetext="' + state.split + '% original" title="Drag to compare original and edited frames">' : '';
    return '<div class="ft-console ft-photo-console">' +
      '<div class="ft-console-head"><span>APTOS · retinal photograph</span><span>Grade 0 / no DR</span></div>' +
      '<div class="ft-stage"><div class="ft-bed">' +
      '<img class="ft-after" width="693" height="692" draggable="false" src="' + comparison + '" alt="' +
      (hasEditImage ? 'Same grade-zero eye with ' + afterLabel.toLowerCase() + ' applied outside the retina.' : 'Unedited reference photograph of the grade-zero eye used for the noise test.') + '">' +
      slider + '<div class="ft-stage-labels" aria-hidden="true"><span>' + (hasEditImage ? 'Original' : 'Original reference') + '</span>' +
      (hasEditImage ? '<span>' + afterLabel + '</span>' : '') + '</div></div></div>' +
      '<div class="ft-console-foot">' + chips(Object.entries(edits).map(([k,e])=>[k,e.label]),state.edit,'edit','Change the background','ft-edits') +
      '<p class="ft-caption">' + (hasEditImage ? edits[state.edit].description + ' Drag the divider to compare.' :
        'The study saved the noise scores. The photograph above shows the original input.') + '</p></div></div>';
  }
  function forecast() {
    const question = {ring:'What score would the bright ring produce?',gray:'What score would the gray border produce?',noise:'What score would exterior noise produce?'};
    return '<div class="ft-prediction"><label for="ft-guess">' + question[state.edit] + '</label>' +
      '<div class="ft-prediction-line"><output class="ft-guess" id="ft-guess-value" for="ft-guess">' + state.guess + '%</output>' +
      '<input id="ft-guess" class="ft-range" type="range" min="0" max="100" step="1" value="' + state.guess + '" aria-valuetext="' + state.guess + ' percent" style="--ft-score:' + state.guess + '%"></div>' +
      '<div class="ft-scale-ends" aria-hidden="true"><span>0% · low</span><span>100% · high</span></div></div>' +
      '<div class="ft-actions">' + button('Reveal the recorded score <span aria-hidden="true">→</span>', 'reveal') + '</div>';
  }
  function scoreResult() {
    const recorded = eye.scores[state.training];
    const guess = hasGuess() ? state.attempts[guessKey()] : null;
    return '<div class="ft-verdict" tabindex="-1" role="region" aria-label="Your prediction and the recorded result"><div class="ft-values">' +
      '<div><span>' + (guess === null ? 'Unedited score' : 'Your guess') + '</span><strong>' +
      (guess === null ? pct(recorded.original) : guess + '%') + '</strong></div><span aria-hidden="true">→</span>' +
      '<div><span>Recorded score</span><strong>' + pct(recorded[state.edit]) + '</strong></div></div>' +
      '<p>The eye kept its grade-zero label. Try another border or training condition to see its effect.</p></div>' +
      '<div class="ft-actions">' + button('Try it on 550 eyes <span aria-hidden="true">→</span>', 'cohort') + '</div>';
  }
  function oneEye() {
    return '<section class="ft-scene ft-case" aria-labelledby="ft-heading"><div class="ft-copy">' +
      '<p class="ft-kicker">One eye · APTOS</p><h1 class="ft-title" id="ft-heading" tabindex="-1">Outside the <i>retina.</i></h1>' +
      '<p class="ft-deck">This photograph was graded as showing no eye damage from diabetes. Change the border and predict how the model will score the very same eye.</p>' +
      '<div class="ft-baseline"><span>Original image score</span><strong>' + pct(eye.scores[state.training].original) + '</strong>' +
      '<small>Higher means the model sees stronger signs of diabetic retinopathy.</small></div>' +
      (state.first ? '<div class="ft-control-label">Model trained on</div>' +
        chips([['raw','Original frames'],['clean','Cropped frames']],state.training,'training','Training images','ft-training') : '') +
      (state.first ? scoreResult() : forecast()) +
      '<p class="ft-smallprint">EfficientNet-B0 trained on ' + labelTraining(state.training).toLowerCase() + ' · strongest edit · mean of three runs</p></div>' +
      photoConsole() + '</section>';
  }
  function cohort() {
    return '<section class="ft-scene ft-cohort" aria-labelledby="ft-heading"><div class="ft-chapter-head">' +
      '<p class="ft-kicker">550 test photographs · APTOS</p><h1 class="ft-title" id="ft-heading" tabindex="-1">Was that eye <i>unusual?</i></h1>' +
      '<p class="ft-deck">Can background noise flip 100 flags? Apply it to the full test set, then change the score cutoff to see which eyes cross it.</p></div>' +
      '<div data-field-cohort></div><footer class="ft-footer">' + button('← One eye','back','ft-secondary') +
      button('Test a new dataset <span aria-hidden="true">→</span>','transfer') + '</footer></section>';
  }
  function chart(rows, metric, selected) {
    const ranking = metric !== 'sensitivity';
    // Both AUC views use the same axis so the dataset change is visible.
    const min = ranking ? .5 : 0, max = ranking ? 1 : .20;
    const top = 35, bottom = 171, x1 = 83, x2 = 320;
    const y = n => (top + (max-n)/(max-min)*(bottom-top)).toFixed(2);
    const ticks = [max,(max+min)/2,min];
    const lines = rows.map((row,i) => {
      const [start, end] = row[metric];
      const active = selected !== 'mean' && Number(selected) === row.seed;
      return '<g class="ft-run ft-run-' + i + (active ? ' is-selected' : '') +
        (selected !== 'mean' && !active ? ' is-muted' : '') + '" data-chart-seed="' + row.seed +
        '"><path class="ft-run-line" d="M' + x1 + ',' + y(start) + 'L' + x2 + ',' + y(end) + '"/>' +
        '<circle class="ft-dot ft-dot-original" cx="' + x1 + '" cy="' + y(start) + '" r="' + (active?5.5:4) + '"/>' +
        '<circle class="ft-dot" cx="' + x2 + '" cy="' + y(end) + '" r="' + (active?5.5:4) + '"/></g>';
    }).join('');
    return '<svg class="ft-chart" viewBox="0 0 390 210" aria-hidden="true" focusable="false">' +
      ticks.map(t=>'<g class="ft-axis"><line x1="53" x2="357" y1="' + y(t) + '" y2="' + y(t) +
        '"/><text x="43" y="' + y(t) + '" dy=".3em" text-anchor="end">' + t.toFixed(2) + '</text></g>').join('') +
      '<g class="ft-run-lines">' + lines + '</g>' +
      '<g class="ft-axis ft-axis-names"><text x="' + x1 + '" y="194" text-anchor="middle">Original</text>' +
      '<text x="' + x2 + '" y="194" text-anchor="middle">Cropped</text></g></svg>';
  }
  function chartConsole(model, revealed) {
    const metric = revealed ? state.metric : 'sensitivity';
    const external = metric === 'auc';
    const ranking = metric !== 'sensitivity';
    const rows = model.runs;
    const chosen = rows.find(r=>r.seed===Number(state.seed));
    const values = chosen ? chosen[metric] : [mean(rows,metric,0),mean(rows,metric,1)];
    const stageName = external ? 'Messidor-2 · 1,744 photographs' : 'APTOS · 550 photographs';
    return '<div class="ft-console ft-chart-console"><div class="ft-console-head"><span>' + stageName + '</span><span>' + model.label + '</span></div>' +
      '<div class="ft-chart-body"><h2>' + (ranking ? 'How well did it rank ' + (external ? 'new eyes?' : 'the APTOS test eyes?') : 'How much did the background move the score?') + '</h2>' +
      '<p class="ft-chart-hint">' + (ranking ? 'ROC-AUC · 0.50 is chance, 1.00 is perfect ranking.' : 'Background sensitivity. Lower means steadier scores.') + '</p>' +
      chart(rows,metric,state.seed) +
      '<div class="ft-chart-values"><div><span>Original training</span><strong>' + values[0].toFixed(4) + '</strong></div>' +
      '<div><span>Cropped training</span><strong>' + values[1].toFixed(4) + '</strong></div></div>' +
      '<p class="ft-chart-hint">' + (state.seed === 'mean' ? 'Numbers show the three-run mean. Each line is one training run.' :
        'The numbers and highlighted line show seed ' + state.seed + '.') + '</p></div>' +
      '<div class="ft-console-foot">' + chips([['mean','Mean'],...rows.map(r=>[String(r.seed),'Seed ' + r.seed])],state.seed,'seed','Inspect a training run','ft-seeds') +
      (revealed ? chips([['sensitivity','Background test'],['nativeAuc','APTOS ranking'],['auc','Messidor-2 ranking']],metric,'metric','Choose a test','ft-tests') : '') + '</div></div>';
  }
  function transfer() {
    const model = models[state.model], picked = state.picks[state.model];
    const raw = mean(model.runs,'auc',0), clean = mean(model.runs,'auc',1);
    const guessLabel = picked ? labelTraining(picked) : '';
    const column = picked === 'clean' ? 1 : 0;
    const nativeChance = (100 * mean(model.runs,'nativeAuc',column)).toFixed(1);
    const externalChance = (100 * mean(model.runs,'auc',column)).toFixed(1);
    const options = [['raw','Original frames'],['clean','Cropped frames']];
    return '<section class="ft-scene ft-transfer" aria-labelledby="ft-heading"><div class="ft-copy">' +
      '<p class="ft-kicker">1,744 photographs · Messidor-2</p><h1 class="ft-title" id="ft-heading" tabindex="-1">Will it <i>travel?</i></h1>' +
      '<p class="ft-deck">Two versions of the same model learned from different frames. Which will better tell eyes with and without disease apart on new photographs?</p>' +
      '<div class="ft-control-label">Choose a model</div>' + chips(Object.entries(models).map(([k,m])=>[k,m.label]),state.model,'model','Choose a model architecture','ft-arch') +
      (picked ? '<div class="ft-verdict" tabindex="-1" role="region" aria-label="Your choice and the external test result"><div class="ft-control-label">Your pick · ' + guessLabel + '</div>' +
        '<h2>Original-frame training ranked higher on average.</h2>' +
        '<p>Its external ROC-AUC was ' + raw.toFixed(4) + ', compared with ' + clean.toFixed(4) +
        ' for cropped-frame training. ' + (state.model === 'resnet' ? 'Cropped training still won in two of the three runs.' :
          'The original-frame version led in each of the three runs.') + '</p>' +
        '<p>Pick a random pair of eyes, one with disease and one without. Your chosen model’s chance of ranking the affected eye higher fell from <strong>' +
        nativeChance + '% on APTOS</strong> to <strong>' + externalChance + '% on Messidor-2</strong>, averaged across three runs.</p></div>' +
        '<div class="ft-actions">' + button('See my field notes <span aria-hidden="true">→</span>','finish') + '</div>' :
        '<fieldset class="ft-picks"><legend>Pick the training you would send</legend>' + options.map(([k,v])=>
          '<button class="ft-pick" data-pick="' + k + '" type="button"><span>' + v + '</span><span aria-hidden="true">↗</span></button>').join('') + '</fieldset>') +
      '<p class="ft-smallprint">Both versions were evaluated on the same processed Messidor-2 images.</p>' +
      button('← Back to 550 eyes','back','ft-secondary ft-back') + '</div>' + chartConsole(model,!!picked) + '</section>';
  }
  function finish() {
    const attempt = state.first;
    const cohortState = state.cohort;
    const result = pct(eye.scores[attempt.training][attempt.edit]);
    const model = models[state.model], guessed = state.picks[state.model];
    const notes = [
      ['One eye','You predicted ' + attempt.guess + '%. With ' + edits[attempt.edit].short + ', the recorded score was ' + result + '.'],
      ['550 eyes',cohortState?.applied ? cohortNote(cohortState) :
        'At the 50% cutoff, exterior noise changed the flag for 210 of 550 eyes with original-frame training.'],
      ['A new dataset','You chose ' + labelTraining(guessed).toLowerCase() + ' for ' + model.label +
        '. The three-run mean ROC-AUC was ' + mean(model.runs,'auc',0).toFixed(4) + ' for original training and ' +
        mean(model.runs,'auc',1).toFixed(4) + ' for cropped training.']
    ];
    return '<section class="ft-scene ft-finish" aria-labelledby="ft-heading"><div class="ft-chapter-head">' +
      '<p class="ft-kicker">Your field notes</p><h1 class="ft-title" id="ft-heading" tabindex="-1">What <i>carried over?</i></h1>' +
      '<p class="ft-deck">Cropping made the models less sensitive to background edits on average. That improvement did not carry over to their average ranking performance on new eyes.</p></div>' +
      '<div class="ft-summary">' + notes.map(([label,body],i)=>'<article class="ft-note"><span>' + label + '</span><p>' + body +
        '</p><button type="button" class="ft-review" data-act="' + i + '">Revisit <span aria-hidden="true">↗</span></button></article>').join('') + '</div>' +
      '<div class="ft-actions">' + button('Play again <span aria-hidden="true">↻</span>','restart') + '<a href="../" class="ft-secondary">Back to Rahat’s portfolio</a></div>' +
      '<div class="ft-sources"><a href="' + source.report + '">Research report ↗</a><a href="' + source.predictions + '">Recorded predictions ↗</a>' +
      '<a href="' + source.native + '">APTOS test results ↗</a><a href="' + source.external + '">External test results ↗</a></div></section>';
  }
  function cohortNote(s) {
    const label = edits[s.edit]?.short || s.edit;
    return 'With ' + label + ' and your ' + s.cutoff + '% cutoff, ' + s.gained +
      ' eyes gained a flag and ' + s.lost + ' lost one.';
  }
  function render(focus) {
    app.innerHTML = '<div class="ft-shell">' + stepper() + [oneEye,cohort,transfer,finish][state.act]() + '</div>';
    const slot = app.querySelector('[data-field-cohort]');
    if (slot) {
      slot.replaceWith(cohortElement);
      if (!cohortReady && window.mountTrialCohort) {
        window.mountTrialCohort(cohortElement);
        cohortReady = true;
      }
    }
    if (focus) {
      const target = app.querySelector(focus);
      if (target) target.focus({preventScroll:true});
    }
  }
  function go(act) {
    state.act = act;
    state.unlocked = Math.max(Math.min(act,2),state.unlocked);
    render('#ft-heading');
    app.scrollIntoView({block:'start',behavior:'instant'});
  }
  function reset() {
    state = initial();
    document.dispatchEvent(new Event('trial:restart'));
    go(0);
  }
  app.addEventListener('input', event => {
    const input = event.target;
    if (input.matches('.ft-wipe')) {
      state.split = Number(input.value);
      const bed = input.closest('.ft-bed');
      bed.querySelector('.ft-before').style.clipPath = 'inset(0 ' + (100-state.split) + '% 0 0)';
      bed.querySelector('.ft-divider').style.left = state.split + '%';
      input.setAttribute('aria-valuetext',state.split + '% original');
    }
    if (input.id === 'ft-guess') {
      state.guess = Number(input.value);
      app.querySelector('#ft-guess-value').textContent = state.guess + '%';
      input.style.setProperty('--ft-score',state.guess+'%');
      input.setAttribute('aria-valuetext',state.guess + ' percent');
    }
  });
  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control || control.closest('#trial-cohort')) return;
    const {act,action,edit,training,model,pick,metric,seed} = control.dataset;
    if (act !== undefined && Number(act) <= state.unlocked) { go(Number(act)); return; }
    if (edit) { state.edit = edit; state.split = 50; render('[data-edit="' + edit + '"]'); }
    if (training) { state.training = training; render('[data-training="' + training + '"]'); }
    if (model) {
      state.model = model;
      state.seed = 'mean'; state.metric = state.picks[model] ? 'auc' : 'sensitivity';
      render('[data-model="' + model + '"]');
    }
    if (seed) { state.seed = seed; render('[data-seed="' + seed + '"]'); }
    if (metric) { state.metric = metric; render('[data-metric="' + metric + '"]'); }
    if (pick) {
      state.picks[state.model] = pick; state.metric = 'auc'; state.seed = 'mean';
      render('.ft-verdict');
    }
    if (action === 'reveal') {
      state.attempts[guessKey()] = state.guess;
      state.first ||= {edit:state.edit,training:state.training,guess:state.guess};
      state.unlocked = Math.max(1,state.unlocked);
      render('.ft-verdict');
    }
    if (action === 'cohort') go(1);
    if (action === 'transfer') go(2);
    if (action === 'finish') go(3);
    if (action === 'restart') reset();
    if (action === 'back') go(state.act-1);
  });
  document.addEventListener('trial:cohortchange', e => {
    if (e.detail.applied) state.cohort = e.detail;
  });
  render();
})();
