import { Renderer } from './gl.js';
import { Sound, DROP_LENGTH } from './audio.js';
import { CameraSource, PuppetSource } from './tracker.js';

const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const CHARGE_TIME = 5.5, HOLD_LIMIT = 3.4;

// fade: how quickly bolts, back layer and sparks die away. flow: rise, curl, cooling (fire only).
const ELEMENTS = [
  { key: 'lightning', name: ['Heaven', 'Splitter'], kanji: '天裂', ink: '#06031a', css: '#7a55ff', VIOLET: [.30, .14, 1], PALE: [.80, .74, 1], EMBER: [1, .48, .16], VOID: [.012, .004, .045], fade: [17, 11, 22], grav: 1.1 },
  { key: 'fire', name: ['Crimson', 'Lotus'], kanji: '紅蓮', ink: '#1c0402', css: '#ff5a1f', VIOLET: [1, .13, .015], PALE: [1, .74, .36], EMBER: [1, .42, .08], VOID: [.035, .004, .002], fade: [1.1, .8, 13], grav: -.55 },
  { key: 'ice', name: ['Absolute', 'Zero'], kanji: '零度', ink: '#01121f', css: '#4cc9ff', VIOLET: [.02, .42, .95], PALE: [.74, .95, 1], EMBER: [.55, .85, 1], VOID: [.001, .014, .04], fade: [20, 11, 16], grav: .5 },
  { key: 'void', name: ['Hollow', 'Sky'], kanji: '虚空', ink: '#14000a', css: '#ff2f7d', VIOLET: [1, .05, .30], PALE: [1, .76, .82], EMBER: [1, .16, .42], VOID: [.018, 0, .010], fade: [14, 10, 12], grav: 0 },
  { key: 'kame', name: ['Kamehame', 'Ha!'], kanji: '亀波', ink: '#010b24', css: '#3f8cff', VIOLET: [.04, .27, 1], PALE: [.78, .93, 1], EMBER: [.35, .68, 1], VOID: [.001, .008, .04], fade: [16, 11, 13], grav: 0 },
  { key: 'rasengan', name: ['Rasen', 'gan'], kanji: '螺旋', ink: '#00141c', css: '#35d0e6', VIOLET: [.03, .50, .88], PALE: [.82, .98, 1], EMBER: [.45, .88, 1], VOID: [.001, .014, .025], fade: [16, 11, 12], grav: 0 },
  { key: 'shrine', name: ['Malevolent', 'Shrine'], kanji: '伏魔', ink: '#0d0000', css: '#e8202a', VIOLET: [.92, .015, .02], PALE: [1, .74, .66], EMBER: [1, .10, .05], VOID: [.016, 0, .001], fade: [9, 9, 12], grav: -.25 },
  { key: 'spirit', name: ['Spirit', 'Bomb'], kanji: '元気', ink: '#01122b', css: '#8fd0ff', VIOLET: [.08, .38, 1], PALE: [.84, .97, 1], EMBER: [.55, .84, 1], VOID: [.001, .012, .04], fade: [16, 11, 9], grav: -.7 },
  { key: 'saiyan', name: ['Super', 'Saiyan'], kanji: '覚醒', ink: '#1a0d00', css: '#ffc62e', VIOLET: [1, .42, .02], PALE: [1, .88, .48], EMBER: [1, .70, .20], VOID: [.03, .014, .001], fade: [14, 10, 10], grav: -.9 },
].map((e, i) => ({ ...e, i }));
const by = k => ELEMENTS.find(e => e.key === k);
// Wishes: the sky's colour gives away the rarity. Gold ones are versions you cannot get any other way.
const TIER = { 3: { VIOLET: [.05, .30, 1], PALE: [.75, .90, 1], EMBER: [.4, .7, 1], VOID: [.002, .008, .035] }, 4: { VIOLET: [.42, .06, 1], PALE: [.90, .74, 1], EMBER: [.7, .3, 1], VOID: [.014, .002, .04] }, 5: { VIOLET: [1, .42, .02], PALE: [1, .88, .5], EMBER: [1, .7, .2], VOID: [.03, .012, .001] } };
const WISH = { key: 'wish', i: 9, name: ['Make a', 'Wish'], kanji: '願星', ink: '#02061a', css: '#8fd0ff', fade: [9, 6, 5], grav: .1 };
const GOLD = [
  { ...by('kame'), id: 'final', name: ['Final', 'Flash'], kanji: '終閃', ink: '#1a0d00', css: '#ffd23f', VIOLET: [1, .46, .02], PALE: [1, .92, .55], EMBER: [1, .75, .2], VOID: [.03, .014, .001] },
  { ...by('kame'), id: 'galick', name: ['Galick', 'Gun'], kanji: '紫砲', ink: '#12001c', css: '#c04bff', VIOLET: [.52, .03, 1], PALE: [.95, .76, 1], EMBER: [.8, .3, 1], VOID: [.018, .001, .035] },
  { ...by('lightning'), id: 'black', name: ['Black', 'Flash'], kanji: '黒閃', ink: '#140000', css: '#ff2233', VIOLET: [1, .015, .03], PALE: [1, .55, .5], EMBER: [1, .1, .05], VOID: [.012, 0, 0] },
  { ...by('rasengan'), id: 'beast', name: ['Vermilion', 'Rasengan'], kanji: '尾獣', ink: '#1c0400', css: '#ff6a2b', VIOLET: [1, .12, .01], PALE: [1, .78, .5], EMBER: [1, .4, .1], VOID: [.03, .004, 0] },
];
const POOL = { 3: ['lightning', 'fire', 'ice', 'void'].map(by), 4: ['kame', 'rasengan', 'shrine', 'spirit', 'saiyan'].map(by), 5: GOLD };
const VICTORY = { id: 'victory', name: ['Total', 'Victory'], kanji: '勝利', ink: '#06031a' }, DEFEAT = { id: 'defeat', name: ['Shadow', 'Wins'], kanji: '敗北', ink: '#06031a' };
let el = ELEMENTS[0], bySign = false, signHeld = null, signTime = 0, surge = 0, shatter = 0, spike = 0, eclipse = 0, frost = 0, vertical = false;
let head = null, headTime = 0, raised = 0, fistTime = 0;
let shout = 0, power = 0, wished = 0, gold = 0, goldUntil = 0, night = 0, wish = null, pity = 0, vs = null;
const might = () => 1 + .4 * power + (gold > .3 && el.key !== 'saiyan' ? .25 : 0); // shouting, rare wishes and golden hair all hit harder
let shrine = 0, twist = 0, cupped = 0, slashes = [], cuts = [0, 1, 2].map(() => ({ a: 0, c: 0, s: 0 }));
let anchor = { x: 0, y: 0, size: .1 }, beam = { x: 0, y: 0, dx: 1, dy: 0, side: true, w: 0, reach: 0 };
let hole = { x: 0, y: 0, r: 0 }, palette = Object.fromEntries(['VIOLET', 'PALE', 'EMBER', 'VOID'].map(k => [k, [...ELEMENTS[0][k]]]));

const canvas = $('stage');
let R, sound = null, source = new PuppetSource(), puppet = source, tracking = false;
let state = 'intro', since = 0, charge = 0, dark = 1, flash = 0, rim = 0, zoom = 1, shake = 0, boltClock = 0, scale = 1, slow = 0;
let hands = [], glow = [{ x: 0, y: 0, p: 0, r: .1 }, { x: 0, y: 0, p: 0, r: .1 }], face = { x: .5, y: .4, size: .3 }, frozenHands = [];
let shock = { x: 0, y: 0, r: 9, a: 0 }, strikes = [], beats = [], outline = [], sparks = [], primed = false, openedSince = 0;
source.cx = 985; source.pointer.x = .64; source.pointer.y = .3;

const soft = $('soft'); soft.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
const calm = () => soft.checked ? .22 : 1;

// ---------- screen mapping ----------
function cover() { const v = source.width / source.height, c = R.aspect; return c > v ? [1, v / c] : [c / v, 1]; }
function toScreen(x, y) { const [cx, cy] = cover(); return { x: ((1 - x - .5) / cx + .5) * R.aspect, y: (y - .5) / cy + .5 }; }
function fit() {
  if (rec.active) return; // resizing would break the clip
  document.body.classList.toggle('vertical', vertical);
  const w = vertical ? 720 : innerWidth, h = vertical ? 1280 : innerHeight;
  const k = (vertical ? 1 : Math.min(devicePixelRatio || 1, 1600 / Math.max(w, h), 1000 / Math.min(w, h))) * scale;
  R.resize(Math.max(2, Math.round(w * k / 2) * 2), Math.max(2, Math.round(h * k / 2) * 2));
}

