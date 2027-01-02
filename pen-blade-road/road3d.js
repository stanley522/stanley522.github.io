/* 筆劍 3D prototype (Jan 1, Stanley: "應該要做成立體的 只是攝影機角度不同")
   One real scene: the dojo, two fighters and their swords. Every view is a camera in that scene.
   Game units are used as scene units (about 1.6 cm each): a fighter stands about 106 tall. */
import * as THREE from '../pen-blade-fp/three.module.min.js';

const D3 = { ok: false, cams: 'ABCTSEG' };
let swing, TYPE, ACT, WOOD, heroNow, G, STAGES, mySword, shake = 0; /* the game's own helpers, handed in on each frame */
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

/* ---------- swords: the masters' katana from Gemini's sword sheet (look only), and the dojo's bokken ---------- */
const SWD = {std:{b:['#cfc9bd','#9c978e','#4d4a47'],w:'#1a1418',g:'#2a2630',ts:'round'},musashi:{w:'#6c6054',b:['#c1beb7','#6b685f','#3a3832'],g:'#574c3d',ts:'ring'},kojiro:{w:'#3a394f',b:['#cccbdb','#8f8ca8','#3e3c5c'],g:'#b08a40',ts:'mokko'},bokuden:{w:'#70573b',b:['#e9d7b6','#ac8959','#735531'],g:'#8a7048',ts:'round'},ittosai:{w:'#8a2e28',b:['#ccb8b2','#84615a','#3c2823'],g:'#524134',ts:'mokko'},nobutsuna:{w:'#7f9a7a',b:['#d6e3d6','#98ad99','#6f8473'],g:'#b09060',ts:'ring'},jubei:{w:'#222325',b:['#cececc','#5b5b57','#2c2c2a'],g:'#3a3a36',ts:'square'},okita:{w:'#a8b4ba',b:['#e0eaec','#aac2c7','#779ea3'],g:'#8e908c',ts:'kiku'}};
const SWC = {};
function wrapTex(col) { return ctex(64, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(235,225,200,.85)'; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(w / 2, y + 4); g.lineTo(w * .8, y + 16); g.lineTo(w / 2, y + 28); g.lineTo(w * .2, y + 16); g.closePath(); g.fill() } g.strokeStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 16); g.stroke() } }) }
function bladeGeo(L, wd, sori, thick) { const sh = new THREE.Shape(), N = 14, sp = y => sori * (y / L) ** 2, wv = y => wd * (1 - .3 * y / L);
  sh.moveTo(0, 0); for (let i = 1; i <= N; i++) { const y = L * .92 * i / N; sh.lineTo(sp(y), y) } sh.lineTo(sp(L) - wd * .1, L);
  for (let i = N; i >= 0; i--) { const y = L * .92 * i / N; sh.lineTo(sp(y) + wv(y), y) }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false }); g.translate(-wd * .5, 0, -thick / 2); g.computeVertexNormals(); return g }
/* Jan 2 (Stanley: 武器跟人不是跟場地…道館裡就都木劍 特殊場地一般人共用一個基本的刀 英雄用自己的 英雄也可以自己的木劍 一般人…不同的刀/木劍 只是要樸素):
   in the dojo everyone carries wood — each commoner one of a few plain shinai or bokken, each master his own bokken; on a master's ground commoners share the plain katana and masters carry their own */
const WOODV = { sh0: 0xd8c48a, sh1: 0xc2a468, sh2: 0x8e6e44, bk0: 0xc9a06a, bk1: 0x7a4a2a };
function woodKey(f) { try { const H = heroNow(f); if (H) return 'bk_' + H.k; if (!G) return 'sh0'; const n = G.mode === 'watch' ? (f.id === 'A' ? G.wA : G.lv) : (f.id === 'B' ? G.lv : 0); if (!n) return 'sh0'; return ['sh0', 'sh1', 'sh2', 'bk0', 'bk1'][(n * 7 + 3) % 5] } catch (e) { return 'sh0' } }
function swordModel(key, wood) {
  const id = wood ? (key === 'std' ? 'sh0' : key) : key; if (SWC[id]) return SWC[id];
  const g = new THREE.Group(), C = SWD[key] || SWD.std;
  if (wood && (id.startsWith('bk'))) { /* a bokken: one piece of wood, oval, a slight curve, a thin black guard */
    const hk = id.startsWith('bk_') ? id.slice(3) : null, wc = hk ? new THREE.Color(0x6b4a2e).lerp(new THREE.Color((SWD[hk] || SWD.std).w || '#6b4a2e'), .35).getHex() : WOODV[id], wm = toon(wc), dk = toon(0x1c1816);
    for (let i = 0; i < 6; i++) { const y0 = -17 + i * 13, seg = M(new THREE.CylinderGeometry(1.05 - i * .07, 1.15 - i * .07, 13.4, 8), wm, 1.08); seg.scale.z = 1.5; seg.position.set(0, y0 + 6.5, -((((y0 + 6.5) + 17) / 77) ** 2) * 2.2); g.add(seg) }
    const kissaki = M(new THREE.ConeGeometry(.75, 3, 8), wm, 1.08); kissaki.scale.z = 1.5; kissaki.position.set(0, 61.5, -2.2); g.add(kissaki);
    const tsuba = M(new THREE.CylinderGeometry(3.1, 3.1, .7, 14), dk, 1.1); tsuba.position.y = .6; g.add(tsuba);
    SWC[id] = g; return g }
  if (wood) { /* the dojo's shinai: four bamboo slats, leather tip and grip, a string along the back, a small round guard */
    const bam = toon(WOODV[id] || 0xd8c48a), leather = toon(0xf0ead8), dk = toon(0x2a2420);
    const shaft = M(new THREE.CylinderGeometry(1.05, 1.45, 56, 16), bam, 1.06); shaft.position.y = 30; g.add(shaft); /* Jan 2 (Stanley: 竹刀一節一節的): four slats bound into one smooth, slightly tapered shaft */
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, seam = new THREE.Mesh(new THREE.BoxGeometry(.12, 55, .12), toon(0x9c8450)); seam.position.set(Math.cos(a) * 1.22, 30, Math.sin(a) * 1.22); g.add(seam) } /* the joins between the slats, faint */
    const tip = M(new THREE.CylinderGeometry(1.45, 1.5, 4, 10), leather, 1.08); tip.position.y = 58.5; g.add(tip);
    const band = M(new THREE.CylinderGeometry(1.55, 1.55, 1.6, 10), leather, 1.08); band.position.y = 44; g.add(band);
    const tsuru = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 56, 4), dk); tsuru.position.set(0, 30, 1.6); g.add(tsuru); /* the string on the back of the blade */
    const grip = M(new THREE.CylinderGeometry(1.5, 1.6, 18, 10), leather, 1.1); grip.position.y = -8.5; g.add(grip);
    const tsuba = M(new THREE.CylinderGeometry(3.6, 3.6, .8, 14), dk, 1.1); tsuba.position.y = .6; g.add(tsuba);
    const stop = M(new THREE.CylinderGeometry(1.7, 1.7, .9, 10), toon(0x8a2a22), 1.08); stop.position.y = 1.5; g.add(stop) }
  else { const bg = bladeGeo(60, 2.6, 1.8, .7), pos = bg.attributes.position, col = []; const c0 = new THREE.Color(C.b[0]), c1 = new THREE.Color(C.b[1]), c2 = new THREE.Color(C.b[2]);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + 1.3, y = pos.getY(i), sp = 1.8 * (y / 60) ** 2, t = (x - sp) / 2.6, ham = .55 + .09 * Math.sin(y * .7) + .04 * Math.sin(y * 2.3); const c = t > ham ? c0 : t > .2 ? c1.clone().lerp(c0, .35) : c2; col.push(c.r, c.g, c.b) }
    bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const bl = M(bg, toon(0xffffff, { vertexColors: true }), 1.08); bl.position.y = 1.5; g.add(bl);
    const hb = M(new THREE.BoxGeometry(2.8, 3, 1.4), toon(0xc9a24a), 1.08); hb.position.y = 1.6; g.add(hb); /* habaki */
    let ts; const gc = toon(new THREE.Color(C.g).getHex());
    if (C.ts === 'square') ts = M(new THREE.BoxGeometry(8, 1, 7), gc, 1.08);
    else { const sh = new THREE.Shape(), n = C.ts === 'kiku' ? 16 : C.ts === 'mokko' ? 4 : 1, R0 = 4.2; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = R0 * (n > 1 ? (C.ts === 'kiku' ? 1 - .12 * Math.abs(Math.sin(a * n / 2)) : 1 - .16 * Math.abs(Math.sin(a * 2)) ** .6) : 1); const x = Math.cos(a) * r * (C.ts === 'mokko' ? 1.1 : 1), y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y) }
      if (C.ts === 'ring') { const h = new THREE.Path(); h.absarc(0, 0, 2.6, 0, Math.PI * 2, true); sh.holes.push(h) }
      const tg = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); tg.rotateX(Math.PI / 2); tg.translate(0, .5, 0); ts = M(tg, gc, 1.08);
      if (C.ts === 'ring') { const cr = new THREE.Mesh(new THREE.BoxGeometry(5.4, .9, 1.4), gc); g.add(cr) } }
    ts.position.y = 0; g.add(ts);
    const tk = M(new THREE.CylinderGeometry(1.35, 1.45, 17, 10), toon(0xffffff, { map: wrapTex(C.w) }), 1.1); tk.position.y = -8.5; g.add(tk);
    const kas = M(new THREE.CylinderGeometry(1.5, 1.5, 1.4, 10), toon(0x2a2420), 1.1); kas.position.y = -17.2; g.add(kas) }
  SWC[id] = g; return g }
function swordKey(f) { try { const H = heroNow(f); if (H) return H.k; if (G && G.mode !== 'watch' && f.id === 'A' && mySword) return mySword() } catch (e) { } return 'std' }

/* ---------- the dojo ---------- */
let ROOM, BACKDROP, HAZE, backKey = '', DOJOFL, BACKW = [], MIDS = null;
const LAY = { dojo: 1, musashi: 1, kojiro: 1, bokuden: 1 }; /* places Gemini drew in far / middle / near layers */
function buildDojo() {
  ROOM = new THREE.Group(); scene.add(ROOM);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), toon(0xffffff, { map: planks() })); DOJOFL = fl; fl.rotation.x = -Math.PI / 2; fl.position.set(350, 0, 0); fl.receiveShadow = true; ROOM.add(fl);
  const wood = toon(0x3a2416), dark = toon(0x1c130c);
  { const ce = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), toon(0x6a5238, { map: planks() })); ce.rotation.x = Math.PI / 2; ce.position.set(350, 262, 0); ROOM.add(ce) } /* Jan 2: a wooden ceiling, so a tall view (no controls showing) isn't black above the beams */
  /* back wall: shoji panels between posts, a beam on top; the front side stays open for the side camera */
  for (let i = -5; i <= 16; i++) { const x = i * 70;
    const p = M(new THREE.BoxGeometry(9, 240, 9), wood, 1.04); p.position.set(x, 120, -260); ROOM.add(p);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(61, 150), toon(0xffffff, { map: shoji(), emissive: 0x3a2a14 })); s.position.set(x + 35, 95, -262); ROOM.add(s); BACKW.push(s, p) }
  const beam = M(new THREE.BoxGeometry(1700, 16, 14), dark, 0); beam.position.set(350, 178, -258); ROOM.add(beam);
  const kam = M(new THREE.BoxGeometry(1700, 10, 14), dark, 0); kam.position.set(350, 20, -258); ROOM.add(kam);
  /* pillars standing in the hall, away from the fighting line */
  for (const [x, z] of [[-120, -150], [820, -150], [-120, 170], [820, 170]]) { const p = M(new THREE.CylinderGeometry(9, 10, 260, 12), wood, 1.04); p.position.set(x, 130, z); ROOM.add(p) }
  /* roof beams */
  for (let i = -4; i <= 14; i++) { const b = M(new THREE.BoxGeometry(10, 14, 700), dark, 0); b.position.set(i * 90, 250, 0); ROOM.add(b) }
  /* lanterns */
  for (const x of [60, 640]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 20, 12), new THREE.MeshBasicMaterial({ color: 0xff6a3a })); l.position.set(x, 160, -235); ROOM.add(l); const pl = new THREE.PointLight(0xff7a40, 900, 420, 1.6); pl.position.set(x, 160, -215); ROOM.add(pl) }
  /* Gemini's layered dojo: the painted planks for the floor, the painted wall behind */
  TL.load('../pen-blade-fp/art/lay/dojo_near.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1400 / 360, 700 / 202); t.anisotropy = 8; DOJOFL.material = toon(0xd8ccb8, { map: t }) });
  TL.load('../pen-blade-fp/art/lay/dojo_wall.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; const h = 240, w = h * t.image.width / t.image.height;
    const wall = (x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: t, gradientMap: grad, color: 0xb8ad9c })); m.position.set(x, h / 2, z); m.rotation.y = ry; ROOM.add(m) };
    for (let x = -480; x < 1250; x += w - 1) wall(x + w / 2, -268, 0); /* the long wall behind */
    for (const [x, ry] of [[-360, Math.PI / 2], [1060, -Math.PI / 2]]) for (let z = -268; z < 300; z += w - 1) wall(x, z + w / 2, ry); /* the two end walls, which first person looks at */
    BACKW.forEach(m => m.visible = false) });
  /* the painted scenery far behind, for the masters' places */
  BACKDROP = new THREE.Mesh(new THREE.CylinderGeometry(1600, 1600, 1200, 64, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false }));
  BACKDROP.position.set(350, 420, 0); BACKDROP.visible = false; scene.add(BACKDROP);
  HAZE = new THREE.Mesh(new THREE.CylinderGeometry(1150, 1150, 320, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, map: ctex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) }) }));
  HAZE.position.set(350, 150, 0); HAZE.visible = false; scene.add(HAZE); /* haze where the ground meets the painted distance */
}
const TL = new THREE.TextureLoader();
/* Jan 2 (Stanley: 各場地豐富度提升): the richer places live in places.js; a place it doesn't have yet keeps the old look below.
   window.placeKey() may name another place ('musashi', 'dojo'…) than the opponent's own — for choosing an arena */
