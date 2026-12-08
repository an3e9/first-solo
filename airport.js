/* ==========================================================
   FIRST SOLO — the airfield (canvas)
   A distant airport seen from a hillside: two parallel runways,
   a constant stream of arrivals and departures, approach lights,
   a tower beacon and the glow of a city. The sky toggle carries
   the whole scene from night through dawn into morning.
   ========================================================== */
(() => {
'use strict';
const cv = document.getElementById('airport');
if (!cv) return;
let ctx = cv.getContext('2d', { alpha: false });
let bgA, bgB, keyA = '', keyB = '';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const R = (a, b) => a + Math.random() * (b - a);
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TAU = Math.PI * 2;

/* ---------- colour: three keyframes, night → dawn → morning ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const pal = (n, d, m) => [hex(n), hex(d), hex(m)];
const at = (p, t) => t < .5 ? mixc(p[0], p[1], t * 2) : mixc(p[1], p[2], (t - .5) * 2);
const P = {
  sky0: pal('#02040a', '#1a2142', '#6d9dcf'),
  sky1: pal('#081028', '#4f4468', '#a8c7e3'),
  sky2: pal('#18203c', '#e4895a', '#f3ddc4'),
  haze: pal('#5a3a2c', '#ffae72', '#fff3e2'),
  mtnFar: pal('#0c1224', '#5a4560', '#93a7bd'),
  mtnNear: pal('#070b17', '#2f2639', '#6f8296'),
  ground0: pal('#070a12', '#231d26', '#7d9064'),
  ground1: pal('#020307', '#0e0b11', '#46572f'),
  field: pal('#06090f', '#251f26', '#8a9470'),
  tarmac: pal('#0d1119', '#2d2932', '#34383c'),
  marking: pal('#252a33', '#6d6870', '#eeeeea'),
  bldg: pal('#0a0e16', '#2b2530', '#c3c8ce'),
  roof: pal('#121826', '#4a3f4c', '#f1f3f5'),
  glassDay: pal('#0a0e16', '#6f6272', '#5d7b94'),
  fg: pal('#010205', '#0a080d', '#566b3f'),
  body: pal('#59647a', '#a99ea8', '#f3f5f7'),
  belly: pal('#2a3140', '#5c5462', '#aeb7c2'),
  tail: pal('#2c3552', '#3a3458', '#1f2f50'),
};

/* ---------- light sprites ---------- */
function sprite(col, core = true) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const k = hex(col);
  gr.addColorStop(0, core ? 'rgba(255,255,255,1)' : rgb(k, 1));
  gr.addColorStop(.1, rgb(k, .95));
  gr.addColorStop(.3, rgb(k, .3));
  gr.addColorStop(1, rgb(k, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
const SP = {
  white: sprite('#f2f0ea'), warm: sprite('#ffd08c'), sodium: sprite('#ff9838'), red: sprite('#ff3a2c'),
  green: sprite('#3dff8f'), blue: sprite('#4a7dff'), amber: sprite('#ffb340'), soft: sprite('#ffe8c8', false),
  cyan: sprite('#9ef0e0'),
};
let lightA = 1;            // global light multiplier (falls in daylight)
function glow(sp, x, y, r, a) {
  a *= lightA;
  if (a <= .012 || r < .25 || x < -r || x > W + r || y < -r || y > H + r) return;
  ctx.globalAlpha = a > 1 ? 1 : a;
  ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
}

/* ---------- camera ---------- */
const cam = { x: 0, y: 200, z: 0, F: 1000, cx: 0, hy: 0 };
function proj(X, Y, Z) {
  const dz = Z - cam.z; if (dz < 25) return null;
  const k = cam.F / dz;
  return { x: cam.cx + (X - cam.x) * k, y: cam.hy + (cam.y - Y) * k, k, dz };
}

/* ---------- airfield layout (metres) ---------- */
const D = [-.55, -.835], NF = [-.835, .55];                         // runway heading (toward camera-left) and far-side normal
const TH1 = [2600, 4600];                                     // arrivals runway threshold
const RW1 = { th: TH1, len: 3200, w: 60 };
const RW2 = { th: [TH1[0] + NF[0] * 520, TH1[1] + NF[1] * 520], len: 3400, w: 60 };
const on = (rw, u, o = 0) => [rw.th[0] + D[0] * u + NF[0] * o, rw.th[1] + D[1] * u + NF[1] * o];
const at1 = (u, o) => on(RW1, u, o);

const fixed = [];   // static lights {X,Y,Z,sp,s,a,tw}
const addL = (p, sp, s, a = 1, Y = .6) => fixed.push({ X: p[0], Y, Z: p[1], sp, s, a, tw: Math.random() * TAU });
const flashers = [];
function buildRunway(rw, arrivals) {
  for (let u = 0; u <= rw.len; u += 60) {
    const sp = rw.len - u < 600 ? SP.amber : SP.warm;
    addL(on(rw, u, -rw.w / 2 - 2), sp, 9); addL(on(rw, u, rw.w / 2 + 2), sp, 9);
  }
  for (let u = 15; u < rw.len; u += 30) {
    const left = rw.len - u, i = Math.round(u / 30);
    addL(on(rw, u, 0), left < 300 ? SP.red : left < 900 && i % 2 ? SP.red : SP.white, 5.5, .75);
  }
  for (let o = -rw.w / 2; o <= rw.w / 2 + .1; o += 7.5) { addL(on(rw, -2, o), SP.green, 8); addL(on(rw, rw.len + 2, o), SP.red, 8); }
  for (let u = 60; u <= 900; u += 60) for (const o of [-13, -10, 10, 13]) addL(on(rw, u, o), SP.white, 4, .55);
  if (arrivals) {
    for (let u = -60; u >= -900; u -= 60) {
      for (let o = -6; o <= 6; o += 3) addL(on(rw, u, o), SP.white, 7, .85, 2);
      flashers.push(on(rw, u, 0));
    }
    for (let o = -27; o <= 27; o += 4.5) addL(on(rw, -300, o), SP.white, 7, .8, 2);
    [SP.red, SP.red, SP.white, SP.white].forEach((sp, i) => addL(on(rw, 320, -rw.w / 2 - 20 - i * 9), sp, 10, 1));
  }
}
buildRunway(RW1, true);
buildRunway(RW2, false);
// parallel taxiway between the runways + high-speed exits
for (let u = -150; u <= 3400; u += 45) { addL(at1(u, 248), SP.blue, 6, .75); addL(at1(u, 272), SP.blue, 6, .75); }
for (let u = -150; u <= 3400; u += 30) addL(at1(u, 260), SP.green, 4.5, .6);
const exits = [[1850, 2350], [2700, 3150]];
exits.forEach(([a, b]) => { for (let i = 0; i <= 16; i++) { const f = i / 16; addL(at1(lerp(a, b, f), lerp(0, 260, f)), SP.green, 4.5, .7); } });
// apron flood masts (terminal, maintenance, cargo)
const masts = [];
for (let u = 760; u <= 2460; u += 280) { const p = at1(u, 700); masts.push(p); addL(p, SP.sodium, 26, .9, 30); }
for (let u = -500; u <= 300; u += 270) { const p = at1(u, 705); masts.push(p); addL(p, SP.sodium, 20, .8, 26); }
for (let u = 320; u <= 1080; u += 250) { const p = at1(u, -150); masts.push(p); addL(p, SP.sodium, 22, .85, 26); }
// taxiway Bravo, the gate lead-in line and the holding point
for (let u = -100; u <= 2950; u += 45) { addL(at1(u, 608), SP.blue, 6, .75); addL(at1(u, 632), SP.blue, 6, .75); }
for (let u = -100; u <= 2950; u += 30) addL(at1(u, 620), SP.green, 4.5, .6);
for (let o = 650; o <= 860; o += 30) addL(at1(1900, o), SP.green, 4.5, .6);
for (let u = -15; u <= 15; u += 5) addL(at1(u, 585), SP.red, 5, 1);
// taxiway guidance signs
[[1880, 642], [92, 642], [2060, 290], [2880, 290], [-34, 600]].forEach(([u, o]) => { addL(at1(u, o), SP.amber, 5, .9, 2); addL(at1(u + 8, o), SP.red, 4, .7, 2); });
// landside road and car park lamps, airside service road
for (let u = 650; u <= 3250; u += 90) addL(at1(u, 1062), SP.sodium, 12, .7, 10);
for (let u = 2330; u <= 2880; u += 85) for (let o = 1130; o <= 1300; o += 60) addL(at1(u, o), SP.sodium, 11, .6, 9);
for (let u = 300; u <= 3050; u += 160) addL(at1(u, -142), SP.sodium, 10, .5, 8);
// localizer array beyond the end of the arrivals runway
for (let o = -27; o <= 27; o += 6) addL(at1(RW1.len + 260, o), SP.red, 4, .7, 3);
// distant towns, roads, villages
seed = 77;
const towns = [];
for (let c = 0; c < 16; c++) {
  const cx = lerp(-16000, 17000, rnd()), cz = lerp(6500, 24000, rnd()), n = 30 + rnd() * 90 | 0, sp = 300 + rnd() * 1100;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = Math.pow(rnd(), 1.6) * sp;
    const k = rnd();
    towns.push({ X: cx + Math.cos(a) * d, Z: cz + Math.sin(a) * d * .7, sp: k < .62 ? SP.sodium : k < .92 ? SP.warm : SP.white, a: .45 + rnd() * .55, tw: rnd() * TAU });
  }
}
for (let c = 0; c < 12; c++) {            // nearer villages either side of the field
  const side = c % 2 ? 1 : -1, cx = side > 0 ? lerp(4200, 11000, rnd()) : lerp(-9000, -2600, rnd()), cz = lerp(600, 6000, rnd()), n = 14 + rnd() * 40 | 0, sp = 150 + rnd() * 450;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = Math.pow(rnd(), 1.4) * sp, k = rnd();
    towns.push({ X: cx + Math.cos(a) * d, Z: cz + Math.sin(a) * d * .6, sp: k < .5 ? SP.sodium : k < .9 ? SP.warm : SP.white, a: .4 + rnd() * .5, tw: rnd() * TAU });
  }
}
for (let r = 0; r < 6; r++) {
  const x0 = lerp(-15000, 15000, rnd()), z0 = lerp(5200, 9000, rnd()), x1 = x0 + lerp(-9000, 9000, rnd()), z1 = z0 + lerp(4000, 14000, rnd());
  const len = Math.hypot(x1 - x0, z1 - z0);
  for (let d = 0; d < len; d += 140) towns.push({ X: lerp(x0, x1, d / len), Z: lerp(z0, z1, d / len), sp: SP.sodium, a: .5, tw: rnd() * TAU });
}
// motorway between the hillside and the airfield
const ROAD_Z = 1500, cars = [];
for (let i = 0; i < 38; i++) { const dir = i % 2 ? 1 : -1; cars.push({ x: R(-9000, 9000), dir, v: R(22, 34), lane: dir > 0 ? -6 : 6 }); }
// farmland patches (visible by day)
const fields = [];
for (let i = 0; i < 90; i++) {
  const x = lerp(-9000, 12000, rnd()), z = lerp(1800, 12000, rnd()), w = 300 + rnd() * 700, d = 250 + rnd() * 600;
  const o = at1(0, 0), rel = [(x - o[0]) * D[0] + (z - o[1]) * D[1], (x - o[0]) * NF[0] + (z - o[1]) * NF[1]];
  if (rel[0] > -1300 && rel[0] < 3800 && rel[1] > -250 && rel[1] < 1150) continue;   // keep the airfield clear
  fields.push({ x, z, w, d, tone: rnd() });
}

/* ---------- offscreen layers (rebuilt on resize) ---------- */
let W = 0, H = 0, DPR = 1, starsCv, mwCv, mtnA = [], mtnB = [], city = [], fgPts = [], trees = [];
const bright = [];
const cloudSp = [];
function cloudSprite(col, s) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 170;
  const g = c.getContext('2d'); seed = s;
  for (let i = 0; i < 34; i++) {
    const x = 70 + rnd() * 500, y = 80 + (rnd() - .5) * 50 * (1 - Math.abs(x - 320) / 320), r = 26 + rnd() * 52;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgb(hex(col), .26)); gr.addColorStop(1, rgb(hex(col), 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}
for (let i = 0; i < 3; i++) cloudSp.push({ dark: cloudSprite('#141b2c', 10 + i), warm: cloudSprite('#ffa77e', 10 + i), lit: cloudSprite('#ffffff', 10 + i), moon: cloudSprite('#8d9bbd', 10 + i) });
const clouds = [
  { x: .08, y: .2, w: .55, i: 0, v: 4 }, { x: .62, y: .12, w: .45, i: 1, v: 3 }, { x: .38, y: .34, w: .7, i: 2, v: 6 },
  { x: .86, y: .42, w: .5, i: 0, v: 5 }, { x: -.1, y: .46, w: .6, i: 1, v: 7 },
];

function layout() {
  W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
  DPR = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H)));
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  bgA = document.createElement('canvas'); bgB = document.createElement('canvas');
  bgA.width = bgB.width = cv.width; bgA.height = bgB.height = cv.height; keyA = keyB = '';
  seed = 4242;
  // stars
  const SH = Math.round(H * .8);
  starsCv = document.createElement('canvas'); starsCv.width = Math.round(W * DPR); starsCv.height = Math.round(SH * DPR);
  let g = starsCv.getContext('2d'); g.scale(DPR, DPR);
  bright.length = 0;
  const n = Math.round(W * SH / 1500);
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * SH, m = rnd();
    if (m > .975) { const c = rnd(); bright.push({ x, y, r: .8 + rnd() * 1.2, ph: rnd() * TAU, sp: .5 + rnd() * 1.6, c: c < .2 ? '#cddcff' : c < .35 ? '#ffe0c2' : '#fffaf2' }); continue; }
    g.fillStyle = `rgba(232,234,255,${(.12 + m * .6).toFixed(2)})`;
    const s = m > .85 ? 1.3 : .8; g.fillRect(x, y, s, s);
  }
  // milky way band
  mwCv = document.createElement('canvas'); mwCv.width = Math.round(W * DPR); mwCv.height = Math.round(SH * DPR);
  g = mwCv.getContext('2d'); g.scale(DPR, DPR);
  g.translate(W * .55, SH * .42); g.rotate(-.42);
  const span = Math.hypot(W, SH) * .7;
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - .5) * span * 2, y = (rnd() - .5) * SH * .12, r = SH * (.06 + rnd() * .12);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = rnd() < .3;
    gr.addColorStop(0, warm ? 'rgba(255,214,190,.07)' : 'rgba(170,185,255,.06)'); gr.addColorStop(1, 'rgba(160,170,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i++) {
    const x = (rnd() - .5) * span * 2, y = (rnd() + rnd() + rnd() - 1.5) * SH * .09;
    g.fillStyle = `rgba(230,232,255,${(rnd() * .5).toFixed(2)})`; g.fillRect(x, y, .7, .7);
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - .5) * span * 1.6, y = (rnd() - .4) * SH * .03, r = SH * (.02 + rnd() * .05);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // mountain ridges (as fractions of H)
  const ridge = (amp, f, ph) => { const a = []; for (let x = -.3; x <= 1.3; x += .006) a.push([x, amp * (.5 + .3 * Math.sin(x * f + ph) + .18 * Math.sin(x * f * 2.7 + ph * 2) + .08 * Math.sin(x * f * 7.1 + ph))]); return a; };
  mtnA = ridge(.07, 7, 1.2); mtnB = ridge(.04, 11, 3.4);
  // skyline at the horizon
  city = [];
  const addCity = (x0, x1, hmax) => {
    for (let x = x0; x < x1;) {
      const w = (.006 + rnd() * .014), mid = 1 - Math.abs((x - (x0 + x1) / 2) / ((x1 - x0) / 2));
      const h = (.004 + Math.pow(rnd(), 2) * hmax) * (.35 + mid * .9);
      const win = [];
      const cols = Math.max(1, Math.floor(w * W / 4)), rows = Math.max(1, Math.floor(h * H / 4));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (rnd() < .3) win.push([c, r, rnd()]);
      city.push({ x, w, h, win, cols, rows, beacon: h > hmax * .6 && rnd() < .5 });
      x += w + rnd() * .004;
    }
  };
  addCity(-.05, .34, .05); addCity(.9, 1.1, .025);
  // foreground hillside
  fgPts = []; for (let x = -.02; x <= 1.02; x += .01) fgPts.push([x, .035 * Math.sin(x * 5.3 + .4) + .02 * Math.sin(x * 13 + 1) + (x < .3 ? .03 * (1 - x / .3) : 0)]);
  trees = [[.035, .14], [.06, .1], [.92, .11], [.95, .16], [.975, .09]];
}