function select(key, sign = false) { wished = 0; use(by(key), sign); }
function use(move, sign) {
  const key = move.key; el = move; bySign = sign; R.setMove(el); sound?.setElement(el.key);
  document.body.style.setProperty('--el', el.css);
  for (const b of document.querySelectorAll('#elements button')) b.setAttribute('aria-pressed', b.dataset.el === key);
}

// ---------- lightning ----------
function bolt(ax, ay, bx, by, { w = .0022, i = 1, jag = .22, layer = 0, branch = 0, depth = 6 } = {}) {
  let pts = [[ax, ay], [bx, by]], len = Math.hypot(bx - ax, by - ay), off = len * jag;
  const levels = Math.max(2, Math.min(depth, Math.ceil(Math.log2(len / .012))));
  for (let l = 0; l < levels; l++) {
    const out = [pts[0]];
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, o = rnd(-off, off);
      out.push([(x0 + x1) / 2 - dy / d * o, (y0 + y1) / 2 + dx / d * o], pts[k]);
    }
    pts = out; off *= .52;
  }
  const n = pts.length - 1;
  for (let k = 0; k < n; k++) R.seg(...pts[k], ...pts[k + 1], w * (branch < 0 ? 1 - .7 * k / n : 1), i * (branch < 0 ? 1 - k / n : 1), layer);
  for (let b = 0; b < branch; b++) {
    const k = Math.floor(rnd(n * .1, n * .8)), [x, y] = pts[k], a = Math.atan2(by - ay, bx - ax) + rnd(.35, .95) * (Math.random() < .5 ? -1 : 1), l = len * rnd(.12, .38);
    bolt(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, { w: w * .55, i: i * .6, jag: .2, layer, branch: -1, depth: 5 });
  }
}
function spark(x, y, vx, vy, life, pull) { if (sparks.length < 900) sparks.push({ x, y, vx, vy, t: life, life, pull }); }
function burst(x, y, n, v) { for (let k = 0; k < n; k++) { const a = rnd(6.283), s = v * rnd(.15, 1) ** 1.5; spark(x, y, Math.cos(a) * s, Math.sin(a) * s - .25, rnd(.4, 1.5)); } }
function moveSparks(dt) {
  sparks = sparks.filter(s => (s.t -= dt) > 0);
  for (const s of sparks) {
    const ox = s.x, oy = s.y;
    if (s.pull) {
      const g = s.pull === 3 ? hole : glow[s.pull - 1], dx = g.x - s.x, dy = g.y - s.y, d = Math.hypot(dx, dy) + .01;
      s.vx += (dx / d * 3.4 - dy / d * 1.9) * dt; s.vy += (dy / d * 3.4 + dx / d * 1.9) * dt; s.vx *= 1 - 1.4 * dt; s.vy *= 1 - 1.4 * dt;
      if (d < g.r * (s.pull === 3 ? .95 : .3)) s.t = 0;
    } else { s.vy += el.grav * dt; s.vx *= 1 - .9 * dt; s.vy *= 1 - .9 * dt; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    R.seg(ox, oy, s.x + s.vx * .008, s.y + s.vy * .008, s.pull ? .0006 : .0009, clamp(s.t / s.life * 1.6) * (s.pull ? .5 : .85), 2);
  }
}
function findOutline() { // points along your silhouette, for arcs that crawl over the body
  const m = source.mask; outline = []; if (!m) return;
  for (let k = 0; k < 1500 && outline.length < 110; k++) {
    const x = 2 + rnd(m.width - 4) | 0, y = 2 + rnd(m.height - 4) | 0, i = y * m.width + x;
    if (m.data[i] > 127 && (m.data[i - 2] < 127 || m.data[i + 2] < 127 || m.data[i - 2 * m.width] < 127)) outline.push(toScreen(x / m.width, y / m.height));
  }
}
function strike(x, y, big) {
  strikes.push({ x, y, x0: x + rnd(-.45, .45) * R.aspect, t: big ? .5 : .3, life: big ? .5 : .3, big });
}

// ---------- fire: feed heat into the buffer, the shader makes it burn ----------
const blob = (x, y, w, i, layer = 0) => R.seg(x, y, x + .0005, y, w, i, layer);
function emitFire(dt) {
  const t = performance.now() / 1000, live = state === 'freeze' ? frozenHands : hands.map((h, k) => ({ ...glow[k], tips: h.tips }));
  for (const g of live) {
    if (!(g.p > .04)) continue;
    const n = 4 + Math.round(5 * g.p);
    for (let k = 0; k < n; k++) { const a = rnd(6.283), l = g.r * .62 * Math.sqrt(rnd()); blob(g.x + Math.cos(a) * l, g.y + Math.sin(a) * l * .8, g.r * rnd(.13, .26), rnd(.10, .19) * (.55 + g.p * .5)); }
    if (g.tips && g.p > .2) for (const p of g.tips) if (rnd() < .7) blob(p.x, p.y, .008, .2 * g.p);
    if (state !== 'freeze' && rnd() < dt * (20 + 70 * charge)) spark(g.x + rnd(-1, 1) * g.r, g.y + rnd(-.6, .6) * g.r, rnd(-.25, .25), -rnd(.2, .9), rnd(.6, 1.8));
  }
  if (live.length === 2 && glow[0].p > .2 && glow[1].p > .2 && state !== 'freeze') { // a rope of fire between your hands
    const [a, b] = glow; for (let k = 0; k < 26; k++) { const u = (k + rnd()) / 26, s = Math.sin(u * Math.PI); blob(mix(a.x, b.x, u), mix(a.y, b.y, u) + s * .05 * Math.sin(t * 9 + u * 11), rnd(.012, .024) * (.7 + charge), .17); }
  }
  if (outline.length && charge > .45) { const n = (charge - .4) * 26 + surge * 14; for (let k = 0; k < n; k++) { const p = outline[rnd(outline.length) | 0]; blob(p.x + rnd(-.01, .01), p.y + rnd(-.012, .012), rnd(.007, .024), rnd(.10, .22), 1); } }
  if (state === 'erupt') { // a wall of flame from the floor
    const n = 34 * Math.min(1, charge); for (let k = 0; k < n; k++) { const x = rnd(R.aspect), tongue = .5 + .5 * Math.sin(x * 9 + t * 2.3) * Math.sin(x * 4.1 - t * 1.7); blob(x, 1.06 - rnd(.05), rnd(.018, .042) * (.7 + .5 * surge), (.17 + .30 * tongue) * (.7 + surge * .6), 1); }
    if (rnd() < dt * 60) spark(rnd(R.aspect), 1, rnd(-.2, .2), -rnd(.5, 1.4), rnd(.8, 2));
  }
}

// ---------- ice: exact, six-sided, no flicker ----------
function crystal(x, y, len, rot, i, w = .0013) {
  for (let a = 0; a < 6; a++) {
    const th = rot + a * Math.PI / 3, cx = Math.cos(th), cy = Math.sin(th);
    R.seg(x, y, x + cx * len, y + cy * len, w, i, 0);
    for (const [u, l] of [[.34, .30], [.56, .34], [.78, .20]]) for (const s of [-1, 1]) {
      const bx = x + cx * len * u, by = y + cy * len * u, b = th + s * Math.PI / 3; R.seg(bx, by, bx + Math.cos(b) * len * l, by + Math.sin(b) * len * l, w * .7, i * .75, 0);
    }
  }
}
const seeded = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
function emitIce(dt) {
  const t = performance.now() / 1000, live = state === 'freeze' ? frozenHands : glow.filter((g, k) => hands[k] || g.p > .15);
  live.forEach((g, k) => {
    if (g.p < .04) return;
    const size = g.r * (.9 + 1.0 * charge) * Math.min(1, g.p * 1.6), turn = state === 'freeze' ? 0 : t * .22 * (k ? -1 : 1);
    crystal(g.x, g.y, size, turn, .5 * Math.min(1, .4 + g.p)); if (charge > .4) crystal(g.x, g.y, size * .55, -turn * 1.7 + .52, .5, .001);
    if (state !== 'freeze' && rnd() < dt * (12 + 50 * charge)) { const a = rnd(6.283), l = rnd(.15, .45); spark(g.x + Math.cos(a) * l, g.y + Math.sin(a) * l, 0, 0, rnd(.6, 1.2), k + 1); }
  });
  if (live.length === 2 && state !== 'freeze' && glow[0].p > .2 && glow[1].p > .2) { // a bridge of shards that grows as you pull apart
    const [a, b] = glow, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), n = Math.round(d * 34);
    R.seg(a.x, a.y, b.x, b.y, .0018, .8, 0);
    for (let k = 1; k < n; k++) { const u = k / n, l = (.02 + .085 * seeded(k)) * charge * (.4 + Math.sin(u * Math.PI)), s = k % 2 ? 1 : -1, q = th + s * (1.05 + .3 * seeded(k + 40)); const x = a.x + dx * u, y = a.y + dy * u; R.seg(x, y, x + Math.cos(q) * l, y + Math.sin(q) * l, .0013, .65, 0); }
  }
  if (state === 'erupt' && rnd() < dt * 70) spark(rnd(R.aspect), -.02, rnd(-.15, .15), rnd(.1, .4), rnd(1.5, 3));
}