let PL = null; import(window.PLACES_JS || './places.js').then(m => { PL = D3.places = m.makePlaces(THREE, { TL, dir: '../pen-blade-fp/art/' }); backKey = null }).catch(e => console.warn('places', e));
function setPlace() {
  if (D3.roadOn) { if (backKey !== '~road') roadPlace(); return }
  let H = null; try { H = heroNow() } catch (e) { }
  let k = H ? H.k : ''; try { const a = G && G.mode === 'watch' && heroNow({ id: 'A' }); if (k === 'kojiro' && a && a.k === 'musashi') k = 'musashi' } catch (e) { } /* 武藏 and 小次郎 meet on 巖流島 */
  try { const q = window.placeKey && window.placeKey(); if (q) { k = q === 'dojo' ? '' : q; if (k && (!H || H.k !== k)) H = { k } } } catch (e) { }
  if (k === backKey) return; backKey = k;
  if (PL) { const pk = k || 'dojo'; if (PL.has(pk)) { if (MIDS) { scene.remove(MIDS); MIDS = null } if (PROPS) { scene.remove(PROPS); PROPS = null } ROOM.visible = BACKDROP.visible = HAZE.visible = false; if (setPlace.ground) setPlace.ground.visible = false; PL.show(pk, scene); return } PL.hide(scene) }
  if (!k) { if (MIDS) { scene.remove(MIDS); MIDS = null } /* back in the dojo: drop the painted ring from a master's place */ ROOM.visible = true; BACKDROP.visible = false; HAZE.visible = false; if (PROPS) PROPS.visible = false; if (setPlace.ground) setPlace.ground.visible = false; scene.fog.color.set(0x1a1410); scene.background.set(0x120d0a); return }
  ROOM.visible = false; BACKDROP.visible = true; HAZE.visible = true; scene.background.set(0x1a1a1e); scene.fog.color.set(0x2a2a2e);
  if (MIDS) { scene.remove(MIDS); MIDS = null }
  if (LAY[k]) { layered(k); setPlace.ground || ground0(); setPlace.ground.visible = true; if (PROPS) { scene.remove(PROPS); PROPS = null } return } /* the painted middle layer already has its trees and lanterns */
  TL.load('../pen-blade-fp/art/bg_' + k + '.jpg', t => { groundFrom(t.image); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); t.offset.set(.25, 0); BACKDROP.material.map = t; /* the mirror seams fall between the side view and the chase views */ BACKDROP.material.needsUpdate = true });
  ground0();
  setPlace.ground.visible = true; props(H);
}
function ground0() { if (setPlace.ground) return; const g = new THREE.Mesh(new THREE.CircleGeometry(1100, 48), toon(0x5a5048)); g.rotation.x = -Math.PI / 2; g.position.set(350, -.5, 0); g.receiveShadow = true; scene.add(g); setPlace.ground = g }
/* a place Gemini drew in layers: the sky and distance all round, the middle layer standing in a ring between, the near layer as the ground */
function layered(k) {
  TL.load('../pen-blade-fp/art/lay/' + k + '_far.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(3, 1); BACKDROP.material.map = t; BACKDROP.material.needsUpdate = true;
    const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d'); g.drawImage(t.image, 0, t.image.height * .45, t.image.width, t.image.height * .12, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2] } const n = d.length / 4;
    const fc = new THREE.Color(r / n / 255, gg / n / 255, b / n / 255); scene.fog.color.copy(fc); scene.background.copy(fc); scene.fog.near = 380; scene.fog.far = 1700; HAZE.material.color.copy(fc) });
  TL.load('../pen-blade-fp/art/lay/' + k + '_near.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(2200 / 320, 2200 / 180); t.anisotropy = 8; setPlace.ground.material = toon(0xcfc6b8, { map: t }) });
  MIDS = new THREE.Group(); scene.add(MIDS);
  TL.load('../pen-blade-fp/art/lay/' + k + '_mid.webp', t => { t.colorSpace = THREE.SRGBColorSpace; const H = k === 'musashi' ? 150 : 230, W = H * t.image.width / t.image.height;
    const ring = [[0, 760], [.9, 820], [1.75, 720], [2.6, 860], [3.5, 760], [4.35, 800], [5.2, 740]];
    for (const [a, r] of ring) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .12, side: THREE.DoubleSide, fog: true }));
      m.position.set(350 + Math.cos(a) * r, H / 2 - 4, Math.sin(a) * r); m.lookAt(350, H / 2, 0); if ((a * 7 | 0) % 2) m.scale.x = -1; if (MIDS) MIDS.add(m) } });
}
/* the floor of a master's place: the bottom of its painting, tiled, so the ground under them matches the scene and moves as you step */
function groundFrom(img) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const sy = img.height * .78, sh = img.height * .2, sx = img.width * .3, sw = img.width * .4; g.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512);
  g.globalAlpha = .5; g.drawImage(img, sx + sw * .5, sy, sw * .5, sh, 0, 0, 256, 512); g.globalAlpha = 1;
  const d = g.getImageData(0, 0 ,512, 512).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4 * 97) { r += d[i]; gg += d[i + 1]; b += d[i + 2] } const n = d.length / (4 * 97);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 4;
  setPlace.ground.material = toon(0xffffff, { map: t }); const fc = new THREE.Color(r / n / 255, gg / n / 255, b / n / 255).multiplyScalar(.8); scene.fog.color.copy(fc); scene.fog.near = 260; scene.fog.far = 1250; HAZE.material.color.copy(fc).multiplyScalar(1.15);
}
/* things standing between them and the painting, chosen by the place */
let PROPS = null;
function props(H) {
  if (PROPS) { scene.remove(PROPS); PROPS = null } PROPS = new THREE.Group(); scene.add(PROPS);
  const nm = (H && STAGES && STAGES[H.k] && STAGES[H.k].name) || '', stone = toon(0x8a8478), dark = toon(0x2a2420), wood = toon(0x4a3020), red = toon(0x8a2a1e);
  const rnd = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647 })();
  const spots = []; for (let i = 0; i < 18; i++) { const sd = i % 2 ? 1 : -1, x = -300 + rnd() * 1300, z = sd * (170 + rnd() * 380); spots.push([x, z]) }
  const lantern = (x, z) => { const g = new THREE.Group(); const b = M(new THREE.CylinderGeometry(6, 9, 6, 8), stone, 1.04); b.position.y = 3; const p = M(new THREE.CylinderGeometry(3, 3, 30, 8), stone, 1.04); p.position.y = 21; const h = M(new THREE.BoxGeometry(14, 11, 14), stone, 1.04); h.position.y = 41; const l = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 14.5), new THREE.MeshBasicMaterial({ color: 0xffb060 })); l.position.y = 41; const r = M(new THREE.ConeGeometry(14, 10, 4), stone, 1.04); r.position.y = 51; r.rotation.y = Math.PI / 4; g.add(b, p, h, l, r); g.position.set(x, 0, z); g.scale.setScalar(1.3); PROPS.add(g) };
  const rock = (x, z, s) => { const r = M(new THREE.DodecahedronGeometry(s, 0), stone, 1.04); r.scale.set(1.4, .7, 1); r.position.set(x, s * .35, z); r.rotation.y = x; PROPS.add(r) };
  const pine = (x, z, h) => { const g = new THREE.Group(); const t = M(new THREE.CylinderGeometry(3, 5, h, 6), wood, 1.04); t.position.y = h / 2; t.rotation.z = .12; g.add(t); for (let i = 0; i < 3; i++) { const c = M(new THREE.SphereGeometry(h * .22, 7, 5), toon(0x2c3a2a), 1.03); c.scale.set(1.6, .45, 1.2); c.position.set((i - 1) * h * .18, h * (.72 + i * .12), 0); g.add(c) } g.position.set(x, 0, z); PROPS.add(g) };
  const bamboo = (x, z) => { for (let i = 0; i < 5; i++) { const h = 260 + rnd() * 160, b = M(new THREE.CylinderGeometry(2.2, 2.6, h, 6), toon(0x56704a), 1.05); b.position.set(x + rnd() * 40, h / 2, z + rnd() * 40); b.rotation.z = (rnd() - .5) * .08; PROPS.add(b) } };
  const wall = (z) => { const w = M(new THREE.BoxGeometry(1600, 70, 30), stone, 1.02); w.position.set(350, 35, z); PROPS.add(w); const cap = M(new THREE.BoxGeometry(1620, 8, 40), dark, 0); cap.position.set(350, 74, z); PROPS.add(cap) };
  const post = (x, z, c) => { const p = M(new THREE.CylinderGeometry(7, 7, 180, 10), c || red, 1.04); p.position.set(x, 90, z); PROPS.add(p) };
  const torch = (x, z) => { post(x, z, wood); PROPS.children[PROPS.children.length - 1].scale.set(.4, .6, .4); PROPS.children[PROPS.children.length - 1].position.y = 54; const f = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a30 })); f.position.set(x, 112, z); PROPS.add(f); const l = new THREE.PointLight(0xff8a40, 700, 300, 1.6); l.position.set(x, 115, z); PROPS.add(l) };
  if (/寺|神社/.test(nm)) { spots.slice(0, 8).forEach(([x, z], i) => i % 3 ? lantern(x, z) : pine(x, z * 1.4, 120)); post(-60, -330); post(760, -330) }
  else if (/城/.test(nm)) { wall(-300); wall(330); [-100, 250, 600, 900].forEach(x => { torch(x, -250); torch(x + 120, 280) }) }
  else if (/竹/.test(nm)) { spots.forEach(([x, z]) => bamboo(x, z)) }
  else if (/海|島/.test(nm)) { spots.slice(0, 10).forEach(([x, z], i) => i % 2 ? rock(x, z, 18 + rnd() * 30) : pine(x, z * 1.3, 110 + rnd() * 60)) }
  else if (/石疊|京都/.test(nm)) { spots.slice(0, 10).forEach(([x, z], i) => i % 2 ? lantern(x, z) : post(x, z * 1.2, wood)) }
  else spots.slice(0, 8).forEach(([x, z]) => rock(x, z, 20 + rnd() * 20));
  ROOM.visible = false;
}

/* ---------- a fighter ---------- */
function fighter(id) {
  const navy = toon(0x34466e), navy2 = toon(0x24304f), black = toon(0x2a2024),  skin = toon(0xd9b48c), acc = toon(id === 'A' ? 0xc8322a : 0x2a7fcf);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hg = new THREE.CylinderGeometry(12, 21, 52, 36, 4, true); { const pa = hg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), t = (26 - y) / 52, pl = 1 + Math.sin(a * 12) * .05 * t, sp = Math.abs(Math.sin(a / 2)) < .09 ? 1 - .25 * t : 1; pa.setXYZ(i, x * pl * sp, y, z * pl) } hg.computeVertexNormals() }
  const hak = new THREE.Mesh(hg, toon(0x28345a, { side: THREE.DoubleSide })); hak.position.y = 31; /* Jan 1: the hem sits at the ankles so the feet show */ hak.castShadow = true; outl(hak, 1.04); body.add(hak);
  const folds = new THREE.Group(); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.8, 50, .8), INKM); const a = -1 + i * .4; f.position.set(Math.cos(a) * 16, 27, Math.sin(a) * 16); f.rotation.z = -Math.cos(a) * .12; f.rotation.x = Math.sin(a) * .12; folds.add(f) } body.add(folds);
  const feet = []; for (const z of [4.5, -5]) { const f = new THREE.Group(), sole = M(new THREE.BoxGeometry(13, 3, 5.6), skin, 1.08); sole.position.set(2.5, 1.5, 0); f.add(sole); const toe = M(new THREE.SphereGeometry(2.9, 8, 6), skin, 1.08); toe.scale.set(1, .6, 1); toe.position.set(8.6, 1.6, 0); f.add(toe); const ank = M(new THREE.CapsuleGeometry(2.3, 4, 3, 8), skin, 1.08); ank.position.set(-1.5, 6, 0); f.add(ank); f.position.set(0, 0, z); root.add(f); feet.push(f) } /* right foot ahead, left behind: they belong to the floor, not the body, so a step shows */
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
  for (const z of [-11, 11]) { const up = M(new THREE.CapsuleGeometry(3.6, 13, 4, 8), navy, 1.06), lo = M(new THREE.CapsuleGeometry(3.4, 12, 4, 8), navy2, 1.06), gl = M(new THREE.CylinderGeometry(4.2, 3.6, 20, 12), toon(0x1c2438), 1.06); body.add(up, lo, gl); arms.push({ z, up, lo, gl }) }
  /* sword: bokken in the dojo, a katana against a master */
  const sword = new THREE.Group(); body.add(sword);
  /* the two hands wrapped round the hilt: right hand just under the guard, left at the end; fingers curled, thumb over */
  const lea = toon(0x2a3450), palm = toon(0xd9ccb0), fin = toon(0xcbbd9e);
  for (const [y, big] of [[-3.4, 1], [-13.2, .95]]) { const h = new THREE.Group(); h.position.y = y; h.scale.setScalar(big * 1.25);
    for (let i = 0; i < 4; i++) { const f = M(new THREE.TorusGeometry(2.05, .82, 6, 10, Math.PI * 1.45), fin, 1.1); f.rotation.x = Math.PI / 2; f.rotation.z = -Math.PI * .2; f.position.y = 1.9 - i * 1.55; h.add(f) } /* four curled fingers */
    const back = M(new THREE.CapsuleGeometry(2.2, 2.6, 4, 10), lea, 1.06); back.scale.set(.75, 1, 1); back.position.set(-2.2, -.2, -.5); back.rotation.y = .25; h.add(back); const kn = new THREE.Group(); for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(.7, 6, 5), lea); k.position.set(-.6, 1.9 - i * 1.55, -2.3); kn.add(k) } h.add(kn); /* back of the hand, rounded, with knuckles */ /* back of the hand */
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.6, 3.6), palm); pad.position.set(-1.1, -.2, .9); h.add(pad);
    const th = M(new THREE.CapsuleGeometry(.85, 3.2, 3, 6), lea, 1.08); th.position.set(.6, 2.2, 2.0); th.rotation.set(.9, 0, -.5); h.add(th); /* thumb over the fingers */
    sword.add(h) }
  const blade = new THREE.Group(); sword.add(blade); const tsuka = null, tsuba = null; /* the sword model is put in per frame */
  const armor = [tare, doo, doShine, men, grille, face, back, cord, mune, ...head.children.filter(c => c.geometry && c.geometry.type === 'BoxGeometry' && c !== back && c !== mune)];
  root.userData = { body, chest, head, hak, folds, feet, arms, sword, blade, tsuka, tsuba, id, trail: [], shake: 0, armor, mats: { navy, navy2, hak: hak.material, gl: arms.map(a => a.gl.material), lea, palm, fin, skin }, look: '' };
  return root;
}

