/* A visual index. Each route groups studies that use the same imaging modality. */
(() => {
  'use strict';
  const root = document.getElementById('research-map');
  if (!root) return;

  const repo = 'https://github.com/skrakibulislamrahat/';
  const studies = [
    {
      label: 'Frame cropping', field: 'Retinal imaging', x: 24, y: 18,
      branch: 'M299 103C251 99 222 45 144 52',
      question: 'What does the border change?',
      value: '49.4%', measure: 'less response to background edits',
      result: 'Training EfficientNet-B0 on cropped images reduced its sensitivity to APTOS background edits. On Messidor-2, ROC-AUC fell from 0.6118 to 0.5722.',
      link: 'See the experiment', url: repo + 'Exposing_Dataset_Artifacts#results'
    },
    {
      label: 'Calibration', field: 'Retinal imaging', x: 73, y: 17,
      branch: 'M299 103C348 104 377 50 438 49',
      question: 'How far do 200 labels go?',
      value: '0.061', measure: 'expected calibration error',
      result: 'With 200 labeled Messidor-2 images, beta calibration reached an equal-mass ECE15 of 0.061. Temperature scaling reached 0.085 at the same sample size.',
      link: 'Read the paper', url: 'https://doi.org/10.1007/s44163-026-02520-5'
    },
    {
      label: 'Retinal ontology', field: 'Retinal imaging', x: 26, y: 49,
      branch: 'M299 103C243 89 235 146 156 142',
      question: 'Can a finding be traced to its image?',
      value: '15 / 15', measure: 'queries agreed across exports',
      result: 'I encoded four findings for each of four IDRiD images. The OWL and Turtle exports returned the same answers to all 15 SPARQL queries.',
      link: 'Inspect the queries', url: repo + 'retinal-knowledge-engineering/blob/main/validation/Retinal_Validation.md'
    },
    {
      label: 'Compact models', field: 'Retinal imaging', x: 74, y: 47,
      branch: 'M299 103C353 88 376 145 444 136',
      question: 'How close are three compact models?',
      value: '0.9847', measure: 'MobileNetV2 mean AUROC',
      result: 'Across five internal folds, MobileNetV2 had the highest mean AUROC. None of the three pairwise McNemar tests reached statistical significance.',
      link: 'Compare the models', url: repo + 'Lightweight_DR_Detection_Models/blob/main/RESULTS.md'
    },
    {
      label: 'Label transfer', field: 'Chest X-ray', x: 23, y: 79,
      branch: 'M300 244C243 263 214 209 138 229',
      question: 'Does a pneumonia label travel?',
      value: '0.690', measure: 'cross-dataset AUROC',
      result: 'A model trained on Kaggle pneumonia and evaluated on CheXpert pneumonia scored 0.690 AUROC. Balanced accuracy on that transfer was 0.574.',
      link: 'See the transfer results', url: repo + 'semantic-shift-chest-xray/blob/main/RESULTS.md'
    },
    {
      label: 'Threshold transfer', field: 'Chest X-ray', x: 72, y: 81,
      branch: 'M300 244C349 227 367 214 432 235',
      question: 'How many X-rays cross the threshold?',
      value: '960 vs 348', measure: 'images flagged per 1,000',
      result: 'On the same CheXpert lung-opacity benchmark, a threshold learned on Kaggle flagged 960 images per 1,000. An RSNA threshold flagged 348.',
      link: 'Read the paper', url: 'https://doi.org/10.7759/cureus.119832'
    }
  ];

  // Sample an abstract relief surface, then trace its levels with marching squares.
  // The contours are a schematic backdrop. Study positions carry no numeric value.
  function terrain() {
    const width = 600, height = 290, step = 8;
    const rows = Math.ceil(height / step) + 1;
    const columns = Math.ceil(width / step) + 1;
    const relief = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: columns }, (_, col) => {
        const x = col * step, y = row * step;
        const ridge = 114 + 47 * Math.sin(x / 94) + 14 * Math.cos(x / 46);
        const basin = ((x - 350) / 210) ** 2 + ((y - ridge) / 75) ** 2;
        const hill = ((x - 55) / 110) ** 2 + ((y - 263) / 80) ** 2;
        return .96 * Math.exp(-basin) + .64 * Math.exp(-hill)
          + .1 * Math.sin(x / 90 - y / 46) + .16 * Math.cos(x / 185 + y / 110);
      })
    );
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0]];
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const paths = [];
    for (let level = 0; level < 19; level++) {
      const iso = -.19 + level * .075;
      let d = '';
      for (let row = 0; row < rows - 1; row++) {
        for (let col = 0; col < columns - 1; col++) {
          const values = [relief[row][col], relief[row][col+1], relief[row+1][col+1], relief[row+1][col]];
          const crosses = [];
          for (const [a, b] of edges) {
            if ((values[a] > iso) === (values[b] > iso)) continue;
            const k = (iso - values[a]) / (values[b] - values[a]);
            const x = (col + corners[a][0] + k * (corners[b][0] - corners[a][0])) * step;
            const y = (row + corners[a][1] + k * (corners[b][1] - corners[a][1])) * step;
            crosses.push(x.toFixed(1) + ' ' + y.toFixed(1));
          }
          for (let j = 0; j + 1 < crosses.length; j += 2) d += 'M' + crosses[j] + 'L' + crosses[j+1];
        }
      }
      paths.push('<path class="' + (level % 4 === 0 ? 'rm-index-contour' : '') + '" d="' + d + '"/>');
    }
    return paths.join('');
  }

  const kind = study => study.field === 'Retinal imaging' ? 'retina' : 'chest';
  root.innerHTML = `
    <div class="rm-plate">
      <div class="rm-key" aria-label="Studies are grouped by imaging modality">
        <span><i class="rm-key-retina" aria-hidden="true"></i>Retinal imaging</span>
        <span><i class="rm-key-chest" aria-hidden="true"></i>Chest X-ray</span>
      </div>
      <div class="rm-field">
        <svg class="rm-geography" viewBox="0 0 600 290" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="rm-contour-ink" x1="0" y1="0" x2="1" y2=".8" gradientUnits="objectBoundingBox">
              <stop stop-color="#e1a58d"/><stop offset=".47" stop-color="#bd8d85"/><stop offset="1" stop-color="#a78ba5"/>
            </linearGradient>
          </defs>
          <g class="rm-contours">${terrain()}</g>
          <g class="rm-routes">${studies.map(study => '<path class="rm-' + kind(study) + '" d="' + study.branch + '" pathLength="100"/>').join('')}</g>
          <path class="rm-junction rm-retina" d="M294 103h10m-5-5v10"/>
          <path class="rm-junction rm-chest" d="M295 244h10m-5-5v10"/>
          <path class="rm-pulse" pathLength="100"/>
        </svg>
        <div class="rm-stations" role="radiogroup" aria-label="Choose a study to inspect its result" aria-describedby="rm-guide">
          ${studies.map((study, i) => `
            <button type="button" role="radio" aria-checked="false" tabindex="-1"
              aria-controls="rm-evidence" aria-label="${study.label}, ${study.field}"
              class="rm-station rm-${kind(study)}" style="--x:${study.x}%;--y:${study.y}%">
              <i class="rm-pin" aria-hidden="true"></i><span>${study.label}</span>
            </button>`).join('')}
        </div>
      </div>
      <div class="rm-caption" id="rm-guide">Select a study to see its result.<span class="rm-keyboard-tip">Use the arrow keys to move.</span></div>
    </div>
    <div class="rm-evidence" id="rm-evidence" aria-live="polite" aria-atomic="true">
      <div class="rm-location"></div>
      <h3></h3>
      <p class="rm-measure"><strong></strong><span></span></p>
      <p class="rm-result"></p>
      <a class="rm-source"><span></span><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 13 12 4M4 4h8v8"/></svg></a>
    </div>`;

  const field = root.querySelector('.rm-field');
  const buttons = [...field.querySelectorAll('.rm-station')];
  const paths = [...field.querySelectorAll('.rm-routes path')];
  const pulse = field.querySelector('.rm-pulse');
  const panel = root.querySelector('.rm-evidence');
  const source = panel.querySelector('.rm-source');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = -1;
  let trace;

  function stopTrace() {
    trace?.cancel();
    trace = undefined;
  }

  function select(index) {
    if (index === selected) return;
    const isFirst = selected === -1;
    selected = index;
    const study = studies[index];
    buttons.forEach((button, i) => {
      button.tabIndex = i === index ? 0 : -1;
      button.setAttribute('aria-checked', String(i === index));
      paths[i].classList.toggle('rm-current', i === index);
    });
    panel.querySelector('.rm-location').textContent = study.field + ' / ' + study.label;
    panel.querySelector('h3').textContent = study.question;
    panel.querySelector('.rm-measure strong').textContent = study.value;
    panel.querySelector('.rm-measure span').textContent = study.measure;
    panel.querySelector('.rm-result').textContent = study.result;
    source.querySelector('span').textContent = study.link;
    source.href = study.url;

    stopTrace();
    if (!isFirst && root.ownerDocument.documentElement.dataset.motion === 'on' && !reduced.matches && pulse.animate) {
      pulse.setAttribute('d', study.branch);
      trace = pulse.animate([
        {strokeDashoffset: 100, opacity: 0},
        {strokeDashoffset: 80, opacity: 1, offset: .15},
        {strokeDashoffset: -5, opacity: 0}
      ], {duration: 680, easing: 'ease-out'});
    }
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', event => {
      const offsets = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2};
      let next;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else if (Object.hasOwn(offsets, event.key)) next = (index + offsets[event.key] + buttons.length) % buttons.length;
      else return;
      event.preventDefault();
      select(next);
      buttons[next].focus({preventScroll:true});
    });
  });
  document.addEventListener('portfolio:motionchange', stopTrace);
  reduced.addEventListener('change', stopTrace);
  select(0);
})();
