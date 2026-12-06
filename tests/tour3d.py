"""Multi-shot 3D tour in one page. Usage: python tour3d.py <prefix> "<spec;spec>" where spec = lm,yaw,dist,pitch,hour"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
prefix = sys.argv[1]
specs = [s.split(",") for s in sys.argv[2].split(";")]
vw = int(sys.argv[3]) if len(sys.argv) > 3 else 960
vh = int(sys.argv[4]) if len(sys.argv) > 4 else 600
url = (root / "index.html").as_uri() + "?debug=1&lite=1"
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": vw, "height": vh})
    logs = []
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
    pg.goto(url); pg.wait_for_timeout(1200)
    pg.evaluate("""() => { const AV = window.AV; document.getElementById('landing').style.display = 'none';
      AV.game.start({ name: 'Ayush', look: { skin: 2, outfit: 3, hair: 1, style: 'short' }, interests: ['ai'] }, 'riverfront'); }""")
    for i, (lm, yaw, dist, pitch, hour) in enumerate(specs):
        pg.evaluate("""([lm, yaw, dist, pitch, hour]) => { const AV = window.AV, G = AV.game, c = AV.render.cam;
          const L = AV.world.lm.find(l => l.id === lm); G.me.x = L.sp.x; G.me.y = L.sp.y; G.me.path = []; G.snapCam();
          G.camTarget = null; c.yaw = yaw; c.dist = dist; c.pitch = pitch; G.hourOverride = hour; }""", [lm, float(yaw), float(dist), float(pitch), float(hour)])
        pg.wait_for_timeout(3500)
        out = root / "tests" / "shots" / f"{prefix}{i}.png"
        pg.screenshot(path=str(out)); print("shot:", out.name, spec if False else specs[i])
    print("errors:", json.dumps(logs) if logs else "none")
    b.close()
