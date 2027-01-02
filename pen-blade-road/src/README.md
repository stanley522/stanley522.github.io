# 一念：行道 — sources

行道 runs on 一念：入道's own page. `build.py` takes `../../pen-blade-fp/index.html` and `d3.js`, adds the road
(`scene.js` places, `road.js` map/story/rails/groups, `road3d_add.js` road scenery and road clothes in the 3D scene,
`road.css` the paper-and-wood look) and writes `pen-blade-road/index.html` and `road3d.js`.

    ROAD_OUT=pen-blade-road ROAD_GH_ONLY=1 python3 pen-blade-road/src/build.py
    pip install playwright && python3 pen-blade-road/src/check.py .     # Chrome smoke test

`.github/workflows/road-follows-dojo.yml` does both whenever `pen-blade-fp/` changes, and pushes only if the check passes.
Each patch into 入道's code is asserted, so if 入道 moves a line the road hooks into, the build stops and the live 行道 is left as it was.

Kept out of 行道 on purpose: 入道's gate, home menu, story, lessons, 館主, the dojo's uniforms and places,
and the closing ring outside the 小次郎 duel.