/* ---------- the masters' own looks (Jan 1, Stanley: 英雄們的造型咧): no kendo armour, their own hair, clothes and marks ---------- */
const HLOOK = { /* Jan 1 22:14: from Gemini's character sheets in Drive 筆劍_水墨素材 (01–07 角色設計圖) */
  musashi: { gi: 0x8b7d66, hak: 0x67635c, obi: 0x8a7a5c, hair: 0x2a2320, wild: 1, knot: 1, beard: 'stub', col2: 0xd9d2c2 },                 /* 宮本武藏: worn tan-grey kimono, grey hakama, wild hair tied up, stubble */
  kojiro: { gi: 0x2d3350, hak: 0x2a2f48, obi: 0xa58f62, hair: 0x15121a, tail: 32, ribbon: 1, fringe: 1, col2: 0xa8323a, hem: 0x9c3038, back: 1 }, /* 佐佐木小次郎: navy with red, long hair in a high tail with a white ribbon, the long blade on his back */
  bokuden: { gi: 0xb8b5ac, hak: 0x3b4252, obi: 0x2e3444, hair: 0xe8e6e0, knot: 1, beard: 'goat', beardC: 0xf2f0ea, col2: 0xeeeae2 },    /* 塚原卜傳: pale grey kimono, slate hakama, white hair and beard */
  ittosai: { gi: 0x38322d, hak: 0x7a2b2e, obi: 0x8e2f2f, hair: 0x1c1614, wild: 1, knot: 1, beard: 'stub', col2: 0x9a3336 },               /* 伊藤一刀齋: dark kimono, deep red hakama and sash */
  nobutsuna: { gi: 0x2e3548, hak: 0x2c3244, obi: 0xa58f62, hair: 0x18140f, knot: 1, beard: 'goat', kata: 1, mon: 1, col2: 0xeeeadf },   /* 上泉信綱: navy 肩衣 with white crests, a neat topknot and beard */
  jubei: { gi: 0x2b2927, hak: 0x282624, obi: 0x3a3632, hair: 0x15110f, wild: 1, knot: 1, beard: 'stub', patch: 1, col2: 0x55524c },        /* 柳生十兵衛: all in black, the eye patch */
  okita: { gi: 0x2c3550, hak: 0x2f3650, obi: 0x2a3048, hair: 0x18130f, tail: 20, haori: 0x8ec4d9, dandara: 1, cord: 1, col2: 0xf2efe8 }  /* 沖田總司: pale blue haori with white teeth at hem and cuffs */
,
  /* Jan 2 (Stanley: 遊戲剛開始時可以選角; 比較常出現的不要戴頭盔): the four students you can play and the people of your own dojo, in the dojo's navy, faces showing. They wear the turnaround models once those arrive (keys hero_boy_short …) */
  hero_boy_short: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x17120f, nosw: 1, col2: 0xeeeadf },
  hero_boy_bun: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x17120f, knot: 1, nosw: 1, col2: 0xeeeadf },
  hero_girl_tail: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x120e0c, tail: 26, nosw: 1, col2: 0xeeeadf },
  hero_girl_bob: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x120e0c, fringe: 1, nosw: 1, col2: 0xeeeadf },
  ashu: { gi: 0x2a3a66, hak: 0x232c4c, obi: 0x7a5a32, hair: 0x1a1410, wild: 1, nosw: 1, col2: 0xeeeadf },
  koume: { gi: 0x3a4a72, hak: 0x2a3456, obi: 0xa8323a, hair: 0x120e0c, knot: 1, fringe: 1, nosw: 1, col2: 0xa8323a },
  koharu: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x100c0b, tail: 34, nosw: 1, col2: 0xeeeadf },
  genta: { gi: 0x34466e, hak: 0x28345a, obi: 0x1e2742, hair: 0x19130f, nosw: 1, col2: 0xeeeadf },
  takano: { gi: 0x16161a, hak: 0x1c1c22, obi: 0x2e2e34, hair: 0x0e0c0c, knot: 1, nosw: 1, col2: 0xeeeadf },
  shifu: { gi: 0x2e2a28, hak: 0x3a3430, obi: 0x5a4a38, hair: 0x9a968e, beard: 'goat', beardC: 0xb4b0a8, nosw: 1, haori: 0x56524c, col2: 0xeeeadf }
};
function heroParts(U, k) {
  const L = HLOOK[k], skin = U.mats.skin, hairM = toon(L.hair), H = new THREE.Group(), C = new THREE.Group(), B = new THREE.Group();
  const face = M(new THREE.SphereGeometry(6.8, 16, 12), skin, 1.05); face.scale.set(1, 1.12, .95); face.position.set(0, 8, 0); H.add(face);
  for (const z of [-2.4, 2.4]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.6, 1.1, 1.3), toon(0x0c0a0c)); e.position.set(6.4, 9, z); H.add(e); const br = new THREE.Mesh(new THREE.BoxGeometry(.7, .8, 2.6), L.beardC ? toon(L.beardC) : hairM); br.position.set(6.2, 10.9, z); br.rotation.x = z * .06; H.add(br) }
  for (const z of [-6.5, 6.5]) { const ear = M(new THREE.SphereGeometry(1.6, 8, 6), skin, 1.05); ear.position.set(0, 8, z); H.add(ear) }
  const cap = M(new THREE.SphereGeometry(7.3, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), hairM, 1.05); cap.position.set(-.8, 8.8, 0); cap.rotation.z = .22; H.add(cap);
  if (L.knot) { const c = M(new THREE.SphereGeometry(2.2, 8, 6), hairM, 1.08); c.position.set(-2.5, 16.5, 0); H.add(c); const t = M(new THREE.CapsuleGeometry(1.1, 3.5, 3, 6), hairM, 1.08); t.rotation.z = 1.9; t.position.set(-5, 17, 0); H.add(t) } /* hair tied up at the crown */
  if (L.wild) { let r = 7; for (let i = 0; i < 18; i++) { r = (r * 97 + 13) % 101; const a = -.6 + (i / 17) * 3.9, el = .05 + (r % 7) * .12, sp = M(new THREE.ConeGeometry(1.5, 6 + r % 5, 5), hairM, 1.06); const dx = -Math.cos(a) * Math.cos(el), dy = Math.sin(el) + .1, dz = Math.sin(a) * Math.cos(el); sp.position.set(-1 + dx * 6.6, 9.5 + dy * 5, dz * 6.6); sp.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx, dy, dz).normalize()); H.add(sp) } } /* loose strands all round */
  if (L.tail) { const t = M(new THREE.CapsuleGeometry(2, L.tail, 4, 8), hairM, 1.06); t.position.set(-8, 15 - L.tail / 2, 0); t.rotation.z = -.14; H.add(t); const tie = new THREE.Mesh(new THREE.TorusGeometry(2.2, .6, 5, 10), toon(0xf4f1ea)); tie.rotation.y = Math.PI / 2; tie.position.set(-6.2, 16.5, 0); H.add(tie); const top = M(new THREE.SphereGeometry(2.4, 8, 6), hairM, 1.06); top.position.set(-5.5, 16.5, 0); H.add(top);
    if (L.ribbon) for (const z of [-1, 1]) { const rb = new THREE.Mesh(new THREE.BoxGeometry(.6, 5, 2), toon(0xf4f1ea)); rb.position.set(-7.4, 14, z * 1.6); rb.rotation.x = z * .4; H.add(rb) } } /* a high tail; 小次郎's has a white ribbon */
  if (L.fringe) for (const z of [-1, 1]) { const f = M(new THREE.CapsuleGeometry(1.1, 11, 3, 6), hairM, 1.06); f.position.set(4.6, 5.5, z * 5.2); H.add(f) } /* long locks beside the face */
  if (L.beard === 'stub') { const b = new THREE.Mesh(new THREE.SphereGeometry(6.9, 14, 8, -Math.PI * .45, Math.PI * .9, Math.PI * .58, Math.PI * .28), new THREE.MeshBasicMaterial({ color: L.hair, transparent: true, opacity: .45 })); b.position.set(0, 8, 0); b.scale.set(1, 1.12, .95); H.add(b) } /* a shadow of stubble */
  if (L.beard === 'goat') { const c = L.beardC || L.hair, g = M(new THREE.ConeGeometry(1.8, 5, 8), toon(c), 1.05); g.rotation.z = Math.PI; g.position.set(5.6, 1.8, 0); H.add(g); const m = new THREE.Mesh(new THREE.BoxGeometry(1, .9, 5.5), toon(c)); m.position.set(6.8, 6.2, 0); H.add(m) } /* a trimmed beard and moustache */
  if (L.patch) { const pt = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .8, 12), toon(0x050405)); pt.rotation.z = Math.PI / 2; pt.position.set(6.5, 9.2, 2.4); H.add(pt); const st = new THREE.Mesh(new THREE.TorusGeometry(7.1, .35, 4, 24), toon(0x050405)); st.rotation.set(Math.PI / 2, 0, -.35); st.position.set(-.3, 10.3, 0); H.add(st) } /* the patch over his right eye, and its cord */
  /* the collar: white under-collar, with a coloured line where the sheet shows one */
  for (const z of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 15, 2.6), toon(0xeeeadf)); c.position.set(10.4, 21, z * 2.6); c.rotation.x = z * .38; C.add(c); if (L.col2 && L.col2 !== 0xeeeadf && L.col2 !== 0xf2efe8 && L.col2 !== 0xeeeae2) { const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 15, 1.1), toon(L.col2)); c2.position.set(10.5, 21, z * 4.3); c2.rotation.x = z * .38; C.add(c2) } }
  { const ob = M(new THREE.CylinderGeometry(11.4, 11.6, 4.5, 16), toon(L.obi), 1.03); ob.scale.set(.86, 1, 1.1); ob.position.y = 4.5; C.add(ob); const kn = M(new THREE.BoxGeometry(2, 3, 5), toon(L.obi), 1.05); kn.position.set(9.6, 4.5, -2); C.add(kn) } /* the obi and its knot */
  if (L.haori) { const hm = toon(L.haori, { side: THREE.DoubleSide }), hz = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 16, 34, 18, 1, true, Math.PI * .62, Math.PI * 1.76), hm); hz.scale.set(.88, 1, 1.12); hz.position.y = 12; outl(hz, 1.03); C.add(hz);
    if (L.dandara) { const tooth = new THREE.ConeGeometry(1.8, 4, 3), wm = toon(0xf6f3ec); for (let i = 0; i < 22; i++) { const a = Math.PI * .62 + (i + .5) / 22 * Math.PI * 1.76, t = new THREE.Mesh(tooth, wm); t.position.set(Math.cos(a) * 15.6 * .88, -3, -Math.sin(a) * 16 * 1.12); t.rotation.z = Math.PI; C.add(t) } }
    if (L.cord) { const cd = new THREE.Mesh(new THREE.TorusGeometry(1.6, .45, 5, 10), toon(0xf4f1ea)); cd.rotation.y = Math.PI / 2; cd.position.set(11, 17, 0); C.add(cd) } } /* 浅葱 haori, white teeth at the hem, the white cord on the chest */
  if (L.kata) { const km = toon(L.gi); for (const z of [-1, 1]) { const w = M(new THREE.BoxGeometry(9, 1.6, 8), km, 1.04); w.position.set(-1, 29, z * 13); w.rotation.x = z * -.25; C.add(w) } if (L.mon) for (const [x, y, z] of [[9.8, 24, 5.5], [9.8, 24, -5.5], [-10.2, 22, 0]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.7, 14), toon(0xeeeadf)); m.position.set(x, y, z); m.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; C.add(m) } } /* 肩衣: stiff shoulder wings, white crests */
  if (L.hem) { const h = new THREE.Mesh(new THREE.CylinderGeometry(19.6, 21.6, 9, 36, 1, true), toon(L.hem, { side: THREE.DoubleSide })); h.position.y = 9.5; B.add(h) } /* the red fading up from the hem */
  /* swords worn at the left hip: the long one's empty scabbard and the short sword; 小次郎 carries his long scabbard on his back */
  if (!L.nosw) { const sm = toon(0x1a1614), short = swordModel(k, false).clone(); short.scale.setScalar(.58); short.position.set(-4, 47, 13); short.rotation.set(0, 0, 2.15); B.add(short); const ss = M(new THREE.CylinderGeometry(1.4, 1.6, 20, 8), sm, 1.08); ss.position.set(-9.5, 43, 13); ss.rotation.z = 2.15; B.add(ss);
    if (L.back) { const ls = M(new THREE.CylinderGeometry(1.5, 1.7, 54, 8), sm, 1.08); ls.position.set(-12, 66, 2); ls.rotation.set(.9, 0, 0); B.add(ls) } else { const ls = M(new THREE.CylinderGeometry(1.5, 1.7, 36, 8), sm, 1.08); ls.position.set(-9, 42, 14.5); ls.rotation.z = 2.0; B.add(ls) } }
  return { H, C, B };
}
function applyLook(root, f) {
  root.userData.gk = gmKey(f);
  const U = root.userData; let k = '', fc = null;
  try { if (!(G && G.mode === 'play' && f.id === 'A')) { const h = heroNow(f); if (h && HLOOK[h.k]) k = h.k } } catch (e) { }
  try { if (!k && window.lookKey) { const q = window.lookKey(f); if (q && HLOOK[q]) k = q } } catch (e) { } /* Jan 2: your own chosen student and the people of your dojo */
  try { fc = window.faceFor ? window.faceFor(f) : null } catch (e) { }
  if (fc && HLOOK[k]) U.gk = ''; /* for now your own face goes on the drawn head; the turnaround models don't take a face picture yet */
  const lk = k + (fc && HLOOK[k] ? '|' + fc.length + fc.slice(-24) : ''); if (U.lookFull === lk) return; U.lookFull = lk; U.look = k;
  if (U.hp) { U.head.remove(U.hp.H); U.chest.remove(U.hp.C); U.body.remove(U.hp.B); U.hp = null }
  const m = U.mats, L = HLOOK[k];
  U.armor.forEach(o => o.visible = !L);
  if (!L) { m.navy.color.set(0x34466e); m.navy2.color.set(0x24304f); m.hak.color.set(0x28345a); m.gl.forEach(g => g.color.set(0x1c2438)); m.lea.color.set(0x2a3450); return }
  U.hp = heroParts(U, k); U.head.add(U.hp.H); U.chest.add(U.hp.C); U.body.add(U.hp.B);
  if (fc) { const tx = new THREE.TextureLoader().load(fc); tx.colorSpace = THREE.SRGBColorSpace; const g = new THREE.SphereGeometry(7.05, 24, 18, Math.PI - .95, 1.9, .62, 1.55), mk = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); mk.scale.set(1, 1.12, .95); mk.position.set(0, 8, 0); mk.renderOrder = 2; U.hp.H.add(mk) } /* Jan 2 (Stanley: 拍照直接幫人生成): the player's own face, made on the phone, laid over the front of the head */
  const sleeve = L.haori || L.gi; m.navy.color.set(L.gi); m.navy2.color.set(sleeve); m.hak.color.set(L.hak); m.gl.forEach(g => g.color.set(sleeve)); m.lea.color.copy(m.skin.color); /* bare hands on the hilt, sleeves in the coat's colour */
}

/* ---------- 三視圖人物 (Jan 2, Stanley's Gemini turnaround sheets): a skinned model per master, loaded when he first appears.
   Off switch: D3.gm = false, or localStorage penblade-gm = '0' — then the shapes above are drawn as before ---------- */
const GMK = { musashi: 1, kojiro: 1, bokuden: 1, ittosai: 1, nobutsuna: 1, jubei: 1, okita: 1, akagi: 1, shiratori: 1, hayate: 1, iwakura: 1, kirishima: 1, shifu: 1, koume: 1, koharu: 1, genta: 1, ashu: 1, takano: 1, hero_boy_short: 1, hero_boy_bun: 1, hero_girl_tail: 1, hero_girl_bob: 1, m_home: 1, m_kirishima: 1, m_tesshin: 1, m_hayate: 1, m_shushin: 1, m_akagi: 1, 'm_home.s': 1, 'm_home.l': 1, 'm_kirishima.s': 1, 'm_kirishima.l': 1, 'm_tesshin.s': 1, 'm_tesshin.l': 1, 'm_hayate.s': 1, 'm_hayate.l': 1, 'm_shushin.s': 1, 'm_shushin.l': 1, 'm_akagi.s': 1, 'm_akagi.l': 1 }, GMM = {}; let GMJ = null; D3.gm = true; try { localStorage.removeItem('penblade-gm') } catch (e) { } /* Jan 2: the old figures are retired, the models always draw */
const gmF = k => k === 'shifu' && typeof location !== 'undefined' && /[?&]face=old\b/.test(location.search || '') ? 'shifu_flat' : k; /* ?face=old shows the master's first, flat face */
const gmK = g => { const U = g && g.userData, i = U && U.gmOn && U.gms && U.gms[U.gmk]; return (i && i.K) || 1 }; const gmB = k => k.split('.')[0]; function gmLoad(k) { if (GMM[k]) return GMM[k].m; const o = GMM[k] = { m: null }, dir = window.GM_DIR || 'gm/'; GMJ = GMJ || import(window.GM_JS || './gm/gm.js');
  Promise.all([GMJ, fetch(dir + gmF(gmB(k)) + '.json' + ((window.GM_V || {})[gmB(k)] ? '?v=' + window.GM_V[gmB(k)] : '')).then(r => r.json()), new Promise((ok, no) => TL.load(dir + gmF(gmB(k)) + '.webp' + ((window.GM_V || {})[gmB(k)] ? '?v=' + window.GM_V[gmB(k)] : ''), ok, undefined, no))]).then(([j, d, t]) => { o.m = j.makeGM(THREE, d, t, k.split('.')[1]) }).catch(e => { o.bad = 1; console.warn('gm', k, e) }); return null }
