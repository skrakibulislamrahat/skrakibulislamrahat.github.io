/* Each mark represents one APTOS test image, kept in the same position for every condition. */
(() => {
  'use strict';
  const settings = { original: 'Original', gray: 'Gray fill', noise: 'Noise', ring: 'Ring' };
  const defaults = () => ({ training: 'raw', edit: 'original', cutoff: 50, selected: 0, picked: false });
  const firstLook = () => ({ training: 'raw', noise: false, discovered: false });
  let state = defaults();
  let story = firstLook();
  let refresh;
  document.addEventListener('trial:restart', () => {
    state = defaults();
    story = firstLook();
    refresh?.();
  });
  const svgNS = 'http://www.w3.org/2000/svg';
  const radius = 2.3;
  const small = 'M-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0';
  const circle = 'M-' + radius + ' 0a' + radius + ' ' + radius + ' 0 1 0 ' + (radius*2) + ' 0a' + radius + ' ' + radius + ' 0 1 0 -' + (radius*2) + ' 0';
  const diamond = 'M0 -3.3L3.3 0 0 3.3 -3.3 0Z';
  const shapes = [small, circle, diamond, circle];
  const classes = ['low','high','gain','loss'];
  const words = ['Below cutoff in both','Flagged in both','Newly flagged','Flag removed'];
  const cols = 25;
  const percent = value => {
    const p = 100 * value;
    if (p > 0 && p < .01) return '<0.01%';
    if (p < 100 && p > 99.99) return '>99.99%';
    return Number(p.toFixed(2)) + '%';
  };
  function makeSvg(tag, attributes) {
    const element = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }
  const buttons = (group, values) => Object.entries(values).map(([value, label]) =>
    '<button type="button" data-' + group + '="' + value + '" aria-pressed="false">' + label + '</button>').join('');

  window.mountTrialCohort = host => {
    if (!host || host.dataset.ready) return;
    const dataset = window.FIELD_TRIAL_DATA?.cohort;
    if (!dataset?.rows?.length) return;
    host.dataset.ready = 'true';
    const rows = dataset.rows;
    const sameCase = [[], []];
    rows.forEach((row, index) => sameCase[row[0]].push(index));
    const indexOf = new Map(dataset.columns.map((name, index) => [name, index]));
    const source = window.FIELD_TRIAL_DATA.sources.predictions;
    host.innerHTML = `
      <section class="tc-story" aria-label="False alarms on photos graded free of diabetic eye disease">
        <div class="tc-story-copy">
          <p class="tc-intro">These <strong>${sameCase[0].length} photos</strong> were all graded as showing no diabetic eye disease.</p>
          <p class="tc-story-result" role="status" aria-live="polite" aria-atomic="true">
            <span class="tc-story-total"></span> <span class="tc-story-unit"></span>
            <span class="tc-story-reading"></span>
          </p>
          <div class="tc-story-actions">
            <button type="button" class="tc-noise">Add speckles to the borders</button>
            <button type="button" class="tc-other-model" hidden></button>
          </div>
        </div>
        <div class="tc-dot-panel">
          <div class="tc-dot-title"></div>
          <svg class="tc-story-dots" aria-hidden="true" focusable="false"></svg>
          <p class="tc-dot-key"><i aria-hidden="true"></i> Each orange dot is a photo the computer flagged by mistake.</p>
        </div>
      </section>
      <details class="tc-deeper"><summary>Explore all ${rows.length} photos</summary>
      <div class="tc-bench">
        <div class="tc-controls">
          <fieldset><legend>Change the background</legend>
            <div class="tc-segments" data-group="edit">${buttons('edit', settings)}</div>
          </fieldset>
          <label class="tc-training">Model trained on
            <select aria-label="Training images for the 550-eye experiment"><option value="raw">Original frames</option><option value="clean">Cropped frames</option></select>
          </label>
          <div class="tc-threshold">
            <label for="tc-cutoff">Flag a photo at <output for="tc-cutoff"></output></label>
            <input id="tc-cutoff" type="range" min="1" max="99" step="1" value="50" aria-describedby="tc-cutoff-help">
            <div class="tc-ends" aria-hidden="true"><span>Flag more</span><span>Flag fewer</span></div>
            <p id="tc-cutoff-help">A score at or above your cutoff gets a flag.</p>
          </div>
          <p class="tc-tally" role="status" aria-live="polite" aria-atomic="true"></p>
        </div>
        <section class="tc-field" aria-label="Flags for all 550 test photos">
          <div class="tc-field-head"><span>APTOS test set</span><strong>550 photos</strong></div>
          <div class="tc-groups"></div>
          <div class="tc-key" aria-label="Symbol legend">
            <span><i class="tc-low"></i>Unflagged</span><span><i class="tc-high"></i>Flagged</span>
            <span><i class="tc-gain"></i>New flag</span><span><i class="tc-loss"></i>Lost flag</span>
          </div>
        </section>
        <div class="tc-inspect">
          <div class="tc-inspect-top"><label for="tc-photo">Inspect a photo <strong class="tc-id"></strong></label>
          <button type="button" class="tc-next">Next changed photo <span aria-hidden="true">→</span></button></div>
          <input id="tc-photo" type="range" aria-label="Select a test photo" min="1" max="${rows.length}" step="1" value="1">
          <p class="tc-readout" aria-live="polite" aria-atomic="true"></p>
        </div>
      </div>
      <details class="tc-method"><summary>How this field is calculated</summary><p>Each mark is one held-out APTOS photograph. Its position stays fixed. The score is EfficientNet-B0’s mean predicted probability of diabetic retinopathy across three training runs. The guided example flags a photo at a score of 50% or higher. Each background edit uses the strongest setting in the study. This activity applies your chosen cutoff to the stored scores. <a href="${source}">Recorded predictions ↗</a></p></details></details>`;
    const find = selector => host.querySelector(selector);
    const training = find('.tc-training select');
    const cutoff = find('#tc-cutoff');
    const photo = find('#tc-photo');
    const groups = find('.tc-groups');
    const tally = find('.tc-tally');
    const indicators = new Array(rows.length);
    const editButtons = [...host.querySelectorAll('[data-edit]')];
    let changed = [];
    let states = [];
    let selectedIndicator;
    let originalColumn, editedColumn;
    const titleCase = name => name[0].toUpperCase() + name.slice(1);
    const dots = find('.tc-story-dots');
    const storyColumns = 31;
    dots.setAttribute('viewBox', '0 0 ' + storyColumns * 10 + ' ' + Math.ceil(sameCase[0].length / storyColumns) * 10);
    const storyMarks = sameCase[0].map((_, position) => {
      const dot = makeSvg('circle', {
        cx: (position % storyColumns) * 10 + 5,
        cy: Math.floor(position / storyColumns) * 10 + 5,
        r: 2
      });
      dots.append(dot);
      return dot;
    });
    function showStory() {
      const before = indexOf.get(story.training + 'Original');
      const after = indexOf.get(story.training + (story.noise ? 'Noise' : 'Original'));
      let beforeCount = 0, afterCount = 0;
      sameCase[0].forEach((id, index) => {
        if (rows[id][before] >= 0.5) beforeCount++;
        const alarm = rows[id][after] >= 0.5;
        if (alarm) afterCount++;
        storyMarks[index].classList.toggle('is-alarm', alarm);
        storyMarks[index].setAttribute('r', alarm ? '3.55' : '1.85');
      });
      find('.tc-story-total').textContent = afterCount;
      find('.tc-story-unit').textContent = afterCount === 1 ? 'false alarm' : 'false alarms';
      find('.tc-story-reading').textContent = story.noise
        ? 'Without speckles, the computer flagged ' + beforeCount + (beforeCount === 1 ? ' photo.' : ' photos.') + ' With speckles, it flagged ' + afterCount + '.'
        : 'The computer flagged ' + afterCount + ' of the original photos as potentially showing disease.';
      find('.tc-dot-title').textContent = story.noise ? 'Speckled borders' : 'Original borders';
      find('.tc-noise').textContent = story.noise ? 'Remove the speckles' : 'Add speckles to the borders';
      const otherModel = find('.tc-other-model');
      otherModel.hidden = !story.discovered;
      otherModel.textContent = story.training === 'raw' ? 'Try training on cropped photos' : 'Return to the first model';
      if (story.training === 'clean') {
        find('.tc-story-reading').textContent += ' This model learned from cropped photos.';
      }
      state = { ...defaults(), training: story.training, edit: story.noise ? 'noise' : 'original' };
      render(true);
    }
    function inspect(number, fromVisitor = true) {
      state.selected = number;
      if (fromVisitor) state.picked = true;
      if (selectedIndicator) selectedIndicator.removeAttribute('data-selected');
      selectedIndicator = indicators[number];
      selectedIndicator.setAttribute('data-selected', '');
      const row = rows[number];
      const label = row[0] ? 'DR present' : 'no DR';
      find('.tc-id').textContent = '#' + String(number + 1).padStart(3,'0');
      photo.value = number + 1;
      photo.setAttribute('aria-valuetext', 'Test photo ' + (number + 1) + ', labeled ' + label);
      const before = percent(row[originalColumn]), after = percent(row[editedColumn]);
      find('.tc-readout').textContent = state.edit === 'original'
        ? 'Labeled ' + label + ' · Original score ' + before + '. ' + (states[number] === 1 ? 'Flagged' : 'Unflagged') + ' at your cutoff.'
        : 'Labeled ' + label + ' · Score ' + before + ' → ' + after + '. ' + words[states[number]] + '.';
    }
    sameCase.forEach((indices, label) => {
      const side = document.createElement('div');
      side.className = 'tc-side';
      const heading = document.createElement('h4');
      heading.textContent = (label ? 'Labeled DR' : 'Labeled no DR') + ' · ' + indices.length;
      const field = makeSvg('svg',{viewBox:'0 0 ' + (cols*10) + ' ' + (Math.ceil(indices.length/cols)*10), 'aria-hidden':'true', focusable:'false'});
      indices.forEach((index, localIndex) => {
        const mark = makeSvg('path',{transform:'translate(' + ((localIndex%cols)*10+5) + ' ' + (Math.floor(localIndex/cols)*10+5) + ')'});
        indicators[index] = mark;
        field.append(mark);
      });
      field.addEventListener('click', event => {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(field.getScreenCTM().inverse());
        const x = Math.floor(point.x/10), y = Math.floor(point.y/10);
        const id = x >= 0 && x < cols && y >= 0 ? indices[x + cols*y] : undefined;
        if (id !== undefined) inspect(id);
      });
      side.append(heading, field);
      groups.append(side);
    });
    function render(simple = false) {
      originalColumn = indexOf.get(state.training + 'Original');
      editedColumn = indexOf.get(state.training + titleCase(state.edit));
      const threshold = state.cutoff / 100;
      let gained = 0, lost = 0, falseAlarms = 0, missed = 0;
      let originalFalseAlarms = 0, originalMissed = 0;
      changed = [];
      states = rows.map((row, i) => {
        const before = row[originalColumn] >= threshold, after = row[editedColumn] >= threshold;
        const kind = before === after ? (after ? 1 : 0) : (after ? 2 : 3);
        if (kind === 2) gained++;
        if (kind === 3) lost++;
        if (kind > 1) changed.push(i);
        if (after && row[0] === 0) falseAlarms++;
        if (!after && row[0] === 1) missed++;
        if (before && row[0] === 0) originalFalseAlarms++;
        if (!before && row[0] === 1) originalMissed++;
        const mark = indicators[i];
        if (mark.dataset.state !== classes[kind]) {
          mark.setAttribute('d', shapes[kind]);
          mark.setAttribute('class','tc-mark tc-' + classes[kind]);
          mark.dataset.state = classes[kind];
        }
        return kind;
      });
      training.value = state.training;
      cutoff.value = state.cutoff;
      cutoff.setAttribute('aria-valuetext', state.cutoff + ' percent');
      find('output').textContent = state.cutoff + '%';
      editButtons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.edit===state.edit)));
      const applied = state.edit !== 'original';
      tally.innerHTML = (applied ? '<strong>' + (gained+lost) + ' / ' + rows.length + '</strong> photos changed flags. ' + gained + ' gained a flag and ' + lost + ' lost one.' : '<strong>Original frames</strong> Choose a background edit to see which flags change.') +
        '<span>' + falseAlarms + ' false alarms · ' + missed + ' labeled DR photos missed</span>' +
        (applied ? '<span>Before the edit, ' + originalFalseAlarms + ' false alarms · ' + originalMissed + ' missed.</span>' : '');
      find('.tc-next').disabled = !changed.length;
      inspect(!state.picked && changed.length ? changed[0] : state.selected, false);
      document.dispatchEvent(new CustomEvent('trial:cohortchange', {detail:{
        edit:state.edit, training:state.training, cutoff:state.cutoff, gained, lost, total:rows.length, falseAlarms, missed, applied,
        simple, discovered:story.discovered, healthyCount:sameCase[0].length, healthyBefore:originalFalseAlarms, healthyFlagged:falseAlarms
      }}));
    }
    editButtons.forEach(button => button.addEventListener('click', () => { state.edit=button.dataset.edit; render(); }));
    training.addEventListener('change', () => { state.training=training.value; render(); });
    cutoff.addEventListener('input', () => { state.cutoff=Number(cutoff.value); render(); });
    photo.addEventListener('input', () => inspect(Number(photo.value)-1));
    find('.tc-next').addEventListener('click', () => { if(changed.length) inspect(changed[(changed.indexOf(state.selected)+1)%changed.length]); });
    find('.tc-noise').addEventListener('click', () => {
      story.noise = !story.noise;
      story.discovered = true;
      showStory();
    });
    find('.tc-other-model').addEventListener('click', () => {
      story.training = story.training === 'raw' ? 'clean' : 'raw';
      showStory();
    });
    refresh = () => {
      find('.tc-deeper').open = false;
      find('.tc-method').open = false;
      showStory();
    };
    refresh();
  };
})();
