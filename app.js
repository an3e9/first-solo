/* FIRST SOLO — scroll choreography & interactions (vanilla JS) */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const smooth = t => t * t * (3 - 2 * t);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const pol = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
const isPhone = () => innerWidth <= 720;

/* ==========================================================
   Aircraft model — high-wing, fixed-gear trainer (side profile)
   Symbol space 600×220. CG ≈ (395,115). Main-wheel contact (340,209).
   ========================================================== */
function aircraft(reg = 'N172FS') {
  return `<g class="ac">
  <path class="ac-skin" d="M150,88 C122,70 98,42 86,25 L58,23 C55,40 56,70 62,95 Z"/>
  <path class="ac-line" d="M70,24 L74,96"/>
  <path class="ac-skin" d="M548,103 C540,99 515,96 478,96 L432,70 C428,68 424,67 418,67 L338,66 C300,70 200,82 110,90 L64,93 C58,94 56,100 58,106 L70,110 C150,120 260,138 330,148 L470,148 C505,147 530,143 546,138 C552,132 553,110 548,103 Z"/>
  <path class="ac-stripe" d="M546,120 L470,121 C360,122 220,110 66,103"/>
  <path class="ac-stripe2" d="M546,126 L470,127 C360,128 220,116 68,109"/>
  <path class="ac-glass" d="M474,99 L431,72 L417,72 L417,101 Z"/>
  <path class="ac-glass" d="M409,72 L345,71 L347,104 L409,104 Z"/>
  <path class="ac-glass" d="M337,72 C320,74 306,77 298,80 L331,101 L337,101 Z"/>
  <path class="ac-line" d="M378,71 L378,146 M412,104 L412,146 M412,146 L378,146 M478,97 C484,115 484,134 478,148 M300,96 L300,140"/>
  <text class="ac-reg" x="190" y="99">${reg}</text>
  <path class="ac-skin" d="M134,99 C110,95 84,96 74,98 L74,104 C96,106 118,105 134,102 Z"/>
  <g class="ac-elev"><path class="ac-skin" d="M75,98 L44,100 C42,101 42,102 44,103 L75,104 Z"/></g>
  <path class="ac-wing" d="M464,62 C460,54 440,50 410,51 C378,52 350,57 330,62 C352,65 402,67 442,66 C455,66 463,65 464,62 Z"/>
  <path class="ac-wing" d="M332,61 L312,64 L313,66 L334,64 Z"/>
  <line class="ac-strut" x1="400" y1="144" x2="388" y2="66"/>
  <path class="ac-leg" d="M352,147 C350,163 346,178 341,192"/>
  <circle class="ac-tire" cx="340" cy="198" r="11"/>
  <path class="ac-skin" d="M318,197 C317,186 328,182 342,182 C356,182 364,189 363,197 Z"/>
  <path class="ac-leg" d="M512,146 L516,188"/>
  <circle class="ac-tire" cx="517" cy="200" r="9"/>
  <path class="ac-skin" d="M500,199 C500,190 509,187 518,187 C528,187 534,192 533,199 Z"/>
  <path class="ac-line" d="M536,141 L547,139"/>
  <path class="ac-skin" d="M548,104 C563,107 575,115 579,122 C575,129 563,136 548,139 Z"/>
  <ellipse class="ac-disc" cx="581" cy="122" rx="3" ry="62"/>
  <rect class="ac-blade" x="579" y="62" width="4" height="120" rx="2" style="transform-box:fill-box;transform-origin:center"/>
  <circle class="ac-beacon" cx="72" cy="21" r="2.6"/>
</g>`;
}
$('#heroPlaneInner').innerHTML = aircraft();
$('#fPlaneInner').innerHTML = aircraft();
$('#axSide').innerHTML = `<g class="pi">${aircraft('')}</g>`;

/* ==========================================================
   Navigation
   ========================================================== */
const toggle = $('.nav-toggle');
toggle.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  toggle.setAttribute('aria-expanded', open);
});
$$('#menu a').forEach(a => a.addEventListener('click', () => { document.body.classList.remove('menu-open'); toggle.setAttribute('aria-expanded', false); }));
const navLinks = $$('#menu a'), navTargets = navLinks.map(a => $(a.getAttribute('href')));

/* ==========================================================
   Reveal on enter
   ========================================================== */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .12, rootMargin: '0px 0px -8% 0px' });
const watch = () => $$('.rv:not(.in), .mask:not(.in)').forEach(el => io.observe(el));

/* Count-up */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target, end = +el.dataset.count, t0 = performance.now();
  const step = now => { const k = clamp((now - t0) / 1600); el.textContent = Math.round(end * ease(k)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); cio.unobserve(el);
}), { threshold: .6 });
$$('[data-count]').forEach(el => cio.observe(el));

/* ==========================================================
   TAKEOFF — scroll-scrubbed scene
   ========================================================== */
const takeoff = $('#takeoff'), scene = $('.scene');
const heroPlane = $('#heroPlane'), heroElev = $('#heroPlane .ac-elev');
const world = $('#world'), clouds = $('#clouds');
const rwy = ['#rwyCenter', '#rwyEdgeA', '#rwyEdgeB'].map(s => $(s));
const caps = $$('.t-caps p'), tTitle = $('#tTitle'), tEnd = $('#tEnd');
const dIas = $('#dIas'), dAlt = $('#dAlt'), dPitch = $('#dPitch'), tBar = $('#tBar');

// hills & stars
function hills(base, amp, seed) {
  let d = `M-300,900 L-300,${base}`;
  for (let x = -300; x <= 2600; x += 40) {
    const y = base - amp * (Math.sin(x / 210 + seed) * .55 + Math.sin(x / 97 + seed * 2) * .25 + Math.sin(x / 530 + seed * 3) * .6);
    d += ` L${x},${y.toFixed(1)}`;
  }
  return d + ' L2600,900 Z';
}
$('#farHills').setAttribute('d', hills(712, 46, 1.3));
$('#nearHills').setAttribute('d', hills(750, 22, 4.1));
const starG = $('#stars');
for (let i = 0; i < 90; i++) {
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', Math.random() * 1600); c.setAttribute('cy', Math.random() * 420);
  c.setAttribute('r', Math.random() < .12 ? 1.4 : .8); c.setAttribute('fill', '#e8e3d8');
  c.setAttribute('opacity', (.3 + Math.random() * .6).toFixed(2));
  starG.appendChild(c);
}

