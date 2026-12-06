# Amdavad Village 3D

A walkable, browser-only 3D Ahmedabad (Sabarmati Riverfront, Atal Bridge, Kankaria, Law Garden, Manek Chowk, Sabarmati Ashram, Science City and more).
Raw WebGL2, plain `<script>` files, no libraries, no build step, no image assets. Open `index.html` in a recent browser (works from `file://`).

UX structure studied from peopleofahmedabad.com (hero, place card, hotkey rail, Plans, travel list, leaderboard, missions, radar, clock/AQI, "Kem cho" wave counter). All code, geometry and branding here are original.

## Play
- **Move:** WASD / arrows (Shift runs), or click the ground / radar to walk there (A* pathfinding, bridges included)
- **Camera:** drag to orbit, wheel / pinch to zoom, `P` cycles close/far/bird, `Z`/`X` rotate
- **Social:** click a person for their card, `Q` wave, DM, ☕ invite for chai (pick a cafe, both avatars walk there)
- **Sheets:** `F` find people, `Y` leaderboard, `T` travel, `G` plans, `J` missions, `K` my card, `M` more, `Esc` close
- URL flags: `?hour=21` force IST hour, `?lite=1` cheaper rendering, `?nodraw=1` skip drawing (fast logic tests), `?debug` fps overlay

## Layout
`js/gl.js` mesh builder + GL helpers, `scene.js` city (chunked static meshes), `lm3d.js` landmarks, `render.js` shaders/sky/camera,
`people3d.js` avatars, `game.js` input/camera/loop, `world.js` + `landmarks.js` collision mask and A*, `net.js` simulated people (swap point for Supabase),
`chat.js` DMs/chai/meetups, `places.js` cafes (swap point for Google Places), `hud.js` sheets/HUD, `ui.js` registration.
`amdavad-village/` is the earlier 2D build, kept as a fallback.

## Tests
`python tests/func3d.py` runs 36 headless checks (Playwright + Chrome): registration, camera-relative movement, water blocking, tap-to-walk, bridge pathing,
person picking, wave counter, all sheets, plans + bot reply, DM, chai meetup to connection, missions, day/night, bots never in blocked cells, no console errors.
`tests/ui3d.py` and `tests/tour3d.py` take screenshots.

## Later phase
Real Google Maps / Places and Supabase Realtime plug in behind `places.js` and `net.js`. No keys or secrets are in this code.

## Known gaps
Gate signboard text is not drawn; night windows speckle under software GL; performance on real GPUs not measured (about 120k visible triangles).
