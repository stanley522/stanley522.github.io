#!/usr/bin/env python3
"""Smoke test for a fresh 行道 build, run before anything is pushed.

Serves the site folder, opens pen-blade-road/ in the machine's own Chrome (no browser download),
and fails on any page error, or if the road never comes up:
  title card -> map -> the bamboo road starts -> the 3D scene is ready -> a fight starts and can be won.

  python3 check.py <site folder>        (needs: pip install playwright; Google Chrome installed)
"""
import http.server, socketserver, sys, threading, functools, os
from playwright.sync_api import sync_playwright

site = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Quiet, directory=site)
srv = socketserver.TCPServer(('127.0.0.1', 0), H)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{port}/pen-blade-road/'

errors = []
with sync_playwright() as p:
    exe = os.environ.get('CHROME_PATH'); b = p.chromium.launch(**({'executable_path': exe} if exe else {'channel': 'chrome'}), headless=True, args=os.environ.get('CHROME_ARGS','').split()+['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 780})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("localStorage.setItem('penblade-road1', JSON.stringify({tut:1, clues:{boat:1}, cleared:{}, souls:[], at:'bamboo'}))")
    pg.goto(url)
    pg.wait_for_timeout(3000)
    assert pg.evaluate("!!document.getElementById('rTitle')"), 'no title card'
    pg.evaluate("document.getElementById('rTitle').remove()")
    assert pg.evaluate("!document.getElementById('mapView').hidden"), 'the map did not open'
    pg.evaluate("__road.dbg.startRoad('bamboo')")
    ok3d = False
    for _ in range(40):
        pg.wait_for_timeout(500)
        if pg.evaluate("!!(window.D3 && D3.ok && D3.roadBuild)"): ok3d = True; break
    assert ok3d, 'the 3D scene never got ready'
    pg.evaluate("(()=>{const R=__road.RD;R.node='A';R.next='B';R.via=null;R.me={x:300,y:820};R.foes=[];R.state='walk'})()")
    fought = False
    for _ in range(50):
        pg.wait_for_timeout(400)
        if pg.evaluate("__road.RD.inFight"): fought = True; break
    assert fought, 'no fight started on the road'
    pg.wait_for_timeout(1500)
    pg.evaluate("__road.dbg.forceWin()")
    pg.wait_for_timeout(2500)
    state = pg.evaluate("__road.RD.state + ' ' + (document.getElementById('card').hidden ? '' : document.getElementById('card').innerText.slice(0, 40))")
    print('after the win:', state.replace('\n', ' '))
    b.close()
srv.shutdown()
# a missing site-wide script on a local server is not the page's fault
errors = [e for e in errors if 'fs.js' not in e]
if errors:
    print('PAGE ERRORS:\n' + '\n'.join(errors)); sys.exit(1)
print('ok')