let heroAlt = 0;
function updateTakeoff() {
  const r = takeoff.getBoundingClientRect();
  const s = clamp(-r.top / (r.height - innerHeight));
  if (r.bottom < 0) return s;
  // visible region of the slice-scaled 1600×900 scene
  const W = scene.clientWidth, H = scene.clientHeight;
  const sc = Math.max(W / 1600, H / 900), visW = W / sc, x0 = 800 - visW / 2;
  const base = clamp(visW / 1600 * 1.25, .34, 1.15) * (isPhone() ? 1.15 : 1);

  const roll = s < .42 ? 1800 * Math.pow(s / .42, 2) : 1800 + (s - .42) * 9000;
  rwy.forEach((l, i) => l.style.strokeDashoffset = roll * (i ? 1 : 1));
  const pitch = s < .36 ? 0 : s < .48 ? 10 * smooth((s - .36) / .12) : lerp(10, 8, clamp((s - .48) / .5));
  const climb = clamp((s - .44) / .56), ce = Math.pow(climb, 1.6);
  const px = x0 + visW * (isPhone() ? .5 : .36) + visW * (isPhone() ? .18 : .5) * Math.pow(climb, 1.3);
  const py = 800 - ce * 560;
  const k = base * (1 - .4 * ce);
  heroPlane.setAttribute('transform', `translate(${px.toFixed(1)},${py.toFixed(1)}) rotate(${-pitch.toFixed(2)}) scale(${k.toFixed(3)})`);
  heroElev.setAttribute('transform', `rotate(${(pitch * 1.6).toFixed(1)} 75 101)`);
  world.setAttribute('transform', `translate(${(-roll * .015 % 400).toFixed(1)},${(ce * 320).toFixed(1)})`);
  $('#farHills').setAttribute('transform', `translate(${(-roll * .01).toFixed(1)},0)`);
  $('#nearHills').setAttribute('transform', `translate(${(-roll * .025).toFixed(1)},0)`);
  clouds.setAttribute('opacity', clamp(climb * 1.4).toFixed(2));
  clouds.setAttribute('transform', `translate(${(-roll * .04 % 800).toFixed(1)},${((1 - climb) * 240).toFixed(1)})`);

  tTitle.style.opacity = clamp(1 - s / .06);
  tTitle.style.transform = `translateY(calc(${isPhone() ? '0%' : '-58%'} - ${s * 900}px))`;
  caps.forEach(p => {
    const a = +p.dataset.from, b = +p.dataset.to, t = (s - a) / (b - a);
    const o = t < 0 || t > 1 ? 0 : Math.min(1, t / .2, (1 - t) / .2);
    p.style.opacity = o; p.style.transform = `translateY(${(1 - Math.min(1, t / .2)) * 20 - clamp((t - .8) / .2) * 20}px)`;
  });
  const endT = clamp((s - .72) / .12);
  tEnd.style.opacity = endT; tEnd.style.transform = `translateY(${(1 - endT) * 30}px)`;
  tEnd.classList.toggle('live', endT > .5);

  const ias = s < .42 ? 57 * Math.pow(s / .42, .85) : 57 + 17 * climb;
  heroAlt = ce * 1500;
  dIas.textContent = Math.round(ias);
  dAlt.textContent = Math.round(heroAlt / 10) * 10;
  dPitch.textContent = pitch.toFixed(0);
  tBar.style.transform = `scaleX(${s})`;
  return s;
}

/* ==========================================================
   Preface — words light up as you read
   ========================================================== */
const wordsEl = $('#words');
wordsEl.innerHTML = wordsEl.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
const wordSpans = $$('span', wordsEl);
function updateWords() {
  const r = wordsEl.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0) return;
  const k = clamp((innerHeight * .82 - r.top) / (r.height + innerHeight * .25));
  const n = wordSpans.length, lit = k * n * 1.08;
  wordSpans.forEach((w, i) => { const o = clamp(lit - i, .14, 1); if (w._o !== o) { w.style.opacity = o; w._o = o; } });
}

/* ==========================================================
   Journey — horizontal on desktop/tablet, vertical on phone
   ========================================================== */
const hs = $('#journey'), track = $('#hsTrack');
const hsFill = $('#hsFill'), hsPlane = $('#hsPlane'), hsCount = $('#hsCount');
let legs = [], hsDist = 0;
const pad2 = n => String(n).padStart(2, '0');
const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---- Route selection: United States / India / train abroad (content in paths.js) ---- */
const PATHS = window.PATHS;
let route = localStorage.getItem('fs-route');
if (!PATHS[route]) route = /-IN$/i.test(navigator.language || '') ? 'in' : 'us';