// ---------- shrine: cuts ----------
function slashAt(x, y, len, w, life) { slashes.push({ x, y, a: rnd(-.9, .9) + (rnd() < .3 ? 1.57 : 0), len, w, t: life, life }); }
function cutPicture(power) { for (const c of cuts) { c.a = rnd(Math.PI); c.c = rnd(-.28, .28); c.s = rnd(.02, .055) * power * (rnd() < .5 ? -1 : 1) * (soft.checked ? .4 : 1); } sound?.slash(.5); }
function emitShrine(dt) {
  if (state === 'erupt') { if (rnd() < dt * 26 * charge) { slashAt(rnd(R.aspect), rnd(1), rnd(.35, 1.1), rnd(.0016, .004), .26); if (rnd() < .4) sound?.slash(.16); } }
  else for (const [k, g] of (state === 'freeze' ? frozenHands : glow).entries()) if (g.p > .08 && rnd() < dt * (5 + 20 * charge)) {
    const l = g.r * (1 + 1.6 * charge); slashAt(g.x + rnd(-l, l), g.y + rnd(-l, l), g.r * rnd(.9, 2.6), rnd(.0009, .002), .22); if (state === 'play' && rnd() < .3) sound?.slash(.07);
    spark(g.x + rnd(-l, l), g.y + rnd(-l, l), rnd(-.2, .2), rnd(-.3, 0), rnd(.4, 1));
  }
  slashes = slashes.filter(s => (s.t -= dt) > 0);
  for (const s of slashes) { // each one is drawn fast from end to end, thin at the tips
    const u = 1 - s.t / s.life, head = clamp(u * 3.2), tail = clamp(u * 1.7 - .7), cx = Math.cos(s.a) * s.len, cy = Math.sin(s.a) * s.len;
    for (let k = 0; k < 10; k++) { const a = mix(tail, head, k / 10), b = mix(tail, head, (k + 1) / 10); R.seg(s.x + cx * (a - .5), s.y + cy * (a - .5), s.x + cx * (b - .5), s.y + cy * (b - .5), s.w * (.15 + Math.sin(Math.PI * (a + b) / 2)), .9, 0); }
  }
}

// ---------- super saiyan: the ground lifts, arcs crawl over you ----------
function emitSaiyan(dt) {
  const k = state === 'erupt' ? 1.4 * charge : charge;
  if (rnd() < dt * 130 * k) spark(rnd(R.aspect), rnd(.6, 1.05), rnd(-.08, .08), -rnd(.2, 1.1) * (1 + shout), rnd(.6, 1.5));
  if (outline.length > 8 && charge > .5 && rnd() < dt * (6 + 16 * shout + 14 * surge)) {
    const a = outline[rnd(outline.length) | 0], c = outline[rnd(outline.length) | 0]; if (Math.hypot(a.x - c.x, a.y - c.y) < .35) bolt(a.x, a.y, c.x, c.y, { w: .0013, i: .9, jag: .3, branch: 1 });
  }
}

// ---------- void, kamehameha, rasengan: everything is drawn into one point ----------
function emitVoid(dt) {
  if (el.key === 'spirit') {
    if (state === 'erupt') for (let k = 0; k < 3 * charge; k++) spark(rnd(R.aspect), rnd(.7, 1.05), rnd(-.15, .15), -rnd(.3, 1.6), rnd(.6, 1.5)); // the ground lifts
    else if (hole.r > .01) for (let k = 0; k < 1 + charge * 2; k++) { const s = rnd(); spark(s < .6 ? rnd(R.aspect) : s < .8 ? -.02 : R.aspect + .02, s < .6 ? 1.03 : rnd(.3, 1), rnd(-.3, .3), -rnd(.2, .7), rnd(1, 1.8), 3); } // everyone lends their energy
    return;
  }
  if (state === 'erupt' && el.key === 'kame') { for (let k = 0; k < 5 * charge; k++) { const v = rnd(1.2, 3.4), a = rnd(6.283), s = beam.side ? .35 : v; spark(hole.x, hole.y, (beam.side ? beam.dx * v : 0) + Math.cos(a) * s, (beam.side ? beam.dy * v : 0) + Math.sin(a) * s, rnd(.3, .9)); } return; }
  if (state === 'erupt' && el.key === 'rasengan') { for (let k = 0; k < 5 * charge; k++) { const a = rnd(6.283), v = rnd(.7, 2.2), q = hole.r * 1.1; spark(hole.x + Math.cos(a) * q, hole.y + Math.sin(a) * q, Math.cos(a) * v * .5 - Math.sin(a) * v, Math.sin(a) * v * .5 + Math.cos(a) * v, rnd(.4, 1)); } return; }
  if (state === 'erupt') { for (let k = 0; k < 3; k++) { const a = rnd(6.283), l = rnd(.7, 1.1); spark(face.x + Math.cos(a) * l, face.y + Math.sin(a) * l, 0, 0, rnd(.6, 1.3), 3); } return; }
  if (hole.r < .008) return;
  const n = (state === 'freeze' ? 10 : 2 + charge * 7);
  for (let k = 0; k < n; k++) {
    const p = outline.length && rnd() < .45 * charge ? outline[rnd(outline.length) | 0] : null, a = rnd(6.283), l = rnd(.2, .65); // pieces of you go too
    if (p) spark(p.x, p.y, 0, 0, rnd(.7, 1.3), 3); else spark(hole.x + Math.cos(a) * l, hole.y + Math.sin(a) * l, -Math.sin(a) * .35, Math.cos(a) * .35, rnd(.6, 1.2), 3);
  }
}
function moveHole(dt) {
  const [a, b] = glow, two = hands.length === 2 && a.p > .15 && b.p > .15; let want = 0;
  if (el.key === 'kame') return moveBeam(dt, a, b);
  if (el.key === 'spirit') return moveSpirit(dt);
  if (el.key === 'rasengan' && state === 'erupt') { const g = a.p > .08 ? a : b; if (g.p > .08) { hole.x = g.x; hole.y = g.y - g.r * .2; } want = (.10 + .05 * surge) * charge * might(); }
  if (['void', 'rasengan'].includes(el.key) && state !== 'erupt') {
    if (state === 'freeze') want = el.key === 'void' ? Math.min(.3, .1 + since * .09) : Math.min(.17, .09 + since * .05);
    else if (two) { const d = Math.hypot(a.x - b.x, a.y - b.y); hole.x = (a.x + b.x) / 2; hole.y = (a.y + b.y) / 2; want = clamp(d * .24 * (.45 + .6 * charge), .015, .24); } // pull apart to widen it
    else { const g = a.p >= b.p ? a : b; if (g.p > .04) { hole.x = g.x; hole.y = Math.max(.08, g.y - g.r * .35); want = g.r * (.22 + .5 * charge) * Math.min(1, g.p * 1.5); } }
  }
  if (state === 'erupt' && el.key === 'void') { hole.x = face.x; hole.y = face.y; hole.r = 0; } else hole.r = mix(hole.r, want, ease(dt, want > hole.r ? 9 : 14));
}

