/* 三視圖人物 (Jan 2): a fighter built from his turnaround sheet, skinned, driven by the dojo's own poses.
   Frame: +x toward the foe, y up, +z his right. Parts ride on d3.js's fighter groups; the old shapes go to layer 1 (not drawn) while this is on. */
import { HAND } from './hand.js?v=82c90edc';
import { makeMen } from './men.js?v=be842cb2';
export function makeGM(THREE, d, tex) {
  const raw = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer };
  const pq = new Int16Array(raw(d.pos)), pos = new Float32Array(pq.length); for (let i = 0; i < pq.length; i++) pos[i] = pq[i] / 100;
  const at = (A, n, norm) => new THREE.BufferAttribute(A, n, norm), base = { position: at(pos, 3), normal: at(new Int8Array(raw(d.nor)), 3, true), uv: at(new Uint16Array(raw(d.uv)), 2, true), skinIndex: at(new Uint8Array(raw(d.j)), 4), skinWeight: at(new Uint8Array(raw(d.w)), 4, true) };
  const geo = idx => { const g = new THREE.BufferGeometry(); for (const k in base) g.setAttribute(k, base[k]); g.setIndex(at(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 55, 0), 90); return g };
  const solid = new Uint16Array(raw(d.solid)), cards = new Uint16Array(raw(d.cards)), all = new Uint16Array(solid.length + cards.length); all.set(solid); all.set(cards, solid.length);
  const J8 = new Uint8Array(raw(d.j)), W8 = new Uint8Array(raw(d.w)), arm = v => { let n = 0; for (const k of ['upR', 'loR', 'upL', 'loL']) for (let i = 0; i < 4; i++) if (J8[v * 4 + i] === d.bones[k] && W8[v * 4 + i] > 60) n = 1; return n }, part = (A, q) => { const o = []; for (let i = 0; i < A.length; i += 3) if (arm(A[i]) === q) o.push(A[i], A[i + 1], A[i + 2]); return new Uint16Array(o) };
  const G0 = geo(part(all, 0)), G1 = geo(part(solid, 0)), G2 = geo(part(all, 1)), G3 = geo(part(solid, 1)); /* body and arms apart: through his own eyes only the arms are drawn */
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4; tex.needsUpdate = true;
  const gr = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat); gr.minFilter = gr.magFilter = THREE.NearestFilter; gr.needsUpdate = true;
  const mat = new THREE.MeshToonMaterial({ map: tex, gradientMap: gr, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide });
  const ink = new THREE.MeshBasicMaterial({ map: tex, color: 0x080608, alphaTest: .5, side: THREE.BackSide });
  ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .34;') };
  /* the arm's outline steps back at the shoulder, so the sleeve runs into the jacket without a line between them (Jan 2) */
  const inkA = new THREE.MeshBasicMaterial({ map: tex, color: 0x080608, alphaTest: .5, side: THREE.BackSide });
  inkA.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .34; float shd = skinWeight.x > .5 && ' + `(abs(skinIndex.x - ${d.bones.upR}.) < .5 || abs(skinIndex.x - ${d.bones.upL}.) < .5)` + ' ? 1. - smoothstep(4., 11., position.x) : 0.;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 p2 = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 7. * shd, 1.); gl_Position.z = p2.z / p2.w * gl_Position.w; }') };
  const N = Object.keys(d.bones).length, V3 = THREE.Vector3, UP = new V3(0, 1, 0);

  /* real hands (Jan 2, Stanley: 手沒辦法改嗎): one sculpted grip, mirrored for the left; it turns with the forearm and stays closed on the hilt */
  const hp = new Int16Array(raw(HAND.pos)), hm = z => { const q = new Float32Array(hp.length); for (let i = 0; i < q.length; i++) q[i] = hp[i] / 1000 * (i % 3 === 2 ? z : 1); const nn = new Int8Array(raw(HAND.nor)), ix = new Uint16Array(raw(HAND.idx)); if (z < 0) { for (let i = 2; i < nn.length; i += 3) nn[i] = -nn[i]; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t } }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', at(q, 3)); h.setAttribute('normal', at(nn, 3, true)); h.setAttribute('color', at(new Uint8Array(raw(HAND.col)), 3, true)); h.setIndex(at(ix, 1)); return h };
  const HG = { R: hm(1), L: hm(-1) }, hmat = new THREE.MeshToonMaterial({ color: d.skin || 0xd8a47a, vertexColors: true, gradientMap: gr }), hink = new THREE.MeshBasicMaterial({ color: 0x080608, side: THREE.BackSide });
  hink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .2;') };

  function attach(g) { /* g: a d3.js fighter */
    const U = g.userData, B = [], inv = []; for (let i = 0; i < N; i++) { B.push(new THREE.Bone()); inv.push(new THREE.Matrix4()) }
    const b = k => B[d.bones[k]], piv = (k, x, y, z) => { b(k).position.set(x, y, z); inv[d.bones[k]].makeTranslation(-x, -y, -z) };
    for (const k of ['body', 'hemR', 'hemL', 'chest', 'head', 'sash', 'upR', 'loR', 'upL', 'loL']) U.body.add(b(k));
    piv('chest', 0, 56, 0); piv('head', -1, 88, 0); piv('sash', 11, 58, 0); piv('hemR', 0, 56, 0); piv('hemL', 0, 56, 0);
    inv[d.bones.loR].makeTranslation(-d.LU, 0, 0); inv[d.bones.loL].makeTranslation(-d.LU, 0, 0);
    for (const k of ['upR', 'loR', 'upL', 'loL']) b(k).matrixAutoUpdate = false;
    g.add(b('footR'), b('footL')); for (const s of 'RL') { piv('shin' + s, 0, 6, 0); b('foot' + s).add(b('shin' + s)) }
    const TY = (d.neck || 88) + 15; if (d.bones.tail !== undefined) { U.body.add(b('tail')); piv('tail', -8, TY, 0) }
    const sk = new THREE.Skeleton(B, inv), m = new THREE.SkinnedMesh(G0, mat), o = new THREE.SkinnedMesh(G1, ink), ma = new THREE.SkinnedMesh(G2, mat), oa = new THREE.SkinnedMesh(G3, inkA), I4 = new THREE.Matrix4();
    for (const q of [m, o, ma, oa]) { q.frustumCulled = false; q.bind(sk, I4); g.add(q) } m.castShadow = ma.castShadow = true;
    const HD = {}; for (const s of 'RL') { const h = HD[s] = new THREE.Group(); h.matrixAutoUpdate = false; const a = new THREE.Mesh(HG[s], hmat), k = new THREE.Mesh(HG[s], hink); a.castShadow = true; h.add(a, k); h.ax = new V3(); U.body.add(h) }
    const st = { tb: [0, 0], sw: { R: 0, L: 0 }, bw: 0, v: 0, next: null, ft: { R: { q: -1, l: [9, 6.5] }, L: { q: -1, l: [-13, -6.5] } }, on: null, t: 0, hx: 0, sv: 0, sx: 0, up: { R: new V3(0, 1, 0), L: new V3(0, 1, 0) } };
    let old = [], men = null;
    const show = (on, vis = true) => { st.fp = !vis; if (!on && men) men.visible = false; m.visible = o.visible = on && vis; ma.visible = oa.visible = HD.R.visible = HD.L.visible = on; if (st.on === on && st.look === U.look) return; if (st.on && on) old.forEach(q => q.layers.set(0)); st.on = on; st.look = U.look; /* a new look adds its own old-style parts: hide those too */
      if (on) { const sw = new Set(); U.sword.traverse(q => sw.add(q)); U.sword.children.forEach(c => { if (c.type === 'Group' && c !== U.blade) c.traverse(q => sw.delete(q)) }); old = []; for (const p of [U.body, ...U.feet]) p.traverse(q => { if (q.isMesh && !sw.has(q) && q.parent !== HD.R && q.parent !== HD.L && !q.userData.men) { old.push(q); q.layers.set(1) } }) }
      else old.forEach(q => q.layers.set(0)) };
    const X = new V3(), Yv = new V3(), Z = new V3();
    /* 正坐 (Jan 2): the skirt folds over the thighs, round the knees and down to the floor; the feet go under him. Worked out once per figure, then blended in by kn 0..1 */
    let KG = null, knL = 0; const FL = 30.3;
    function kneelGeo() { const n = pos.length / 3, to = pos.slice(), bn = d.bones, low = new Set([bn.body, bn.hemR, bn.hemL, bn.sash]), ft = new Set([bn.footR, bn.footL, bn.shinR, bn.shinL]); const tk = (w, pts) => { for (let i = 1; i < pts.length; i++) if (w <= pts[i][0]) { const [a, r0, y0] = pts[i - 1], [b2, r1, y1] = pts[i], q = (w - a) / (b2 - a), e = q * q * (3 - 2 * q) * .5 + q * .5; return [r0 + (r1 - r0) * e, y0 + (y1 - y0) * e] } return pts[pts.length - 1].slice(1) };
      const FR = [[0, 11, 56], [.16, 14, 48], [.5, 27, 45.5], [.66, 34, 42], [.8, 36.5, 34], [.9, 38, 31.2], [1, 41, 30.5]], BK = [[0, 11, 56], [.3, 17, 49], [.6, 21, 40], [.8, 22.5, 33], [.9, 24, 31], [1, 27, 30.5]], SD = [[0, 13.5, 56], [.25, 17, 49], [.5, 20.5, 44], [.74, 22.5, 35], [.88, 24, 31.2], [1, 27, 30.5]]; let yh = 56; for (let i = 0; i < n; i++) if (low.has(J8[i * 4]) || W8[i * 4] < 128) { const y = pos[i * 3 + 1]; if (!ft.has(J8[i * 4]) && y < yh) yh = y } yh = Math.max(4, yh);
      for (let i = 0; i < n; i++) { let big = 0; for (let q = 1; q < 4; q++) if (W8[i * 4 + q] > W8[i * 4 + big]) big = q; const j = J8[i * 4 + big], x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        if (ft.has(j)) { to[i * 3] = -6 + x * .15; to[i * 3 + 1] = FL + 3 + y * .1; to[i * 3 + 2] = z * .3; continue } if (!low.has(j) || y > 57) continue;
        const v = Math.max(0, Math.min(1, (57 - y) / (57 - yh))), xc = -.5, a = Math.atan2(z, x - xc), own = Math.hypot(x - xc, z), c = Math.cos(a), s = Math.sin(a), f = tk(v, FR), k = tk(v, BK), sd = tk(v, SD), A = c > 0 ? f : k, P = 3.2, r = Math.pow(Math.pow(Math.abs(c) / A[0], P) + Math.pow(Math.abs(s) / sd[0], P), -1 / P), w = Math.pow(Math.abs(c), 1.5), mx = Math.min(1, w * 1.5);
        let Y = A[1] * mx + sd[1] * (1 - mx), R2 = r + own * .05 - .6 + Math.sin(a * 18) * .5 * v; const nx = xc + R2 * c, nz = R2 * s, lap = Math.max(0, Math.min(1, (nx - 10) / 10)) * (v < .78 ? 1 : 0); Y -= lap * 3.4 * Math.exp(-nz * nz / 14); Y = Math.max(FL, Y);
        const e = Math.min(1, v / .1), e2 = e * e * (3 - 2 * e); to[i * 3] = x + (nx - x) * e2; to[i * 3 + 1] = y + (Y - y) * e2; to[i * 3 + 2] = z + (nz - z) * e2 }
      const gs = [G0, G1].map(src => { const q = new THREE.BufferGeometry(); for (const k of ['uv', 'skinIndex', 'skinWeight']) q.setAttribute(k, base[k]); q.setIndex(src.index); q.boundingSphere = src.boundingSphere; return q }), P1 = at(pos.slice(), 3), N1 = at(new Float32Array(pos.length), 3); gs.forEach(q => { q.setAttribute('position', P1); q.setAttribute('normal', N1) });
      const nT = new Float32Array(pos.length), nB = new Float32Array(pos.length), nr = base.normal.array; for (let i = 0; i < nB.length; i++) nB[i] = nr[i] / 127; { const q = new THREE.BufferGeometry(); q.setAttribute('position', at(to, 3)); q.setIndex(at(all, 1)); q.computeVertexNormals(); const qn = q.attributes.normal.array, H = new Map(); for (let i = 0; i < n; i++) { const same = Math.abs(to[i * 3] - pos[i * 3]) + Math.abs(to[i * 3 + 1] - pos[i * 3 + 1]) < .01; if (same) { for (let e = 0; e < 3; e++) nT[i * 3 + e] = nB[i * 3 + e]; continue } const key = [0, 1, 2].map(e => Math.round(to[i * 3 + e] * 5)).join(); const h = H.get(key) || [0, 0, 0]; for (let e = 0; e < 3; e++) h[e] += qn[i * 3 + e]; H.set(key, h); nT[i * 3] = NaN } for (let i = 0; i < n; i++) if (nT[i * 3] !== nT[i * 3]) { const h = H.get([0, 1, 2].map(e => Math.round(to[i * 3 + e] * 5)).join()), l = Math.hypot(...h) || 1; for (let e = 0; e < 3; e++) nT[i * 3 + e] = h[e] / l } }
      return { gs, P1, N1, to, nT, nB, k: -1 } }
    const kneel = k => { if (!k) { if (knL) { m.geometry = G0; o.geometry = G1; knL = 0 } return } if (!KG) KG = kneelGeo(); if (!knL) { m.geometry = KG.gs[0]; o.geometry = KG.gs[1] } knL = k; if (KG.k === k) return; KG.k = k; const A = KG.P1.array, B2 = KG.N1.array; for (let i = 0; i < A.length; i++) { A[i] = pos[i] + (KG.to[i] - pos[i]) * k; B2[i] = KG.nB[i] + (KG.nT[i] - KG.nB[i]) * k } KG.P1.needsUpdate = KG.N1.needsUpdate = true };
    function limb(bone, P, Q, L, key, w) { X.copy(Q).sub(P); const len = X.length() || 1e-3; X.multiplyScalar(1 / len); Yv.copy(UP).addScaledVector(X, -X.y); const n = Yv.length(); const p = st.up[key]; if (n > .25) p.lerp(Yv.multiplyScalar(1 / n), w).normalize(); Yv.copy(p).addScaledVector(X, -p.dot(X)).normalize(); Z.crossVectors(X, Yv); const s = len / L; bone.matrix.makeBasis(X.clone().multiplyScalar(s), Yv, Z); bone.matrix.setPosition(P); bone.matrixWorldNeedsUpdate = true }
    function pose(time) {
      const dt = Math.min(.1, Math.max(0, time - st.t)); st.t = time; const e = q => 1 - Math.exp(-dt * q) || 1;
      const cy = U.chest.position.y - 52, hand = U.hand, bd = U.bd;
      /* the trunk carries the cut (Jan 2, Stanley: 腰跟背也可以有點向前): lean from the waist and turn of the shoulders come with each pose, so a feint and a real cut start alike */
      const TB = st.tb, p = U.sh_h; { const w = p && p.length > 4 && isFinite(p[3] + p[4]) ? [p[3], p[4]] : [Math.max(0, hand.x - 24) * .006, -hand.z * .022]; const q = e(70); TB[0] += (w[0] - TB[0]) * q; TB[1] += (w[1] - TB[1]) * q }
      /* the fists never enter the body: both stay outside an oval round the trunk, and off the face */
      { let px = 0; const lean = Math.max(0, TB[0]); for (const o of [-3.4, -13.2]) { const x = hand.x + bd.x * o, y = hand.y + bd.y * o, z = hand.z + bd.z * o;
          if (y < 90 + cy) { const r = z / 17.5; if (Math.abs(r) < 1) px = Math.max(px, .5 + Math.max(0, y - 56) * lean + 16.6 * Math.sqrt(1 - r * r) - x) }
          const hy = y - 97 - cy, q = 169 - hy * hy - z * z; if (q > 0) px = Math.max(px, 1.5 + 40 * lean + Math.sqrt(q) - x) }
        if (px > 0) { hand.x += px; U.sword.position.copy(hand) } st.push = px }
      b('chest').position.y = 56 + cy; b('head').position.y = 88 + cy; if (d.bones.tail !== undefined) { b('tail').position.y = TY + cy + Math.abs(st.sx) * 2; b('tail').rotation.z = Math.max(-.25, Math.min(.6, st.sx * 1.5)) + Math.sin(time * 1.7) * .03; b('tail').position.x = -8 }
      const kn = U.kn || 0; kneel(kn); const ln = TB[0], tw = TB[1], hx = Math.sin(ln) * 33; b('chest').rotation.set(0, tw, -ln, 'ZYX'); b('body').rotation.y = tw * .3; b('hemR').rotation.y = b('hemL').rotation.y = tw * .22;
      b('head').rotation.set(0, tw * .12, -ln * .12 - (U.nod || 0)); b('head').position.x = -1 + hx; b('head').position.y = 88 + cy - (1 - Math.cos(ln)) * 33; if (d.bones.tail !== undefined) { b('tail').position.x += hx; b('tail').position.y -= (1 - Math.cos(ln)) * 33 } /* the face stays on him */
      /* steps (Jan 2, Stanley: 走的時候腳沒有動 是用滑的): okuri-ashi. A foot on the ground does not move at all; the foot on the side he is going to lifts and steps first, the other follows when it lands */
      const yaw = g.rotation.y, cw = Math.cos(yaw), sn = Math.sin(yaw), bx = U.body.position.x, bw = g.position.x + bx * cw, zw = g.position.z - bx * sn;
      const v0 = dt ? ((bw - st.bw) * Math.cos(yaw)) / dt : 0; st.bw = bw; if (Math.abs(v0) < 600) st.v += (v0 - st.v) * Math.min(1, dt * 14);
      const down = Math.abs(g.rotation.z) > .02, cut = (U.pw || 0) > .7 && (U.ps || 0) < .97 ? 1 : 0, lunge = U.striking || cut ? 1 : 0, reach = cut ? (U.pt === 't' ? 17 : 9) * (1 - (U.ps || 0)) + 5 : lunge ? 4 : 0, FT = st.ft, /* the front foot goes out with the cut and lands as it lands */ off = { R: [9 + reach, 6.5], L: [-13, -6.5] };
      const at = (s, k) => { const [ox, oz] = off[s], x = ox + k; return [bw + x * cw + oz * sn, zw - x * sn + oz * cw] };
      if (!down) { for (const s of 'RL') { const f = FT[s], w = at(s, 0); if (!f.p || Math.hypot(f.p[0] - w[0], f.p[1] - w[1]) > 70) { f.p = w; f.yaw = yaw; f.q = -1 } }
        const ahead = s => { const f = FT[s], w = at(s, 0), dx = w[0] - f.p[0], dz = w[1] - f.p[1]; return [dx * cw - dz * sn, dx * sn + dz * cw] };
        const go = (s, k) => { const f = FT[s], sp = Math.abs(st.v); f.q = 0; f.from = f.p.slice(); f.y0 = f.yaw; f.dur = Math.max(.1, .24 - sp * .0009) * k; f.h = 2.6 + Math.min(2.2, sp * .02) + lunge };
        if (!(FT.R.q >= 0 || FT.L.q >= 0)) { const r = ahead('R'), l = ahead('L'), dr = Math.hypot(...r), dl = Math.hypot(...l), lead = cut && dr > 5 ? 'R' : st.v < -6 || (Math.abs(st.v) <= 6 && l[0] < -3) ? 'L' : 'R', foll = lead === 'R' ? 'L' : 'R', D = { R: dr, L: dl }, lim = { R: 5, L: lunge ? 15 : 5 };
          const yawOff = Math.abs(Math.atan2(Math.sin(yaw - FT.R.yaw), Math.cos(yaw - FT.R.yaw))) > .35;
          if (st.next && D[st.next] > 1.5 && !(lunge && st.next === 'L' && D.L < 15)) { go(st.next, .85); st.next = null } else { st.next = null; if (D[lead] > lim[lead] || yawOff) { go(lead, lunge ? .8 : 1); st.next = foll } else if (D[foll] > lim[foll] + 3) go(foll, .9) } }
        if (lunge && (U.ps || 0) > 0 && FT.R.q < 0 && ahead('R')[0] > 9) { go('R', .55); st.next = 'L' } /* 踏み込み: the front foot does not wait for the other */
        for (const s of 'RL') { const f = FT[s]; if (f.q < 0) continue; f.q += dt / f.dur; const q = Math.min(1, f.q), e2 = q * q * (3 - 2 * q), w = at(s, Math.max(-9, Math.min(9, st.v * f.dur * (1 - q) + st.v * .07))); f.p = [f.from[0] + (w[0] - f.from[0]) * e2, f.from[1] + (w[1] - f.from[1]) * e2]; f.yaw = f.y0 + Math.atan2(Math.sin(yaw - f.y0), Math.cos(yaw - f.y0)) * e2; f.lift = Math.sin(Math.PI * q) * f.h; f.pitch = (1 - q) * .42 * Math.sin(Math.PI * Math.min(1, q * 1.6 + .1)) - .16 * Math.sin(Math.PI * q) * q; if (f.q >= 1) { f.q = -1; f.lift = 0; f.pitch = 0 } } }
      const ft = []; for (const s of 'RL') { const f = FT[s], q = b('foot' + s); if (!down) { const dx = f.p[0] - g.position.x, dz = f.p[1] - g.position.z; f.l = [dx * cw - dz * sn, dx * sn + dz * cw] }
        const lx = f.l[0] - bx, rest = s === 'L' || lx < -8 ? Math.min(.55, Math.max(0, (-lx - 6) * .03)) : 0; f.hp = (f.hp || 0) + (rest - (f.hp || 0)) * Math.min(1, dt * 14); const p = Math.max(f.pitch || 0, f.hp) + Math.min(0, f.pitch || 0);
        q.rotation.set(0, down ? 0 : f.yaw - yaw, -p, 'YZX'); q.position.set(f.l[0], (f.lift || 0) + Math.sin(Math.max(0, p)) * 8.5, f.l[1]); b('shin' + s).rotation.z = Math.atan2(lx, 46 + U.body.position.y) * .92 + p; ft.push(lx) }
      const [fR, fL] = ft; st.legs = ft;
      const sw = Math.sin(time * 1.9) * .35; b('hemR').position.set(fR * .95 + sw, 56, 1.5); b('hemL').position.set(fL * .95 + sw, 56, -1.5); if (kn) { for (const s of 'RL') { const q = b('hem' + s); q.position.lerp(new V3(0, 56, 0), kn); q.rotation.y *= 1 - kn; const f = b('foot' + s); f.position.lerp(new V3(bx, U.body.position.y, 0), kn); f.rotation.set(0, f.rotation.y * (1 - kn), f.rotation.z * (1 - kn), 'YZX'); const h = b('shin' + s); h.position.y = 6; h.rotation.z *= 1 - kn } }
      const vx = dt ? (g.position.x + U.body.position.x - st.hx) / dt * Math.cos(g.rotation.y) : 0; st.hx = g.position.x + U.body.position.x * Math.cos(g.rotation.y);
      st.sv += ((-Math.max(-250, Math.min(250, vx)) * .0022 - st.sx) * 60 - st.sv * 7) * dt; st.sx += st.sv * dt; b('sash').rotation.z = Math.max(-.1, Math.min(.5, st.sx + (fR > 6 ? .12 : 0))) + Math.sin(time * 2.3) * .02;
      /* arms (Jan 2, Stanley: 手腕有點折的很怪): the hand keeps in line with the forearm. Each elbow swings to wherever lets the wrist reach the hilt without folding or twisting past what a wrist can do */
      if (st.fp) ma.visible = oa.visible = HD.R.visible = HD.L.visible = hand.y < 96; /* through his own eyes: fists over the head are out of sight, and the sleeves must not hang in front of the man he is watching */
      for (const [s, z, off] of [['R', 1, -4.6], ['L', -1, -13.8]]) {
        const h = HD[s], full = d.LU + d.LF, RS = U.rest && U.rest.k > 0 ? U.rest : null, bd = RS ? U.bd.clone().lerp(new V3(...RS[s][1]), RS.k).normalize() : U.bd, C = hand.clone().addScaledVector(bd, off); if (RS) C.lerp(new V3(...RS[s][0]), RS.k); const S = new V3(2.5, (d.sh ? d.sh[1] : 82.5) - 56, z * (d.sh ? d.sh[2] : 11.8)).applyEuler(b('chest').rotation); S.y += 56 + cy; S.x += 2;
        { const up = Math.max(0, Math.min(1, (C.y - S.y) / 26)); S.y += up * 3.6; S.z -= z * up * 1.2; const q = C.clone().sub(S), far = q.length() - full - 3; if (far > 0) S.addScaledVector(q.normalize(), Math.min(3.5, far)) } /* the shoulder blade lifts and slides with the arm; through his own eyes raised arms open wider, clear of the man in front */
        const hi = Math.max(0, Math.min(1, (C.y - S.y + 2) / 16)); if (st.fp) { S.x -= 26 * hi; S.z += z * 11 * hi } /* through his own eyes raised arms come in from wide, clear of the man in front */
        const N = new V3(-.25 + hi * .95, -1 + hi * .6, z * (.7 + hi * .35)), w = HAND.wrist;
        const P0 = new V3(), P1 = new V3(), D = new V3(), E = new V3(), T = new V3(), fa = new V3(), ax = new V3(), az = new V3(), C2 = new V3(), th = new V3(), bi = new V3(); let k = 1, tk = 0, lay = 90, roll = 0;
        const put = a => { T.copy(C); for (let it = 0; it < 3; it++) { D.copy(T).sub(S); const L = D.length(); k = Math.max(1, L / (full * .992)); const l = d.LU * k, x = L / 2, y = Math.sqrt(Math.max(0, l * l - x * x)); D.multiplyScalar(1 / L); P0.copy(N).addScaledVector(D, -N.dot(D)).normalize(); P1.crossVectors(D, P0); E.copy(S).addScaledVector(D, x).addScaledVector(P0, y * Math.cos(a)).addScaledVector(P1, y * Math.sin(a));
            fa.copy(C).sub(E); const al = fa.dot(bd); ax.copy(fa).addScaledVector(bd, -al); const pe = ax.length(); if (pe < .5) ax.copy(h.ax.lengthSq() > .5 ? h.ax : P0); ax.addScaledVector(bd, -ax.dot(bd)).normalize(); tk = Math.max(-.5, Math.min(.78, al / Math.max(pe, .5) - .33)); az.crossVectors(ax, bd);
            C2.copy(C).addScaledVector(bd, -1.4 * Math.max(0, tk)); T.copy(C2).addScaledVector(ax, w[0]).addScaledVector(bd, w[1] + w[0] * tk).addScaledVector(az, w[2] * z) }
          fa.copy(T).sub(E).normalize(); const c = fa.dot(bd); lay = Math.acos(Math.max(-1, Math.min(1, c))) * 57.3; th.copy(bd).addScaledVector(fa, -c).normalize(); bi.copy(S).sub(E); bi.addScaledVector(fa, -fa.dot(bi)); roll = bi.length() > 3 ? Math.acos(Math.max(-1, Math.min(1, th.dot(bi.normalize())))) * 57.3 : 0 };
        const cost = a => { put(a); const lo = Math.max(0, 47 - lay), up = Math.max(0, lay - 102), ro = Math.max(0, roll - 70), e2 = E.y < 88 + cy ? Math.max(0, 1 - Math.hypot((E.x - hx * .5) / 11.5, E.z / 14.5)) : 0, rise = Math.max(0, E.y - S.y) * (1 - hi), g0 = a * 57.3 / 7, g1 = (a - st.sw[s]) * 57.3 / 9; return lo * lo + up * up + ro * ro * .025 + e2 * e2 * 9000 + rise * rise * 2 + Math.max(0, E.y - (S.y + C.y) / 2 - 1) ** 2 * (1 - hi) * 4 + g0 * g0 + g1 * g1 };
        let best = 1e18, a0 = 0; for (let i = -7; i <= 7; i++) { const c = cost(i * .24); if (c < best) { best = c; a0 = i * .24 } } for (const q of [-.12, .12, -.06, .06]) { const c = cost(a0 + q); if (c < best) { best = c; a0 += q } }
        st.sw[s] += (a0 - st.sw[s]) * e(24); put(st.sw[s]); h.ax.copy(ax); h.tk = tk; const X2 = ax.clone().addScaledVector(bd, tk); h.matrix.makeBasis(X2, bd, az); h.matrix.setPosition(C2); h.matrixWorldNeedsUpdate = true;
        (st.arm = st.arm || {})[s] = [S, E, T, k]; (st.hands = st.hands || {})[s] = { C: C2, ax, az, lay, roll }; limb(b('up' + s), S, E, d.LU, s, e(20)); limb(b('lo' + s), E, T, d.LF, s, 1) }
    }
    const mask = (k, vis) => { if (k && !men) { men = makeMen(THREE, k, gr); b('head').add(men) } if (men) men.visible = !!k && vis };
    return { show, pose, mask, mesh: m, st, get on() { return st.on } };
  }
  return { attach, tris: all.length / 3 };
}
