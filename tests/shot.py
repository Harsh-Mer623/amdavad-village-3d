"""Usage: python shot.py <name> "<query>" [wait_ms]  -> tests/shots/<name>.png + console log"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
name = sys.argv[1]
query = sys.argv[2] if len(sys.argv) > 2 else ""
wait = int(sys.argv[3]) if len(sys.argv) > 3 else 1200
url = (root / "index.html").as_uri() + ("?" + query if query else "")
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    logs = []
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
    pg.goto(url)
    pg.wait_for_timeout(wait)
    out = root / "tests" / "shots" / f"{name}.png"
    pg.screenshot(path=str(out))
    dbg = pg.evaluate("document.getElementById('dbg') ? document.getElementById('dbg').textContent : ''")
    print("shot:", out)
    print("dbg:", dbg)
    print("console:", json.dumps(logs, indent=1) if logs else "clean")
    b.close()