const handsY = () => hands.reduce((s, h) => s + h.y, 0) / hands.length, handsX = () => hands.reduce((s, h) => s + h.x, 0) / hands.length;
function moveSpirit(dt) {
  if (state === 'erupt') { // it lands behind you on the first beat and becomes a dome of light
    hole.x = R.aspect / 2 + (hole.x - R.aspect / 2) * Math.exp(-dt); hole.y = 1.0; hole.r = mix(hole.r, (.50 + .13 * surge) * charge * Math.min(1, R.aspect * .9) * might(), ease(dt, 13)); return;
  }
  if (state === 'freeze') { if (since > .85) { const u = clamp((since - .85) / .45); hole.y = mix(hole.y, 1, u * u * .35); hole.r = mix(hole.r, .13, u * .2); } return; }
  const want = charge > .02 ? (.03 + .24 * charge) * Math.min(1, R.aspect) : 0; hole.r = mix(hole.r, want, ease(dt, 6));
  if (hands.length) { const k = ease(dt, 10); hole.x = mix(hole.x, handsX(), k); hole.y = mix(hole.y, Math.max(.03, Math.min(handsY(), head?.y ?? 1) - hole.r - .05), k); }
}
const handsLow = () => hands.length > 0 && handsY() > (head?.y ?? .35) + .08; // hands out of the top of the picture still count as up
function watchHead(now) { // only look for your face when both hands are high enough to matter
  if (now - headTime < 180 || source === puppet || hands.length < 2 || handsY() > .5) return;
  headTime = now; try { const f = source.face(); if (f) head = { ...toScreen(f.x, f.y), size: f.size / cover()[1] }; } catch { head = null; }
}

// The Kamehameha follows both hands. Where you push them from and to decides where the beam goes.
function moveBeam(dt, a, b) {
  const seen = hands.length > 0 && state !== 'freeze'; let size = anchor.size;
  if (seen) { const n = hands.length; hole.x = hands.reduce((s, h) => s + h.x, 0) / n; hole.y = hands.reduce((s, h) => s + h.y, 0) / n; size = hands.reduce((s, h) => s + h.size, 0) / n; }
  const erupting = state === 'erupt', slow = ease(dt, charge < .3 ? 8 : 1.6);
  if (state === 'play' && seen) { // where the charge is being held; a quick push leaves this behind
    if (source === puppet) anchor = { x: R.aspect / 2, y: .62, size }; else { anchor.x = mix(anchor.x, hole.x, slow); anchor.y = mix(anchor.y, hole.y, slow); anchor.size = mix(anchor.size, size, slow); }
  }
  if (erupting && beam.side && seen) { const dx = hole.x - anchor.x, dy = hole.y - anchor.y, d = Math.hypot(dx, dy); if (d > .1) { const k = ease(dt, 7); beam.dx = mix(beam.dx, dx / d, k); beam.dy = mix(beam.dy, dy / d, k); const l = Math.hypot(beam.dx, beam.dy) || 1; beam.dx /= l; beam.dy /= l; } }
  beam.w = mix(beam.w, erupting && beam.side ? (.105 + .045 * surge) * charge * might() : 0, ease(dt, erupting ? 18 : 10)); beam.reach = erupting ? beam.reach + dt * 4.5 : 0;
  const want = erupting ? (beam.side ? .125 : .26 + .12 * surge + Math.min(.12, since * .05)) * charge * might() : state === 'freeze' ? .11 + .02 * Math.sin(since * 30) : seen && charge > .02 ? .018 + .085 * charge : 0;
  hole.r = mix(hole.r, want, ease(dt, 12));
}
const thrust = () => Math.hypot(hole.x - anchor.x, hole.y - anchor.y) > .15 || hands.length > 0 && hands.reduce((s, h) => s + h.size, 0) / hands.length > anchor.size * 1.4;
function aimBeam() { const dx = hole.x - anchor.x, dy = hole.y - anchor.y, d = Math.hypot(dx, dy); const n = hands.length, grew = n ? hands.reduce((s, h) => s + h.size, 0) / n / anchor.size : 1; beam.side = d > (grew > 1.3 ? .38 : .11); // hands got bigger: you pushed at the viewer
  beam.reach = 0; if (beam.side) { beam.dx = dx / d; beam.dy = dy / d; } }

// ---------- the frame-by-frame energy ----------
function emit(dt) {
  if (el.key === 'lightning') emitLightning(dt);
  else {
    boltClock += dt; if (el.key === 'fire') emitFire(dt); else if (el.key === 'ice') emitIce(dt); else if (el.key === 'shrine') emitShrine(dt); else if (el.key === 'saiyan') emitSaiyan(dt); else if (el.key === 'wish') emitWish(dt); else if (vs) emitVersus(dt); else emitVoid(dt);
    strikes.length = 0; moveSparks(dt);
  }
}
function emitLightning(dt) {
  boltClock += dt;
  const tick = boltClock > 1 / 24; if (tick) boltClock %= 1 / 24;
  const live = state === 'freeze' ? [] : hands;
  live.forEach((h, k) => {
    const g = glow[k]; if (!g || g.p < .04) return;
    if (tick) {
      for (const t of h.tips) if (rnd() < .3 + g.p * .5) bolt(t.x, t.y, g.x + rnd(-.3, .3) * g.r, g.y + rnd(-.3, .3) * g.r, { w: .0009 + .0008 * g.p, i: .35 + .5 * g.p, jag: .28 });
      if (rnd() < g.p * .75) { const a = rnd(6.283), l = g.r * rnd(1.2, 1.5 + charge * 2.4); bolt(g.x, g.y, g.x + Math.cos(a) * l, g.y + Math.sin(a) * l, { w: .0013, i: .8, branch: 2, jag: .25 }); if (sound && rnd() < .5) sound.crackle(g.x / R.aspect * 2 - 1, .07 + .16 * g.p); }
      if (state !== 'erupt') for (let n = 0; n < 1 + charge * 3; n++) { const a = rnd(6.283), l = rnd(.18, .5); spark(g.x + Math.cos(a) * l, g.y + Math.sin(a) * l, 0, 0, rnd(.5, 1), k + 1); }
    }
  });
  if (tick && live.length === 2 && glow[0].p > .2 && glow[1].p > .2) { // the storm between your hands
    const [a, b] = glow, d = Math.hypot(a.x - b.x, a.y - b.y), n = 2 + Math.round(charge * 2);
    for (let k = 0; k < n; k++) bolt(a.x, a.y, b.x, b.y, { w: k ? .0012 : .0016 + .0012 * charge, i: k ? .5 : 1.1, jag: rnd(.12, .34), branch: k < 1 ? 2 + Math.round(d * 4) : 1 });
  }
  if (tick && outline.length > 8 && (charge > .55 || state === 'erupt')) {
    const n = state === 'erupt' ? 7 : Math.round((charge - .5) * 9);
    for (let k = 0; k < n; k++) {
      const a = outline[rnd(outline.length) | 0]; let best = null, bd = .22;
      for (let j = 0; j < 14; j++) { const c = outline[rnd(outline.length) | 0], d = Math.hypot(a.x - c.x, a.y - c.y); if (d > .05 && d < bd) { bd = d; best = c; } }
      if (best) bolt(a.x, a.y, best.x, best.y, { w: .0012, i: .75, jag: .3, branch: 1 });
    }
  }
  if (state === 'freeze' && tick) for (const h of frozenHands) for (let k = 0; k < 2; k++) { const a = rnd(6.283), l = h.r * rnd(1, 2.4); bolt(h.x, h.y, h.x + Math.cos(a) * l, h.y + Math.sin(a) * l, { w: .0014, i: 1, branch: 1 }); }
  strikes = strikes.filter(s => (s.t -= dt) > 0);
  for (const s of strikes) if (tick || s.t > s.life - .03) {
    const f = s.t / s.life;
    if (s.big) { bolt(s.x0, -.05, s.x, s.y, { w: .0065 * f + .001, i: 1.9 * f, branch: 9, jag: .13, depth: 7 }); bolt(s.x0, -.05, s.x, s.y, { w: .002, i: f, branch: 3, jag: .22 }); }
    else bolt(s.x0, -.05, s.x, s.y, { w: .0045 * f + .001, i: 1.7 * f, branch: 6, jag: .16, layer: 1, depth: 7 });
  }
  moveSparks(dt);
}

