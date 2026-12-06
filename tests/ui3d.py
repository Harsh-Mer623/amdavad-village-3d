import sys, pathlib, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
url = (root / "index.html").as_uri() + "?lite=1&hour=17.7"
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1280, 720)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": W, "height": H})
    logs = []
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
    pg.goto(url); pg.wait_for_timeout(2500)
    pg.screenshot(path=str(root/"tests/shots/u_hero.png"))
    pg.click("#heroGo"); pg.wait_for_timeout(600)
    pg.screenshot(path=str(root/"tests/shots/u_reg.png"))
    pg.fill("#nameIn", "Ayush"); pg.click("#goBtn"); pg.wait_for_timeout(4500)
    pg.screenshot(path=str(root/"tests/shots/u_hud.png"))
    for k, n in [("t","travel"),("g","plans"),("y","leader"),("f","find")]:
        pg.keyboard.press(k); pg.wait_for_timeout(900)
        pg.screenshot(path=str(root/f"tests/shots/u_{n}.png")); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    print("errors:", json.dumps(logs) if logs else "none")
    b.close()