/* ---------- traffic ---------- */
const planes = [], smoke = [];
let arrivals = 137 + (Math.random() * 30 | 0), departures = 129 + (Math.random() * 30 | 0);
const TS = reduce ? 1.6 : 3.2;          // time compression
const GS = Math.tan(4.2 * Math.PI / 180);
// departures push back from the central pier, taxi along Bravo and line up on the departure runway
const TAXI = [[1900, 860], [1900, 620], [70, 620], [0, 572], [0, 520]];
const taxiCum = []; let TL = 0;
for (let i = 1; i < TAXI.length; i++) { TL += Math.hypot(TAXI[i][0] - TAXI[i - 1][0], TAXI[i][1] - TAXI[i - 1][1]); taxiCum.push(TL); }
function taxiAt(d) {
  let prev = 0;
  for (let i = 1; i < TAXI.length; i++) {
    const L = taxiCum[i - 1];
    if (d <= L || i === TAXI.length - 1) {
      const a = TAXI[i - 1], b = TAXI[i], f = clamp((d - prev) / (L - prev || 1));
      return { u: lerp(a[0], b[0], f), o: lerp(a[1], b[1], f), du: b[0] - a[0], dof: b[1] - a[1] };
    }
    prev = L;
  }
}
function arrival(u) {
  const p = { kind: 'arr', u, v: 76, off: 0, al: 1, ph: Math.random() * TAU, td: u > 260 };
  if (u > 260) p.v = Math.max(14, Math.sqrt(Math.max(0, 70 * 70 - 2 * 1.35 * (u - 260))));
  planes.push(p);
}
function depTaxi(d = 0) {
  planes.push({ kind: 'dep', phase: 'taxi', d, v: d > 0 ? 9 : 0, u: 0, alt: 0, pitch: 0, roll: 0, gear: true, hold: 0, al: d > 0 ? 1 : 0, ph: Math.random() * TAU, air: false });
}
function depRoll(u) {
  const p = { kind: 'dep', phase: 'roll', d: TL, u, v: 0, alt: 0, pitch: 0, roll: 0, hold: 0, al: 1, ph: Math.random() * TAU, air: false, gear: true };
  const lift = 1500;
  if (u < lift) p.v = Math.sqrt(2 * 2 * u);
  else { const b = on(RW2, lift, 0); p.v = 100; p.air = true; p.alt = (u - lift) * .13; p.pitch = 13; p.gam = 7.5; p.hd = 0; p.X = b[0] + D[0] * (u - lift); p.Z = b[1] + D[1] * (u - lift); p.gear = p.alt < 45; p.dist = 0; }
  planes.push(p);
}
[-8200, -5000, -1900, 1150].forEach(arrival);
depRoll(2600); depTaxi(TL - 260); depTaxi(TL - 900);
let nextArr = R(9, 13), nextDep = R(4, 7);

// ground vehicles: tugs and baggage trains on the apron, ops cars, landside traffic
const VP = { apron: [[760, 912], [2480, 912]], near: [[260, -128], [3080, -128]], land: [[650, 1078], [3250, 1078]], cargo: [[320, -400], [1080, -400]], hangar: [[-520, 735], [320, 735]] };
const vehicles = [];
const VCOL = ['#c9ccd2', '#7d1f22', '#1e2a44', '#d8d4c8', '#3b3f45', '#8a8f96'];
const addV = (path, n, kind, v) => { for (let i = 0; i < n; i++) vehicles.push({ path: VP[path], f: Math.random(), dir: Math.random() < .5 ? 1 : -1, v: v * R(.7, 1.25), kind, ph: Math.random(), col: VCOL[i % VCOL.length], lane: kind === 'car' ? 0 : R(-6, 6) }); };
addV('apron', 9, 'tug', 6); addV('near', 4, 'ops', 9); addV('land', 20, 'car', 13); addV('cargo', 4, 'tug', 5); addV('hangar', 3, 'tug', 5);

function update(dt) {
  const sdt = dt * TS;
  nextArr -= dt; nextDep -= dt;
  if (nextArr <= 0) { arrival(-9800); nextArr = R(10, 15); }
  if (nextDep <= 0) {
    const gateBusy = planes.some(p => p.kind === 'dep' && p.phase === 'taxi' && p.d < 300);
    if (!gateBusy) { depTaxi(0); nextDep = R(12, 17); } else nextDep = 2;
  }
  const runwayBusy = planes.some(q => q.kind === 'dep' && (q.phase === 'hold' || (q.phase === 'roll' && !q.air)));
  for (const p of planes) {
    if (p.kind === 'arr') {
      if (p.u < 260) p.v = 76;
      else {
        if (!p.td) { p.td = true; arrivals++; for (let i = 0; i < 7; i++) smoke.push({ u: p.u + R(-10, 6), o: R(-6, 6), y: R(0, 3), age: R(0, .3), vy: R(.5, 2) }); }
        p.v = Math.max(13, p.v - 1.35 * sdt);
      }
      if (p.u > 2050 && p.off < 260) p.off = Math.min(260, p.off + p.v * .62 * sdt);
      if (p.off >= 220) p.al -= dt * .35;
      p.u += p.v * sdt * (p.u > 2050 ? .8 : 1);
    } else if (p.phase === 'taxi') {
      p.al = Math.min(1, p.al + dt * .7);
      let tv = 9;
      for (const q of planes) if (q !== p && q.kind === 'dep' && (q.phase === 'taxi' || q.phase === 'hold') && q.d > p.d && q.d - p.d < 210) tv = 0;
      if (TL - p.d < 40 && runwayBusy) tv = 0;
      p.v += clamp(tv - p.v, -3 * sdt, 1.5 * sdt);
      p.d = Math.min(TL, p.d + p.v * sdt);
      if (p.d >= TL && !runwayBusy) { p.phase = 'hold'; p.hold = 1.6; }
    } else if (p.phase === 'hold') {
      p.hold -= dt; if (p.hold <= 0) { p.phase = 'roll'; p.u = 0; p.v = 0; }
    } else {
      if (!p.air) {
        p.v = Math.min(95, p.v + 2 * sdt);                                  // take-off roll
        if (p.v > 70) p.pitch = Math.min(8.5, p.pitch + 3 * sdt);           // rotate about the main gear
        p.u += p.v * sdt;
        if (p.v >= 76 && p.pitch >= 6.5) { const b = on(RW2, p.u, 0); p.air = true; p.X = b[0]; p.Z = b[1]; p.hd = 0; p.gam = 0; p.dist = 0; departures++; }
      } else {
        p.v = Math.min(125, p.v + 1.1 * sdt);
        p.gam = Math.min(7.5, p.gam + 2 * sdt);                             // climb angle builds after lift-off
        p.pitch = Math.min(13.5, p.pitch + 1.4 * sdt);
        p.alt += p.v * Math.sin(p.gam * Math.PI / 180) * sdt;
        if (p.alt > 45) p.gear = false;                                    // positive rate, gear up
        if (p.alt > 300 && p.hd < 40) { p.hd = Math.min(40, p.hd + 2.2 * sdt); p.roll = Math.min(22, p.roll + 6 * sdt); }
        else if (p.hd >= 40) p.roll = Math.max(0, p.roll - 6 * sdt);       // roll out on the new heading
        const a = p.hd * Math.PI / 180, hx = D[0] * Math.cos(a) + NF[0] * Math.sin(a), hz = D[1] * Math.cos(a) + NF[1] * Math.sin(a);
        const hv = p.v * Math.cos(p.gam * Math.PI / 180) * sdt;
        p.X += hx * hv; p.Z += hz * hv; p.hx = hx; p.hz = hz; p.dist += hv;
      }
    }
  }
  for (let i = planes.length - 1; i >= 0; i--) {
    const p = planes[i];
    if (p.al <= 0 || p.u > 14000 || p.dist > 15000) planes.splice(i, 1);
  }
  for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.age += dt; s.y += s.vy * dt * 3; s.u += 8 * dt; if (s.age > 2.6) smoke.splice(i, 1); }
  for (const c of vehicles) {
    const L = Math.hypot(c.path[1][0] - c.path[0][0], c.path[1][1] - c.path[0][1]);
    c.f += c.dir * c.v * sdt / L;
    if (c.f > 1) { c.f = 1; c.dir = -1; } else if (c.f < 0) { c.f = 0; c.dir = 1; }
  }
}
function planeState(p) {
  if (p.kind === 'arr') {
    const base = at1(p.u, p.off);
    let alt, pitch;
    if (p.u < -420) { alt = -p.u * GS; pitch = 2.5; }
    else if (p.u < 260) { const f = smooth((p.u + 420) / 680); alt = lerp(420 * GS, 0, f); pitch = lerp(2.5, 6, f); }
    else { alt = 0; pitch = 6 * (1 - smooth((p.u - 260) / 520)); }      // mains first, then the nose comes down
    const turn = p.off / 260;
    const hx = D[0] * (1 - turn) + NF[0] * turn, hz = D[1] * (1 - turn) + NF[1] * turn, hl = Math.hypot(hx, hz);
    return { X: base[0], Z: base[1], Y: alt, hx: hx / hl, hz: hz / hl, pitch, roll: 0, gear: true, ll: 1, al: clamp(p.al) };
  }
  if (p.phase !== 'roll') {
    const q = taxiAt(p.phase === 'hold' ? TL : p.d), b = at1(q.u, q.o);
    let hx = D[0], hz = D[1];
    if (p.phase === 'taxi') { const l = Math.hypot(q.du, q.dof) || 1; hx = (D[0] * q.du + NF[0] * q.dof) / l; hz = (D[1] * q.du + NF[1] * q.dof) / l; }
    return { X: b[0], Z: b[1], Y: 0, hx, hz, pitch: 0, roll: 0, gear: true, ll: .5, al: clamp(p.al) };
  }
  if (p.air) return { X: p.X, Z: p.Z, Y: p.alt, hx: p.hx || D[0], hz: p.hz || D[1], pitch: p.pitch, roll: p.roll, gear: p.gear, ll: p.alt < 600 ? 1 : 0, al: clamp(p.al) };
  const base = on(RW2, p.u, 0);
  return { X: base[0], Z: base[1], Y: 0, hx: D[0], hz: D[1], pitch: p.pitch, roll: 0, gear: true, ll: 1, al: clamp(p.al) };
}

