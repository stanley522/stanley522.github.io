/* everyone's own build (Jan 2, Stanley: 大師兄要再大個一點 / 有些其他角色個頭也要大一點). h: how tall he stands beside the young student (1); z, f, b: width, depth of chest and back; a: arms; k: head. Looks only, the rules don't read it. */
export const SIZE = {
  musashi: { h: 1.12, z: 1.13, f: 1.1, b: 1.1, a: 1.14 }, takano: { h: 1.1, z: 1.04, f: 1.03, b: 1.05, a: 1.13 }, iwakura: { h: 1.13, z: 1.14, f: 1.13, b: 1.1, a: 1.13 }, akagi: { h: 1.08, z: 1.11, f: 1.08, b: 1.08, a: 1.11 },
  kojiro: { h: 1.1, z: 1.03, f: 1.02, b: 1.03, a: 1.02 }, ittosai: { h: 1.07, z: 1.07, f: 1.05, b: 1.05, a: 1.06 }, jubei: { h: 1.06, z: 1.1, f: 1.08, b: 1.08, a: 1.1 }, nobutsuna: { h: 1.05, z: 1.05, f: 1.04, b: 1.04, a: 1.05 },
  shifu: { h: 1.05, z: 1.05, f: 1.03, b: 1.04, a: 1.05 }, shifu_flat: { h: 1.05, z: 1.05, f: 1.03, b: 1.04, a: 1.05 }, kirishima: { h: 1.04, z: 1, f: .98, b: .98, a: .98 }, genta: { h: 1.04, z: 1.09, f: 1.07, b: 1.05, a: 1.1 }, okita: { h: 1, z: .95, f: .95, b: .95, a: .94 },
  bokuden: { h: .97, z: .96, f: .96, b: .98, a: .96 }, koharu: { h: .97, z: .94, f: .95, b: .96, a: .94 }, koume: { h: .9, z: .88, f: .91, b: .92, a: .88, k: .95 }, ashu: { h: .86, z: .87, f: .92, b: .92, a: .9, k: .94 },
  s: { h: .94, z: .95, f: .96, b: .96, a: .95 }, l: { h: 1.07, z: 1.1, f: 1.06, b: 1.06, a: 1.1 } };
const H0 = 105.5;
export function grow(d, pos, J, W, q) { /* stretches the figure as it was drawn; the head grows less than the body, so he looks his size */
  const ny = d.neck || 88.45, top = d.top || H0, kd = .5, K = q.k ? (q.h * H0 - (top - ny) * q.k) / ny : (q.h * H0 - (top - ny) * (1 - kd)) / (ny + kd * (top - ny)), HK = q.k || 1 + (K - 1) * kd, FW = 1 + (K - 1) * .75, AW = q.a || 1, bn = d.bones, set = (...a) => new Set(a.map(k => bn[k])), arms = set('upR', 'loR', 'upL', 'loL'), feet = set('footR', 'footL', 'shinR', 'shinL'), head = set('head', 'tail'), ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) };
  for (let i = 0; i < pos.length / 3; i++) { let b = 0, m = -1; for (let c = 0; c < 4; c++) if (W[i * 4 + c] > m) { m = W[i * 4 + c]; b = J[i * 4 + c] } const o = i * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2];
    if (arms.has(b)) { pos[o] = x * K; pos[o + 1] = y * AW; pos[o + 2] = z * AW } else if (feet.has(b)) { pos[o] = x * FW; pos[o + 1] = y * (b === bn.shinR || b === bn.shinL ? FW : FW); pos[o + 2] = z * FW } else if (head.has(b)) { pos[o] = x * HK; pos[o + 1] = ny * K + (y - ny) * HK; pos[o + 2] = z * HK }
    else { pos[o] = x * (x > 0 ? q.f : q.b); pos[o + 1] = y * K; pos[o + 2] = z * (1 + (q.z - 1) * (.45 + .55 * ss(52, 74, y))) } }
  const sh = d.sh || [2, 82.5, 11.8]; return Object.assign({}, d, { K, HK, LU: d.LU * K, LF: d.LF * K, neck: ny * K, sh: [sh[0], sh[1] * K, sh[2] * q.z], FW }) }
