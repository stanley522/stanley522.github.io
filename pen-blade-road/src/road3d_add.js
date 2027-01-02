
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