/* ---------- aircraft: a small 3D twin-engine airliner ----------
   Model units: length 1 (nose +x, up +y, starboard +z). The origin of
   rotation is the main-gear contact point, so the nose lifts about the
   main wheels on rotation and the mains touch first on landing. */
const PS = 88;               // drawn length in metres (larger than life so it reads from the hillside)
const HEX = 6;
const PIV = [-.02, -.085, 0];
const MODEL = (() => {
  const polys = [];
  const FUS = [[.5, 0, -.006], [.475, .02, -.001], [.43, .037, .002], [.37, .045, .003], [-.3, .045, .003], [-.42, .031, .013], [-.5, .009, .03]];
  const ring = (x, r, c, cz = 0) => { const a = []; for (let k = 0; k < HEX; k++) { const an = (k + .5) / HEX * TAU; a.push([x, c + r * 1.06 * Math.cos(an), cz + r * Math.sin(an)]); } return a; };
  const rings = FUS.map(([x, r, c]) => ring(x, r, c));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < HEX; k++) {
    const k2 = (k + 1) % HEX, ctr = [(FUS[i][0] + FUS[i + 1][0]) / 2, (FUS[i][2] + FUS[i + 1][2]) / 2, 0];
    polys.push({ pts: [rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]], kind: 'body', ctr, part: 'fus', seg: k });
  }
  for (const s of [-1, 1]) {
    const sd = s < 0 ? 'l' : 'r';
    polys.push({ pts: [[.11, -.026, .04 * s], [-.12, -.006, .47 * s], [-.2, -.006, .47 * s], [-.1, -.026, .04 * s]], kind: 'wing', part: 'w' + sd });
    polys.push({ pts: [[-.15, -.006, .47 * s], [-.19, .042, .476 * s], [-.215, .042, .476 * s], [-.2, -.006, .47 * s]], kind: 'tail', part: 'w' + sd });
    polys.push({ pts: [[-.36, .017, .02 * s], [-.455, .024, .17 * s], [-.497, .024, .17 * s], [-.476, .017, .02 * s]], kind: 'wing', part: 's' + sd });
    const ez = .17 * s, ey = -.058, er = .023;
    const r0 = ring(.1, er, ey, ez), r1 = ring(-.035, er * .92, ey, ez);
    for (let k = 0; k < HEX; k++) { const k2 = (k + 1) % HEX; polys.push({ pts: [r0[k], r0[k2], r1[k2], r1[k]], kind: 'engine', ctr: [.03, ey, ez], part: 'e' + sd }); }
    polys.push({ pts: r0, kind: 'intake', ctr: [0, ey, ez], part: 'e' + sd });
    polys.push({ pts: [[.06, -.036, ez], [-.04, -.03, ez], [-.04, -.04, ez], [.04, -.046, ez]], kind: 'engine', part: 'e' + sd });
  }
  polys.push({ pts: [[-.33, .047, 0], [-.455, .21, 0], [-.505, .21, 0], [-.5, .032, 0]], kind: 'tail', part: 'fin' });
  return polys;
})();
const SUNV = (() => { const v = [.55, .7, .45], l = Math.hypot(...v); return v.map(c => c / l); })();

