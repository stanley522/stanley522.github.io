/* 筆劍 blade-physics test (Jan 1, Stanley: 好像不錯 實驗一下 / 畫面感一定要好 / 手指留在螢幕上舉刀 / 沒有動作時自動制中)
   Hybrid: each move keeps its own path and character; physics joins them:
   - the blade has inertia: a move starts from wherever the blade is, so 面 from overhead is quicker than from low
   - blades in contact push on each other; the stronger press shoves the other off the centre line
   - the side a blade is pressed from blocks cuts from that side
   - with no input the blade returns to 中段 and holds the centre (制中) */
import './d3.js';
const D3 = window.D3;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), pad = $('pad');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/* ---------- a blade: pitch p (0 level, + up), yaw y (+ toward the fighter's left), with angular velocity ---------- */
const BL = 60;
function blade() { return { p: .22, y: 0, vp: 0, vy: 0, tp: .22, ty: 0, gain: 1, press: 0, open: 0, move: null, lunge: 0, lv: 0, trail: false, hold: false, side: 0, stun: 0 } }
/* hands follow the blade: low and forward in 中段, up over the head in 上段 */
function hands(b) { const s = clamp((b.p - .2) / 1.1, 0, 1), sl = clamp(-b.p / .8, 0, 1); const cl = S.close || 0; return [lerp(lerp(22, 6, s), 4, cl) + b.lunge * .2, lerp(lerp(56, 102, s), 70, cl) - sl * 12, -b.y * 9] }
function dirOf(b) { return [Math.cos(b.p) * Math.cos(b.y), Math.sin(b.p), Math.cos(b.p) * Math.sin(b.y)] }
/* world positions: A stands at xA facing +x; B at xB facing −x (his left is world −z) */
function seg(F, who) { const b = who.b, h = hands(b), d = dirOf(b), s = who.id === 'A' ? 1 : -1, bx = who.x + 20 + s * b.lunge;
  const H = [bx + s * h[0], h[1], s * h[2]], T = [H[0] + s * d[0] * BL, H[1] + d[1] * BL, H[2] + s * d[2] * BL]; return [H, T] }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function closest(P1, Q1, P2, Q2) { const d1 = sub(Q1, P1), d2 = sub(Q2, P2), r = sub(P1, P2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), bb = dot(d1, d2), den = a * e - bb * bb;
  let s = den > 1e-6 ? clamp((bb * f - c * e) / den, 0, 1) : 0, t = (bb * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1) } else if (t > 1) { t = 1; s = clamp((bb - c) / a, 0, 1) }
  const q1 = add(P1, d1, s), q2 = add(P2, d2, t), n = sub(q1, q2); return { s, t, q1, q2, n, dist: Math.hypot(...n) } }