// ---------- flow ----------
function go(next) { state = next; since = 0; document.body.classList.toggle('casting', ['freeze', 'erupt', 'wish', 'reveal'].includes(next)); document.body.classList.toggle('versus', next === 'versus'); document.body.dataset.screen = next === 'intro' ? 'intro' : 'play'; }
function freeze() {
  go('freeze'); primed = false; openedSince = 0; aimFace();
  frozenHands = glow.filter(g => g.p > .1).map(g => ({ ...g }));
  sound?.freeze(); flash = .55 * calm(); shake = .5;
}
function aimFace() { // whose eyes go in the cut-in
  let f = null; try { f = source.face(); } catch (e) { console.warn('Face detection failed, using the middle of the picture', e); }
  const p = f ? toScreen(f.x, f.y) : { x: R.aspect / 2, y: .38 };
  face = { ...p, size: clamp((f?.size ?? .32) / cover()[1], .12, .8) };
}
const is2 = k => ['kame', 'rasengan', 'spirit'].includes(k); // moves whose centre is the ball, not the hand
function erupt() {
  power = Math.max(power, shout, wished);
  go('erupt');
  if (el.key === 'kame') { if (hands.length) { hole.x = hands.reduce((s, h) => s + h.x, 0) / hands.length; hole.y = hands.reduce((s, h) => s + h.y, 0) / hands.length; } aimBeam(); }
  if (el.key === 'shrine') { slashes = []; cutPicture(1.5); }
  if (el.key === 'rasengan' && glow[0].p > .08) { hole.x = glow[0].x; hole.y = glow[0].y - glow[0].r * .2; }
  const g = is2(el.key) ? hole : hands[0] ? glow[0] : frozenHands[0] ?? { x: R.aspect / 2, y: .4 };
  if (el.key === 'saiyan') { goldUntil = performance.now() + 45000; g.x = face.x; g.y = face.y + .1; }
  flash = 1 * calm() + .1; shake = 1.6 * might(); zoom = 1.25; shock = { x: g.x, y: g.y, r: 0, a: 1 }; charge = 1;
  surge = 1.6; sparks = []; if (el.key === 'ice') shatter = 1.3;
  strike(g.x, g.y, true); for (const k of [.12, .88]) strike(R.aspect * k, 1.05); burst(g.x, g.y, 420, 2.6 * might());
  beats = sound ? sound.drop().strikes.slice(1) : [];
}
const PROMPTS = {
  find: 'Raise an open palm', hold: 'Hold it', both: 'Hold it, or bring in your other hand', feed: 'Open your hand to charge it', cup: 'Bring your hands back together', push: 'HAAA! Push your hands out!', lend: 'Everyone, lend me your energy…', raise: 'Keep both hands up', throw: 'Throw it down!', ready: 'Clench your fist', open: 'Now open your hand',
  shout: 'Hold it. Now shout!', scream: 'Now scream!', fists: 'Keep both fists clenched', swipe: 'Swipe down to make a wish', join: 'Stand side by side and cup your hands', wait: 'Waiting for a challenger', pump: 'Pump your hands! Faster!',
  mscream: 'Hold it', mswipe: 'Click to make a wish', mjoin: 'A shadow is coming', mpump: 'Click as fast as you can!',
  mfind: 'Move into view', mpush: 'Press and hold', mthrow: 'Press and hold', mready: 'Press and hold', mopen: 'Let go',
};
let shown = '';
function prompt(key, fill = 1) {
  const el = $('prompt'); el.classList.toggle('off', !key); if (!key) { shown = ''; return; }
  const text = key === 'kame' ? ['Kaaa', 'Kaaa meee', 'Kaaa meee haaa', 'Kaaa meee haaa meee'][Math.min(3, Math.floor(fill * 4))] + '…' : PROMPTS[(source === puppet && PROMPTS['m' + key]) ? 'm' + key : key] ?? key;
  if (shown !== text) { el.innerHTML = '<span></span>'; el.firstChild.textContent = shown = text; }
  el.firstChild.style.setProperty('--fill', fill * 100 + '%');
}

function logic(dt) {
  since += dt;
  if (vs) return versus(dt);
  const signing = hands.find(h => h.sign)?.sign ?? null, open = hands.filter(h => h.open > .6 && !h.sign), fists = hands.filter(h => h.open < .35 && h.curled && !h.sign);
  signTime = signing === signHeld ? signTime + dt : 0; signHeld = signing;
  if (state === 'play') {
    const rate = dt / CHARGE_TIME * (1 + 1.8 * shout);
    if (signing === 'wish') { if (signTime > .35 && !primed) return startWish(); }
    else if (signing && signTime > .25 && !primed && el.key !== signing) { select(signing, true); charge = Math.min(charge, .2); }
    // Two hands almost touching: the most famous pose there is
    const both = hands.length === 2 && !signing && Math.hypot(hands[0].x - hands[1].x, hands[0].y - hands[1].y) < 1.95 * Math.max(hands[0].size, hands[1].size);
    cupped = both && el.key !== 'spirit' ? cupped + dt : 0; const spirit = el.key === 'spirit' && source !== puppet, kame = el.key === 'kame' && source !== puppet;
    if (cupped > .35 && !primed && el.key !== 'kame') { select('kame', true); charge = Math.min(charge, .2); anchor = { x: hole.x = (hands[0].x + hands[1].x) / 2, y: hole.y = (hands[0].y + hands[1].y) / 2, size: hands[0].size }; }
    // Both hands above your head
    watchHead(performance.now());
    const above = hands.length === 2 && !signing && hands.every(h => h.y < (head ? head.y - Math.max(.2, head.size * .95) : .16)); raised = above ? raised + dt : 0;
    if (raised > .4 && !primed && el.key !== 'spirit' && source !== puppet) { select('spirit', true); charge = Math.min(charge, .15); hole.x = handsX(); hole.y = .1; hole.r = 0; }
    // Two fists, apart and not overhead: power up
    const two = fists.length === 2 && !both && !above, saiyan = el.key === 'saiyan' && source !== puppet;
    fistTime = two && Math.hypot(fists[0].x - fists[1].x, fists[0].y - fists[1].y) > 2.3 * fists[0].size ? fistTime + dt : 0;
    if (fistTime > .7 && !primed && charge < .35 && !['saiyan', 'spirit'].includes(el.key)) { select('saiyan', true); charge = Math.min(charge, .1); }
    if (saiyan) { if (fists.length) charge = clamp(charge + rate * (sound?.mic ? .6 + 1.4 * shout : 1)); else { charge = clamp(charge - dt * .25); if (!charge && !wished && hands.length) select('lightning'); } }
    else if (spirit) { if (!handsLow()) charge = clamp(charge + rate * .95); else if (!primed) { charge = clamp(charge - dt * .3); if (!charge && !wished) select('lightning'); } }
    else if (kame) { if (both || hands.length === 1) charge = clamp(charge + rate * 1.25); else charge = clamp(charge - dt * (primed ? .05 : .15)); } // cupped hands often read as one
    else if (signing && el.key === signing && !open.length) charge = Math.max(charge, mix(charge, .2, ease(dt, 4)));
    else if (open.length) charge = clamp(charge + rate * (open.length > 1 ? 1.5 : 1));
    else if (!hands.length) charge = clamp(charge - dt * .12);
    if (charge >= 1) primed = true; else if (charge < .6) primed = false; // stays armed through the clench itself
    if (charge > .25) rec.start(); else if (charge < .05) rec.cancel();
    openedSince = fists.length ? openedSince + dt : 0;
    if (primed && (saiyan || (spirit ? handsLow() : kame ? thrust() : fists.length && openedSince > .035))) freeze();
    else if (saiyan) prompt(sound?.mic && shout < .35 ? 'scream' : 'fists', charge);
    else if (el.key === 'spirit') prompt(primed ? 'throw' : spirit && handsLow() ? 'raise' : 'lend', charge);
    else if (el.key === 'kame' && (primed || hands.length)) prompt(primed ? 'push' : kame && hands.length === 2 && !both ? 'cup' : 'kame', charge);
    else prompt(primed ? 'ready' : sound?.mic && source !== puppet && open.length && charge > .35 && shout < .3 ? 'shout' : signing && !open.length ? 'feed' : open.length === 1 && charge > .15 && source !== puppet ? 'both' : open.length ? 'hold' : 'find', charge);
    sound?.charge(charge);
  } else if (state === 'freeze') {
    const auto = ['kame', 'spirit', 'saiyan'].includes(el.key) && source !== puppet; // no fist to open: it fires as you finish the push
    prompt(since > 1.5 && !auto ? 'open' : null); if (auto && since > 1.3) return erupt();
    openedSince = open.length && !fists.length ? openedSince + dt : 0;
    if ((since > 1.25 && openedSince > .03) || since > HOLD_LIMIT) erupt();
  } else if (state === 'erupt') {
    prompt(null); surge = Math.max(surge, shout * 1.3); power = Math.max(power, shout);
    const t = sound ? sound.ctx.currentTime : 0;
    while (beats.length && beats[0] <= t + .02) {
      beats.shift(); const last = !beats.length; surge = last ? 1.5 : 1; if (el.key === 'ice') shatter = last ? 1 : .55; if (el.key === 'shrine') cutPicture(last ? 1.5 : 1);
      strike(rnd(.08, .92) * R.aspect, rnd(.75, 1.1)); if (rnd() < .6) strike(rnd(.05, .95) * R.aspect, 1.05);
      flash = Math.max(flash, .3 * calm()); shake = Math.max(shake, .6); zoom = Math.max(zoom, 1.07);
      const g = is2(el.key) ? { ...hole, p: 1 } : glow[0]; if (g.p > .1) { strike(g.x, g.y, true); burst(g.x, g.y, 90, 1.7); shock = { x: g.x, y: g.y, r: 0, a: last ? .9 : .45 }; }
    }
    if (since > DROP_LENGTH) { charge = 0; power = 0; go('play'); rec.finish(); if (bySign) select('lightning'); }
    else if (since > DROP_LENGTH - 1.4) charge = clamp((DROP_LENGTH - since) / 1.4);
  } else if (state === 'wish') wishing(dt); else if (state === 'reveal') { prompt(null); if (since > 2.7) { go('play'); charge = .3; primed = false; } }
}

