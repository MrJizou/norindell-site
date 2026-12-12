// Küçük ekran menüsü
const menu = document.querySelector('.menu');
const nav = document.querySelector('nav');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

// Kaydırınca beliren bölümler ve kartlarda fareyi izleyen ışık
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const still = motion.matches;
const root = document.documentElement;
const splash = document.querySelector('.splash');

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error(src)); };
    document.head.append(script);
  });
}

// Tanı yazısı: yalnız adrese ?tani eklenince görünür; açılışın telefonda nerede kaldığını gösterir.
if (new URLSearchParams(location.search).has('tani')) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:4px;right:4px;top:80px;z-index:999;margin:0;padding:8px;font:11px/1.35 monospace;color:#fff;background:rgba(0,0,0,.82);pointer-events:none;white-space:pre-wrap';
  document.body.append(box);
  const t0 = performance.now();
  const lines = [navigator.userAgent];
  let state = '';
  const now = () => ((performance.now() - t0) / 1000).toFixed(1);
  const log = text => { lines.push(now() + ' ' + text); box.textContent = [...lines, state].join('\n'); };
  window.addEventListener('error', e => log('HATA ' + e.message));
  window.addEventListener('unhandledrejection', e => log('HATA ' + e.reason));
  const realError = console.error;
  console.error = (...a) => { log('HATA ' + a.join(' ')); realError.apply(console, a); };
  ['click', 'touchend'].forEach(n => document.addEventListener(n, e => log(n + ' ' + (e.target.className?.baseVal ?? e.target.className)), true));
  ['continue', 'complete', 'failed', 'stop'].forEach(n => splash?.addEventListener('norindell:intro-' + n, () => log(n)));
  document.addEventListener('norindell:intro-end', () => log('end'));
  let frames = 0;
  (function tick() { frames++; requestAnimationFrame(tick); })();
  setInterval(() => {
    const s = document.querySelector('.splash');
    state = `-- ${now()} kare=${frames} html=${root.className} perde=${s ? [...s.attributes].map(a => a.name).filter(n => n.startsWith('data-')).join(',') : 'yok'} overflow=${getComputedStyle(document.body).overflow} y=${Math.round(scrollY)}`;
    box.textContent = [...lines, state].join('\n');
  }, 500);
}

if (splash && root.classList.contains('intro')) {
  const events = new AbortController();
  const { signal } = events;
  const page = [...document.querySelectorAll('body > .skip, body > header, body > main, body > footer')].filter(el => !el.inert);
  const enter = splash.querySelector('.intro-enter');
  const skip = splash.querySelector('.intro-skip');
  const loadDeadline = setTimeout(dismissIntro, 4000);
  let endDeadline = 0;

  function dismissIntro(completed = false) {
    if (signal.aborted) return;
    const focusWasInIntro = splash.contains(document.activeElement);
    events.abort();
    clearTimeout(loadDeadline);
    clearTimeout(endDeadline);
    if (!splash.hasAttribute('data-skipping')) splash.dispatchEvent(new Event('norindell:intro-stop'));
    root.classList.remove('intro');
    page.forEach(el => { el.inert = false; });
    splash.remove();
    document.dispatchEvent(new CustomEvent('norindell:intro-end', { detail: { completed: completed === true } }));
    if (focusWasInIntro) document.querySelector('#main')?.focus({ preventScroll: true });
  }

  function skipIntro() {
    if (splash.hasAttribute('data-skipping')) return;
    if (motion.matches || typeof splash.animate !== 'function') { dismissIntro(); return; }
    splash.setAttribute('data-skipping', '');
    clearTimeout(loadDeadline);
    splash.dispatchEvent(new Event('norindell:intro-stop'));
    const fade = splash.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 200,
      easing: 'cubic-bezier(.3,.05,.3,1)',
      fill: 'forwards',
    });
    fade.finished.then(() => dismissIntro(), () => dismissIntro());
  }

  page.forEach(el => { el.inert = true; });
  splash.removeAttribute('aria-hidden');
  splash.focus({ preventScroll: true });
  try { sessionStorage.setItem('norindell:intro-seen', '1'); } catch {}

  splash.addEventListener('click', event => {
    if (splash.hasAttribute('data-skipping')) return;
    if (skip.contains(event.target)) { skipIntro(); return; }
    if (splash.hasAttribute('data-continue')) return;
    splash.setAttribute('data-continue', '');
    if (document.activeElement === enter) {
      (event.detail === 0 ? skip : splash).focus({ preventScroll: true });
    }
    enter.hidden = true;
    splash.dispatchEvent(new Event('norindell:intro-continue'));
    // Bazı telefonlarda animasyon son karesine varmadan durabiliyor; kapanış kareye bağlı kalmasın.
    endDeadline = setTimeout(() => dismissIntro(true), 7500);
  }, { signal });

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      skipIntro();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      if (splash.hasAttribute('data-skipping')) return;
      const focused = document.activeElement;
      const next = enter.hidden || focused === enter || (focused !== skip && event.shiftKey) ? skip : enter;
      next.focus({ preventScroll: true });
    }
  }, { signal });
  motion.addEventListener('change', event => { if (event.matches) dismissIntro(); }, { signal });
  window.addEventListener('pageshow', event => { if (event.persisted) dismissIntro(); }, { signal });
  splash.addEventListener('norindell:intro-complete', () => dismissIntro(true), { signal });
  splash.addEventListener('norindell:intro-failed', () => dismissIntro(), { signal });
  loadScript(splash.dataset.src)
    .catch(() => { if (!splash.hasAttribute('data-skipping')) dismissIntro(); })
    .finally(() => clearTimeout(loadDeadline));
} else {
  splash?.remove();
}