function renderTrack(p) {
  track.innerHTML = p.steps.map((st, i) => `
    <article class="leg${i === p.steps.length - 1 ? ' leg-hi' : ''}">
      <span class="leg-n">${pad2(i + 1)}</span>
      <h3>${escH(st.t)}</h3><p>${escH(st.s)}</p>
      <button class="leg-more" data-step="${i}">Read the detail <span aria-hidden="true">↓</span></button>
      <em>${escH(st.tag)}</em>
    </article>`).join('');
  legs = $$('.leg', track);
  $$('.leg-more', track).forEach(b => b.addEventListener('click', () => focusStep(+b.dataset.step)));
}
const list = items => `<ul>${items.map(x => `<li>${escH(x)}</li>`).join('')}</ul>`;
function renderDetail(p) {
  $('#pathSub').textContent = p.sub;
  $('#pathLede').textContent = p.lede;
  $('#glance').innerHTML = p.glance.map(([k, v]) => `<div><dt>${escH(k)}</dt><dd>${escH(v)}</dd></div>`).join('');
  const c = $('#caution'); c.hidden = !p.caution; c.innerHTML = p.caution || '';
  $('#pathNote').textContent = p.note;
  $('#steps').innerHTML = p.steps.map((st, i) => `
    <li class="step${i === 0 ? ' open' : ''}">
      <button class="step-h" aria-expanded="${i === 0}" aria-controls="step-b-${i}">
        <span class="step-n">${pad2(i + 1)}</span>
        <span class="step-t"><b>${escH(st.t)}</b><small>${escH(st.s)}</small></span>
        <span class="step-meta"><span>${escH(st.time)}</span></span>
        <span class="step-x" aria-hidden="true"></span>
      </button>
      <div class="step-b" id="step-b-${i}"><div class="step-in">
        <div class="step-d"><h5>What happens</h5><p>${escH(st.d)}</p>
          <p class="step-tip"><span>Pilot's tip</span>${escH(st.tip)}</p></div>
        <div class="step-l"><h5>You'll need</h5>${list(st.need)}</div>
        <div class="step-l"><h5>Keep ready</h5>${list(st.docs)}</div>
        <div class="step-facts"><div><span>Typical time</span><b>${escH(st.time)}</b></div><div><span>Cost</span><b>${escH(st.cost)}</b></div></div>
      </div></div>
    </li>`).join('');
  $$('.step-h').forEach((h, i) => h.addEventListener('click', () => toggleStep(i)));
}
function setOpen(li, on) { li.classList.toggle('open', on); $('.step-h', li).setAttribute('aria-expanded', on); }
function toggleStep(i) { const li = $$('.step')[i]; setOpen(li, !li.classList.contains('open')); }
function focusStep(i) {          // from an overview card: open only that step and scroll to it
  $$('.step').forEach((li, j) => setOpen(li, j === i));
  const li = $$('.step')[i];
  setTimeout(() => scrollTo({ top: li.getBoundingClientRect().top + scrollY - 90, behavior: reduce ? 'auto' : 'smooth' }), 40);
}
const swapEls = () => [track, $('#steps'), $('#glance')];
function setRoute(key, animate) {
  if (!PATHS[key]) return;
  route = key;
  try { localStorage.setItem('fs-route', key); } catch (e) {}
  $$('.paths button').forEach(b => { const on = b.dataset.path === key; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const p = PATHS[key];
  const apply = () => {
    renderTrack(p); renderDetail(p); sizeJourney(); lastY = -1;
    swapEls().forEach(el => { el.classList.remove('swap-out'); el.classList.add('swap-in'); });
    setTimeout(() => swapEls().forEach(el => el.classList.remove('swap-in')), 700);
  };
  if (animate && !reduce) { swapEls().forEach(el => el.classList.add('swap-out')); setTimeout(apply, 260); }
  else apply();
}
$$('.paths button').forEach(b => b.addEventListener('click', () => setRoute(b.dataset.path, true)));

function sizeJourney() {
  if (isPhone()) { hs.style.height = ''; hsDist = 0; return; }
  hsDist = Math.max(0, track.scrollWidth - innerWidth);
  hs.style.height = (hsDist + innerHeight * 1.25) + 'px';
}
function updateJourney() {
  const r = hs.getBoundingClientRect();
  if (isPhone()) {
    legs.forEach(l => { const t = l.getBoundingClientRect().top; l.classList.toggle('on', t < innerHeight * .7); });
    return;
  }
  const s = clamp(-r.top / (r.height - innerHeight));
  track.style.transform = `translate3d(${(-s * hsDist).toFixed(1)}px,0,0)`;
  hsFill.style.transform = `scaleX(${s})`;
  hsPlane.style.left = (s * 100) + '%';
  let n = 0;
  legs.forEach(l => { const on = l.getBoundingClientRect().left < innerWidth * .72; l.classList.toggle('on', on); if (on) n++; });
  hsCount.textContent = pad2(Math.max(1, n)) + ' / ' + pad2(legs.length);
}

/* ==========================================================
   Altitude tape (desktop only)
   ========================================================== */
const tape = $('.tape'), tapeTicks = $('#tapeTicks'), tapeAlt = $('#tapeAlt'), tapePhase = $('#tapePhase');
const TAPE_MAX = 12000, PX = 20 / 100;
tapeTicks.innerHTML = Array.from({ length: TAPE_MAX / 100 + 1 }, (_, i) => {
  const ft = TAPE_MAX - i * 100; return `<div class="${ft % 500 === 0 ? 'maj' : ''}">${ft % 500 === 0 ? ft : ''}</div>`;
}).join('');
function updateTape() {
  const after = takeoff.offsetTop + takeoff.offsetHeight - innerHeight;
  const max = document.documentElement.scrollHeight - innerHeight;
  const q = clamp((scrollY - after) / (max - after));
  let alt, ph;
  if (scrollY < after) { alt = heroAlt; ph = heroAlt > 10 ? 'CLIMB' : 'TAKEOFF'; }
  else if (q < .3) { alt = lerp(1500, 9500, smooth(q / .3)); ph = 'CLIMB'; }
  else if (q < .78) { alt = 9500; ph = 'CRUISE'; }
  else if (q < .985) { alt = lerp(9500, 0, smooth((q - .78) / .205)); ph = q > .93 ? 'FINAL' : 'DESCENT'; }
  else { alt = 0; ph = 'LANDED'; }
  tape.classList.toggle('on', scrollY > innerHeight * .5);
  tapeTicks.style.transform = `translateY(${(90 - (TAPE_MAX - alt) * PX).toFixed(1)}px)`;
  tapeAlt.textContent = (Math.round(alt / 10) * 10).toLocaleString();
  tapePhase.textContent = ph;
}

/* ==========================================================
   Main scroll loop
   ========================================================== */
let lastY = -1, lastW = 0;
function frame() {
  if (scrollY !== lastY || innerWidth !== lastW) {
    lastY = scrollY; lastW = innerWidth;
    const max = document.documentElement.scrollHeight - innerHeight;
    document.documentElement.style.setProperty('--p', clamp(scrollY / max));
    document.body.classList.toggle('scrolled', scrollY > 40);
    updateTakeoff(); updateWords(); updateJourney(); updateTape();
    let idx = -1;
    navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * .45) idx = i; });
    navLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
  }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { clearTimeout(frame.t); frame.t = setTimeout(() => { sizeJourney(); lastY = -1; }, 120); });

/* ==========================================================
   FORCES — model, airflow, vectors
   ========================================================== */
