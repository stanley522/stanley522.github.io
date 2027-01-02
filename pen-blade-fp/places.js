/* 筆劍：各場地 (Jan 2, Stanley: 英雄們的場地可以不同畫面 / 各場地豐富度提升)
   Painted places for the 3D scene, apart from d3.js, which only calls makePlaces(THREE, {TL, dir}) and then has / show / hide / tick.
   Every place = sky and distance (moves with the eye) + ground + what lies on it + one merged mesh of everything that stands there.
   The fighting strip (floor.x0..x1, |z| < floor.z) stays flat and empty, and nothing tall ever stands between a camera and a fighter.

   For effects that close in on the fighters:
     PL.info()          -> { key, floor: {x0,x1,z}, edge(x,z) = distance to the water (+ on land, - in the sea), ground, sea }
     PL.setTide(units)  -> the sea comes in by this many units from its normal line (0 = normal; about 235 reaches the strip)
     PL.setRing(x0,x1)  -> water lies everywhere outside x0..x1 (world x), with its foam edge; PL.setRing() takes it away */
const IMGV = '?v=5c998389'; /* written by build.py: a version for art/pl */
export function makePlaces(THREE, host) {
  const TL = host.TL, dir = host.dir || 'art/', CX = 350, C = h => new THREE.Color(h).convertLinearToSRGB(); /* plain screen colours for the shaders below */
  const tex = (u, o = {}) => { const t = TL.load(dir + u + (/^pl\//.test(u) ? IMGV : '')); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = o.wrap || THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso || 1; return t };
  const U = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector4(1, 0, 0, 0) }, tide: { value: 0 }, ring: { value: new THREE.Vector2(-1e5, 1e5) }, hazeA: { value: new THREE.Color() }, hazeB: { value: new THREE.Color() }, amb: { value: new THREE.Vector3(1, 1, 1) }, lampA: { value: new THREE.Vector4(0, 0, 0, 0) }, lampB: { value: new THREE.Vector4(0, 0, 0, 0) }, lampC: { value: new THREE.Vector3(1, .55, .28) } };
  let brush = null; const nz = () => brush || (brush = { value: tex('pl/brush.webp', { wrap: THREE.RepeatWrapping, aniso: 2 }) });

  /* ---------- shared bits of shader: all colours here are plain screen colours ---------- */
  const HAZE = `uniform vec3 hazeA, hazeB; uniform vec4 sun; vec3 haze(vec2 d){ float s=max(0.,dot(normalize(d),sun.xy)); return mix(hazeA,hazeB,pow(s,7.)*.85); } vec3 farsea(vec3 w, vec3 hz){ return mix(w,hz*vec3(.86,.92,.94),.80); }`;
  const LAMP = `uniform vec3 amb,lampC; uniform vec4 lampA,lampB; vec3 lit(vec3 p){ vec3 a=p-lampA.xyz,b=p-lampB.xyz; return amb+lampC*(lampA.w/(1.+dot(a,a)*.00028)+lampB.w/(1.+dot(b,b)*.00028)); }`;
  /* the shoreline of 巖流島: straight behind the fighters, curling round both ends of the beach */
  const SHORE = `float edge(vec2 p){ float a=p.x-${CX}., u=max(0.,abs(a)-430.); float z0=-235.+.00376*u*u+14.*sin(p.x*.011)+7.*sin(p.x*.027+1.3); float s=.00752*u; return (p.y-z0)/sqrt(1.+s*s); }`;
  const edgeJS = (x, z) => { const u = Math.max(0, Math.abs(x - CX) - 430), z0 = -235 + .00376 * u * u + 14 * Math.sin(x * .011) + 7 * Math.sin(x * .027 + 1.3), s = .00752 * u; return (z - z0) / Math.sqrt(1 + s * s) };

  /* ---------- sky: a painted roll round the eye, its clouds drifting, and a brushed sun ---------- */
  function sky(far, o) {
    const g = new THREE.CylinderGeometry(3000, 3000, 4200, 48, 1, true); g.translate(0, 900, 0);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, map: { value: tex(far, { wrap: THREE.MirroredRepeatWrapping }) }, nz: nz(), tint: { value: C(o.tint) }, top: { value: C(o.top) }, sunc: { value: C(o.sun) }, water: { value: C(o.water) }, mul: { value: new THREE.Vector3(...(o.mul || [1, 1, 1])) }, disc0: { value: o.disc ?? .0445 } },
      vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`, /* drawn last among the solid things, only where nothing else is */
      fragmentShader: `precision highp float; varying vec3 vD; uniform float t; uniform sampler2D map,nz; uniform vec3 tint,top,sunc,water,mul; uniform float disc0; ${HAZE}
        void main(){ float az=atan(vD.x,-vD.z), el=atan(vD.y,length(vD.xz)); float v=${o.hor}+el*${(57.2958 / o.span).toFixed(4)}; vec2 uv=vec2(az*${(o.rep / 6.28318).toFixed(5)}+${o.off || 0},min(v,.985));
          vec3 a=texture2D(map,uv).rgb, b=${o.land ? 'a' : 'texture2D(map,uv+vec2(t*.0011+.31,0.)).rgb'}; float up=smoothstep(.49,.60,v); vec3 c=mix(a,b,up);
          c=mix(c,c*c*1.02,.55); /* a little more ink in the clouds */
          c*=mix(vec3(1.),tint,smoothstep(.42,1.,v)); c=mix(c,top,smoothstep(.9,1.7,v)*.6);
          vec2 d=vec2(mod(az-sun.z+3.14159,6.28318)-3.14159,el-sun.w); float r=length(d); vec4 q=texture2D(nz,d*3.1+.37);
          c*=mul; vec3 hz=haze(vD.xz); float low=exp(-max(el,0.)*9.); c=mix(c,hz*(.9+.1*c),low*.55);
          c=mix(c,c*vec3(1.,.86,.70),exp(-r*5.)*.75); /* the wash of light round the sun */
          float disc=${o.disc < .001 ? '0.' : '1.'}; if(disc>0.) disc=smoothstep(disc0,disc0-.003,r+(q.r-.5)*.006); disc*=.80+.20*smoothstep(.25,.6,q.g); disc*=smoothstep(-.035,.03,d.y+(q.r-.5)*.02)*.45+.55; c=mix(c,sunc,disc*.86);
          ${o.land ? 'float gd=texture2D(nz,vec2(az*1.3,el*3.)).r; c=mix(c,hz*(.93+.10*gd),smoothstep(.03,-.02,el));' : ''} float under=${o.land ? '0.' : 'smoothstep(.0012,-.0012,el)'}; vec3 fs=farsea(water,hz); float st=texture2D(nz,vec2(az*2.6,log(max(-el,.0008))*.9+t*.004)).g; fs=mix(fs,hz*1.03,smoothstep(.6,.85,st)*.5); fs*=1.-.07*smoothstep(.4,.15,st); c=mix(c,fs,under); gl_FragColor=vec4(c,1.); }` });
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
  function solidMat(atlas, soft) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...U, map: { value: atlas } },
    vertexShader: `${SWAY} attribute vec3 col; varying vec3 vW,vC; varying vec2 vUv; void main(){ vec3 p=position;
      #ifdef USE_INSTANCING
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vUv=aw.xy+uv*(aw.zw-aw.xy);
      #else
        vec4 w=modelMatrix*vec4(sway(p),1.); vUv=uv;
      #endif
      vC=col; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec3 vW,vC; varying vec2 vUv; uniform sampler2D map; uniform vec3 eye; ${HAZE} ${LAMP}
      void main(){ vec4 q=texture2D(map,vUv); float a=clamp((q.a-.45)/max(fwidth(q.a),.001)+.5,0.,1.); vec2 d=vW.xz-eye.xz; float r=length(d); ${soft ? 'a*=smoothstep(36.,80.,distance(vW,eye));' : ''} if(a<.02) discard; vec3 c=q.rgb*mix(vC*lit(vW),vC*.6,step(1.6,vC.r)); c=mix(c,haze(d),.05+smoothstep(350.,1900.,r)*.72); gl_FragColor=vec4(c,a); }` }) }
  const inkMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, ink: INKC },
    vertexShader: `${SWAY} uniform vec3 eye; attribute vec3 col; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position+aw.xyz*0.+normal*(.5+distance(position,eye)*.0016)*col.x,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 eye,ink; ${HAZE} ${LAMP} void main(){ vec2 d=vW.xz-eye.xz; gl_FragColor=vec4(mix(ink*min(lit(vW),vec3(1.)),haze(d),.12+smoothstep(300.,1900.,length(d))*.75),1.); }` });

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
      pole(a, b, r0, r1, c, n = 6, ol = .8) { const A = new V3(...a), D = new V3(...b).sub(A), L = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize()), T = [], R = c[0] > 1.1 && RC.plaster ? RC.plaster : RC.planks || RC.beam; for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, P = (t, r, y) => new V3(Math.cos(t) * r, y, Math.sin(t) * r).applyQuaternion(q).add(A); const v = [P(a1, r0, 0), P(a0, r0, 0), P(a0, r1, L), P(a1, r1, L)]; const nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), s = shade(nn).map((e, j) => e * c[j]); quad(v, [at(R, 0, .44), at(R, 0, .56), at(R, .8, .56), at(R, .8, .44)], s); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]); const tp = new V3(0, L, 0).applyQuaternion(q).add(A); tri([v[3], v[2], tp], [at(R, 0, .44), at(R, 0, .56), at(R, .1, .5)], c.map(e => e * 1.1)) } if (ol) line(T, null, ol) },
      /* hanging cloth between two points, stirring in the wind */
      cloth(name, a, b, y0, y1, amp, o = {}) { const r = RC[name], nx = o.nx || 10, ny = o.ny || 5, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nX = -dz / L, nZ = dx / L, P = (i, j) => { const u = i / nx, v = j / ny, sag = o.pole ? 0 : Math.sin(u * Math.PI) * 5 * v, bil = Math.sin(u * Math.PI * (o.bil || 2)) * 5 * (1 - v); return new V3(a[0] + dx * u + nX * bil, y0 + (y1 - y0) * v - sag, a[1] + dz * u + nZ * bil) }, S = (i, j) => { const u = i / nx, v = j / ny, k = amp * (o.pole ? u : Math.sin(u * Math.PI) * (1 - v) + .1 * (1 - v)); return [nX * k, o.pole ? k * .25 : 0, nZ * k, (o.ph || 0) + u * (o.wl || 5) + (1 - v) * 1.4] };
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const f = Math.cos((i + .5) / nx * Math.PI * 4) * .07, c = [1 + f, .99 + f, .97 + f]; quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [at(r, i / nx, j / ny), at(r, (i + 1) / nx, j / ny), at(r, (i + 1) / nx, (j + 1) / ny), at(r, i / nx, (j + 1) / ny)], c, [S(i, j), S(i + 1, j), S(i + 1, j + 1), S(i, j + 1)]) } },
      /* a flat piece of wall from a to b (seen with a on the left) */
      wall(name, a, b, y0, y1, k = [1, 1, 1], cut) { const r = RC[name], c = cut || [0, 0, 1, 1], V = (q, y) => new V3(q[0], y, q[1]); quad([V(a, y0), V(b, y0), V(b, y1), V(a, y1)], [at(r, c[0], c[1]), at(r, c[2], c[1]), at(r, c[2], c[3]), at(r, c[0], c[3])], k) },
      /* a squared timber or block, grain along its longest side */
      box(x, y, z, sx, sy, sz, name = 'beam', k = [1, 1, 1], o = {}) { const r = RC[name], X = sx / 2, Y = sy / 2, Z = sz / 2, ca = Math.cos(o.ry || 0), sa = Math.sin(o.ry || 0), T = [], p = (i, j, l) => { const a = i * X + (o.px || 0), b = l * Z + (o.pz || 0); return new V3(x + a * ca + b * sa, y + j * Y, z - a * sa + b * ca) }, L = name === 'post' ? 1 : 0;
        for (const [q, w, h] of [[[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], sx, sy], [[[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], sx, sy], [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], sz, sy], [[[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], sz, sy], [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], sx, sz], [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], sx, sz]]) { const v = q.map(e => p(...e)), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), sh = o.flat ? [1, 1, 1] : shade(n), c = sh.map((e, i) => e * k[i]), turn = o.face ? 0 : L ? w > h : h > w; quad(v, turn ? [at(r, 0, 0), at(r, 0, 1), at(r, 1, 1), at(r, 1, 0)] : [at(r, 0, 0), at(r, 1, 0), at(r, 1, 1), at(r, 0, 1)], c); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]) }
        if (o.ol !== 0) line(T, null, o.ol || .8) },
      /* a lantern hanging from y: it swings a little at the bottom */
      hang(name, x, z, w, h, y, k, sw = 2, o = {}) { const r = RC[name], a = Math.atan2((o.fx ?? CX) - x, (o.fz ?? 0) - z), cx = Math.cos(a) * w / 2, cz = -Math.sin(a) * w / 2, S = [cx / w * 2 * sw, 0, cz / w * 2 * sw, x + z]; quad([new V3(x - cx, y - h, z - cz), new V3(x + cx, y - h, z + cz), new V3(x + cx, y, z + cz), new V3(x - cx, y, z - cz)], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], k, [S, S, W0, W0]) },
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
    return { G, mat, sky: S, sunAz, sunEl, hazeA: 0xdfe5e4, hazeB: 0xf8dcc0, fog: 0xdfe5e4, movers: [MV], info: { floor: { x0: -260, x1: 900, z: 80 }, edge: edgeJS, ground: L, sea: W } };
  }

  /* the scene's own lamps (sun, sky, rim): dimmed or warmed for a place, put back when leaving */
  const KEEP = new Map(), BASE = { musashi: null };
  function lights(scene, L) { for (const o of scene.children) if (o.isLight) { if (!KEEP.has(o)) KEEP.set(o, [o.intensity, o.color.clone()]); const q = KEEP.get(o), k = L ? (o.isHemisphereLight ? L.hemi : o.castShadow ? L.sun : L.rim) : 1; o.intensity = q[0] * k; o.color.copy(q[1]); if (L && L.tone && o.castShadow) o.color.set(L.tone) } }

  const RC_D = /*ATLASD*/{"post": [0.00527, 0.68237, 0.03848, 0.99341], "scroll": [0.04902, 0.68237, 0.14785, 0.99341], "door": [0.1584, 0.68237, 0.33223, 0.99341], "leafsh": [0.34277, 0.74487, 0.5416, 0.99341], "isleA_snow": [0.00527, 0.42944, 0.49941, 0.66919], "alcove": [0.55215, 0.78003, 0.7666, 0.99341], "shoji": [0.77715, 0.7937, 0.96348, 0.99341], "sign": [0.50996, 0.50659, 0.75879, 0.66919], "tiles": [0.76934, 0.5144, 0.96816, 0.66919], "lantern": [0.00527, 0.26147, 0.0916, 0.41626], "drum": [0.10215, 0.2771, 0.21348, 0.41626], "boards": [0.22402, 0.29272, 0.42285, 0.41626], "plaster": [0.4334, 0.29272, 0.63223, 0.41626], "pine_snow": [0.64277, 0.29761, 0.79395, 0.41626], "fuda": [0.00527, 0.16772, 0.2541, 0.24829], "mote": [0.80449, 0.37085, 0.84082, 0.41626], "snowcap": [0.26465, 0.20288, 0.46348, 0.24829], "beam": [0.47402, 0.20679, 0.72285, 0.24829], "foot": [0.85137, 0.38647, 0.9002, 0.41626]};
  let atlasD = null, matD = null; const dojoMat = () => matD || (atlasD = tex('pl/dojo.webp', { aniso: 4 }), matD = solidMat(atlasD));

  /* ---------- the home dojo: a quiet hall. Paper doors with the garden's shadow on them, dark timber, a polished floor that gives back the light ---------- */
  const ROOMD = { x0: -370, x1: 1010, z0: -260, z1: 330, bay: 138 };
  /* paper doors lit from outside, bamboo moving on some of them */
  function paperMat() { const r = RC_D.leafsh; return new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: atlasD } }, vertexShader: `attribute vec3 col; attribute vec4 aw; varying vec2 vUv; varying vec3 vC,vW; varying vec4 vA; void main(){ vUv=uv; vC=col; vA=aw; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vC,vW; varying vec4 vA; uniform sampler2D map; uniform vec3 eye; uniform float t; ${HAZE} ${LAMP}
      void main(){ vec3 q=texture2D(map,vUv).rgb; float paper=smoothstep(.62,.80,q.b+.08)*step(.235,vA.y); vec2 b=vA.xy; b.x+=sin(t*.55+vA.w+b.y*1.7)*.022*b.y+sin(t*1.3+b.y*5.)*.006; vec2 r0=vec2(${r[0]},${r[1]}), r1=vec2(${r[2]},${r[3]}); vec2 u=mix(r0,r1,clamp(vec2(b.x*.94+.03,b.y*.94+.03),0.,1.));
        float s=(texture2D(map,u).a+texture2D(map,u+vec2(.004,.003)).a+texture2D(map,u+vec2(-.004,.004)).a+texture2D(map,u+vec2(.001,-.005)).a)*.25*vA.z;
        vec3 wood=q*vC*vec3(.66,.60,.55), pap=mix(vec3(.80,.72,.58),vec3(1.,.955,.84),smoothstep(.15,.85,1.-abs(vA.y-.62)*1.25))*(.72+.28*q); pap*=vC; pap*=1.-s*.30; vec3 c=mix(wood,pap,paper); vec2 d=vW.xz-eye.xz; c=mix(c,haze(d),smoothstep(400.,1900.,length(d))*.5); gl_FragColor=vec4(c,1.); }` }) }
  function dojo() {
    const G = new THREE.Group(), mat = dojoMat(), K = builder(RC_D), N = builder(RC_D), P = builder(RC_D), C2 = builder(RC_D), { rnd } = K, R = ROOMD, { x0, x1, z0, z1, bay } = R;
    /* paper doors go in their own list: local place on the door in aw.xy, how much shadow in aw.z */
    const paper = (a, b, y0, y1, k, sh, ph) => { const r = RC_D.shoji, v = [[a, y0, 0, 0], [b, y0, 1, 0], [b, y1, 1, 1], [a, y1, 0, 1]].map(([q, y, u, w]) => [new P.V3(q[0], y, q[1]), [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * w], [u, w, sh, ph]]); P.quad(v.map(e => e[0]), v.map(e => e[1]), k, v.map(e => e[2])) };
    const DK = [.80, .76, .74], top = 226;
    /* one bay of wall: kind S paper doors, B boards with racks above */
    const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const bayWall = (Q, a, b, kind, o = {}) => { const k = o.k || 1, kk = [k, k, k], nx = (b[1] - a[1]), nz = -(b[0] - a[0]), L = Math.hypot(nx, nz), off = (q, d) => [q[0] - nx / L * d, q[1] - nz / L * d];
      if (kind === 'S') paper(a, b, 8, 150, kk, o.sh || 0, o.ph || 0); else { Q.wall('boards', a, b, 8, 66, [.92 * k, .88 * k, .84 * k]); Q.wall('plaster', a, b, 66, 150, [.86 * k, .83 * k, .78 * k], [0, 0, 1, .75]) }
      Q.wall('plaster', a, b, 160, 214, [.82 * k, .79 * k, .74 * k], [o.ph ? .1 : 0, .1, o.ph ? 1 : .9, 1]); return off };
    const xs = Array.from({ length: 11 }, (_, i) => x0 + i * bay), kinds = 'SSBSSSSBSS';
    for (let i = 0; i < 10; i++) { const a = [xs[i], z0], b = [xs[i + 1], z0]; bayWall(K, a, b, kinds[i], { sh: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1][i], ph: i * 1.7 });
      bayWall(N, [xs[i + 1], z1], [xs[i], z1], i % 4 === 2 ? 'B' : 'B', { k: .78, ph: i }) }
    for (const x of xs) { K.box(x, top / 2, z0 + 1, 11, top, 11, 'post', DK, { ol: .7 }); N.wall('post', [x + 6, z1 - 3], [x - 6, z1 - 3], 0, top, [.62, .58, .56]) }
    const long = (Q, z, near) => { for (const [y, h, d] of [[4, 8, 12], [155, 11, 12], [219, 15, 15]]) for (let i = 0; i < 5; i++) { const a = xs[i * 2], b = xs[i * 2 + 2]; near ? Q.wall('beam', [b, z - 4], [a, z - 4], y - h / 2, y + h / 2, [.70, .66, .63]) : Q.box((a + b) / 2, y, z + 2, b - a, h, d, 'beam', DK, { ol: .6 }) } };
    long(K, z0); long(N, z1, 1);
    /* the far end, which first person looks at: pale paper behind him, the scroll in its alcove on your right */
    const zs = [z0, -100, 0, 100, 250, z1];
    for (const [xx, far] of [[x1, 1], [x0, 0]]) { const E = (za, zb) => far ? [[xx, za], [xx, zb]] : [[xx, zb], [xx, za]], s = far ? -1 : 1;
      for (const [za, zb, kd, sh, ph] of far ? [[zs[0], zs[1], 'S', 1, 3], [zs[1], zs[2], 'S', 0, 0], [zs[2], zs[3], 'S', 0, 1], [zs[4], zs[5], 'B', 0, 0]] : [[zs[0], zs[1], 'B', 0, 0], [zs[1], zs[2], 'S', 0, 2], [zs[2], zs[3], 'S', 1, 5], [zs[3], zs[4], 'S', 0, 1], [zs[4], zs[5], 'B', 0, 0]]) { const [a, b] = E(za, zb); bayWall(K, a, b, kd, { sh, ph }) }
      for (const z of zs) K.box(xx + s, top / 2, z, 12, top, 12, 'post', DK, { ol: .8 });
      for (const [y, h] of [[4, 8], [155, 12], [219, 16]]) for (const [za, zb] of [[z0, -5], [-5, 250], [250, z1]]) { if (far && y === 4 && za === -5) { K.box(xx + s * 2, y, 47, 12, h, 105, 'beam', DK, { ol: .6 }); continue } K.box(xx + s * 2, y, (za + zb) / 2, 12, h, zb - za, 'beam', DK, { ol: .6 }) } }
    /* alcove */
    { const xb = x1 + 42; K.wall('alcove', [xb, 100], [xb, 250], 14, 150, [.80, .76, .70]); K.wall('plaster', [x1, 100], [xb, 100], 14, 150, [.62, .58, .52]); K.wall('plaster', [xb, 250], [x1, 250], 14, 150, [.52, .48, .44]); K.box(x1 + 20, 9, 175, 46, 12, 150, 'beam', [1.0, .9, .82], { ol: .8 }); K.wall('scroll', [xb - 3, 138], [xb - 3, 178], 42, 144, [1, .98, .94]);
      K.box(x1 + 16, 21, 158, 16, 3, 58, 'beam', [.55, .45, .42], { ol: .5 }); for (const z of [138, 178]) K.box(x1 + 16, 30, z, 8, 16, 3, 'beam', [.5, .42, .4], { ol: .5 }); K.pole([x1 + 14, 36, 122], [x1 + 14, 37, 196], 1.6, 1.3, [.5, .28, .24], 6, .6); K.pole([x1 + 17, 29, 128], [x1 + 17, 30, 190], 1.5, 1.2, [.34, .34, .40], 6, .6);
      K.pole([x1 + 20, 15, 222], [x1 + 20, 34, 222], 6, 4, [.62, .66, .70], 8, .7); for (const [dz, h, dx] of [[-14, 40, -4], [3, 54, 2], [16, 36, 4]]) K.pole([x1 + 20, 34, 222], [x1 + 20 + dx, 34 + h, 222 + dz], .7, .3, [.42, .34, .26], 4, .4) }
    /* boards: everyone's name, practice swords on pegs */
    const rack = (a, b, y, n, ph) => { const P0 = along(a, b, .12), P1 = along(a, b, .88), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ix = -dz / L * -1, iz = dx / L; for (const t of [.25, .75]) { const q = along(a, b, t); K.box(q[0] + (dz ? -Math.sign(dz) * 5 : 0), y + n * 5, q[1] + (dx ? Math.sign(dx) * 5 : 0), dz ? 6 : 5, n * 11 + 6, dx ? 6 : 5, 'post', [.7, .62, .58], { ol: .6 }) }
      for (let i = 0; i < n; i++) { const yy = y + i * 11, o = 9, e = rnd(-.04, .04), A = along(a, b, .14 + e), B = along(a, b, .86 + e), sx = dz ? -Math.sign(dz) * o : 0, sz = dx ? Math.sign(dx) * o : 0, c = i % 2 ? [1.28, 1.14, .84] : [.86, .62, .44]; const M = along(A, B, .24); K.pole([A[0] + sx, yy, A[1] + sz], [M[0] + sx, yy + .4, M[1] + sz], 1.7, 1.7, i % 2 ? [1.3, 1.24, 1.1] : c, 6, .5); K.pole([M[0] + sx, yy + .4, M[1] + sz], [B[0] + sx, yy + 2, B[1] + sz], 1.5, 1.0, c, 6, .5) } };
    for (const i of [2, 7]) { const a = [xs[i], z0], b = [xs[i + 1], z0]; rack(a, b, 76, i === 2 ? 3 : 3, i); K.wall('fuda', [a[0] + 12, z0 + 5], [b[0] - 12, z0 + 5], 116, 147, [.96, .93, .88]) }
    /* drum and a tub of bamboo swords by the near wall, hanging lanterns at the far end */
    { const x = -286, z = -214; K.box(x, 15, z, 46, 6, 40, 'beam', DK); for (const d of [-17, 17]) { K.box(x + d, 30, z, 5, 32, 34, 'post', DK) } K.pole([x - 2, 62, z - 24], [x - 2, 62, z + 24], 27, 27, [.72, .36, .26], 16, .9); K.wall('drum', [x - 30, z + 25], [x + 26, z + 25], 34, 90, [1, .97, .92]) }
    { const x = 962, z = -214; K.pole([x, 0, z], [x, 34, z], 13, 15, [.72, .56, .42], 10, .8); for (let i = 0; i < 7; i++) { const a = i * 1.1, r = 8; K.pole([x + Math.cos(a) * r, 8, z + Math.sin(a) * r], [x + Math.cos(a) * (r + 8), 104 + i % 3 * 5, z + Math.sin(a) * (r + 5)], 1.6, 1.1, i % 3 ? [1.25, 1.12, .82] : [.8, .58, .42], 6, .5) } }
    for (const [x, z] of [[930, -150], [930, 150]]) { K.pole([x, 246, z], [x, 205, z], .5, .5, [.3, .26, .24], 4, 0); K.hang('lantern', x, z, 26, 37, 206, [1.62, 1.6, 1.56], 1.6, { fx: 200 }) }
    /* the roof timbers: only drawn while the eye is below them */
    C2.quad([new C2.V3(x0, 262, z0), new C2.V3(x1, 262, z0), new C2.V3(x1, 262, z1), new C2.V3(x0, 262, z1)], [C2.at(RC_D.boards, 0, 0), C2.at(RC_D.boards, 1, 0), C2.at(RC_D.boards, 1, 1), C2.at(RC_D.boards, 0, 1)], [.40, .36, .34]);
    for (const x of xs) C2.box(x, 243, (z0 + z1) / 2, 13, 17, z1 - z0, 'beam', [.60, .55, .52], { ol: .7 }); for (const z of [-110, 40, 190]) C2.box((x0 + x1) / 2, 256, z, x1 - x0, 9, 9, 'beam', [.5, .46, .43], { ol: 0 });
    const roof = C2.done(mat), nearW = N.done(mat)[0]; nearW.material = mat.clone(); nearW.material.uniforms = mat.uniforms; nearW.material.side = THREE.FrontSide; const pap = P.done(paperMat())[0];
    /* floor */
    const ft = TL.load(dir + 'pl/floor.webp' + IMGV); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.anisotropy = 8; const fm = new THREE.MeshToonMaterial({ color: 0xffffff, map: ft, gradientMap: grad, fog: false });
    fm.onBeforeCompile = s => { Object.assign(s.uniforms, U, { nz: nz() }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D nz; uniform vec3 eye; ${HAZE}
          float bayS(float x){ float a=abs(x-(-25.)), b=abs(x-665.); return .10+.90*smoothstep(58.,84.,a)*smoothstep(58.,84.,b); }
          float band(float h){ return smoothstep(30.,62.,h)*smoothstep(168.,132.,h); }`)
        .replace('#include <map_fragment>', `vec2 gp=vWp.xz; vec3 gw=texture2D(map,gp*vec2(1./360.,1./202.)).rgb; vec4 gn=texture2D(nz,gp*vec2(.0016,.0046)); gw=mix(vec3(dot(gw,vec3(.35,.5,.15))),gw,.55); gw=pow(mix(gw,vec3(.52,.47,.41),.30),vec3(1.3))*vec3(.43,.345,.285)*(.86+.28*gn.r); gw*=.80+.20*smoothstep(0.,120.,min(gp.y+260.,330.-gp.y)); diffuseColor.rgb*=gw;`)
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
          vec3 fV=normalize(vWp-eye), fR=vec3(fV.x+(gn.g-.5)*.05,-fV.y,fV.z+(gn.r-.5)*.05); float fz=fR.z<0.?(-260.-gp.y)/fR.z:1e5, fx=fR.x>0.?(1010.-gp.x)/fR.x:(-370.-gp.x)/fR.x; float ft=min(fz,fx), fh=fR.y*ft; vec2 fq=gp+fR.xz*ft; float fl=band(fh)*(fz<fx?bayS(fq.x):smoothstep(108.,92.,fq.y)*(fR.x>0.?1.:smoothstep(-108.,-92.,fq.y)));
          float fk=pow(1.-abs(fV.y),2.5)*exp(-ft*.0011); vec3 glow=vec3(1.,.90,.70); gl_FragColor.rgb+=glow*fl*fk*.62*(.7+.6*gn.g);
          float fd=(gp.y+260.)/150.; float fsx=gp.x-fd*46.; float pat=bayS(fsx)*smoothstep(1.,.72,fd)*smoothstep(.02,.16,fd); vec2 grid=vec2(fract((fsx+370.)/17.25),fract(fd*5.)); pat*=(.55+.45*smoothstep(.04,.14,grid.x)*smoothstep(.96,.86,grid.x)*smoothstep(.03,.12,grid.y))*smoothstep(.03,.07,fract((fsx+370.)/138.))*smoothstep(.97,.93,fract((fsx+370.)/138.)); gl_FragColor.rgb+=glow*pat*.17;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(gp-eye.xz),smoothstep(500.,1700.,distance(gp,eye.xz))*.4);`) };
    const fg = new THREE.PlaneGeometry(1400, 1700); fg.rotateX(-Math.PI / 2); fg.translate((x0 + x1) / 2, -.5, z0 + 850); const fl = new THREE.Mesh(fg, fm); fl.receiveShadow = true;
    const motes = Array.from({ length: 22 }, (_, i) => { const a = rnd(0, 6), x = rnd(-250, 900), z = rnd(-235, -120), y = rnd(30, 170), s = rnd(.9, 1.9); return { n: 'mote', k: [1, .96, .84], at: t => [x + Math.sin(t * .11 + a) * 40, y + Math.sin(t * .17 + a * 2) * 22, z + Math.cos(t * .09 + a) * 16, s, s, 0] } }), MV = movers(mat, RC_D, motes);
    G.add(fl, ...K.done(mat), pap, nearW, ...roof, MV); G.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix() });
    return { G, sky: { position: { copy() { } }, updateMatrix() { } }, sunAz: 0, sunEl: 0, hazeA: 0xa8967a, hazeB: 0xb8a482, fog: 0x3a2e22, amb: [.94, .90, .86], movers: [MV], onTick: cam => { const v = cam.position.y < 234; roof[0].visible = roof[1].visible = v }, light: { sun: .95, hemi: 1, rim: .8, tone: 0xfff0d8 }, info: { floor: { x0: -330, x1: 970, z: 80 }, edge: (x, z) => Math.min(z - z0, z1 - z, x - x0, x1 - x), ground: fl, sea: null } };
  }

  /* ---------- the dojo's front gate: a winter night with lanterns lit; at dawn the doors stand open ----------
     The one who waits sits at (300, 0) facing +x; the doors are at x = 620 */
  function gate(dawn) {
    const G = new THREE.Group(), mat = dojoMat(), K = builder(RC_D), { rnd, V3 } = K, GX = 620, SN = dawn ? [1.0, .97, .95] : [1, 1, 1];
    const S = sky('lay/bokuden_far.jpg', dawn ? { hor: .30, span: 60, rep: 4, off: .2, tint: 0xe8dce0, top: 0xa9b6c8, sun: 0xffe2b0, water: 0xd9d6da, disc: .036 } : { hor: .30, span: 60, rep: 4, off: .2, tint: 0x8ea2c4, top: 0x2a3654, sun: 0xf3eedb, water: 0x6a7890, disc: .034, mul: [.30, .36, .52] });
    /* snow on the ground, trodden along the middle */
    const gm = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, fog: false });
    gm.customProgramCacheKey = () => 'snow' + (dawn ? 1 : 0); gm.onBeforeCompile = s => { Object.assign(s.uniforms, U, { nz: nz() }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D nz; uniform vec3 eye; ${HAZE} ${LAMP}`)
        .replace('#include <map_fragment>', `vec2 gp=vWp.xz; vec4 n1=texture2D(nz,gp*.0019), n2=texture2D(nz,gp*.0076+.3); float path=smoothstep(64.,30.,abs(gp.y)+(n1.r-.5)*26.)*step(gp.x,620.); vec3 sn=mix(vec3(.80,.85,.92),vec3(.97,.98,1.),smoothstep(.3,.7,n1.r)); sn=mix(sn,vec3(.60,.66,.76),smoothstep(.52,.8,n2.g)*.34); sn=mix(sn,vec3(.55,.59,.67)*(.8+.4*n2.r),path*.42); diffuseColor.rgb*=sn*sn;`)
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\n gl_FragColor.rgb*=min(lit(vWp),vec3(1.5))*${dawn ? "1.0" : "1.25"}; gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(gp-eye.xz),smoothstep(500.,1900.,distance(gp,eye.xz))*.85);`) };
    const gg = new THREE.PlaneGeometry(3600, 3600); gg.rotateX(-Math.PI / 2); gg.translate(700, -.5, 0); const L = new THREE.Mesh(gg, gm); L.receiveShadow = true;
    const cap = (a, b, y, h, k = SN, flip) => K.wall('snowcap', a, b, y, y + h, k, flip ? [0, 1, 1, .1] : [0, .1, 1, 1]);
    /* posts, lintels, threshold and stone steps */
    for (const z of [-84, 84]) { K.box(GX, 96, z, 20, 192, 20, 'post', [1.05, .98, .92], { ol: 1.1 }); K.box(GX, 8, z, 30, 16, 30, 'plaster', [.62, .64, .68], { ol: 1 }); K.box(GX + 74, 92, z, 15, 184, 15, 'post', [.8, .74, .7], { ol: 1 }) }
    K.box(GX, 184, 0, 24, 20, 262, 'beam', [1.05, .98, .92], { ol: 1.1 }); K.box(GX - 2, 207, 0, 18, 12, 236, 'beam', [.9, .84, .8], { ol: 1 }); K.box(GX, 5, 0, 16, 10, 150, 'beam', [.8, .75, .72], { ol: .8 });
    K.box(GX - 34, 3, 0, 50, 7, 196, 'plaster', [.70, .73, .78], { ol: .9 }); K.box(GX - 74, 1, 0, 34, 4, 220, 'plaster', [.66, .69, .75], { ol: .9 });
    /* the two leaves: shut at night, swung inward at dawn */
    for (const s of [-1, 1]) { const th = dawn ? 1.32 : 0, px = GX + 2, pz = s * 74, c = Math.cos(th), q = Math.sin(th), P = (u, d) => [px + u * q + d * c, pz - s * u * c], k = [1.02, .96, .90]; const a = P(0, 0), b = P(73, 0); s < 0 ? K.wall('door', a, b, 9, 174, k) : K.wall('door', b, a, 9, 174, k); const a2 = P(0, 5), b2 = P(73, 5); K.wall('boards', s < 0 ? b2 : a2, s < 0 ? a2 : b2, 9, 174, [.6, .55, .52]) }
    /* roof: two slopes, the eaves lifting at their ends, snow lying on the tiles */
    { const Wz = 186, n = 12, lift = z => 13 * Math.pow(Math.abs(z) / Wz, 3.2), ry = 292, F = [-78, 218], BK = [150, 218], Rx = 36, pt = (z, t, e, y) => new V3(GX + e[0] + (Rx - e[0]) * t, e[1] + y + lift(z) * (1 - t * .5) + (ry - e[1]) * (t * .78 + t * t * .22), z), r = RC_D.tiles, sr = RC_D.snowcap;
      for (const [e, side] of [[F, 1], [BK, -1]]) for (let i = 0; i < n; i++) { const za = -Wz + 2 * Wz * i / n, zb = -Wz + 2 * Wz * (i + 1) / n, u0 = (i % 2) * .5, u1 = u0 + .5; for (let j = 0; j < 4; j++) { const t0 = j / 4, t1 = (j + 1) / 4, q = side > 0 ? [[za, t0, u0], [zb, t0, u1], [zb, t1, u1], [za, t1, u0]] : [[zb, t0, u1], [za, t0, u0], [za, t1, u0], [zb, t1, u1]]; K.quad(q.map(([z, t]) => pt(z, t, e, 0)), q.map(([, t, u]) => K.at(r, u, (t * 2) % 1.0001 === 0 && t > 0 && t === t1 ? 1 : (t * 2) % 1)), [1.02, 1.03, 1.06]) }
          /* the snow starts a little above the eave, with a soft wavy lower edge */
          const s0 = .10, s1 = .34, w = (i % 4) / 4, qa = side > 0 ? [za, zb] : [zb, za], uu = side > 0 ? [w, w + .25] : [w + .25, w]; K.quad([pt(qa[0], s0, e, 2), pt(qa[1], s0, e, 2), pt(qa[1], s1, e, 3.4), pt(qa[0], s1, e, 3.4)], [K.at(sr, uu[0], 1), K.at(sr, uu[1], 1), K.at(sr, uu[1], .15), K.at(sr, uu[0], .15)], SN); K.quad([pt(qa[0], s1, e, 3.4), pt(qa[1], s1, e, 3.4), pt(qa[1], 1, e, 5), pt(qa[0], 1, e, 5)], [K.at(sr, uu[0], .15), K.at(sr, uu[1], .15), K.at(sr, uu[1], .35), K.at(sr, uu[0], .35)], SN);
          if (side > 0) { const A = pt(za, 0, e, 0), B = pt(zb, 0, e, 0), dn = (p, d, x = 0) => new V3(p.x + x, p.y - d, p.z); K.quad([dn(A, 8), dn(B, 8), B, A], [K.at(RC_D.beam, 0, 0), K.at(RC_D.beam, .2, 0), K.at(RC_D.beam, .2, 1), K.at(RC_D.beam, 0, 1)], [.62, .60, .60]); const C = pt(za, .9, e, -14), D = pt(zb, .9, e, -14); K.quad([dn(B, 8), dn(A, 8), C, D], [K.at(RC_D.boards, 0, 0), K.at(RC_D.boards, .3, 0), K.at(RC_D.boards, .3, 1), K.at(RC_D.boards, 0, 1)], [.52, .48, .46]); for (const f of [.25, .75]) { const z = za + (zb - za) * f, p0 = pt(z, .01, e, -11), p1 = pt(z, .55, e, -11); K.pole([p0.x, p0.y, z], [p1.x, p1.y, z], 2.6, 2.6, [.78, .72, .68], 4, .6) } } }
      for (let i = 0; i < 6; i++) { const za = -Wz + 2 * Wz * i / 6, zb = -Wz + 2 * Wz * (i + 1) / 6, y = ry + 7; K.box(GX + Rx, y + lift((za + zb) / 2) * .5, (za + zb) / 2, 17, 15, zb - za, 'tiles', [.9, .92, .96], { ol: 1, face: 1 }) } cap([GX + Rx - 9, -Wz], [GX + Rx - 9, 0], ry + 10, 14); cap([GX + Rx - 9, 0], [GX + Rx - 9, Wz], ry + 10, 14);
      for (const s of [-1, 1]) { const z = s * (Wz - 8); K.quad([new V3(GX + F[0] + 20, 226, z), new V3(GX + BK[0] - 20, 226, z), new V3(GX + Rx, ry, z), new V3(GX + Rx, ry, z)], [K.at(RC_D.boards, 0, 0), K.at(RC_D.boards, 1, 0), K.at(RC_D.boards, .5, 1), K.at(RC_D.boards, .5, 1)], [.7, .66, .63]) } }
    /* the name board and two lanterns */
    K.box(GX - 17, 203, 0, 5, 38, 74, 'beam', [.8, .75, .7], { ol: 1 }); K.wall('sign', [GX - 20.5, -36], [GX - 20.5, 36], 185, 221, dawn ? [1, 1, .98] : [1.35, 1.24, 1.1]);
    const LZ = 104; for (const z of [-LZ, LZ]) { K.pole([GX - 20, 178, z], [GX - 20, 166, z], .7, .7, [.4, .36, .34], 4, 0); K.hang('lantern', GX - 20, z, 30, 43, 168, dawn ? [1.1, 1.06, 1.02] : [1.72, 1.7, 1.66], 1.8, { fx: 0 }) }
    /* walls either side, tiled and capped with snow */
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const za = s * (96 + i * 150), zb = s * (246 + i * 150), a = Math.min(za, zb), b = Math.max(za, zb), x = GX + 12; K.wall('boards', [x, a], [x, b], 0, 46, [.9, .86, .84]); K.wall('plaster', [x, a], [x, b], 46, 118, [.98, .97, .96]); K.box(x + 3, 46, (a + b) / 2, 8, 5, b - a, 'beam', [.85, .8, .76], { ol: .7 }); K.box(x, 60, zb, 11, 120, 11, 'post', [.95, .9, .85], { ol: .9 });
      const r = RC_D.tiles; K.quad([new V3(x - 24, 116, a), new V3(x - 24, 116, b), new V3(x + 6, 138, b), new V3(x + 6, 138, a)], [K.at(r, 0, 0), K.at(r, 1, 0), K.at(r, 1, .6), K.at(r, 0, .6)], [1, 1.02, 1.05]); K.quad([new V3(x - 24, 111, a), new V3(x - 24, 111, b), new V3(x - 24, 117, b), new V3(x - 24, 117, a)], [K.at(RC_D.beam, 0, 0), K.at(RC_D.beam, 1, 0), K.at(RC_D.beam, 1, 1), K.at(RC_D.beam, 0, 1)], [.6, .6, .62]); cap([x - 12, a], [x - 12, b], 125, 21); cap([x - 20, a], [x - 20, b], 117, 9) }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) cap([GX + 2, s < 0 ? -110 - (i + 1) * 150 : 110 + i * 150], [GX + 2, s < 0 ? -110 - i * 150 : 110 + (i + 1) * 150], -1, 11);
    /* a stone lantern under snow, a pine reaching over the wall, pines and hills behind */
    { const x = 520, z = 158, st = [.66, .69, .74]; K.box(x, 5, z, 30, 10, 30, 'plaster', st, { ol: 1 }); K.pole([x, 10, z], [x, 48, z], 6.5, 5.5, [1.12 * .62, .7, .76], 8, .9); K.box(x, 52, z, 24, 8, 24, 'plaster', st, { ol: 1 }); K.box(x, 65, z, 17, 18, 17, 'plaster', [.55, .57, .62], { ol: .9 }); K.wall('mote', [x - 9, z - 5], [x - 9, z + 5], 60, 70, dawn ? [.5, .46, .44] : [1.75, 1.35, .8]); K.box(x, 78, z, 36, 8, 36, 'plaster', st, { ol: 1 }); K.box(x, 87, z, 22, 10, 22, 'plaster', st, { ol: 1 }); cap([x - 19, z - 20], [x - 19, z + 20], 79, 11); cap([x - 12, z - 12], [x - 12, z + 12], 91, 9) }
    K.card('pine_snow', 700, -214, 330, 250, { fx: 100, fz: 0, y: 30 }); K.card('pine_snow', 740, 300, 300, 226, { fx: 100, fz: 0, y: 40, flip: 1 }); K.card('isleA_snow', 1500, -420, 1180, 470, { fx: 100, fz: 0, y: -20 }); K.card('isleA_snow', 1620, 620, 1080, 430, { fx: 100, fz: 0, y: -10, flip: 1 });
    if (dawn) { /* through the open gate: the hall across a small court, its paper doors lit */
      const x = 1010; for (let i = -3; i < 3; i++) K.wall('shoji', [x, i * 92], [x, (i + 1) * 92], 22, 132, [1.72, 1.62, 1.4]); K.box(x - 8, 14, 0, 40, 14, 580, 'beam', [1, .92, .86], { ol: 1 }); for (let i = -3; i <= 3; i++) K.box(x - 4, 76, i * 92, 9, 126, 9, 'post', [.9, .82, .76], { ol: .8 }); K.box(x - 4, 140, 0, 12, 14, 580, 'beam', [.9, .82, .76], { ol: 1 });
      for (let i = 0; i < 5; i++) { const a = -300 + i * 120, b = a + 120, r = RC_D.tiles; K.quad([new V3(x - 50, 150, a), new V3(x - 50, 150, b), new V3(x + 120, 236, b), new V3(x + 120, 236, a)], [K.at(r, 0, 0), K.at(r, 1, 0), K.at(r, 1, 1), K.at(r, 0, 1)], [1, 1, 1.05]); cap([x - 46, a], [x - 46, b], 148, 26); K.wall('snowcap', [x + 20, a], [x + 20, b], 178, 246, SN, [0, .1, 1, .6]) } }
    /* prints leading up to where he kneels */
    for (let i = 0; i < 12; i++) K.flat('foot', 30 + i * 21, (i % 2 ? 5 : -5) + Math.sin(i * .7) * 4, 15, 7, Math.PI + .05, dawn ? [.72, .78, .92] : [.62, .72, .98], .1);
    G.add(S, L, ...K.done(mat));
    /* snow falling: points that wrap round the eye */
    const n = dawn ? 150 : 520, ps = new Float32Array(n * 3), rs = new Float32Array(n); for (let i = 0; i < n; i++) { ps[i * 3] = rnd(0, 900); ps[i * 3 + 1] = rnd(0, 420); ps[i * 3 + 2] = rnd(0, 800); rs[i] = rnd() } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(ps, 3)); sg.setAttribute('rd', new THREE.BufferAttribute(rs, 1));
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, px: { value: 900 }, col: { value: dawn ? new THREE.Vector4(1, .95, .84, .75) : new THREE.Vector4(.95, .97, 1, .92) } }, vertexShader: `attribute float rd; uniform float t,px; uniform vec3 eye; varying float vA; void main(){ vec3 s=vec3(900.,420.,800.), p=position; p.y-=t*(${dawn ? '14.' : '30.'}+22.*rd); p.x+=sin(t*(.4+rd*.6)+rd*40.)*16.-t*7.; p.z+=cos(t*(.35+rd*.5)+rd*23.)*18.+t*5.; vec3 c=vec3(eye.x+330.,190.,eye.z); p=mod(p-c,s)-s*.5+c; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; gl_PointSize=min(px*(1.5+2.2*rd)/max(d,1.),px*.016); vA=smoothstep(40.,110.,d)*smoothstep(900.,500.,d); }`,
      fragmentShader: `precision mediump float; varying float vA; uniform vec4 col; void main(){ float r=length(gl_PointCoord-.5); float a=smoothstep(.5,.28,r)*vA*col.a; if(a<.01) discard; gl_FragColor=vec4(col.rgb,a); }` });
    const SP = new THREE.Points(sg, sm); SP.frustumCulled = false; SP.renderOrder = 5; G.add(SP); G.traverse(o => { o.matrixAutoUpdate = o === S; o.updateMatrix() });
    const V2 = new THREE.Vector2(); SP.onBeforeRender = r => { sm.uniforms.px.value = r.getDrawingBufferSize(V2).y };
    return { G, sky: S, sunAz: dawn ? Math.PI / 2 + .12 : Math.PI / 2 + .20, sunEl: dawn ? .30 : .47, hazeA: dawn ? 0xcfd3dc : 0x27314a, hazeB: dawn ? 0xf6d9b6 : 0x46506c, fog: dawn ? 0xcfd3dc : 0x27314a, amb: dawn ? [.96, .93, .95] : [.34, .40, .56], lamps: dawn ? [[GX + 120, 70, 0, .55], [0, 0, 0, 0]] : [[GX - 34, 142, -LZ, .95], [GX - 34, 142, LZ, .95]], lampC: dawn ? [1, .74, .46] : [1, .56, .28], movers: [], light: dawn ? { sun: .85, hemi: .95, rim: .9, tone: 0xffe2c0 } : { sun: .26, hemi: .50, rim: .75, tone: 0xaec2f0 }, info: { floor: { x0: -200, x1: GX - 90, z: 80 }, edge: () => 1e3, ground: L, sea: null } };
  }

  /* before the master takes him in he wears plain undyed clothes, no crest: the same model with its blue cloth re-dyed grey-brown (Jan 2) */
  const PLN = new Map(), plainOf = t => { if (PLN.has(t)) return PLN.get(t); const im = t && t.image; if (!im || !im.width) return null; const w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, w, h), p = d.data, W = w + 1, S = [0, 1, 2, 3].map(() => new Float64Array(W * (h + 1)));
    const blue = i => p[i + 3] > 40 && p[i + 2] - p[i] > 7 && p[i + 2] >= p[i + 1]; for (let y = 0; y < h; y++) { const r = [0, 0, 0, 0]; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (blue(i) && p[i] < 105) { r[0]++; r[1] += p[i]; r[2] += p[i + 1]; r[3] += p[i + 2] } for (let k = 0; k < 4; k++) S[k][(y + 1) * W + x + 1] = S[k][y * W + x + 1] + r[k] } }
    const box = (k, x, y, q) => { const a = Math.max(0, x - q), b = Math.min(w, x + q), e = Math.max(0, y - q), f = Math.min(h, y + q); return S[k][f * W + b] - S[k][e * W + b] - S[k][f * W + a] + S[k][e * W + a] }, lit = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (p[i + 3] > 200 && p[i] > 84 && p[i] - p[i + 2] < 12 && box(0, x, y, 52) > 52 * 52 * 2) for (let a = -4; a < 5; a++) for (let b = -4; b < 5; b++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) lit[(y + b) * w + x + a] = 1 }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, m = lit[y * w + x]; if (!m && !blue(i)) continue; let r = p[i], n = p[i + 1], b = p[i + 2]; if (m) { const q = box(0, x, y, 46) || 1; r = box(1, x, y, 46) / q; n = box(2, x, y, 46) / q; b = box(3, x, y, 46) / q } const L = r * .3 + n * .59 + b * .11, leg = x < 562 && y < 274, v = leg ? 8 + L * 1.32 : 10 + L * 2.05; p[i] = v; p[i + 1] = v * (leg ? .9 : .92); p[i + 2] = v * (leg ? .76 : .78) }
    g.putImageData(d, 0, 0); const q = t.clone(); q.source = new THREE.Source(c); q.needsUpdate = true; PLN.set(t, q); return q };
  const redress = (A, L) => A.traverse(o => { const m = o.isMesh && o.visible && o.material; if (m && m.map && m.map.image && m.map.image.width > 900 && m.gradientMap) { const q = plainOf(m.map); if (q && q !== m.map) { L.push([m, m.map]); m.map = q } } });
  /* ---------- story pages: the place itself behind the words, with the people who are there. d3.js calls drawStory() in place of the fight ---------- */
  const idle = (id, x, o) => Object.assign({ id, x, act: '', hp: 1, el: 0 }, o), X0 = wx => (wx - 320) / 1.5 + 300; /* world place -> the game's own x */
  const EASE = t => 1 - Math.exp(-t * .22);
  const STORY = {
    road: { place: 'jubei', a: 'me', b: 'shifu', ax: 250, bx: 1400, bare: 1, hideB: 1, cam: (u, w) => w ? { p: [60 + 50 * u, 92, -46], l: [620, 96, 14], f: 34 } : { p: [-30 + 60 * u, 104, -44], l: [600, 112, 10], f: 46 } },
    duel: { place: 'jubei', a: 'ittosai', b: 'jubei', ax: 268, bx: 470, real: 1, front: 2, cam: (u, w) => w ? { p: [352 + 26 * u, 62, 560], l: [368, 78, 0], f: 24 } : { p: [350 + 30 * u, 66, 720], l: [368, 96, 0], f: 36 } },
    gate: { place: 'gate', a: 'me', b: 'shifu', ax: 300, bx: 1400, sit: 1, hideB: 1, cam: (u, w) => w ? { p: [70 + 46 * u, 74, -58], l: [620, 112, 16], f: 34 } : { p: [-16 + 50 * u, 66, -40], l: [600, 118, 6], f: 47 } },
    dawn: { place: 'dawn', a: 'me', b: 'shifu', ax: 300, bx: 596, sit: 1, stand: 1, cam: (u, w) => w ? { p: [90 + 40 * u, 72, -52], l: [620, 92, 8], f: 32 } : { p: [30 + 52 * u, 64, -38], l: [600, 100, 4], f: 44 } },
    dojo: { place: 'dojo', a: 'genta', b: 'koharu', ax: 285, bx: 440, cam: (u, w) => w ? { p: [330 + 30 * u, 92, 300], l: [372, 74, 0], f: 36 } : { p: [150 + 24 * u, 120, 300], l: [366, 70, 0], f: 52 } },
    isle: { place: 'musashi', a: 'musashi', b: 'kojiro', ax: 262, bx: 478, real: 1, front: 1, cam: (u, w) => w ? { p: [352 + 26 * u, 52, 640], l: [368, 74, 0], f: 24 } : { p: [350 + 30 * u, 46, 760], l: [368, 92, 0], f: 36 } } };
  /* what the one watching hides behind: 1 rocks on the shore, 2 a clump of bamboo by the road */
  const FRONT = { 1: [() => builder(RC_M), () => MADE.musashi.mat, K => { K.rock(318, 560, 34, { sy: .8, sx: 1.25, k: .42, ry: 1.1 }); K.rock(452, 606, 32, { sy: .5, sx: 1.6, k: .38, ry: 2 }); for (const [x, z, w, h] of [[232, 600, 74, 44], [330, 606, 60, 34], [402, 600, 70, 40], [470, 612, 84, 48]]) K.card(x % 4 ? 'grass0' : 'grass1', x, z, w, h, { fx: x, fz: 1200, sway: 3, k: [.5, .5, .54], y: -2 }); }],
    2: [() => builder(RC_W), () => wildMat(), K => { const k = [.42, .44, .44]; for (const [x, z, r, la, le] of [[262, 322, 6.5, 3.1, .05], [276, 338, 5, .4, .04], [470, 330, 5.5, .2, .06], [248, 345, 7, 2.9, .03], [486, 346, 7, 5.9, .05]]) bamboo(K, x, z, 430, r, { la, lean: le, k, leaf: 4, l0: .30, fx: x, fz: 900, ls: .62 }); for (const [x, z, w] of [[272, 318, 74], [300, 340, 60], [452, 326, 70], [428, 344, 58], [352, 356, 60], [392, 360, 52]]) K.card(x % 4 ? 'brush0' : 'fern', x, z, w, w * .5, { fx: x, fz: 1200, sway: 2, k: [.46, .48, .44], y: -4 }) }] }, FM = {}; let frontOn = null;
  function inFront(scene, n) { if (frontOn && frontOn !== FM[n]) { scene.remove(frontOn); frontOn = null } if (!n || frontOn) return; if (!FM[n]) { const [mk, mat, f] = FRONT[n], K = mk(), g = new THREE.Group(); f(K); g.add(...K.done(mat())); g.traverse(o => { o.matrixAutoUpdate = false }); FM[n] = g } frontOn = FM[n]; scene.add(frontOn) }

  /* ========== places out of doors: one sheet of brush-drawn pieces (pl/wild.webp) shared by all of them ========== */
  const RC_W = /*ATLASW*/{"stalk": [0.00527, 0.61987, 0.0416, 0.99341], "grove0": [0.05215, 0.61987, 0.45098, 0.99341], "grove1": [0.46152, 0.61987, 0.86035, 0.99341], "crown": [0.00527, 0.40503, 0.2291, 0.60669], "spA": [0.23965, 0.43628, 0.43848, 0.60669], "spB": [0.44902, 0.43628, 0.64785, 0.60669], "rocktex": [0.6584, 0.44019, 0.85098, 0.60669], "planks": [0.00527, 0.26831, 0.2041, 0.39185], "grass0": [0.21465, 0.26831, 0.36348, 0.39185], "grass1": [0.37402, 0.26831, 0.52285, 0.39185], "fern": [0.5334, 0.28394, 0.68223, 0.39185], "brush0": [0.69277, 0.28394, 0.8916, 0.39185], "ribbon": [0.00527, 0.19409, 0.1541, 0.25513], "dust": [0.8709, 0.97144, 0.88848, 0.99341], "bleaf": [0.89902, 0.97534, 0.93535, 0.99341]};
  let atlasW = null, matW = null; const wildMat = () => matW || (atlasW = tex('pl/wild.webp', { aniso: 4 }), matW = solidMat(atlasW, 1));
  /* ground under them: a painted path along the fight, something growing outside it. o.path = GLSL for how far p is from the middle of the path */
  function earth(o) {
    const t = TL.load(dir + o.near); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 4; const v3 = c => `vec3(${c.map(e => e.toFixed(3)).join()})`;
    const m = new THREE.MeshToonMaterial({ color: 0xffffff, map: t, gradientMap: grad, fog: false }); m.customProgramCacheKey = () => 'earth-' + o.key;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { nz: nz() }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D nz; uniform vec3 eye; uniform float t; ${HAZE} ${LAMP} float pathd(vec2 p){ ${o.path} }`)
        .replace('#include <map_fragment>', `vec2 gp=vWp.xz; vec4 n1=texture2D(nz,gp*.0017), n2=texture2D(nz,vec2(gp.x*.8+gp.y*.6,gp.y*.8-gp.x*.6)*vec2(.0083,.0061)+.3); float pd=pathd(gp)+(n1.r-.5)*${(o.ragged || 46).toFixed(1)}+(n2.r-.5)*14.; float wild=smoothstep(-6.,16.,pd);
          vec3 g1=texture2D(map,gp*${o.scale || 'vec2(.0036,.0062)'}).rgb, g2=texture2D(map,(gp.yx+gp*.3)*vec2(.0016,.0026)+.4).rgb; vec3 gc=mix(g1,g2,smoothstep(.35,.65,n1.g)*${(o.mixk ?? .5).toFixed(2)})*${v3(o.tint)};
          gc=mix(gc,vec3(dot(gc,vec3(.34,.5,.16)))*vec3(1.05,1.,.86),.35); gc=mix(gc,vec3(.40,.365,.285),${(o.calm ?? .35).toFixed(2)}); vec3 mo=mix(${v3(o.wildA)},${v3(o.wildB)},smoothstep(.2,.85,n2.r*.4+n1.g*.6)); mo*=.82+.36*n2.g; gc=mix(gc,mo,wild*${(o.cover ?? .94).toFixed(2)}); gc*=1.-.30*smoothstep(14.,-2.,abs(pd-4.)); ${o.extra || ''} diffuseColor.rgb*=gc;`)
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\n ${o.lit || ''} gl_FragColor.rgb*=${o.lamps ? 'min(lit(vWp),vec3(1.9))' : 'amb'}; ${o.after || ''} gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(gp-eye.xz),smoothstep(${(o.h0 || 420).toFixed(1)},${(o.h1 || 1700).toFixed(1)},distance(gp,eye.xz))*${(o.hk || .88).toFixed(2)});`) };
    const g = new THREE.PlaneGeometry(4200, 4200); g.rotateX(-Math.PI / 2); g.translate(CX, -.5, 0); const q = new THREE.Mesh(g, m); q.receiveShadow = true; return q;
  }
  /* light coming down in slanting shafts: thin sheets that only add */
  function shafts(list, col) { const p = [], u = [], a = [], ix = []; list.forEach(([x, z, w, h, lx, lz, k], i) => { const b = p.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x + lx * t, h * t, z + lz * t); u.push(s, t); a.push(w * (1 - .35 * t), k, i * 1.7) } ix.push(b, b + 1, b + 2, b, b + 2, b + 3) });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...U, nz: nz(), c: { value: C(col) } }, vertexShader: `attribute vec3 a; varying vec2 vU; varying vec2 vK; uniform vec3 eye; void main(){ vec3 p=position; vec2 d=normalize(p.xz-eye.xz); p.xz+=vec2(-d.y,d.x)*uv.x*a.x; vU=uv; vK=vec2(a.y*smoothstep(90.,320.,distance(position.xz,eye.xz)),a.z); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision mediump float; varying vec2 vU,vK; uniform float t; uniform sampler2D nz; uniform vec3 c; void main(){ float e=1.-vU.x*vU.x; float n=texture2D(nz,vec2(vU.x*.11+vK.y*.37,vU.y*.05+t*.006)).r; float k=e*e*smoothstep(.0,.25,vU.y)*smoothstep(1.,.7,vU.y)*(.45+1.1*smoothstep(.3,.7,n))*vK.x*(.85+.15*sin(t*.5+vK.y)); gl_FragColor=vec4(c*k,k); }` });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 12; return q }
  /* one bamboo: a slightly bent pole made of painted lengths, leaves from about a third of the way up. K = list it goes into */
  function bamboo(K, x, z, h, r, o = {}) { const { rnd, V3 } = K, R = RC_W.stalk, n = o.n || 5, LEN = 135, segs = Math.max(2, Math.round(h / (o.len || LEN))), la = o.la ?? rnd(0, 6.28), lean = o.lean ?? rnd(.02, .10), T = [], k = o.k || [1, 1, 1], ph = rnd(0, 6);
    const at = t => new V3(x + Math.cos(la) * lean * h * t * t, h * t - 3, z + Math.sin(la) * lean * h * t * t), ring = (t, i) => { const a = i / n * 6.2832, q = at(t), rr = r * (1 - .45 * t); return new V3(q.x + Math.cos(a) * rr, q.y, q.z + Math.sin(a) * rr) };
    for (let s = 0; s < segs; s++) for (let i = 0; i < n; i++) { const t0 = s / segs, t1 = (s + 1) / segs, v = [ring(t0, i + 1), ring(t0, i), ring(t1, i), ring(t1, i + 1)], nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), c = K.shade(nn).map((e, j) => e * k[j]), U0 = i => .5 + .40 * Math.sin(i / n * 6.2832 + ph); K.quad(v, [[U0(i + 1), 0], [U0(i), 0], [U0(i), 1], [U0(i + 1), 1]].map(([a, b]) => K.at(R, a, b)), c); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]) }
    if (o.ol !== 0) K.line(T, null, o.ol || .8);
    const inn = x > -480 && x < 1080 && Math.abs(z) < 275 && !o.fx, l0 = inn ? 268 / h : o.l0 ?? .34; /* leaves stay above every camera's line beside the strip */
    const m = o.leaf ?? 5; for (let i = 0; i < m; i++) { const t = l0 + (i + rnd(0, .7)) / m * (.96 - l0), q = at(t), w = rnd(96, 150) * (o.ls || 1), sd = i % 2 ? 1 : -1, big = t > .8; const fx = o.fx ?? CX, fz = o.fz ?? 0, a = Math.atan2(fx - q.x, fz - q.z), off = big ? 0 : w * .46 * sd; K.card(big ? 'crown' : i % 3 ? 'spA' : 'spB', q.x + Math.cos(a) * off, q.z - Math.sin(a) * off, big ? w * 1.6 : w, (big ? w * 1.6 * .72 : w * .69), { fx, fz, flip: sd < 0, y: q.y - w * .45, sway: 5, k: k.map(e => e * rnd(.9, 1.08)) }) } }

  /* ---------- 晨・柳生竹林: a road through tall bamboo, morning light coming down through the mist ---------- */
  function jubei() {
    const G = new THREE.Group(), mat = wildMat(), K = builder(RC_W), N = builder(RC_W), { rnd } = K;
    const S = sky('lay/bokuden_far.jpg', { hor: .30, span: 52, rep: 4, off: .1, tint: 0xf2f4e6, top: 0xdfe8dc, sun: 0xfffbe8, water: 0xcfd9cb, disc: .0001, land: 1 });
    const mid = x => x > 900 ? (x - 900) * (x - 900) * .00042 : x < -260 ? -(x + 260) * (x + 260) * .00036 : 0; /* the road bends out of sight at both ends */
    const L = earth({ key: 'jubei', near: 'lay/kojiro_near.jpg', path: 'float m=p.x>900.?(p.x-900.)*(p.x-900.)*.00042:p.x<-260.?-(p.x+260.)*(p.x+260.)*.00036:0.; return abs(p.y-m)-104.;', tint: [.86, .84, .76], wildA: [.085, .11, .065], wildB: [.20, .215, .115], mixk: .35,
      extra: 'float lf=smoothstep(.38,.80,n2.b)*smoothstep(-70.,30.,pd); gc=mix(gc,vec3(.34,.31,.17),lf*.45); float sp=smoothstep(.50,.66,n1.r*.8+n2.r*.2); gc*=mix(vec3(.74,.79,.80),vec3(1.13,1.10,.98),sp);' });
    /* the grove: thick stalks near the road, thinner and paler behind, painted thickets at the back */
    const grow = (Q, n, x0, x1, z0, z1, o) => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + rnd(.1, .9)) / n, z = rnd(z0, z1), g = rnd(.82, 1.1); bamboo(Q, x, z + mid(x), rnd(o.h[0], o.h[1]), rnd(o.r[0], o.r[1]), { ...o, k: [g * (o.c?.[0] ?? 1), g * (o.c?.[1] ?? 1), g * (o.c?.[2] ?? 1)] }) } };
    const A = { h: [430, 560], r: [7.5, 10.5], leaf: 5, c: [.97, .93, .93] }, B2 = { h: [480, 640], r: [5.5, 8], leaf: 4, n: 4, ol: 0, c: [.93, .92, .93] }, C3 = { h: [500, 680], r: [5, 7], leaf: 3, n: 4, ol: 0, l0: .4, ls: 1.3, len: 200, c: [.88, .90, .93] };
    grow(K, 13, -380, 1060, -250, -178, A); grow(K, 15, -520, 1250, -380, -270, B2); grow(K, 12, -700, 1400, -560, -400, C3);
    grow(K, 9, 1060, 1900, -330, -140, A); grow(K, 9, 1020, 1900, 150, 330, A); grow(K, 7, 1000, 2000, 330, 560, C3); grow(K, 9, -1250, -400, -330, -150, A); grow(K, 9, -1250, -400, 140, 330, A); grow(K, 5, -1300, -420, 330, 560, C3);
    grow(N, 10, -330, 980, 190, 262, A); grow(N, 9, -420, 1040, 285, 400, B2);
    for (const [x, z, w, f] of [[1750, -420, 620, 0], [2050, -40, 700, 1], [2000, 420, 700, 0], [1650, 820, 760, 1], [1300, 760, 620, 0], [-1400, -520, 640, 1], [-1620, -40, 700, 0], [-1500, 420, 680, 1], [-1000, 780, 700, 0]]) K.card(f ? 'grove0' : 'grove1', x, z, w, w * .82, { fx: CX, fz: 0, flip: f, k: [1.0, 1.02, .98], y: -10 });
    for (let i = 0; i < 6; i++) K.card(i % 2 ? 'grove0' : 'grove1', -640 + i * 390, -680 - (i % 2) * 60, 560, 460, { fx: -640 + i * 390, fz: 900, k: [.96, 1, .97], y: -10, flip: i % 3 === 0 });
    for (let i = 0; i < 4; i++) N.card(i % 2 ? 'grove0' : 'grove1', -300 + i * 400, 620, 560, 460, { fx: -300 + i * 400, fz: -900, k: [.96, 1, .97], y: -10 });
    /* what grows at the edge of the road */
    const edge = (Q, x, z, big) => { if (z > 90 && z < 145 && x > -260 && x < 940) { const w = rnd(17, 24); Q.card(x % 3 > 1 ? 'grass0' : 'brush0', x, z, w, w * .5, { fx: x, fz: 900, k: [.84, .86, .78], sway: 1, y: -1 }); return } const t = Math.floor(rnd(0, 4)), w = big ? rnd(80, 130) : rnd(34, 58); const a = rnd(-.5, .5), q = rnd(.78, .95); for (const b of [a, a + 1.5]) Q.card(['fern', 'brush0', 'grass0', 'brush0'][t], x, z + mid(x), w, w * [.58, .44, .66, .44][t], { fx: x + Math.sin(b) * 99, fz: z + mid(x) + Math.cos(b) * 99, k: [.84 * q, .84 * q, .78 * q], sway: 2, flip: rnd() > .5, y: -3 }) };
    for (let i = 0; i < 34; i++) edge(K, -420 + i * 46 + rnd(-14, 14), -rnd(136, 250), 1); for (let i = 0; i < 20; i++) edge(K, -340 + i * 68 + rnd(-20, 20), -rnd(112, 136), 0);
    for (let i = 0; i < 24; i++) edge(N, -380 + i * 60 + rnd(-14, 14), rnd(150, 260), 1); for (const s of [1, -1]) for (let i = 0; i < 12; i++) { edge(K, 1010 + i * 62, s * rnd(122, 200), 1); edge(K, -400 - i * 62, s * rnd(122, 200), 1) }
    for (let i = 0; i < 15; i++) edge(K, -300 + i * 80 + rnd(-20, 20), rnd(112, 140), 0);
    /* mossy stones, a wayside post, a strip of red cloth */
    const moss = { plain: 1, ol: .8 }; for (const [x, z, s] of [[905, -150, 26], [946, -168, 17], [1010, 172, 30], [-250, -150, 24], [-360, 166, 28], [-395, 190, 16], [420, -172, 20], [452, -184, 12], [60, -168, 16]]) K.rock(x, z, s, { ...moss, sy: .8, k: .92 });
    for (let i = 0; i < 40; i++) { const x = rnd(-330, 980), z = (i % 2 ? 1 : -1) * rnd(84, 126); K.rock(x, z, rnd(1.6, 5), { d: 0, n: 5, sy: .5, ol: .3, plain: 1, k: rnd(.85, 1.15) }) }
    { const x = 985, z = -128; K.pole([x, -2, z], [x + 2, 96, z], 5, 4.6, [.72, .66, .56], 4, .9); K.pole([x + 2, 96, z], [x + 2, 103, z], 6.4, 1, [.62, .56, .48], 4, .8) }
    K.card('ribbon', 742, -126, 52, 17, { fx: 742, fz: 500, y: 0 }); K.card('ribbon', 968, 120, 52, 17, { fx: CX, fz: 0, y: 0 });
    const near = N.done(mat), SH = shafts([[560, -210, 46, 470, 190, -40, .30], [250, -250, 50, 480, 180, -40, .26], [1180, -60, 60, 520, 210, -60, .34], [-620, -80, 54, 520, 190, -60, .30]], '#fff3cf');
    const lf = Array.from({ length: 26 }, (_, i) => { const a = rnd(0, 6), x = rnd(-360, 1100), z = (i % 4 ? -1 : 1) * rnd(90, 240), v = rnd(16, 30), s = rnd(7, 11), f = rnd(2, 4); return { n: 'bleaf', k: [1, 1, .9], flip: i % 2, at: t => { const u = ((t * v / 330 + a) % 1), y = 330 * (1 - u); return [x + Math.sin(t * .8 + a * 3) * 26 - u * 60, y, z + Math.cos(t * .6 + a) * 16, s, s * .42 * (.4 + .6 * Math.abs(Math.sin(t * f + a))), Math.sin(t * 1.7 + a * 2) * 1.1] } } });
    const du = Array.from({ length: 16 }, (_, i) => { const a = rnd(0, 6), x = rnd(-200, 1200), z = rnd(-230, -100), y = rnd(40, 200), s = rnd(1, 2); return { n: 'dust', at: t => [x + Math.sin(t * .11 + a) * 40, y + Math.sin(t * .17 + a * 2) * 22, z + Math.cos(t * .09 + a) * 16, s, s, 0] } }), MV = movers(mat, RC_W, [...lf, ...du]);
    G.add(S, L, ...K.done(mat), ...near, SH, MV); G.traverse(o => { o.matrixAutoUpdate = o === S; o.updateMatrix() });
    return { G, mat, sky: S, sunAz: Math.PI / 2 + .1, sunEl: .5, hazeA: 0xd3dfd0, hazeB: 0xf6f3dc, fog: 0xd3dfd0, amb: [.90, .93, .86], movers: [MV], onTick: cam => { const v = cam.position.z < 262 && cam.position.y < 250; near[0].visible = near[1].visible = v }, light: { sun: .95, hemi: 1, rim: .9, tone: 0xfff6dc }, info: { floor: { x0: -300, x1: 960, z: 80 }, edge: () => 1e3, ground: L, sea: null } };
  }
  /* ---------- what d3.js calls ---------- */
  const DEF = { musashi, jubei, dojo, gate: () => gate(0), dawn: () => gate(1) }, MADE = {}; let cur = null, curK = '';
  return {
    has: k => !!DEF[k], get key() { return curK },
    show(k, scene) { if (curK === k) return; this.hide(scene); const P = MADE[k] || (MADE[k] = DEF[k]()); cur = P; curK = k; scene.add(P.G); U.sun.value.set(Math.sin(P.sunAz), -Math.cos(P.sunAz), P.sunAz, P.sunEl); U.hazeA.value = C(P.hazeA); U.hazeB.value = C(P.hazeB); scene.fog.color.set(P.fog); scene.background.set(P.fog); scene.fog.near = 900; scene.fog.far = 2600; U.amb.value.set(...(P.amb || [1, 1, 1])); U.lampA.value.set(...((P.lamps || [])[0] || [0, 0, 0, 0])); U.lampB.value.set(...((P.lamps || [])[1] || [0, 0, 0, 0])); if (P.lampC) U.lampC.value.set(...P.lampC); lights(scene, P.light); U.tide.value = 0; U.ring.value.set(-1e5, 1e5) },
    hide(scene) { if (cur) { scene.remove(cur.G); lights(scene, null) } cur = null; curK = '' },
    tick(time, cam) { if (!cur) return; U.t.value = time % 3600; U.eye.value.copy(cam.position); cur.sky.position.copy(cam.position); cur.sky.updateMatrix(); if (cur.onTick) cur.onTick(cam); for (const m of cur.movers) m.userData.tick(U.t.value, cam.position) },
    info: () => cur ? { key: curK, ...cur.info } : null,
    /* story pages: D3.story(key, element) from the page; while one is showing, d3.js draws it here instead of the fight */
    story(k, e) { const q = k && STORY[k]; if (!q || !e) { if (this.st) { this.st.cv.remove(); if (this.st.sc) inFront(this.st.sc, 0) } this.st = null; return false } const old = this.st && this.st.e === e ? this.st : null; const c = old ? old.cv : document.createElement('canvas'); if (!old) { c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .5s'; e.appendChild(c) } this.st = { k, q, e, cv: c, t0: 0, n: old ? old.n : 0, sc: old && old.sc }; if (old && old.n > 8) e.style.filter = e.style.backgroundImage = 'none'; return true },
    drawStory(D3, time, X, scene) { const s = this.st, q = s.q, e = s.e; if (!e.isConnected) { this.story(null); return } const w = e.clientWidth || 400, h = e.clientHeight || 700, wide = w > h; if (!s.t0) s.t0 = time; const u = EASE(time - s.t0);
      let me = 'hero_boy_short'; try { me = JSON.parse(localStorage.getItem('penblade-fp1') || '{}').look || me } catch (er) { } if (me === 'std') me = 'hero_boy_short'; const who = { A: q.a === 'me' ? me : q.a, B: q.b };
      const fa = idle('A', X0(q.ax)), fb = idle('B', X0(q.bx)); if (q.sit) { fa.kn = 1; fa.nod = .34; if (q.stand) { const e = Math.max(0, Math.min(1, (time - s.t0 - 1.2) / 1.3)); fa.nod = .34 - .5 * e * e * (3 - 2 * e) } } /* 正坐 in the snow, head low; at dawn he looks up when the master opens (Jan 2) */ if (q.bare) fa.bo = { h: [14, 54, 5], d: [.1, -.5, .86] }; if (q.stand || q.hideB) fb.bo = { h: [14, 58, 6], d: [.1, -.2, .97] };
      const F = { f: [fa, fb], t: 1 + time - s.t0, over: false }, keep = [window.placeKey, window.lookKey, D3.orbit, D3.noResolve, window.faceFor], cam2 = q.cam(u, wide), dressed = []; let GA, GB;
      window.placeKey = () => q.place; window.lookKey = f => who[f.id]; D3.noResolve = !!q.sit;
      D3.orbit = (cam, A, B) => { GA = A; GB = B; if (q.a === 'me' && q.plain !== 0) redress(A, dressed); cam.position.set(...cam2.p); cam.fov = cam2.f; cam.lookAt(...cam2.l); if (q.sit) A.userData.blade.visible = false; if (q.bare) A.userData.blade.visible = false; if (q.stand) B.userData.blade.visible = false; if (q.hideB) B.visible = false };
      try { D3.render(F, time, 'T', {}, w, h, { ...X, WOOD: () => !q.real, heroNow: f => q.real && f ? { k: who[f.id] } : null, G: { mode: 'watch', lv: 4, wA: 2 }, shake: 0 }) } finally { for (const [m, t] of dressed) { if (PLN.has(t) && m.map === PLN.get(t)) m.map = t } [window.placeKey, window.lookKey, D3.orbit, D3.noResolve, window.faceFor] = keep; if (GA) { GA.userData.blade.visible = GB.userData.blade.visible = true; GB.visible = true } }
      s.sc = scene; inFront(scene, q.front || 0); const c = s.cv, g = D3.canvas; if (c.width !== g.width || c.height !== g.height) { c.width = g.width; c.height = g.height } c.getContext('2d').drawImage(g, 0, 0); if (++s.n === 8) c.style.opacity = 1; else if (s.n === 40) e.style.filter = e.style.backgroundImage = 'none' },
    setTide(v) { U.tide.value = v || 0 }, setRing(a, b) { U.ring.value.set(a ?? -1e5, b ?? 1e5) } };
}