/* ---------- moves: each a short list of target poses, with its own speed; the next target starts only when the blade is near the last ---------- */
const MOVES = {
  men: { n: '面', steps: [{ p: 1.3, y: 0, k: 1, tol: .25 }, { p: -.08, y: 0, k: 1.5, lunge: 16, cut: 1 }], reach: 98, zone: 'head' },
  kesaR: { n: '袈裟', steps: [{ p: 1.05, y: -.55, k: 1, tol: .3 }, { p: -.35, y: .55, k: 1.4, lunge: 12, cut: 1 }], reach: 90, zone: 'neck' },
  kesaL: { n: '袈裟', steps: [{ p: 1.05, y: .55, k: 1, tol: .3 }, { p: -.35, y: -.55, k: 1.4, lunge: 12, cut: 1 }], reach: 90, zone: 'neck' },
  doR: { n: '胴', steps: [{ p: .85, y: -.95, k: 1, tol: .3 }, { p: -.15, y: .75, k: 1.35, lunge: 12, cut: 1 }], reach: 86, zone: 'body' },
  doL: { n: '胴', steps: [{ p: .85, y: .95, k: 1, tol: .3 }, { p: -.15, y: -.75, k: 1.35, lunge: 12, cut: 1 }], reach: 86, zone: 'body' },
  tsuki: { n: '刺', steps: [{ p: .2, y: 0, k: 1, tol: .3, lunge: -4 }, { p: .12, y: 0, k: 2.2, lunge: 24, cut: 1, thrust: 1 }], reach: 70, zone: 'throat' },
  parU: { n: '格擋', steps: [{ p: 1.25, y: .12, k: 2, hold: .35 }], guard: 1 }, /* Jan 1: a swipe up raises the blade to catch a 面 */
};
/* Jan 1 19:05 (Stanley: 還是要原本的揮刀感但還是想加入物理引擎模擬碰撞感): every move is a set motion with the dojo's timing (plan A: start to contact 刺 .35, 胴 .42, 袈裟 .45, 面 .5 s, the last .12 s the fast cut); the physics only acts when something touches */
const TOT = { men: .5, kesaR: .45, kesaL: .45, doR: .42, doL: .42, tsuki: .35, parU: .1 };
function stepDur(mv, i) { const st = mv.steps[i]; if (mv.key === 'parU') return .1; return st.cut ? .12 : Math.max(.1, TOT[mv.key] - .12) }
const MAXA = 95, MAXV = 15; /* angular accel and speed the arms can give a blade */
function drive(b, dt) {
  let tp = b.tp, ty = b.ty, gain = b.gain;
  if (b.move) { const mv = b.move, st = mv.steps[mv.i]; b.trail = !!st.cut; mv.off = mv.off || { p: 0, y: 0 }; /* every step is a set motion; contact pushes it off its line (mv.off) */
    if (!mv.c0 || mv.c0.i !== mv.i) { mv.c0 = { i: mv.i, p: b.p - mv.off.p, y: b.y - mv.off.y, l0: b.lunge, t: 0, dur: stepDur(mv, mv.i), hold: 0 }; if (st.cut) whoosh(st.thrust ? .6 : 1) }
    const c = mv.c0; c.t += dt; const u = Math.min(1, c.t / c.dur), e = st.cut ? (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : 1 - Math.pow(1 - u, 3), pp = b.p, py = b.y;
    if (!st.cut) { mv.off.p *= Math.exp(-dt * 6); mv.off.y *= Math.exp(-dt * 6) } /* while raising, the arms bring the blade back to its line */
    b.p = lerp(c.p, st.p, e) + mv.off.p; b.y = lerp(c.y, st.y, e) + mv.off.y; b.vp = (b.p - pp) / Math.max(dt, 1e-3); b.vy = (b.y - py) / Math.max(dt, 1e-3);
    b.lunge = lerp(c.l0 || 0, st.lunge || 0, Math.min(1, u * 1.6));
    if (u >= 1) { if (st.hold && (c.hold += dt) < st.hold) return; if (mv.i < mv.steps.length - 1) mv.i++; else { mv.done = 1; b.vp *= .15; b.vy *= .15 } } return }
  if (!b.move) { const cl = S.close || 0; tp = lerp(tp, 1.38, cl); ty = lerp(ty, 0, cl); if (cl > .5) gain = Math.max(gain, 1.5) } /* 鍔迫り: too close to point the tip at him, both blades stand up, guards together */ /* too close for the tip to point at him: it rises */
  if (b.move) { const st = b.move.steps[b.move.i]; tp = st.p; ty = st.y; gain = st.k * 1.25; b.lunge = lerp(b.lunge, st.lunge || 0, 1 - Math.exp(-dt * 14)); b.trail = !!st.cut;
    if (Math.abs(b.p - tp) + Math.abs(b.y - ty) < (st.tol || .12)) { if (b.move.i < b.move.steps.length - 1) b.move.i++; else { b.move.done = 1 } } }
  else b.lunge = lerp(b.lunge, 0, 1 - Math.exp(-dt * 6)), b.trail = false;
  /* a spring toward the target with limited torque: how long a move takes falls out of where the blade starts */
  const w = 26 * gain, z = 1;
  for (const [k, t, v] of [['p', tp, 'vp'], ['y', ty, 'vy']]) { let a = w * w * (t - b[k]) - 2 * z * w * b[v]; a = clamp(a, -MAXA * gain, MAXA * gain); b[v] = clamp(b[v] + a * dt, -MAXV * gain, MAXV * gain); b[k] += b[v] * dt }
  b.p = clamp(b.p, -.9, 1.5); b.y = clamp(b.y, -1.3, 1.3);
}

/* ---------- the fight ---------- */
const S = { hs: 0, flash: 0, slash: null, A: { id: 'A', x: 130, v: 0, b: blade(), hp: 1 }, B: { id: 'B', x: 300, v: 0, b: blade(), hp: 1 }, t: 0, msg: '', msgT: 0, bind: 0, centre: 0, score: [0, 0], freeze: 0, ai: { next: 1.2, mood: 0 }, fx: [] };
function shove(w, o) { if (S.close < .6 || o.b.stun > 0) return; const s = o.id === 'A' ? -1 : 1; o.x += s * 34; o.b.stun = .35; w.v = 0; say(w.id === 'A' ? '體當・推開' : '被推開', '#f1e4c4'); impact(.6, 0) }
function impact(v, hit) { S.hs = hit ? .11 : .065; X.shake = hit ? 10 : 5.5; S.flash = hit ? .35 : .12; crack(v, hit) }
function say(m, c = '#f1e4c4') { S.msg = m; S.msgT = 1.6; S.msgC = c }
function reset() { for (const w of [S.A, S.B]) { w.b = blade(); w.v = 0 } S.A.x = 130; S.B.x = 300; S.close = 0; S.tsuba = 0; S.freeze = 0; S.ai.next = 1.2; S.bind = 0 }

function strike(w, key) { const b = w.b; if (b.move || b.stun > 0) return false; b.move = { key, i: 0, c0: null, steps: MOVES[key].steps, m: MOVES[key], t0: S.t, hit: 0, blocked: 0, hiki: w.v < -15 }; if (b.move.hiki) say('引き' + MOVES[key].n, '#f1e4c4'); b.hold = false; return true }

function contact(dt) {
  const [HA, TA] = seg(S, S.A), [HB, TB] = seg(S, S.B), c = closest(HA, TA, HB, TB); const R = 3.6;
  S.bind = c.dist < R + .6 && c.s > .25 && c.t > .25 ? S.bind + dt : 0;
  if (c.dist >= R || c.s < .08 || c.t < .08) return c;
  /* they touch: each blade pushes with its own press; the weaker one is shoved along the contact normal */
  const A = S.A.b, B = S.B.b, pa = (A.move ? 1.6 : 1) * (1 + A.press) * (A.stun > 0 ? .2 : 1), pb = (B.move ? 1.6 : 1) * (1 + B.press) * (B.stun > 0 ? .2 : 1), share = pa / (pa + pb);
  const n = c.dist > 1e-4 ? c.n.map(v => v / c.dist) : [0, 1, 0], pen = R - c.dist;
  /* move each blade's tip: A's tip along +n (away from B), B's along −n, by the share of the other's push */
  const nudge = (w, dirN, k) => { const b = w.b, s = w.id === 'A' ? 1 : -1, lev = (w === S.A ? c.s : c.t) * BL + 6; /* turning at the hands: a contact far up the blade moves it less */
    const dY = (s * dirN[2]) * pen * k / lev * 1.6, dP = dirN[1] * pen * k / lev * 1.6; b.y += dY; b.p += dP; if (b.move && b.move.off) { b.move.off.y += dY; b.move.off.p += dP } b.vy *= .6; b.vp *= .6 }; /* a set motion is pushed off its line too */
  nudge(S.A, n, 1 - share); nudge(S.B, n.map(v => -v), share);
  /* the side each is pressed from: that line is shut for him while bound */
  A.side = Math.sign(n[2]) || A.side; B.side = -Math.sign(n[2]) || B.side;
  /* a cut that meets a blade held firm is deflected; if it loses the push it opens its own line */
  for (const [w, o, my] of [[S.A, S.B, share], [S.B, S.A, 1 - share]]) { const mv = w.b.move; if (!mv || mv.blocked) continue; const st = mv.steps[mv.i]; if (!st.cut) continue;
    if (my < .58) { mv.blocked = 1; w.b.move = null; w.b.stun = .32; w.b.vp *= -.3; w.b.vy *= -.3; S.fx.push({ t: 0, x: (c.q1[0] + c.q2[0]) / 2, y: (c.q1[1] + c.q2[1]) / 2, z: (c.q1[2] + c.q2[2]) / 2 }); impact(.7, 0); say(o.id === 'A' ? '擋下' : '被擋下', '#9fd3ff') } }
  return c;
}

/* did a finished cut land? the blade must have reached the spot it aims at, in reach, with the line open */
function landed(w, o) { const mv = w.b.move; if (!mv || mv.hit || mv.blocked) return; const st = mv.steps[mv.i]; if (!st.cut) return;
  const d = Math.abs(o.x - w.x) - w.b.lunge, m = mv.m, near = Math.abs(w.b.p - st.p) + Math.abs(w.b.y - st.y) < .28; if (!near) { if (mv.done) { mv.hit = 1; w.b.stun = .2; say(w.id === 'A' ? '被撥偏・擦過' : '把他撥偏了', '#9fd3ff'); impact(.5, 0) } return } /* won the push but knocked off the line: it glances by */
  const shut = S.bind > .05 && ((m.zone !== 'head' && m.zone !== 'throat') && Math.sign(st.y - mv.steps[0].y) === -w.b.side); /* cutting from the side his blade is pressed against: no way through */
  const guard = o.b.p > .95 && (m.zone === 'head') || (m.zone === 'throat' && Math.abs(o.b.y) < .18 && o.b.p < .5 && o.b.p > -.1 && !o.b.move); /* overhead guard stops 面; a centred blade carries a thrust off */
  mv.hit = 1;
  if (S.close > .6 && !(w.v < -15 || mv.hiki)) { say('太近・卡住', '#9fd3ff'); w.b.stun = .3; impact(.5, 0); return }
  if (d > m.reach) { say(m.n + '・差 ' + Math.round(d - m.reach), '#8a8070'); w.b.stun = .25; return }
  if (shut) { say('這邊被封住', '#9fd3ff'); w.b.stun = .35; return }
  if (guard) { say(m.zone === 'throat' ? '刺被帶開' : '架住', '#9fd3ff'); w.b.stun = .3; impact(.8, 0); return }
  S.score[w.id === 'A' ? 0 : 1]++; S.freeze = 1.6; o.hp = 0; say(m.n + '！一本', w.id === 'A' ? '#ffd27a' : '#ff8a7f'); impact(1.2, 1); const h = hands(w.b), dd = dirOf(w.b), sx = w.id === 'A' ? 1 : -1, bx = w.x + 20 + sx * w.b.lunge; S.slash = { t: 0, x: bx + sx * (h[0] + dd[0] * BL * .8), y: h[1] + dd[1] * BL * .8, z: sx * (h[2] + dd[2] * BL * .8) } }

/* ---------- 力量掌控 (Jan 1, Stanley): same physics for everyone; this ability only changes how well a fighter reads blades.
   He sees your blade's angle and press through a blur that shrinks with the ability (like 距離判斷), and a skilled one chains:
   he picks the cut whose first pose is nearest where his blade already is, and holds off when your blade sits where his cut would meet it. */
const EF = x => (1 - Math.exp(-.1 * x)) / .1;
let FC = 0; /* the computer's 力量掌控, −7 to +7 */
function blurOf() { return .42 * Math.exp(-.12 * (FC + 7)) + .04 } /* about 0.42 rad at −7, 0.1 at 0, 0.05 at +7 */
function seen(y) { const bl = blurOf(); if (!seen.t || S.t - seen.t > .25) { seen.t = S.t; seen.ep = (Math.random() * 2 - 1) * bl; seen.ey = (Math.random() * 2 - 1) * bl } return { p: y.p + seen.ep, y: y.y + seen.ey, stun: y.stun, move: y.move } }
function pickCut(me, d) { const b = me.b, opts = d < 76 ? ['tsuki', 'men', 'kesaR', 'doR'] : ['men', 'kesaR', 'kesaL', 'doR', 'doL'], skill = (FC + 7) / 14;
  let best = null, bs = 1e9; for (const k of opts) { const st = MOVES[k].steps[0], cost = Math.abs(b.p - st.p) + Math.abs(b.y - st.y) + Math.random() * (1.6 - skill * 1.4); if (cost < bs) { bs = cost; best = k } } return best }
/* ---------- the computer: holds the centre, presses back, reacts to a raised blade, punishes an opening ---------- */
function ai(dt) {
  const me = S.B, you = S.A, b = me.b, y = seen(you.b), d = Math.abs(me.x - you.x), A = S.ai;
  b.press = S.bind > 0 ? .9 : .4;
  if (!b.move) { b.tp = .22; b.ty = 0; b.gain = .85 }
  A.next -= dt;
  /* you raise to 上段: he either steps back or lifts his guard for a moment */
  if (y.p > 1 && !y.move && A.mood <= 0) { A.mood = 1.1; A.react = Math.random() < .5 ? 'back' : 'lift' }
  if (A.mood > 0) { A.mood -= dt; if (A.react === 'back') me.v = -60; else if (!b.move) { b.tp = .9; b.gain = 1.1 } }
  else me.v = d > 150 ? 30 : d < 118 ? -26 : 0; /* he holds 一足一刀 a step outside reach and steps in to cut */
  if (A.next <= .15 && d > 104 && !b.move && A.mood <= 0) me.v = 70;
  if (S.tsuba > .6 && !b.move && b.stun <= 0 && A.next <= 0) { const r = Math.random(); A.next = 1 + Math.random() * .8;
    if (r < .35) shove(me, you); else if (r < .8) { me.v = -90; const k = Math.random() < .6 ? 'men' : 'doR'; strike(me, k); me.b.move.hiki = 1 } else me.v = -40; return }
  if (S.tsuba > 0) { me.v = 0; return }
  /* an opening: your blade off the line or stuck after a miss */
  const open = y.stun > 0 || Math.abs(y.y) > .42 || (y.p < -.3);
  if (A.next <= 0 && !b.move && b.stun <= 0 && S.freeze <= 0) {
    const k = pickCut(me, d), st = MOVES[k].steps[MOVES[k].steps.length - 1], inWay = S.bind > .05 && Math.sign(st.y - MOVES[k].steps[0].y) === -b.side; /* he reads that this side is shut while bound */
    if (open && d < 104 && !inWay) { strike(me, k); A.next = .9 + Math.random() * .6 }
    else if (d < 100 && !inWay && Math.random() < .35) { strike(me, k); A.next = 1.3 + Math.random() }
    else A.next = .4 }
}

/* ---------- input: right side = the blade, left side = the feet ---------- */
const IN = { blade: null, feet: null };
function padRect() { return pad.getBoundingClientRect() }
pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); const r = padRect(), left = e.clientX - r.left < r.width * .34;
  if (left) IN.feet = { id: e.pointerId, y0: e.clientY, y: e.clientY };
  else { IN.blade = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), hist: [[performance.now(), e.clientX, e.clientY]] } } audio() });