const thr = $('#thr'), aoaIn = $('#aoa');
const fGrid = $('#fGrid');
for (let x = -320; x <= 320; x += 40) fGrid.insertAdjacentHTML('beforeend', `<line x1="${x}" x2="${x}" y1="-210" y2="210"/>`);
for (let y = -200; y <= 200; y += 40) fGrid.insertAdjacentHTML('beforeend', `<line x1="-330" x2="330" y1="${y}" y2="${y}"/>`);
const flow = $('#flow');
const LINES = [];
for (let y0 = -180; y0 <= 180; y0 += 30) {
  const p = document.createElementNS(NS, 'path'); flow.appendChild(p); LINES.push({ p, y0 });
}
const fPlane = $('#fPlane'), fElev = $('#fPlane .ac-elev');
const F = { T: 60, a: 4, speed: 0, CL: 0, stalled: false };
const rot = (x, y, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
function setV(line, txt, x2, y2, tx, ty) {
  line.setAttribute('x2', x2.toFixed(1)); line.setAttribute('y2', y2.toFixed(1));
  if (txt) { txt.setAttribute('x', tx.toFixed(1)); txt.setAttribute('y', ty.toFixed(1)); }
}
function forces() {
  F.T = +thr.value; F.a = +aoaIn.value;
  const { T, a } = F;
  $('#oThr').textContent = T + '%'; $('#oAoa').textContent = a + '°';
  F.speed = clamp(40 + T * .8 - a * 1.5, 0, 140);
  F.stalled = a > 16;
  F.CL = F.stalled ? Math.max(.25, 1.74 - (a - 16) * .25) : .3 + .09 * a;
  const L = clamp(F.CL * F.speed * F.speed / 40, 0, 230);
  const D = Math.min(200, F.speed * F.speed / 40 * (.35 + .012 * a * a));
  const vert = L - 100;

  fPlane.setAttribute('transform', `rotate(${-a})`);
  fElev.setAttribute('transform', `rotate(${clamp(a * 1.4, -16, 24).toFixed(1)} 75 101)`);
  const lLen = Math.max(10, L * .85);
  setV($('#vLift'), $('#tLift'), 0, -lLen, 10, -lLen - 8);
  setV($('#vWeight'), null, 0, 90);
  const tLen = Math.max(6, T * 1.6), [tx, ty] = rot(tLen, 0, -a);
  setV($('#vThrust'), $('#tThrust'), tx, ty, tx + 10, ty - 8);
  const dLen = Math.max(10, D * .9);
  setV($('#vDrag'), $('#tDrag'), -dLen, 0, -dLen - 4, 18);
  $('#tDrag').setAttribute('text-anchor', 'start');
  $('#tDrag').setAttribute('x', (-dLen).toFixed(1));

  $('#oSpd').textContent = Math.round(F.speed) + ' kt';
  $('#oLw').textContent = (L / 100).toFixed(2);
  let state, note;
  if (F.stalled) { state = 'Stalled'; note = 'Past the critical angle of attack the airflow separates from the upper wing and lift collapses — at any airspeed. Recover by lowering the nose, then adding power.'; }
  else if (vert > 12) { state = 'Climbing'; note = 'Lift exceeds weight and the aircraft climbs. Notice the airspeed falling as you raise the nose: altitude is bought with speed.'; }
  else if (vert < -12) { state = 'Descending'; note = 'Weight exceeds lift. Add power or increase angle of attack carefully — or recognise this as the shape of an approach to land.'; }
  else { state = 'Level'; note = 'Lift balances weight; thrust balances drag. Equilibrium — steady, level cruise.'; }
  $('#oState').textContent = state;
  $('#fNote').textContent = note;
  $('#stall').classList.toggle('on', F.stalled);
}
thr.addEventListener('input', forces); aoaIn.addEventListener('input', forces); forces();
// tighter framing on phones so the aircraft reads larger
const fitForces = () => $('#fSvg').setAttribute('viewBox', isPhone() ? '-235 -175 470 350' : '-330 -210 660 420');
fitForces(); addEventListener('resize', fitForces);

let flowOff = 0, flowLast = performance.now(), flowVisible = false;
new IntersectionObserver(es => es.forEach(e => flowVisible = e.isIntersecting)).observe($('#fSvg'));
function flowTick(now) {
  const dt = Math.min(.05, (now - flowLast) / 1000); flowLast = now;
  if (flowVisible) {
    flowOff += dt * F.speed * 1.6;
    const t = now / 1000;
    const [wx, wy] = rot(0, -34, -F.a);
    const k = 30, k2 = 22;
    LINES.forEach(({ p, y0 }) => {
      const g = Math.exp(-Math.pow((y0 - wy) / 90, 2));
      let d = '', turb = false;
      for (let x = -330; x <= 330; x += 10) {
        const dx = x - wx;
        let dy = -k * F.CL * g * (dx / 70) * Math.exp(-Math.pow(dx / 120, 2));
        if (dx < 0) dy += k2 * F.CL * g * (1 - Math.exp(dx / 150)) * (F.stalled ? .3 : 1);
        if (F.stalled && y0 < wy + 20 && y0 > wy - 90 && dx < 30) {
          const amp = 10 * Math.exp(-Math.pow((y0 - wy + 30) / 50, 2)) * clamp((30 - dx) / 60);
          dy += Math.sin(x * .09 + t * 7 + y0) * amp + Math.sin(x * .21 - t * 11) * amp * .4;
          if (amp > 3) turb = true;
        }
        d += (d ? ' L' : 'M') + x + ',' + (y0 + dy).toFixed(1);
      }
      p.setAttribute('d', d);
      p.classList.toggle('turb', turb);
      p.style.strokeDashoffset = reduce ? 0 : flowOff.toFixed(1);
    });
  }
  requestAnimationFrame(flowTick);
}
requestAnimationFrame(flowTick);

/* ==========================================================
   COCKPIT — six-pack with coupled flight model
   ========================================================== */
const arcPath = (a0, a1, r) => { const [x0, y0] = pol(a0, r), [x1, y1] = pol(a1, r); return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`; };
const face = (inner = '') => `<circle r="98" class="g-face"/>${inner}`;
function ticks(n, a0, span, r1, r2, cls = 'g-tick') {
  let s = ''; for (let i = 0; i <= n; i++) { const a = a0 + span * i / n, [x1, y1] = pol(a, r1), [x2, y2] = pol(a, r2); s += `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; } return s;
}
const asiAng = v => clamp(v, 0, 200) / 200 * 320;
let asiNums = ''; for (let v = 40; v <= 200; v += 20) { const [x, y] = pol(asiAng(v), 66); asiNums += `<text class="g-num" x="${x}" y="${y}">${v}</text>`; }
$('#gAsi').innerHTML = face(
  `<path d="${arcPath(asiAng(40), asiAng(85), 86)}" stroke="#e6e2d9" stroke-width="6" fill="none"/>
   <path d="${arcPath(asiAng(48), asiAng(129), 79)}" stroke="#5f8f6f" stroke-width="6" fill="none"/>
   <path d="${arcPath(asiAng(129), asiAng(163), 79)}" stroke="#c9a24f" stroke-width="6" fill="none"/>
   <path d="${arcPath(asiAng(162), asiAng(164), 82)}" stroke="#b8503a" stroke-width="13" fill="none"/>
   ${ticks(40, 0, 320, 94, 87, 'g-tick min')}${ticks(10, 0, 320, 94, 81)}${asiNums}
   <text class="g-lbl" y="30">AIRSPEED</text><text class="g-lbl" y="43">KNOTS</text>
   <line class="g-needle" id="nAsi" y2="-82"/><circle r="7" class="g-hub"/>`);
let altNums = ''; for (let i = 0; i < 10; i++) { const [x, y] = pol(i * 36, 70); altNums += `<text class="g-num" x="${x}" y="${y}">${i}</text>`; }
$('#gAlt').innerHTML = face(`${ticks(50, 0, 360, 94, 89, 'g-tick min')}${ticks(10, 0, 360, 94, 82)}${altNums}
  <text class="g-lbl" y="-30">ALT</text><rect x="22" y="-8" width="40" height="16" fill="#000" stroke="#444"/><text class="g-lbl" x="42" y="4" style="fill:#e6e2d9">29.92</text>
  <line id="nAlt1" stroke="#f4f1ea" stroke-width="7" stroke-linecap="round" y2="-46"/>
  <line class="g-needle" id="nAlt2" y2="-84" stroke-width="2.5"/><circle r="7" class="g-hub"/>`);