const GMR = {};
D3.ready = () => { if (!D3.ok) return false; if (!D3.gm) return true; for (const id of ['A', 'B']) { let k = ''; try { k = gmKey({ id }) } catch (e) { } if (k && GMK[k] && !gmLoad(k)) return false } return true }; /* the page waits for this before the count starts */
D3.loadFail = () => Object.keys(GMM).some(k => GMM[k].bad && (GMR[k] || 0) > 3);
D3.retryLoad = () => { for (const k of Object.keys(GMM)) if (GMM[k].bad) { delete GMM[k]; GMR[k] = 0 } };
function gmDraw(g, time) { const U = g.userData, k = D3.gm && GMK[U.gk] ? U.gk : '', M0 = k ? gmLoad(k) : null; U.gms = U.gms || {};
  if (U.gmk && (U.gmk !== k || !M0)) { U.gms[U.gmk].show(false); U.gmk = ''; U.gmOn = false }
  if (k && !M0) { g.visible = false; const o = GMM[k]; if (o.bad && !o.rt && (GMR[k] = (GMR[k] || 0) + 1) <= 3) o.rt = setTimeout(() => { delete GMM[k] }, 1200 * GMR[k]); return } /* Jan 2: nobody is drawn until his model is here; a failed load tries again, three times */
  if (!M0) return; const i = U.gms[k] || (U.gms[k] = M0.attach(g)); if (D3.roadOn && g !== A_ && /^m_/.test(k)) roadDress(i, g); if (U.hat) U.hat.visible = !!(D3.roadOn && /^m_/.test(k)); U.gmk = k; U.gmOn = true; i.show(true, U.hak.visible); if (i.mask) i.mask(!D3.roadOn && U.f && U.f._men && k.startsWith('m_') ? k : '', U.hak.visible); i.pose(time); if (U.hat) U.hat.traverse(o => o.layers.set(0)) }

/* who wears what: masters by heroNow, named people by window.lookKey, everyone else a uniform (the home dojo's for the player and his mates, one of the five rival dojos' for outsiders) */
const GMU = ['m_kirishima', 'm_tesshin', 'm_hayate', 'm_shushin', 'm_akagi'], GMF = { kazama: 'm_kirishima', kirishima: 'm_kirishima' };
let gmPv = 0;
/* one person, one look (Jan 2, Stanley: 一個人不該在劇情有臉但戰鬥戴面具): WHO is the only list of people with a face of their own. Talk, menus, bouts, watching and replays all ask D3.who; whoever is not on it wears the mask everywhere. */
const WHO = { '師父': 'shifu', '館主': 'shifu', '鷹野': 'takano', '大師兄': 'takano', '阿守': 'ashu', '源太': 'genta', '小春': 'koharu', '小梅': 'koume', '霧島': 'kirishima', '岩倉': 'iwakura', '颯': 'hayate', '白鳥': 'shiratori', '赤城': 'akagi', '宮本武藏': 'musashi', '佐佐木小次郎': 'kojiro', '塚原卜傳': 'bokuden', '伊藤一刀齋': 'ittosai', '上泉信綱': 'nobutsuna', '柳生十兵衛': 'jubei', '沖田總司': 'okita' }, HOUSE = { '霧島': 'm_kirishima', '風間': 'm_kirishima', '鐵心': 'm_tesshin', '疾風': 'm_hayate', '守心': 'm_shushin', '赤城': 'm_akagi' };
/* the nameless ones come in three builds, each name always the same one */
const gmZ = (k, t) => { let h = 5; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 9973; return k + ['', '.s', '.l'][h % 3] };
D3.who = (name, mate) => { const n = String(name || ''), k = n.split('・').pop(); if (WHO[k] && GMK[WHO[k]]) return WHO[k]; if (mate || /^(大?師[兄弟姐妹])・/.test(n)) return gmZ('m_home', k).replace(/\.l$/, /[妹姐]/.test(n) ? '' : '.l'); for (const h in HOUSE) if (n.includes(h)) return gmZ(HOUSE[h], k); return null };
/* while people talk outside a bout, the one standing across from you is the one who speaks (no line of his own: whoever spoke last) */
let hfT = -1e9, hfK = null; function homeFig() { const t = performance.now(); if (t - hfT < 400) return hfK; hfT = t; const q = s => { const e = document.querySelector && document.querySelector(s); return e ? e.textContent : '' }, n = q('.hAsc .nm'), m = q('.hAsc .mt'); return hfK = n ? D3.who(n) || (/師父/.test(m) ? 'shifu' : /踢館/.test(n) ? 'm_kirishima' : null) : hfK } /* on the menu: whoever the next part of the story is about */
let spk = ''; function speaker() { const d = typeof document !== 'undefined' && document.getElementById && document.getElementById('dlg'), b = d && d.querySelector && d.querySelector('b'); if (!b) { spk = ''; return homeFig() } const k = D3.who(b.textContent); if (k && k !== spk && (!spk || gmLoad(k))) spk = k; else if (k && k !== spk) gmLoad(k); return spk || null }
function gmKey(f) { f._men = 0; const put = k => { f._men = k.startsWith('m_') ? 1 : 0; return k }; try { if (G && G.pv && !gmPv) { gmPv = 1; D3.gmWarm(['hero_boy_short', 'hero_boy_bun', 'hero_girl_tail', 'hero_girl_bob']) } const H = heroNow(f); if (H && GMK[H.k]) return H.k; if (D3.roadOn && f.id === 'B') return D3.roadKey ? D3.roadKey(f) : 'm_kirishima'; const q = window.lookKey && window.lookKey(f); if (q) return put(GMK[q] ? q : 'm_home'); if (!G) return ''; const me = f.id === 'A' && G.mode !== 'watch' && !(G.rp && G.rp.full && G.rp.meta && G.rp.meta.a && G.rp.meta.a !== '你'); if (me || G.pv && f.id === 'A') return 'hero_boy_short'; if (G.mode === 'home' && f.id === 'B') { const s = speaker(); if (s) return put(s) } const n = G.mode === 'watch' || G.rp && G.rp.full ? (f.id === 'A' ? G.wA : G.lv) : f.id === 'B' && G.mode === 'play' ? G.lv : 0; return put(n ? gmZ(GMU[n % 5], 'no' + n) : 'm_home') } catch (e) { return '' } }
D3.gmWarm = ks => ks.reduce((p, k) => p.then(() => { if (D3.gm && GMK[k]) gmLoad(k); return new Promise(r => setTimeout(r, 250)) }), Promise.resolve()); setTimeout(() => { let me = ''; try { me = gmKey({ id: 'A' }) } catch (e) { } D3.gmWarm([me || 'm_home', 'musashi', 'kojiro', 'm_home', 'genta', 'koharu']) }, 1500); /* the first faces he meets are fetched early; the page can warm others: D3.gmWarm(['hero_boy_bun']) */

/* pose tables in the fighter's own frame (x toward the foe, y up, z to his left): hands [x,y,z] and blade direction [x,y,z] */
const GUARD = { h: [33, 50, 0], d: [.87, .5, 0] }; /* Jan 1 22:26: 中段 — hands out a fist before the navel, the tip up at his throat, so at 一足一刀 the tips just cross */ /* 中段: the tip at his throat */
const WP = { v: { h: [6, 104, 0], d: [-.55, .8, 0] }, d: { h: [4, 96, 13], d: [-.35, .75, .55] }, h: { h: [10, 92, -14], d: [-.2, .8, -.55] }, l: { h: [6, 50, -18], d: [-.55, -.2, -.8] }, t: { h: [6, 56, 0], d: [1, .25, 0] } };
const SP = { v: { h: [34, 66, 0], d: [1, -.08, 0] }, d: { h: [28, 44, -11], d: [.55, -.7, -.45] }, h: { h: [28, 54, 10], d: [.35, -.05, .94] }, l: { h: [26, 26, 14], d: [.45, -.55, .7] }, t: { h: [48, 62, 0], d: [1, .12, 0] } }; /* Jan 1 (Stanley: 從哪裡砍來擋哪裡): sides mirrored so a 胴 or 掃 comes from the defender's right and a 袈裟 from his upper left, as the parry arrows say */
const lerp = (a, b, t) => a + (b - a) * t, L3 = (p, q, t) => p.map((v, i) => lerp(v, q[i], t)), eo = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3), ei = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) };
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/* the same moves with real arm lengths (Jan 2, Stanley: 突 手沉過肚子了): both fists stay in front of the body; h = the guard of the sword, the second fist sits 13 further back along it */
const GMG = { h: [31, 59, 0, .05, .1], d: [.9, .42, 0] }; /* h = x, y, z of the guard, then how far the trunk leans from the waist and turns to his left (radians) */
const GMW = { v: { h: [1, 120, 0, -.16, .05], d: [-.8, .6, 0] }, d: { h: [6, 102, 18, -.08, -.7], d: [-.5, .72, .48] }, h: { h: [14, 63, -19, .06, 1.15], d: [-.1, .1, -.98] }, l: { h: [15, 48, -18, .45, 1.05], d: [-.12, -.14, -.98] }, t: { h: [25, 64, 10, -.02, -.6], d: [1, .1, -.1] } };
const GMS = { v: { h: [45, 64, 0, .5, .12], d: [1, .05, 0] }, d: { h: [29, 48, -10, .5, .45], d: [.78, -.48, -.4] }, h: { h: [32, 60, 12, .32, -.25], d: [.55, 0, .83] }, l: { h: [29, 40, 4, .75, -.25], d: [.66, -.5, .55] }, t: { h: [46, 66, 0, .4, .35], d: [1, .22, 0] } };
const GMX = { p_up: { h: [26, 103, 8, -.06, .1], d: [.16, .24, -.95] }, p_mid: { h: [27, 69, 0, .05, .1], d: [.3, .9, .3] }, p_low: { h: [28, 46, 3, .38, .1], d: [.5, -.5, .7] }, guard: { h: [25, 72, 0, .02, .1], d: [.25, 1, .15] }, stun: { h: [28, 54, 7, -.14, -.3], d: [.5, -.15, .8] } };
const GMC = { v: [45, 80, 0, 104, -4, 109, 0, 48], d: [38, 62, 1, 97, -2, 84, 6, 40], h: [39, 59, -3, 93, 0, 59, -10, 40], l: [30, 38, 2, 80, -2, 21, -8, 36] }; /* where each cut counts: hands x y z, farthest distance, then the spot on him (head, left shoulder, flank, shin) from his middle */
const GMT = { v: { h: [35, 48, 0, .62, .1], d: [.98, -.1, 0] }, d: { h: [22, 45, -12, .55, .7], d: [.45, -.3, -.84] }, h: { h: [20, 62, 17, .28, -1.05], d: [-.4, .08, .91] }, l: { h: [22, 44, 15, .55, -.9], d: [.02, -.16, .98] } }; /* and where it ends (Jan 2, Stanley: 掃到中間就收起來不太帥 延伸出去; 面也可以帶深一點): through him and out the other side, the hips turning with it */
const GMD = { v: 98, d: 95, h: 96, l: 84, t: 132 }, gmGap = (g, typ) => { const K = D3.spread == null ? 1.5 : D3.spread; return Math.max(g, Math.min(K * g, GMD[typ] || 0)) }; /* how far apart the two stand when it lands: he steps in only as far as the arms and the blade need, so a cut bites with the blade and a thrust gets to stretch out (Jan 2, Stanley: 突距離有點短過頭) */
/* where the attacker stands when it lands: close enough to bite when it counts, clear of him when it will not */
const gmStand = (f, gap, typ) => { const at = gmGap(gap, typ); f._ms = 0; if (!typ || !f.act || /^feint/.test(f.act)) return at; let rc = 0; try { rc = ((typeof REACH === 'undefined' ? undefined : REACH[f.act]) ?? (ACT[f.act] && ACT[f.act].reach) ?? 0) + (f.rb || 0) + (f.wb || 0) + (typeof wr === 'function' ? wr(f, f.act) : 0) } catch (e) { } if (!rc || (f.phase === 'rec' ? !f.whiff : gap <= rc)) return at; f._ms = 1; const K = D3.spread == null ? 1.5 : D3.spread; return Math.min(K * gap, gmGap(rc, typ) + GMM_[typ] + (gap - rc)) }, GMM_ = { v: 37, d: 31, h: 34, l: 28, t: 31 };
/* one cut, one curve (Jan 2, Stanley: 面/袈裟 都有明顯兩段的感覺 要流暢): from the top of the draw through the man to the end of the follow-through on a single path and a single clock. It gathers speed all the way to contact (k 1.34), is fastest there, then runs out; the hips and shoulders go a moment ahead of the hands */
const gmCut = (k, w, s, typ, G0) => { const T = s.to, n = v => { const q = Math.hypot(...v); return v.map(x => x / q) }, W = n(w.d), C = n(s.d), E = n(T.d), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), tt = typ === 't';
  const run = (A, B, a) => { const v = a * A / .34; let b = 2.2, D = b * B / v; if (D > .5) { D = .5; b = D * v / B } if (D < .16) { D = .16; b = Math.max(1, D * v / B) } return { A, B, D, at: q => q <= 1 ? 0 : q < 1.34 ? A * Math.pow((q - 1) / .34, a) : A + B * (1 - Math.pow(1 - Math.min(1, (q - 1.34) / D), b)) } };
  const sl = (p, q, x) => { const o = ang(p, q); if (o < .01) return q; const z = Math.sin(o); return p.map((y, i) => y * Math.sin((1 - x) * o) / z + q[i] * Math.sin(x * o) / z) }, her = (p, q, m0, m1, L, x) => { const x2 = x * x, x3 = x2 * x; return p.map((y, i) => (2 * x3 - 3 * x2 + 1) * y + (x3 - 2 * x2 + x) * m0[i] * L + (3 * x2 - 2 * x3) * q[i] + (x3 - x2) * m1[i] * L) }, sub = (q, r, L) => q.map((y, i) => (y - r[i]) / L);
  /* hips and shoulders first, then the fists, the tip last: all three pass the man together and none of them stops there */
  const H = run(Math.max(4, far(w.h, s.h)), Math.max(2, far(s.h, T.h)), tt ? 1.7 : 1.5), R = run(Math.max(.3, ang(W, C)), Math.max(.2, ang(C, E)), tt ? 1.7 : 2.1), { A, B } = H, M = sub(T.h, w.h, A + B), pos = x => x < A ? her(w.h, s.h, sub(s.h, w.h, A), M, A, x / A) : her(s.h, T.h, M, sub(T.h, s.h, B), B, Math.min(1, (x - A) / B));
  const dir = x => x < R.A ? sl(W, C, Math.max(0, x / R.A)) : sl(C, E, Math.min(1, (x - R.A) / R.B)), x = H.at(k + (typ === 'v' ? .004 : .015)), y = R.at(k + (typ === 'v' ? .004 : .015)), r = tt ? 0 : .05 * (R.A + R.B), h = pos(x), lead = pos(H.at(k + .09)), d = n([-1, 0, 1].reduce((o, j) => { const q = dir(y + j * r); return o.map((z, i) => z + q[i]) }, [0, 0, 0])); h[3] = lead[3]; h[4] = lead[4];
  const end = 1.34 + Math.max(H.D, R.D), kr = Math.max(end + .05, 1.84), u = ei((k - kr) / (2.34 - kr)), z = Math.max(0, k - 1.34), set = Math.exp(-z * 5) * Math.sin(z * 11); h[3] += .05 * set * (1 - u); /* the weight lands, gives once and settles */
  return { h: L3(h, G0.h, u), d: L3(d, G0.d, u), u, set, in: Math.min(1, x / A), out: Math.max(0, Math.min(1, (x - A) / B)) } };