function drawPlane(X, Y, Z, hx, hz, pitch, o, t, T) {
  const c0 = proj(X, Y, Z); if (!c0 || c0.dz < 160) return null;
  const k0 = c0.k * PS;
  if (c0.x < -k0 * 1.5 || c0.x > W + k0 * 1.5 || c0.y < -k0 * 1.5 || c0.y > H + k0 * 1.5) return c0;
  const fade = (o.al == null ? 1 : o.al) * clamp((c0.dz - 160) / 220);
  if (fade <= .01) return c0;
  const th = pitch * Math.PI / 180, ph = (o.roll || 0) * Math.PI / 180;
  const ct = Math.cos(th), st = Math.sin(th), cr = Math.cos(ph), sr = Math.sin(ph);
  const rx = hz, rz = -hx;                         // starboard direction in world X/Z
  // local -> world (relative to the wheels), as a direction or a point
  const rot = (x, y, z) => {
    const y1 = y * cr - z * sr, z1 = y * sr + z * cr;
    const x2 = x * ct - y1 * st, y2 = x * st + y1 * ct;
    return [hx * x2 + rx * z1, y2, hz * x2 + rz * z1];
  };
  const wp = p => { const d = rot((p[0] - PIV[0]) * PS, (p[1] - PIV[1]) * PS, (p[2] - PIV[2]) * PS); return [X + d[0], Y + d[1], Z + d[2]]; };
  const pp = p => { const w = wp(p); return proj(w[0], w[1], w[2]); };
  const camX = cam.x, camY = cam.y, camZ = cam.z;

  // ground shadow in daylight
  if (SUN > .05 && Y < 300) {
    const sa = .26 * SUN * (1 - Y / 300) * fade;
    ctx.fillStyle = `rgba(24,32,20,${sa.toFixed(3)})`;
    const sh = p => { const w = wp(p); return proj(w[0] + w[1] * .35, 0, w[2] + w[1] * .25); };
    for (const s of [-1, 1]) quad(sh([.11, 0, .04 * s]), sh([-.12, 0, .47 * s]), sh([-.2, 0, .47 * s]), sh([-.1, 0, .04 * s]));
    quad(sh([.5, 0, 0]), sh([.37, 0, .045]), sh([-.5, 0, .01]), sh([.37, 0, -.045]));
  }

  const body = at(P.body, t), belly = at(P.belly, t), tail = at(P.tail, t);
  const COL = { body, wing: mixc(body, [150, 156, 166], .3), engine: mixc(tail, body, .18), intake: [22, 26, 32], tail };
  const amb = lerp(.5, .55, t), dif = lerp(.42, .55, t);
  const faces = [];
  for (const f of MODEL) {
    const w = f.pts.map(wp);
    let cx = 0, cy = 0, cz = 0; for (const q of w) { cx += q[0]; cy += q[1]; cz += q[2]; } cx /= w.length; cy /= w.length; cz /= w.length;
    const vx = camX - cx, vy = camY - cy, vz = camZ - cz;
    let n;
    if (f.ctr) {
      let lx = 0, ly = 0, lz = 0; for (const q of f.pts) { lx += q[0]; ly += q[1]; lz += q[2]; } lx /= f.pts.length; ly /= f.pts.length; lz /= f.pts.length;
      n = f.kind === 'intake' ? rot(1, 0, 0) : rot(lx - f.ctr[0], ly - f.ctr[1], lz - f.ctr[2]);
      if (n[0] * vx + n[1] * vy + n[2] * vz <= 0) continue;
    } else {
      const a = w[0], b = w[1], d = w[3];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (n[0] * vx + n[1] * vy + n[2] * vz < 0) n = [-n[0], -n[1], -n[2]];
    }
    const nl = Math.hypot(n[0], n[1], n[2]) || 1;
    const lam = Math.max(0, (n[0] * SUNV[0] + n[1] * SUNV[1] + n[2] * SUNV[2]) / nl);
    const down = Math.max(0, -n[1] / nl);
    const pts = w.map(q => proj(q[0], q[1], q[2]));
    if (!pts.every(Boolean)) continue;
    let base = COL[f.kind];
    if (f.kind === 'body' && f.seg >= 1 && f.seg <= 3) base = mixc(tail, body, .12);   // First Solo livery: navy below the brass cheatline
    const I = f.kind === 'intake' ? 1 : amb + dif * lam;
    faces.push({ z: Math.hypot(vx, vy, vz), pts, col: [Math.min(255, base[0] * I), Math.min(255, base[1] * I), Math.min(255, base[2] * I)] });
  }
  faces.sort((A, B) => B.z - A.z);
  ctx.globalAlpha = fade;
  for (const f of faces) {
    ctx.fillStyle = rgb(f.col);
    ctx.beginPath(); ctx.moveTo(f.pts[0].x, f.pts[0].y);
    for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
    ctx.closePath(); ctx.fill();
    if (k0 > 30) { ctx.strokeStyle = rgb(f.col); ctx.lineWidth = .6; ctx.stroke(); }   // seal hairline gaps
  }
  // cabin and cockpit windows on the side facing us
  if (k0 > 26) {
    const side = (() => { const n = rot(0, 0, 1); const m = wp([0, .02, 0]); return (n[0] * (camX - m[0]) + n[1] * (camY - m[1]) + n[2] * (camZ - m[2])) > 0 ? 1 : -1; })();
    const a = pp([.33, .016, .046 * side]), b = pp([-.29, .016, .046 * side]);
    if (a && b) {
      ctx.strokeStyle = t < .5 ? `rgba(255,214,150,${(.85 * (1 - t * 2)).toFixed(2)})` : 'rgba(40,52,70,.75)';
      ctx.lineWidth = Math.max(.6, k0 * .007); ctx.setLineDash([k0 * .006, k0 * .009]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    const w0 = pp([.455, .022, .02 * side]), w1 = pp([.42, .03, .036 * side]), w2 = pp([.42, .016, .044 * side]), w3 = pp([.46, .012, .026 * side]);
    if (w0 && w1 && w2 && w3) { ctx.fillStyle = 'rgba(16,22,32,.9)'; quad(w0, w1, w2, w3); }
    // cheatline in the brand brass
    const s0 = pp([.36, .004, .047 * side]), s1 = pp([-.3, .004, .047 * side]);
    if (s0 && s1 && t > .2) { ctx.strokeStyle = `rgba(184,149,90,${(.85 * smooth((t - .2) / .5)).toFixed(2)})`; ctx.lineWidth = Math.max(.5, k0 * .006); ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke(); }
  }
  // landing gear
  if (o.gear !== false && k0 > 18) {
    ctx.strokeStyle = 'rgba(40,44,52,.95)'; ctx.fillStyle = 'rgba(18,20,24,.95)'; ctx.lineWidth = Math.max(.6, k0 * .006);
    for (const [gx, gz] of [[-.02, -.05], [-.02, .05], [.37, 0]]) {
      const a = pp([gx, -.03, gz]), b = pp([gx, -.078, gz]); if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(.8, k0 * .008), 0, TAU); ctx.fill();
    }
  }
  // lights
  ctx.globalCompositeOperation = 'lighter';
  const keep = lightA; lightA = lerp(1, .6, t);
  const ls = clamp(k0 * .018, 1.3, 7);
  const L = p => pp(p);
  if (o.ll > 0) {
    const g = (o.glare || 1) * clamp(k0 * .05, 3.4, 20);
    for (const p of [[.07, -.035, -.06], [.07, -.035, .06], [.4, -.07, 0]]) {
      const q = L(p); if (!q) continue;
      glow(SP.white, q.x, q.y, g * 3.6, .22 * fade * o.ll);
      glow(SP.white, q.x, q.y, g, fade * o.ll);
    }
  }
  if (o.lit) {
    const pt = L([-.16, -.006, -.47]), sb = L([-.16, -.006, .47]), tl = L([-.5, .03, 0]);
    if (pt) glow(SP.red, pt.x, pt.y, ls * 2.4, fade);
    if (sb) glow(SP.green, sb.x, sb.y, ls * 2.4, fade);
    if (tl) glow(SP.white, tl.x, tl.y, ls * 1.6, .7 * fade);
    const bc = (T * 1.1 + o.ph) % 1;
    if (bc < .12) for (const p of [[0, .05, 0], [0, -.045, 0]]) { const q = L(p); if (q) glow(SP.red, q.x, q.y, ls * 3.2, fade * (1 - bc / .12)); }
    const sc = (T * .8 + o.ph * .7) % 1;
    if (sc < .05 || (sc > .11 && sc < .15)) for (const q of [pt, sb, tl]) if (q) glow(SP.white, q.x, q.y, ls * 4.4, fade);
  }
  if (t < .8) { const q = L([-.44, .13, 0]); if (q) glow(SP.warm, q.x, q.y, k0 * .09, .35 * fade * (1 - t)); }
  lightA = keep;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  return c0;
}

/* ---------- small helpers for ground geometry ---------- */
function quad(a, b, c2, d) {
  if (!a || !b || !c2 || !d) return false;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  return true;
}
const pg = (p, Y = 0) => proj(p[0], Y, p[1]);
function strip(rw, u0, u1, o0, o1, step = 150) {
  for (let u = u0; u < u1; u += step) {
    const e = Math.min(u + step + 2, u1);
    quad(pg(on(rw, u, o0)), pg(on(rw, e, o0)), pg(on(rw, e, o1)), pg(on(rw, u, o1)));
  }
}
function line3(a, b, w) {
  const p = pg(a), q = pg(b); if (!p || !q) return;
  ctx.lineWidth = Math.max(.5, w * (p.k + q.k) / 2);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
}
let SUN = 0;          // daylight, 0..1: drives shadows and outlines
function shadow(u0, u1, o0, o1, h) {
  if (SUN < .05) return;
  ctx.fillStyle = `rgba(28,36,22,${(.3 * SUN).toFixed(3)})`;
  quad(pg(at1(u0, o0)), pg(at1(u1 + h * 1.5, o0)), pg(at1(u1 + h * 1.5, o1 + h * .3)), pg(at1(u0, o1 + h * .3)));
}
function outline(pts) {
  if (SUN < .05 || !pts.every(Boolean)) return;
  ctx.strokeStyle = `rgba(38,46,58,${(.45 * SUN).toFixed(3)})`; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.stroke();
}
function box(u0, u1, o0, o1, h, face, roof) {
  shadow(u0, u1, o0, o1, h);
  const a0 = at1(u0, o0), a1 = at1(u1, o0), b0 = at1(u0, o1), b1 = at1(u1, o1);
  ctx.fillStyle = rgb(mixc(face, [0, 0, 0], .25));
  quad(pg(a1), pg(b1), pg(b1, h), pg(a1, h));
  ctx.fillStyle = rgb(roof); quad(pg(a0, h), pg(a1, h), pg(b1, h), pg(b0, h));
  ctx.fillStyle = rgb(face); quad(pg(a0), pg(a1), pg(a1, h), pg(a0, h));
  if (h > 6) { outline([pg(a0), pg(a1), pg(a1, h), pg(a0, h)]); outline([pg(a0, h), pg(a1, h), pg(b1, h), pg(b0, h)]); }
  return [a0, a1];
}

function seg3(a, ya, b, yb, w) {
  const p = pg(a, ya), q = pg(b, yb); if (!p || !q) return;
  ctx.lineWidth = Math.max(.4, w * p.k);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
}
// a building with an arched / vaulted roof (terminal, hangars)
function vault(u0, u1, o0, o1, h, rise, face, roof, n = 6) {
  shadow(u0, u1, o0, o1, h + rise);
  const prof = u => { const a = []; for (let i = 0; i <= n; i++) { const f = i / n; a.push(pg(at1(u, lerp(o0, o1, f)), h + rise * Math.sin(Math.PI * f))); } return a; };
  const end = prof(u1), b0 = pg(at1(u1, o0)), b1 = pg(at1(u1, o1));
  if (end.every(Boolean) && b0 && b1) {
    ctx.fillStyle = rgb(mixc(face, [0, 0, 0], .3));
    ctx.beginPath(); ctx.moveTo(b0.x, b0.y); end.forEach(p => ctx.lineTo(p.x, p.y)); ctx.lineTo(b1.x, b1.y); ctx.closePath(); ctx.fill();
  }
  for (let i = n - 1; i >= 0; i--) {
    const f0 = i / n, f1 = (i + 1) / n, y0 = h + rise * Math.sin(Math.PI * f0), y1 = h + rise * Math.sin(Math.PI * f1);
    ctx.fillStyle = rgb(mixc(roof, [0, 0, 0], .05 + .3 * f0));
    quad(pg(at1(u0, lerp(o0, o1, f0)), y0), pg(at1(u1, lerp(o0, o1, f0)), y0), pg(at1(u1, lerp(o0, o1, f1)), y1), pg(at1(u0, lerp(o0, o1, f1)), y1));
  }
  ctx.fillStyle = rgb(face); quad(pg(at1(u0, o0)), pg(at1(u1, o0)), pg(at1(u1, o0), h), pg(at1(u0, o0), h));
  outline([pg(at1(u0, o0)), pg(at1(u1, o0)), pg(at1(u1, o0), h), pg(at1(u0, o0), h)]);
}
// a storage tank
function tank(u, o, r, h, col) {
  const g = at1(u, o), b = pg(g), tp = pg(g, h); if (!b || !tp) return;
  const w = b.k * r, ry = w * clamp(cam.y / b.dz, .06, 1);
  const gr = ctx.createLinearGradient(b.x - w, 0, b.x + w, 0);
  gr.addColorStop(0, rgb(mixc(col, [255, 255, 255], .18))); gr.addColorStop(1, rgb(mixc(col, [0, 0, 0], .4)));
  ctx.fillStyle = gr;
  ctx.fillRect(b.x - w, tp.y, w * 2, b.y - tp.y);
  ctx.beginPath(); ctx.ellipse(b.x, b.y, w, ry, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = rgb(mixc(col, [255, 255, 255], .1));
  ctx.beginPath(); ctx.ellipse(tp.x, tp.y, w, ry, 0, 0, TAU); ctx.fill();
}
// aircraft on stand: [u, off, heading]  heading 0 = nose to the terminal, -1 / 1 = nose to the pier
const GATES = [];
for (const up of [1000, 1600, 2200]) GATES.push([up + 96, 800, -1], [up - 96, 800, 1]);
GATES.push([1300, 885, 0], [-330, 730, 0], [40, 730, 0], [760, -300, 1]);

/* ---------- state ---------- */
let prog = 0, target = 0, visible = true, T = 0;
let dayT = 0, dayFrom = 0, dayTo = 0, dayStart = 0;
const DAY_DUR = reduce ? .01 : 3.4;
let shoot = null, nextShoot = R(4, 9), cruiser = { x: -.1, y: .16, v: .012 };
const birds = Array.from({ length: 9 }, (_, i) => ({ dx: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14 + R(-3, 3), dy: Math.ceil(i / 2) * 9 + R(-3, 3), ph: R(0, TAU) }));
let flockX = -.2;

/* ---------- render ---------- */
function draw() {
  const t = dayT;
  SUN = smooth((t - .35) / .65);
  const night = 1 - smooth(t / .55);
  const Lv = 1 - .88 * smooth((t - .12) / .7), lr = 1 - .6 * smooth(t);      // airfield lights
  const Lt = 1 - smooth((t - .05) / .55);           // towns / windows
  const portrait = H > W * 1.05;
  const a = smooth(prog / .7), b = smooth((prog - .58) / .42);
  cam.F = Math.max(W * 1.02, H * (portrait ? .85 : .8));
  cam.cx = W * .5 - cam.F * (portrait ? .36 : .28);
  cam.x = lerp(560, 760, a) + b * 60;
  cam.z = lerp(350, 1150, a) - b * 1500;
  cam.y = lerp(480, 250, a) + b * 600;
  cam.hy = H * lerp(portrait ? .54 : .46, portrait ? .3 : .3, b);
  const hy = cam.hy;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // ---------- background layers, cached until the light or the camera moves ----------
  const shiftY = hy - H * .6;
  const sunT = smooth((t - .22) / .78);
  const sunX = W * (portrait ? .74 : .8) - sunT * W * .05, sunY = hy + H * .07 - sunT * H * .36;
  const main = ctx;
  const kA = t.toFixed(3) + '|' + hy.toFixed(1);
  if (kA !== keyA) {
    keyA = kA; ctx = bgA.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const sg = ctx.createLinearGradient(0, hy - H * .62, 0, hy);
    sg.addColorStop(0, rgb(at(P.sky0, t))); sg.addColorStop(.6, rgb(at(P.sky1, t))); sg.addColorStop(1, rgb(at(P.sky2, t)));
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    let hg = ctx.createRadialGradient(W * .18, hy, 0, W * .18, hy, W * .55);
    hg.addColorStop(0, rgb(at(P.haze, 0), .42 * Lt)); hg.addColorStop(1, rgb(at(P.haze, 0), 0));
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, hy + 2);
    const sunGlow = smooth(t / .45);
    if (sunGlow > .001) {
      hg = ctx.createRadialGradient(sunX, hy, 0, sunX, hy, W * .9);
      hg.addColorStop(0, rgb(at(P.haze, t), .7 * sunGlow)); hg.addColorStop(.45, rgb(at(P.haze, t), .22 * sunGlow)); hg.addColorStop(1, rgb(at(P.haze, t), 0));
      ctx.fillStyle = hg; ctx.fillRect(0, 0, W, hy + 2);
    }
    if (night > .01) {
      ctx.globalAlpha = night * .85; ctx.drawImage(mwCv, 0, shiftY, W, H * .8);
      ctx.globalAlpha = night; ctx.drawImage(starsCv, 0, shiftY, W, H * .8);
      ctx.globalAlpha = 1;
    }
    const moonA = 1 - smooth(t / .42);
    if (moonA > .01) {
      const mx = W * (portrait ? .84 : .73), my = H * (portrait ? .23 : .25) + t * H * .25 + shiftY, mr = Math.max(9, Math.min(W, H) * .022);
      ctx.globalAlpha = moonA;
      let mg = ctx.createRadialGradient(mx, my, mr * .8, mx, my, mr * 9);
      mg.addColorStop(0, 'rgba(200,210,240,.22)'); mg.addColorStop(1, 'rgba(200,210,240,0)');
      ctx.fillStyle = mg; ctx.fillRect(mx - mr * 9, my - mr * 9, mr * 18, mr * 18);
      mg = ctx.createRadialGradient(mx - mr * .3, my - mr * .3, 0, mx, my, mr);
      mg.addColorStop(0, '#fbf8ee'); mg.addColorStop(1, '#d9d6cc');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(150,150,160,.18)';
      [[-.3, -.2, .22], [.25, .15, .16], [-.05, .4, .12], [.35, -.35, .1]].forEach(([u, v, r]) => { ctx.beginPath(); ctx.arc(mx + u * mr, my + v * mr, r * mr, 0, TAU); ctx.fill(); });
      ctx.fillStyle = rgb(at(P.sky1, t), .82);
      ctx.beginPath(); ctx.arc(mx + mr * .55, my - mr * .2, mr * .98, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (sunT > .001) {
      const sr = Math.max(10, Math.min(W, H) * .028);
      ctx.globalCompositeOperation = 'lighter';
      const g3 = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sr * 14);
      g3.addColorStop(0, `rgba(255,220,160,${.55 * sunT})`); g3.addColorStop(.25, `rgba(255,170,100,${.16 * sunT})`); g3.addColorStop(1, 'rgba(255,160,90,0)');
      ctx.fillStyle = g3; ctx.fillRect(sunX - sr * 14, sunY - sr * 14, sr * 28, sr * 28);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgb(mixc(hex('#ff9a4a'), hex('#fff6e4'), smooth((t - .5) / .5)));
      ctx.beginPath(); ctx.arc(sunX, sunY, sr, 0, TAU); ctx.fill();
    }
    ctx = main;
  }
  ctx.drawImage(bgA, 0, 0, W, H);

  // twinkling stars and the odd shooting star
  if (night > .01) {
    for (const s of bright) {
      const tw = .55 + .45 * Math.sin(T * s.sp + s.ph);
      ctx.globalAlpha = night * tw; ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(s.x, s.y + shiftY, s.r, 0, TAU); ctx.fill();
      if (s.r > 1.5) { ctx.globalAlpha = night * tw * .18; ctx.beginPath(); ctx.arc(s.x, s.y + shiftY, s.r * 3.5, 0, TAU); ctx.fill(); }
    }
    if (shoot) {
      shoot.life += 1 / 60;
      const k = shoot.life / .9, x = shoot.x + shoot.vx * shoot.life, y = shoot.y + shoot.vy * shoot.life + shiftY;
      const g2 = ctx.createLinearGradient(x, y, x - shoot.vx * .18, y - shoot.vy * .18);
      g2.addColorStop(0, 'rgba(255,255,255,.9)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = night * Math.sin(Math.PI * clamp(k)); ctx.strokeStyle = g2; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shoot.vx * .18, y - shoot.vy * .18); ctx.stroke();
      if (k >= 1) shoot = null;
    }
    ctx.globalAlpha = 1;
  }
  // high cruiser
  {
    cruiser.x += cruiser.v / 60; if (cruiser.x > 1.15) { cruiser.x = -.15; cruiser.y = R(.08, .24); }
    const x = cruiser.x * W, y = cruiser.y * H + shiftY;
    if (t > .2) {
      const cg = ctx.createLinearGradient(x, y, x - W * .22, y);
      cg.addColorStop(0, `rgba(255,255,255,${.65 * smooth((t - .2) / .6)})`); cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1; ctx.strokeStyle = cg; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - W * .22, y + 1); ctx.stroke();
      ctx.fillStyle = `rgba(250,250,255,${smooth((t - .2) / .6)})`; ctx.fillRect(x - 3, y - .8, 6, 1.6);
    }
    ctx.globalCompositeOperation = 'lighter';
    if ((T * 1.1) % 1 < .1) glow(SP.red, x, y, 4, night);
    if ((T * .8) % 1 < .04) glow(SP.white, x + 2, y, 5, night);
    ctx.globalCompositeOperation = 'source-over';
  }
  // clouds
  for (const c of clouds) {
    c.x += c.v / W / 60 * (reduce ? .3 : 1); if (c.x > 1.2) c.x = -c.w - .1;
    const sp = cloudSp[c.i], cw = c.w * W, ch = cw * 170 / 640, x = c.x * W, y = shiftY + hy * c.y + H * .05 - ch / 2;
    const dark = (1 - smooth(t / .5)) * .45, warm = .95 * Math.max(0, 1 - Math.abs(t - .52) / .32), lit = .08 + .8 * smooth((t - .5) / .5);
    if (dark > .01) { ctx.globalAlpha = dark; ctx.drawImage(sp.dark, x, y, cw, ch); ctx.globalAlpha = dark * .5; ctx.drawImage(sp.moon, x, y - ch * .04, cw, ch); }
    if (warm > .01) { ctx.globalAlpha = warm; ctx.drawImage(sp.warm, x, y, cw, ch); }
    if (lit > .01 && t > .3) { ctx.globalAlpha = lit; ctx.drawImage(sp.lit, x, y, cw, ch); }
  }
  ctx.globalAlpha = 1;

  // mountains, skyline, haze, ground and fields (cached; transparent above the ridgeline)
  const kB = kA + '|' + cam.x.toFixed(1) + '|' + cam.y.toFixed(1) + '|' + cam.z.toFixed(1);
  if (kB !== keyB) {
    keyB = kB; ctx = bgB.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const ridgeDraw = (pts, col, par) => {
      ctx.fillStyle = rgb(col); ctx.beginPath(); ctx.moveTo(-10, hy + 2);
      const sh = -cam.x / 4000 * par;
      for (const [x, h] of pts) ctx.lineTo((x + sh) * W, hy - h * H);
      ctx.lineTo(W + 10, hy + 2); ctx.closePath(); ctx.fill();
    };
    ridgeDraw(mtnA, at(P.mtnFar, t), .05);
    ridgeDraw(mtnB, at(P.mtnNear, t), .1);
    const sh = -cam.x / 4000 * .12;
    ctx.fillStyle = rgb(mixc(at(P.mtnNear, t), [0, 0, 0], .2));
    for (const bd of city) ctx.fillRect((bd.x + sh) * W, hy - bd.h * H, bd.w * W + .6, bd.h * H + 2);
    if (Lt > .01) {
      ctx.fillStyle = '#ffd59a';
      for (const bd of city) {
        const bx = (bd.x + sh) * W, by = hy - bd.h * H, cw = bd.w * W / bd.cols, rh = bd.h * H / bd.rows;
        for (const [c, r, f] of bd.win) { ctx.globalAlpha = Lt * (.35 + f * .55); ctx.fillRect(bx + c * cw + cw * .3, by + r * rh + rh * .3, Math.max(.8, cw * .45), Math.max(.8, rh * .4)); }
      }
      ctx.globalAlpha = 1;
    }
    const hzc = at(P.haze, t), hz = ctx.createLinearGradient(0, hy - H * .07, 0, hy + H * .05);
    hz.addColorStop(0, rgb(hzc, 0)); hz.addColorStop(.6, rgb(hzc, .14 + .2 * t)); hz.addColorStop(1, rgb(hzc, 0));
    ctx.fillStyle = hz; ctx.fillRect(0, hy - H * .07, W, H * .12);
    const gg = ctx.createLinearGradient(0, hy, 0, H);
    gg.addColorStop(0, rgb(at(P.ground0, t))); gg.addColorStop(1, rgb(at(P.ground1, t)));
    ctx.fillStyle = gg; ctx.fillRect(0, hy, W, H - hy);
    if (t > .25) {
      const fa = smooth((t - .25) / .6), FC = ['#b7a566', '#5d7d40', '#45602f', '#8f7c52', '#7e9a55'].map(hex);
      for (const f of fields) {
        ctx.fillStyle = rgb(FC[Math.floor(f.tone * 5)], .5 * fa);
        quad(proj(f.x, 0, f.z), proj(f.x + f.w, 0, f.z), proj(f.x + f.w, 0, f.z + f.d), proj(f.x, 0, f.z + f.d));
      }
      const mg = ctx.createLinearGradient(0, hy, 0, hy + H * .06);
      mg.addColorStop(0, rgb(at(P.haze, t), .3 * fa)); mg.addColorStop(1, rgb(at(P.haze, t), 0));
      ctx.fillStyle = mg; ctx.fillRect(0, hy, W, H * .06);
    }
    ctx = main;
  }
  ctx.drawImage(bgB, 0, 0, W, H);
  if (Lt > .01) {
    const sh = -cam.x / 4000 * .12;
    ctx.globalCompositeOperation = 'lighter';
    for (const bd of city) if (bd.beacon && (T + bd.x * 7) % 1.6 < .8) glow(SP.red, (bd.x + sh) * W + bd.w * W / 2, hy - bd.h * H - 1, 3, Lt);
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.globalCompositeOperation = 'lighter';
  // towns
  lightA = Lt;
  for (const l of towns) {
    const p = proj(l.X, 2, l.Z); if (!p) continue;
    glow(l.sp, p.x, p.y, clamp(p.k * 32, .9, 4), l.a * (.8 + .2 * Math.sin(T * 3 + l.tw)) * clamp(1.4 - p.dz / 30000, .35, 1));
  }
  // motorway
  for (let x = -9000; x <= 9000; x += 160) { const p = proj(x, 10, ROAD_Z + 20); if (p) glow(SP.sodium, p.x, p.y, clamp(p.k * 9, .6, 7), .3); }
  lightA = Math.max(Lt, .25);
  for (const c of cars) {
    c.x += c.dir * c.v * TS / 60 * .5; if (c.x > 9200) c.x = -9200; if (c.x < -9200) c.x = 9200;
    const p = proj(c.x, 1, ROAD_Z + c.lane); if (!p) continue;
    glow(c.dir > 0 ? SP.white : SP.red, p.x, p.y, clamp(p.k * 5, .7, 8), c.dir > 0 ? .85 : .7);
  }
  ctx.globalCompositeOperation = 'source-over';
  lightA = 1;

  // ---------- airfield surfaces ----------
  const tar = at(P.tarmac, t), apronC = mixc(tar, at(P.marking, t), .14), roadC = mixc(tar, [0, 0, 0], .18);
  ctx.fillStyle = rgb(apronC);
  strip(RW1, 700, 2520, 680, 935, 180);        // terminal apron
  strip(RW1, -560, 360, 690, 778, 180);        // maintenance apron
  strip(RW1, 260, 1120, -425, -140, 170);      // cargo apron
  strip(RW1, 1660, 1840, -252, -60, 90);       // fire station apron
  strip(RW1, 640, 800, 930, 1030, 80);         // tower compound
  strip(RW1, 2900, 3080, -540, -420, 90);      // fuel farm
  ctx.fillStyle = rgb(roadC);
  strip(RW1, 600, 3300, 1066, 1092, 300);      // landside road
  strip(RW1, 240, 3100, -136, -120, 300);      // airside service road
  strip(RW1, 2300, 2900, 1100, 1320, 150);     // car park
  ctx.fillStyle = rgb(tar);
  strip(RW2, -60, RW2.len + 60, -RW2.w / 2, RW2.w / 2);
  strip(RW1, -150, 3400, 248, 272, 200);       // taxiway Alpha
  strip(RW1, -100, 2950, 608, 632, 200);       // taxiway Bravo
  quad(pg(at1(1888, 632)), pg(at1(1912, 632)), pg(at1(1912, 682)), pg(at1(1888, 682)));
  quad(pg(at1(-12, 545)), pg(at1(12, 545)), pg(at1(12, 610)), pg(at1(-12, 610)));
  quad(pg(at1(688, -140)), pg(at1(712, -140)), pg(at1(712, -30)), pg(at1(688, -30)));
  quad(pg(at1(1738, -60)), pg(at1(1762, -60)), pg(at1(1762, -30)), pg(at1(1738, -30)));
  exits.forEach(([a0, b0]) => { for (let i = 0; i < 8; i++) { const f0 = i / 8, f1 = (i + 1) / 8; quad(pg(at1(lerp(a0, b0, f0) - 14, lerp(0, 260, f0))), pg(at1(lerp(a0, b0, f1) - 14, lerp(0, 260, f1))), pg(at1(lerp(a0, b0, f1) + 14, lerp(0, 260, f1))), pg(at1(lerp(a0, b0, f0) + 14, lerp(0, 260, f0)))); } });
  strip(RW1, -60, RW1.len + 60, -RW1.w / 2, RW1.w / 2);
  // markings (visible as daylight comes up)
  if (t > .2) {
    const ma = smooth((t - .2) / .6);
    ctx.strokeStyle = rgb(at(P.marking, t), .85 * ma);
    for (const rw of [RW2, RW1]) {
      for (let u = 60; u < rw.len - 60; u += 60) line3(on(rw, u), on(rw, u + 30), .9);
      for (let o = -24; o <= 24; o += 4) if (Math.abs(o) > 3) line3(on(rw, 6, o), on(rw, 45, o), 1.6);
      for (const u of [300, 450]) for (const o of [-10, 10]) line3(on(rw, u, o), on(rw, u + 45, o), 4);
    }
    ctx.strokeStyle = `rgba(226,186,70,${.7 * ma})`;
    line3(at1(-150, 260), at1(3400, 260), .6); line3(at1(-100, 620), at1(2950, 620), .6);
    line3(at1(1900, 620), at1(1900, 860), .6);
    for (const up of [1000, 1600, 2200]) { line3(at1(up + 96, 690), at1(up + 96, 830), .5); line3(at1(up - 96, 690), at1(up - 96, 830), .5); }
    ctx.strokeStyle = `rgba(240,240,236,${.5 * ma})`;
    for (let u = 2310; u <= 2890; u += 18) line3(at1(u, 1110), at1(u, 1150), .3), line3(at1(u, 1200), at1(u, 1240), .3), line3(at1(u, 1270), at1(u, 1310), .3);
  }
  // apron light pools
  ctx.globalCompositeOperation = 'lighter';
  for (const m of masts) {
    const p = pg(m); if (!p) continue;
    const r = p.k * 170, sq = clamp(cam.y / p.dz, .06, 1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, sq);
    const g4 = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g4.addColorStop(0, `rgba(255,160,80,${.3 * Lv})`); g4.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = g4; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  }
  // ground-level airfield lights
  lightA = Lv;
  const tall = [];
  for (const l of fixed) {
    if (l.Y >= 8) { tall.push(l); continue; }
    const p = proj(l.X, l.Y, l.Z); if (!p) continue;
    glow(l.sp, p.x, p.y, clamp(l.s * p.k * lr, .8, 30 * lr), l.a * clamp(1.5 - p.dz / 9000, .45, 1) * (.88 + .12 * Math.sin(T * 9 + l.tw)));
  }
  // approach "rabbit": sequenced flashers running toward the threshold, twice a second
  const seqN = flashers.length, ph = (T * 2) % 1, idx = Math.floor(ph * (seqN + 4));
  if (idx < seqN) {
    const f = flashers[seqN - 1 - idx], p = proj(f[0], 3, f[1]);
    if (p) glow(SP.white, p.x, p.y, clamp(p.k * 40, 6, 40), 1);
  }
  lightA = 1;
  ctx.globalCompositeOperation = 'source-over';

  // touchdown smoke
  for (const s of smoke) {
    const g = at1(s.u, s.o), p = proj(g[0], s.y, g[1]); if (!p) continue;
    const r = p.k * (6 + s.age * 10);
    ctx.globalAlpha = (1 - s.age / 2.6) * (.18 + .4 * t);
    ctx.drawImage(SP.soft, p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // ---------- everything that stands up, painted far to near ----------
  const face = at(P.bldg, t), roof = at(P.roof, t), glassD = at(P.glassDay, t);
  const light = mixc(face, [255, 255, 255], .14), dark = mixc(face, [0, 0, 0], .28);
  const items = [];
  const add = (u, o, fn) => { const g = at1(u, o), p = proj(g[0], 0, g[1]); if (p) items.push({ z: p.dz, fn }); };
  const addXZ = (X, Z, fn) => { const p = proj(X, 0, Z); if (p) items.push({ z: p.dz, fn }); };
  const lit = (fn) => { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; };
  const obst = (u, o, y) => { const p = pg(at1(u, o), y); if (p && (T + u * .001) % 1.5 < .9) lit(() => glow(SP.red, p.x, p.y, Math.max(2.5, p.k * 9), Math.max(.35, Lv))); };
  const band = (u0, u1, o, y0, y1) => [pg(at1(u0, o), y0), pg(at1(u1, o), y0), pg(at1(u1, o), y1), pg(at1(u0, o), y1)];
  const fillBand = (q, style) => { if (q.every(Boolean)) { ctx.fillStyle = style; quad(q[0], q[1], q[2], q[3]); return true; } return false; };
  const sideBand = (u, o0, o1, y0, y1) => [pg(at1(u, o0), y0), pg(at1(u, o1), y0), pg(at1(u, o1), y1), pg(at1(u, o0), y1)];
  const glassFill = (q, warm = .8) => {
    if (!q.every(Boolean)) return;
    const gr = ctx.createLinearGradient(0, q[3].y, 0, q[0].y);
    gr.addColorStop(0, rgb(mixc(glassD, [255, 255, 255], .3 * t))); gr.addColorStop(1, rgb(glassD));
    ctx.fillStyle = gr; quad(q[0], q[1], q[2], q[3]);
    if (Lt > .01) lit(() => { ctx.fillStyle = `rgba(255,198,128,${warm * Lt})`; quad(q[0], q[1], q[2], q[3]); });
  };

  // passenger terminal: vaulted roof, glass curtain wall, roof plant
  add(1600, 995, () => {
    const u0 = 880, u1 = 2320, o0 = 950, o1 = 1040, h = 34;
    vault(u0, u1, o0, o1, h, 14, face, roof, 8);
    const g = band(u0 + 12, u1 - 12, o0, 4, h - 3);
    glassFill(g, .85);
    ctx.strokeStyle = rgb(dark, .75);
    for (let u = u0 + 36; u < u1 - 12; u += 36) seg3(at1(u, o0), 4, at1(u, o0), h - 3, .55);
    for (const y of [13, 23]) seg3(at1(u0 + 12, o0), y, at1(u1 - 12, o0), y, .9);
    ctx.strokeStyle = rgb(mixc(roof, [255, 255, 255], .3)); seg3(at1(u0, o0), h, at1(u1, o0), h, 1.4);
    // entrance canopy on the landside is hidden; add a lit airside canopy and roof skylight strip
    fillBand(band(1450, 1750, o0 - 1, h - 2, h + 2), rgb(light));
    if (Lt > .01) lit(() => { const q = [pg(at1(u0 + 40, o0 + 46), h + 13.6), pg(at1(u1 - 40, o0 + 46), h + 13.6), pg(at1(u1 - 40, o0 + 52), h + 13.4), pg(at1(u0 + 40, o0 + 52), h + 13.4)]; fillBand(q, `rgba(255,214,160,${.35 * Lt})`); });
    obst(u0 + 10, o0, h + 4); obst(u1 - 10, o0, h + 4);
  });
  // piers with jet bridges
  for (const up of [1000, 1600, 2200]) add(up, 855, () => {
    box(up - 24, up + 24, 760, 950, 18, face, roof);
    glassFill(sideBand(up + 24, 768, 945, 6, 14), .7);
    glassFill(band(up - 22, up + 22, 760, 6, 14), .7);
    box(up + 24, up + 48, 794, 806, 9, light, roof);
    box(up - 48, up - 24, 794, 806, 9, light, roof);
    obst(up, 760, 21);
  });
  // multi-storey car park
  add(1550, 1160, () => {
    box(1100, 2000, 1112, 1205, 21, face, roof);
    for (const y of [4.5, 11, 17.5]) {
      const q = band(1104, 1996, 1112, y, y + 3);
      fillBand(q, rgb(dark, .9));
      if (Lt > .01) lit(() => fillBand(q, `rgba(255,186,110,${.6 * Lt})`));
    }
    obst(1100, 1112, 24); obst(2000, 1112, 24);
  });
  // maintenance hangars with arched roofs and open, lit doors
  for (const [h0, h1] of [[-470, -150], [-110, 230]]) add((h0 + h1) / 2, 850, () => {
    vault(h0, h1, 782, 922, 30, 16, face, roof, 8);
    const q = band(h0 + 24, h1 - 24, 782, 0, 24);
    fillBand(q, rgb(dark));
    if (Lt > .01) lit(() => fillBand(q, `rgba(255,226,180,${.55 * Lt})`));
    ctx.strokeStyle = rgb(face, .7);
    for (let u = h0 + 24; u <= h1 - 24; u += 34) seg3(at1(u, 782), 0, at1(u, 782), 24, .5);
    obst((h0 + h1) / 2, 790, 47);
  });
  // weather radome
  add(3300, 1010, () => {
    box(3285, 3315, 995, 1025, 12, face, roof);
    const c = pg(at1(3300, 1010), 22); if (!c) return;
    const r = c.k * 13, gr = ctx.createRadialGradient(c.x - r * .35, c.y - r * .35, r * .1, c.x, c.y, r);
    gr.addColorStop(0, rgb(mixc(light, [255, 255, 255], .35))); gr.addColorStop(1, rgb(dark));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill();
    obst(3300, 1010, 36);
  });
  // cargo terminal, containers and a freighter
  add(690, -470, () => {
    box(320, 1060, -505, -432, 24, face, roof);
    const q = band(340, 1040, -505, 2, 6);
    if (Lt > .01) lit(() => fillBand(q, `rgba(255,214,160,${.4 * Lt})`));
    obst(320, -505, 27); obst(1060, -505, 27);
  });
  const CONT = ['#9b3b2c', '#2f5a7a', '#c08a2e', '#3f6b48', '#7b7f86'];
  for (let i = 0; i < 10; i++) { const u = 420 + (i % 5) * 16, o = -412 + Math.floor(i / 5) * 10; add(u, o, () => box(u, u + 13, o, o + 7, i % 3 ? 5 : 8, mixc(face, hex(CONT[i % 5]), .25 + .6 * t), mixc(roof, hex(CONT[i % 5]), .3 + .5 * t))); }
  // fire and rescue station with lit bay doors and trucks
  add(1750, -285, () => {
    box(1680, 1820, -322, -256, 12, face, roof);
    for (let i = 0; i < 2; i++) {
      const q = sideBand(1820, -315 + i * 30, -293 + i * 30, 0, 8);
      fillBand(q, rgb(mixc(dark, hex('#a3322a'), .35 + .5 * t)));
      if (Lt > .01) lit(() => fillBand(q, `rgba(255,214,170,${.5 * Lt})`));
    }
    const p = pg(at1(1750, -289), 15);
    if (p && (T * 1.3) % 1 < .5) lit(() => glow(SP.red, p.x, p.y, Math.max(3, p.k * 10), Math.max(.4, Lv)));
  });
  for (const u of [1700, 1730, 1760]) add(u, -238, () => {
    box(u, u + 14, -244, -236, 4, mixc(dark, hex('#c0392b'), .4 + .5 * t), mixc(roof, hex('#d8463a'), .4 + .5 * t));
  });
  // fuel farm
  for (const [u, o] of [[2940, -505], [2995, -505], [3050, -505], [2968, -458], [3023, -458]]) add(u, o, () => tank(u, o, 17, 15, mixc(face, hex('#e9e7e1'), .7 * t + .1)));
  // surveillance radar on its lattice tower
  add(-700, -430, () => {
    const g = at1(-700, -430), b = pg(g); if (!b) return;
    const k = b.k, x = b.x, Y = h => b.y - h * k;
    ctx.strokeStyle = rgb(light); ctx.lineWidth = Math.max(.5, k * .7);
    ctx.beginPath(); ctx.moveTo(x - 6 * k, Y(0)); ctx.lineTo(x - 2 * k, Y(26)); ctx.moveTo(x + 6 * k, Y(0)); ctx.lineTo(x + 2 * k, Y(26));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 26, b2 = (i + 1) / 5 * 26, wa = lerp(6, 2, a / 26), wb = lerp(6, 2, b2 / 26); ctx.moveTo(x - wa * k, Y(a)); ctx.lineTo(x + wb * k, Y(b2)); ctx.moveTo(x + wa * k, Y(a)); ctx.lineTo(x - wb * k, Y(b2)); }
    ctx.stroke();
    const th = T * TAU / 4.5, cw = Math.abs(Math.cos(th)), w = k * (1.4 + 11 * cw);
    ctx.fillStyle = rgb(Math.sin(th) > 0 ? mixc(light, [255, 255, 255], .2) : dark);
    ctx.fillRect(x - w, Y(31), w * 2, 4 * k);
    ctx.fillStyle = rgb(dark); ctx.fillRect(x - 1.5 * k, Y(27), 3 * k, 2 * k);
    const p = { x, y: Y(33) }; lit(() => glow(SP.red, p.x, p.y, Math.max(2.5, k * 7), Math.max(.35, Lv)));
  });
  // windsock by the threshold
  add(170, -78, () => {
    const g = at1(170, -78), b = pg(g); if (!b) return;
    const k = b.k, top = b.y - 10 * k;
    ctx.strokeStyle = rgb(light); ctx.lineWidth = Math.max(.5, k * .6);
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, top); ctx.stroke();
    const sway = Math.sin(T * 1.7) * .12 + .22, len = 9 * k;
    for (let i = 0; i < 5; i++) {
      const a = i / 5, c = (i + 1) / 5, r0 = lerp(1.4, .8, a) * k, r1 = lerp(1.4, .8, c) * k;
      const x0 = b.x + len * a, x1 = b.x + len * c, y0 = top + len * a * sway, y1 = top + len * c * sway;
      ctx.fillStyle = i % 2 ? `rgba(240,240,236,${.35 + .6 * t})` : `rgba(240,110,40,${.45 + .5 * t})`;
      ctx.beginPath(); ctx.moveTo(x0, y0 - r0); ctx.lineTo(x1, y1 - r1); ctx.lineTo(x1, y1 + r1); ctx.lineTo(x0, y0 + r0); ctx.fill();
    }
    lit(() => glow(SP.warm, b.x + 2 * k, top - k, Math.max(3, k * 8), .5 * Lt));
  });
  // air traffic control tower
  add(720, 975, () => {
    box(660, 780, 940, 1015, 16, face, roof);
    if (Lt > .01) lit(() => fillBand(band(670, 770, 940, 5, 11), `rgba(255,210,150,${.45 * Lt})`));
    const g = at1(720, 978), b = pg(g); if (!b) return;
    const k = b.k * 1.45, x = b.x, Y = h => b.y - h * k;
    let gr = ctx.createLinearGradient(x - 8 * k, 0, x + 8 * k, 0);
    gr.addColorStop(0, rgb(light)); gr.addColorStop(1, rgb(dark));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(x - 8 * k, Y(16)); ctx.lineTo(x - 5 * k, Y(92)); ctx.lineTo(x + 5 * k, Y(92)); ctx.lineTo(x + 8 * k, Y(16)); ctx.fill();
    if (Lt > .01) lit(() => { ctx.fillStyle = `rgba(255,214,150,${.75 * Lt})`; for (let h = 22; h < 88; h += 7) ctx.fillRect(x - 1.6 * k, Y(h + 2.2), 1.4 * k, 2.2 * k); });
    ctx.fillStyle = rgb(light);
    ctx.beginPath(); ctx.moveTo(x - 5 * k, Y(92)); ctx.lineTo(x - 14 * k, Y(100)); ctx.lineTo(x + 14 * k, Y(100)); ctx.lineTo(x + 5 * k, Y(92)); ctx.fill();
    ctx.fillStyle = rgb(dark); ctx.fillRect(x - 14 * k, Y(104), 28 * k, 4 * k);
    ctx.fillStyle = rgb(light); ctx.fillRect(x - 17 * k, Y(105.2), 34 * k, 1.4 * k);
    const gg = ctx.createLinearGradient(0, Y(118), 0, Y(105));
    gg.addColorStop(0, rgb(mixc([22, 64, 66], mixc(glassD, [255, 255, 255], .35), t))); gg.addColorStop(1, rgb(mixc([8, 26, 30], glassD, t)));
    const cab = () => { ctx.beginPath(); ctx.moveTo(x - 13 * k, Y(105)); ctx.lineTo(x - 16.5 * k, Y(118)); ctx.lineTo(x + 16.5 * k, Y(118)); ctx.lineTo(x + 13 * k, Y(105)); ctx.closePath(); };
    ctx.fillStyle = gg; cab(); ctx.fill();
    if (Lt > .01) lit(() => { ctx.fillStyle = `rgba(110,255,215,${.3 * Lt})`; cab(); ctx.fill(); glow(SP.cyan, x, Y(111), 34 * k, .45 * Lt); });
    ctx.strokeStyle = rgb(dark); ctx.lineWidth = Math.max(.5, k * .5);
    ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(x + i * 13 * k / 4.5, Y(105)); ctx.lineTo(x + i * 16.5 * k / 4.5, Y(118)); } ctx.stroke();
    ctx.fillStyle = rgb(dark);
    ctx.beginPath(); ctx.moveTo(x - 18.5 * k, Y(118)); ctx.lineTo(x - 15 * k, Y(122)); ctx.lineTo(x + 15 * k, Y(122)); ctx.lineTo(x + 18.5 * k, Y(118)); ctx.fill();
    ctx.fillRect(x - 6 * k, Y(125), 12 * k, 3 * k);
    ctx.strokeStyle = rgb(dark); ctx.lineWidth = Math.max(.6, k * .7);
    ctx.beginPath(); ctx.moveTo(x, Y(125)); ctx.lineTo(x, Y(152)); ctx.moveTo(x - 9 * k, Y(122)); ctx.lineTo(x - 9 * k, Y(134)); ctx.moveTo(x + 10 * k, Y(122)); ctx.lineTo(x + 10 * k, Y(131)); ctx.stroke();
    ctx.fillStyle = rgb(light); ctx.beginPath(); ctx.arc(x + 10 * k, Y(132), 2.2 * k, 0, TAU); ctx.fill();
    lit(() => {
      if (T % 1.4 < .7) glow(SP.red, x, Y(152), Math.max(3, k * 8), Math.max(.45, Lv));
      const rot = (T / 3.2) % 1;
      const wb = Math.pow(Math.max(0, Math.cos(rot * TAU)), 40), gb = Math.pow(Math.max(0, Math.cos(rot * TAU + Math.PI)), 40);
      glow(SP.white, x, Y(127), Math.max(7, k * 34), wb * Math.max(.5, Lv));
      glow(SP.green, x, Y(127), Math.max(7, k * 34), gb * Math.max(.5, Lv));
    });
  });
  // elevated lights: apron masts, road and car-park lamps
  for (const l of tall) addXZ(l.X, l.Z, () => {
    const p = proj(l.X, l.Y, l.Z); if (!p) return;
    if (l.Y >= 20 && t > .15) { const q = proj(l.X, 0, l.Z); ctx.strokeStyle = rgb(dark, .8 * smooth((t - .15) / .5)); ctx.lineWidth = Math.max(.4, p.k * .8); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    lightA = Lv; lit(() => glow(l.sp, p.x, p.y, clamp(l.s * p.k * lr, .8, 30 * lr), l.a)); lightA = 1;
  });
  // aircraft parked on stand
  for (const [u, o, hd] of GATES) add(u, o, () => {
    const g = at1(u, o), dir = hd === 0 ? NF : hd < 0 ? [-D[0], -D[1]] : D;
    drawPlane(g[0], 0, g[1], dir[0], dir[1], 0, { al: 1, ll: 0, lit: false, ph: u }, t, T);
  });
  // ground vehicles
  for (const c of vehicles) {
    const a0 = c.path[0], b0 = c.path[1], u = lerp(a0[0], b0[0], c.f), o = lerp(a0[1], b0[1], c.f) + (c.kind === 'car' ? (c.dir > 0 ? -3.5 : 3.5) : c.lane);
    add(u, o, () => {
      const g = at1(u, o), p = proj(g[0], 1.5, g[1]); if (!p) return;
      const L = Math.max(1.6, p.k * (c.kind === 'tug' ? 8 : 6)), Hh = Math.max(1, p.k * 3), fx = c.dir > 0 ? -1 : 1;
      if (t > .15) {
        ctx.globalAlpha = smooth((t - .15) / .5);
        ctx.fillStyle = c.kind === 'tug' ? '#e2b33c' : c.kind === 'ops' ? '#f1efe8' : c.col;
        ctx.fillRect(p.x - L / 2, p.y - Hh, L, Hh);
        if (c.kind === 'tug') { ctx.fillStyle = '#a7adb5'; for (let i = 1; i <= 3; i++) ctx.fillRect(p.x - fx * (L / 2 + i * L * .75) - L * .3, p.y - Hh * .8, L * .6, Hh * .8); }
        ctx.globalAlpha = 1;
      }
      lit(() => {
        glow(SP.white, p.x + fx * L / 2, p.y - Hh * .4, clamp(p.k * 3.5, 1, 5), .8 * Lt + .1);
        glow(SP.red, p.x - fx * L / 2, p.y - Hh * .4, clamp(p.k * 2.5, .8, 4), .7 * Lt + .1);
        if (c.kind !== 'car' && (T + c.ph) % .8 < .35) glow(SP.amber, p.x, p.y - Hh - 1, clamp(p.k * 5, 1.6, 6), .95);
      });
    });
  }
  // moving traffic
  for (const p of planes) {
    const st = planeState(p);
    addXZ(st.X, st.Z, () => drawPlane(st.X, st.Y, st.Z, st.hx, st.hz, st.pitch, { al: st.al, ll: st.ll, lit: true, ph: p.ph, gear: st.gear, roll: st.roll, glare: 1.4 }, t, T));
  }
  items.sort((A, B) => B.z - A.z);
  for (const it of items) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; it.fn(); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; lightA = 1;

  // birds on a morning
  if (t > .55) {
    flockX += .0011 * (reduce ? .3 : 1); if (flockX > 1.3) flockX = -.3;
    const fx = flockX * W, fy = H * .3 + shiftY + Math.sin(T * .3) * 10;
    ctx.strokeStyle = 'rgba(40,46,58,.75)'; ctx.lineWidth = 1.2; ctx.globalAlpha = smooth((t - .55) / .45);
    for (const bd of birds) {
      const w = 4 + Math.sin(T * 7 + bd.ph) * 2.2, x = fx - bd.dy * 1.4, y = fy + bd.dx * .6;
      ctx.beginPath(); ctx.moveTo(x - 5, y - w * .6); ctx.quadraticCurveTo(x - 2, y - 1, x, y); ctx.quadraticCurveTo(x + 2, y - 1, x + 5, y - w * .6); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // foreground hillside
  {
    const base = H * .9 + a * H * .35 + b * H * .2;
    ctx.fillStyle = rgb(at(P.fg, t));
    ctx.beginPath(); ctx.moveTo(-10, H + 10);
    for (const [x, h] of fgPts) ctx.lineTo(x * W, base - h * H);
    ctx.lineTo(W + 10, H + 10); ctx.closePath(); ctx.fill();
    for (const [x, h] of trees) {
      const tx = x * W, ty = base - (.035 * Math.sin(x * 5.3 + .4) + .02 * Math.sin(x * 13 + 1) + (x < .3 ? .03 * (1 - x / .3) : 0)) * H, th = h * H * .55;
      ctx.beginPath(); ctx.moveTo(tx, ty - th);
      for (let i = 0; i <= 6; i++) { const yy = ty - th + th * i / 6, ww = th * .22 * (i / 6 + .15); ctx.lineTo(tx + ww, yy); ctx.lineTo(tx + ww * .45, yy); }
      ctx.lineTo(tx + 1, ty + 4); ctx.lineTo(tx - 1, ty + 4);
      for (let i = 6; i >= 0; i--) { const yy = ty - th + th * i / 6, ww = th * .22 * (i / 6 + .15); ctx.lineTo(tx - ww * .45, yy); ctx.lineTo(tx - ww, yy); }
      ctx.closePath(); ctx.fill();
    }
  }
}

/* ---------- HUD: local time + traffic counters ---------- */
const dLocal = document.getElementById('dLocal'), dArr = document.getElementById('dArr'), dDep = document.getElementById('dDep');
const pad = n => String(n).padStart(2, '0');
let hudT = 0;
function hud(dt) {
  hudT += dt; if (hudT < .25) return; hudT = 0;
  const now = new Date();                                        // the visitor's real local time, whatever the sky
  if (dLocal) dLocal.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
  if (dArr) dArr.textContent = arrivals;
  if (dDep) dDep.textContent = departures;
}

/* ---------- loop ---------- */
let last = performance.now(), loaderOn = !!document.getElementById('loader');
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (visible || loaderOn) {
    T += dt;
    if (dayT !== dayTo) { const k = clamp((now - dayStart) / 1000 / DAY_DUR); dayT = lerp(dayFrom, dayTo, ease(k)); }
    prog += (target - prog) * (1 - Math.exp(-dt * 7));
    nextShoot -= dt;
    if (nextShoot <= 0 && !shoot && dayT < .3) { shoot = { x: R(.1, .9) * W, y: R(.04, .3) * H, vx: R(-1, 1) > 0 ? R(380, 560) : -R(380, 560), vy: R(140, 260), life: 0 }; nextShoot = R(6, 13); }
    update(dt); draw(); hud(dt);
  }
  requestAnimationFrame(loop);
}
layout();
addEventListener('resize', () => { clearTimeout(layout.t); layout.t = setTimeout(layout, 120); });

/* ---------- sky toggle ---------- */
const stage = cv.closest('.takeoff'), btn = document.getElementById('skyToggle'), lbl = document.getElementById('skyLbl');
const meta = document.querySelector('meta[name="theme-color"]');
function setSky(day, animate) {
  dayFrom = dayT; dayTo = day ? 1 : 0; dayStart = performance.now();
  if (!animate) { dayT = dayFrom = dayTo; }
  if (stage) stage.classList.toggle('day', day);
  document.body.classList.toggle('sky-day', day);
  if (btn) { const l = day ? 'Switch to night' : 'Switch to morning'; btn.setAttribute('aria-pressed', day); btn.setAttribute('aria-label', l); btn.title = l; }
  if (lbl) lbl.textContent = day ? 'Morning' : 'Night';
  if (meta) meta.setAttribute('content', day ? '#a9c8e4' : '#0b1018');
  try { localStorage.setItem('fs-sky', day ? 'day' : 'night'); } catch (e) {}
}
let startDay = false;
try { startDay = localStorage.getItem('fs-sky') === 'day'; } catch (e) {}
setSky(startDay, false);
if (btn) btn.addEventListener('click', () => setSky(dayTo !== 1, true));

window.Airport = {
  set(s, vis) { target = s; visible = vis; },
};
requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });

/* ---------- loading screen: a 3D airliner assembled in the hangar ----------
   The same model the airfield uses, in First Solo livery, turning slowly on a
   stand. Each part arrives the same way: it starts out along the line from the
   centre of the aircraft through that part, spins in, slows and locks into
   place. When it is complete the lights come on, it lines up, rolls, rotates
   and climbs out of frame as the hangar dissolves into the airfield. */
const loader = document.getElementById('loader');
if (loader) {
  const pct = document.getElementById('ldPct'), msg = document.getElementById('ldMsg'), lc = document.getElementById('ldCanvas'), lx = lc.getContext('2d');
  const ORDER = [
    ['fus', 'Laying the fuselage'], ['fin', 'Raising the fin'], ['wl', 'Joining the left wing'], ['wr', 'Joining the right wing'],
    ['el', 'Hanging engine one'], ['er', 'Hanging engine two'], ['sl', 'Fitting the tailplane'], ['sr', 'Fitting the tailplane'],
  ];
  const parts = ORDER.map(([id, label]) => {
    const polys = MODEL.filter(f => f.part === id);
    const c = [0, 0, 0]; let n = 0;
    polys.forEach(f => f.pts.forEach(p => { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; n++; }));
    c[0] /= n; c[1] /= n; c[2] /= n;
    let d = [c[0], c[1] + .05, c[2]]; const l = Math.hypot(d[0], d[1], d[2]);
    d = l < .1 ? [-.95, .3, 0] : d.map(v => v / l);
    return { id, label, polys, c, d, start: -1, landed: -1 };
  });
  const DUR = 1.05, FAR = 1.9, FLOOR = -.09;
  let LW = 0, LH = 0, LD = 1;
  const size = () => { LD = Math.min(devicePixelRatio || 1, 2); LW = lc.clientWidth; LH = lc.clientHeight; lc.width = Math.round(LW * LD); lc.height = Math.round(LH * LD); };
  size(); addEventListener('resize', size);
  const LV = [-.35, .85, -.45].map((c, i, v) => c / Math.hypot(...v));
  let yaw = 0, el = .4, yaw0 = 0, yaw1 = 0;
  const view = p => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ce = Math.cos(el), se = Math.sin(el);
    const pz = -p[2];                                  // mirror so port (left) is on the left
    const x1 = p[0] * cy - pz * sy, z1 = p[0] * sy + pz * cy;
    return [x1, p[1] * ce + z1 * se, -p[1] * se + z1 * ce];
  };
  const P2 = v => { const dp = v[2] + 2.3, f = Math.min(LW * 1.05, LH * 1.35); return { x: LW / 2 + v[0] * f / dp, y: LH * .54 - v[1] * f / dp }; };
  const ease = k => 1 - Math.pow(1 - k, 3);
  const pose = (pt, part, e) => {
    const r = 1 - e, a = r * 2.4, ca = Math.cos(a), sa = Math.sin(a);
    const dx = pt[0] - part.c[0], dy = pt[1] - part.c[1], dz = pt[2] - part.c[2];
    return [part.c[0] + dx * ca - dz * sa + part.d[0] * r * FAR, part.c[1] + dy + part.d[1] * r * FAR, part.c[2] + dx * sa + dz * ca + part.d[2] * r * FAR];
  };
  const spin = (v, e) => { const a = (1 - e) * 2.4, ca = Math.cos(a), sa = Math.sin(a); return [v[0] * ca - v[2] * sa, v[1], v[0] * sa + v[2] * ca]; };
  // take-off: distance rolled, climb and pitch about the main gear, from seconds since the go signal
  let goAt = -1;
  const fly = { dx: 0, dy: 0, th: 0 };
  const flight = g => {
    const r = Math.max(0, g - .8);
    fly.dx = .55 * r * r;
    fly.th = smooth((r - .75) / .5) * .17;
    fly.dy = r > 1.05 ? .32 * (r - 1.05) * (r - 1.05) + .05 * (r - 1.05) : 0;
  };
  const tf = p => {                                    // apply the take-off motion to a model point
    if (goAt < 0) return p;
    const c = Math.cos(fly.th), s = Math.sin(fly.th), x = p[0] - PIV[0], y = p[1] - PIV[1];
    return [PIV[0] + x * c - y * s + fly.dx, PIV[1] + x * s + y * c + fly.dy, p[2]];
  };
  const tfDir = v => { if (goAt < 0) return v; const c = Math.cos(fly.th), s = Math.sin(fly.th); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
  const M = p => P2(view(tf(p)));
  const NAVY = hex('#1f2f50'), IVORY = hex('#f1ece1');
  const BASE = { body: IVORY, wing: hex('#c9ced6'), engine: mixc(NAVY, IVORY, .1), intake: hex('#14181f'), tail: NAVY };
  const BRASS = hex('#d9b878');
  let built = -1;
  const line = (a, b) => { lx.beginPath(); lx.moveTo(a.x, a.y); lx.lineTo(b.x, b.y); lx.stroke(); };
  // draw text onto a flat patch of the model: origin, one unit along the text, one unit up
  const decal = (o, ux, uy, draw) => {
    let p0 = M(o), px = M([o[0] + ux[0], o[1] + ux[1], o[2] + ux[2]]);
    const up = M([o[0] + uy[0], o[1] + uy[1], o[2] + uy[2]]);
    if ((px.x - p0.x) * (p0.y - up.y) - (px.y - p0.y) * (p0.x - up.x) < 0) {   // never mirrored: start from the other end
      o = [o[0] + ux[0], o[1] + ux[1], o[2] + ux[2]]; ux = ux.map(c => -c);
      p0 = M(o); px = M([o[0] + ux[0], o[1] + ux[1], o[2] + ux[2]]);
    }
    const py = M([o[0] + uy[0], o[1] + uy[1], o[2] + uy[2]]);
    lx.save(); lx.setTransform(LD * (px.x - p0.x), LD * (px.y - p0.y), LD * (p0.x - py.x), LD * (p0.y - py.y), LD * p0.x, LD * p0.y);
    draw(); lx.restore();
  };

  function render(now) {
    if (!loader.isConnected) return;
    const ts = now / 1000;
    if (goAt < 0) yaw = reduce ? -.75 : -.75 + ts * .28;
    else { const g = ts - goAt; yaw = lerp(yaw0, yaw1, smooth(g / .8)); flight(g); }
    const go = goAt < 0 ? 0 : clamp((ts - goAt - .8) / 1);
    lx.setTransform(LD, 0, 0, LD, 0, 0); lx.clearRect(0, 0, LW, LH);
    // the stand: floor grid and turntable, fading once the aircraft rolls
    lx.globalAlpha = 1 - go;
    lx.lineWidth = 1; lx.strokeStyle = 'rgba(184,149,90,.12)';
    for (let i = -6; i <= 6; i++) {
      line(P2(view([i * .1, FLOOR, -.6])), P2(view([i * .1, FLOOR, .6])));
      line(P2(view([-.6, FLOOR, i * .1])), P2(view([.6, FLOOR, i * .1])));
    }
    lx.strokeStyle = 'rgba(184,149,90,.35)'; lx.beginPath();
    for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, q = P2(view([Math.cos(a) * .56, FLOOR, Math.sin(a) * .56])); i ? lx.lineTo(q.x, q.y) : lx.moveTo(q.x, q.y); }
    lx.stroke(); lx.globalAlpha = 1;
    // soft shadow, following the aircraft and fading as it climbs
    const fusIn = parts[0].start >= 0 ? ease(clamp((ts - parts[0].start) / DUR)) : 0;
    if (fusIn > 0) {
      const s = P2(view([fly.dx * (goAt < 0 ? 0 : 1), FLOOR, 0])), r = LW * .2, sa = .45 * fusIn * Math.max(0, 1 - fly.dy * 4);
      if (sa > .01) {
        const g = lx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        g.addColorStop(0, `rgba(0,0,0,${sa.toFixed(2)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        lx.save(); lx.translate(s.x, s.y); lx.scale(1, .32); lx.translate(-s.x, -s.y); lx.fillStyle = g; lx.fillRect(s.x - r, s.y - r, r * 2, r * 2); lx.restore();
      }
    }
    const faces = [];
    const lv = view(LV);
    for (const part of parts) {
      if (part.start < 0) {
        lx.strokeStyle = 'rgba(232,227,216,.07)'; lx.lineWidth = .8;
        for (const f of part.polys) { const q = f.pts.map(p => P2(view(p))); lx.beginPath(); lx.moveTo(q[0].x, q[0].y); for (const v of q.slice(1)) lx.lineTo(v.x, v.y); lx.closePath(); lx.stroke(); }
        continue;
      }
      const k = reduce ? 1 : clamp((ts - part.start) / DUR), e = ease(k);
      if (k >= 1 && part.landed < 0) part.landed = ts;
      const flash = part.landed >= 0 ? Math.max(0, 1 - (ts - part.landed) / .7) : 0;
      for (const f of part.polys) {
        const v = f.pts.map(p => view(tf(pose(p, part, e))));
        let cx = 0, cy = 0, cz = 0; for (const q of v) { cx += q[0]; cy += q[1]; cz += q[2]; } cx /= v.length; cy /= v.length; cz /= v.length;
        const a = v[0], b = v[1], d = v[v.length - 1];
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const toCam = [-cx, -cy, -2.3 - cz];
        if (f.ctr) {
          let ox, oy, oz;
          if (f.kind === 'intake') { ox = 1; oy = 0; oz = 0; }
          else { let sx = 0, sy = 0, sz = 0; for (const p of f.pts) { sx += p[0]; sy += p[1]; sz += p[2]; } ox = sx / f.pts.length - f.ctr[0]; oy = sy / f.pts.length - f.ctr[1]; oz = sz / f.pts.length - f.ctr[2]; }
          const o = view(tfDir(spin([ox, oy, oz], e)));
          if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = [-n[0], -n[1], -n[2]];
          if (n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2] <= 0) continue;
        } else if (n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2] < 0) n = [-n[0], -n[1], -n[2]];
        const nl = Math.hypot(n[0], n[1], n[2]) || 1;
        const I = f.kind === 'intake' ? 1 : .4 + .68 * Math.max(0, (n[0] * lv[0] + n[1] * lv[1] + n[2] * lv[2]) / nl);
        let base = BASE[f.kind];
        if (f.kind === 'body' && f.seg >= 1 && f.seg <= 3) base = NAVY;          // livery: navy below the cheatline
        let col = base.map(c => Math.min(255, c * I));
        if (flash > 0) col = mixc(col, BRASS, .65 * flash);
        faces.push({ z: Math.hypot(...toCam), q: v.map(P2), col, alpha: reduce ? 1 : clamp(k * 3) });
      }
    }
    // livery details on the fuselage side facing us, painted in depth order with the faces
    const fus = parts[0];
    if (fus.landed >= 0) {
      const side = (() => { const nn = view(tfDir([0, 0, 1])), m = view(tf([0, .02, .046])); return nn[0] * -m[0] + nn[1] * -m[1] + nn[2] * (-2.3 - m[2]) > 0 ? 1 : -1; })();
      const zS = .0462 * side, mid = view(tf([0, .01, zS]));
      faces.push({ z: Math.hypot(mid[0], mid[1], mid[2] + 2.3) - .001, draw: () => {
        // brass cheatline along the livery break
        lx.strokeStyle = 'rgba(217,184,120,.95)'; lx.lineWidth = Math.max(1, LW * .0035);
        line(M([.4, .004, .0455 * side]), M([-.33, .004, .0455 * side]));
        // cabin windows
        lx.fillStyle = 'rgba(18,26,40,.9)';
        for (let x = .31; x > -.28; x -= .026) {
          if (Math.abs(x - .05) < .02) continue;                                   // over-wing exit gap
          const q = M([x, .016, .0386 * side]), r = Math.max(.9, LW * .0028);
          lx.beginPath(); lx.ellipse(q.x, q.y, r, r * 1.3, 0, 0, TAU); lx.fill();
        }
        // flight deck windows
        const w = [M([.455, .023, .02 * side]), M([.415, .031, .037 * side]), M([.415, .017, .045 * side]), M([.46, .012, .026 * side])];
        lx.fillStyle = 'rgba(12,18,28,.95)'; lx.beginPath(); lx.moveTo(w[0].x, w[0].y); w.slice(1).forEach(p => lx.lineTo(p.x, p.y)); lx.closePath(); lx.fill();
        // "First Solo" in ivory and brass on the navy lower fuselage, on the hull's slope
        decal([.2, -.0298, .0275 * side], [-.2, 0, 0], [0, .0266, .0146 * side], () => {
          lx.font = 'italic 400 1px "Cormorant Garamond", Georgia, serif'; lx.textBaseline = 'alphabetic';
          const t1 = 'First ', t2 = 'Solo', w1 = lx.measureText(t1).width, w2 = lx.measureText(t2).width;
          lx.scale(1 / (w1 + w2), 1 / .62);
          lx.fillStyle = '#f1ece1'; lx.fillText(t1, 0, 0); lx.fillStyle = '#e2c387'; lx.fillText(t2, w1, 0);
        });
      } });
    }
    const fin = parts[1];
    if (fin.landed >= 0) {
      for (const sd of [1, -1]) {
        const m = view(tf([-.45, .12, .002 * sd]));
        const nn = view(tfDir([0, 0, sd]));
        if (nn[0] * -m[0] + nn[1] * -m[1] + nn[2] * (-2.3 - m[2]) <= 0) continue;
        faces.push({ z: Math.hypot(m[0], m[1], m[2] + 2.3) - .002, draw: () => {
          // brass tail band and the FS monogram
          const b = [M([-.37, .09, .002 * sd]), M([-.415, .155, .002 * sd]), M([-.432, .155, .002 * sd]), M([-.387, .09, .002 * sd])];
          lx.fillStyle = 'rgba(217,184,120,.95)'; lx.beginPath(); lx.moveTo(b[0].x, b[0].y); b.slice(1).forEach(p => lx.lineTo(p.x, p.y)); lx.closePath(); lx.fill();
          decal([-.425, .1, .003 * sd], [-.06, 0, 0], [0, .05, 0], () => {
            lx.fillStyle = '#e8cf98'; lx.font = 'italic 400 1px "Cormorant Garamond", Georgia, serif';
            const w = lx.measureText('FS').width; lx.scale(1 / w, 1 / .62); lx.fillText('FS', 0, 0);
          });
        } });
      }
    }
    faces.sort((A, B) => B.z - A.z);
    lx.lineWidth = .6; lx.lineJoin = 'round';
    for (const f of faces) {
      if (f.draw) { lx.globalAlpha = 1; f.draw(); continue; }
      lx.globalAlpha = f.alpha;
      lx.beginPath(); lx.moveTo(f.q[0].x, f.q[0].y); for (let i = 1; i < f.q.length; i++) lx.lineTo(f.q[i].x, f.q[i].y); lx.closePath();
      lx.fillStyle = rgb(f.col); lx.fill();
      lx.strokeStyle = 'rgba(184,149,90,.4)'; lx.stroke();
    }
    lx.globalAlpha = 1;
    // lights: navigation and strobes once complete, landing lights for the take-off
    if (built >= 0) {
      const on = clamp((ts - built) / .4);
      const dot = (p, c, r, a) => { const q = M(p), g = lx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.25, c.replace('A', a * .9)); g.addColorStop(1, c.replace('A', 0)); lx.fillStyle = g; lx.fillRect(q.x - r, q.y - r, r * 2, r * 2); };
      lx.globalCompositeOperation = 'lighter';
      dot([-.16, -.006, -.47], 'rgba(255,58,44,A)', 14, on);
      dot([-.16, -.006, .47], 'rgba(61,255,143,A)', 14, on);
      const sc = ((ts - built) * 1.1) % 1;
      if (sc < .06 || (sc > .12 && sc < .17)) for (const p of [[-.5, .03, 0], [-.16, -.006, -.47], [-.16, -.006, .47]]) dot(p, 'rgba(255,255,255,A)', 18, 1);
      if ((ts - built) % 1.2 < .12) dot([0, .05, 0], 'rgba(255,58,44,A)', 12, 1);
      if (goAt >= 0) { const ll = clamp((ts - goAt) / .5); for (const p of [[.07, -.035, -.06], [.07, -.035, .06], [.4, -.07, 0]]) dot(p, 'rgba(255,246,226,A)', 26, ll); }
      lx.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  const N = parts.length;
  let ready = false, shown = 0, finished = false;
  const t0 = performance.now(); let lastL = t0;
  const loaded = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
  Promise.all([loaded, document.fonts ? document.fonts.ready : null]).then(() => { ready = true; });
  setTimeout(() => { ready = true; }, 7000);
  const finish = () => {
    loader.classList.add('done');
    document.documentElement.classList.remove('is-loading');
    setTimeout(() => { loader.remove(); loaderOn = false; }, 1700);
  };
  const step = now => {
    const elp = (now - t0) / 1000, ldt = Math.min(.25, (now - lastL) / 1000); lastL = now;
    const goal = Math.min(ready ? 1 : Math.min(.9, .25 + elp * .3), clamp(elp / (reduce ? .8 : 3.6)));
    shown += (goal - shown) * (1 - Math.exp(-ldt * 5.5));
    if (goal >= 1 && shown > .993) shown = 1;
    pct.textContent = pad(Math.round(shown * 100));
    const ts = now / 1000;
    parts.forEach((p, i) => { if (p.start < 0 && shown >= (i + .4) / N * .92) { p.start = ts; msg.textContent = p.label; } });
    if (shown === 1 && parts.every(p => p.start >= 0 && ts - p.start >= DUR) && !finished) {
      finished = true; built = ts;
      msg.textContent = 'Cleared for take-off';
      loader.classList.add('built');
      if (reduce) { setTimeout(finish, 300); return; }
      setTimeout(() => {
        const t = performance.now() / 1000;
        yaw0 = yaw; yaw1 = yaw0 + (((-.3 - yaw0) % TAU) + TAU + Math.PI) % TAU - Math.PI;   // shortest turn to line up
        goAt = t; loader.classList.add('go');
        setTimeout(finish, 1900);
      }, 900);
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
})();
