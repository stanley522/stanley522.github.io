#!/usr/bin/env python3
"""一念：行道 — built on top of 一念：入道's own page (pen-blade-fp).

The fight (engine, every move, hit judgement, AI, the drawing pad, the first-person camera) is the dojo's,
copied from its latest build. This script only:
  - renames the page and adds the map view and the walking panel,
  - injects scene.js (the road's places) and road.js (the road layer) inside the dojo's script block,
  - starts on the map instead of the dojo menu.

  python3 build.py [path/to/pen-blade-fp/index.html]      (default: the GitHub clone)
"""
import shutil, sys, os, re
here = os.path.dirname(os.path.abspath(__file__))
repo_dojo = os.path.normpath(os.path.join(here, '..', '..', 'pen-blade-fp', 'index.html'))  # when this file sits in the site repo as pen-blade-road/src/
src = sys.argv[1] if len(sys.argv) > 1 else (repo_dojo if os.path.exists(repo_dojo) else '/home/claude/stanley522.github.io/pen-blade-fp/index.html')
OUT = os.environ.get('ROAD_OUT')  # CI: write the GitHub build straight into this folder (pen-blade-road/)
s = open(src, encoding='utf-8').read()

def R(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (c, a[:80])
    s = s.replace(a, b)

s = re.sub(r'<title>筆劍：[^<]*</title>', '<title>一念：行道</title>', s, count=1)
s = re.sub(r'<meta name="claude:search" content="[^"]*">',
  '<meta name="claude:search" content="A first-person phone sword game on rails, built on the dojo game\'s own fight: the road walks you through a bamboo grove and along a tide beach and stops you where evolved swordsmen wait, with a left-or-right fork. Ask at a tea house for rumours, fight groups where one steps up while the others circle to your sides and sometimes raise a blade, then duel Sasaki Kojiro with your back to the sea. Same moves as the dojo: drag on the left to step, draw on the right to thrust, cut, parry and feint.">', s, count=1)
s, c = re.subn(r'<h1><i>[^<]*</i><b>[^<]*</b>：[^<]*</h1>', '<h1><i>一</i><b>念</b>：行道</h1>', s, count=1); assert c == 1

css = '''
#app{position:relative}
#mapView{position:absolute;left:10px;right:10px;bottom:max(8px,env(safe-area-inset-bottom));top:50px;z-index:8;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#e6d6b2}
#mapView[hidden]{display:none}#mc{width:100%;height:100%;display:block}
#goal{position:absolute;top:8px;left:10px;right:10px;font-size:13.5px;color:#3b2a14;font-weight:800;pointer-events:none;text-align:center}
#toast{position:absolute;left:10px;right:10px;top:32px;text-align:center;font-size:14px;font-weight:800;color:#7a1e14;pointer-events:none;transition:opacity .4s;opacity:0}
#mapOv{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;pointer-events:none;padding:8px}
#mapOv .card{max-width:100%;width:100%}
.card p.q{color:#eadfc8;text-align:left;font-size:14.5px}.card ul{text-align:left;margin:4px 0 8px;padding-left:18px;font-size:13.5px;color:#dfe6f5;line-height:1.45}.card li{margin:2px 0}
.card button.done{opacity:.55}
.npc{display:flex;flex-direction:column;gap:6px;margin:6px 0}.npc button{text-align:left;font-weight:700}.npc button small{display:block;font-weight:400;color:var(--mut);font-size:12.5px}
.souls{display:flex;gap:6px;justify-content:center;margin:6px 0 8px}.souls span{width:54px;height:60px;border-radius:10px;border:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:var(--mut)}.souls span i{font-style:normal;font-size:20px;opacity:.25}.souls span.on{border-color:#9fd8ff;color:#dff3ff;box-shadow:0 0 12px rgba(120,200,255,.5)}.souls span.on i{opacity:1;color:#bfe8ff}
#walkP{position:absolute;inset:0;z-index:5;display:flex;gap:10px;padding:10px;background:radial-gradient(ellipse at 50% 40%,#1c2342,#11152a)}
#walkP[hidden]{display:none}
#pad #wmini{position:static;flex:0 0 44%;width:44%;height:100%;border-radius:10px;background:#0f1424;display:block}
#wtxt{flex:1;min-width:0;overflow:hidden;text-align:left;white-space:normal;display:flex;flex-direction:column;justify-content:center;gap:10px}
#wgoal{color:#ffc94d;font-weight:800;font-size:14px;line-height:1.4}#wsub{color:#e6e9f4;font-size:15px;line-height:1.55}
#wnote{font-size:12.5px;color:var(--mut);line-height:1.4}
'''
css += open(os.path.join(here, 'road.css'), encoding='utf-8').read()  # the road's own paper-and-wood look
R('</style><!--fs-->', css + '</style><!--fs-->')
# visible series name in the dojo's own strings (soft: once the dojo renames itself these simply find nothing)
for a_, b_ in [("'筆劍校正 '", "'一念校正 '"), ("`筆劍對戰紀錄", "`一念：行道對戰紀錄"), ("fn=`筆劍_", "fn=`一念_"), ("fillText('筆劍'", "fillText('一念'"), ('<div class="h">筆劍</div>', '<div class="h">一念</div>')]:
    s = s.replace(a_, b_)
R('<section class="box">', '''<div id="mapView" hidden><canvas id="mc"></canvas><div id="goal"></div><div id="toast"></div><div id="mapOv"><div class="card" id="mcard" hidden></div></div></div>
<section class="box">''')
R('<div id="pad"><canvas id="pc"></canvas>', '<div id="pad"><canvas id="pc"></canvas><div id="walkP" hidden><canvas id="wmini"></canvas><div id="wtxt"><div id="wgoal"></div><div id="wsub"></div><div id="wnote">路會自動往前走。遇到人就停下來，用道館的打法：左邊拖著走，右邊畫招式。</div></div></div>')
layer = open(os.path.join(here, 'scene.js'), encoding='utf-8').read() + '\n' + open(os.path.join(here, 'road.js'), encoding='utf-8').read()
R('home();requestAnimationFrame(loop);', '/* ---------- 筆劍：行道 ---------- */\n' + layer + '\nroadBoot();requestAnimationFrame(loop);')
# the dojo's front-door page belongs to the dojo: 行道 starts on its own map
s, n = re.subn(r'(?<!function )showGate\(\);', '', s)
print('gate calls removed:', n)
# the 3D view: a copy of the dojo's d3.js with the road's places added (road3d_add.js); the models, three.js and art stay the dojo's
dojo_dir = os.path.dirname(os.path.abspath(src))
d3 = open(os.path.join(dojo_dir, 'd3.js'), encoding='utf-8').read()
def P(a, b):
    global d3
    assert d3.count(a) == 1, (d3.count(a), a[:70])
    d3 = d3.replace(a, b)
P("function setPlace() {\n  let H = null;", "function setPlace() {\n  if (D3.roadOn) { if (backKey !== '~road') roadPlace(); return }\n  let H = null;")
P("const H = heroNow(f); if (H && GMK[H.k]) return H.k;", "const H = heroNow(f); if (H && GMK[H.k]) return H.k; if (D3.roadOn && f.id === 'B') return D3.roadKey ? D3.roadKey(f) : 'm_kirishima';")
P("const i = U.gms[k] || (U.gms[k] = M0.attach(g));", "const i = U.gms[k] || (U.gms[k] = M0.attach(g)); if (D3.roadOn && g !== A_ && /^m_/.test(k)) roadDress(i, g); if (U.hat) U.hat.visible = !!(D3.roadOn && /^m_/.test(k));")
P("i.pose(time) }", "i.pose(time); if (U.hat) U.hat.traverse(o => o.layers.set(0)) }")
d3 = d3.replace("U.f && U.f._men && k.startsWith('m_')", "!D3.roadOn && U.f && U.f._men && k.startsWith('m_')")  # road men wear straw hats, not the dojo's kendo mask (soft)
d3 = d3.replace("performance.now() - U.gmw < 2500", "performance.now() - U.gmw < (D3.roadOn ? 20000 : 2500)")  # soft: newer dojo builds already never show the old shapes  # on the road a model still loading stays hidden (never the old shapes)
P("aim(k, F, time, W);", "aim(k, F, time, W); if (D3.roadOn) roadFrame(F, time, k);")
P("gmDraw(A_, time); gmDraw(B_, time);", "gmDraw(A_, time); gmDraw(B_, time); if (D3.roadOn) roadGm(time, F);")
d3 += open(os.path.join(here, 'road3d_add.js'), encoding='utf-8').read()
import hashlib
def out(base, folder):
    t = s
    t = re.sub(r'(?<=[(\'"])art/', base + 'art/', t)
    t = t.replace("window.GM_JS='./gm/gm.js", "window.GM_DIR='" + base + "gm/';window.GM_JS='" + base + "gm/gm.js")
    m = d3.replace("from './three.module.min.js'", "from '" + base + "three.module.min.js'")
    m = re.sub(r"TL\.load\('art/", "TL.load('" + base + "art/", m)
    m = m.replace("dir: 'art/' }", "dir: '" + base + "art/' }")  # places.js (the dojo's painted places) looks for art/pl/ here
    t = t.replace("window.PLACES_JS='./places.js", "window.PLACES_JS='" + base + "places.js")
    v = hashlib.sha1(m.encode()).hexdigest()[:8]
    t, c = re.subn(r'<script type="module" src="d3\.js\?v=[0-9a-f]+"></script>', '<script type="module" src="road3d.js?v=' + v + '"></script>', t)
    assert c == 1, c
    if base == './':  # the artifact: no site-wide full-screen script or manifest
        t = t.replace('<script src="/fs.js"></script>', '')
    os.makedirs(folder, exist_ok=True)
    open(os.path.join(folder, 'index.html'), 'w', encoding='utf-8').write(t)
    open(os.path.join(folder, 'road3d.js'), 'w', encoding='utf-8').write(m)
    tw = os.path.join(here, 'title.webp'); dst = os.path.join(folder, 'title.webp')
    if os.path.exists(tw) and not (os.path.exists(dst) and os.path.samefile(tw, dst)): shutil.copy(tw, dst)  # the opening's 一念 circle (road's own copy)
    return len(t)
print('GitHub build (shares the dojo\'s art, models and three.js):', out('../pen-blade-fp/', OUT or os.path.join(here, 'out_gh')))
if not os.environ.get('ROAD_GH_ONLY'):
    print('artifact build (carries its own copies):', out('./', os.path.join(here, 'out_art')))
