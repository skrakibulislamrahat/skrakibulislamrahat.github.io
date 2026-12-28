(() => {
  const root = document.getElementById("model-evidence");
  if (!root) return;

  // Each pair is [trained on original images, trained on cropped images].
  // The two metrics come from the linked common-input and external-test CSVs.
  const models = {
    efficientnet: {
      name: "EfficientNet-B0",
      finding: "Cropping reduced background sensitivity by 49.4%. External ROC-AUC fell in all three runs.",
      runs: [
        { seed: 13, sensitivity: [0.12585450048318703, 0.04546173053420129], auc: [0.629561552642221, 0.5863998409433036] },
        { seed: 42, sensitivity: [0.1855230098697633, 0.09198161292570939], auc: [0.6271513567833759, 0.5643043501194953] },
        { seed: 77, sensitivity: [0.1316534665104059, 0.0868781921285339], auc: [0.5786336542870243, 0.5657576360063244] }
      ]
    },
    resnet: {
      name: "ResNet-18",
      finding: "External ROC-AUC rose in two runs. The decline in the third brought the mean down from 0.6347 to 0.6305.",
      runs: [
        { seed: 13, sensitivity: [0.015915813983538, 0.019609740139032463], auc: [0.6398569571750665, 0.6450776956796359] },
        { seed: 42, sensitivity: [0.019098889406805267, 0.0208481529600406], auc: [0.6642328016565702, 0.6213449758507031] },
        { seed: 77, sensitivity: [0.03315947025685159, 0.020728946470634137], auc: [0.5999568545185763, 0.6251198673445512] }
      ]
    }
  };
  const metrics = [
    { key: "sensitivity", name: "Background sensitivity", sample: "APTOS · 550 images", domain: [0, 0.20] },
    { key: "auc", name: "External ROC-AUC", sample: "Messidor-2 · 1,744 images", domain: [0.55, 0.67] }
  ];
  const source = "https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts/blob/main/analysis/tables/";
  let selectedSeed = null;
  root.innerHTML = `
    <section class="me-panel" aria-labelledby="me-title">
      <div class="me-toolbar">
        <h3 id="me-title">Across the test sets</h3>
        <fieldset class="me-models">
          <legend class="me-sr">Choose a model architecture</legend>
          ${Object.entries(models).map(([key, model], index) => `<label><input type="radio" name="me-model" value="${key}" ${index === 0 ? "checked" : ""}><span>${model.name}</span></label>`).join("")}
        </fieldset>
      </div>
      <p class="me-legend">Compare training on original and cropped images. Each line follows one seed. Values below show the three-run mean.</p>
      <div class="me-plots"></div>
      <p class="me-finding"></p>
      <details class="me-details">
        <summary>Inspect the three runs</summary>
        <p class="me-method">Background sensitivity is the mean absolute change in the model’s retinopathy score after the strongest gray, noise and ring edits to the same original APTOS images. External ROC-AUC measures how well the model ranks eyes with retinopathy above those without on processed Messidor-2.</p>
        <p class="me-table-help">Select a seed to follow its line in both plots.</p>
        <table>
          <caption class="me-sr"></caption>
          <thead>
            <tr><th scope="col" rowspan="2">Seed</th><th scope="colgroup" colspan="2">Sensitivity</th><th scope="colgroup" colspan="2">External ROC-AUC</th></tr>
            <tr><th scope="col">Original</th><th scope="col">Cropped</th><th scope="col">Original</th><th scope="col">Cropped</th></tr>
          </thead>
          <tbody></tbody>
        </table>
        <div class="me-sources"><span>Source data</span>
          <a href="${source}artifact_sensitivity_common_raw_model_level.csv">Sensitivity CSV</a>
          <a href="${source}external_raw_clean_training_effect.csv">ROC-AUC CSV</a>
        </div>
      </details>
      <p class="me-sr" role="status"></p>
    </section>`;

  function drawMetric(metric, runs) {
    const pairs = runs.map(run => run[metric.key]);
    const mean = [0, 1].map(i => pairs.reduce((sum, pair) => sum + pair[i], 0) / pairs.length);
    const [min, max] = metric.domain;
    const y = value => (8 + 52 * (max - value) / (max - min)).toFixed(2);
    const guides = [max, (max + min) / 2, min].map(value => `
      <line class="me-guide" x1="29" x2="270" y1="${y(value)}" y2="${y(value)}"/>
      <text x="23" y="${y(value)}" text-anchor="end" dy=".34em">${value.toFixed(2)}</text>`).join("");
    const paths = pairs.map(([original, cropped], index) => `<g class="me-run" data-seed="${runs[index].seed}">
      <path class="me-trace" d="M52,${y(original)} L247,${y(cropped)}"/>
      <circle class="me-dot me-original" cx="52" cy="${y(original)}" r="2.9"/>
      <circle class="me-dot me-cropped" cx="247" cy="${y(cropped)}" r="2.9"/></g>`).join("");
    return `<figure class="me-metric">
      <figcaption><strong>${metric.name}</strong><span>${metric.sample}</span></figcaption>
      <svg viewBox="0 0 280 69" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${guides}${paths}</svg>
      <dl class="me-means" aria-label="Mean over three training seeds">
        <div><dt>Original</dt><dd>${mean[0].toFixed(4)}</dd></div>
        <div><dt>Cropped</dt><dd>${mean[1].toFixed(4)}</dd></div>
      </dl>
    </figure>`;
  }

  function highlightRun() {
    root.querySelectorAll(".me-run").forEach(line => {
      line.classList.toggle("me-faded", selectedSeed !== null && line.dataset.seed !== selectedSeed);
    });
    root.querySelectorAll(".me-seed").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.seed === selectedSeed));
    });
  }

  function render(key) {
    const { name, runs, finding } = models[key];
    root.querySelector(".me-plots").innerHTML = metrics.map(metric => drawMetric(metric, runs)).join("");
    root.querySelector("caption").textContent = name + " results by seed and training image type";
    root.querySelector(".me-finding").textContent = finding;
    root.querySelector("tbody").innerHTML = runs.map(run => `<tr>
      <th scope="row"><button type="button" class="me-seed" data-seed="${run.seed}" aria-label="Highlight seed ${run.seed}" aria-pressed="false">${run.seed}</button></th>
      ${[...run.sensitivity, ...run.auc].map(value => `<td>${value.toFixed(4)}</td>`).join("")}
      </tr>`).join("");
    highlightRun();
  }

  root.querySelector("tbody").addEventListener("click", event => {
    const button = event.target.closest(".me-seed");
    if (!button) return;
    selectedSeed = selectedSeed === button.dataset.seed ? null : button.dataset.seed;
    highlightRun();
    root.querySelector('[role="status"]').textContent = selectedSeed ? "Highlighting seed " + selectedSeed + " in both plots." : "Showing all three seeds.";
  });
  root.querySelector(".me-details").addEventListener("toggle", event => {
    if (!event.target.open && selectedSeed !== null) {
      selectedSeed = null;
      highlightRun();
    }
  });
  root.querySelector(".me-models").addEventListener("change", event => {
    const key = event.target.value;
    render(key);
    root.querySelector('[role="status"]').textContent = "Showing results for " + models[key].name + ".";
  });
  render(root.querySelector("input:checked").value);
})();
