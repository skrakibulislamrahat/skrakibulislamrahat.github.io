(() => {
  'use strict';
  const data = window.SITE_DATA;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const link = (href, label) => `<a href="${esc(href)}">${esc(label)} <span aria-hidden="true">↗</span></a>`;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const canMove = () => !motion.matches && document.documentElement.dataset.motion !== 'off';
  let motionEnabled = canMove();
  function updateMotion() { motionEnabled = canMove(); }
  motion.addEventListener('change', updateMotion);
  document.addEventListener('portfolio:motionchange', updateMotion);
  const motionEase = 'cubic-bezier(.22,1,.36,1)';

  function setupAppearance() {
    const toggle = $('#appearance');
    const system = matchMedia('(prefers-color-scheme: dark)');
    let choice;
    try { choice = localStorage.getItem('rahat-appearance'); } catch {}
    function apply() {
      const dark = choice === 'dark' || (choice !== 'light' && system.matches);
      document.documentElement.dataset.appearance = dark ? 'dark' : 'light';
      toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      toggle.title = toggle.getAttribute('aria-label');
      $('meta[name="theme-color"]').content = dark ? '#0a1518' : '#f6f7f1';
    }
    toggle.addEventListener('click', () => {
      choice = document.documentElement.dataset.appearance === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('rahat-appearance', choice); } catch {}
      apply();
    });
    system.addEventListener('change', apply);
    apply();
  }

  function setupComparison() {
    const replay = $('#replay-crop');
    const overlay = $('.crop-overlay');
    const caption = $('#crop-window').nextElementSibling;
    let sweep;
    function reset() {
      if (sweep) sweep.cancel();
      sweep = undefined;
      caption.textContent = 'Cropped';
    }
    function syncPreference() {
      reset();
      replay.hidden = !canMove() || !overlay.animate;
    }
    replay.addEventListener('click', () => {
      reset();
      caption.textContent = 'Original → cropped';
      sweep = overlay.animate([
        { opacity: 1, clipPath: 'inset(0)' },
        { opacity: 1, clipPath: 'inset(0)', offset: .32 },
        { opacity: 1, clipPath: 'inset(0 0 0 100%)' }
      ], { duration: 1750, easing: 'ease-in-out' });
      sweep.onfinish = reset;
    });
    motion.addEventListener('change', syncPreference);
    document.addEventListener('portfolio:motionchange', syncPreference);
    document.addEventListener('portfolio:workbenchchange', reset);
    syncPreference();
  }


  // Keep one map instance so its selected theme and orientation survive a move.
  function setupWorkbench() {
    const map = $('#research-map');
    if (!map?.firstElementChild) return;
    const experiment = $('#experiment-view');
    const mapView = $('#map-view');
    const home = $('#atlas-home');
    const atlasSection = $('#atlas-section');
    const tabs = Array.from(document.querySelectorAll('.lab-tabs [role="tab"]'));
    function choose(showMap, focus = false) {
      const selected = showMap ? 1 : 0;
      experiment.hidden = showMap;
      mapView.hidden = !showMap;
      atlasSection.hidden = showMap;
      (showMap ? mapView : home).append(map);
      tabs.forEach((tab, index) => {
        tab.setAttribute('aria-selected', String(index === selected));
        tab.tabIndex = index === selected ? 0 : -1;
      });
      if (focus) tabs[selected].focus({preventScroll:true});
      document.dispatchEvent(new CustomEvent('portfolio:workbenchchange', {detail:{view:showMap ? 'map' : 'experiment'}}));
    }
    $('.lab-tabs').hidden = false;
    $('.map-nav').hidden = false;
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => {
        choose(index === 1);
        if (location.hash === '#research-map' && index === 0) history.replaceState(null, '', location.pathname + location.search + '#workbench');
      });
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        choose(event.key === 'End' || (event.key !== 'Home' && index === 0), true);
      });
    });
    function openMap() {
      choose(true);
      $('#workbench').scrollIntoView({block:'start'});
    }
    $('.map-nav').addEventListener('click', event => {
      event.preventDefault();
      if (location.hash !== '#research-map') history.pushState(null, '', '#research-map');
      openMap();
      tabs[1].focus({preventScroll:true});
    });
    window.addEventListener('hashchange', () => {
      if (location.hash === '#research-map') openMap();
      else if (location.hash === '#workbench') choose(false);
    });
    choose(location.hash === '#research-map');
    if (location.hash === '#research-map') requestAnimationFrame(openMap);
  }

  function studySketch(id) {
    if (id === 'artifacts') return `<div class="study-sketch sample-strip" aria-hidden="true"><img loading="lazy" src="assets/research/retina-original.jpg" alt=""><span>→</span><img loading="lazy" src="assets/research/retina-cropped.jpg" alt=""></div>`;
    const diagram = {
      semantic: '<span>Kaggle</span><i>↔</i><span>RSNA</span><i>↔</i><span>CheXpert</span>',
      calibration: '<span>Model score</span><i>→</i><span>Recalibration</span>',
      lightweight: '<span>EfficientNet</span><i>·</i><span>MobileNet</span><i>·</i><span>SqueezeNet</span>',
      knowledge: '<span>Image</span><i>―</i><span>Assessment</span><i>―</i><span>Finding</span>'
    };
    if (id === 'microbiology-analytics') return `<div class="study-sketch threshold-strip" aria-label="Flagged per 1,000 images: Kaggle threshold 960, RSNA threshold 348"><span>Kaggle</span><b style="--share:96%"></b><em>960</em><span>RSNA</span><b style="--share:34.8%"></b><em>348</em></div>`;
    return diagram[id] ? `<div class="study-sketch topic-flow" aria-hidden="true">${diagram[id]}</div>` : '';
  }

  function renderProjects() {
    $('#projects').innerHTML = data.projects.map(project => {
      const evidence = panels.some(panel => panel.id === project.id)
        ? `<button type="button" data-open-study="${esc(project.id)}">See results ↓</button>` : '';
      return `<article class="project" id="project-${esc(project.id)}">
        <div class="project-top"><span class="project-category">${esc(project.category)}</span><span class="project-status">${esc(project.status)}</span></div>
        ${studySketch(project.id)}<h3>${esc(project.title)}</h3><p>${esc(project.summary)}</p>
        <div class="topic-tags">${project.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div>
        <div class="project-footer">${link(project.repo,'Code')}${link(project.details,'Study details')}${evidence}</div>
      </article>`;
    }).join('');
    $$('[data-open-study]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.openStudy;
      selectStudy(id);
      $('#evidence').scrollIntoView();
      $(`#tab-${id}`).focus({ preventScroll:true });
    }));
  }
  function bar(label,value,clean=false){return `<div class="chart-row ${clean?'clean':''}"><span>${label}</span><div class="bar-track"><div class="bar-fill" style="--value:${value*100}%"></div></div><b>${value.toFixed(4)}</b></div>`;}
  const panels = [
    {id:'artifacts',kicker:'APTOS → PROCESSED MESSIDOR-2',title:'Less background sensitivity. Still no external gain.',body:'CLEAN training reduced EfficientNet-B0’s measured background sensitivity, but its mean external ROC-AUC decreased. Robustness to a nuisance and cross-dataset discrimination are different properties.',stat:'12 training runs',statLabel:'2 architectures × 2 training regimes × 3 seeds',visual:`<div class="chart-box"><div class="chart-top"><strong>EXTERNAL ROC-AUC</strong><span>3-SEED MEANS</span></div><div class="bar-legend"><span>RAW training</span><span>CLEAN training</span></div><div class="bar-group"><span>ResNet-18</span>${bar('RAW',.6347)}${bar('CLEAN',.6305,true)}</div><div class="bar-group"><span>EfficientNet-B0</span>${bar('RAW',.6118)}${bar('CLEAN',.5722,true)}</div><div class="chart-axis"><span>0</span><span>0.5</span><span>1.0</span></div><p class="chart-caption">ROC-AUC scale: 0–1. All models evaluated on the same processed Messidor-2 representation. CLEAN − RAW: −0.0042 (ResNet-18), −0.0396 (EfficientNet-B0).</p></div><div class="range-chips"><div><strong>0.9963–0.9992</strong><span>Internal AUC · 12 variants</span></div><div><strong>0.5643–0.6642</strong><span>External AUC · 12 variants</span></div></div>`},
    {id:'semantic',kicker:'KAGGLE · RSNA · CHEXPERT',title:'Similar labels can hide very different tasks.',body:'Cross-dataset transport changes both calibration and high-confidence error. The source and target prediction tasks need to be examined explicitly.',stat:'5 seeds',statLabel:'DenseNet-121 · multiple source–target tasks',visual:`<div class="transfer-cases"><div class="transfer-case"><p>Kaggle Pneumonia → RSNA Lung Opacity</p><div><div><strong>0.476</strong><span>Calibration error (ECE)</span></div><div><strong>0.337</strong><span>HCER at 0.90</span></div></div></div><div class="transfer-case good"><p>CheXpert Lung Opacity → Consolidation</p><div><div><strong>0.927</strong><span>AUROC</span></div><div><strong>0.009</strong><span>HCER at 0.90</span></div></div></div></div><p class="chart-caption">Selected task pairs, not an overall study average. HCER describes the reported high-confidence error rate at the 0.90 threshold.</p><button type="button" class="figure-expand" data-figure="semantic">Compare reported high-confidence errors <span aria-hidden="true">↗</span></button>`},
    {id:'calibration',kicker:'FINALIZED CALIBRATION AUDIT · SEED 0',title:'Every probability needs a reliability check.',body:'The saved evaluation record reports calibration error alongside discrimination. These source and external snapshots have different calibration states; they are not a matched before-and-after comparison.',stat:'15 bins',statLabel:'Expected calibration error · lower is better',visual:`<div class="calibration-pair"><div class="calibration-row"><p>APTOS TEST / CALIBRATED · N = 733</p><div class="calibration-values snapshot-values"><div><strong>0.0266</strong><span>ECE-15</span></div><div><strong>0.0565</strong><span>Brier score</span></div></div></div><div class="calibration-row"><p>MESSIDOR-2 / UNCALIBRATED · N = 1,058</p><div class="calibration-values snapshot-values"><div><strong>0.2683</strong><span>ECE-15</span></div><div><strong>0.2902</strong><span>Brier score</span></div></div></div></div><p class="chart-caption">ResNet-18 CCR, seed 0. Values from the repository’s finalized metric files. The external reliability diagram uses predicted-class confidence.</p><button type="button" class="figure-expand" data-figure="calibration">Inspect the external reliability diagram <span aria-hidden="true">↗</span></button>`},
    {id:'lightweight',kicker:'APTOS 2019 · FIVE-FOLD EVALUATION',title:'A small ranking difference needs a statistical check.',body:'Compact CNNs are compared using out-of-fold predictions and paired McNemar tests. Close AUROC values alone do not establish a meaningful winner.',stat:'5 folds',statLabel:'Stratified evaluation · out-of-fold predictions',visual:`<div class="chart-box"><div class="chart-top"><strong>MODEL COMPARISON</strong><span>AUROC · MEAN ± SD</span></div>${[['EfficientNet-B0','0.9839','0.0054'],['MobileNetV2','0.9847','0.0048'],['SqueezeNet 1.0','0.9813','0.0069']].map(m=>`<div class="model-result"><div><p>${m[0]}</p><span>SD ± ${m[2]}</span></div><strong>${m[1]}</strong></div>`).join('')}<p class="chart-caption">No significant pairwise difference at α = 0.05 in the reported McNemar tests (p = 0.298, 0.164, 0.706).</p></div>`}
  ];
  function renderEvidence(){
    $('#evidencePanels').innerHTML=panels.map((p,i)=>`<article class="evidence-panel" id="panel-${p.id}" role="tabpanel" aria-labelledby="tab-${p.id}" tabindex="0" ${i?'hidden':''}><div class="evidence-copy"><span class="eyebrow">${p.kicker}</span><h3>${p.title}</h3><p>${p.body}</p><div class="study-stat"><strong>${p.stat}</strong><span>${p.statLabel}</span></div><div class="study-links">${link(data.projects[i].repo,'Repository')}${link(data.projects[i].details,'Methods & results')}</div></div><div class="evidence-visual">${p.visual}</div></article>`).join('');
    const tabs=$$('[data-study]');
    tabs.forEach((tab,index)=>{
      tab.addEventListener('click',()=>selectStudy(tab.dataset.study));
      tab.addEventListener('keydown',event=>{let n=index;if(event.key==='ArrowRight')n=(index+1)%tabs.length;else if(event.key==='ArrowLeft')n=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')n=0;else if(event.key==='End')n=tabs.length-1;else return;event.preventDefault();selectStudy(tabs[n].dataset.study);tabs[n].focus();});
    });
  }
  function selectStudy(id) {
    const next = $(`#panel-${id}`);
    if (!next || !next.hidden) return;
    $$('[data-study]').forEach(tab => {const selected=tab.dataset.study===id;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;});
    $('.evidence-panel').forEach(panel => panel.hidden = panel !== next);
    animateEvidence(next);
  }
  function animateEvidence(panel) {
    if (!motionEnabled) return;
    panel.querySelectorAll('.bar-fill').forEach((bar,index) => bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:850,delay:180+index*65,easing:motionEase,fill:'backwards'}));
  }
  function setupNavigation() {
    const toggle=$('.menu-toggle'),nav=$('#navigation'),desktop=matchMedia('(min-width:681px)');
    let animation;
    function setMenu(open, instant=false) {
      if(animation){animation.cancel();animation=null;}
      toggle.setAttribute('aria-expanded',String(open));toggle.querySelector('span').textContent=open?'−':'+';
      if(instant || !motionEnabled || desktop.matches){nav.classList.toggle('open',open);return;}
      if(open)nav.classList.add('open');
      const frames=open?[{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'translateY(0)'}]:[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-12px)'}];
      animation=nav.animate(frames,{duration:230,easing:motionEase});
      animation.onfinish=()=>{nav.classList.toggle('open',open);animation=null;};
    }
    toggle.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded')!=='true'));
    $$('#navigation a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
    $('.brand').addEventListener('click',()=>setMenu(false));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){setMenu(false);toggle.focus();}});
    document.addEventListener('click',e=>{if(!e.target.closest('.site-header')&&toggle.getAttribute('aria-expanded')==='true')setMenu(false);});
    desktop.addEventListener('change',()=>setMenu(false,true));
    if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){$$('#navigation a').forEach(a=>{if(a.hash===`#${e.target.id}`)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}});},{rootMargin:'-15% 0px -60% 0px',threshold:0});$$('main section[id]').forEach(section=>observer.observe(section));}
  }
  function setupFigures(){
    const figures={semantic:['assets/research/semantic_hcer_verified.svg','High-confidence errors after task transfer','Five reported source–target pairs, reproduced from semantic-shift-chest-xray/RESULTS.md. Lower HCER is better.'],calibration:['assets/research/calibration_seed0_verified.png','External reliability · Messidor-2 · seed 0','Original finalized figure: metrics_fixed/seed_0_messidor2_reliability_predconf_fixed.png. ResNet-18 CCR, uncalibrated, N = 1,058.']};
    const dialog=$('#figureDialog');let opener,closing=false;
    function closeFigure() {
      if(closing || !dialog.open)return;
      if(!motionEnabled){dialog.close();return;}
      closing=true;dialog.getAnimations().forEach(animation=>animation.cancel());
      const animation=dialog.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.96)'}],{duration:200,easing:'ease-in',fill:'forwards'});
      animation.onfinish=()=>{dialog.close();animation.cancel();closing=false;};
    }
    $$('[data-figure]').forEach(button=>button.addEventListener('click',()=>{
      opener=button;const [src,title,caption]=figures[button.dataset.figure];
      $('#dialogImage').src=src;$('#dialogImage').alt=title;$('#figureTitle').textContent=title;$('#dialogCaption').textContent=caption;
      dialog.showModal();if(motionEnabled)dialog.animate([{opacity:0,transform:'translateY(16px) scale(.95)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:360,easing:motionEase});
    }));
    $('#closeFigure').addEventListener('click',closeFigure);
    dialog.addEventListener('cancel',event=>{event.preventDefault();closeFigure();});
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeFigure();}});
    dialog.addEventListener('close',()=>{closing=false;if(opener)opener.focus({preventScroll:true});});
  }

  function renderPublications() {
    const labels = {'Journal Articles':'Journals', 'Conference Papers':'Conferences', 'Accepted Articles':'Accepted', 'Preprints':'Preprints'};
    const entries = Object.entries(data.publications).flatMap(([group, papers]) =>
      papers.map(paper => ({...paper, group})));
    const filters = ['All', ...Object.keys(data.publications).filter(group => data.publications[group].length)];
    const toolbar = $('#publicationFilters');
    const showMore = $('#showPublications');
    let current = 'All';
    let expanded = false;
    toolbar.innerHTML = filters.map(group => `<button type="button" data-filter="${esc(group)}">${esc(labels[group] || group)}</button>`).join('');
    function draw() {
      const matching = current === 'All' ? entries : entries.filter(p => p.group === current);
      const shown = expanded ? matching : matching.slice(0,5);
      $('#publicationList').innerHTML = shown.map(paper => {
        const destination = paper.links?.[0];
        const supplemental = destination?.label === 'Research materials';
        const title = destination && !supplemental ? `<a href="${esc(destination.url)}">${esc(paper.title)}</a>` : esc(paper.title);
        const status = ['Accepted Articles','Preprints'].includes(paper.group) ? `<span class="pub-status">${esc(labels[paper.group])}</span>` : '';
        const arrow = destination ? `<a class="publication-arrow" href="${esc(destination.url)}" aria-label="${esc(supplemental ? 'Research materials for ' : 'Read ')}${esc(paper.title)}">↗</a>` : '';
        const resources = supplemental ? ` · ${link(destination.url, 'Research materials')}` : '';
        return `<article class="publication-row"><span class="publication-year">${esc(paper.year)}</span><div>${status}<h3>${title}</h3><p>${esc(paper.venue)}${resources}</p></div>${arrow}</article>`;
      }).join('');
      $('#publicationCount').textContent = `${shown.length} of ${matching.length} entries`;
      showMore.hidden = matching.length <= 5;
      showMore.setAttribute('aria-expanded', String(expanded));
      showMore.textContent = expanded ? 'Show fewer ↑' : `View all ${matching.length} entries ↓`;
      toolbar.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === current)));
    }
    toolbar.addEventListener('click', event => {
      const button = event.target.closest('button[data-filter]');
      if (!button) return;
      current = button.dataset.filter;
      expanded = false;
      draw();
    });
    showMore.addEventListener('click', () => { expanded = !expanded; draw(); });
    draw();
  }

  function renderProfile() {
    $('#metrics').innerHTML = data.stats.map(stat => `<a href="${esc(stat.url)}"><strong>${esc(stat.value)}</strong><span>${esc(stat.label)}</span></a>`).join('') +
      `<small>As of ${esc(data.scholarMetrics.asOf)}</small>`;
    $('#education').innerHTML = data.education.map((item, i) => {
      const [school, dates] = item.meta.split(' · ');
      return `<article class="education-item"><span>${esc(dates)}</span><h3>${esc(item.title)}</h3><p>${esc(school)}</p>${i === 0 ? `<small>Advisor: ${esc(data.profile.advisor)}</small>` : ''}</article>`;
    }).join('');
    const reviews = data.service.reviews;
    $('#reviewSummary').innerHTML = `${esc(reviews.count)} · ${link(reviews.url, 'Web of Science')}`;
    $('#reviewJournals').innerHTML = reviews.items.map(journal => `<li>${esc(journal)}</li>`).join('');
    $('#reviewNote').textContent = reviews.note;
    $('#certifications').innerHTML = data.service.certifications.map(item => item.url ? link(item.url, item.label) : `<span>${esc(item.label)}</span>`).join('');
  }

  document.addEventListener('DOMContentLoaded', setupWorkbench, {once:true});
  setupAppearance();
  setupComparison();
  setupNavigation();
  if (!data) return;
  renderProjects();
  renderEvidence();
  renderPublications();
  renderProfile();
  setupFigures();

  const aliases = {'#thesis':'#research', '#trajectory':'#about', '#project-semantic-shift':'#project-semantic'};
  const anchor = aliases[location.hash] || location.hash;
  if (anchor && anchor !== '#research-map') requestAnimationFrame(() => document.getElementById(anchor.slice(1))?.scrollIntoView());
})();
