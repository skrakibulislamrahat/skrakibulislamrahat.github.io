/* The editable canvas always contains source pixels and the applied edit only.
   Hover, the brush cursor, instructions and guides are separate DOM elements. */
(() => {
  'use strict';
  const instances = new WeakMap();
  const touchScopes = new WeakSet();
  // After a long canvas stroke, some touch browsers omit a subsequent native
  // click. Complete one confirmed tap using each control's normal click action.
  function enableTouchControls(scope) {
    if (touchScopes.has(scope)) return;
    touchScopes.add(scope);
    let press, touchFinished = -Infinity;
    const finishTouch = () => { press = undefined; touchFinished = performance.now(); };
    const moved = event => Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10;
    scope.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      touchFinished = -Infinity;
      const control = event.target.closest('button, summary');
      press = control && !control.disabled
        ? {control, id:event.pointerId, x:event.clientX, y:event.clientY} : undefined;
    }, true);
    scope.addEventListener('pointermove', event => {
      if (event.pointerId === press?.id && moved(event)) finishTouch();
    }, true);
    scope.addEventListener('pointercancel', event => {
      if (event.pointerId === press?.id) finishTouch();
    }, true);
    scope.addEventListener('pointerup', event => {
      if (event.pointerId !== press?.id) return;
      const {control} = press;
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const tapped = !control.disabled && !moved(event) && control.contains(hit);
      finishTouch();
      if (tapped) {
        control.focus({preventScroll:true});
        control.click();
      }
    }, true);
    scope.addEventListener('click', event => {
      const touchClick = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents;
      if (event.detail > 0 && touchClick && performance.now() - touchFinished < 900) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }
  const rootPath = path => /^(?:[a-z]+:|\/|\.\.?\/)/i.test(path) ? path : '../' + path;
  const brushIcons = {
    add:'<path d="m6 14 9-9 4 4-9 9-5 1 1-5ZM13.5 6.5l4 4"/>',
    erase:'<path d="m4.5 13.5 9-9 6 6-8.5 8.5H10l-5.5-5.5ZM8.5 9.5l6 6M11 19h9"/>',
    undo:'<path d="M9 5 4 10l5 5M5 10h8a6 6 0 0 1 0 12" transform="translate(0 -2)"/>'
  };
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + brushIcons[name] + '</svg>';
  function loadImage(path) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Brush photograph could not load'));
      image.src = rootPath(path);
    });
  }
  function readPixels(image) {
    const layer = document.createElement('canvas');
    layer.width = image.naturalWidth;
    layer.height = image.naturalHeight;
    const context = layer.getContext('2d', {willReadFrequently:true});
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, layer.width, layer.height);
  }

  window.mountBorderBrush = (host, options = {}) => {
    if (instances.has(host)) return instances.get(host);
    enableTouchControls(host.closest('#field-trial') || host);
    const experiment = options.data || window.BRUSH_TRIAL;
    host.classList.add('bb-widget');
    host.innerHTML = `
      <div class="bb-plate">
        <div class="bb-top"><span>Brush the dark corners</span><output class="bb-coverage" aria-label="Speckled border patches">0 patches</output></div>
        <div class="bb-stage">
          <div class="bb-paper">
            <canvas class="bb-canvas" tabindex="0" role="group" aria-label="Paint or erase speckles on the dark border of this retinal photograph. Use arrow keys to move, Space to apply." aria-describedby="bb-help">Retinal photograph with an editable dark border.</canvas>
            <canvas class="bb-preview" aria-hidden="true"></canvas>
            <span class="bb-cursor" aria-hidden="true"></span>
            <span class="bb-start" aria-hidden="true"><i></i> Start here</span>
          </div>
        </div>
        <div class="bb-controls">
          <div class="bb-toolpair" role="group" aria-label="Brush tool">
            <button type="button" data-bb-mode="add" aria-pressed="true">${icon('add')}Add</button>
            <button type="button" data-bb-mode="erase" aria-pressed="false">${icon('erase')}Erase</button>
          </div>
          <button type="button" class="bb-undo" data-bb-action="undo" disabled>${icon('undo')}Undo</button>
        </div>
      </div>
      <p class="bb-hint" id="bb-help" role="status">Loading the eye photograph…</p>
      <details class="bb-details">
        <summary>More brush controls</summary>
        <div class="bb-shortcuts">
          <button type="button" data-bb-action="next">Paint one corner patch</button>
          <button type="button" data-bb-action="fill">Fill the border</button>
          <button type="button" data-bb-action="clear">Clear all</button>
          <p>On the photo, use arrow keys to move the brush and Space to apply it. Hold Shift and an arrow key to draw as you move.</p>
        </div>
      </details>`;
    const find = selector => host.querySelector(selector);
    const canvas = find('.bb-canvas'), paper = find('.bb-paper');
    const context = canvas.getContext('2d', {willReadFrequently:true, alpha:false});
    const previewCanvas = find('.bb-preview');
    const previewContext = previewCanvas.getContext('2d');
    const zonePreviews = [];
    let previewZone = 0;
    const signal = new AbortController();
    const listen = (element, name, fn) => element.addEventListener(name, fn, {signal:signal.signal});
    let mode = 'add', width = 0, height = 0, ready = false, dead = false;
    let base, surface, overlay, zoneMap, zonePixels;
    let zoneMask = 0, editedPatches = 0, editableCount = 0, painted = 0, dirty = false;
    let id = null, previous = null, frame = 0, action = 'initial';
    let keyPoint = {x:0,y:0}, stampIndex = 0;
    let savedStroke = false;
    const history = [];
    const addButtons = [...host.querySelectorAll('[data-bb-mode]')];
    const undo = find('[data-bb-action=undo]'), next = find('[data-bb-action=next]');
    const fill = find('[data-bb-action=fill]'), clear = find('[data-bb-action=clear]');
    const hint = find('.bb-hint'), coverage = find('.bb-coverage');
    const normalHint = () => mode === 'add' ? 'Drag or tap a dark corner to add speckles.' : 'Drag across speckles to erase them.';
    const message = text => { if (hint.textContent !== text) hint.textContent = text; };
    const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
    function getState() {
      const fraction = editableCount ? painted / editableCount : 0;
      return {coverage:fraction, percent:Math.round(100*fraction), paintedPixels:painted,
        editablePixels:editableCount, hasPaint:painted>0, complete:ready && painted===editableCount,
        source:action, zoneMask, editedPatches, ready};
    }
    function flush() {
      if (!ready || dead) return;
      if (dirty) { context.putImageData(surface,0,0); dirty=false; }
      updatePreview();
      const state=getState();
      host.dataset.painted=String(painted);
      host.dataset.editable=String(editableCount);
      host.dataset.coverage=String(state.percent);
      host.dataset.zoneMask=String(zoneMask);
      host.dataset.hasPaint=String(state.hasPaint);
      coverage.textContent=editedPatches+' of '+(zonePixels.length-1)+' patches';
      undo.disabled=!history.length;
      clear.disabled=!painted;
      fill.disabled=state.complete;
      next.disabled=mode==='add' ? state.complete : !painted;
      next.textContent=mode==='add' ? 'Paint one corner patch' : 'Erase one corner patch';
      options.onChange?.(state, canvas);
      host.dispatchEvent(new CustomEvent('trial:brushchange',{bubbles:true,detail:state}));
    }
    function schedule(source) {
      action=source;
      if (!frame) frame=requestAnimationFrame(()=>{frame=0;flush();});
    }
    function bookmark() {
      if (savedStroke) return;
      history.push(zoneMask);
      if(history.length>14) history.shift();
      savedStroke=true;
    }
    function setZone(zone, value) {
      if (!zone || !zonePixels[zone]?.length) return;
      const bit = 1 << (zone - 1);
      if (Boolean(zoneMask & bit) === Boolean(value)) return;
      zoneMask = value ? zoneMask | bit : zoneMask & ~bit;
      editedPatches += value ? 1 : -1;
      const source = value ? overlay : base;
      for (const pixel of zonePixels[zone]) {
        const index = pixel * 4;
        surface.data[index] = source[index];
        surface.data[index + 1] = source[index + 1];
        surface.data[index + 2] = source[index + 2];
      }
      painted += (value ? 1 : -1) * zonePixels[zone].length;
      dirty = true;
    }
    function applyAll(value) {
      for (let zone=1; zone<zonePixels.length; zone++) setZone(zone,value);
    }
    function reset() {
      if(!ready) return;
      applyAll(0);history.length=0;stampIndex=0;id=null;previous=null;savedStroke=false;
      setMode('add');moveCursor(width*.07,height*.085,false);paper.classList.remove('bb-cursor-visible');
      schedule('reset');
    }
    const api={getState, reset, getCanvas:()=>{if(dirty && ready){context.putImageData(surface,0,0);dirty=false;}return canvas;},
      destroy(){dead=true;cancelAnimationFrame(frame);signal.abort();instances.delete(host);host.replaceChildren();}};
    instances.set(host,api);

    function setMode(value) {
      mode=value;host.dataset.mode=value;
      addButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.bbMode===value)));
      next.disabled=mode==='add' ? painted===editableCount : !painted;
      next.textContent=mode==='add' ? 'Paint one corner patch' : 'Erase one corner patch';
      message(normalHint());
      if (ready) updatePreview();
    }
    addButtons.forEach(button => listen(button, 'click', () => {
      if (ready && mode !== button.dataset.bbMode) setMode(button.dataset.bbMode);
    }));
    function moveCursor(x,y,visible=true) {
      keyPoint={x:clamp(x,0,width-1),y:clamp(y,0,height-1)};
      paper.style.setProperty('--bb-x',(keyPoint.x+.5)/width*100+'%');
      paper.style.setProperty('--bb-y',(keyPoint.y+.5)/height*100+'%');
      if(visible) paper.classList.add('bb-cursor-visible');
      if (ready) updatePreview();
    }
    const radius = () => Math.max(4, width*.067);
    // A near miss along the rim snaps gently to the closest editable exterior.
    // A press well inside the orange eye remains inert.
    function nearest(x,y,limit) {
      x=clamp(Math.round(x),0,width-1);y=clamp(Math.round(y),0,height-1);
      if(zoneMap[y*width+x]) return {x,y};
      const step=Math.max(1,Math.round(width/150));
      for(let r=step;r<=limit;r+=step) {
        for(let k=0;k<16;k++) {
          const a=k*Math.PI/8,px=Math.round(x+r*Math.cos(a)),py=Math.round(y+r*Math.sin(a));
          if(px>=0&&px<width&&py>=0&&py<height&&zoneMap[py*width+px]) return {x:px,y:py};
        }
      }
      return null;
    }
    function updatePreview() {
      if (!paper.classList.contains('bb-cursor-visible')) return;
      const near = nearest(keyPoint.x, keyPoint.y, radius() * .8);
      const zone = near ? zoneMap[near.y * width + near.x] : 0;
      paper.dataset.protected = String(!zone);
      const canChange = zone && Boolean(zoneMask & (1 << (zone - 1))) !== (mode === 'add');
      const target = canChange ? zone : 0;
      if (target === previewZone) return;
      previewContext.clearRect(0, 0, width, height);
      previewZone = target;
      if (!target) return;
      if (!zonePreviews[target]) {
        const layer = previewContext.createImageData(width, height);
        for (const pixel of zonePixels[target]) {
          const x = pixel % width, y = Math.floor(pixel / width);
          const edge = !x || !y || x === width - 1 || y === height - 1 ||
            zoneMap[pixel - 1] !== target || zoneMap[pixel + 1] !== target ||
            zoneMap[pixel - width] !== target || zoneMap[pixel + width] !== target;
          layer.data.set([255, 219, 177, edge ? 132 : 24], pixel * 4);
        }
        zonePreviews[target] = layer;
      }
      previewContext.putImageData(zonePreviews[target], 0, 0);
    }
    function dab(x,y) {
      const value=mode==='add'?1:0, r=radius();
      const center=nearest(x,y,r*.8);
      if(!center) return false;
      const zone = zoneMap[center.y*width+center.x];
      const bit = 1 << (zone-1);
      if (Boolean(zoneMask & bit) !== Boolean(value)) {
        bookmark(); setZone(zone,value);
      }
      return true;
    }
    function line(from,to) {
      const dx=to.x-from.x,dy=to.y-from.y;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(2,radius()*.45)));
      let allowed=false;
      for(let j=1;j<=steps;j++) if(dab(from.x+dx*j/steps,from.y+dy*j/steps)) allowed=true;
      message(allowed ? normalHint() : 'The orange eye is protected. Try a dark corner.');
      if(dirty) schedule(mode==='add'?'brush':'erase');
    }
    function position(event) {
      const box=canvas.getBoundingClientRect();
      return {x:clamp((event.clientX-box.left)/box.width*width,0,width-1),
        y:clamp((event.clientY-box.top)/box.height*height,0,height-1)};
    }
    listen(canvas,'pointerdown',event=>{
      if(!ready || id!==null || event.button!==0) return;
      event.preventDefault();
      id=event.pointerId;canvas.setPointerCapture(id);
      const p=position(event);moveCursor(p.x,p.y);savedStroke=false;
      line(p,p);previous=p;
      canvas.focus({preventScroll:true});
    });
    listen(canvas,'pointermove',event=>{
      if(!ready || (id!==null && event.pointerId!==id)) return;
      const p=position(event);moveCursor(p.x,p.y);
      if (id===event.pointerId && previous) {
        line(previous,p);previous=p;
      }
    });
    function end(event) {
      if(id!==event.pointerId)return;
      if(event.type==='pointerup' && previous){const p=position(event);line(previous,p);}
      id=null;previous=null;savedStroke=false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if(event.pointerType!=='mouse')paper.classList.remove('bb-cursor-visible');
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>listen(canvas,name,end));
    listen(canvas,'pointerleave',()=>{if(id===null)paper.classList.remove('bb-cursor-visible');});
    listen(canvas,'focus',()=>{if(ready)moveCursor(keyPoint.x,keyPoint.y);});
    listen(canvas,'blur',()=>paper.classList.remove('bb-cursor-visible'));
    listen(canvas,'keydown',event=>{
      if(!ready)return;
      const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      const dir=dirs[event.key];
      if(!dir && event.key!==' ' && event.key!=='Enter') return;
      event.preventDefault();savedStroke=false;
      const before=keyPoint;
      if(dir) {const step=width*.035;moveCursor(before.x+dir[0]*step,before.y+dir[1]*step);}
      if(!dir || event.shiftKey) {line(before,keyPoint);if(dirty) schedule('keyboard');}
      savedStroke=false;
    });
    listen(undo,'click',()=>{
      if(!history.length)return;
      const old=history.pop();
      for (let zone=1; zone<zonePixels.length; zone++) setZone(zone, old & (1 << (zone-1)) ? 1 : 0);
      schedule('undo');message(normalHint());
    });
    listen(clear,'click',()=>{if(!ready || !painted)return;savedStroke=false;bookmark();applyAll(0);savedStroke=false;schedule('clear');});
    listen(fill,'click',()=>{if(!ready || painted===editableCount)return;savedStroke=false;bookmark();applyAll(1);savedStroke=false;schedule('fill');});
    listen(next,'click',()=>{
      if(!ready)return;
      savedStroke=false;
      const value=mode==='add'?1:0;
      for(let i=0;i<zonePixels.length-1;i++) {
        const z=1+(stampIndex+i)%(zonePixels.length-1);
        if(zonePixels[z]?.length && Boolean(zoneMask & (1<<(z-1)))!==Boolean(value)){
          bookmark();setZone(z,value);stampIndex=z;break;
        }
      }
      savedStroke=false;schedule('keyboard');
    });
    function initZones(labels) {
      zoneMap=new Uint8Array(width*height);zonePixels=[];
      for(let p=0;p<zoneMap.length;p++){
        const zone=labels.data[p*4];if(zone===0)continue;
        if(zone>20)throw new Error('Invalid brush zone');
        (zonePixels[zone]||=[]).push(p);zoneMap[p]=zone;editableCount++;
      }
    }
    async function start() {
      try {
        if (!experiment?.srcOriginal || !experiment.srcNoise || !experiment.srcZones) throw new Error('Missing study data');
        const paths=[experiment.srcOriginal,experiment.srcNoise,experiment.srcZones];
        const images=await Promise.all(paths.map(loadImage));if(dead)return;
        width=images[0].naturalWidth;height=images[0].naturalHeight;
        if(!width || !height || images.some(image=>image.naturalWidth!==width || image.naturalHeight!==height))throw new Error('Unregistered brush input');
        const first=readPixels(images[0]),edit=readPixels(images[1]);
        base=first.data;surface=context.createImageData(width,height);surface.data.set(base);
        overlay=edit.data;initZones(readPixels(images[2]));
        if(!editableCount)throw new Error('Empty paint mask');
        canvas.width=width;canvas.height=height;
        previewCanvas.width=width;previewCanvas.height=height;
        paper.style.aspectRatio=width+' / '+height;
        keyPoint={x:Math.round(width*.07),y:Math.round(height*.085)};
        paper.style.setProperty('--bb-size','9%');
        paper.style.setProperty('--bb-x','7%');paper.style.setProperty('--bb-y','8.5%');
        ready=true;dirty=true;host.dataset.ready='true';host.dataset.mode='add';
        host.dataset.zoneCount=String(zonePixels.length-1);
        for(const button of addButtons)button.disabled=false;
        message(normalHint());flush();
      } catch {
        if(dead)return;
        host.dataset.ready='error';message('The photo could not load. Reload the page to try the brush.');
      }
    }
    [...addButtons,undo,next,fill,clear].forEach(button=>button.disabled=true);
    start();
    return api;
  };
})();