pad.addEventListener('pointermove', e => { const now = performance.now();
  if (IN.feet && IN.feet.id === e.pointerId) IN.feet.y = e.clientY;
  if (IN.blade && IN.blade.id === e.pointerId) { const B = IN.blade; B.x = e.clientX; B.y = e.clientY; B.hist.push([now, e.clientX, e.clientY]); while (B.hist.length && now - B.hist[0][0] > 140) B.hist.shift() } });
const up = e => { const now = performance.now();
  if (IN.feet && IN.feet.id === e.pointerId) IN.feet = null;
  if (IN.blade && IN.blade.id === e.pointerId) { const B = IN.blade, h = B.hist, a = h[0], z = h[h.length - 1], dt = Math.max(16, z[0] - a[0]), vx = (z[1] - a[1]) / dt, vy = (z[2] - a[2]) / dt, sp = Math.hypot(vx, vy), moved = Math.hypot(B.x - B.x0, B.y - B.y0);
    S.A.b.hold = false; IN.blade = null;
    if (now - B.t0 < 220 && moved < 14) strike(S.A, 'tsuki'); /* a tap: thrust */
    else if (moved > 22) { const an = Math.atan2(B.y - B.y0, B.x - B.x0) * 180 / Math.PI; /* Jan 1: a stroke as in the dojo, read by its direction */
      if (an < -45 && an > -135) strike(S.A, 'parU'); else if (an > 60 && an < 120) strike(S.A, 'men'); else if (an >= 20 && an <= 60) strike(S.A, 'kesaR'); else if (an >= 120 && an <= 160) strike(S.A, 'kesaL'); else if (Math.abs(an) < 20 || an <= -135 && an > -180 && false) strike(S.A, 'doL'); else if (Math.abs(an) > 135) strike(S.A, 'doR'); else strike(S.A, 'doL') }
  } }; /* a slow release: the blade simply settles back to 中段 */
pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
/* ---------- mouse (Jan 1, Stanley: 滑鼠的話就不要畫在格子 就直接感應滑鼠位置/移動): the blade follows the cursor over the scene; a fast flick cuts the way it went; a click thrusts; hold the button to press when bound. W/S or ↑/↓ step ---------- */
const MS = { on: 0, x: 0, y: 0, hist: [], btn: 0, cd: 0, t: 0 }, KEYS = {};
const stage = document.querySelector('.stage');
stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = stage.getBoundingClientRect(), now = performance.now(); MS.on = 1; MS.t = now; MS.x = (e.clientX - r.left) / r.width * 2 - 1; MS.y = (e.clientY - r.top) / r.height * 2 - 1; MS.hist.push([now, e.clientX, e.clientY]); while (MS.hist.length && now - MS.hist[0][0] > 90) MS.hist.shift();
  if (MS.hist.length > 2 && now > MS.cd && !S.A.b.move) { const a = MS.hist[0], z = MS.hist[MS.hist.length - 1], dt = Math.max(16, z[0] - a[0]), vx = (z[1] - a[1]) / dt, vy = (z[2] - a[2]) / dt, sp = Math.hypot(vx, vy) / (r.height / 500);
    if (sp > 2.6) { const an = Math.atan2(vy, vx) * 180 / Math.PI; let k = null; if (an > 60 && an < 120) k = 'men'; else if (an >= 20 && an <= 60) k = 'kesaR'; else if (an >= 120 && an <= 160) k = 'kesaL'; else if (Math.abs(an) < 20) k = 'doL'; else if (Math.abs(an) > 160) k = 'doR';
      if (k && strike(S.A, k)) { MS.cd = now + 450; MS.hist = [] } } } });
stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; audio(); MS.btn = 1; MS.down = performance.now(); MS.dx = e.clientX; MS.dy = e.clientY });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' || !MS.btn) return; MS.btn = 0; if (performance.now() - MS.down < 200 && Math.hypot(e.clientX - MS.dx, e.clientY - MS.dy) < 6) strike(S.A, 'tsuki') }); /* a click: thrust */
stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') MS.on = 0 });
addEventListener('keydown', e => { KEYS[e.key.toLowerCase()] = 1; audio() }); addEventListener('keyup', e => { KEYS[e.key.toLowerCase()] = 0 });
if (matchMedia('(pointer:fine)').matches) document.body.classList.add('mouse');

function player(dt) { const me = S.A, b = me.b;
  if (MS.on && !IN.blade && !b.move) { b.tp = clamp(.22 - MS.y * 1.3, -.6, 1.35); b.ty = clamp(-MS.x * .95, -.9, .9); b.gain = 1.7; b.press = MS.btn ? 1.2 : .5 } /* the cursor is the tip: up raises, sideways takes it off the line */
  const kv = (KEYS.w || KEYS.arrowup ? 1 : 0) - (KEYS.s || KEYS.arrows || KEYS.arrowdown ? 1 : 0); if (kv) { me.v = kv * 70; KEYV = 1; if (kv > 0 && S.tsuba > .25) shove(me, S.B) } else KEYV = 0;
  if (!b.move && !MS.on) { if (!b.hold) { b.tp = .22; b.ty = 0 } b.gain = .85; b.press = .45 } /* no input: back to 中段, tip on his throat: 制中 */
  if (IN.feet) { const dy = IN.feet.y - IN.feet.y0; me.v = clamp(-dy * 3, -90, 90); if (me.v > 40 && S.tsuba > .25) shove(me, S.B) } else if (!KEYV) me.v *= .8 }