const gmAt = (f, typ, s) => { const g0 = f._gap || 110, L = (f.wp && f.wp.len || 1) * 60 - 60, c = GMC[typ], h = s.h.slice(); if (typ === 't') { const lg = f._ms ? 3 : Math.max(4, Math.min(16, g0 - 88)), x = Math.max(27, Math.min(50, g0 - 64 - L - lg)); h[0] = x; return { h, d: [1, (79 - h[1]) / 60, 0], to: { h: [Math.min(57, x + (f._ms ? 5 : 14)), h[1] + 3, 0, .6, .45], d: [1, .12, 0] } } } const g = Math.min(g0, c[3] + L);
  h[0] = Math.max(26, Math.min(c[0], g - c[7])); h[1] = c[1]; h[2] = c[2]; const v = [g - 8 + c[4] - h[0], c[5] - h[1], c[6] - h[2]], n = Math.hypot(...v); return { h, d: v.map(q => q / n), to: GMT[typ] } }; /* Jan 2 (Stanley: 畫面沒砍到 判斷算砍到): the blade is on him at the moment it counts */
const winLow = (F, f) => F.over && f.hp > 0 && F.f.some(o => o !== f && o.hp <= 0 && !(o.dying > 0)) && (!F.kill || F.kill.t > .3);
function poseOf(f, F) {
  const gm_ = f._gm, G_ = gm_ ? GMG : GUARD, W_ = gm_ ? GMW : WP, S_ = gm_ ? GMS : SP;
  if (f.bo) return { h: f.bo.h, d: f.bo.d, lean: f.bo.lean || 0, crouch: f.bo.crouch || 0, lunge: f.bo.lunge || 0 }; /* an outside driver (the blade-physics test) sets the hands and blade directly */
  let sw = { k: 0, A: null }; try { sw = swing(f) } catch (e) { }
  const typ = (typeof TYPE !== 'undefined') && TYPE[f.act], A = sw.A, k0s = sw.k; let k = k0s;
  if (A && !A.fake && A.wind) { const T = A.wind * (f.wm || 1), kc = Math.max(.5, 1 - .12 / T); k = k0s <= kc ? k0s / kc : k0s <= 1 ? 1 + (k0s - kc) / (1 - kc) * .34 : k0s + .34 } /* plan A (Jan 1): the raise takes the long part, the blade comes down in the last 0.12 s and lands on contact */
  const JM = !D3.noJam && f.jam && f.jam.a === f.act && F && F.t - f.jam.t >= 0 && F.t - f.jam.t < 1.2 ? Math.min(1, (F.t - f.jam.t) / .28) : -1; if (JM >= 0 && k > 1) k = 1.02; /* Jan 2 (Stanley: 刀刀穿過肚子 還毫無反應): a cut ruled too close to count stops where it meets him, then draws back */
  let h = G_.h, d = G_.d, lean = 0, crouch = 0, lunge = 0, str = 0, wk = 0;
  if (typ && A) {
    const real = !A.fake, lim = real ? 1 : .55 /* Jan 2 (Stanley: 假動作明顯一點): a feint raises the blade only halfway, with the weight held back */, w = W_[typ], s = gm_ ? gmAt(f, typ, S_[typ]) : S_[typ];
    if (real) wk = Math.min(1, k0s); const r0 = Math.min(k, 1) * lim, r = gm_ ? .6 * eo(r0) + .4 * ei(r0) : eo(r0); /* the new models keep drawing back until the cut starts, instead of waiting at the top */ h = L3(G_.h, w.h, r); d = L3(G_.d, w.d, r); if (gm_ && (typ === 'h' || typ === 'l')) { const q = Math.sin(Math.PI * r) * 0; d = [d[0], d[1] + q, d[2]]; h = [h[0] + q * 4, h[1] + q * 5, ...h.slice(2)] } /* the blade goes back over the shoulder side, tip up, not flat round the wrists */ lean = real ? 5 * Math.min(1, k) : -4 * Math.min(1, k); /* a real cut presses forward as it rises; a feint sits back */
    if (real && k > 1) { if (gm_) { const q = gmCut(k, w, s, typ, G_), lg = typ === 't' ? (f._ms ? 3 : Math.max(4, Math.min(16, (f._gap || 110) - 88))) : 8; h = q.h; d = q.d; str = q.in * (1 - q.u); lean = (5 + q.in * (typ === 't' ? 5 : 2)) * (1 - q.u); lunge = q.in * lg * (1 - q.u); lunge -= 5 * (1 - q.in); crouch = ((typ === 'l' ? 14 : typ === 't' ? 3 : 5) * (typ === 'l' ? 1 : .6 + .4 * q.out) + 3 * q.set) * (1 - q.u) } else {
      const t = eo((k - 1) * (typ === 't' ? 4 : 3)); h = L3(w.h, s.h, t); d = L3(w.d, s.d, t); lean = t * (typ === 't' ? 10 : 6); lunge = t * (typ === 't' ? 16 : 8); str = t;
      if (k > 1.5) { const u = ei((k - 1.5) * 2); h = L3(s.h, G_.h, u); d = L3(s.d, G_.d, u); lean *= 1 - u; lunge *= 1 - u; str *= 1 - u } } }
    if (real && A.wind && !gm_ && typ !== 't' && typ !== 'v' && !D3.noReachStep) { /* Jan 2 (Stanley: 畫面沒砍到 判斷算砍到): the cut that counts steps in far enough that the blade meets him at the moment it counts; a cut that will miss stays short of him */
      let rc = 90; try { rc = ((typeof REACH !== 'undefined' && REACH[f.act]) ?? (ACT[f.act] && ACT[f.act].reach) ?? 90) + (f.rb || 0) + (f.wb || 0) } catch (e) { }
      const gp = f._gap || 100, hit = f.phase === 'rec' ? !f.whiff : gp <= rc, C = { d: [.58, 55, 2], h: [.8, 52, 2], l: [.57, 40, 1] }[typ] || [0, 0, 0], ext = hit ? Math.max(0, Math.min(34, C[0] * (gp - C[1]) + C[2])) : -Math.max(0, Math.min(20, (rc + 22 - gp) * 1.2)), rr = k0s < 1 ? Math.max(0, Math.min(1, (k0s - .6) / .4)) : (k > 1.5 ? 1 - ei(Math.min(1, (k - 1.5) * 2)) : 1);
      lunge += ext * rr * rr * (3 - 2 * rr); if (ext > 0) str = Math.max(str, rr * .5) }
    if (!real && k > 1) { const u = Math.min(1, (k - 1) * 2.6); h = L3(h, G_.h, eo(u)); d = L3(d, G_.d, eo(u)) }
    if (gm_ && k <= 1) { const q = ei(Math.min(1, k) * lim); crouch = (typ === 'l' ? 14 : typ === 't' ? 1.8 : 3) * q; lunge = -5 * q } if (typ === 'l' && !gm_) crouch = (k <= 1 ? Math.min(1, k) : Math.max(0, 1 - (k - 1) * 2)) * 9;
    if (f._sd < 0 && /^(kesa|do|sweep|feintK|feintD|feintW)$/.test(f.act)) { h = [h[0], h[1], -h[2], ...(h.length > 3 ? [h[3], -h[4]] : [])]; d = [d[0], d[1], -d[2]] } /* from the other side */
  } else if (f.act === 'parry') { const pd = f.pdir || 'mid'; h = pd === 'up' ? [20, 92, 0] : pd === 'low' ? [22, 40, 0] : [22, 64, 0]; d = pd === 'up' ? [.35, .35, -.87] : pd === 'low' ? [.4, -.6, .7] : [.3, .9, .3] }
  else if (f.act === 'guard') { h = [18, 70, 0]; d = [.2, 1, .2] }
  else if (f.act === 'stun') { h = [14, 46, 6]; d = [.6, -.5, .6]; lean = -6 }
  if (f.breath && !(F && F.over)) { d = L3(d, [1, -.2, 0], .5) }
  if (gm_ && F && winLow(F, f) && !(typ && A)) { h = [25, 56, 7, .03, .1]; d = [.62, -.6, .5] } /* won: the point comes down, so it does not stand between him and the man who lost */
  if (gm_ && !(typ && A)) { const q = f.act === 'parry' ? GMX['p_' + (f.pdir || 'mid')] || GMX.p_mid : GMX[f.act]; if (q) { h = q.h; d = q.d } }
  if (JM >= 0) { const a = Math.min(1, JM * 3.5), u = Math.sin(Math.PI * Math.min(1, JM * 1.6)), gh = G_.h.slice(), P = gh.slice(); P[0] = gh[0] + 15; P[1] = gh[1] + 10; const hh = L3(gh, P, u), dd = L3(G_.d, [.08, 1, .04], Math.min(1, u * 1.5)); h = L3(h, hh, eo(a)); d = L3(d, dd, eo(a)); lunge = lunge * (1 - a) + 9 * u; lean = lean * (1 - a) + 7 * u; str = 0; crouch *= 1 - a } /* the hilt is driven into him, blade upright, then back to guard */
  if (!D3.noJam && f.hilt != null && F && F.t - f.hilt >= 0 && F.t - f.hilt < .6 && f.act === 'stun') { const e = F.t - f.hilt, r = Math.min(1, e / .08) * Math.max(0, 1 - e / .6); lean -= 16 * r; lunge -= 12 * r; crouch += 5 * r; h = L3(h, [h[0] - 6, h[1] + 14, ...h.slice(2)], r) } /* struck by the hilt: he reels back, hands thrown up */
  return { h, d, lean, crouch, lunge, str, wk };
}

