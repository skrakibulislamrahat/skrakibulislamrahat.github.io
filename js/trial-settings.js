(() => {
  'use strict';
  const html = document.documentElement;
  const color = document.getElementById('trial-theme');
  const motion = document.getElementById('trial-motion');
  const darkMedia = matchMedia('(prefers-color-scheme:dark)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  let appearance = get('rahat-appearance');
  let allowMotion = get('rahat-motion') !== 'off';
  function update() {
    const dark = appearance === 'dark' || (appearance !== 'light' && darkMedia.matches);
    const moves = !reduce.matches && allowMotion;
    html.dataset.appearance = dark ? 'dark' : 'light';
    html.dataset.motion = moves ? 'on' : 'off';
    color.textContent = dark ? 'Light' : 'Dark';
    color.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    motion.textContent = moves ? 'Motion on' : 'Motion off';
    motion.setAttribute('aria-pressed', String(moves));
    motion.disabled = reduce.matches;
    motion.title = reduce.matches ? 'Your device uses reduced motion' : 'Change animation preference';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#19151e' : '#f7f4eb';
  }
  color.addEventListener('click', () => { appearance = html.dataset.appearance === 'dark' ? 'light' : 'dark'; save('rahat-appearance', appearance); update(); });
  motion.addEventListener('click', () => { allowMotion = !allowMotion; save('rahat-motion', allowMotion ? 'on' : 'off'); update(); });
  window.addEventListener('storage', () => { appearance = get('rahat-appearance'); allowMotion = get('rahat-motion') !== 'off'; update(); });
  reduce.addEventListener('change', update);
  darkMedia.addEventListener('change', update);
  update();
})();
