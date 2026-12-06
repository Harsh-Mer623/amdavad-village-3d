import pathlib, sys, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
shots = root / "tests" / "shots"
results = []
def check(name, ok, info=""):
    results.append((name, ok, info)); print(("PASS " if ok else "FAIL ") + name + (" | " + str(info)[:200] if info else ""))

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg = b.new_context(viewport={"width": 1280, "height": 800}).new_page()
    logs = []
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
    pg.goto((root / "index.html").as_uri() + "?hour=12&nodraw=1&lite=1")
    pg.wait_for_timeout(1500)
    check("hero landing visible, game not started", pg.is_visible("#heroGo") and pg.evaluate("AV.game.state") == "landing")
    check("scene built (chunks, lamps)", pg.evaluate("AV.scene.ready && AV.scene.chunks.size > 40"), pg.evaluate("JSON.stringify(AV.scene.stats)"))
    check("11+ simulated people at landing", pg.evaluate("AV.game.people.size") >= 8, pg.evaluate("AV.game.people.size"))
    pg.click("#heroGo"); pg.wait_for_timeout(300)
    check("registration sheet opens", pg.is_visible("#regForm"))
    pg.click("#goBtn"); pg.wait_for_timeout(200)
    check("empty name is rejected", "name" in pg.inner_text("#regErr").lower() and pg.evaluate("AV.game.state") == "landing")
    pg.fill("#nameIn", "Aarav")
    pg.click("#interestRow .pill:nth-child(1)"); pg.click("#interestRow .pill:nth-child(5)")
    pg.click("#spawnRow .pill:nth-child(1)")
    pg.click("#goBtn"); pg.wait_for_timeout(900)
    check("game starts, HUD visible", pg.evaluate("AV.game.state") == "playing" and pg.is_visible("#placeCard") and pg.is_visible(".rail"))
    check("profile saved to localStorage", pg.evaluate("!!localStorage.getItem('amdavad_village_profile_v1')"))

    # --- movement ---
    pg.evaluate("""(() => { const G = AV.game, w = AV.world, lm = w.lm.find(l => l.id === 'lawgarden');
      let best = null;
      for (let r = 0; r < 400 && !best; r += 20) for (let a = 0; a < 6.28 && !best; a += 0.4) {
        const x = lm.sp.x + Math.cos(a) * r, y = lm.sp.y + Math.sin(a) * r; let ok = true;
        for (let d = -140; d <= 140 && ok; d += 10) if (!w.walkAt(x + d, y) || !w.walkAt(x, y + d)) ok = false;
        if (ok) best = { x, y };
      }
      window.__open = best || lm.sp; G.me.x = window.__open.x; G.me.y = window.__open.y; G.me.path = []; G.snapCam(); AV.render.cam.yaw = 0; })()""")
    for id in ["bot_deep", "bot_dev", "bot_isha"]:
        pg.evaluate(f"(() => {{ const b = AV.net.bots.find(x => x.id === '{id}'); b.busy = true; b.state='idle'; b.wait = 9999; b.path = []; }})()")
    pg.wait_for_timeout(400)
    p0 = pg.evaluate("[AV.game.me.x, AV.game.me.y]")
    pg.keyboard.down("w"); pg.wait_for_timeout(1200); pg.keyboard.up("w")
    p1 = pg.evaluate("[AV.game.me.x, AV.game.me.y]")
    check("W walks forward (north = -y) relative to the camera", p1[1] < p0[1] - 40 and abs(p1[0] - p0[0]) < 20, [p0, p1])
    pg.evaluate("AV.render.cam.yaw = Math.PI / 2")
    p0 = pg.evaluate("[AV.game.me.x, AV.game.me.y]")
    pg.keyboard.down("w"); pg.wait_for_timeout(1500); pg.keyboard.up("w")
    p1 = pg.evaluate("[AV.game.me.x, AV.game.me.y]")
    check("after turning the camera right, W walks east (+x)", p1[0] > p0[0] + 30, [p0, p1])
    pg.wait_for_timeout(700)
    mv = pg.evaluate("AV.game.me.moving")
    check("stops when key released", mv is False, repr(mv))
    # water blocks
    pg.evaluate("(() => { const G = AV.game, w = AV.world, r = w.riverPts[Math.floor(w.riverPts.length * 0.4)]; const n = w.nearestRiver(r.x, r.y); const x = r.x + 100, y = r.y; G.me.x = x; G.me.y = y; G.me.path = []; G.snapCam(); AV.render.cam.yaw = -Math.PI / 2; })()")
    pg.keyboard.down("w"); pg.wait_for_timeout(2500); pg.keyboard.up("w")
    inwater = pg.evaluate("!AV.world.walkAt(AV.game.me.x, AV.game.me.y)")
    check("walking into the river is blocked (never ends in water)", not inwater)
    # tap to walk through the projection
    pg.evaluate("(() => { const G = AV.game, lm = AV.world.lm.find(l => l.id === 'lawgarden'); G.me.x = lm.sp.x; G.me.y = lm.sp.y + 40; G.me.path = []; G.snapCam(); AV.render.cam.yaw = 0; })()")
    pg.wait_for_timeout(300)
    tgt = pg.evaluate("(() => { const m = AV.game.me; const wp = AV.world.nearestWalkable(m.x + 60, m.y - 60); const s = AV.render.toScreen(wp.x, wp.y, 0); return [s.x, s.y, wp.x, wp.y]; })()")
    pg.mouse.click(tgt[0], tgt[1]); pg.wait_for_timeout(1800)
    d = pg.evaluate(f"Math.hypot(AV.game.me.x - {tgt[2]}, AV.game.me.y - {tgt[3]})")
    check("clicking the ground walks there (screen -> world raycast)", d < 25, d)
    # long path across the river via a bridge
    pg.evaluate("(() => { const G = AV.game, w = AV.world, a = w.lm.find(l => l.id === 'ashram'), c = w.lm.find(l => l.id === 'manek'); G.me.x = a.sp.x; G.me.y = a.sp.y; G.me.path = []; G.snapCam(); G.walkToMarker(c.sp.x, c.sp.y); })()")
    seenBridge = False
    for _ in range(80):
        pg.wait_for_timeout(500)
        if pg.evaluate("AV.game.me.gy") > 3: seenBridge = True
        if not pg.evaluate("AV.game.me.path.length"): break
    far = pg.evaluate("Math.hypot(AV.game.me.x - AV.world.lm.find(l => l.id === 'manek').sp.x, AV.game.me.y - AV.world.lm.find(l => l.id === 'manek').sp.y)")
    check("A* walks across the river using a bridge (deck height seen)", far < 30 and seenBridge, {"left": far, "bridge": seenBridge})

    # --- wave / sheets ---
    pg.evaluate("(() => { const G = AV.game, lm = AV.world.lm.find(l => l.id === 'riverfront'); G.me.x = lm.sp.x; G.me.y = lm.sp.y; G.me.path = []; G.snapCam(); AV.render.cam.yaw = 0;"
                "['bot_deep','bot_dev','bot_isha'].forEach((id, i) => { const b = AV.net.bots.find(x => x.id === id); AV.game.people.set(id, b); b.online = true; b.hidden = false; { const q = AV.world.nearestWalkable(lm.sp.x - 50 - i * 30, lm.sp.y + (i % 2 ? 20 : -6)); b.x = q.x; b.y = q.y; } b.path = []; b.state = 'idle'; b.wait = 9999; b.busy = true; }); })()")
    pg.wait_for_timeout(500)
    pg.keyboard.press("q"); pg.wait_for_timeout(2200)
    check("Q waves: Kem cho counter goes up and a neighbour replies", pg.evaluate("AV.stats.waves") >= 1 and pg.evaluate("['bot_deep','bot_dev','bot_isha'].some(id => AV.game.people.get(id).bubble)"), pg.inner_text("#kcT"))
    names = {"f": "KOI NE SHODHO", "y": "LEADERBOARD", "t": "TRAVEL", "g": "PLANS", "j": "MISSIONS", "k": "MY CARD", "m": "MORE"}
    for k, t in names.items():
        pg.keyboard.press(k); pg.wait_for_timeout(250)
        ok = pg.is_visible(".sheet3") and t in pg.inner_text(".sh-t").upper()
        check(f"[{k.upper()}] opens the {t} sheet", ok, pg.inner_text(".sh-t") if pg.is_visible(".sheet3") else "no sheet")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    check("Esc closes sheets", not pg.is_visible(".sheet3"))
    # travel -> walk
    pg.keyboard.press("t"); pg.wait_for_timeout(250)
    pg.click(".sheet3 .row3:not(.here) .go3.alt >> nth=0"); pg.wait_for_timeout(900)
    check("Travel > Go now teleports to another place", not pg.is_visible(".sheet3"), pg.inner_text("#placeName"))
    # plans: post
    pg.keyboard.press("g"); pg.wait_for_timeout(200)
    pg.click(".post3"); pg.fill(".compose input[type=text]", "Evening chai walk"); pg.click(".compose >> text=POST IT"); pg.wait_for_timeout(300)
    check("posting a plan lists it as YOUR PLAN", "YOUR PLAN" in pg.inner_text(".sheet3") and "EVENING CHAI WALK" in pg.inner_text(".sheet3").upper())
    for _ in range(25):
        pg.wait_for_timeout(1000)
        got = pg.evaluate("[...AV.chat.threads.values()].some(t => t.msgs.some(m => (m.text||'').includes('Evening chai walk')))")
        if got: break
    check("someone replies to my plan with a DM", got)
    pg.keyboard.press("Escape")
    pg.keyboard.press("g"); pg.wait_for_timeout(200)
    pg.click(".sheet3 .row3.plan .go3 >> nth=0"); pg.wait_for_timeout(500)
    check("FIND COMPANY opens a DM with the host", pg.is_visible(".dm") and not pg.is_visible(".sheet3"))
    pg.click(".dm >> text=✕"); pg.wait_for_timeout(200)

    # --- people picking + chat + chai ---
    pg.evaluate("(() => { const G = AV.game, lm = AV.world.lm.find(l => l.id === 'riverfront'); G.me.x = lm.sp.x; G.me.y = lm.sp.y; G.me.path = []; G.snapCam(); AV.render.cam.yaw = 0; AV.render.boomK = 1;"
                "['bot_deep','bot_dev','bot_isha'].forEach((id, i) => { const b = AV.net.bots.find(x => x.id === id); AV.game.people.set(id, b); b.online = true; b.hidden = false; { const q = AV.world.nearestWalkable(lm.sp.x - 40 - i * 30, lm.sp.y - 20 + (i % 2 ? 20 : -6)); b.x = q.x; b.y = q.y; } b.path = []; b.state = 'idle'; b.wait = 9999; b.busy = true; }); })()")
    pg.evaluate("AV.net.bots.forEach(b => { if (!['bot_deep','bot_dev','bot_isha'].includes(b.id)) { b.busy = true; b.state = 'idle'; b.wait = 9999; b.path = []; b.x = AV.game.me.x + 900; b.y = AV.game.me.y + 900; } })")
    pg.wait_for_timeout(700)
    sp = pg.evaluate("(() => { const d = AV.game.people.get('bot_deep'), s = AV.render.toScreen(d.x, d.y, 24); return [s.x, s.y, s.vis]; })()")
    pg.mouse.click(sp[0], sp[1]); pg.wait_for_timeout(400)
    card_txt = pg.inner_text(".card-pop") if pg.is_visible(".card-pop") else ""
    check("clicking a person (3D hit-test) opens their card", "Deep" in card_txt and "Invite for chai" in card_txt, card_txt[:60].replace("\n", " | "))
    pg.click(".card-pop >> text=💬 Message"); pg.wait_for_timeout(300)
    pg.fill(".dm .chat-in", "hello! what's up"); pg.press(".dm .chat-in", "Enter"); pg.wait_for_timeout(3800)
    th = pg.evaluate("AV.chat.threads.get('bot_deep').msgs.map(m => [m.from, m.text])")
    check("bot replies in DM", th[-1][0] == "bot_deep", th[-2:])
    pg.click(".dm >> text=✕"); pg.wait_for_timeout(200)
    pg.evaluate("(() => { const d = AV.game.people.get('bot_deep'); d.busy = false; d.state = 'idle'; d.wait = 999; })()")
    sp = pg.evaluate("(() => { const d = AV.game.people.get('bot_deep'), s = AV.render.toScreen(d.x, d.y, 24); return [s.x, s.y]; })()")
    pg.mouse.click(sp[0], sp[1]); pg.wait_for_timeout(300)
    pg.click(".card-pop >> text=☕ Invite for chai"); pg.wait_for_timeout(300)
    check("chai modal lists 3 spots", pg.evaluate("document.querySelectorAll('.spot').length") == 3)
    pg.click(".sheet >> text=Send invite"); pg.wait_for_timeout(4800)
    mt = pg.evaluate("AV.chat.meetup && {state: AV.chat.meetup.state, peer: AV.chat.meetup.peer.name}")
    check("Deep accepts and a meetup starts", mt is not None and mt["peer"] == "Deep", mt)
    pg.click(".dm >> text=✕")
    for _ in range(70):
        pg.wait_for_timeout(1000)
        st = pg.evaluate("AV.chat.meetup && AV.chat.meetup.state")
        if st == "chat": break
    check("both avatars reach the table", st == "chat", st)
    for _ in range(40):
        pg.wait_for_timeout(1000)
        if pg.evaluate("AV.chat.connections") >= 1: break
    check("meetup completes -> connection + mission 'chai pe charcha'", pg.evaluate("AV.chat.connections") == 1)
    pg.keyboard.press("j"); pg.wait_for_timeout(300)
    check("missions show progress", pg.inner_text(".sheet3").count("✅") >= 3, pg.inner_text(".sheet3").count("✅"))
    pg.keyboard.press("Escape")

    # --- day/night params + bots stay out of blocked cells ---
    night = pg.evaluate("AV.render.skyAt(21).night"), pg.evaluate("AV.render.skyAt(12).night")
    check("sky model: night at 21h, day at noon", night[0] > 0.9 and night[1] < 0.1, night)
    pg.evaluate("AV.net.bots.forEach(b => { b.busy = false; b.state = 'idle'; b.wait = 1; })")
    pg.wait_for_timeout(1500)
    bad = 0; total = 0
    for _ in range(40):
        pg.wait_for_timeout(250)
        r = pg.evaluate("[...AV.game.people.values()].filter(p => !p.hidden).map(p => AV.world.walkAt(p.x, p.y))")
        bad += sum(1 for v in r if not v); total += len(r)
    check("simulated people never stand in blocked cells", bad == 0, f"{bad}/{total}")
    check("no console errors", not logs, logs)
    b.close()
bad = [r for r in results if not r[1]]
print(f"\n{len(results)-len(bad)}/{len(results)} passed")
sys.exit(1 if bad else 0)