function place(root, f, F, time, other) {
  const U = root.userData, dir = Math.sign(other.x - f.x) || (f.id === 'A' ? 1 : -1);
  f._gm = !!U.gmOn; f._gap = U.gmOn ? gmStand(f, Math.abs(other.x - f.x), TYPE && TYPE[f.act]) : 0; const kF = U.gmOn ? gmK(f.id === 'A' ? B_ : A_) : 1; if (f._ms && kF > 1) f._gap += (kF - 1) * 24; const P = poseOf(f, F); U.pw = P.wk || 0; U.ps = P.str || 0; U.pt = (TYPE && TYPE[f.act]) || '';
  const dead = F.over && f.hp <= 0 && !(f.dying > 0), kneelK = f.kn != null ? f.kn : dead && U.gmOn && WOOD() ? Math.min(1, (F.kill ? F.kill.t : 1) / .36) ** 1.6 : 0, down = !(kneelK > 0) && !(dead && U.gmOn && WOOD()) && (f.act === 'down' || f.act === 'air' || dead); U.kn = kneelK; U.dn = down; U.nod = f.nod != null ? f.nod : -.28 * kneelK; /* Jan 2 (Stanley: 應聲倒吧 劍不要朝天空就好; 竹刀輸了不該像死掉): beaten with bamboo he drops to both knees; only real blades lay a man down */
  const K = D3.spread == null ? 1.5 : D3.spread, mid = 320 /* Jan 2 (Stanley: 抖動是純一般移動就有的跡象 方向錯誤): the spread is about the ring's fixed centre, not the moving midpoint — so a fighter standing still no longer slides back when the other walks in */, gap = Math.abs(other.x - f.x); { const tl = dir * (U.gmOn ? gap * K - f._gap : (K - 1) * gap) * Math.max(P.str || 0, .6 * (P.wk || 0)), tn = time, ld = Math.min(.1, Math.max(0, tn - (U.lxt ?? tn))); U.lxt = tn; if (U.lx == null || Math.abs(tl) >= Math.abs(U.lx) || Math.sign(tl) !== Math.sign(U.lx) && tl !== 0) U.lx = tl; else { const dxe = U.pfx == null ? 0 : (f.x - U.pfx) * dir * K, bk = tl - U.lx; let mv = 0;
      if (dxe > 0) mv = Math.min(Math.abs(bk), dxe); /* walking in: the body is already ahead, so it waits for the feet to catch up */
      else if (dxe < 0) mv = Math.min(Math.abs(bk), -dxe); /* backing off: it comes back with the step, no faster (Jan 2: 出完招會自動一直後退很不自然 留在原地除非控制往後) */
      U.lx += Math.sign(bk) * mv } } if (F.t < .05) U.lx = 0; U.pfx = f.x; if (Math.abs(U.lx || 0) > .5 && (P.str || P.wk)) U.lxT = time; /* Jan 2 (Stanley: 抖動還在): after a cut the body stayed out, then drifted back on its own and stepped in again — a back-and-forth on every exchange. Now it only comes back with the fighter's own movement */ /* Jan 1 22:40 (Stanley: 面揮出去…身體會往前撲 然後回到原本位置就像瞬移): the cut's step in is taken back as a visible back step, at most 85 (about 1.4 m/s) — the feet step with it — never a quick slide */
  { const al = window.__alpha == null ? 1 : window.__alpha, fx = f.px != null && Math.abs(f.x - f.px) < 40 ? f.px + (f.x - f.px) * al : f.x, tx = mid + (fx + 20 - mid) * K + U.lx, tn = time, vd = Math.min(.1, Math.max(0, tn - (U.vxt ?? tn))); U.vxt = tn; const newRd = U.vft != null && F.t < U.vft - .3; U.vft = F.t;
    if (U.vx == null || newRd || Math.abs(tx - U.vx) > 160) U.vx = tx; else { const mx = 300 * vd; U.vx += Math.max(-mx, Math.min(mx, tx - U.vx)) } /* Jan 1 22:23 (Stanley: 移動還是很多瞬移): the drawn body never moves faster than 300 (about 5 m/s), so shoves, knockbacks and separations are seen travelling; a new round still cuts straight to the start */
    root.position.set(U.vx, 0, 0) } root.rotation.y = dir > 0 ? 0 : Math.PI; U.ox = other.x;
  /* dodge: a side step */
  let dz = 0, tw = 0; if (f.act === 'dodge') { const e = Math.sin(Math.min(1, f.el / .3) * Math.PI); dz = e * 9 * (f.dside || 1); tw = e * 1.05 * (f.dside || 1) } /* Jan 2 (Stanley: 閃是不是該用側身而不是左右平移): a dodge turns the body sideways (hanmi), with only a small step */
  root.position.z = dz * (dir > 0 ? 1 : -1); root.rotation.y += tw;
  const walk = f.mv ? time * 10 : 0, bob = f.mv ? Math.abs(Math.sin(walk)) * 1.6 : Math.sin(time * (f.breath ? 6 : 2.2)) * (f.breath ? .9 : .35);
  { const ld = Math.min(.1, Math.max(0, time - (U.lgt ?? time))); U.lgt = time; U.lg = U.lg == null || P.lunge > U.lg ? P.lunge : U.lg + Math.max(-40 * ld, P.lunge - U.lg) } U.body.position.set(U.lg, -P.crouch * .6 + bob * .4 - 30 * kneelK, 0); /* the body comes back from a lunge over a moment */
  U.body.rotation.z = -(P.lean + (f.wt || 0) * 4) * Math.PI / 180;
  U.chest.position.y = 52 - P.crouch * .3;
  applyLook(root, f);
  { const now = time, fdt = Math.min(.1, Math.max(0, now - (U.ft ?? now))); U.ft = now; const sx = dir > 0 ? 1 : -1, bxw = root.position.x, FR = 13 + P.lunge * .9, BK = -9;
    if (!U.fw || Math.abs(U.fw[0] - (bxw + sx * FR)) > 90 || fdt === 0) { U.fw = [bxw + sx * FR, bxw + sx * BK]; U.fl = [0, 0]; U.px = bxw }
    const vel = (bxw - U.px) / Math.max(fdt, 1e-3) * sx; U.px = bxw; /* + toward him */
    const want = [bxw + sx * FR, bxw + sx * BK], err = [(want[0] - U.fw[0]) * sx, (want[1] - U.fw[1]) * sx], lead = vel > 8 ? 0 : vel < -8 ? 1 : (Math.abs(err[0]) > Math.abs(err[1]) ? 0 : 1), foll = 1 - lead;
    const spd = 170 + Math.abs(vel) * 1.6, slide = (i, lim) => { const e = err[i]; if (Math.abs(e) < .6) { U.fl[i] = Math.max(0, U.fl[i] - fdt * 20); return 0 } const mv = Math.sign(e) * Math.min(Math.abs(e), spd * fdt); U.fw[i] += sx * mv; U.fl[i] = Math.min(1, U.fl[i] + fdt * 18); return 1 };
    const stamp = P.lunge > 2 && P.str > .2; /* 踏み込み: the front foot comes down hard */
    const gapF = (U.fw[0] - U.fw[1]) * sx;
    if (lead === 0) { slide(0); if (Math.abs(err[0]) < 5 || gapF > 30) slide(1); else U.fl[1] = Math.max(0, U.fl[1] - fdt * 20) } /* front foot first, the back foot follows */
    else { slide(1); if (Math.abs(err[1]) < 5 || gapF < 14) slide(0); else U.fl[0] = Math.max(0, U.fl[0] - fdt * 20) } /* going back: the back foot leads */
    for (let i = 0; i < 2; i++) { const ft = U.feet[i]; ft.position.x = (U.fw[i] - bxw) * sx; ft.position.y = (i === 0 && stamp ? Math.max(0, 2.5 - P.lunge * .25) : U.fl[i] * .8); ft.rotation.z = i === 1 ? .18 + U.fl[1] * .1 : (stamp ? -.08 : 0) } /* the back heel stays up, as in kendo */
    const moving = U.fl[0] + U.fl[1]; U.dip = (U.dip || 0) + (moving - (U.dip || 0)) * Math.min(1, fdt * 7); U.body.position.y += -U.dip * .9; /* Jan 2 (from Stanley's recording: the head bobbed a few pixels up and down on every other frame while walking): the dip follows the steps smoothly */ /* Jan 2: the feet no longer nudge the body back and forth (a small shiver on every step) */ U.lv2 = (U.lv2 || 0) + (vel - (U.lv2 || 0)) * Math.min(1, fdt * 6); U.body.rotation.z -= Math.max(-.05, Math.min(.05, U.lv2 * .0004)); } /* weight dips on each slide and the body leans into the step */
  U.hak.scale.set(1, 1 - P.crouch * .012, 1 + (f.mv ? Math.abs(Math.sin(walk)) * .06 : 0)); U.folds.rotation.y = Math.sin(time * 2.3) * .04;
  /* falling down */
  if (down) { const t = Math.min(1, (F.kill ? F.kill.t : 1) / .6); root.rotation.z = 1.45 * eo(t); root.position.y = 11 * eo(t); U.body.rotation.z = .12 * eo(t) } else { root.rotation.z = 0; root.position.y = 0 } /* Jan 1: lies on the floor instead of folding through it */
  /* the hands on the hilt and the blade: eased toward the pose, so a guard or parry turns smoothly instead of jumping */
  const dt = Math.min(.1, Math.max(0, time - (U.lt ?? time))); U.lt = time;
  let th = P.h.slice(), td = P.d; if (kF !== 1 && P.str > 0 && TYPE && TYPE[f.act]) th[1] += (kF - 1) * (TYPE[f.act] === 'l' ? 12 : 52) * Math.min(1, P.str * 1.6);
  /* Jan 2 (Stanley: 切換第一人稱和側面的時候 手竟然會動 第一人稱手比較高): the hands no longer move for the first-person camera; every view shows the same pose (set D3.fpHands=1 for the old first-person hands) */
  if (D3.fpHands && !f.bo && U.fp && U.fp !== 'C' && !P.lunge && !(TYPE && TYPE[f.act]) && f.act !== 'parry') { th = [36, 74, 6]; const gap = Math.max(60, Math.abs(U.ox - f.x)); td = [gap - 36, 86 - 74, -6]; const n = Math.hypot(...td); td = td.map(v => v / n) } /* 完全第一人稱: hands low in the middle, the blade straight at his throat */
  else if (D3.fpHands && !f.bo && U.fp === 'C' && !P.lunge && !(TYPE && TYPE[f.act]) && f.act !== 'parry') { th = [40, 76, 11]; const gap = Math.max(60, Math.abs(U.ox - f.x)); td = [gap - 40, 88 - 76, -11]; const n = Math.hypot(...td); td = td.map(v => v / n) } else if (D3.fpHands && U.fp && !f.bo) { th = [th[0] + 20, th[1] + 4, th[2] + 6] } /* while cutting, your hands stay out in front of the eyes */ /* first person, at rest: hands low on your right, the tip rising toward his face, like the drawn version */
  if (!f.bo && !P.lunge && !(TYPE && TYPE[f.act]) && f.act !== 'parry' && U.ox != null && !(U.gmOn && winLow(F, f))) { const K2 = D3.spread == null ? 1.5 : D3.spread, Dw = Math.abs(U.ox - f.x) * K2, u = Math.max(0, Math.min(1, (125 - Dw) / 55)); if (u > 0) { th = [th[0] - 14 * u, th[1] + 9 * u, th[2] + 3 * u, ...th.slice(3)]; const d2 = [td[0] + (.42 - td[0]) * u, td[1] + (.9 - td[1]) * u, td[2] + (-.12 - td[2]) * u], n2 = Math.hypot(...d2); td = d2.map(v => v / n2) } const w = Math.max(0, Math.min(1, (200 - Dw) / 45)) * (1 - u); if (w > 0) { const d3 = [td[0], td[1], td[2] + .16 * w], n3 = Math.hypot(...d3); td = d3.map(v => v / n3) } U.still = u === 0 ? 1 : 0 } else U.still = 0; /* Jan 2 (Stanley: 90/105 still changed): where the tips would meet, each blade leans a little to its own left, so at rest they pass beside each other and nothing has to push them; the pose follows the distance alone */ /* Jan 2 (Stanley's recording: up close the blades stood straight up with the hilts floating between them): up close the hands come back toward the chest and the tip rises at an angle, the same in every view */
  const fast = U.gmOn && P.str > 0 && P.str < 1 ? 130 : P.lunge > .5 ? (U.gmOn ? 110 : 70) : 26, e = 1 - Math.exp(-dt * fast);
  if (!U.sh_h || dt === 0 || U.snap || f.bo) { U.sh_h = th; U.sh_d = td; U.snap = 0 } else if (f._gm && (f.act === 'parry' && f.pdir === 'up' ? (U.pup = time) : time - (U.pup || -9) < .22 && !f.act.startsWith('feint') && !P.wk)) { const inn = f.act === 'parry', q = s => 1 - Math.exp(-dt * s); U.sh_h = L3(U.sh_h, th, q(inn ? 21 : 34)); U.sh_d = L3(U.sh_d, td, q(inn ? 52 : 17)) } /* up into the high parry the blade turns first and the hands follow, and the other way round coming down, so the wrists never fold */ else { U.sh_h = L3(U.sh_h, th, e); U.sh_d = L3(U.sh_d, td, e) }
  U.hand = V(U.sh_h); U.bd = V(U.sh_d).normalize(); U.shY = 52 - P.crouch * .3 + 28;
  const wl = (f.wp && f.wp.len) || 1, wood = (typeof WOOD === 'function') ? WOOD() : true; U.BL = 60 * wl;
  { const key = wood ? woodKey(f) : swordKey(f); if (U.swKey !== key) { U.swKey = key; U.blade.clear(); U.blade.add(swordModel(key, wood).clone()) } U.blade.scale.set(1, wl, 1); U.blade.position.set(0, 0, 0) }
  U.sword.position.copy(U.hand); U.sword.quaternion.setFromUnitVectors(UP, U.bd);
  U.striking = f.bo ? !!f.bo.trail : P.lunge > 1 && (swing(f).k > 1); U.f = f;
  U.hit = f.flash || 0;
}
/* blades have a body: a blade that meets the other blade or the other fighter stops there, pushed off along the contact */
const Q = new THREE.Quaternion();
function segSeg(p1, d1, p2, d2) { /* closest points between segments p1+s*d1 and p2+t*d2, s,t in 0..1 */
  const r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  let s = den > 1e-6 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)) } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)) }
  const q1 = p1.clone().addScaledVector(d1, s), q2 = p2.clone().addScaledVector(d2, t); return { s, t, q1, q2, d: q1.distanceTo(q2) } }
function bladeW(g) { const U = g.userData; g.updateMatrixWorld(true); const h = U.sword.getWorldPosition(new THREE.Vector3()), d = UP.clone().applyQuaternion(U.sword.getWorldQuaternion(Q)); return { h: h.addScaledVector(d, 2), v: d.multiplyScalar(U.BL) } }
function setBladeW(g, dirW) { const U = g.userData, qi = U.body.getWorldQuaternion(new THREE.Quaternion()).invert(); U.bd = dirW.clone().applyQuaternion(qi).normalize(); U.sword.quaternion.setFromUnitVectors(UP, U.bd) }
let SIDE0 = 0; /* which side of the other blade ours was on last frame: a fast cut must not pass through between two frames */
function sideOf(B, O) { const n = B.v.clone().cross(O.v); if (n.lengthSq() < 1e-6) return 0; return Math.sign(n.dot(B.h.clone().sub(O.h))) }
function pushOff(g, other, R, isBlade) {
  if (isBlade) { const B0 = bladeW(g), O0 = bladeW(other), c0 = segSeg(B0.h, B0.v, O0.h, O0.v), sd = sideOf(B0, O0);
    if (SIDE0 && sd && sd !== SIDE0 && c0.d < 26 && c0.s > .05 && c0.t > .05) { /* crossed since last frame: swing back to the side it came from */
      for (let it = 0; it < 40; it++) { const B = bladeW(g), O = bladeW(other); if (sideOf(B, O) === SIDE0) break; const n = B.v.clone().cross(O.v).normalize().multiplyScalar(SIDE0); setBladeW(g, B.v.clone().normalize().addScaledVector(n, .08).normalize()) } }
    const B1 = bladeW(g), O1 = bladeW(other), s1 = sideOf(B1, O1); if (s1) SIDE0 = s1 }
  for (let it = 0; it < 24; it++) {
    const B = bladeW(g); let c;
    if (isBlade) { const O = bladeW(other); c = segSeg(B.h, B.v, O.h, O.v) }
    else { const o = other.position, U2 = other.userData; c = segSeg(B.h, B.v, new THREE.Vector3(o.x + U2.body.position.x * Math.cos(other.rotation.y), 30, o.z), new THREE.Vector3(0, 74, 0)) }
    if (c.d >= R || c.s < .05) return it > 0;
    const n = c.q1.clone().sub(c.q2); if (n.lengthSq() < 1e-6) n.set(0, 1, 0); n.normalize();
    const d = B.v.clone().normalize().addScaledVector(n, .09).normalize(); setBladeW(g, d);
  }
  return true }
function resolve(a, b) {
  if (D3.noResolve) return; /* the blade-physics test does its own contact */
  const A = a.userData, B = b.userData;
  if (A.still && B.still) { SIDE0 = 0; return } /* both at rest: the guard is already clear, nothing to push (and no memory of last frame's side) */
  /* the one cutting moves; a blade held still (guard, parry) stays where it is */
  const first = A.striking && !B.striking ? [a, b] : B.striking && !A.striking ? [b, a] : [a, b];
  for (const [g, o] of [first, [first[1], first[0]]]) { const clash = pushOff(g, o, 3.4, true); if (clash) g.userData.clash = 1; if (!(o.userData.f && o.userData.f.hp <= 0)) pushOff(g, o, 15, false) }
}
/* the blade of a beaten man: it leaves his hands and comes to rest flat on the floor beside him, never pointing at the sky; his hands go to his thighs, or open at his sides */
function gmFall(g, time) { const U = g.userData; if (!U.gmOn) { U.rest = null; return } const dt = Math.min(.1, Math.max(0, time - (U.ftm ?? time))); U.ftm = time; const on = U.dn || U.kn > 0; U.dk = on ? Math.min(1, (U.dk || 0) + dt / (U.kn > 0 ? .3 : .42)) : Math.max(0, (U.dk || 0) - dt / .15); if (U.kn === 1) U.dk = 1; if (!U.dk) { U.rest = null; return }
  const k = ei(U.dk), sx = Math.cos(g.rotation.y) >= 0 ? 1 : -1, kn = U.knl = on ? (U.kn > 0 ? 1 : 0) : U.knl; U.rest = { k, R: kn ? [[19, 50.5, 10.5], [-.2, .12, -1]] : [[-3, 52, 27], [.25, .9, .35]], L: kn ? [[19, 50.5, -10.5], [.2, -.12, -1]] : [[-2, 60, -28], [.2, .95, -.25]] };
  g.updateMatrixWorld(true); const bx = g.position.x + U.body.position.x * sx, P = kn ? new THREE.Vector3(bx + sx * 4, 1.9, g.position.z + sx * 31) : new THREE.Vector3(bx - sx * 34, 1.9, g.position.z + sx * 36), D = kn ? new THREE.Vector3(sx, 0, .1 * sx).normalize() : new THREE.Vector3(-sx * .8, 0, sx * .6).normalize(), q = U.body.getWorldQuaternion(new THREE.Quaternion()).invert(); U.body.worldToLocal(P); D.applyQuaternion(q);
  const at = U.hand.clone().lerp(P, k), d = U.bd.clone().lerp(D, Math.min(1, k * 1.3)).normalize(); U.sword.position.copy(at); U.sword.quaternion.setFromUnitVectors(UP, d) }