let KEYV = 0;

/* ---------- sound ---------- */
let AC = null; function audio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { } }
function thunk(v) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(180 + 120 * v, t); o.frequency.exponentialRampToValueAtTime(60, t + .12); g.gain.setValueAtTime(.35 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .17);
  const n = AC.createBufferSource(), buf = AC.createBuffer(1, 2200, AC.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / 300); n.buffer = buf; const g2 = AC.createGain(); g2.gain.value = .25 * v; n.connect(g2).connect(AC.destination); n.start(t) }

function noise(len, dec) { const buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / dec); const n = AC.createBufferSource(); n.buffer = buf; return n }
function whoosh(v) { if (!AC) return; const t = AC.currentTime, n = noise(Math.round(AC.sampleRate * .2), AC.sampleRate * .09), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + .12); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3 * v, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + .18); n.connect(f).connect(g).connect(AC.destination); n.start(t) }
function crack(v, hit) { if (!AC) return; const t = AC.currentTime, n = noise(Math.round(AC.sampleRate * .08), AC.sampleRate * .012), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'highpass'; f.frequency.value = hit ? 1400 : 2200; g.gain.value = .7 * v; n.connect(f).connect(g).connect(AC.destination); n.start(t); thunk(v * (hit ? 1 : .6));
  if (navigator.vibrate) try { navigator.vibrate(hit ? 40 : 15) } catch (e) { } }
/* ---------- the game loop ---------- */
let cam = 'A', last = performance.now();
const X = { swing: () => ({ k: 0, A: null, ph: null }), TYPE: {}, ACT: {}, WOOD: () => true, heroNow: () => null, G: { mode: 'phx', camSide: 'A' }, STAGES: {}, shake: 0 };
D3.noResolve = true; D3.spread = 1; D3.fpFov = 60; D3.fpBack = 18; D3.sideMul = 1.55;
function fighterView(w) { const b = w.b, h0 = hands(b), fp = w === S.A && cam === 'A', s = clamp((b.p - .2) / 1.1, 0, 1), h = fp ? [h0[0] + 10 + s * 12, h0[1] + s * 8, h0[2] + 5] : h0; /* first person: your hands a little further out, so a raised blade stays in front of the eyes, not through them */
  return { id: w.id, x: w.x, act: 'idle', hp: 1, mv: Math.abs(w.v) > 5 ? w.v : 0, bo: { h, d: dirOf(b), lunge: b.lunge, trail: b.trail && !!b.move, lean: b.move ? 4 : 0 } } }