const demo = document.querySelector('#demo[data-demo-src]');
if (demo) {
  const status = demo.querySelector('.demo-load');

  async function initDemo() {
    if (root.classList.contains('intro')) {
      await new Promise(resolve => document.addEventListener('norindell:intro-end', resolve, { once: true }));
    }
    status.textContent = status.dataset.loading;
    try {
      await loadScript(demo.dataset.statesSrc);
      await loadScript(demo.dataset.demoSrc);
      if (!demo.hasAttribute('data-ready')) throw new Error('Demo could not initialize');
      status.textContent = '';
    } catch {
      status.classList.remove('sr-only');
      status.textContent = status.dataset.error;
    }
  }

  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      visibility.disconnect();
      initDemo();
    }, { threshold: .1 });
    visibility.observe(demo.querySelector('.screen'));
  } else {
    initDemo();
  }
}

if (!still && 'IntersectionObserver' in window) {
  const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    watcher.unobserve(entry.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.card, .row, .cta, .themes li, section h2:not(.row h2, .cta h2, #demo-title), section details:not(.demo details)').forEach(el => {
    const index = [...el.parentElement.children].indexOf(el);
    if (el.matches('.card')) el.style.transitionDelay = (index % 3) * 90 + 'ms';
    el.classList.add('reveal');
    watcher.observe(el);
  });
}
document.querySelectorAll('.card').forEach(card => card.addEventListener('pointermove', e => {
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', e.clientX - box.left + 'px');
  card.style.setProperty('--my', e.clientY - box.top + 'px');
}));

// Sayılar görününce sayarak gelir
if (!still && 'IntersectionObserver' in window) {
  const counter = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    counter.unobserve(entry.target);
    const el = entry.target, text = el.dataset.count, end = parseFloat(text.replace(',', '.'));
    const comma = text.includes(','), digits = /[.,]/.test(text) ? 1 : 0;
    if (!end) return;
    const start = performance.now();
    setTimeout(() => { el.textContent = text; }, 1100); // kare çizilmese de son değer yazılır
    const step = now => {
      const t = Math.min(1, (now - start) / 900);
      el.textContent = t < 1 ? (end * (1 - (1 - t) ** 3)).toFixed(digits).replace('.', comma ? ',' : '.') : text;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: 0.8 });
  document.querySelectorAll('[data-count]').forEach(el => counter.observe(el));
}

