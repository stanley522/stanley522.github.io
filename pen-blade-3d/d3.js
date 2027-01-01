/* 筆劍 3D prototype (Jan 1, Stanley: "應該要做成立體的 只是攝影機角度不同")
   One real scene: the dojo, two fighters and their swords. Every view is a camera in that scene.
   Game units are used as scene units (about 1.6 cm each): a fighter stands about 106 tall. */
import * as THREE from './three.module.min.js';

const D3 = { ok: false, cams: 'ABTSEG' };
let swing, TYPE, ACT, WOOD, heroNow, G, shake = 0; /* the game's own helpers, handed in on each frame */
window.D3 = D3;
let R, scene, cam, cvs, W0 = 0, H0 = 0;
const FX = [];

/* ---------- materials: toon shading with an ink outline ---------- */
const grad = (() => { const d = new Uint8Array([70, 150, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const toon = (c, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, o));
const INKM = new THREE.MeshBasicMaterial({ color: 0x0d0b10, side: THREE.BackSide });
function outl(mesh, w = 1.06) { const o = new THREE.Mesh(mesh.geometry, INKM); o.scale.setScalar(w); o.castShadow = false; mesh.add(o); return mesh }
function M(geo, mat, ol = 1.05) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; if (ol) outl(m, ol); return m }

/* ---------- textures drawn on canvases ---------- */
function ctex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]) } return t }
const planks = () => ctex(512, 512, (g, w, h) => {
  g.fillStyle = '#6b4a30'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { const y = i * h / 8, l = 40 + ((i * 37) % 30); g.fillStyle = `rgb(${92 + l * .6},${64 + l * .4},${40 + l * .25})`; g.fillRect(0, y + 1, w, h / 8 - 2);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(40,24,12,${.05 + Math.random() * .08})`; g.beginPath(); const yy = y + 4 + Math.random() * (h / 8 - 8); g.moveTo(0, yy); g.bezierCurveTo(w * .3, yy + Math.random() * 4 - 2, w * .6, yy + Math.random() * 4 - 2, w, yy); g.stroke() }
    const cut = ((i * 173) % w); g.fillStyle = 'rgba(20,12,6,.6)'; g.fillRect(cut, y, 2, h / 8) }
  g.fillStyle = 'rgba(20,12,6,.7)'; for (let i = 0; i <= 8; i++) g.fillRect(0, i * h / 8 - 1, w, 2);
}, [6, 10]);
const shoji = () => ctex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#efe4cc'); gr.addColorStop(1, '#d9c7a2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3a2818'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.lineWidth = 3;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke() }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke() }
}, [1, 1]);
const paper = () => ctex(256, 256, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) } });

/* ---------- the dojo ---------- */
let ROOM, BACKDROP, backKey = '';
function buildDojo() {
  ROOM = new THREE.Group(); scene.add(ROOM);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), toon(0xffffff, { map: planks() })); fl.rotation.x = -Math.PI / 2; fl.position.set(350, 0, 0); fl.receiveShadow = true; ROOM.add(fl);
  const wood = toon(0x3a2416), dark = toon(0x1c130c);
  /* back wall: shoji panels between posts, a beam on top; the front side stays open for the side camera */
  for (let i = -5; i <= 16; i++) { const x = i * 70;
    const p = M(new THREE.BoxGeometry(9, 240, 9), wood, 1.04); p.position.set(x, 120, -260); ROOM.add(p);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(61, 150), toon(0xffffff, { map: shoji(), emissive: 0x3a2a14 })); s.position.set(x + 35, 95, -262); ROOM.add(s) }
  const beam = M(new THREE.BoxGeometry(1700, 16, 14), dark, 0); beam.position.set(350, 178, -258); ROOM.add(beam);
  const kam = M(new THREE.BoxGeometry(1700, 10, 14), dark, 0); kam.position.set(350, 20, -258); ROOM.add(kam);
  /* pillars standing in the hall, away from the fighting line */
  for (const [x, z] of [[-120, -150], [820, -150], [-120, 170], [820, 170]]) { const p = M(new THREE.CylinderGeometry(9, 10, 260, 12), wood, 1.04); p.position.set(x, 130, z); ROOM.add(p) }
  /* roof beams */
  for (let i = -4; i <= 14; i++) { const b = M(new THREE.BoxGeometry(10, 14, 700), dark, 0); b.position.set(i * 90, 250, 0); ROOM.add(b) }
  /* lanterns */
  for (const x of [60, 640]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 20, 12), new THREE.MeshBasicMaterial({ color: 0xff6a3a })); l.position.set(x, 160, -235); ROOM.add(l); const pl = new THREE.PointLight(0xff7a40, 900, 420, 1.6); pl.position.set(x, 160, -215); ROOM.add(pl) }
  /* the painted scenery far behind, for the masters' places */
  BACKDROP = new THREE.Mesh(new THREE.CylinderGeometry(1600, 1600, 1200, 64, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false }));
  BACKDROP.position.set(350, 380, 0); BACKDROP.visible = false; scene.add(BACKDROP);
}
const TL = new THREE.TextureLoader();
function setPlace() {
  let H = null; try { H = heroNow() } catch (e) { }
  const k = H ? H.k : '';
  if (k === backKey) return; backKey = k;
  if (!k) { ROOM.visible = true; BACKDROP.visible = false; scene.fog.color.set(0x1a1410); scene.background.set(0x120d0a); return }
  ROOM.visible = false; BACKDROP.visible = true; scene.background.set(0x1a1a1e); scene.fog.color.set(0x2a2a2e);
  TL.load('art/bg_' + k + '.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); BACKDROP.material.map = t; BACKDROP.material.needsUpdate = true });
  if (!setPlace.ground) { const g = new THREE.Mesh(new THREE.CircleGeometry(900, 48), toon(0x5a5048)); g.rotation.x = -Math.PI / 2; g.position.set(350, -.5, 0); g.receiveShadow = true; scene.add(g); setPlace.ground = g }
  setPlace.ground.visible = true;
}

/* ---------- a fighter ---------- */
function fighter(id) {
  const navy = toon(0x34466e), navy2 = toon(0x24304f), black = toon(0x2a2024),  skin = toon(0xd9b48c), acc = toon(id === 'A' ? 0xc8322a : 0x2a7fcf);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hg = new THREE.CylinderGeometry(12, 21, 52, 36, 4, true); { const pa = hg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), t = (26 - y) / 52, pl = 1 + Math.sin(a * 12) * .05 * t, sp = Math.abs(Math.sin(a / 2)) < .09 ? 1 - .25 * t : 1; pa.setXYZ(i, x * pl * sp, y, z * pl) } hg.computeVertexNormals() }
  const hak = new THREE.Mesh(hg, toon(0x28345a, { side: THREE.DoubleSide })); hak.position.y = 27; hak.castShadow = true; outl(hak, 1.04); body.add(hak);
  const folds = new THREE.Group(); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.8, 50, .8), INKM); const a = -1 + i * .4; f.position.set(Math.cos(a) * 16, 27, Math.sin(a) * 16); f.rotation.z = -Math.cos(a) * .12; f.rotation.x = Math.sin(a) * .12; folds.add(f) } body.add(folds);
  const feet = []; for (const z of [-6, 6]) { const f = M(new THREE.BoxGeometry(11, 3, 5), skin, 0); f.position.set(3, 1.5, z); body.add(f); feet.push(f) }
  const chest = new THREE.Group(); chest.position.y = 52; body.add(chest);
  const tare = M(new THREE.CylinderGeometry(12, 13.5, 12, 14, 1, true), navy2, 1.04); tare.material = tare.material.clone(); tare.material.side = THREE.DoubleSide; tare.position.y = 1; chest.add(tare);
  const gi = M(new THREE.CylinderGeometry(12.5, 10.5, 27, 14), navy); gi.scale.set(.85, 1, 1.1); gi.position.y = 16; chest.add(gi);
  for (const z of [-11, 11]) { const so = M(new THREE.SphereGeometry(5, 10, 8), navy, 1.05); so.position.set(-1, 27, z); chest.add(so) }
  const doo = M(new THREE.SphereGeometry(12, 16, 12, -Math.PI * .45, Math.PI * .9, Math.PI * .28, Math.PI * .5), black, 1.05); doo.scale.set(1, 1.05, 1.05); doo.position.set(0, 14, 0); chest.add(doo);
  const doShine = new THREE.Mesh(new THREE.SphereGeometry(12.3, 16, 8, -Math.PI * .1, Math.PI * .2, Math.PI * .4, Math.PI * .14), new THREE.MeshBasicMaterial({ color: 0x8a8a98, transparent: true, opacity: .35 })); doShine.position.copy(doo.position); chest.add(doShine);
  const head = new THREE.Group(); head.position.y = 36; chest.add(head);
  const men = M(new THREE.SphereGeometry(8.5, 16, 12), navy2, 1.05); men.scale.set(1.05, 1.15, 1.05); men.position.y = 8; head.add(men);
  const grille = new THREE.Group(); for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.7, 10, .7), toon(0xdfe3ea)); b.position.set(8.5, 8, i * 1.8); b.rotation.z = .12; grille.add(b) } { const b = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, 8), toon(0xb8bcc8)); b.position.set(8.6, 9.5, 0); grille.add(b) } head.add(grille);
  const face = new THREE.Mesh(new THREE.SphereGeometry(6.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0c0a0c })); face.position.set(3.4, 8, 0); head.add(face);
  for (const z of [-1, 1]) { const flap = M(new THREE.BoxGeometry(14, 3, 13), navy2, 1.05); flap.position.set(-1, 1.5, z * 9); flap.rotation.x = z * .55; head.add(flap) }
  const back = M(new THREE.BoxGeometry(3, 10, 14), navy2, 1.05); back.position.set(-8, 3, 0); head.add(back);
  const cord = new THREE.Group(); for (const z of [-1.6, 1.6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1, 16, 2.2), acc); r.position.set(-9.5, 2, z); r.rotation.x = z * .06; cord.add(r) } const knot = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), acc); knot.position.set(-9.2, 10, 0); cord.add(knot); head.add(cord); /* the helmet cords at the back, in the team colour */
  const mune = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 9), toon(0x3a4a70)); mune.position.set(7.6, -.5, 0); head.add(mune);
  const tasuki = new THREE.Mesh(new THREE.BoxGeometry(2, 14, 2), acc); tasuki.position.set(-11, 18, 0); chest.add(tasuki);
  /* arms: upper arm and forearm, ending in a glove on the hilt */
  const arms = [];
  for (const z of [-11, 11]) { const up = M(new THREE.CapsuleGeometry(3.6, 13, 4, 8), navy, 1.06), lo = M(new THREE.CapsuleGeometry(3.4, 12, 4, 8), navy2, 1.06), gl = M(new THREE.SphereGeometry(4, 10, 8), navy2, 1.08); body.add(up, lo, gl); arms.push({ z, up, lo, gl }) }
  /* sword: bokken in the dojo, a katana against a master */
  const sword = new THREE.Group(); body.add(sword);
  const blade = M(new THREE.BoxGeometry(1, 1, 1), toon(0xa07a4e), 1.12); sword.add(blade);
  const tsuka = M(new THREE.CylinderGeometry(1.3, 1.3, 16, 8), toon(0x1a1410), 1.1); sword.add(tsuka);
  const tsuba = M(new THREE.CylinderGeometry(4, 4, 1, 14), toon(0x2a2018), 1.1); sword.add(tsuba);
  root.userData = { body, chest, head, hak, folds, feet, arms, sword, blade, tsuka, tsuba, id, trail: [], shake: 0 };
  return root;
}

/* pose tables in the fighter's own frame (x toward the foe, y up, z to his left): hands [x,y,z] and blade direction [x,y,z] */
const GUARD = { h: [22, 58, 0], d: [1, .42, 0] };
const WP = { v: { h: [6, 104, 0], d: [-.55, .8, 0] }, d: { h: [4, 96, -13], d: [-.35, .75, -.55] }, h: { h: [10, 92, 14], d: [-.2, .8, .55] }, l: { h: [6, 50, 18], d: [-.55, -.2, .8] }, t: { h: [6, 56, 0], d: [1, .25, 0] } };
const SP = { v: { h: [34, 66, 0], d: [1, -.08, 0] }, d: { h: [28, 44, 11], d: [.55, -.7, .45] }, h: { h: [28, 54, -10], d: [.35, -.05, -.94] }, l: { h: [26, 26, -14], d: [.45, -.55, -.7] }, t: { h: [48, 62, 0], d: [1, .12, 0] } };
const lerp = (a, b, t) => a + (b - a) * t, L3 = (p, q, t) => p.map((v, i) => lerp(v, q[i], t)), eo = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3), ei = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) };
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function poseOf(f, F) {
  let sw = { k: 0, A: null }; try { sw = swing(f) } catch (e) { }
  const typ = (typeof TYPE !== 'undefined') && TYPE[f.act], A = sw.A, k = sw.k;
  let h = GUARD.h, d = GUARD.d, lean = 0, crouch = 0, lunge = 0;
  if (typ && A) {
    const real = !A.fake, lim = real ? 1 : (A.wind / ((ACT[A.like] || A).wind || 1)), w = WP[typ], s = SP[typ];
    const r = eo(Math.min(k, 1) * lim); h = L3(GUARD.h, w.h, r); d = L3(GUARD.d, w.d, r);
    if (real && k > 1) { const t = eo((k - 1) * (typ === 't' ? 4 : 3)); h = L3(w.h, s.h, t); d = L3(w.d, s.d, t); lean = t * (typ === 't' ? 10 : 6); lunge = t * (typ === 't' ? 16 : 8);
      if (k > 1.5) { const u = ei((k - 1.5) * 2); h = L3(s.h, GUARD.h, u); d = L3(s.d, GUARD.d, u); lean *= 1 - u; lunge *= 1 - u } }
    if (!real && k > 1) { const u = Math.min(1, (k - 1) * 2.6); h = L3(h, GUARD.h, eo(u)); d = L3(d, GUARD.d, eo(u)) }
    if (typ === 'l') crouch = (k <= 1 ? Math.min(1, k) : Math.max(0, 1 - (k - 1) * 2)) * 9;
  } else if (f.act === 'parry') { const pd = f.pdir || 'mid'; h = pd === 'up' ? [20, 92, 0] : pd === 'low' ? [22, 40, 0] : [22, 64, 0]; d = pd === 'up' ? [.35, .35, .87] : pd === 'low' ? [.4, -.6, .7] : [.3, .9, .3] }
  else if (f.act === 'guard') { h = [18, 70, 0]; d = [.2, 1, .2] }
  else if (f.act === 'stun') { h = [14, 46, 6]; d = [.6, -.5, .6]; lean = -6 }
  if (f.breath && !(F && F.over)) { d = L3(d, [1, -.2, 0], .5) }
  return { h, d, lean, crouch, lunge };
}

function place(root, f, F, time, other) {
  const U = root.userData, dir = Math.sign(other.x - f.x) || (f.id === 'A' ? 1 : -1);
  const P = poseOf(f, F);
  const dead = F.over && f.hp <= 0 && !(f.dying > 0), down = f.act === 'down' || f.act === 'air' || dead;
  root.position.set(f.x + 20, 0, 0); root.rotation.y = dir > 0 ? 0 : Math.PI;
  /* dodge: a side step */
  let dz = 0; if (f.act === 'dodge') dz = Math.sin(Math.min(1, f.el / .3) * Math.PI) * 22 * (f.dside || 1);
  root.position.z = dz * (dir > 0 ? 1 : -1);
  const walk = f.mv ? time * 10 : 0, bob = f.mv ? Math.abs(Math.sin(walk)) * 1.6 : Math.sin(time * (f.breath ? 6 : 2.2)) * (f.breath ? .9 : .35);
  U.body.position.set(P.lunge, -P.crouch * .6 + bob * .4, 0);
  U.body.rotation.z = -(P.lean + (f.wt || 0) * 4) * Math.PI / 180;
  U.chest.position.y = 52 - P.crouch * .3;
  U.feet[0].position.x = 3 + (f.mv ? Math.sin(walk) * 5 : 4); U.feet[1].position.x = 3 + (f.mv ? -Math.sin(walk) * 5 : -5) + P.lunge * .6;
  U.hak.scale.set(1, 1 - P.crouch * .012, 1 + (f.mv ? Math.abs(Math.sin(walk)) * .06 : 0)); U.folds.rotation.y = Math.sin(time * 2.3) * .04;
  /* falling down */
  if (down) { const t = Math.min(1, (F.kill ? F.kill.t : 1) / .6); root.rotation.z = (dir > 0 ? 1 : -1) * 1.45 * eo(t) * (dir > 0 ? 1 : -1); U.body.rotation.z = 1.4 * eo(t); U.body.position.y = -eo(t) * 6 } else root.rotation.z = 0;
  /* the hands on the hilt and the blade */
  const sh = 52 - P.crouch * .3 + 28, hand = V(P.h), bd = V(P.d).normalize();
  const swd = U.sword; swd.position.copy(hand); swd.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bd);
  const wl = (f.wp && f.wp.len) || 1, BL = 60 * wl, wood = (typeof WOOD === 'function') ? WOOD() : true;
  U.blade.scale.set(wood ? 2.2 : 1.6, BL, wood ? 2.8 : 3.2); U.blade.position.set(0, BL / 2 + 1, 0); U.blade.material.color.set(wood ? 0xa07a4e : 0xd8dde6);
  U.tsuka.position.set(0, -6, 0); U.tsuba.position.set(0, 1, 0); U.tsuba.visible = !wood;
  /* two-bone arms from the shoulders to the two grips on the hilt */
  for (const [i, a] of U.arms.entries()) {
    const S = new THREE.Vector3(0, sh, a.z * .9).applyAxisAngle(new THREE.Vector3(0, 0, 1), U.body.rotation.z);
    const grip = hand.clone().addScaledVector(bd, i ? -3 : -11);
    ik(S, grip, a, 14, 14, a.z);
  }
  /* blade tip for the trail, in world space */
  const tip = new THREE.Vector3(0, BL + 1, 0); U.blade.parent.localToWorld(tip); const base = new THREE.Vector3(0, 8, 0); U.blade.parent.localToWorld(base);
  const tr = U.trail, striking = P.lunge > 1 && (swing(f).k > 1);
  if (striking) { tr.push([tip.clone(), base.clone(), time]); } while (tr.length && (time - tr[0][2] > .12 || tr.length > 14)) tr.shift(); if (!striking && tr.length) tr.shift();
  U.hit = f.flash || 0;
}
function ik(S, T, a, l1, l2, side) {
  const d = T.clone().sub(S), L = Math.min(d.length(), l1 + l2 - .01), dn = d.clone().normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hgt = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let pole = new THREE.Vector3(-.3, -1, side > 0 ? .6 : -.6); pole.sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
  const E = S.clone().addScaledVector(dn, x).addScaledVector(pole, hgt), W = S.clone().addScaledVector(dn, L);
  seg(a.up, S, E); seg(a.lo, E, W); a.gl.position.copy(W);
}
const UP = new THREE.Vector3(0, 1, 0);
function seg(m, p, q) { const d = q.clone().sub(p); m.position.copy(p).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); const L = d.length(); m.scale.set(1, L / 20, 1) }

/* ---------- blade trails: a ribbon from the last few tip positions ---------- */
let TRG, TRM;
function trails(figs) {
  const pos = [], col = [];
  for (const F of figs) { const t = F.userData.trail; for (let i = 1; i < t.length; i++) { const [a0, b0] = t[i - 1], [a1, b1] = t[i], al = i / t.length;
      pos.push(...a0.toArray(), ...b0.toArray(), ...a1.toArray(), ...b0.toArray(), ...b1.toArray(), ...a1.toArray()); for (let j = 0; j < 6; j++) col.push(1, 1, 1, al * .55) } }
  TRG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); TRG.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); TRG.computeBoundingSphere();
}

/* ---------- cameras ---------- */
const CS = { x: null, y: 0, z: 0, lx: 0, ly: 0, lz: 0 };
function aim(k, F, time, W) {
  let [a, b] = F.f; if (W && (k === 'B' || (G.camSide === 'B' && 'TS'.includes(k)))) [a, b] = [b, a];
  const ax = a.x + 20, bx = b.x + 20, dir = Math.sign(bx - ax) || 1, mid = (ax + bx) / 2, gap = Math.abs(bx - ax);
  let p, l, fov = 40;
  A_.visible = B_.visible = true; hideFirst(null);
  if (k === 'A' || k === 'B') { const me = k === 'A' ? F.f[0] : F.f[1]; hideFirst(me.id); p = [ax - dir * 8, 100, -dir * 9]; l = [bx, 64, -dir * 4]; fov = 66 /* from the eyes, a little left of the hands: your blade sits right of centre */ }
  else if (k === 'T') { p = [ax - dir * 80, 158, -34]; l = [ax + dir * (gap * .6 + 20), 58, 8]; fov = 56 } /* behind your shoulder, a little to the side, so he stays in view */
  else if (k === 'S') { const dr = Math.sin(time * .23) * 30; p = [ax - dir * 110, 175 + Math.sin(time * .31) * 10, 120 + dr]; l = [mid + dir * 20, 55, 0]; fov = 50 }
  else if (k === 'G') { p = [mid, 300, 420]; l = [mid, 40, 0]; fov = 42 }
  else { const z = Math.max(230, gap * 1.15 + 170); p = [mid, 95, z]; l = [mid, 62, 0]; fov = 38 } /* E: from the side */
  const sm = k === 'A' || k === 'B' ? 1 : .12;
  if (CS.x == null || CS.k !== k) { Object.assign(CS, { x: p[0], y: p[1], z: p[2], lx: l[0], ly: l[1], lz: l[2], k }) }
  CS.x = lerp(CS.x, p[0], sm); CS.y = lerp(CS.y, p[1], sm); CS.z = lerp(CS.z, p[2], sm); CS.lx = lerp(CS.lx, l[0], sm); CS.ly = lerp(CS.ly, l[1], sm); CS.lz = lerp(CS.lz, l[2], sm);
  let sx = 0, sy = 0; try { if (shake > .3) { sx = (Math.random() - .5) * shake * .6; sy = (Math.random() - .5) * shake * .6 } } catch (e) { }
  cam.position.set(CS.x + sx, CS.y + sy, CS.z); cam.fov = fov; cam.lookAt(CS.lx, CS.ly, CS.lz);
}
function hideFirst(id) { for (const g of [A_, B_]) { const U = g.userData, me = U.id === id; U.chest.visible = !me; U.hak.visible = !me; U.folds.visible = !me; U.feet.forEach(f => f.visible = !me) } }

let A_, B_, SUN;
function init() {
  cvs = document.createElement('canvas');
  try { R = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, alpha: false, preserveDrawingBuffer: true }) } catch (e) { return }
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x120d0a); scene.fog = new THREE.Fog(0x1a1410, 500, 1500);
  cam = new THREE.PerspectiveCamera(40, 1, 2, 5000);
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x3a2a1c, 1.9));
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); rim.position.set(-200, 260, -420); scene.add(rim); /* cool light from behind: the outlines of the fighters stand out */
  SUN = new THREE.DirectionalLight(0xfff0d8, 2.8); SUN.position.set(150, 420, 260); SUN.castShadow = true; SUN.shadow.mapSize.set(1024, 1024); const sc = SUN.shadow.camera; sc.left = -300; sc.right = 300; sc.top = 300; sc.bottom = -300; sc.near = 50; sc.far = 1200; SUN.shadow.bias = -.0008; scene.add(SUN, SUN.target);
  buildDojo();
  A_ = fighter('A'); B_ = fighter('B'); scene.add(A_, B_);
  TRG = new THREE.BufferGeometry(); TRM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }); scene.add(new THREE.Mesh(TRG, TRM));
  D3.ok = true;
}
D3.render = (F, time, k, W, w, h, X) => {
  if (!D3.ok) return false;
  ({ swing, TYPE, ACT, WOOD, heroNow, G, shake } = X);
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (w !== W0 || h !== H0) { W0 = w; H0 = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h }
  setPlace();
  place(A_, F.f[0], F, time, F.f[1]); place(B_, F.f[1], F, time, F.f[0]);
  const mid = (F.f[0].x + F.f[1].x) / 2 + 20; SUN.position.set(mid + 150, 420, 260); SUN.target.position.set(mid, 0, 0);
  aim(k, F, time, W); cam.updateProjectionMatrix();
  trails([A_, B_]);
  R.render(scene, cam); D3.canvas = cvs; return true;
};
D3.project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W0, (1 - v.y) / 2 * H0, v.z] };
init();