const vsiAng = v => -90 + clamp(v, -2000, 2000) / 2000 * 170;
let vsiNums = ''; [[-2000, '20'], [-1000, '10'], [-500, '5'], [0, '0'], [500, '5'], [1000, '10'], [2000, '20']].forEach(([v, t]) => { const [x, y] = pol(vsiAng(v), 68); vsiNums += `<text class="g-num" x="${x}" y="${y}">${t}</text>`; });
$('#gVsi').innerHTML = face(`${ticks(20, -260, 340, 94, 87, 'g-tick min')}${vsiNums}
  <text class="g-lbl" x="22" y="-22">UP</text><text class="g-lbl" x="22" y="30">DOWN</text><text class="g-lbl" x="22" y="4">V/S</text>
  <line class="g-needle" id="nVsi" y2="-82"/><circle r="7" class="g-hub"/>`);
let card = ''; for (let d = 0; d < 360; d += 5) { const big = d % 30 === 0, [x1, y1] = pol(d, 92), [x2, y2] = pol(d, big ? 78 : d % 10 === 0 ? 84 : 88); card += `<line class="g-tick${big ? '' : ' min'}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }
['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((t, i) => { const [x, y] = pol(i * 30, 64); card += `<text class="g-num" x="${x}" y="${y}" transform="rotate(${i * 30} ${x} ${y})" style="${isNaN(t) ? 'fill:#d4b47c' : ''}">${t}</text>`; });
$('#gHi').innerHTML = face(`<g id="hiCard">${card}</g>
  <path d="M0,-40 L5,-6 L28,8 L28,13 L5,7 L3,26 L10,32 L10,35 L0,33 L-10,35 L-10,32 L-3,26 L-5,7 L-28,13 L-28,8 L-5,-6 Z" fill="#d4b47c"/>
  <path d="M0,-98 L-7,-86 L7,-86 Z" fill="#d4b47c"/>`);
const tk = a => { const [x1, y1] = pol(a, 80), [x2, y2] = pol(a, 92); return `<line class="g-tick" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="3"/>`; };
$('#gTc').innerHTML = face(`${tk(-90)}${tk(90)}${tk(-110)}${tk(110)}
  <text class="g-num" x="-74" y="44" style="font-size:12px">L</text><text class="g-num" x="74" y="44" style="font-size:12px">R</text>
  <text class="g-lbl" y="-46">TURN COORDINATOR</text><text class="g-lbl" y="82">2 MIN</text>
  <g id="tcPlane"><rect x="-70" y="-2.5" width="140" height="5" rx="2.5" fill="#f4f1ea"/><circle r="9" fill="#f4f1ea"/><rect x="-2.5" y="-21" width="5" height="13" fill="#f4f1ea"/></g>
  <path d="M-52,46 Q0,66 52,46 L52,60 Q0,80 -52,60 Z" fill="#1a1c21" stroke="#555"/>
  <line x1="-9" y1="52" x2="-9" y2="70" stroke="#999" stroke-width="1.5"/><line x1="9" y1="52" x2="9" y2="70" stroke="#999" stroke-width="1.5"/>
  <circle id="tcBall" cx="0" cy="62" r="7" fill="#0a0b0d" stroke="#ddd" stroke-width="1.5"/>`);
let bankMarks = ''; [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60].forEach(a => { const [x1, y1] = pol(a, 92), [x2, y2] = pol(a, Math.abs(a) % 30 === 0 ? 78 : 85); bankMarks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f4f1ea" stroke-width="${Math.abs(a) % 30 === 0 ? 2.5 : 1.5}"/>`; });
let pitchLines = ''; [-20, -10, -5, 5, 10, 20].forEach(p => { const y = -p * 3, w = Math.abs(p) % 10 === 0 ? 28 : 14; pitchLines += `<line x1="${-w}" x2="${w}" y1="${y}" y2="${y}" stroke="#f4f1ea" stroke-width="1.5"/>`; });
$('#gAi').innerHTML = `<defs><clipPath id="aiClip"><circle r="96"/></clipPath>
  <linearGradient id="aiSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4f86"/><stop offset="1" stop-color="#4b86c2"/></linearGradient>
  <linearGradient id="aiGnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5230"/><stop offset="1" stop-color="#4a301b"/></linearGradient></defs>
  <g clip-path="url(#aiClip)"><g id="aiHorizon">
    <rect x="-300" y="-300" width="600" height="300" fill="url(#aiSky)"/><rect x="-300" y="0" width="600" height="300" fill="url(#aiGnd)"/>
    <line x1="-300" x2="300" y1="0" y2="0" stroke="#f4f1ea" stroke-width="2"/>${pitchLines}
  </g></g>
  <g id="aiBank">${bankMarks}<path d="M0,-92 L-6,-81 L6,-81 Z" fill="#f4f1ea"/></g>
  <path d="M0,-70 L-6,-60 L6,-60 Z" fill="#d4b47c"/>
  <path d="M-60,0 L-20,0 L-10,10 L0,0 L10,10 L20,0 L60,0" stroke="#d4b47c" stroke-width="4.5" fill="none" stroke-linejoin="round"/>
  <circle r="3.5" fill="#d4b47c"/>
  <circle r="96" fill="none" stroke="#0a0c10" stroke-width="5"/>`;