function finish(g, time) {
  const U = g.userData, hand = U.hand, bd = U.bd;
  for (const [i, a] of U.arms.entries()) {
    const S = new THREE.Vector3(0, U.shY, a.z * .9).applyAxisAngle(new THREE.Vector3(0, 0, 1), U.body.rotation.z);
    ik(S, hand.clone().addScaledVector(bd, i ? -15.5 : -5.5), a, 14, 14, a.z); /* right arm to the hand under the guard, left arm to the hilt end */
  }
  g.updateMatrixWorld(true);
  const tip = new THREE.Vector3(0, U.BL + 1, 0); U.sword.localToWorld(tip); const base = new THREE.Vector3(0, 8, 0); U.sword.localToWorld(base);
  const tr = U.trail; if (U.striking) tr.push([tip.clone(), base.clone(), time]); while (tr.length && (time - tr[0][2] > .12 || tr.length > 14)) tr.shift(); if (!U.striking && tr.length) tr.shift();
}
function ik(S, T, a, l1, l2, side) {
  const d = T.clone().sub(S), L = Math.min(d.length(), l1 + l2 - .01), dn = d.clone().normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hgt = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let pole = new THREE.Vector3(-.3, -1, side > 0 ? .6 : -.6); pole.sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
  const E = S.clone().addScaledVector(dn, x).addScaledVector(pole, hgt), W = S.clone().addScaledVector(dn, L);
  seg(a.up, S, E); seg(a.lo, E, W); seg(a.gl, E.clone().lerp(W, .55), W.clone().addScaledVector(W.clone().sub(E).normalize(), -1)); /* the padded glove cuff over the end of the forearm */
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
  const [a, b] = F.f; /* the game hands the viewer over first */
  const K = D3.spread == null ? 1.5 : D3.spread, m0 = 320, UA = (a.id === 'A' ? A_ : B_).userData, UB = (a.id === 'A' ? B_ : A_).userData, ax = UA.vx != null ? UA.vx : m0 + (a.x + 20 - m0) * K + (UA.lx || 0), bx = UB.vx != null ? UB.vx : m0 + (b.x + 20 - m0) * K + (UB.lx || 0), /* the cameras follow the bodies as drawn */ dir = Math.sign(bx - ax) || 1, mid = (ax + bx) / 2, gap = Math.abs(bx - ax);
  let p, l, fov = 40;
  A_.visible = B_.visible = true; hideFirst(null);
  if (k === 'A' || k === 'B' || k === 'C') { hideFirst(a.id); const me = a.id === 'A' ? A_ : B_, lu = me.userData.body.position.x, st = a.mv ? Math.sin(time * 10) : 0;
    const bk = (D3.fpBack || 0) + Math.max(0, 112 - gap) * .6 /* Jan 1: up close the eye steps back instead of ending up inside him */; if (k === 'C') { p = [ax + dir * (2 + lu * .9 - bk), 90 + Math.abs(st) * 1.6 + bk * .3, -dir * 6 + st * .8]; l = [bx, 74, dir * 2]; fov = D3.fpFov ? D3.fpFov - 2 : 38 } /* 偏重心: a little to one side, your hands in view */
    else { p = [ax + dir * (2 + lu * .9 - bk), (D3.fpH || 97) + Math.abs(st) * 1.4 + bk * .3, st * .5 + (D3.fpZ ?? 9)]; l = [bx, (D3.fpLH || 80) - bk * .4, (D3.fpZ ?? 9) * .4]; /* the eyes sit a little to one side of the blade, so it doesn't split his face */ fov = D3.fpFov || 40 } { const kf = gmK(a.id === 'A' ? B_ : A_), D = Math.max(20, Math.hypot(l[0] - p[0], l[2] - p[2])), hf = (fov / 2 - 1.5) * Math.PI / 180, need = k => p[1] + D * Math.tan(Math.atan((106 * k - p[1]) / D) - hf), tallUp = Math.max(0, need(kf) - l[1]); l[1] += tallUp } } /* Jan 2: eye height and look height can be tuned by the calibration page */ /* D3.fpFov / D3.fpBack: a page can pull the eye back and widen the view */ /* 完全第一人稱: straight ahead from the eyes */ /* at the eyes: a narrower view makes him bigger, your steps bob the view, a cut carries you forward */
  else if (k === 'T') { p = [ax - dir * 80, 158, -34]; l = [ax + dir * (gap * .6 + 20), 58, 8]; fov = 56 } /* behind your shoulder, a little to the side, so he stays in view */
  else if (k === 'S') { const dr = Math.sin(time * .23) * 30; p = [ax - dir * 110, 175 + Math.sin(time * .31) * 10, 120 + dr]; l = [mid + dir * 20, 55, 0]; fov = 50 }
  else if (k === 'G') { p = [mid, 300, 420]; l = [mid, 40, 0]; fov = 42 }
  else { const z = Math.max(230, gap * 1.15 + 170) * (D3.sideMul || 1); p = [mid - dir * z * (D3.sideAng || 0), 95, z]; l = [mid, 62, 0]; fov = 38 } /* E: from the side */
  const sm = 'ABC'.includes(k) ? .5 : .12;
  if (CS.x == null || CS.k !== k) { Object.assign(CS, { x: p[0], y: p[1], z: p[2], lx: l[0], ly: l[1], lz: l[2], k }) }
  CS.x = lerp(CS.x, p[0], sm); CS.y = lerp(CS.y, p[1], sm); CS.z = lerp(CS.z, p[2], sm); CS.lx = lerp(CS.lx, l[0], sm); CS.ly = lerp(CS.ly, l[1], sm); CS.lz = lerp(CS.lz, l[2], sm);
  let sx = 0, sy = 0; try { if (shake > .3) { sx = (Math.random() - .5) * shake * .6; sy = (Math.random() - .5) * shake * .6 } } catch (e) { }
  cam.position.set(CS.x + sx, CS.y + sy, CS.z); cam.fov = fov; cam.lookAt(CS.lx, CS.ly, CS.lz);
}
function hideFirst(id) { for (const g of [A_, B_]) { const U = g.userData, me = U.id === id; U.arms.forEach(a => { a.up.visible = a.lo.visible = a.gl.visible = !me }); /* your own arms would fill the view: only the gloves and the blade show */ U.chest.visible = !me; U.hak.visible = !me; U.folds.visible = !me; U.feet.forEach(f => f.visible = !me) } }

let A_, B_, SUN, HEMI;
function init() {
  cvs = document.createElement('canvas');
  try { R = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, alpha: false, preserveDrawingBuffer: true }) } catch (e) { return }
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x120d0a); scene.fog = new THREE.Fog(0x1a1410, 500, 1500);
  cam = new THREE.PerspectiveCamera(40, 1, 2, 5000);
  HEMI = new THREE.HemisphereLight(0xfff0dc, 0x3a2a1c, 1.05); scene.add(HEMI);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); rim.position.set(-200, 260, -420); scene.add(rim); /* cool light from behind: the outlines of the fighters stand out */
  SUN = new THREE.DirectionalLight(0xfff0d8, 2.3); SUN.position.set(150, 420, 260); SUN.castShadow = true; SUN.shadow.mapSize.set(1024, 1024); const sc = SUN.shadow.camera; sc.left = -300; sc.right = 300; sc.top = 300; sc.bottom = -300; sc.near = 50; sc.far = 1200; SUN.shadow.bias = -.0008; scene.add(SUN, SUN.target);
  buildDojo();
  A_ = fighter('A'); B_ = fighter('B'); scene.add(A_, B_);
  TRG = new THREE.BufferGeometry(); TRM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }); scene.add(new THREE.Mesh(TRG, TRM));
  D3.ok = true;
}

/* test hook (Jan 2, Stanley: 畫面沒砍到 判斷算砍到): how close the drawn blade of `a` comes to the drawn body of `b`, per part. Only runs when D3.probeOn is set. */
function probeHit(a, b) { a.updateMatrixWorld(true); b.updateMatrixWorld(true); const P = bladeW(a), h = P.h.clone(), t = P.h.clone().add(P.v), U = b.userData, V = new THREE.Vector3(), seg = h.clone().sub(t), L2 = seg.lengthSq();
  const dseg = q => { const u = Math.max(0, Math.min(1, q.clone().sub(t).dot(seg) / L2)); return q.distanceTo(t.clone().addScaledVector(seg, u)) };
  const skip = new Set(), vis = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true };
  [U.sword, U.hand, ...(U.arms || []).flatMap(x => [x.up, x.lo, x.gl, x.h, x.hand])].forEach(o => o && o.traverse && o.traverse(c => skip.add(c)));
  const pts = [], out = { head: 1e9, torso: 1e9, legs: 1e9 };
  b.traverse(m => { if (!m.isMesh || skip.has(m) || !vis(m) || !m.geometry || !m.geometry.attributes.position) return; if (m.material && m.material.transparent && m.material.opacity < .5) return; const pa = m.geometry.attributes.position, st = Math.max(1, Math.floor(pa.count / 500));
    for (let i = 0; i < pa.count; i += st) { V.fromBufferAttribute(pa, i); if (m.isSkinnedMesh && m.applyBoneTransform) m.applyBoneTransform(i, V); V.applyMatrix4(m.matrixWorld); if (V.y - b.position.y < 200) pts.push(V.y, dseg(V)) } });
  let top = -1e9; for (let i = 0; i < pts.length; i += 2) if (pts[i] > top) top = pts[i]; const H = top - b.position.y, hy = b.position.y + .84 * H, cy = b.position.y + .5 * H;
  for (let i = 0; i < pts.length; i += 2) { const y = pts[i], part = y >= hy ? 'head' : y >= cy ? 'torso' : 'legs'; if (pts[i + 1] < out[part]) out[part] = pts[i + 1] }
  const rc = new THREE.Raycaster(t.clone(), seg.clone().normalize(), 0, Math.sqrt(L2)), hit = rc.intersectObject(b, true).filter(x => !skip.has(x.object) && vis(x.object));
  return { tip: [t.x, t.y, t.z].map(v => +v.toFixed(1)), hilt: [h.x, h.y, h.z].map(v => +v.toFixed(1)), H: +H.toFixed(0), head: +out.head.toFixed(1), torso: +out.torso.toFixed(1), legs: +out.legs.toFixed(1), cross: hit.length ? [...new Set(hit.map(x => x.point.y < cy ? 'legs' : x.point.y >= hy ? 'head' : 'torso'))] : [], bx: +b.position.x.toFixed(1), ax: +a.position.x.toFixed(1), model: !!U.gmOn }
}
D3.probe = () => ({ A: probeHit(A_, B_), B: probeHit(B_, A_) });

/* ---------- Jan 2 (Stanley: 強迫戰鬥, 我最喜歡用墨; 英雄們的場地可以不同畫面): the closing ring's edge, drawn by a swappable style.
   Every style gets the same facts each frame: st = { on, lo, hi (game x of the two edges), k (0→1 how far it has closed), wlo, whi (world x) }.
   A place picks its style with D3.edgeFor[placeKey] = 'ink' | a style added later (tide, rockfall, fog, leaves, candles, bamboo, lanterns).
   A style is { init(scene) → state, update(state, st, cam, view), splash(state, worldX) }. Only 'ink' exists now; every place uses it. */
