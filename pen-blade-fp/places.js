/* 筆劍：各場地 (Jan 2, Stanley: 英雄們的場地可以不同畫面 / 各場地豐富度提升)
   Painted places for the 3D scene, apart from d3.js, which only calls makePlaces(THREE, {TL, dir}) and then has / show / hide / tick.
   Every place = sky and distance (moves with the eye) + ground + what lies on it + one merged mesh of everything that stands there.
   The fighting strip (floor.x0..x1, |z| < floor.z) stays flat and empty, and nothing tall ever stands between a camera and a fighter.

   For effects that close in on the fighters:
     PL.info()          -> { key, floor: {x0,x1,z}, edge(x,z) = distance to the water (+ on land, - in the sea), ground, sea }
     PL.setTide(units)  -> the sea comes in by this many units from its normal line (0 = normal; about 235 reaches the strip)
     PL.setRing(x0,x1)  -> water lies everywhere outside x0..x1 (world x), with its foam edge; PL.setRing() takes it away */
const IMGV = '?v=6177e3ca'; /* written by build.py: a version for art/pl */
export function makePlaces(THREE, host) {
  const TL = host.TL, dir = host.dir || 'art/', CX = 350, C = h => new THREE.Color(h).convertLinearToSRGB(); /* plain screen colours for the shaders below */
  const tex = (u, o = {}) => { const t = TL.load(dir + u + (/^pl\//.test(u) ? IMGV : '')); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = o.wrap || THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso || 1; return t };
  const U = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector4(1, 0, 0, 0) }, tide: { value: 0 }, ring: { value: new THREE.Vector2(-1e5, 1e5) }, hazeA: { value: new THREE.Color() }, hazeB: { value: new THREE.Color() } };
  let brush = null; const nz = () => brush || (brush = { value: tex('pl/brush.webp', { wrap: THREE.RepeatWrapping, aniso: 2 }) });

  /* ---------- shared bits of shader: all colours here are plain screen colours ---------- */
  const HAZE = `uniform vec3 hazeA, hazeB; uniform vec4 sun; vec3 haze(vec2 d){ float s=max(0.,dot(normalize(d),sun.xy)); return mix(hazeA,hazeB,pow(s,7.)*.85); } vec3 farsea(vec3 w, vec3 hz){ return mix(w,hz*vec3(.86,.92,.94),.80); }`;
  /* the shoreline of 巖流島: straight behind the fighters, curling round both ends of the beach */
  const SHORE = `float edge(vec2 p){ float a=p.x-${CX}., u=max(0.,abs(a)-430.); float z0=-235.+.00376*u*u+14.*sin(p.x*.011)+7.*sin(p.x*.027+1.3); float s=.00752*u; return (p.y-z0)/sqrt(1.+s*s); }`;
  const edgeJS = (x, z) => { const u = Math.max(0, Math.abs(x - CX) - 430), z0 = -235 + .00376 * u * u + 14 * Math.sin(x * .011) + 7 * Math.sin(x * .027 + 1.3), s = .00752 * u; return (z - z0) / Math.sqrt(1 + s * s) };

  /* ---------- sky: a painted roll round the eye, its clouds drifting, and a brushed sun ---------- */
  function sky(far, o) {
    const g = new THREE.CylinderGeometry(3000, 3000, 4200, 48, 1, true); g.translate(0, 900, 0);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, map: { value: tex(far, { wrap: THREE.MirroredRepeatWrapping }) }, nz: nz(), tint: { value: C(o.tint) }, top: { value: C(o.top) }, sunc: { value: C(o.sun) }, water: { value: C(o.water) } },
      vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`, /* drawn last among the solid things, only where nothing else is */
      fragmentShader: `precision highp float; varying vec3 vD; uniform float t; uniform sampler2D map,nz; uniform vec3 tint,top,sunc,water; ${HAZE}
        void main(){ float az=atan(vD.x,-vD.z), el=atan(vD.y,length(vD.xz)); float v=${o.hor}+el*${(57.2958 / o.span).toFixed(4)}; vec2 uv=vec2(az*${(o.rep / 6.28318).toFixed(5)}+${o.off || 0},min(v,.985));
          vec3 a=texture2D(map,uv).rgb, b=texture2D(map,uv+vec2(t*.0011+.31,0.)).rgb; float up=smoothstep(.49,.60,v); vec3 c=mix(a,b,up);
          c=mix(c,c*c*1.02,.55); /* a little more ink in the clouds */
          c*=mix(vec3(1.),tint,smoothstep(.42,1.,v)); c=mix(c,top,smoothstep(.9,1.7,v)*.6);
          vec2 d=vec2(mod(az-sun.z+3.14159,6.28318)-3.14159,el-sun.w); float r=length(d); vec4 q=texture2D(nz,d*3.1+.37);
          vec3 hz=haze(vD.xz); float low=exp(-max(el,0.)*9.); c=mix(c,hz*(.9+.1*c),low*.55);
          c=mix(c,c*vec3(1.,.86,.70),exp(-r*5.)*.75); /* the wash of light round the sun */
          float disc=smoothstep(.0445,.0415,r+(q.r-.5)*.006); disc*=.80+.20*smoothstep(.25,.6,q.g); disc*=smoothstep(-.035,.03,d.y+(q.r-.5)*.02)*.45+.55; c=mix(c,sunc,disc*.86);
          float under=smoothstep(.0012,-.0012,el); vec3 fs=farsea(water,hz); float st=texture2D(nz,vec2(az*2.6,log(max(-el,.0008))*.9+t*.004)).g; fs=mix(fs,hz*1.03,smoothstep(.6,.85,st)*.5); fs*=1.-.07*smoothstep(.4,.15,st); c=mix(c,fs,under); gl_FragColor=vec4(c,1.); }` });
    const s = new THREE.Mesh(g, m); s.renderOrder = 10; s.frustumCulled = false; return s;
  }

  /* ---------- ground: the painted sand at two sizes so it doesn't repeat, darker where the sea wets it; takes the fighters' shadows ---------- */
  const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
  function ground(near, o) {
    const t = TL.load(dir + near); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 4;
    const m = new THREE.MeshToonMaterial({ color: o.color, map: t, gradientMap: grad, fog: false });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { nz: nz() });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D nz; uniform vec3 eye; uniform float t; ${HAZE} ${SHORE}`)
        .replace('#include <map_fragment>', `vec2 gp=vWp.xz; vec4 gn=texture2D(nz,gp*.0011); vec4 g1=texture2D(map,gp*vec2(.0031,.0055)), g2=texture2D(map,(gp.yx+gp*.3)*vec2(.0013,.0021)+.4);
          vec3 gc=mix(g1.rgb,g2.rgb,smoothstep(.35,.65,gn.r)*.6); float sh=edge(gp)+(gn.r-.5)*40.;
          gc*=mix(vec3(.80,.76,.70),vec3(1.),smoothstep(0.,110.,sh)); gc*=1.-.13*smoothstep(.55,.9,gn.g)*smoothstep(60.,160.,abs(gp.y)); diffuseColor.rgb*=gc;`)
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(gp-eye.xz),smoothstep(500.,2100.,distance(gp,eye.xz))*.8);`) };
    const g = new THREE.PlaneGeometry(3600, 2700); g.rotateX(-Math.PI / 2); g.translate(CX, -.5, 950);
    const q = new THREE.Mesh(g, m); q.receiveShadow = true; return q;
  }

  /* ---------- the sea: washes of colour, brushed rollers coming in, a foam edge that runs up the sand and back ---------- */
  function sea(o) {
    const c3 = k => ({ value: C(o[k]) });
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, nz: nz(), c0: c3('shallow'), c1: c3('mid'), c2: c3('deep'), ink: c3('ink'), foam: c3('foam'), glow: c3('glow') },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; varying vec3 vW; uniform float t,tide; uniform vec2 ring; uniform vec3 eye,c0,c1,c2,ink,foam,glow; uniform sampler2D nz; ${HAZE} ${SHORE}
        void main(){ vec2 p=vW.xz; float o=-edge(p); vec4 n1=texture2D(nz,p*.0023+vec2(t*.004,0.)), n2=texture2D(nz,p*.0008-vec2(0.,t*.0016));
          float sw=15.*sin(t*.62+n2.r*8.); float e=o+tide+sw+(n1.r-.5)*34.; float rg=max(ring.x-p.x,p.x-ring.y)+(n1.r-.5)*46.+sw*.6; e=max(e,rg);
          if(e<-46.) discard;
          vec2 ev=p-eye.xz; float r=length(ev); vec2 ed=ev/r; float along=p.x+p.y*.45;
          vec3 c=mix(c0,c1,smoothstep(4.,120.,e)); c=mix(c,c2,smoothstep(120.,620.,o)); c*=.94+.13*n2.g;
          /* rollers */
          float amp=smoothstep(640.,120.,o)*smoothstep(6.,40.,e); float ph=o/84.+t*.105+(n2.r-.5)*1.9, k=fract(ph), id=floor(ph); float gap=texture2D(nz,vec2(along*.0011+id*.37,id*.213)).r, br=texture2D(nz,vec2(along*.006,o*.02+id*.3)).g;
          float on=smoothstep(.34,.60,gap)*amp; float body=smoothstep(.16,.44,k)*smoothstep(.86,.5,k); c=mix(c,mix(c2,ink,.35),body*.42*on);
          float cr=smoothstep(.30,.36,k)*smoothstep(.60,.38,k+(br-.5)*.24); c=mix(c,foam,cr*on*.95); float ln=smoothstep(.26,.30,k)*smoothstep(.345,.305,k); c=mix(c,ink,ln*on*.55*smoothstep(.3,.5,br));
          /* far water: long flat strokes */
          vec2 q=p-vec2(${CX}.,0.); float rr=log(length(q)); float s1=texture2D(nz,vec2(atan(q.x,-q.y)*2.228,rr*1.9-t*.006)).g, s2=texture2D(nz,vec2(atan(q.x,-q.y)*4.456+.3,rr*3.1+t*.009)).g; float fr=smoothstep(200.,620.,o);
          c=mix(c,ink,smoothstep(.62,.86,s1)*.34*fr); c=mix(c,foam,smoothstep(.68,.9,s2)*.6*fr);
          /* the sun's road on the water */
          float sa=acos(clamp(dot(ed,sun.xy),-1.,1.)); float gl=exp(-sa*sa*90.)*smoothstep(.38,.62,mix(s2,n1.g,.4))*smoothstep(40.,260.,o); c=mix(c,glow,gl*.78);
          c=mix(c,farsea(c2,haze(ev)),smoothstep(600.,2700.,r)*.92); c=mix(c,glow,exp(-sa*sa*130.)*smoothstep(.5,.72,s2)*smoothstep(900.,1800.,r)*.5);
          /* the edge: thin ink line, white foam, lace behind it, wet sand where it has just been */
          float f1=smoothstep(13.+14.*n1.b,2.,e), f2=smoothstep(.56,.70,n1.b*.5+n1.g*.5)*smoothstep(64.,18.,e); float a=mix(.42,1.,smoothstep(0.,120.,e)); c=mix(c,foam,max(f1,f2*.7)); a=max(a,max(f1*.96,f2*.75));
          float il=smoothstep(2.6,1.2,abs(e-.6)); c=mix(c,ink,il*.45);
          if(e<0.){ c=vec3(.50,.45,.40); a=.30*smoothstep(-46.,-6.,e); c=mix(c,ink,il*.6); a=max(a,il*.35); }
          gl_FragColor=vec4(c,a); }` });
    const g = new THREE.CircleGeometry(3900, 72); g.rotateX(-Math.PI / 2); g.translate(CX, .5, 0); const q = new THREE.Mesh(g, m); q.renderOrder = -5; return q;
  }

  /* ---------- everything that stands there, gathered into one mesh ---------- */
  const INKC = { value: C(0x2b2624) };
  const SWAY = `attribute vec4 aw; uniform float t; vec3 sway(vec3 p){ return p+aw.xyz*(sin(t*1.5+aw.w)*.7+sin(t*3.3+aw.w*1.9)*.3); }`;
  function solidMat(atlas) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...U, map: { value: atlas } },
    vertexShader: `${SWAY} attribute vec3 col; varying vec3 vW,vC; varying vec2 vUv; void main(){ vec3 p=position;
      #ifdef USE_INSTANCING
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vUv=aw.xy+uv*(aw.zw-aw.xy);
      #else
        vec4 w=modelMatrix*vec4(sway(p),1.); vUv=uv;
      #endif
      vC=col; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec3 vW,vC; varying vec2 vUv; uniform sampler2D map; uniform vec3 eye; ${HAZE}
      void main(){ vec4 q=texture2D(map,vUv); float a=clamp((q.a-.45)/max(fwidth(q.a),.001)+.5,0.,1.); if(a<.02) discard; vec2 d=vW.xz-eye.xz; float r=length(d); vec3 c=q.rgb*vC; c=mix(c,haze(d),.05+smoothstep(350.,1900.,r)*.72); gl_FragColor=vec4(c,a); }` }) }
  const inkMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, ink: INKC },
    vertexShader: `${SWAY} uniform vec3 eye; attribute vec3 col; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position+aw.xyz*0.+normal*(.5+distance(position,eye)*.0016)*col.x,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 eye,ink; ${HAZE} void main(){ vec2 d=vW.xz-eye.xz; gl_FragColor=vec4(mix(ink,haze(d),.12+smoothstep(300.,1900.,length(d))*.75),1.); }` });

  function builder(RC) {
    const B = { p: [], n: [], uv: [], c: [], w: [] }, O = { p: [], n: [], uv: [], c: [], w: [] }, V3 = THREE.Vector3; let sd = 9; const rnd = (a = 0, b = 1) => a + (b - a) * ((sd = sd * 16807 % 2147483647) / 2147483647);
    const LT = new V3(.45, .8, .35).normalize();
    const shade = (n, k = 1) => { const d = n.dot(LT); return d > .55 ? [1.16 * k, 1.11 * k, 1.03 * k] : d > .05 ? [.96 * k, .93 * k, .91 * k] : [.68 * k, .70 * k, .78 * k] };
    const push = (D, a, uv, n, c, w) => { D.p.push(a.x, a.y, a.z); D.n.push(n.x, n.y, n.z); D.uv.push(uv[0], uv[1]); D.c.push(c[0], c[1], c[2]); D.w.push(w[0], w[1], w[2], w[3]) };
    const W0 = [0, 0, 0, 0], lerp = (a, b, t) => a + (b - a) * t, at = (r, u, v) => [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v];
    const tri = (v, uv, c, w) => { const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); const cc = c || shade(n); for (let i = 0; i < 3; i++) push(B, v[i], uv[i], n, cc.length === 3 && Array.isArray(cc[0]) ? cc[i] : cc, w ? w[i] : W0); return n };
    const quad = (v, uv, c, w) => { tri([v[0], v[1], v[2]], [uv[0], uv[1], uv[2]], c, w && [w[0], w[1], w[2]]); tri([v[0], v[2], v[3]], [uv[0], uv[2], uv[3]], c, w && [w[0], w[2], w[3]]) };
    /* ink outline for a closed shape: the same triangles again, pushed out along smooth normals */
    const line = (tris, ctr, k = 1) => { const N = new Map(), key = v => v.x.toFixed(1) + v.y.toFixed(1) + v.z.toFixed(1); for (const T of tris) { const n = T[1].clone().sub(T[0]).cross(T[2].clone().sub(T[0])); for (const v of T) { const q = N.get(key(v)); q ? q.add(n) : N.set(key(v), n.clone()) } } for (const n of N.values()) n.normalize(); for (const T of tris) for (const v of T) push(O, v, [0, 0], N.get(key(v)), [k, k, k], W0) };
    return { B, O, rnd, V3, at, tri, quad, shade, line, RC,
      /* a painted cut-out standing on the ground, facing (fx,fz) */
      card(name, x, z, w, h, o = {}) { const r = RC[name], f = o.flip, fx = o.fx ?? CX, fz = o.fz ?? 0, a = Math.atan2(fx - x, fz - z), cx = Math.cos(a) * w / 2, cz = -Math.sin(a) * w / 2, y = o.y ?? -2, k = o.k || [1, 1, 1], sw = o.sway || 0, ph = x * .03 + z * .02;
        const v = [new V3(x - cx, y, z - cz), new V3(x + cx, y, z + cz), new V3(x + cx, y + h, z + cz), new V3(x - cx, y + h, z - cz)], uv = f ? [[r[2], r[1]], [r[0], r[1]], [r[0], r[3]], [r[2], r[3]]] : [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; const s = [W0, W0, [cx / w * 2 * sw, 0, cz / w * 2 * sw, ph], [cx / w * 2 * sw, 0, cz / w * 2 * sw, ph]]; quad(v, uv, k, s) },
      /* something lying flat on the sand */
      flat(name, x, z, w, h, a, k = [1, 1, 1], y = .25) { const r = RC[name], ca = Math.cos(a), sa = Math.sin(a), P = (u, v) => new V3(x + u * w * ca + v * h * sa, y, z - u * w * sa + v * h * ca); quad([P(-.5, .5), P(.5, .5), P(.5, -.5), P(-.5, -.5)], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], k) },
      /* a boulder: a ball cut by planes, each face taking a piece of the painted cliff */
      rock(x, z, s, o = {}) { const P = [], n = o.n || 11; for (let i = 0; i < n; i++) { const u = rnd(-.35, 1), a = (i + rnd(-.3, .3)) * 2.4, q = Math.sqrt(Math.max(0, 1 - u * u)); P.push([new V3(Math.cos(a) * q, u, Math.sin(a) * q), rnd(.68, .96)]) } P.push([new V3(rnd(-.25, .25), 1, rnd(-.25, .25)).normalize(), rnd(.5, .75)]);
        const g = new THREE.IcosahedronGeometry(1, o.d ?? 2), pa = g.attributes.position, sx = (o.sx || 1.35) * s, sy = (o.sy || .95) * s, sz = (o.sz || 1) * s, ry = o.ry ?? rnd(0, 6), ca = Math.cos(ry), sa = Math.sin(ry), T = [], r = RC.rocktex;
        const pt = i => { const d = new V3().fromBufferAttribute(pa, i).normalize(); let m = 1; for (const [nn, dd] of P) { const c = nn.dot(d); if (c > .05) m = Math.min(m, dd / c) } d.multiplyScalar(m); const X = d.x * sx, Z = d.z * sz; return [new V3(x + X * ca + Z * sa, (o.y || 0) + d.y * sy, z - X * sa + Z * ca), d] };
        for (let i = 0; i < pa.count; i += 3) { const q = [pt(i), pt(i + 1), pt(i + 2)], v = q.map(e => e[0]); if (v.every(e => e.y < -3)) continue; const nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), ax = Math.abs(nn.y) > .72 ? 1 : 0; const uv = q.map(([w, d]) => at(r, ax ? .5 + d.x * .46 : .5 + (Math.abs(nn.x * ca - nn.z * sa) > .6 ? d.z : d.x) * .46, ax ? .06 + (d.z + 1) * .44 : .2 + Math.max(-.2, d.y) * .75).map((e, j) => o.plain ? lerp(r[j] + (r[j + 2] - r[j]) * (j ? .45 : .30), e, .1) : e)); const c = shade(nn, o.k || 1); tri(v, uv, v.map(e => { const k = o.wet ? Math.min(1, .62 + Math.max(0, e.y) / o.wet * .38) : 1; return c.map(q => q * k) })); T.push(v) }
        if (o.ol !== 0) line(T, null, o.ol || 1); g.dispose() },
      /* a round pole from a to b */
      pole(a, b, r0, r1, c, n = 6, ol = .8) { const A = new V3(...a), D = new V3(...b).sub(A), L = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize()), T = [], R = RC.planks; for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, P = (t, r, y) => new V3(Math.cos(t) * r, y, Math.sin(t) * r).applyQuaternion(q).add(A); const v = [P(a1, r0, 0), P(a0, r0, 0), P(a0, r1, L), P(a1, r1, L)]; const nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), s = shade(nn).map((e, j) => e * c[j]); quad(v, [at(R, 0, .44), at(R, 0, .56), at(R, .8, .56), at(R, .8, .44)], s); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]); const tp = new V3(0, L, 0).applyQuaternion(q).add(A); tri([v[3], v[2], tp], [at(R, 0, .44), at(R, 0, .56), at(R, .1, .5)], c.map(e => e * 1.1)) } if (ol) line(T, null, ol) },
      /* hanging cloth between two points, stirring in the wind */
      cloth(name, a, b, y0, y1, amp, o = {}) { const r = RC[name], nx = o.nx || 10, ny = o.ny || 5, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nX = -dz / L, nZ = dx / L, P = (i, j) => { const u = i / nx, v = j / ny, sag = o.pole ? 0 : Math.sin(u * Math.PI) * 5 * v, bil = Math.sin(u * Math.PI * (o.bil || 2)) * 5 * (1 - v); return new V3(a[0] + dx * u + nX * bil, y0 + (y1 - y0) * v - sag, a[1] + dz * u + nZ * bil) }, S = (i, j) => { const u = i / nx, v = j / ny, k = amp * (o.pole ? u : Math.sin(u * Math.PI) * (1 - v) + .1 * (1 - v)); return [nX * k, o.pole ? k * .25 : 0, nZ * k, (o.ph || 0) + u * (o.wl || 5) + (1 - v) * 1.4] };
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const f = Math.cos((i + .5) / nx * Math.PI * 4) * .07, c = [1 + f, .99 + f, .97 + f]; quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [at(r, i / nx, j / ny), at(r, (i + 1) / nx, j / ny), at(r, (i + 1) / nx, (j + 1) / ny), at(r, i / nx, (j + 1) / ny)], c, [S(i, j), S(i + 1, j), S(i + 1, j + 1), S(i, j + 1)]) } },
      /* an open wooden boat drawn up on the sand */
      boat(x, z, yaw, L, o = {}) { const N = 14, R = RC.planks, ca = Math.cos(yaw), sa = Math.sin(yaw), ro = o.roll || 0, W = L * .15, Hh = L * .15, T = []; const P = (s, q, k) => { const b = W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s < 0 ? s * .93 : s), 2.6)), .62) + .6, rise = Math.pow(Math.max(0, s), 3) * L * .1 + Math.pow(Math.max(0, -s), 4) * L * .04, lx = s * L / 2, kn = [1, .94, .62, 0][q], ky = [1, .55, .14, 0][q]; let ly = rise + Hh * (ky * (1 + .18 * s * s)) + 1, lz = k * b * kn; const y = ly * Math.cos(ro) - lz * Math.sin(ro), zz = ly * Math.sin(ro) + lz * Math.cos(ro); return new V3(x + lx * ca + zz * sa, y + (o.y || 0), z - lx * sa + zz * ca) }, bk = o.k || 1;
        for (const k of [1, -1]) for (let i = 0; i < N; i++) { const s0 = -1 + 2 * i / N, s1 = -1 + 2 * (i + 1) / N; for (let q = 0; q < 3; q++) { let v = [P(s0, q + 1, k), P(s1, q + 1, k), P(s1, q, k), P(s0, q, k)]; if (k < 0) v = [v[1], v[0], v[3], v[2]]; const nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), u0 = i / N, u1 = (i + 1) / N, y0 = .8 - q * .2, uv = [at(R, k > 0 ? u0 : u1, y0 - .2), at(R, k > 0 ? u1 : u0, y0 - .2), at(R, k > 0 ? u1 : u0, y0), at(R, k > 0 ? u0 : u1, y0)]; quad(v, uv, shade(nn, .95 * bk)); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]);
              const inn = [v[1], v[0], v[3], v[2]].map(e => e.clone().lerp(P((s0 + s1) / 2, 1, 0), .05)); quad(inn, [uv[1], uv[0], uv[3], uv[2]], [.50, .47, .48]) } }
        line(T, null, 1);
        for (const s of [-.45, .1, .5]) { const a = P(s - .03, 0, 1), b = P(s - .03, 0, -1), c = P(s + .035, 0, -1), d = P(s + .035, 0, 1); for (const e of [a, b, c, d]) e.y -= 3; quad([a, d, c, b], [at(R, 0, .62), at(R, .1, .78), at(R, .9, .78), at(R, .9, .62)], [1.08, 1.03, .96]) } return P },
      done(mat) { const mk = D => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(D.uv, 2)); g.setAttribute('col', new THREE.Float32BufferAttribute(D.c, 3)); g.setAttribute('aw', new THREE.Float32BufferAttribute(D.w, 4)); return g }; const a = new THREE.Mesh(mk(B), mat), b = new THREE.Mesh(mk(O), inkMat); a.frustumCulled = b.frustumCulled = false; return [a, b] } };
  }
  /* small moving pictures (gulls, sails, splashes): one instanced mesh, placed again each frame */
  function movers(mat, RC, list) {
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); g.setAttribute('col', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o.k || [1, 1, 1])), 3)); g.setAttribute('aw', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o.flip ? [RC[o.n][2], RC[o.n][1], RC[o.n][0], RC[o.n][3]] : RC[o.n])), 4));
    const m = new THREE.InstancedMesh(g, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); m.frustumCulled = false;
    m.userData.tick = (t, eye) => { for (let i = 0; i < list.length; i++) { const r = list[i].at(t); P.set(r[0], r[1], r[2]); S.set(r[3], r[4], 1); Q.setFromAxisAngle(Y, Math.atan2(eye.x - r[0], eye.z - r[2])); if (r[5]) Q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r[5])); m.setMatrixAt(i, M.compose(P, Q, S)) } m.instanceMatrix.needsUpdate = true }; return m;
  }

  /* ---------- 晨・巖流島 ---------- */
  const RC_M = /*ATLAS*/{"bluff": [0.00527, 0.62988, 0.33457, 0.99121], "banner": [0.34512, 0.65983, 0.39395, 0.99121], "isleA": [0.40449, 0.67155, 0.89863, 0.99121], "isleB": [0.00527, 0.35514, 0.45332, 0.6123], "sail": [0.46387, 0.38509, 0.5877, 0.6123], "rocktex": [0.59824, 0.3903, 0.79082, 0.6123], "curtain": [0.00527, 0.13118, 0.3041, 0.33757], "spray": [0.80137, 0.40592, 0.9502, 0.6123], "planks": [0.31465, 0.17285, 0.51348, 0.33757], "grass0": [0.52402, 0.17285, 0.67285, 0.33757], "grass1": [0.6834, 0.17285, 0.83223, 0.33757], "pine": [0.84277, 0.17936, 0.99395, 0.33757], "stack": [0.00527, 0.0179, 0.15488, 0.11361], "gull": [0.16543, 0.03223, 0.26426, 0.11361], "low": [0.2748, 0.04655, 0.44473, 0.11361], "foot": [0.90918, 0.9515, 0.95801, 0.99121]};
  function musashi() {
    const G = new THREE.Group(), sunAz = Math.PI / 2 - .17, sunEl = .088; /* a red sun just off his shoulder, over the sea at the far end */
    const atlas = tex('pl/musashi.webp', { aniso: 4 }); const mat = solidMat(atlas), K = builder(RC_M), { rnd } = K;
    const S = sky('lay/musashi_far.jpg', { hor: .405, span: 46, rep: 4, off: .52, tint: 0xd4e2ea, top: 0xb9cad6, sun: 0xd6523a, water: 0x87a6b2 }), L = ground('lay/musashi_near.jpg', { color: 0xf0e0c6 }), W = sea({ shallow: '#d3d8cc', mid: '#a9c1c4', deep: '#87a6b2', ink: '#3f5560', foam: '#fbfaf5', glow: '#f2a487' });
    G.add(S, L, W);
    /* the far end, behind the opponent: a pine islet on his left hand, the witnesses' camp on the other side */
    K.card('isleA', 1420, 330, 560, 218, { fx: 250, fz: 0, flip: 1 }); K.card('isleB', 1900, -720, 620, 214, { fx: 250, fz: 0, k: [1.05, 1.03, 1] });
    K.rock(1160, -262, 50, { wet: 16, sy: 1.25 }); K.rock(1225, -292, 30, { wet: 16 }); K.rock(1098, -250, 20, { wet: 14 }); K.card('stack', 1500, -330, 190, 74, { fx: 250, fz: 0 });
    K.rock(1235, 300, 46, { sy: .9 }); K.rock(1180, 352, 30);
    const camp = [[842, 262], [962, 300], [1052, 232]]; for (const [x, z] of camp) { K.pole([x, -2, z], [x, 110, z], 2.3, 1.9, [.62, .5, .42]) } K.cloth('curtain', camp[0], camp[1], 12, 102, 5, { nx: 12, ph: .5 }); K.cloth('curtain', camp[1], camp[2], 12, 102, 5, { nx: 12, ph: 2.1 });
    for (const [x, z, h, p] of [[1075, 205, 205, 0], [1110, 262, 190, 1.7]]) { K.pole([x, -2, z], [x, h, z], 1.9, 1.3, [.55, .44, .38]); K.pole([x, h - 3, z], [x, h - 3, z + 36], .9, .9, [.55, .44, .38], 4, 0); K.cloth('banner', [x, z + 1], [x, z + 36], h - 140, h - 4, 7, { pole: 1, nx: 4, ny: 8, ph: p, wl: 2.4 }) }
    /* the near end, seen by the one across from you: a bluff with silver grass, mooring posts in the water, more pines */
    K.card('isleB', -820, 330, 560, 194, { fx: 420, fz: 0 }); K.card('bluff', -520, 285, 270, 178, { fx: 420, fz: 0 }); K.card('isleA', -1250, -620, 620, 241, { fx: 420, fz: 0, k: [1.05, 1.03, 1] });
    for (const [x, z, h] of [[-402, -62, 52], [-452, -96, 60], [-506, -124, 50], [-566, -148, 58]]) K.pole([x, -14, z], [x + 3, h, z + 2], 4.4, 3.8, [.55, .47, .42], 7);
    K.rock(-340, 232, 34, { sy: 1 }); K.rock(-395, 262, 24); K.rock(-470, -215, 42, { wet: 16, sy: 1.1 }); K.rock(-520, -236, 24, { wet: 14 });
    /* behind the fighters, seen from the side: his boat and its oar on the sand, low rocks at the water's edge, an island across the strait */
    K.boat(-6, -216, .26, 240, { roll: -.13, k: 1.22 }); K.pole([-104, -1, -172], [52, 39, -216], 1.5, 1.3, [1.0, .84, .66]); K.pole([-118, 1, -167], [-90, 2.5, -176], 3.6, 1.6, [1.0, .84, .66], 4);
    K.rock(560, -216, 30, { wet: 12, sy: .85 }); K.rock(607, -232, 21, { wet: 12 }); K.rock(526, -236, 15, { wet: 10 }); K.rock(-196, -196, 25, { wet: 12, sy: .9 }); K.rock(-236, -190, 16, { wet: 10 }); K.rock(286, -238, 17, { wet: 10, sy: .8 }); K.rock(842, -208, 33, { wet: 12, sy: .95 }); K.rock(886, -222, 20, { wet: 12 });
    K.card('isleB', 820, -1560, 760, 262, { fz: 300, k: [1.06, 1.04, 1.01] }); K.card('low', 300, -760, 210, 50, { fz: 300 }); K.card('stack', -150, -900, 240, 92, { fz: 300, flip: 1 });
    /* on the sand: grass and pebbles, never on the strip, and low enough on the open side to stay under every camera's line */
    for (let i = 0; i < 26; i++) { const x = -260 + i * 47 + rnd(-16, 16), z = rnd(150, 420), h = Math.min(30, 9 + z * .045); K.card(i % 2 ? 'grass0' : 'grass1', x, z, h * 1.7, h, { fz: 900, fx: x, y: -1, sway: 1.6 }) }
    for (const [x, z] of [[828, 190], [870, 226], [918, 262], [1010, 190], [-300, 190], [-332, 205], [-262, 222], [900, 170]]) K.card(x % 3 ? 'grass0' : 'grass1', x, z, 52, 32, { fx: 350, fz: 0, y: -1, sway: 2.6 });
    for (let i = 0; i < 64; i++) { const sdn = i % 3 ? 1 : -1, x = rnd(-330, 980), z = sdn > 0 ? rnd(88, 330) : -rnd(88, 196), s = rnd(1.4, 4.2); K.rock(x, z, s, { d: 0, n: 5, sy: .6, ol: .3, plain: 1, k: rnd(.95, 1.3) }) }
    for (let i = 0; i < 17; i++) { const x = -300 + i * 78 + rnd(-24, 24); let z = -200; while (edgeJS(x, z) > 20 + (i % 4) * 7) z -= 3; while (edgeJS(x, z) < 20 + (i % 4) * 7) z += 3; if (Math.abs(x + 6) > 120) K.flat(i % 2 ? 'grass0' : 'grass1', x, z, rnd(26, 44), rnd(14, 24), rnd(-.5, .5), [.62, .60, .52]) } /* weed left along the tide line */
    for (let i = 0; i < 15; i++) { const u = i / 14, x = 52 + 62 * u + Math.sin(u * 5) * 8, z = -176 + 88 * u, a = -Math.atan2(88, 62); K.flat('foot', x + (i % 2 ? 4 : -4), z + (i % 2 ? -2.5 : 2.5), 15, 7, a) } /* from the boat to where he stands */
    for (const [x, z, s] of [[690, 104, 7], [704, 112, 4.5], [812, -112, 9], [829, -104, 5], [930, 118, 8], [946, -64, 5], [-190, 106, 7], [-176, 116, 4], [-214, -118, 8], [-290, -74, 6]]) K.rock(x, z, s, { d: 1, sy: .75, ol: .5 });
    for (const [x, z, w, h] of [[760, 112, 30, 13], [858, 128, 36, 18], [905, -118, 34, 22], [948, -96, 26, 17], [-236, 120, 34, 16], [-270, -112, 36, 22], [-150, 130, 28, 12]]) K.card(x % 4 ? 'grass0' : 'grass1', x, z, w, h, { fx: 350, fz: 0, y: -1, sway: 1.6 });
    K.pole([664, 2, -150], [726, 4, -168], 3.2, 1.8, [.9, .84, .78], 6, .6); K.pole([700, 4, -160], [716, 15, -148], 1.5, .6, [.9, .84, .78], 5, .5);
    G.add(...K.done(mat));
    const gull = (x, z, y, r, sp, ph, s) => ({ n: 'gull', at: t => { const a = t * sp + ph, f = Math.sin(t * 7 + ph * 5) * (Math.sin(t * .6 + ph) > -.2 ? 1 : .12); return [x + Math.cos(a) * r, y + Math.sin(a * 2.3) * 9, z + Math.sin(a) * r * .5, s, s * .5 * (.62 + .5 * f), Math.sin(a) * .18] } });
    const sail = (x, z, w, v, ph, flip) => ({ n: 'sail', flip, k: [1.02, 1, .98], at: t => { const u = (((t * v + ph) % 1) + 1) % 1, q = (u - .5); return [x[0] + (x[1] - x[0]) * u, -6 + Math.sin(t * .8 + ph * 9) * 1.5, z[0] + (z[1] - z[0]) * u, w, w * 1.1 * Math.min(1, (0.5 - Math.abs(q)) * 14), Math.sin(t * .7 + ph * 9) * .03] } });
    const splash = (x, z, w, p, ph) => ({ n: 'spray', at: t => { const u = ((t / p + ph) % 1 + 1) % 1, k = u < .32 ? Math.sin(u / .32 * Math.PI) : 0; return [x, -3, z, w * (.5 + .5 * k), w * .85 * k + .01, 0] } });
    const MV = movers(mat, RC_M, [gull(1250, -260, 150, 190, .23, 0, 22), gull(1320, -120, 185, 230, .19, 2.2, 19), gull(1180, -380, 128, 150, .27, 4.1, 20), gull(300, -620, 150, 260, .2, 1, 24), gull(480, -700, 182, 300, .17, 3.4, 22), gull(-700, -260, 150, 200, .22, 5, 22),
      sail([1900, 2150], [-520, 60], 120, .006, .55), sail([1750, 1500], [-330, -760], 96, .008, .35, 1), sail([-500, 1200], [-1250, -1180], 150, .005, .62), sail([1100, -300], [-1020, -1080], 110, .006, .3, 1), sail([-1700, -1850], [-500, 120], 120, .006, .4),
      splash(1160, -300, 92, 5.2, 0), splash(1236, -322, 64, 5.2, .1), splash(572, -262, 58, 6.1, .45), splash(-470, -256, 84, 5.6, .2), splash(286, -262, 44, 6.3, .7), splash(850, -250, 60, 5.7, .8), splash(1492, -336, 120, 5.9, .3)]);
    G.add(MV); G.traverse(o => { o.matrixAutoUpdate = o === S; o.updateMatrix() });
    return { G, sky: S, sunAz, sunEl, hazeA: 0xdfe5e4, hazeB: 0xf8dcc0, fog: 0xdfe5e4, movers: [MV], info: { floor: { x0: -260, x1: 900, z: 80 }, edge: edgeJS, ground: L, sea: W } };
  }

  /* ---------- what d3.js calls ---------- */
  const DEF = { musashi }, MADE = {}; let cur = null, curK = '';
  return {
    has: k => !!DEF[k], get key() { return curK },
    show(k, scene) { if (curK === k) return; this.hide(scene); const P = MADE[k] || (MADE[k] = DEF[k]()); cur = P; curK = k; scene.add(P.G); U.sun.value.set(Math.sin(P.sunAz), -Math.cos(P.sunAz), P.sunAz, P.sunEl); U.hazeA.value = C(P.hazeA); U.hazeB.value = C(P.hazeB); scene.fog.color.set(P.fog); scene.background.set(P.fog); scene.fog.near = 900; scene.fog.far = 2600; U.tide.value = 0; U.ring.value.set(-1e5, 1e5) },
    hide(scene) { if (cur) scene.remove(cur.G); cur = null; curK = '' },
    tick(time, cam) { if (!cur) return; U.t.value = time % 3600; U.eye.value.copy(cam.position); cur.sky.position.copy(cam.position); cur.sky.updateMatrix(); for (const m of cur.movers) m.userData.tick(U.t.value, cam.position) },
    info: () => cur ? { key: curK, ...cur.info } : null,
    setTide(v) { U.tide.value = v || 0 }, setRing(a, b) { U.ring.value.set(a ?? -1e5, b ?? 1e5) } };
}