// ---------- wish ----------
function startWish() {
  if (state !== 'play') return;
  go('wish'); charge = 0; primed = false; sparks = []; wish = { got: null, tier: 3, tops: new Map(), x: 0, y: 0 }; use({ ...WISH, ...TIER[3] }, true); puppet.pointer.down = false;
}
function wishing(dt) {
  if (!wish.got) {
    let swiped = wish.clicked;
    for (const h of hands) { const id = h.x < R.aspect / 2, top = Math.min(h.y, (wish.tops.get(id) ?? h.y) + dt * .5); wish.tops.set(id, top); if (h.y - top > .22) swiped = true; } // slow movements do not count
    prompt('swipe'); if (since > 12) { go('play'); return select('lightning'); }
    if (!swiped || since < .4) return;
    const luck = rnd(), stars = ++pity >= 5 || luck < .2 ? 5 : luck < .6 ? 4 : 3; if (stars === 5) pity = 0; // a gold one at least every fifth wish
    const from = POOL[stars]; wish.got = { ...from[rnd(from.length) | 0], stars }; wish.got.id = (wish.got.id ?? wish.got.key) + stars;
    since = 0; rec.start(); sound?.chime(1); return prompt(null);
  }
  const tier = Math.min(wish.got.stars, since > 1.5 ? 5 : since > .85 ? 4 : 3);
  if (tier > wish.tier) { wish.tier = tier; use({ ...WISH, ...TIER[tier] }, true); sound?.chime(tier); flash = .25 * calm(); shake = .5; }
  if (since < 2.2) return;
  const { got } = wish; aimFace(); frozenHands = []; go('reveal'); use(got, true); wished = [.01, .5, 1][got.stars - 3];
  flash = calm(); shake = 1.3; shock = { x: wish.x, y: wish.y, r: 0, a: 1 }; burst(wish.x, wish.y, 260, 2.2); sound?.fanfare(got.stars);
}
function emitWish(dt) {
  const t = performance.now() / 1000;
  if (!wish.got) { // one star, waiting
    const x = R.aspect / 2, y = .17, l = .035 + .02 * Math.sin(t * 3); wish.x = x; wish.y = y;
    for (const [dx, dy] of [[l, 0], [0, l * 1.7]]) R.seg(x - dx, y - dy, x + dx, y + dy, .0016, .9, 0); blob(x, y, .006, .9);
    if (rnd() < dt * 14) spark(x, y, rnd(-.12, .12), rnd(-.1, .15), rnd(.5, 1.2)); return;
  }
  const u = clamp(since / 2.2), k = u ** 1.8, ox = wish.x, oy = wish.y; wish.x = mix(R.aspect * .5, R.aspect * (.5 + .34 * Math.sin(u * 5)), Math.sin(u * Math.PI)); wish.y = mix(.17, .62, k);
  R.seg(ox, oy, wish.x, wish.y, .004 + .010 * u, 1.3, 0); blob(wish.x, wish.y, .010 + .022 * u, 1.2);
  for (let n = 0; n < 5; n++) spark(wish.x, wish.y, rnd(-.25, .25), rnd(-.5, .1), rnd(.5, 1.4));
}

// ---------- two players: whoever pumps harder pushes the beam back ----------
const side = () => ({ x: 0, y: .55, size: .13, charge: 0, force: 0, push: 0, away: 0, cpu: false });
const newBout = () => ({ phase: 'gather', p: [side(), side()], known: new Map(), at: performance.now(), front: .5, count: 0, winner: 0, looped: false, hushed: false, shown: false });
function toggleVersus() {
  if (vs) { vs = null; source.players(1); puppet.cx = 640; charge = 0; rec.cancel(); if (sound) sound.muted = false; go('play'); select('lightning'); }
  else if (state === 'play') { vs = newBout(); source.players(2); puppet.cx = 330; charge = 0; primed = false; sparks = []; select('kame'); go('versus'); }
  $('versus').setAttribute('aria-pressed', !!vs);
}
function measure(now) { // how hard each side is moving, relative to how big their hands look
  const dt = Math.max(.008, (now - vs.at) / 1000), who = [[], []]; vs.at = now; if (vs.known.size > 60) vs.known.clear();
  for (const h of hands) {
    let m = vs.known.get(h.id); const speed = m ? Math.hypot(h.x - m.x, h.y - m.y) / dt / Math.max(.05, h.size) : 0;
    if (!m || vs.phase === 'gather') m = { side: h.x < R.aspect / 2 ? 0 : 1 };
    m.x = h.x; m.y = h.y; vs.known.set(h.id, m); who[m.side].push({ h, speed });
  }
  who.forEach((l, k) => { const p = vs.p[k]; p.n = l.length; if (!l.length) return; const avg = f => l.reduce((s, q) => s + f(q), 0) / l.length; p.x = avg(q => q.h.x); p.y = avg(q => q.h.y); p.size = avg(q => q.h.size); p.push = mix(p.push, avg(q => q.speed), .3); });
}
function versus(dt) {
  const [a, b] = vs.p, solo = source === puppet, edge = k => { const p = vs.p[k]; p.x = k ? R.aspect - .07 : .07; p.y = .45 + .03 * Math.sin(performance.now() / 300); };
  if (vs.phase === 'gather') {
    vs.p.forEach((p, k) => {
      const other = vs.p[1 - k];
      if (p.n) { p.away = 0; p.cpu = false; p.charge = clamp(p.charge + dt / 3.6 * (1 + shout)); }
      else { p.away += dt; if (other.charge >= 1 && !other.cpu && p.away > 5 || solo && k === 1) p.cpu = true; p.charge = clamp(p.charge + (p.cpu ? dt / 3 : -dt * .3)); }
      if (p.cpu) edge(k);
    });
    charge = Math.max(a.charge, b.charge); if (!vs.hushed) sound?.charge(charge);
    if (a.charge >= 1 && b.charge >= 1) vs.count += dt; else { vs.count = 0; if (vs.hushed) { vs.hushed = false; if (sound) sound.muted = false; } }
    if (vs.count) rec.start(); else if (charge < .05) rec.cancel();
    if (vs.count > 1.6 && !vs.hushed) { vs.hushed = true; sound?.freeze(); }
    prompt(vs.count ? String(3 - Math.min(2, Math.floor(vs.count / .8))) : charge >= 1 && (a.charge < .1 || b.charge < .1) ? 'wait' : 'join', charge);
    if (vs.count > 2.4) { vs.phase = 'clash'; since = 0; sound?.drop(); flash = calm(); shake = 1.8; zoom = 1.2; surge = 1.5; const m = clash(); shock = { ...m, r: 0, a: 1 }; burst(m.x, m.y, 400, 2.6); }
  } else if (vs.phase === 'clash') {
    charge = 1; prompt('pump');
    vs.p.forEach((p, k) => {
      if (p.cpu) { edge(k); p.force = .42 + .22 * Math.sin(since * 1.7 + k) + since * .012; }
      else if (solo) p.force = Math.max(0, p.force - dt * 1.1); // clicks add to it
      else p.force = mix(p.force, p.n ? clamp((p.push - .6) / 6, 0, 1.2) : 0, ease(dt, 4));
    });
    vs.front += (a.force - b.force) * dt * (.17 + since * .025); surge = Math.max(surge, .5 + .3 * (a.force + b.force)); shake = Math.max(shake, .35 + .3 * shout);
    if (since > 6.4 && !vs.looped) { vs.looped = true; sound?.drop(); }
    if (vs.front > .93 || vs.front < .07 || since > 12.8) {
      vs.winner = vs.front > .5 ? 0 : 1; vs.phase = 'win'; since = 0; const l = vs.p[1 - vs.winner];
      flash = calm(); shake = 2; shock = { x: l.x, y: l.y, r: 0, a: 1 }; burst(l.x, l.y, 500, 3); sound?.boom();
    }
  } else {
    prompt(null); const w = vs.p[vs.winner], l = vs.p[1 - vs.winner]; vs.front = mix(vs.front, vs.winner ? -.1 : 1.1, ease(dt, 5));
    if (since < .7 && rnd() < dt * 30) burst(l.x, l.y, 30, 2.4);
    if (since > 1.1 && !vs.shown) {
      vs.shown = true; R.setMove(w.cpu ? DEFEAT : VICTORY); const at = w.cpu ? l : w; let all = [];
      try { all = source.faces().map(f => ({ ...toScreen(f.x, f.y), size: f.size })); } catch (e) { console.warn('Face detection failed', e); }
      const f = all.sort((m, n) => Math.abs(m.x - at.x) - Math.abs(n.x - at.x))[0]; face = f ? { x: f.x, y: f.y, size: clamp(f.size / cover()[1], .12, .8) } : { x: at.x, y: .38, size: .32 };
      sound?.fanfare(w.cpu ? 3 : 5);
    }
    charge = since > 3.6 ? clamp((4.6 - since) / 1) : 1;
    if (since > 4.6) { charge = 0; rec.finish(); if (sound) sound.muted = false; vs = newBout(); since = 0; R.setMove(el); }
  }
}
function clash() { const [a, b] = vs.p, u = vs.front, j = vs.phase === 'clash' ? .008 : 0; return { x: mix(a.x, b.x, u) + rnd(-j, j), y: mix(a.y, b.y, u) + rnd(-j, j) }; }
function emitVersus(dt) {
  if (vs.phase === 'clash') { const m = clash(); for (let k = 0; k < 6; k++) { const a = rnd(6.283), v = rnd(.4, 2.2); spark(m.x, m.y, Math.cos(a) * v, Math.sin(a) * v, rnd(.3, .9)); } }
  else if (vs.phase === 'gather') vs.p.forEach((p, k) => { if (p.charge > .05 && rnd() < dt * 60 * p.charge) { const a = rnd(6.283), l = rnd(.15, .4); spark(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, 0, 0, rnd(.5, 1), k + 1); } });
}