D3.EDGE = D3.EDGE || {};
D3.edgeFor = D3.edgeFor || {};
D3.EDGE.ink = {
  init(scene) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const wob = []; for (let j = 0; j <= 128; j += 4) wob.push(Math.sin(j * .19) * 6 + Math.sin(j * .53 + 1) * 3 + (rnd() - .5) * 5);
    const edge = off => { x.beginPath(); x.moveTo(0, 0); wob.forEach((w, n) => x.lineTo(470 + w + off, n * 4)); x.lineTo(0, 128); x.closePath(); x.fill() };
    for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(10,9,14,${.24})`; edge(-k * 5) } /* soaked in the middle, feathered at the rim */
    for (let n = 0; n < 60; n++) { x.fillStyle = `rgba(10,9,14,${.25 + rnd() * .4})`; x.beginPath(); x.arc(440 + rnd() * 50, rnd() * 128, 1 + rnd() * 4, 0, 7); x.fill() } /* a few drops past the rim */ const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, 3);
    const mk = flip => { const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; if (flip) m.rotation.z = Math.PI; m.position.y = .6; m.renderOrder = 1; m.visible = false; scene.add(m); return m };
    const hz = flip => { const c2 = document.createElement('canvas'); c2.width = 4; c2.height = 64; const g = c2.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(10,9,14,.55)'); gr.addColorStop(1, 'rgba(10,9,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); const t2 = new THREE.CanvasTexture(c2); const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 26), new THREE.MeshBasicMaterial({ map: t2, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.y = 13; m.visible = false; scene.add(m); return m };
    return { L: mk(0), Rr: mk(1), hL: hz(0), hR: hz(1), dots: [] } },
  update(S, st) { const on = st.on; for (const m of [S.L, S.Rr, S.hL, S.hR]) m.visible = on; if (!on) return;
    S.L.position.x = st.wlo - 450 + 450 * (62 / 512) + 4; S.Rr.position.x = st.whi + 450 - 450 * (62 / 512) - 4; S.hL.position.x = st.wlo; S.hR.position.x = st.whi; /* the ragged edge sits on the real edge (±6) */
    for (const d of S.dots) { d.life -= 1 / 60; d.m.material.opacity = Math.max(0, d.life * 1.6); d.m.scale.setScalar(1 + (1 - d.life) * 1.4); d.m.visible = d.life > 0 } },
  splash(S, wx, scene) { for (let i = 0; i < 5; i++) { let d = S.dots.find(z => z.life <= 0); if (!d) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10), new THREE.MeshBasicMaterial({ color: 0x0a090e, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .9; scene.add(m); d = { m, life: 0 }; S.dots.push(d) } d.life = .6 + Math.random() * .3; d.m.position.set(wx + (Math.random() - .5) * 16, .9 + i * .01, (Math.random() - .5) * 26); d.m.scale.setScalar(1); d.m.geometry.dispose(); d.m.geometry = new THREE.CircleGeometry(2 + Math.random() * 4, 10) } }
};
let EDGE_S = null, EDGE_K = '', EDGE_FX = new WeakSet(), EDGE_T = {}; D3._edgeS = () => EDGE_S; D3._edge = () => EDGE_S && { L: [EDGE_S.L.visible, EDGE_S.L.position.x, EDGE_S.L.position.y, EDGE_S.L.parent && EDGE_S.L.parent.type], R: [EDGE_S.Rr.visible, EDGE_S.Rr.position.x] };
function edgeDraw(F, k) { const sty = D3.EDGE[D3.edgeFor[backKey || 'dojo'] || 'ink'] || D3.EDGE.ink; if (!EDGE_S || EDGE_K !== sty) { if (EDGE_S && EDGE_S.dispose) EDGE_S.dispose(); EDGE_S = sty.init(scene); EDGE_K = sty }
  const K = D3.spread == null ? 1.5 : D3.spread, m0 = 320, wx = gx => m0 + (gx + 20 - m0) * K, on = !!(F.shK > 0 && F.lo != null), st = { on, lo: F.lo, hi: F.hi, k: F.shK || 0, wlo: wx(F.lo ?? 20) - 14, whi: wx(F.hi ?? 580) + 14 };
  sty.update(EDGE_S, st); for (const e of F.fx || []) if (e.ink && !EDGE_FX.has(e)) { EDGE_FX.add(e); const kx = Math.round(e.x / 8), tn = performance.now(); if (tn - (EDGE_T[kx] || -1e9) > 500) { EDGE_T[kx] = tn; sty.splash(EDGE_S, wx(e.x), scene) } }
  /* the screen edge seeps ink when the one you play is near the edge */
  let v = document.getElementById('inkv'); if (!v && D3.canvas && D3.canvas.parentNode) { v = document.createElement('div'); v.id = 'inkv'; v.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(8,7,11,.75) 100%)'; D3.canvas.parentNode.appendChild(v) }
  if (v) { const me = F.f.find(f => f.id === 'A') || F.f[0], dd = on ? Math.min(me.x - F.lo, F.hi - me.x) : 99; v.style.opacity = on ? Math.max(0, Math.min(.9, (26 - dd) / 22)).toFixed(2) : 0 } }

/* Jan 2 (Stanley: 跪下的臉好畸形 / 畢竟這是我 我在意): whoever is speaking gets a portrait shot — camera at his eye height, a long lens, 12° off his front, head and shoulders, face in the upper third; never looking down on him */
function talkCam(g) { const U = g.userData; g.updateMatrixWorld(true); const hp = U.head.getWorldPosition(new THREE.Vector3()); hp.y += 8; const fy = g.rotation.y, a = fy + (g.userData.id === 'A' ? -.21 : .21), dx = Math.cos(a), dz = -Math.sin(a), R0 = 92;
  cam.position.set(hp.x + dx * R0, hp.y + 1, hp.z + dz * R0); cam.up.set(0, 1, 0); cam.lookAt(hp.x, hp.y - 9, hp.z); cam.fov = 24 }
/* Jan 2 (Stanley: 因為總有輸的時候): once a bout is decided and the one you face is down, the first-person eye sinks smoothly to between his chest and eyes, so a kneeling man is never looked down on */
let CROUCH = 0; function crouchCam(F, k) { D3._crMe = null; const on = k === 'A' && F.over && F.over !== 'T' && F.over !== 'D'; CROUCH += ((on ? 1 : 0) - CROUCH) * .06; if (CROUCH < .01) return; const foe = F.f[0].id === 'A' ? B_ : A_, me = foe === B_ ? A_ : B_; if (F.over !== (me === A_ ? 'A' : 'B')) return; if (CROUCH > .04) D3._crMe = me; /* Jan 2 (Stanley: 太擋住畫面): your own arms, sleeves and blade go away while you talk */ const hp = foe.userData.head.getWorldPosition(new THREE.Vector3()); const ty = Math.max(hp.y - 4, 30); cam.position.y += (ty - cam.position.y) * CROUCH; cam.lookAt(hp.x, hp.y + 2 - 6 * (1 - CROUCH), hp.z) }

/* Jan 2 (Stanley's screenshot: you are 赤 but your look wears blue): a thin ring on the floor under each fighter in his side's colour, so 赤 and 蒼 read at a glance whatever they wear */
/* one turn of a brush: starts full, runs dry, the ends do not quite meet */
function inkRing(q) { const P = [], C = [], I = [], n = 120, R = 22, w = (t, f) => .5 + .5 * Math.sin(t * f + q * 2.1); for (let i = 0; i <= n; i++) { const t = i / n, a = (t * .955 + .07 + q * .31) * Math.PI * 2, wd = (1.35 - .55 * t) * (.8 + .3 * w(t, 23)) * Math.min(1, t * 14 + .25) * Math.min(1, (1 - t) * 9 + .1), r = R + .35 * Math.sin(t * 9 + q), al = (1 - .22 * t) * (.78 + .22 * w(t, 61)); [[-1, 0], [-.55, al], [.55, al * (t > .6 ? .55 + .45 * w(t, 97) : 1)], [1, 0]].forEach(([k, o]) => { const rr = r + k * wd * 1.25; P.push(Math.cos(a) * rr, Math.sin(a) * rr, 0); C.push(1, 1, 1, o) }); if (i < n) for (let k = 0; k < 3; k++) { const j = i * 4 + k; I.push(j, j + 1, j + 4, j + 1, j + 5, j + 4) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g }
let TRING = null; function teamRings(F) { if (!TRING) { TRING = [0xa8392c, 0x2c5c94].map((c, q) => { const m = new THREE.Mesh(inkRing(q), new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; scene.add(m); return m }) }
  const off = (G && (G.cine || G.mode === 'home')) || (F && F.over) || (PL && PL.st); [A_, B_].forEach((g, i) => { const r = TRING[i]; r.visible = !off && g.visible !== false; if (!r.visible) return; const U = g.userData, bx = U.body ? U.body.position.x : 0; r.position.set(g.position.x + bx * Math.cos(g.rotation.y), 1.2, g.position.z - bx * Math.sin(g.rotation.y)) }) }
D3.render = (F, time, k, W, w, h, X) => {
  if (!D3.ok) return false;
  if (PL && PL.st && !D3.inStory) { D3.inStory = 1; try { PL.drawStory(D3, time, X, scene) } catch (e) { console.warn('story', e); PL.story(null) } D3.inStory = 0; if (D3.canvas) return true } /* the page is telling the story: its scene is drawn instead of the fight */
  ({ swing, TYPE, ACT, WOOD, heroNow, G, STAGES, shake } = X); mySword = window.mySword;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (w !== W0 || h !== H0) { W0 = w; H0 = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h }
  setPlace();
  const fa = F.f[0].id === 'B' ? F.f[1] : F.f[0], fb = fa === F.f[0] ? F.f[1] : F.f[0];
  const FPK = k === 'A' || k === 'B' || k === 'C'; A_.userData.fp = FPK && F.f[0].id === 'A' ? k : 0; B_.userData.fp = FPK && F.f[0].id === 'B' ? k : 0;
  place(A_, fa, F, time, fb); place(B_, fb, F, time, fa); resolve(A_, B_); gmFall(A_, time); gmFall(B_, time); finish(A_, time); finish(B_, time);
  { const B = bladeW(A_), O = bladeW(B_), c = segSeg(B.h, B.v, O.h, O.v), sd = sideOf(B, O); D3.cross = D3.cross || { n: 0, f: 0, last: 0 }; D3.cross.f++; if (D3.cross.last && sd && sd !== D3.cross.last && c.d < 4 && c.s > .05 && c.t > .05) D3.cross.n++; if (sd) D3.cross.last = sd } /* test counter: blades that crossed through each other */
  const mid = (F.f[0].x + F.f[1].x) / 2 + 20; SUN.position.set(mid + 150, 420, 260); SUN.target.position.set(mid, 0, 0);
  aim(k, F, time, W); if (D3.roadOn) roadFrame(F, time, k); if (G && G.talkCam) talkCam(G.talkCam === 'A' ? A_ : B_); else try { crouchCam(F, k) } catch (e) { } if (D3.orbit) D3.orbit(cam, A_, B_); gmDraw(A_, time); gmDraw(B_, time); if (D3.roadOn) roadGm(time, F); if (D3._crMe) D3._crMe.visible = false; try { teamRings(F) } catch (e) { D3.ringErr = e.message } if (D3._crMe) D3._crMe.visible = false; if (PL) PL.tick(time, cam); cam.updateProjectionMatrix(); R.toneMappingExposure = 'ABC'.includes(k) && !backKey && !(PL && PL.key) ? .82 : 1.05; /* first person in the dojo: dimmer, like the drawn version */
  trails([A_, B_]);
  try { edgeDraw(F, k) } catch (e) { D3.edgeErr = e.message }
  if (D3.probeOn) { try { (D3.probes || (D3.probes = [])).push({ ft: +F.t.toFixed(3), A: { act: F.f[0].act, ph: F.f[0].phase || '', el: +(F.f[0].el || 0).toFixed(3), x: +F.f[0].x.toFixed(1) }, B: { act: F.f[1].act, x: +F.f[1].x.toFixed(1) }, p: probeHit(A_, B_) }) } catch (e) { D3.probeErr = e.message } }
  if (D3.trace) { const wx = o => o.position.x + o.userData.body.position.x * Math.cos(o.rotation.y); D3.trace.push({ t: time, a: +wx(A_).toFixed(2), b: +wx(B_).toFixed(2), az: +A_.position.z.toFixed(2), ea: +(F.f[0].id === 'A' ? F.f[0] : F.f[1]).x.toFixed(2), eb: +(F.f[0].id === 'A' ? F.f[1] : F.f[0]).x.toFixed(2), actA: (F.f[0].id === 'A' ? F.f[0] : F.f[1]).act, actB: (F.f[0].id === 'A' ? F.f[1] : F.f[0]).act, ft: +F.t.toFixed(3), cx: +cam.position.x.toFixed(1), ...(() => { const P = bladeW(A_), O = bladeW(B_); return { ta: +(P.h.x + P.v.x).toFixed(1), tb: +(O.h.x + O.v.x).toFixed(1), tya: +(P.h.y + P.v.y).toFixed(1), hya: +P.h.y.toFixed(1), bxa: +(A_.position.x).toFixed(1), bxb: +(B_.position.x).toFixed(2), byb: +(B_.userData.body.position.y).toFixed(2), pxb: fb.px, al: window.__alpha } })() }); if (D3.trace.length > 20000) D3.trace.shift() } /* test hook: where each body was drawn, frame by frame */
  { for (const o of (D3._occ || [])) o.visible = true; D3._occ = []; const tgt = k === 'B' || /蒼|2$/.test(String(G && G.camSide || '')) ? A_ : B_; const hp = tgt.position.clone(); hp.y = 80; const dv = hp.clone().sub(cam.position), dist = dv.length();
    if (dist > 1) { const rc = new THREE.Raycaster(cam.position, dv.normalize(), 1, dist - 20), obs = []; if (ROOM) obs.push(ROOM); if (PROPS) obs.push(PROPS); for (const h of rc.intersectObjects(obs, true)) { const o = h.object; if (o.geometry && o.geometry.type !== 'PlaneGeometry' && o.visible && h.point.y > 4) { o.visible = false; D3._occ.push(o) } } } } /* Jan 2: a pillar or post between the camera and the fighter is not drawn for that frame */
  R.render(scene, cam); D3.canvas = cvs; return true;
};
D3.foePos = (viewer) => { const o = (viewer === 'B' ? A_ : B_), x = o.position.x + o.userData.body.position.x * Math.cos(o.rotation.y), z = o.position.z, a = D3.project(x, 0, z), b = D3.project(x, 95, z); if (a[2] > 1 || b[2] > 1) return null; return { cx: a[0], fy: a[1], s: Math.max(.2, (a[1] - b[1]) / 86) } };
D3.story = (k, e) => PL ? PL.story(k, e) : false; /* places.js: k gate|dawn|dojo|isle, e the element to draw in; null ends it */
D3.project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W0, (1 - v.y) / 2 * H0, v.z] };
init();

/* ---------- 筆劍：行道 (added by pen-blade-road/build.py; not part of the dojo's file):
   the road's own places in the same 3D scene, the people waiting their turn, and road clothes for the swordsmen on the road ---------- */
let ROADG = null, ROADK = '', RDX = [], RDTH = null;
D3.roadOn = false;
function roadPlace() {
  ROOM.visible = false; BACKDROP.visible = false; HAZE.visible = false; if (PROPS) PROPS.visible = false; if (setPlace.ground) setPlace.ground.visible = false; if (MIDS) { scene.remove(MIDS); MIDS = null }
  backKey = '~road'; if (ROADG) ROADG.visible = true; if (ROADG && ROADG.userData.sky) { scene.background.set(ROADG.userData.sky); scene.fog.color.set(ROADG.userData.fog); scene.fog.near = ROADG.userData.fn; scene.fog.far = ROADG.userData.ff }
}
/* build one place from the road's own map: its ground picture, bamboo and rocks, in road units (the group is turned and scaled onto the fight line each frame) */
D3.roadBuild = (key, S) => {
  if (!D3.ok || ROADK === key) return; ROADK = key;
  if (ROADG) { scene.remove(ROADG); ROADG.traverse(o => { if (o.geometry) o.geometry.dispose() }) }
  ROADG = new THREE.Group(); ROADG.userData = { sky: S.sky, fog: S.fog, fn: S.fogNear || 420, ff: S.fogFar || 1700 }; scene.add(ROADG);
  const P = S.pad || 0, t = new THREE.CanvasTexture(S.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(S.w + 2 * P, S.h + 2 * P), toon(0xffffff, { map: t })); g.rotation.x = -Math.PI / 2; g.position.set(S.w / 2, 0, S.h / 2); g.receiveShadow = true; ROADG.add(g);
  const far = new THREE.Mesh(new THREE.CircleGeometry(4000, 40), toon(S.ground || 0x2a3a26)); far.rotation.x = -Math.PI / 2; far.position.set(S.w / 2, -.6, S.h / 2); ROADG.add(far);
  if (S.sea) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 6000), toon(0x2d4f6c, { transparent: true, opacity: .92 })); sea.rotation.x = -Math.PI / 2; sea.position.set(S.sea + 2000, .4, S.h / 2); ROADG.add(sea) }
  const bam = S.obst.filter(o => o.k === 'bamboo'), rocks = S.obst.filter(o => o.k !== 'bamboo');
  if (bam.length) { /* three stalks per clump, one draw call for all of them; a dark crown of leaves on top */
    const n = bam.length * 3, st = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.9, 1, 5), toon(0x6f9452), n), cr = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), toon(0x35522c), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let i = 0; for (const o of bam) for (let j = 0; j < 3; j++) { const h = 200 + o.r * 9 + ((i * 37) % 60), x = o.x + (j - 1) * o.r * .6, z = o.y + ((j * 7 + i) % 5 - 2) * 1.5; e.set(((i * 13) % 7 - 3) * .012, 0, ((i * 29) % 7 - 3) * .012); q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(1 + o.r * .04, h, 1 + o.r * .04)); st.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, h * .86, z), q, new THREE.Vector3(18, h * .32, 18)); cr.setMatrixAt(i, m); i++ }
    ROADG.add(st, cr) } /* no shadows from the bamboo: hundreds of stalks in the shadow pass cost more than they show */
  for (const o of rocks) { const r = M(new THREE.DodecahedronGeometry(o.r, 0), toon(0x8a8478), 1.04); r.scale.set(1.3, .8, 1); r.position.set(o.x, o.r * .45, o.y); r.rotation.y = o.x; ROADG.add(r) }
  backKey = ''; /* the next frame puts the road in place of the dojo */
};
/* where the road sits: P0 (the player's spot in road units) at 1D position Aref, the fight line pointing at angle th */
const roadT = { p: [0, 0], th: 0, a: 150 };
D3.roadXf = (px, py, th, aref) => { roadT.p = [px, py]; roadT.th = th; roadT.a = aref };
D3.road3 = (x, y) => { const K = D3.spread == null ? 1.5 : D3.spread, X0 = 320 + (roadT.a + 20 - 320) * K, c = Math.cos(roadT.th), s = Math.sin(roadT.th), dx = x - roadT.p[0], dy = y - roadT.p[1]; return [X0 + K * (dx * c + dy * s), K * (-dx * s + dy * c)] };
function roadFrame(F, time, k) {
  if (!ROADG) return; const K = D3.spread == null ? 1.5 : D3.spread;
  /* turn the ground gently when the fight line changes (a new man steps up) */
  if (RDTH == null || Math.abs(Math.atan2(Math.sin(roadT.th - RDTH), Math.cos(roadT.th - RDTH))) > 1.2) RDTH = roadT.th; else RDTH += Math.atan2(Math.sin(roadT.th - RDTH), Math.cos(roadT.th - RDTH)) * .18;
  const th = RDTH, c = Math.cos(th), s = Math.sin(th), X0 = 320 + (roadT.a + 20 - 320) * K, [px, py] = roadT.p;
  ROADG.rotation.y = th; ROADG.scale.setScalar(K); ROADG.position.set(X0 - K * (px * c + py * s), 0, -K * (-px * s + py * c));
  if (D3.roadHideB) B_.visible = false;
}
/* the swordsmen waiting their turn: each drawn with the same body and motion as the one in front, standing where the road puts him */
D3.roadOthers = []; D3._rdx = RDX; D3._B = () => B_; D3._roadG = () => ROADG;
function roadGm(time, F) {
  const L = D3.roadOthers || [];
  while (RDX.length < L.length) { const g = fighter('B'); g.userData.rdx = 1; scene.add(g); RDX.push(g) }
  RDX.forEach((g, i) => { const o = L[i]; g.visible = !!o; if (!o) return;
    const [X3, Z3] = D3.road3(o.x, o.y), K = D3.spread == null ? 1.5 : D3.spread, f = o.f, me = o.me;
    f.x = (X3 - 320) / K + 300; me.x = roadT.a; const FF = { t: F.t, over: null, kill: null, f: [me, f] };
    try { place(g, f, FF, time, me); finish(g, time) } catch (e) { }
    const Xp = 320 + (roadT.a + 20 - 320) * K; g.position.set(X3, g.position.y, Z3); g.rotation.y = Math.atan2(Z3, Xp - X3);
    g.updateMatrixWorld(true); gmDraw(g, time) });
}
/* road clothes: a straw hat and a worn, dusty robe over the same body */
function roadDress(i, g) {
  try { if (i.mesh && !i.mesh.userData.rd) { i.mesh.userData.rd = 1; i.mesh.material = i.mesh.material.clone(); i.mesh.material.color.set(0xa99b82) } } catch (e) { }
  const U = g.userData; if (U.hat) return;
  const hat = new THREE.Group(), straw = toon(0xb99a5e), band = toon(0x3a2a1c);
  const cone = M(new THREE.ConeGeometry(17, 9, 18, 1, true), straw, 1.04); cone.material = cone.material.clone(); cone.material.side = THREE.DoubleSide; cone.position.y = 4.5; hat.add(cone);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(16.6, .6, 4, 24), band); rim.rotation.x = Math.PI / 2; hat.add(rim);
  hat.position.set(0, 14.5, 0); hat.rotation.z = -.08; U.head.add(hat); U.hat = hat;
}
