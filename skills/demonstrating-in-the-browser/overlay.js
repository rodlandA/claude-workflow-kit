(() => {
  window.__demo?.remove();

  const host = document.createElement('div');
  host.id = '__demo-overlay';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
  * { pointer-events: none !important; box-sizing: border-box; font-family: -apple-system, system-ui, sans-serif; }
  .card { position: fixed; left: 50%; top: 16px; transform: translateX(-50%); width: min(620px, 92vw);
    background: rgba(15, 23, 42, .97); color: #f8fafc; border-radius: 14px; padding: 14px 18px 16px;
    box-shadow: 0 12px 40px rgba(0,0,0,.35); transition: opacity .25s, top .3s; opacity: 0; }
  .card.on { opacity: 1; }
  .card.bottom { top: auto; bottom: 16px; }
  .card.faded { opacity: .12; }
  .head { display: flex; align-items: center; gap: 12px; font-size: 13px; color: #94a3b8; letter-spacing: .04em; }
  .bar { flex: 1; display: flex; gap: 4px; }
  .bar i { flex: 1; height: 5px; border-radius: 3px; background: #334155; }
  .bar i.done { background: #22c55e; }
  .bar i.now { background: #38bdf8; }
  .title { margin-top: 8px; font-size: 22px; font-weight: 650; line-height: 1.25; }
  .detail { margin-top: 4px; font-size: 16px; color: #cbd5e1; line-height: 1.35; }
  .result { margin-top: 10px; font-size: 16px; font-weight: 600; display: none; }
  .result.ok { display: block; color: #4ade80; }
  .result.bad { display: block; color: #f87171; }
  .cursor { position: fixed; left: 0; top: 0; width: 64px; height: 88px; opacity: 0;
    transition: transform .45s cubic-bezier(.3,.7,.3,1), opacity .3s; filter: drop-shadow(0 4px 6px rgba(0,0,0,.45)); }
  .cursor.on { opacity: 1; }
  .ripple { position: fixed; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 50%;
    border: 4px solid #f97316; animation: ripple .7s ease-out forwards; }
  @keyframes ripple { to { transform: scale(5); opacity: 0; } }
  .spot { position: fixed; border: 4px solid #f97316; border-radius: 10px; transition: all .35s;
    box-shadow: 0 0 0 9999px rgba(15, 23, 42, .28), 0 0 24px 4px rgba(249,115,22,.8); opacity: 0; }
  .spot.on { opacity: 1; animation: pulse 1s ease-in-out infinite alternate; }
  @keyframes pulse { to { box-shadow: 0 0 0 9999px rgba(15, 23, 42, .28), 0 0 36px 10px rgba(249,115,22,.95); } }
  .label { position: absolute; left: -4px; bottom: calc(100% + 8px); white-space: nowrap; background: #f97316;
    color: #fff; font-size: 15px; font-weight: 650; padding: 5px 10px; border-radius: 7px; }
  .spot.below .label { bottom: auto; top: calc(100% + 8px); }
  .transition { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(15,23,42,.35);
    opacity: 0; transition: opacity .3s; }
  .transition.on { opacity: 1; }
  .ready { position: fixed; inset: 0; display: none; place-items: center; background: rgba(15,23,42,.5); }
  .ready.on { display: grid; }
  .ready .box { background: rgba(15,23,42,.97); color: #fff; border-radius: 18px; padding: 28px 40px; text-align: center;
    box-shadow: 0 16px 50px rgba(0,0,0,.4); max-width: 80vw; }
  .ready .rt { font-size: 30px; font-weight: 700; }
  .ready .rd { margin-top: 8px; font-size: 18px; color: #cbd5e1; }
  .ready .go { pointer-events: auto !important; cursor: pointer; margin-top: 22px; font-size: 22px; font-weight: 700;
    padding: 12px 40px; border: 0; border-radius: 12px; background: #22c55e; color: #052e16; }
  .transition div { background: rgba(15,23,42,.95); color: #fff; font-size: 30px; font-weight: 700;
    padding: 22px 40px; border-radius: 18px; box-shadow: 0 16px 50px rgba(0,0,0,.4); max-width: 80vw; text-align: center; }
</style>
<div class="spot"><span class="label"></span></div>
<div class="transition"><div></div></div>
<div class="ready"><div class="box"><div class="rt"></div><div class="rd"></div><button class="go"></button></div></div>
<div class="card"><div class="head"><span class="count"></span><span class="bar"></span></div>
  <div class="title"></div><div class="detail"></div><div class="result"></div></div>
<svg class="cursor" viewBox="0 0 32 44"><path d="M2 2 L2 36 L11 28 L17 42 L23 39 L17 26 L29 26 Z"
  fill="#fff" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  document.documentElement.appendChild(host);

  const $ = (sel) => root.querySelector(sel);
  const card = $('.card');
  const cursor = $('.cursor');
  const spot = $('.spot');
  const fade = $('.transition');
  let countdownTimer = 0;
  let fadeTimer = 0;
  let spotTimer = 0;
  let started = false;
  let startWaiters = [];
  const readyEl = $('.ready');
  const onGo = (e) => {
    e.stopPropagation();
    started = true;
    readyEl.classList.remove('on');
    startWaiters.forEach((resolve) => resolve(true));
    startWaiters = [];
  };
  $('.go').addEventListener('click', onGo);

  const moveCursor = (x, y) => {
    cursor.style.transform = `translate(${x - 4}px, ${y - 4}px)`;
    cursor.classList.add('on');
  };
  const ripple = (x, y) => {
    const r = document.createElement('div');
    r.className = 'ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    root.appendChild(r);
    setTimeout(() => r.remove(), 800);
  };
  const segmentClass = (segment, current) => {
    if (segment < current) {
      return 'done';
    }
    return segment === current ? 'now' : '';
  };
  const fadeCardUnder = (x, y) => {
    const b = card.getBoundingClientRect();
    card.classList.toggle('faded', x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
  };
  const elementOf = (target) => {
    if (typeof target === 'string') {
      return document.querySelector(target);
    }
    const [x, y, frameWidth] = target;
    const scale = innerWidth / frameWidth;
    return document.elementFromPoint(x * scale, y * scale);
  };
  const rectOf = (target) => {
    const el = elementOf(target);
    if (!el) {
      throw new Error(`__demo.spotlight: nothing at ${JSON.stringify(target)}`);
    }
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) {
      el.scrollIntoView({ block: 'center' });
      return el.getBoundingClientRect();
    }
    return r;
  };

  const onMove = (e) => {
    moveCursor(e.clientX, e.clientY);
    fadeCardUnder(e.clientX, e.clientY);
  };
  const onDown = (e) => {
    moveCursor(e.clientX, e.clientY);
    ripple(e.clientX, e.clientY);
    spotTimer = setTimeout(() => spot.classList.remove('on'), 600);
  };
  window.addEventListener('mousemove', onMove, { capture: true, passive: true });
  window.addEventListener('pointerdown', onDown, { capture: true, passive: true });

  window.__demo = {
    words: { step: 'Step', startingIn: 'Starting in', watch: 'Watch this tab.', start: 'Start' },
    ready(title, detail = '') {
      started = false;
      $('.rt').textContent = title;
      $('.rd').textContent = detail;
      $('.go').textContent = window.__demo.words.start;
      readyEl.classList.add('on');
    },
    waitForStart(ms = 25000) {
      if (started) {
        return Promise.resolve(true);
      }
      return new Promise((resolve) => {
        startWaiters.push(resolve);
        setTimeout(() => resolve(false), ms);
      });
    },
    step(n, total, title, detail = '') {
      clearInterval(countdownTimer);
      $('.count').textContent = `${window.__demo.words.step} ${n}/${total}`;
      $('.bar').innerHTML = Array.from({ length: total }, (_, i) => `<i class="${segmentClass(i + 1, n)}"></i>`).join('');
      $('.title').textContent = title;
      $('.detail').textContent = detail;
      $('.result').className = 'result';
      card.classList.add('on');
    },
    done(result, ok = true) {
      const el = $('.result');
      el.textContent = `${ok ? '✓' : '✗'} ${result}`;
      el.className = `result ${ok ? 'ok' : 'bad'}`;
      root.querySelector('.bar i.now')?.classList.replace('now', 'done');
    },
    countdown(seconds) {
      const { startingIn, watch } = window.__demo.words;
      clearInterval(countdownTimer);
      let left = seconds;
      const tick = () => {
        $('.count').textContent = '';
        $('.bar').innerHTML = '';
        $('.title').textContent = `${startingIn} ${left} s`;
        $('.detail').textContent = watch;
        $('.result').className = 'result';
        card.classList.add('on');
        left -= 1;
        if (left < 0) {
          clearInterval(countdownTimer);
        }
      };
      tick();
      countdownTimer = setInterval(tick, 1000);
    },
    spotlight(target, label = '') {
      clearTimeout(spotTimer);
      const r = rectOf(target);
      const pad = 6;
      spot.style.left = `${r.left - pad}px`;
      spot.style.top = `${r.top - pad}px`;
      spot.style.width = `${r.width + pad * 2}px`;
      spot.style.height = `${r.height + pad * 2}px`;
      spot.classList.toggle('below', r.top < 60);
      $('.label').textContent = label;
      $('.label').style.display = label ? '' : 'none';
      spot.classList.add('on');
      moveCursor(r.left + r.width / 2, r.top + r.height / 2);
    },
    clearSpotlight() {
      spot.classList.remove('on');
    },
    clickAt(x, y, frameWidth) {
      const scale = innerWidth / frameWidth;
      moveCursor(x * scale, y * scale);
      setTimeout(() => ripple(x * scale, y * scale), 450);
    },
    transition(text, ms = 1800) {
      clearTimeout(fadeTimer);
      fade.firstElementChild.textContent = text;
      fade.classList.add('on');
      fadeTimer = setTimeout(() => fade.classList.remove('on'), ms);
    },
    place(where) {
      card.classList.toggle('bottom', where === 'bottom');
    },
    remove() {
      clearInterval(countdownTimer);
      clearTimeout(fadeTimer);
      clearTimeout(spotTimer);
      $('.go').removeEventListener('click', onGo);
      window.removeEventListener('mousemove', onMove, { capture: true });
      window.removeEventListener('pointerdown', onDown, { capture: true });
      host.remove();
      delete window.__demo;
    },
  };
  return 'demo overlay ready';
})();