const puppetHead = () => { const f = puppet.face(), p = toScreen(f.x, f.y); return [p.x, p.y, f.size / cover()[1]]; };
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now;
  if (state === 'intro') { const t = now / 1000; if (!puppet.touched) { puppet.pointer.x = .635 + Math.sin(t * .7) * .015; puppet.pointer.y = .27 + Math.sin(t * 1.1) * .025; } charge = .66 + Math.sin(t * .9) * .1; const next = ELEMENTS[Math.floor(t / 4.5) % ELEMENTS.length]; if (next !== el) select(next.key); }

  if (source === puppet) puppet.gold = gold; else source.wantHair = gold > .03;
  if (source.update(now, state !== 'freeze')) {
    if (state !== 'freeze') { R.upload(source); if (charge > .5) findOutline(); }
    hands = source.hands.map(h => ({ ...toScreen(h.x, h.y), id: h.id, open: h.open, curled: h.curled, sign: h.sign, size: h.size / cover()[1], tips: h.tips.map(t => toScreen(t.x, t.y)) }));
    if (hands[1] && hands[1].id === glow[0].id || hands[0] && hands[0].id === glow[1].id) hands.reverse();
    if (vs) measure(now);
    if (gold > .03 && source !== puppet && now - headTime > 200) { headTime = now; try { const f = source.face(); if (f) head = { ...toScreen(f.x, f.y), size: f.size / cover()[1] }; } catch (e) { console.warn('Face detection failed', e); } }
  }
  const heard = state === 'intro' || !sound ? 0 : sound.loud(dt, state === 'erupt' || vs?.phase === 'clash'); shout = mix(shout, heard, ease(dt, heard > shout ? 14 : 4));
  if (state === 'play') power = Math.max(power * Math.exp(-dt * .3), shout, wished);
  logic(dt);
  glow.forEach((g, k) => {
    const h = hands.length === 1 && glow[1].id === hands[0].id && k === 0 ? null : hands[k];
    if (h) { // a sign lights up at the fingertips, an open hand holds it in the palm
      const [th, i, m] = h.tips, at = h.sign === 'fire' ? i : h.sign === 'ice' ? { x: (i.x + m.x) / 2, y: (i.y + m.y) / 2 } : h.sign === 'void' ? { x: (i.x + th.x) / 2, y: (i.y + th.y) / 2 } : h;
      g.id = h.id; g.x = at.x; g.y = at.y; g.r = h.size * (h.sign ? .5 : mix(.8, 1.35, charge));
    }
    const want = h ? (state === 'erupt' ? 1.25 * charge : h.open > .5 || h.sign ? .3 + .75 * charge : charge * .7) : 0;
    g.p = mix(g.p, want, ease(dt, h ? 9 : 14));
  });
  if (vs) vs.p.forEach((p, k) => { const l = vs.phase === 'win' && k !== vs.winner; Object.assign(glow[k], { id: null, x: p.x, y: p.y, r: .12, p: l ? 0 : p.charge * charge }); });
  if (!vs) moveHole(dt); else hole.r = beam.w = 0; emit(dt);

  const reveal = state === 'reveal' || vs?.shown && since < 3.6, freezing = state === 'freeze' || reveal, erupting = state === 'erupt', is = k => el.key === k;
  surge *= Math.exp(-dt * 2.6); shatter *= Math.exp(-dt * 3.2);
  frost = mix(frost, is('ice') ? (freezing ? 1.15 : erupting ? .55 * charge : charge * .85) : 0, ease(dt, freezing ? 7 : 4));
  spike = mix(spike, is('ice') && erupting ? charge * (.85 + .3 * surge) : 0, ease(dt, erupting ? 16 : 6));
  eclipse = mix(eclipse, is('void') && erupting ? charge * (.30 + .06 * surge) * Math.min(1, R.aspect * 1.1) : 0, ease(dt, erupting ? 9 : 6));
  shrine = mix(shrine, is('shrine') ? (erupting ? charge : freezing ? 1 : 0) : 0, ease(dt, erupting || freezing ? 5 : 6));
  twist = mix(twist, is('rasengan') ? (erupting ? charge * (1.5 + 1.6 * surge) : charge * charge * .55) : 0, ease(dt, 9));
  for (const c of cuts) c.s *= Math.exp(-dt * 2.3);
  if ((is('kame') || is('spirit')) && erupting) shake = Math.max(shake, .34 * charge);
  const golden = is('saiyan') ? (freezing || erupting ? 1 : state === 'intro' ? .9 : charge * charge * (.75 + .25 * Math.sin(now / 45))) : now < goldUntil && !vs ? .85 : 0;
  gold = mix(gold, golden, ease(dt, golden > gold ? 7 : 2)); night = mix(night, state === 'wish' ? 1 : 0, ease(dt, 5));
  if (shout > .3 && state === 'play' && hands.length) { shake = Math.max(shake, shout * .5); rim = Math.max(rim, shout * .4); }
  const duel = k => { const p = vs?.p[k]; if (!p) return [0, 0, 0, 0]; const lost = vs.phase === 'win' && k !== vs.winner, on = vs.phase === 'gather' ? 0 : lost ? 0 : charge; return [p.x, p.y, lost || reveal ? 0 : (.012 + .07 * p.charge) * (on || p.charge), reveal ? 0 : on * (.062 + .02 * surge + .03 * p.force)]; };
  const ball = is2(el.key);
  for (const k in palette) palette[k] = palette[k].map((v, i) => mix(v, el[k][i], ease(dt, 14)));
  sound?.bed(el.key, Math.max(glow[0].p, glow[1].p) * (freezing ? .15 : 1), surge);
  dark = mix(dark, state === 'erupt' ? Math.min(1, charge * 1.2) : state === 'wish' ? .85 : clamp(charge * 1.15), ease(dt, 6));
  rim = mix(rim, state === 'erupt' ? .55 * charge + strikes.length * .5 + (is('lightning') ? 0 : surge * .5) : Math.max(0, charge - .5) * .7, ease(dt, 18));
  flash *= Math.exp(-dt * 8); shake *= Math.exp(-dt * 4.5);
  const punch = 1 + .12 * (1 - Math.exp(-since * 9)) + since * .012;
  zoom = freezing ? punch : mix(zoom, 1 + (state === 'erupt' ? .03 : .05) * charge, ease(dt, 5));
  shock.r += dt * 1.9; shock.a *= Math.exp(-dt * 2.2);
  const sh = shake * .013 * calm() + (state === 'play' ? charge ** 4 * .0012 : 0);
  const shownHands = freezing ? frozenHands : glow, u = [];
  for (let k = 0; k < 2; k++) { const g = shownHands[k]; const flick = .85 + rnd(.3); u.push(g?.x ?? 0, g?.y ?? 0, (g?.p ?? 0) * flick, Math.max(.02, g?.r ?? .1)); }
  const centre = freezing ? face : { x: R.aspect / 2, y: .5 };
  R.render({
    uEl: el.i, ...palette, fade: el.fade, flow: is('fire') ? [.62 + surge * .85, .065, erupting ? .55 : .74] : [0, 0, 0],
    uHole: [hole.x, hole.y, ball ? 0 : hole.r], uBall: [hole.x, hole.y, ball ? hole.r : 0], uTwist: twist * (soft.checked ? .5 : 1), uShrine: shrine,
    uBeam: [hole.x, hole.y, beam.dx, beam.dy], uBeamSize: [is('kame') ? beam.w : 0, beam.reach], uCut: cuts.flatMap(c => [Math.cos(c.a), Math.sin(c.a), c.c, c.s]), uEclipse: [face.x, face.y, eclipse], uFrost: frost, uShatter: shatter * calm(), uSpike: spike,
    uTime: now / 1000 % 1000, uDark: dark, uFreeze: freezing ? 1 : 0, uBand: freezing ? clamp((since - (vs ? 1.1 : reveal ? .12 : .34)) / .22) : 0, uFlash: clamp(flash), uRim: rim,
    uCover: cover(), uShake: [rnd(-sh, sh), rnd(-sh, sh)], uHand: u, uCam: [centre.x, centre.y, zoom], uShock: [shock.x, shock.y, shock.r, shock.a], uFace: [face.x, face.y, face.size],
    uGold: gold, uWish: night, uHead: source === puppet ? puppetHead() : head ? [head.x, head.y, head.size] : [0, 0, 0], uVsA: duel(0), uVsB: duel(1), uVsM: vs ? [...Object.values(clash()), vs.phase === 'clash' ? 1 + .4 * surge : 0] : [0, 0, 0],
  }, dt);

  slow = raw > .024 && raw < .2 ? slow + 1 : Math.max(0, slow - 2); // drop resolution if this computer struggles
  if (slow > 90 && scale > .5 && !rec.active) { scale *= .8; slow = 0; fit(); }
}