const sim = { pitch: 0, bank: 0, tPitch: 0, tBank: 0, ias: 110, alt: 3500, hdg: 0, vs: 0, rate: 0, slip: 0, hover: false };
const sixpack = $('#sixpack');
const coarse = matchMedia('(hover: none)').matches;
let armed = !coarse;
function setTarget(e) {
  if (!armed) return;
  const r = sixpack.getBoundingClientRect();
  sim.tBank = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1) * 40;
  sim.tPitch = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) * 12;
  sim.hover = true;
}
sixpack.addEventListener('pointermove', setTarget);
sixpack.addEventListener('pointerdown', setTarget);
sixpack.addEventListener('pointerleave', () => { sim.hover = false; });
sixpack.addEventListener('pointerup', () => { if (coarse) sim.hover = false; });
const armBtn = $('#ckArm');
armBtn.addEventListener('click', () => {
  armed = !armed; sixpack.classList.toggle('armed', armed);
  armBtn.textContent = armed ? 'Release controls' : 'Take the controls';
  if (armed) sixpack.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#ckReset').addEventListener('click', () => { sim.tPitch = sim.tBank = 0; sim.hover = false; });
addEventListener('keydown', e => {
  const r = $('#cockpit').getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0) return;
  const k = { ArrowLeft: [0, -5], ArrowRight: [0, 5], ArrowUp: [-2, 0], ArrowDown: [2, 0] }[e.key];
  if (!k) return;
  e.preventDefault(); sim.hover = true;
  sim.tPitch = clamp(sim.tPitch + k[0], -12, 12); sim.tBank = clamp(sim.tBank + k[1], -40, 40);
});
let simT = performance.now(), simVisible = false;
new IntersectionObserver(es => es.forEach(e => simVisible = e.isIntersecting)).observe(sixpack);
const G = { asi: $('#nAsi'), a1: $('#nAlt1'), a2: $('#nAlt2'), vsi: $('#nVsi'), card: $('#hiCard'), tc: $('#tcPlane'), ball: $('#tcBall'), hor: $('#aiHorizon'), bank: $('#aiBank') };
const R = { ias: $('#rIas'), alt: $('#rAlt'), hdg: $('#rHdg'), vs: $('#rVs'), rate: $('#rRate') };
function simTick(now) {
  const dt = Math.min(.05, (now - simT) / 1000); simT = now;
  if (simVisible) {
    if (!sim.hover) { sim.tPitch *= .985; sim.tBank *= .985; }
    const prevBank = sim.bank;
    sim.pitch = lerp(sim.pitch, sim.tPitch, dt * 2.5);
    sim.bank = lerp(sim.bank, sim.tBank, dt * 2.5);
    sim.ias = lerp(sim.ias, 110 - sim.pitch * 4, dt * .8);
    sim.vs = lerp(sim.vs, sim.pitch * 160 - Math.abs(sim.bank) * 4, dt * 1.6);
    sim.alt = Math.max(0, sim.alt + sim.vs / 60 * dt * 4);
    sim.rate = 1091 * Math.tan(sim.bank * Math.PI / 180) / Math.max(40, sim.ias);
    sim.hdg = (sim.hdg + sim.rate * dt * 2 + 360) % 360;
    sim.slip = lerp(sim.slip, (sim.bank - prevBank) / Math.max(dt, .001) * -.35, dt * 3);
    G.asi.setAttribute('transform', `rotate(${asiAng(sim.ias).toFixed(2)})`);
    G.a1.setAttribute('transform', `rotate(${((sim.alt % 10000) / 10000 * 360).toFixed(2)})`);
    G.a2.setAttribute('transform', `rotate(${((sim.alt % 1000) / 1000 * 360).toFixed(2)})`);
    G.vsi.setAttribute('transform', `rotate(${vsiAng(sim.vs).toFixed(2)})`);
    G.card.setAttribute('transform', `rotate(${(-sim.hdg).toFixed(2)})`);
    G.tc.setAttribute('transform', `rotate(${clamp(sim.rate / 3 * 20, -40, 40).toFixed(2)})`);
    G.ball.setAttribute('cx', clamp(sim.slip, -38, 38).toFixed(2));
    G.hor.setAttribute('transform', `rotate(${(-sim.bank).toFixed(2)}) translate(0 ${(sim.pitch * 3).toFixed(2)})`);
    G.bank.setAttribute('transform', `rotate(${(-sim.bank).toFixed(2)})`);
    R.ias.textContent = Math.round(sim.ias);
    R.alt.textContent = Math.round(sim.alt);
    R.hdg.textContent = String(Math.round(sim.hdg) || 360).padStart(3, '0');
    R.vs.textContent = Math.round(sim.vs / 10) * 10;
    R.rate.textContent = Math.abs(sim.rate).toFixed(1);
    R.rate.classList.toggle('std', Math.abs(Math.abs(sim.rate) - 3) < .35);
  }
  requestAnimationFrame(simTick);
}
requestAnimationFrame(simTick);
const gInfo = {
  asi: ['Airspeed indicator', 'PITOT-STATIC', 'Speed through the air in knots — not over the ground. It compares ram air from the pitot tube with still air from the static port.', 'White arc: flap range. Green: normal operation. Yellow: caution, smooth air only. Red line: never exceed.'],
  ai: ['Attitude indicator', 'GYROSCOPIC', 'The artificial horizon: pitch and bank relative to the real one. Blue above, earth below.', 'In cloud it becomes the primary instrument; on a clear day, the real horizon outside is still best.'],
  alt: ['Altimeter', 'STATIC', 'Altitude above mean sea level. The long hand counts hundreds of feet, the short hand thousands.', 'Set the Kollsman window to the local altimeter setting from ATIS or ATC — otherwise it misleads.'],
  tc: ['Turn coordinator', 'GYROSCOPIC · ELECTRIC', 'The miniature aircraft shows rate of turn. Wings on the L or R mark: standard rate, 3° a second, a full circle in two minutes.', 'The ball shows coordination. Ball to one side? Step on the ball — add rudder on that side.'],
  hi: ['Heading indicator', 'GYROSCOPIC', 'A steady, readable compass card showing where the nose points.', 'Gyros precess, so realign it with the magnetic compass roughly every fifteen minutes in level flight.'],
  vsi: ['Vertical speed', 'STATIC', 'Rate of climb or descent in hundreds of feet per minute.', 'It lags a few seconds behind reality — use it for trends and hold pitch with the attitude indicator.'],
};
$$('.gauge').forEach(g => g.addEventListener('click', () => {
  $$('.gauge').forEach(x => x.classList.toggle('sel', x === g));
  const [t, k, a, b] = gInfo[g.dataset.g], box = $('#ginfo');
  box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  box.innerHTML = `<span class="kind">${k}</span><h4>${t}</h4><p>${a}</p><p>${b}</p>`;
  if (isPhone()) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}));

/* ==========================================================
   RADIO
   ========================================================== */
const PH = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
  0: 'Zero', 1: 'One', 2: 'Two', 3: 'Tree', 4: 'Four', 5: 'Fife', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Niner' };
const LET = Object.keys(PH).filter(k => isNaN(k));
const phon = $('#phon');
phon.innerHTML = LET.map(k => `<button class="ph" data-k="${k}" aria-label="${k} — ${PH[k]}"><b>${k}</b><span>${PH[k]}</span></button>`).join('');
$$('.ph', phon).forEach(b => b.addEventListener('click', () => {
  if ('speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(PH[b.dataset.k]); u.rate = .9; speechSynthesis.speak(u); }
}));
$('#nameIn').addEventListener('input', e => {
  const v = e.target.value.toUpperCase();
  const words = [...v].filter(c => PH[c]).map(c => PH[c]);
  $$('.ph', phon).forEach(p => p.classList.toggle('lit', v.includes(p.dataset.k)));
  $('#nameOut').innerHTML = words.length ? words.map((w, i) => `<span class="w" style="animation-delay:${i * 40}ms">${w}</span>`).join(' · ') : '<span class="muted">Mike · Alfa · Yankee …</span>';
});
const atis = $('#rbAtis');
LET.forEach(k => atis.insertAdjacentHTML('beforeend', `<option value="${k}">${PH[k]}</option>`));
const tailSay = t => [...t.toUpperCase().replace(/[^A-Z0-9]/g, '')].map(c => c === '3' ? 'Three' : c === '5' ? 'Five' : PH[c]).join(' ');
let typeTimer;
function buildCall() {
  const apt = $('#rbApt').value.trim() || 'Springfield', tail = tailSay($('#rbTail').value) || 'November One Two Three Four Sierra';
  const loc = $('#rbLoc').value.trim(), req = $('#rbReq').value, info = PH[atis.value];
  const fac = req === 'taxi' ? 'Ground' : 'Tower';
  $('#rbFac').textContent = fac.toUpperCase();
  $('#rbFreq').textContent = fac === 'Ground' ? '121.700' : '118.300';
  const want = { taxi: `${loc}, request taxi, VFR departure, with information ${info}`, takeoff: 'holding short runway two-seven, ready for departure', pattern: 'holding short runway two-seven, ready for departure, remaining in the pattern' }[req];
  const text = `“${apt} ${fac}, ${tail}, ${want}.”`;
  const out = $('#rbOut'); clearTimeout(typeTimer);
  if (reduce) { out.textContent = text; return; }
  let i = 0; const step = () => { out.innerHTML = text.slice(0, i) + '<span class="cursor"></span>'; if (i++ < text.length) typeTimer = setTimeout(step, 16); }; step();
}
['#rbApt', '#rbTail', '#rbLoc', '#rbReq', '#rbAtis'].forEach(s => $(s).addEventListener('input', buildCall));
buildCall();

/* ==========================================================
   IMSAFE
   ========================================================== */
const ims = $$('.im'), verdict = $('#verdict');
ims.forEach(b => b.addEventListener('click', () => {
  b.classList.toggle('ok');
  const left = ims.filter(x => !x.classList.contains('ok')).length;
  verdict.classList.toggle('ok', !left);
  verdict.textContent = left ? `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][left]} check${left > 1 ? 's' : ''} remaining.` : 'Fit to fly. Now check the aircraft, the weather — and your plan B.';
}));

/* ==========================================================
   COST
   ========================================================== */
const cv = id => +$(id).value;
let shown = 0, costAnim;
function cost() {
  const cur = $('#cCur').value || '$', fmt = n => cur + Math.round(n).toLocaleString();
  const hrs = cv('#cHrs'), ac = cv('#cAc'), cfi = cv('#cCfi'), dual = cv('#cDual') / 100, gnd = cv('#cGnd'), ext = cv('#cExt');
  $('#oHrs').textContent = hrs + ' h'; $('#oAc').textContent = fmt(ac); $('#oCfi').textContent = fmt(cfi);
  $('#oDual').textContent = Math.round(dual * 100) + '%'; $('#oGnd').textContent = gnd + ' h'; $('#oExt').textContent = fmt(ext);
  const parts = [hrs * ac, hrs * dual * cfi, gnd * cfi, ext], total = parts.reduce((a, b) => a + b, 0);
  $$('#cBar i').forEach((b, i) => b.style.width = (parts[i] / total * 100) + '%');
  ['#lAc', '#lCfi', '#lGnd', '#lExt'].forEach((s, i) => $(s).textContent = fmt(parts[i]));
  cancelAnimationFrame(costAnim);
  const from = shown, t0 = performance.now();
  const step = now => { const k = clamp((now - t0) / 600); shown = lerp(from, total, ease(k)); $('#cTotal').textContent = fmt(shown); if (k < 1) costAnim = requestAnimationFrame(step); };
  costAnim = requestAnimationFrame(step);
}
$$('.c-in input').forEach(i => i.addEventListener('input', cost)); cost();

/* ==========================================================
   MISTAKES
   ========================================================== */
const ERR = [
  ['Gripping the yoke', 'Fingertip pressure, small inputs, and trim to relieve the load. Overcontrolling is the most common early habit.'],
  ['Flying the instruments in visual flight', 'Most of your attention belongs outside. Set pitch against the horizon; cross-check the panel.'],
  ['Long gaps between lessons', 'Every gap means paying to relearn. Two or three lessons a week is faster and cheaper overall.'],
  ['Steering with the yoke on the ground', 'Aircraft steer with the feet — rudder pedals and brakes. The yoke positions the controls for wind.'],
  ['Arriving unprepared', 'Read the manoeuvre, watch it, chair-fly it. An aircraft is an expensive classroom.'],
  ['Racing toward solo', 'Hours are not a scoreboard. Safe and consistent matters more than early.'],
  ['Skipping the checklist', 'Memory fails under pressure. Use the checklist every time, especially when you feel you know it.'],
  ['Fearing the radio', 'Controllers expect students. Say “student pilot” on first contact, and “say again” whenever you need.'],
];
const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'];
$('#errs').innerHTML = ERR.map(([h, f], i) => `<li class="err rv" style="--d:${i * .04}s"><span class="err-n">${roman[i]}.</span><h4>${h}</h4><p>${f}</p></li>`).join('');

/* ==========================================================
   GLOSSARY
   ========================================================== */
const GLOSS = [
  ['ACS', 'Airman Certification Standards — the standards your checkride is assessed against.'],
  ['AGL', 'Above Ground Level — height above the terrain directly beneath you.'],
  ['MSL', 'Mean Sea Level — altitude above the sea; what your altimeter shows.'],
  ['ATC', 'Air Traffic Control — the controllers who keep aircraft separated.'],
  ['ATIS', 'Automatic Terminal Information Service — a looping broadcast of airport weather and runway information, identified by a phonetic letter.'],
  ['CFI', 'Certificated Flight Instructor — your teacher.'],
  ['DPE', 'Designated Pilot Examiner — the person who conducts your checkride.'],
  ['CTAF', 'Common Traffic Advisory Frequency — where pilots announce positions at airports without an operating tower.'],
  ['METAR', 'A coded routine weather observation for an airport, issued about hourly.'],
  ['TAF', 'Terminal Aerodrome Forecast — a coded forecast for an airport.'],
  ['NOTAM', 'Notice to Air Missions — temporary information such as closed runways or restricted airspace.'],
  ['VFR', 'Visual Flight Rules — flying by outside visual reference. Where every student begins.'],
  ['IFR', 'Instrument Flight Rules — flying by reference to instruments, often in cloud.'],
  ['POH', "Pilot's Operating Handbook — the aircraft's manual: speeds, limits, procedures."],
  ['Traffic pattern', 'The standard circuit around a runway: upwind, crosswind, downwind, base, final.'],
  ['Downwind', 'The pattern leg flown parallel to the runway, opposite the landing direction.'],
  ['Base', 'The leg perpendicular to the runway, just before turning final.'],
  ['Final', 'The last leg, aligned with the runway.'],
  ['Flare', 'Gently raising the nose just above the runway to slow and touch down softly.'],
  ['Go-around', 'Discontinuing a landing: full power, climb, and try again. Always a sound decision.'],
  ['Stall', 'Loss of lift when the wing exceeds its critical angle of attack. Unrelated to the engine.'],
  ['Angle of attack', 'The angle between the wing chord and the oncoming air.'],
  ['Ailerons', 'Hinged surfaces on the outer wings that roll the aircraft.'],
  ['Elevator', 'Tail surface controlling pitch.'],
  ['Rudder', 'Tail surface, worked by the feet, that yaws the nose.'],
  ['Trim', 'A tab that holds control pressure so you need not.'],
  ['Flaps', 'Trailing-edge surfaces adding lift and drag for slower, steeper approaches.'],
  ['Mixture', 'Controls the fuel–air ratio. The red knob; leaned at altitude.'],
  ['Carb heat', 'Warms intake air to clear carburettor ice, which can form even on mild, humid days.'],
  ['Squawk', 'A four-digit transponder code so ATC can identify you. 7700 signals an emergency.'],
  ['Transponder', 'A radio that answers radar interrogation with your code and altitude.'],
  ['Hobbs time', 'Engine-running time; usually what you are billed for.'],
  ['Tach time', 'RPM-based engine time used for maintenance; runs slower than Hobbs.'],
  ['Wet rate', 'Aircraft rental price that includes fuel.'],
  ['Endorsement', "An instructor's signed logbook entry authorising, for example, solo flight."],
  ['Logbook', 'Your official record of every flight.'],
  ['Sectional chart', 'The VFR aeronautical map: terrain, airports, airspace, landmarks.'],
  ['Class D airspace', 'Airspace around a towered airport; two-way radio contact required before entry.'],
  ['FBO', 'Fixed-Base Operator — the airport service centre: fuel, lounge, sometimes rentals.'],
  ['Runway numbers', 'Magnetic heading divided by ten. Runway 27 points roughly west.'],
  ['Slip', 'Crossed controls to lose height without gaining speed, or to correct for crosswind.'],
  ['Discovery flight', 'An introductory lesson to try flying with an instructor.'],
];
const gList = $('#gList');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function renderGloss(q = '') {
  const re = q ? new RegExp(`(${esc(q)})`, 'ig') : null, mk = s => re ? s.replace(re, '<mark>$1</mark>') : s;
  const hits = GLOSS.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().includes(q.toLowerCase()));
  gList.innerHTML = hits.length ? hits.map(([t, d], i) => `<div class="g-item" style="animation-delay:${Math.min(i, 12) * 25}ms"><dt>${mk(t)}</dt><dd>${mk(d)}</dd></div>`).join('')
    : `<div class="g-empty">No entry yet — ask your instructor.</div>`;
}
$('#gSearch').addEventListener('input', e => renderGloss(e.target.value.trim())); renderGloss();

/* ==========================================================
   QUIZ
   ========================================================== */
const QUIZ = [
  ['Which instrument depends on the pitot tube?', ['Altimeter', 'Airspeed indicator', 'Vertical speed indicator', 'Heading indicator'], 1, 'The airspeed indicator compares pitot (ram) pressure with static pressure. The altimeter and VSI use static pressure alone.'],
  ['In the phonetic alphabet, Q is…', ['Queen', 'Quiet', 'Quebec', 'Quarter'], 2, 'Quebec.'],
  ['The A in IMSAFE stands for…', ['Altitude', 'Alcohol', 'Airspeed', 'Attitude'], 1, 'Alcohol — the FAA minimum is eight hours bottle to throttle; many pilots set a longer personal limit.'],
  ['A wing stalls when…', ['The engine stops', 'Airspeed falls below 50 knots', 'It exceeds the critical angle of attack', 'Bank exceeds 30°'], 2, 'A stall is a matter of angle of attack, and can occur at any airspeed or attitude.'],
  ['Minimum age to fly an aeroplane solo in the US?', ['14', '16', '17', '18'], 1, 'Sixteen to solo; seventeen for the private pilot certificate.'],
  ['On the ground, a typical trainer is steered mainly with…', ['The yoke', 'Rudder pedals', 'The throttle', 'Flaps'], 1, 'Rudder pedals and differential braking.'],
  ['The heading indicator should be realigned with…', ['The GPS', 'The magnetic compass', 'The altimeter', 'The runway lights'], 1, 'Gyroscopic precession makes it drift; realign about every fifteen minutes.'],
  ['The correct order of a radio call is…', ['What you want, who you are', 'Who you are, who you are calling, what you want', 'Who you are calling, who you are, where you are, what you want', 'Where you are, what you want'], 2, 'Who, who, where, what.'],
  ['Which force directly opposes thrust?', ['Lift', 'Weight', 'Drag', 'Torque'], 2, 'Drag opposes thrust; weight opposes lift.'],
  ['Runway 09 points roughly toward…', ['North', 'East', 'South', 'West'], 1, 'Runway numbers are magnetic heading ÷ 10: 09 is 090°, east.'],
];
let qi = 0, score = 0;
const qb = $('#quizBox');
function renderQ() {
  if (qi >= QUIZ.length) {
    const pct = score / QUIZ.length;
    const msg = pct >= .9 ? 'Ready for the examiner.' : pct >= .7 ? 'A pass — the real test also asks seventy percent.' : 'A go-around. Review the chapters and try again.';
    qb.innerHTML = `<div class="q-result"><div class="big">${score}<span style="font-size:.4em;color:var(--on-dark-2)">/${QUIZ.length}</span></div><p>${msg}</p><button class="btn btn-line" id="qAgain">Begin again</button></div>`;
    $('#qAgain').onclick = () => { qi = 0; score = 0; renderQ(); };
    return;
  }
  const [q, opts, ans, exp] = QUIZ[qi];
  qb.innerHTML = `<div class="q-top"><span>QUESTION ${String(qi + 1).padStart(2, '0')} / ${QUIZ.length}</span><span>SCORE ${score}</span></div>
    <div class="q-bar"><i style="transform:scaleX(${qi / QUIZ.length})"></i></div>
    <div class="q-text">${q}</div>
    <div class="q-opts">${opts.map((o, i) => `<button class="q-opt" style="animation-delay:${i * .06}s" data-i="${i}"><b>${String.fromCharCode(65 + i)}</b>${o}</button>`).join('')}</div>`;
  $$('.q-opt', qb).forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    $$('.q-opt', qb).forEach(x => { x.disabled = true; if (+x.dataset.i === ans) x.classList.add('right'); });
    if (i === ans) score++; else b.classList.add('wrong');
    qb.insertAdjacentHTML('beforeend', `<p class="q-exp"><strong>${i === ans ? 'Correct.' : 'Not quite.'}</strong> ${exp}</p>
      <button class="btn btn-brass q-next">${qi === QUIZ.length - 1 ? 'See result' : 'Next question'}</button>`);
    $('.q-next', qb).onclick = () => { qi++; renderQ(); if (isPhone()) qb.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  });
}
renderQ();

/* ==========================================================
   BOARDING PASS
   ========================================================== */
$('#passName').addEventListener('input', e => $('#bpName').textContent = e.target.value.trim() || 'FUTURE AVIATOR');
$('#passDate').addEventListener('input', e => {
  const v = e.target.value;
  $('#bpDate').textContent = v ? new Date(v + '-01T00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }).toUpperCase() : 'SOON';
});
$('#passPrint').addEventListener('click', () => window.print());

/* ---------- Go ---------- */
setRoute(route, false);
watch();
sizeJourney();
addEventListener('load', () => { sizeJourney(); lastY = -1; });
requestAnimationFrame(frame);
})();
