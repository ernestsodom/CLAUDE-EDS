// Utilidades compartidas por admin, presentador y celulares.
const ICONS = ['🔥', '⛺', '🌙', '🌲', '⭐', '🐟'];

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg, ms = 2500) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// Si alguna alternativa de la pregunta tiene foto, todas se muestran como tarjetas con foto grande.
const hasOptImages = q => q.options.some(o => o.image);
function answerHTML(opt, i, imgMode = false) {
  if (imgMode) {
    return `<div class="answer pic opt-${i}" data-i="${i}">
      <div class="photo">${opt.image ? `<span class="blur" style="background-image:url('${esc(opt.image)}')"></span><img src="${esc(opt.image)}" alt="">` : `<span class="ph">${ICONS[i]}</span>`}</div>
      <div class="lab"><span class="ico">${ICONS[i]}</span><span class="txt">${esc(opt.text)}</span></div>
    </div>`;
  }
  return `<div class="answer opt-${i}" data-i="${i}">
    <span class="ico">${ICONS[i]}</span>
    ${opt.image ? `<img src="${esc(opt.image)}" alt="">` : ''}
    <span class="txt">${esc(opt.text)}</span>
  </div>`;
}

// Confeti simple con canvas
function confetti(duration = 3500) {
  let c = document.getElementById('confetti');
  if (!c) { c = document.createElement('canvas'); c.id = 'confetti'; document.body.appendChild(c); }
  const ctx = c.getContext('2d');
  const W = c.width = innerWidth, H = c.height = innerHeight;
  const colors = ['#ff5a36', '#2f80ed', '#f2a900', '#27ae60', '#9b51e0', '#e91e63', '#fff'];
  const parts = Array.from({ length: 220 }, () => ({
    x: Math.random() * W, y: -20 - Math.random() * H * .6, r: 4 + Math.random() * 6,
    vx: -2 + Math.random() * 4, vy: 2 + Math.random() * 4, a: Math.random() * 6, va: -.2 + Math.random() * .4,
    col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const end = performance.now() + duration;
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += .03;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = p.col; ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6); ctx.restore();
    }
    if (t < end) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  })(performance.now());
}

// Sonidos generados (sin archivos)
const Sfx = (() => {
  let ac;
  const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, dur = .12, type = 'sine', vol = .15, when = 0) {
    try {
      const a = ctx(), o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      o.connect(g); g.connect(a.destination);
      const t = a.currentTime + when;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.start(t); o.stop(t + dur);
    } catch {}
  }
  return {
    unlock: () => { try { ctx().resume(); } catch {} },
    tick: () => tone(880, .05, 'square', .05),
    join: () => { tone(660, .1); tone(990, .12, 'sine', .15, .08); },
    reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'triangle', .15, i * .09)),
    good: () => [659, 880].forEach((f, i) => tone(f, .15, 'triangle', .18, i * .1)),
    bad: () => tone(160, .35, 'sawtooth', .08),
    fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .16, i * .14)),
  };
})();