// ---------- clip ----------
const rec = {
  active: false, chunks: [], url: null,
  start() {
    if (this.active || !sound || !window.MediaRecorder) return;
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    if (!type) return;
    const chunks = [], stream = canvas.captureStream(60); sound.rec.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    try { this.mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 14e6 }); this.mr.start(1000); } catch (e) { console.warn('Clip recording is unavailable', e); return; }
    this.active = true;
    this.mr.ondataavailable = e => chunks.push(e.data);
    this.mr.onstop = () => {
      stream.getVideoTracks().forEach(t => t.stop());
      this.active = false; if (this.pendingFit) { this.pendingFit = false; fit(); }
      if (!this.keep) return; this.keep = false;
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(new Blob(chunks, { type }));
      $('save').href = this.url; $('save').download = 'ultimate.' + (type.includes('mp4') ? 'mp4' : 'webm'); $('after').hidden = false;
    };
  },
  cancel() { if (this.active && this.mr.state !== 'inactive') this.mr.stop(); },
  finish() { if (this.active) { this.keep = true; this.mr.stop(); } },
};

// ---------- start ----------
function begin(src) {
  goldUntil = 0; head = null;
  source = src; charge = 0; primed = false; select('lightning'); glow.forEach(g => { g.p = 0; g.id = null; }); hands = []; sparks = []; go('play');
}
$('mouse').onclick = async () => {
  sound ??= new Sound(); await sound.ctx.resume();
  puppet.cx = 640; puppet.touched = true; puppet.pointer.down = false; begin(puppet);
};
$('camera').onclick = async e => {
  const b = e.currentTarget, label = b.textContent; b.disabled = $('mouse').disabled = true; $('error').hidden = true;
  try {
    sound ??= new Sound(); await sound.ctx.resume();
    const cam = new CameraSource(); await cam.start(s => b.textContent = s); if ($('mic').checked && !sound.mic) { b.textContent = 'Waiting for microphone'; await sound.listen().catch(e => console.warn('Playing without the microphone', e)); }
    begin(cam); window.__ult.cam = cam;
  } catch (err) {
    console.error(err);
    $('error').textContent = { NotAllowedError: 'The camera is blocked. Allow it in the address bar, then try again.', NotFoundError: 'No camera found. Plug one in, or play with the mouse.',
      NotReadableError: 'Another app is using the camera. Close it, then try again.' }[err.name] ?? `Hand tracking did not start: ${err.message}`;
    $('error').hidden = false;
  }
  b.textContent = label; b.disabled = $('mouse').disabled = false;
};
function point(e) {
  const p = puppet.pointer; if (source !== puppet || state === 'intro' && e.type !== 'pointermove') return;
  const [cx, cy] = cover(); puppet.touched = true;
  const b = canvas.getBoundingClientRect();
  p.x = clamp(((e.clientX - b.left) / b.width - .5) * cx + .5, .04, .96); p.y = clamp(((e.clientY - b.top) / b.height - .5) * cy + .5, .08, .85);
  if (state === 'intro') { p.x = Math.max(p.x, .58); p.y = Math.min(p.y, .6); }
}
for (const b of document.querySelectorAll('#elements button')) b.onclick = () => { if (state === 'play') { select(b.dataset.el); charge = Math.min(charge, .2); primed = false; b.blur(); } };
addEventListener('keydown', e => { const b = document.querySelectorAll('#elements button')[e.key - 1]; if (b && !e.metaKey && !e.ctrlKey) b.click(); else if (!e.metaKey && !e.ctrlKey && !e.repeat && state !== 'intro') { if (e.key === 'w') startWish(); if (e.key === 'v') toggleVersus(); } });
$('wish').onclick = e => { e.currentTarget.blur(); startWish(); }; $('versus').onclick = e => { e.currentTarget.blur(); toggleVersus(); };
$('shape').onclick = e => {
  vertical = !vertical; e.currentTarget.setAttribute('aria-pressed', vertical); charge = Math.min(charge, .2); primed = false;
  if (rec.active) { rec.pendingFit = true; rec.cancel(); } else fit();
};
addEventListener('pointermove', point);
addEventListener('pointerdown', e => { point(e); if (state !== 'intro' && !e.target.closest('a,button')) { puppet.pointer.down = true; if (state === 'wish' && source === puppet) wish.clicked = true; if (vs?.phase === 'clash' && source === puppet) vs.p[0].force = Math.min(1.3, vs.p[0].force + .2); } });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => puppet.pointer.down = false);
addEventListener('resize', () => { if (rec.active) rec.pendingFit = true; else fit(); });

window.__ult = { get state() { return state; }, get charge() { return charge; }, set charge(v) { charge = v; }, get hands() { return hands; }, get head() { return head; }, get beam() { return { ...beam, anchor, hole }; }, get scale() { return scale; }, get el() { return el.key; }, get move() { return el; }, get vs() { return vs; }, get wish() { return wish; }, get gold() { return gold; }, get shout() { return shout; }, get power() { return power; }, set pity(v) { pity = v; }, get sound() { return sound; }, select, puppet };
try {
  R = new Renderer(canvas); select('lightning'); fit();
  document.fonts.load('100px "Dela Gothic One"', [...ELEMENTS, ...GOLD, WISH, VICTORY, DEFEAT].map(e => e.name.join('') + e.kanji).join('')).then(() => R.clearText());
  requestAnimationFrame(frame);
} catch (e) { console.error(e); $('error').textContent = e.message; $('error').hidden = false; $('camera').disabled = $('mouse').disabled = true; }
