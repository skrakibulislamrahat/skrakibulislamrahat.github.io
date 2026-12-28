/* Four navigable illustrations of questions from Rahat's research. */
(() => {
  'use strict';
  const root = document.getElementById('research-map');
  if (!root) return;

  const topics = [
    { label: 'Image artifacts', form: 'field', question: 'Does the border change the prediction?',
      detail: 'I edited the background while keeping the visible retina fixed, then tested the models on a second dataset.',
      source: 'Read the cropping experiment', url: 'https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts#results' },
    { label: 'Dataset shift', form: 'shift', question: 'Does the same label mean the same thing?',
      detail: 'I compared pneumonia and lung-opacity tasks across Kaggle, RSNA, and CheXpert to track changes in high-confidence errors.',
      source: 'Explore the transfer results', url: 'https://github.com/skrakibulislamrahat/semantic-shift-chest-xray/blob/main/RESULTS.md' },
    { label: 'Calibration', form: 'confidence', question: 'Can a model trust its own confidence?',
      detail: 'I tested how retinal classifier probabilities transfer to Messidor-2 and how much a small labeled sample can recalibrate them.',
      source: 'Read the calibration paper', url: 'https://doi.org/10.1007/s44163-026-02520-5' },
    { label: 'Knowledge graphs', form: 'graph', question: 'What evidence supports a retinal finding?',
      detail: 'My ontology connects images, findings and assessments. I checked it with 15 questions over four IDRiD images.',
      source: 'Explore the ontology queries', url: 'https://github.com/skrakibulislamrahat/retinal-knowledge-engineering/blob/main/validation/Retinal_Validation.md' }
  ];

  root.innerHTML = `
    <div class="rm-stage">
      <svg viewBox="0 0 400 222" role="img" tabindex="0" aria-label="Rotatable illustration of image artifacts" aria-describedby="rm-instructions">
        <defs>
          <radialGradient id="rm-halo"><stop stop-color="var(--rm-glow)" stop-opacity=".18"/><stop offset="1" stop-color="var(--rm-glow)" stop-opacity="0"/></radialGradient>
          <pattern id="rm-dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#c2dfca" opacity=".17"/></pattern>
        </defs>
        <rect width="400" height="222" fill="url(#rm-dots)"/>
        <ellipse cx="200" cy="110" rx="137" ry="111" fill="url(#rm-halo)"/>
        <g class="rm-register" aria-hidden="true">
          <path d="M12 24v-11h11 M377 13h11v11 M12 198v11h11 M377 209h11v-11"/>
          <path d="M32 110h26 M342 110h26 M200 14v6 M200 201v7"/>
          <circle cx="200" cy="110" r="89" stroke-dasharray="1 5"/>
        </g>
        <g class="rm-wires"></g><g class="rm-points"></g>
      </svg>
      <button type="button" class="rm-reset" aria-label="Reset map rotation" title="Reset map rotation">↺</button>
    </div>
    <div class="rm-guide"><span>Research theme illustration</span><span id="rm-instructions">Drag to rotate <span class="rm-key-tip">· Arrow keys</span></span></div>
    <div class="rm-topics" role="group" aria-label="Choose a research theme"></div>
    <div class="rm-detail" aria-live="polite" aria-atomic="true">
      <h3></h3><p></p><a></a>
    </div>`;

  const stage = root.querySelector('.rm-stage');
  const svg = stage.querySelector('svg');
  const wireLayer = svg.querySelector('.rm-wires');
  const pointLayer = svg.querySelector('.rm-points');
  const topicGroup = root.querySelector('.rm-topics');
  const detail = root.querySelector('.rm-detail');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const svgNS = 'http://www.w3.org/2000/svg';
  const restYaw = -.32;
  const restPitch = -.24;
  let paths = [], points = [], selected = -1;
  let yaw = restYaw, pitch = restPitch, spin = 0, lastTime = 0, phase = 0, frame = 0;
  let pointer = null, inView = false;

  function curve(steps, sample) {
    return Array.from({length: steps + 1}, (_, i) => sample(i / steps));
  }

  function addPath(vertices, kind, closed = false) {
    const el = document.createElementNS(svgNS, 'path');
    el.setAttribute('class', 'rm-wire rm-' + kind);
    wireLayer.append(el);
    paths.push({vertices, el, closed});
  }

  function addPoint(position, size, kind, trail = null) {
    const el = document.createElementNS(svgNS, 'circle');
    el.setAttribute('class', 'rm-point rm-' + kind);
    pointLayer.append(el);
    points.push({position, size, kind, el, trail});
  }

  // A stack of off-centre contours acts like a fingerprint of the retinal field.
  function field() {
    function surface(angle, lat) {
      const ring = Math.cos(lat);
      const scallop = 1 + .055 * Math.sin(3 * angle + 2 * lat) + .038 * Math.cos(5 * angle - lat);
      return [ring * Math.cos(angle) * scallop + .14 * Math.sin(lat), Math.sin(lat) * .88,
        ring * Math.sin(angle) * scallop * .93];
    }
    for (let i = 1; i < 25; i++) {
      const lat = -Math.PI / 2 + i * Math.PI / 25;
      addPath(curve(68, u => surface(tau * u, lat)), i === 13 ? 'bright' : i % 5 === 0 ? 'accent' : 'mesh', true);
    }
    for (let i = 0; i < 7; i++) {
      addPath(curve(38, u => surface(tau*i/7 + .38*Math.sin(u*Math.PI), (u-.5)*Math.PI)), 'faint');
    }
    const front = (x,y) => [x, y*.88, .96*Math.sqrt(Math.max(.02,1-x*x-y*y))];
    function fibre(start, bend, end, kind) {
      addPath(curve(23,t => {
        const s=1-t;
        return front(...start.map((v,i) => s*s*v + 2*s*t*bend[i] + t*t*end[i]));
      }),kind);
    }
    fibre([-.31,.04],[-.06,-.55],[.60,-.54],'fibre');
    fibre([-.31,.04],[.02,.60],[.71,.41],'fibre');
    fibre([-.08,-.30],[-.13,-.55],[-.03,-.76],'accent');
    fibre([.17,-.46],[.42,-.62],[.44,-.77],'accent');
    fibre([-.04,.30],[-.06,.55],[.09,.75],'accent');
    fibre([.24,.43],[.41,.66],[.60,.69],'accent');
    addPoint(front(-.31,.04),3.3,'light');
    addBeacon(u => surface(tau * u, .28));
  }

  // Displaced shells share the same coordinate system.
  function shift() {
    const shell = (side, a, v) => [
      side * .39 + .65 * Math.cos(v) * Math.cos(a),
      side * .11 + .93 * Math.sin(v),
      .61 * Math.cos(v) * Math.sin(a) + side * .17
    ];
    for (const side of [-1,1]) {
      for (let i=1; i<17; i++) {
        const lat = (i/17-.5)*Math.PI;
        addPath(curve(60, u => shell(side,u*tau,lat)), side<0 ? 'mesh' : 'second', true);
      }
      for (let i=0; i<5; i++) addPath(curve(34,u => shell(side,i*tau/5,(u-.5)*Math.PI)), 'faint');
      addBeacon(u => shell(side,u*tau,side*.15));
    }
  }

  // A ruled ribbon twists from a broad base toward a narrow confidence sweep.
  function confidence() {
    function ribbon(t, s) {
      const a = (t * 1.38 - .21) * tau;
      const r = .76 + s * .26 - .12 * Math.cos(t*tau);
      return [r*Math.cos(a), (t-.5)*1.65 + .13*s*Math.cos(a), .86*r*Math.sin(a)];
    }
    for (let i=0; i<=18; i++) {
      const s = i/9-1;
      addPath(curve(100,t => ribbon(t,s)), i===0 || i===18 ? 'bright' : i%5===0 ? 'accent' : 'mesh');
    }
    for (let i=0; i<=34; i++) addPath(curve(4,u => ribbon(i/34,u*2-1)), 'faint');
    addBeacon(u => ribbon(u,1), false);
  }

  // Each geodesic edge stays attached to its node as the network rotates.
  function graph() {
    const nodes = [[0,-1,0]];
    const count = 7;
    for (let level=0; level<3; level++) {
      const y = (level-1)*.54;
      const radius = Math.sqrt(1-y*y)*.95;
      for (let i=0; i<count; i++) {
        const a = tau*i/count + level*.43;
        nodes.push([radius*Math.cos(a),y,radius*Math.sin(a)]);
      }
    }
    const apex = nodes.push([0,1,0])-1;
    const id = (level,i) => 1+level*count+(i+count)%count;
    const edge = (i,j,style) => addPath([nodes[i],nodes[j]],style);
    for (let i=0; i<count; i++) {
      edge(0,id(0,i),'faint'); edge(id(2,i),apex,'faint');
      for (let level=0; level<3; level++) {
        edge(id(level,i),id(level,i+1),'mesh');
        if (level<2) {
          edge(id(level,i),id(level+1,i),'accent');
          edge(id(level,i),id(level+1,i-1),'faint');
        }
      }
    }
    nodes.forEach((node,i) => addPoint(node, i%5===0 ? 3.2 : 2, i%5===0 ? 'light' : 'node'));
    addPath([nodes[id(0,2)], nodes[id(1,2)], nodes[id(2,2)], nodes[apex]], 'bright');
  }

  function addBeacon(sample, closed = true) {
    const trail = closed ? sample : u => sample((1-Math.cos(tau*u))/2);
    addPoint(trail(.2), 2.6, 'light', trail);
  }

  function draw() {
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
    function project([x,y,z]) {
      const horizontal = x*cy+z*sy;
      const away = z*cy-x*sy;
      const depth = away*cp+y*sp;
      const zoom = 75/(1-depth*.09);
      return [200+horizontal*zoom,110+(y*cp-away*sp)*zoom,depth];
    }
    for (const path of paths) {
      const coords = path.vertices.map(project);
      const segments = coords.map(([x,y]) => x.toFixed(1)+','+y.toFixed(1));
      path.el.setAttribute('d','M'+segments.join('L')+(path.closed?'Z':''));
    }
    for (const point of points) {
      const [x,y,z] = project(point.trail ? point.trail((phase+.2)%1) : point.position);
      point.el.setAttribute('cx',x.toFixed(2)); point.el.setAttribute('cy',y.toFixed(2));
      point.el.setAttribute('r',(point.size*(.9+z*.2)).toFixed(2));
      point.el.setAttribute('opacity',(.76+z*.2).toFixed(2));
    }
  }

  const mayMove = () => !reduce.matches && document.documentElement.dataset.motion !== 'off';
  const visible = () => inView && !document.hidden && !root.closest('[hidden]');
  function tick(now) {
    frame=0;
    if (!visible() || !mayMove()) return;
    const elapsed=now-lastTime;
    if (elapsed>=32) {
      const dt = Math.min(elapsed/1000,.08);
      if (!pointer) {
        yaw += (.095+spin)*dt;
        spin *= Math.exp(-3.8*dt);
      }
      phase=(phase+dt*.09)%1;
      lastTime=now; draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame=0; lastTime=performance.now();
    if (visible() && mayMove()) frame=requestAnimationFrame(tick);
    else { spin=0; if (!visible()) pointer=null; }
  }

  const builders = {field, shift, confidence, graph};
  function select(index) {
    if (index===selected) return;
    selected=index;
    const topic=topics[index];
    root.dataset.form=topic.form;
    wireLayer.replaceChildren(); pointLayer.replaceChildren();
    paths=[]; points=[]; spin=0;
    builders[topic.form]();
    svg.setAttribute('aria-label','Rotatable illustration of '+topic.label.toLowerCase());
    topicGroup.querySelectorAll('button').forEach((button,i) => button.setAttribute('aria-pressed',String(i===index)));
    detail.querySelector('h3').textContent=topic.question;
    detail.querySelector('p').textContent=topic.detail;
    const source=detail.querySelector('a');
    source.textContent=topic.source+' ↗'; source.href=topic.url;
    draw();
  }

  topics.forEach((topic,i) => {
    const button=document.createElement('button');
    button.type='button'; button.textContent=topic.label;
    button.addEventListener('click',() => select(i));
    topicGroup.append(button);
  });
  function rotate(dx,dy) {
    yaw+=dx; pitch=Math.max(-1.2,Math.min(1.2,pitch+dy)); draw();
  }
  function reset() { yaw=restYaw; pitch=restPitch; spin=0; draw(); }
  root.querySelector('.rm-reset').addEventListener('click',reset);
  svg.addEventListener('keydown',event => {
    const keys={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]};
    if (event.key==='Home') { event.preventDefault(); reset(); }
    else if (keys[event.key]) { event.preventDefault(); spin=0; rotate(...keys[event.key]); }
  });
  svg.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,dragging:false};
    spin=0;
  });
  svg.addEventListener('pointermove',event => {
    if (!pointer || pointer.id!==event.pointerId) return;
    const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
    if (!pointer.dragging) {
      if (Math.hypot(dx,dy)<3) return;
      if (event.pointerType==='touch' && Math.abs(dy)>Math.abs(dx)*1.2) { pointer=null; return; }
      pointer.dragging=true; svg.setPointerCapture(event.pointerId);
    }
    rotate(dx*.012,-dy*.009);
    const dt=Math.max(10,event.timeStamp-pointer.time);
    spin=Math.max(-3,Math.min(3,dx*8/dt));
    pointer.x=event.clientX; pointer.y=event.clientY; pointer.time=event.timeStamp;
  });
  function release(event) {
    if (!pointer || pointer.id!==event.pointerId) return;
    if (event.type==='pointercancel' || event.timeStamp-pointer.time>110) spin=0;
    pointer=null;
  }
  svg.addEventListener('pointerup',release);
  svg.addEventListener('pointercancel',release);
  svg.addEventListener('lostpointercapture',release);
  svg.addEventListener('pointerleave',event => { if (pointer && !pointer.dragging) release(event); });
  const observer=new IntersectionObserver(entries => { inView=entries[0].isIntersecting; sync(); });
  observer.observe(stage);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
  reduce.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  select(0);
})(); 