function frame(now) {
  const dt = Math.min(.033, (now - last) / 1000); last = now; S.t += dt;
  X.shake *= Math.exp(-dt * 14); if (S.hs > 0) { S.hs -= dt } /* hit stop: everything holds for a moment when blade meets blade or body */
  else if (S.freeze > 0) { S.freeze -= dt; if (S.freeze <= 0) { S.A.hp = S.B.hp = 1; reset(); say('始', '#f1e4c4') } }
  else {
    player(dt); ai(dt);
    for (const w of [S.A, S.B]) { const s = w.id === 'A' ? 1 : -1; w.x += s * w.v * dt; if (w.b.stun > 0) w.b.stun -= dt; drive(w.b, dt); if (w.b.move && w.b.move.done) { landed(w, w === S.A ? S.B : S.A); w.b.move = null } }
    let gap = S.B.x - S.A.x; if (gap < 72) { S.A.x -= (72 - gap) / 2; S.B.x += (72 - gap) / 2; if (S.A.v > 0) S.A.v = 0; if (S.B.v > 0) S.B.v = 0; gap = 72 } /* bodies are solid */
    S.close = clamp((104 - gap) / 22, 0, 1); S.tsuba = S.close > .6 ? (S.tsuba || 0) + dt : 0; S.A.x = clamp(S.A.x, -200, 700); S.B.x = clamp(S.B.x, -200, 760);
    for (let i = 0; i < 3; i++) contact(dt / 3);
    for (const w of [S.A, S.B]) if (w.b.move && !w.b.move.hit) { const st = w.b.move.steps[w.b.move.i]; if (st.cut && w.b.move.i === w.b.move.steps.length - 1) landed(w, w === S.A ? S.B : S.A) }
    /* who holds the centre: the blade nearer the line, pointed at the other */
    const ca = Math.abs(S.A.b.y) + Math.abs(S.A.b.p - .22) * .5, cb = Math.abs(S.B.b.y) + Math.abs(S.B.b.p - .22) * .5; S.centre = lerp(S.centre, clamp((cb - ca) * 3, -1, 1), 1 - Math.exp(-dt * 4));
  }
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) } ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const F = { f: [fighterView(S.A), fighterView(S.B)], t: S.t, over: null, kill: null, fx: [] };
  if (D3.ok && D3.render(F, S.t, cam, true, W, H, X)) ctx.drawImage(D3.canvas, 0, 0, W, H);
  /* sparks where the blades met */
  for (const f of S.fx) { f.t += dt; const q = D3.project(f.x, f.y, f.z); if (q[2] < 1) { ctx.globalAlpha = Math.max(0, 1 - f.t * 3); ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const an = i * .8 + f.t * 4, r1 = 4 + f.t * 90, r2 = r1 + 10; ctx.beginPath(); ctx.moveTo(q[0] + Math.cos(an) * r1, q[1] + Math.sin(an) * r1); ctx.lineTo(q[0] + Math.cos(an) * r2, q[1] + Math.sin(an) * r2); ctx.stroke() } ctx.globalAlpha = 1 } }
  S.fx = S.fx.filter(f => f.t < .4);
  if (S.slash) { const sl = S.slash; sl.t += dt; const q = D3.project(sl.x, sl.y, sl.z), a = Math.max(0, 1 - sl.t * 1.6); if (q[2] < 1 && a > 0) { const L = Math.min(W, H) * .32, g = ctx.createLinearGradient(q[0] - L, q[1] - L * .5, q[0] + L, q[1] + L * .5); g.addColorStop(0, 'rgba(255,240,210,0)'); g.addColorStop(.5, 'rgba(255,246,226,' + a + ')'); g.addColorStop(1, 'rgba(255,240,210,0)'); ctx.strokeStyle = g; ctx.lineWidth = 3 + 7 * a; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q[0] - L, q[1] - L * .45); ctx.quadraticCurveTo(q[0], q[1] + L * .08, q[0] + L, q[1] + L * .45); ctx.stroke() } if (sl.t > .7) S.slash = null }
  if (S.flash > 0) { S.flash -= dt; ctx.fillStyle = 'rgba(255,248,232,' + Math.max(0, S.flash) * .9 + ')'; ctx.fillRect(0, 0, W, H) }
  /* vignette */
  { const g = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H * .45, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(6,5,8,.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H) }
  /* centre-line meter: who holds 中線 */
  { const cx = W / 2, y = 16, w = W * .42; ctx.fillStyle = 'rgba(246,234,208,.12)'; ctx.fillRect(cx - w / 2, y, w, 2); ctx.fillStyle = S.centre >= 0 ? '#e2806a' : '#9bbad6'; const v = S.centre * w / 2; ctx.fillRect(cx + Math.min(0, v), y - 1, Math.abs(v), 4); ctx.fillStyle = 'rgba(239,227,200,.6)'; ctx.font = '11px InkSerif,serif'; ctx.textAlign = 'center'; ctx.fillText('中線', cx, y + 16);
    if (S.bind > .05) { ctx.fillStyle = 'rgba(239,227,200,.85)'; ctx.fillText('貼刀' + (S.A.b.side ? (S.A.b.side > 0 ? '・右邊被封' : '・左邊被封') : ''), cx, y + 32) } }
  ctx.font = '12px InkSerif,serif'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(239,227,200,.75)'; ctx.fillText('距離 ' + Math.round(S.B.x - S.A.x), 12, 20); ctx.textAlign = 'right'; ctx.fillText(S.score[0] + ' : ' + S.score[1], W - 12, 20);
  if (S.msgT > 0) { S.msgT -= dt; ctx.globalAlpha = Math.min(1, S.msgT * 2); ctx.font = '28px InkKai,InkSerif,serif'; ctx.textAlign = 'center'; ctx.fillStyle = S.msgC; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.fillText(S.msg, W / 2, H * .3); ctx.shadowBlur = 0; ctx.globalAlpha = 1 }
  drawPad(dt);
  requestAnimationFrame(frame);
}
/* the pad: where your finger is, and the blade's pose */
const pc = $('pc'), px = pc.getContext('2d');
function drawPad() { const W = pc.clientWidth, H = pc.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (pc.width !== Math.round(W * dpr)) { pc.width = Math.round(W * dpr); pc.height = Math.round(H * dpr) } px.setTransform(dpr, 0, 0, dpr, 0, 0); px.clearRect(0, 0, W, H);
  px.strokeStyle = 'rgba(246,234,208,.1)'; px.setLineDash([4, 6]); px.beginPath(); px.moveTo(W * .34, 10); px.lineTo(W * .34, H - 10); px.stroke(); px.setLineDash([]);
  if (IN.blade) { const r = padRect(), B = IN.blade; px.strokeStyle = 'rgba(233,196,106,.6)'; px.lineWidth = 2; px.beginPath(); px.arc(B.x0 - r.left, B.y0 - r.top, 20, 0, TAU); px.stroke(); px.fillStyle = 'rgba(233,196,106,.85)'; px.beginPath(); px.arc(B.x - r.left, B.y - r.top, 9, 0, TAU); px.fill(); px.beginPath(); px.moveTo(B.x0 - r.left, B.y0 - r.top); px.lineTo(B.x - r.left, B.y - r.top); px.stroke() }
  if (IN.feet) { const r = padRect(); px.fillStyle = 'rgba(159,211,255,.8)'; px.beginPath(); px.arc(W * .17, IN.feet.y - r.top, 9, 0, TAU); px.fill() }
  /* a little side view of your blade: where it is now */
  const b = S.A.b, ox = W * .67, oy = H * .78, L = 34; px.strokeStyle = 'rgba(239,227,200,.35)'; px.lineWidth = 1; px.beginPath(); px.arc(ox, oy, L, -Math.PI * .55, .35); px.stroke(); px.strokeStyle = S.A.b.move ? '#ffd27a' : 'rgba(239,227,200,.9)'; px.lineWidth = 3; px.beginPath(); px.moveTo(ox, oy); px.lineTo(ox + Math.cos(-b.p) * L, oy + Math.sin(-b.p) * L); px.stroke();
  px.fillStyle = 'rgba(221,208,182,.45)'; px.font = '11px InkSerif,serif'; px.textAlign = 'center'; px.fillText(b.p > 1 ? '上段' : b.p < -.2 ? '下段' : '中段', ox, oy + 18) }
const CAMS = ['A', 'C', 'T', 'E', 'S'], CNM = { A: '第一人稱', C: '偏重心', T: '肩後', E: '側面', S: '斜追尾' };
$('camBtn').onclick = () => { cam = CAMS[(CAMS.indexOf(cam) + 1) % CAMS.length]; $('camBtn').textContent = '視角・' + CNM[cam] };
const fcI = $('fc'); if (fcI) { fcI.oninput = () => { FC = +fcI.value; $('fcv').textContent = (FC > 0 ? '+' : '') + FC } }
window.PHX = { setFC: v => { FC = v }, S, strike: k => strike(S.A, k), hold: (p, y) => { S.A.b.hold = true; S.A.b.tp = p; S.A.b.ty = y || 0 }, release: () => { S.A.b.hold = false }, cam: k => { cam = k } };
say('始'); requestAnimationFrame(frame);
