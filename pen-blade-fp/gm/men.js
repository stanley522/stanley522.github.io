/* Jan 2, second cut (Stanley: 面具現在有點太大顆 笨重): only a ring larger than the head, short thin flaps that stand off the shoulder, thin cords whose ends swing. */
/* 面 (Jan 2, Stanley: 不重要的門徒不要用臉 直接戴面具吧): one kendo mask for every unnamed disciple, built in code and shared; each dojo has its own cloth and cord colours.
   Frame as the fighter's: +x toward the foe, y up. The face behind the grille stays dark. */
const COL = { m_home: [0x3b4866, 0xe2dccc], m_kirishima: [0x34383f, 0x8fb2c6], m_tesshin: [0x5e4a3a, 0xcf9c58], m_hayate: [0xd8d2c6, 0xa8383c], m_shushin: [0x5d626c, 0xe6e6e2], m_akagi: [0x74403a, 0xd0ac5c] };
let G = null; const MT = {};
function build(THREE) {
  const P = { cloth: { p: [], c: [], i: [] }, cord: { p: [], c: [], i: [] }, hard: { p: [], c: [], i: [] }, tail: { p: [], c: [], i: [] } }, L = (a, b, t) => a + (b - a) * t;
  const grid = (o, nu, nv, f, col) => { const q = P[o], b = q.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; q.p.push(...f(u, v)); q.c.push(...col(u, v)) } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; q.i.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) } };
  const tube = (o, pts, r, col, closed, k = 5, n) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), g = new THREE.TubeGeometry(cv, n || pts.length * 3, r, k, closed), q = P[o], b = q.p.length / 3, a = g.attributes.position.array; for (let i = 0; i < a.length; i++) q.p.push(a[i]); for (let i = 0; i < a.length / 3; i++) q.c.push(...col); for (const i of g.index.array) q.i.push(b + i) };
  const lin = (T, v) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const t = (v - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[i].map((a, k) => L(a, T[i + 1][k], t)) };
  /* the padded cloth: one piece from the left shoulder over the head to the right, open at the back */
  const A = [[0, 13.8, 87.4, 3.2, -4.6], [.13, 11.4, 88.9, 3.9, -5.4], [.27, 9.2, 92.2, 4.6, -6.4], [.42, 8.5, 96.6, 5.2, -7], [.6, 7.5, 101.6, 5.9, -7.5], [.8, 4.5, 105.3, 6.2, -7.5], [1, 0, 106.5, 6.3, -7.3]];
  grid('cloth', 30, 9, (u, v) => { const s = u * 2 - 1, r = lin(A, 1 - Math.abs(s)), e = Math.sin(Math.PI * v), back = v * v; return [L(r[3], r[4], v), r[2] - back * (2.4 * (1 - Math.abs(s))) + e * .35, Math.sign(s) * (r[1] + e * .35 - back * .6)] }, (u, v) => { const k = (.8 + .2 * (Math.round(u * 30) % 2)) * (v === 0 || v === 1 ? .7 : 1); return [k, k, k] });
  /* the grille */
  const w = y => 7.3 * Math.sqrt(Math.max(0, 1 - ((y - 95.6) / 10) ** 2)) + .3, at = (y, a, s = 1) => { const z = w(y) * Math.sin(a) * s, d = 7.1 - Math.abs(y - 94.5) * .15; return [3.7 + d * Math.cos(a) * s - (s < 1 ? .5 : 0), y, z] };
  grid('hard', 12, 10, (u, v) => at(L(86.1, 104.9, v), (u - .5) * Math.PI, .9), () => [.03, .028, .035]);
  for (let i = 0; i < 13; i++) { const y = 87.3 + i * 1.34; tube('hard', [-1, -.7, -.35, 0, .35, .7, 1].map(a => at(y, a * Math.PI / 2)), i === 9 ? .3 : .2, i === 9 ? [.72, .73, .76] : [.47, .49, .54], false, 4, 10) }
  tube('hard', [86.4, 89.5, 93, 97, 101, 104.6].map(y => { const q = at(y, 0); q[0] += .3; return q }), .34, [.6, .62, .67], false, 5, 10);
  const rim = []; for (let i = 0; i < 20; i++) { const t = i / 20 * 2 * Math.PI, y = 95.6 + 9.9 * Math.sin(t); rim.push([4.1 - .7 * Math.cos(2 * t) + (Math.sin(t) < -.6 ? 3.8 * (-Math.sin(t) - .6) / .4 : Math.sin(t) > .6 ? 2.6 * (Math.sin(t) - .6) / .4 : 0), y, 7.7 * Math.cos(t)]) } tube('hard', rim, .68, [.13, .1, .1], true, 6, 40);
  /* throat guard */
  grid('cloth', 8, 5, (u, v) => { const s = u * 2 - 1; return [9.9 - 2.6 * s * s - v * 1.1, 87 - v * 6 + s * s * v * 1.2, s * (5.7 - v * .9)] }, (u, v) => { const k = .82 + .18 * (Math.round(v * 5) % 2); return [k, k, k] });
  tube('cord', [[7.2, 86.6, -5.6], [6.8, 82.8, -5], [8.9, 80.9, 0], [6.8, 82.8, 5], [7.2, 86.6, 5.6]], .32, [1, 1, 1], false, 5, 16);
  /* cords: from the cheeks round to a bow behind */
  for (const s of [1, -1]) { tube('cord', [[4.6, 99.4, 8 * s], [0, 99.6, 9.1 * s], [-5, 99.4, 7.7 * s], [-8.3, 98.9, 2.9 * s], [-8.9, 98.7, 0]], .34, [1, 1, 1], false, 5, 16); tube('cord', [[4.3, 92.4, 8.3 * s], [0, 94.6, 9.6 * s], [-5, 97.2, 8 * s], [-8.3, 98.5, 2.7 * s], [-8.9, 98.7, 0]], .32, [.92, .92, .92], false, 5, 16);
    /* the bow and its ends hang from one point and swing */
    tube('tail', [[-9, 98.7, .2 * s], [-9.9, 100.2, 2.2 * s], [-9.8, 99.4, 4 * s], [-9.5, 97.8, 2.4 * s], [-9, 98.6, .2 * s]], .32, [1, 1, 1], false, 5, 14); tube('tail', [[-9, 98.6, .3 * s], [-10, 95, 1.1 * s], [-10.3, 90.6, 1.6 * s], [-10.1, 86.4, 1.3 * s]], .32, [.95, .95, .95], false, 5, 10) }
  const out = {}; for (const k in P) { const g = new THREE.BufferGeometry(), q = P[k]; for (let i = 0; i < q.p.length; i += 3) { q.p[i] += k === 'tail' ? 9 : 1; q.p[i + 1] -= k === 'tail' ? 98.7 : 88 } g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); g.setIndex(q.i); g.computeVertexNormals(); out[k] = g } return out;
}
export function makeMen(THREE, k, gr) {
  G = G || build(THREE); const c = COL[k.split('.')[0]] || COL.m_home, ink = MT.ink = MT.ink || (() => { const m = new THREE.MeshBasicMaterial({ color: 0x080608, side: THREE.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .24;') }; return m })();
  const mt = (n, col) => MT[n] = MT[n] || new THREE.MeshToonMaterial({ color: col, vertexColors: true, gradientMap: gr, side: THREE.DoubleSide }), g = new THREE.Group(); let a;
  g.add(a = new THREE.Mesh(G.cloth, mt(k + 'c', c[0]))); a.castShadow = true; g.add(new THREE.Mesh(G.cord, mt(k + 'r', c[1])), new THREE.Mesh(G.hard, mt('hard', 0xffffff)), new THREE.Mesh(G.cloth, ink), new THREE.Mesh(G.cord, ink)); const t = g.tail = new THREE.Group(); t.position.set(-8, 10.7, 0); t.add(new THREE.Mesh(G.tail, mt(k + 'r', c[1])), new THREE.Mesh(G.tail, ink)); g.add(t); g.traverse(q => q.userData.men = 1); return g;
}
