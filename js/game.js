/* Amdavad Village 3D — game core: state, movement, third-person camera, input, picking, overlays, main loop. */
(function () {
  'use strict';
  const AV = window.AV, world = AV.world, render = AV.render, cam = render.cam, { clamp } = AV;

  const G = (AV.game = {
    state: 'landing', me: null, people: new Map(), marker: null, updaters: [], overlays: [], hourOverride: null,
    t: 0, onPickPerson: null, onTapGround: null, extraDyn: [], view: 'close',
  });
  const q = new URLSearchParams(location.search);
  if (q.has('hour')) G.hourOverride = +q.get('hour');
  render.lite = q.has('lite');

  const WALK = 150, RUN = 235, RADIUS = 5;
  const VIEWS = { close: { dist: 175, pitch: 0.4 }, far: { dist: 360, pitch: 0.62 }, bird: { dist: 820, pitch: 1.1 } };

  /* ---------- movement ---------- */
  function moveWithCollision(e, dx, dy) {
    const nx = e.x + dx, ny = e.y + dy;
    if (world.canStand(nx, ny, RADIUS)) { e.x = nx; e.y = ny; return true; }
    let ok = false;
    if (dx && world.canStand(e.x + dx, e.y, RADIUS)) { e.x += dx; ok = true; }
    if (dy && world.canStand(e.x, e.y + dy, RADIUS)) { e.y += dy; ok = true; }
    return ok;
  }
  const faceVec = (e, vx, vy) => { e.tface = Math.atan2(vx, vy); };
  G.followPath = function (e, dt, speed) {
    if (!e.path || !e.path.length) { e.moving = false; return false; }
    let budget = speed * dt;
    while (budget > 0 && e.path.length) {
      const p = e.path[0], dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d <= budget) {
        if (!world.canStand(p.x, p.y, RADIUS - 1) && e.path.length > 1) { e.path.shift(); continue; }
        e.x = p.x; e.y = p.y; budget -= d; e.path.shift();
        if (d > 0.5) faceVec(e, dx, dy);
        if (!e.path.length && e.onArrive) { const cb = e.onArrive; e.onArrive = null; cb(e); }
      } else {
        faceVec(e, dx, dy);
        const mx = (dx / d) * budget, my = (dy / d) * budget;
        if (!moveWithCollision(e, mx, my)) { e.path.shift(); }
        e.phase += budget;
        budget = 0;
        e.moving = true;
        return true;
      }
      e.phase += d;
    }
    e.moving = e.path.length > 0;
    return e.moving;
  };
  G.walkTo = function (e, x, y, onArrive) {
    const p = world.findPath(e.x, e.y, x, y);
    e.path = p || [];
    e.onArrive = onArrive || null;
    return !!p;
  };

  /* ---------- entities ---------- */
  G.makeEntity = (o) => Object.assign({ x: 0, y: 0, face: 0, tface: 0, gy: 0, moving: false, phase: 0, path: [], bubble: null, seed: Math.random() * 10 }, o);

  G.start = function (profile, spawnId) {
    const lm = world.lm.find((l) => l.id === spawnId) || world.lm[0];
    let sx = lm.sp.x + (Math.random() - 0.5) * 30, sy = lm.sp.y + (Math.random() - 0.5) * 30;
    if (!world.canStand(sx, sy, 6)) { sx = lm.sp.x; sy = lm.sp.y; }
    G.me = G.makeEntity({ id: 'me', name: profile.name, look: profile.look, interests: profile.interests, x: sx, y: sy, isMe: true });
    // face the river / landmark centre at the start
    G.me.face = G.me.tface = Math.atan2(lm.x - sx, lm.y - sy);
    G.state = 'playing';
    cam.x = sx; cam.z = sy; cam.yaw = G.me.face; G.setView('close', true);
    document.body.classList.add('playing');
    G.updaters.forEach((f) => f.onStart && f.onStart(profile));
  };
  G.snapCam = function () { if (G.me) { cam.x = G.me.x; cam.z = G.me.y; } };
  G.setView = function (v, instant) {
    G.view = v; const p = VIEWS[v]; G.camTarget = p;
    if (instant) { cam.dist = p.dist; cam.pitch = p.pitch; }
  };
  G.cycleView = function () { const o = ['close', 'far', 'bird']; G.setView(o[(o.indexOf(G.view) + 1) % 3]); return G.view; };
  G.wave = function () { if (G.me) { G.me.waveT = G.t; if (G.onWave) G.onWave(); } };
  G.jump = function () { if (G.me && !(G.me.jumpT > G.t - 0.6)) G.me.jumpT = G.t; };

  /* ---------- input ---------- */
  const keys = new Set();
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
  window.addEventListener('keydown', (e) => {
    if (typing() || G.state !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) { keys.add(k); e.preventDefault(); }
    else if (k === 'q' && !e.repeat) G.wave();
    else if (k === ' ' && !e.repeat) { G.jump(); e.preventDefault(); }
    else if (k === 'p' && !e.repeat) { const v = G.cycleView(); if (G.onToast) G.onToast('View: ' + v); }
    else if (k === 'z') cam.yaw -= 0.12;
    else if (k === 'x') cam.yaw += 0.12;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const canvas = document.getElementById('game'), over = document.getElementById('over');
  const ptrs = new Map();
  let tapStart = null, pinch0 = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; drag = { x: e.clientX, y: e.clientY }; }
    else { tapStart = null; drag = null; const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.dist }; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && pinch0) {
      const [a, b] = [...ptrs.values()];
      cam.dist = clamp(pinch0.z / (Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d), cam.min, cam.max);
      if (G.camTarget) G.camTarget = null;
    } else if (drag && ptrs.size === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 6) tapStart.moved = true;
      if (tapStart && tapStart.moved) {
        cam.yaw += dx * 0.0062; cam.pitch = clamp(cam.pitch + dy * 0.0045, 0.12, 1.3);
        G.camTarget = null; document.body.classList.add('looking');
      }
      drag.x = e.clientX; drag.y = e.clientY;
    }
  });
  const endPtr = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch0 = null;
    if (tapStart && ptrs.size === 0 && e.type === 'pointerup') {
      const moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y), dt = performance.now() - tapStart.t;
      if (moved < 7 && dt < 600) onTap(e.clientX, e.clientY);
    }
    if (ptrs.size === 0) { tapStart = null; drag = null; document.body.classList.remove('looking'); }
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); G.zoomBy(e.deltaY < 0 ? 1.09 : 0.92); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  G.zoomBy = (f) => { cam.dist = clamp(cam.dist / f, cam.min, cam.max); G.camTarget = null; };

  function pickPerson(px, py) {
    let best = null, bd = 1e9;
    const eye = render.mats.eye;
    for (const p of G.people.values()) {
      if (p.hidden) continue;
      const a = render.toScreen(p.x, p.y, 0), b = render.toScreen(p.x, p.y, 46);
      if (!a.vis || a.w <= 0) continue;
      const hgt = Math.max(Math.abs(a.y - b.y), 18);
      if (Math.abs(px - b.x) < hgt * 0.45 + 6 && py > b.y - hgt * 0.18 - 6 && py < a.y + 8) {
        const d = Math.hypot(p.x - eye[0], p.y - eye[2]);
        if (d < bd) { bd = d; best = p; }
      }
    }
    return best;
  }
  function onTap(px, py) {
    if (G.state !== 'playing') return;
    const best = pickPerson(px, py);
    if (best) { if (G.onPickPerson) G.onPickPerson(best, px, py); return; }
    const w = render.toWorld(px, py);
    if (!w) return;
    if (G.onTapGround && G.onTapGround(w)) return;
    G.walkToMarker(w.x, w.y);
  }
  G.walkToMarker = function (x, y) {
    const me = G.me;
    if (!me) return;
    const ok = G.walkTo(me, x, y);
    if (ok) {
      const end = me.path.length ? me.path[me.path.length - 1] : { x, y };
      G.marker = { x: end.x, y: end.y, t0: G.t };
    } else G.marker = { x, y, t0: G.t, bad: true };
  };

  /* ---------- update ---------- */
  function updateMe(dt) {
    const me = G.me;
    let f = 0, r = 0;
    if (keys.has('arrowup') || keys.has('w')) f += 1;
    if (keys.has('arrowdown') || keys.has('s')) f -= 1;
    if (keys.has('arrowright') || keys.has('d')) r += 1;
    if (keys.has('arrowleft') || keys.has('a')) r -= 1;
    const speed = keys.has('shift') ? RUN : WALK;
    if (f || r) {
      me.path = []; me.onArrive = null; G.marker = null;
      const fw = render.forward(), rg = [Math.cos(cam.yaw), Math.sin(cam.yaw)];
      let vx = fw[0] * f + rg[0] * r, vy = fw[1] * f + rg[1] * r;
      const l = Math.hypot(vx, vy); vx /= l; vy /= l;
      const dx = vx * speed * dt, dy = vy * speed * dt;
      const moved = moveWithCollision(me, dx, dy);
      faceVec(me, vx, vy);
      me.moving = moved;
      if (moved) me.phase += Math.hypot(dx, dy) * (speed === RUN ? 1.25 : 1);
    } else if (me.path.length) {
      G.followPath(me, dt, speed);
      if (!me.path.length) G.marker = null;
    } else me.moving = false;
  }
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  function animateEntity(e, dt) {
    e.face += angDiff(e.face, e.tface) * Math.min(1, dt * 12);
    const gy = world.heightAt(e.x, e.y);
    e.gy += (gy - e.gy) * Math.min(1, dt * 14);
  }

  const LAND = [['atal', 430, 0.25, 0.9], ['riverfront', 380, 0.3, 2.4], ['kankaria', 560, 0.32, 0.4], ['manek', 340, 0.3, 4.2], ['lawgarden', 420, 0.3, 3.2]];
  let landIdx = 0, landT = 0;
  function updateLandingCam(dt) {
    landT += dt;
    const [id, dist, pitch, yaw0] = LAND[landIdx % LAND.length], lm = world.lm.find((l) => l.id === id) || world.lm[0];
    cam.x += (lm.x - cam.x) * Math.min(1, dt * 1.4); cam.z += (lm.y - cam.z) * Math.min(1, dt * 1.4); cam.y = 26;
    cam.yaw += dt * 0.045; if (landT < 0.05) cam.yaw = yaw0;
    cam.dist += (dist - cam.dist) * Math.min(1, dt * 1.2); cam.pitch += (pitch - cam.pitch) * Math.min(1, dt * 1.2);
    if (landT > 16) { landT = 0; landIdx++; const n = LAND[landIdx % LAND.length]; cam.yaw = n[3]; }
  }

  // keep the camera outside buildings: shorten the boom until the eye clears every wall
  let boomK = 1;
  function boom(dt) {
    const f = render.forward(), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    let safe = cam.dist;
    for (let t = 14; t <= cam.dist; t += 8) {
      const x = cam.x - f[0] * t * cp, z = cam.z - f[1] * t * cp, y = cam.y + t * sp;
      if (world.heightAtCam(x, z) > y - 4) { safe = Math.max(46, t - 14); break; }
    }
    const k = safe / cam.dist;
    boomK += (k - boomK) * Math.min(1, dt * (k < boomK ? 14 : 3));
    render.boomK = boomK;
  }

  /* ---------- overlay (2D canvas on top of WebGL) ---------- */
  const octx = over.getContext('2d');
  function wrapText(ctx, text, maxW) {
    const words = String(text).split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  render.roundRect = rrect;
  const FONT = '"Baloo Bhai 2","Segoe UI",system-ui,sans-serif';
  function drawOverlay(ctx, env) {
    const eye = render.mats.eye, VW = render.view.cw, VH = render.view.ch;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // landmark labels
    if (G.state === 'playing' || true) {
      ctx.font = `700 12px ${FONT}`;
      for (const l of world.lm) {
        const d = Math.hypot(l.x - eye[0], l.y - eye[2]);
        if (d > 1300 || d < 60) continue;
        const s = render.toScreen(l.x, l.y, 150 + (l.labelDy ? -l.labelDy * 0.5 : 0));
        if (!s.vis) continue;
        const text = l.emoji + '  ' + l.name, w = ctx.measureText(text).width + 20;
        ctx.globalAlpha = clamp(1.4 - d / 900, 0.35, 1) * (G.state === 'playing' ? 1 : 0.0);
        if (ctx.globalAlpha <= 0.01) continue;
        ctx.fillStyle = 'rgba(20,24,43,0.78)'; rrect(ctx, s.x - w / 2, s.y - 11, w, 22, 6); ctx.fill();
        ctx.fillStyle = '#ffb703'; ctx.fillRect(s.x - w / 2, s.y - 11, 3, 22);
        ctx.fillStyle = '#fff6e5'; ctx.fillText(text, s.x + 2, s.y + 1);
      }
      ctx.globalAlpha = 1;
    }
    if (G.state !== 'playing') return;
    const list = G.me ? [G.me, ...G.people.values()] : [];
    // name tags
    for (const e of list) {
      if (e.hidden) continue;
      const d = Math.hypot(e.x - eye[0], e.y - eye[2]);
      if (!e.isMe && d > 720) continue;
      const s = render.toScreen(e.x, e.y, (e.gy || 0) + 56);
      if (!s.vis) continue;
      const fs = clamp(14 * Math.pow(230 / d, 0.45), 10, 16);
      ctx.font = `800 ${fs}px ${FONT}`;
      const label = e.name.toUpperCase(), w = ctx.measureText(label).width + 12;
      ctx.fillStyle = e.isMe ? 'rgba(255,183,3,0.96)' : 'rgba(20,24,43,0.74)';
      rrect(ctx, s.x - w / 2, s.y - fs * 0.62, w, fs * 1.24, 4); ctx.fill();
      ctx.fillStyle = e.isMe ? '#2a1d00' : '#fff6e5'; ctx.fillText(label, s.x, s.y + 1);
      if (!e.isMe && e.chaiOpen) { ctx.font = `${fs}px system-ui`; ctx.fillText('☕', s.x + w / 2 + 8, s.y + 1); }
    }
    // speech bubbles
    for (const e of list) {
      const bb = e.bubble;
      if (!bb || e.hidden) continue;
      if (G.t > bb.until) { e.bubble = null; continue; }
      const d = Math.hypot(e.x - eye[0], e.y - eye[2]);
      if (!e.isMe && d > 640) continue;
      const s = render.toScreen(e.x, e.y, (e.gy || 0) + 56);
      if (!s.vis) continue;
      const fs = clamp(14 * Math.pow(230 / d, 0.4), 11, 16);
      ctx.font = `600 ${fs}px ${FONT}`;
      const lines = wrapText(ctx, bb.text, 190), lh = fs * 1.25;
      let tw = 0; for (const l of lines) tw = Math.max(tw, ctx.measureText(l).width);
      const bw = tw + 20, bh = lines.length * lh + 12, topY = s.y - fs * 0.62 - 12;
      const bx = clamp(s.x - bw / 2, 6, VW - bw - 6), by = topY - bh;
      ctx.globalAlpha = Math.min(1, (bb.until - G.t) / 0.45, (G.t - bb.born) / 0.12 + 0.2);
      ctx.fillStyle = e.isMe ? '#ffe9a8' : '#fffaf0';
      rrect(ctx, bx, by, bw, bh, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s.x - 6, by + bh - 0.5); ctx.lineTo(s.x, by + bh + 7); ctx.lineTo(s.x + 6, by + bh - 0.5); ctx.fill();
      ctx.fillStyle = '#2b2118'; ctx.textAlign = 'left';
      lines.forEach((l, i) => ctx.fillText(l, bx + 10, by + 6 + lh * (i + 0.5)));
      ctx.textAlign = 'center'; ctx.globalAlpha = 1;
    }
    // cafe markers
    if (AV.places && AV.places.spots) {
      ctx.font = '16px system-ui';
      for (const sp of AV.places.spots) {
        const d = Math.hypot(sp.x - eye[0], sp.y - eye[2]);
        if (d > 520) continue;
        const s = render.toScreen(sp.x, sp.y, 112);
        if (!s.vis) continue;
        ctx.globalAlpha = clamp(1.3 - d / 520, 0.3, 1);
        ctx.fillStyle = 'rgba(20,24,43,0.8)'; ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, 6.3); ctx.fill();
        ctx.fillText('☕', s.x, s.y + 1);
      }
      ctx.globalAlpha = 1;
    }
    for (const f of G.overlays) f(ctx, env);
  }

  /* ---------- dynamic 3D layer ---------- */
  function fillDyn(D) {
    const m = G.marker;
    if (m && G.state === 'playing') {
      const k = ((D.t - m.t0) * 1.3) % 1, y = world.heightAt(m.x, m.y) + 1.6, c = m.bad ? '#e63946' : '#ffb703';
      D.mb.ring(m.x, y, m.y, 5 + k * 9, 7 + k * 9.6, 20, c);
      D.mb.disc(m.x, y + 0.1, m.y, 3.2, 10, c);
      if (m.bad && D.t - m.t0 > 0.7) G.marker = null;
    }
    const list = G.me ? [G.me, ...G.people.values()] : [];
    const eye = render.mats.eye;
    for (const e of list) {
      if (e.hidden) continue;
      if (Math.abs(e.x - eye[0]) > 1600 || Math.abs(e.y - eye[2]) > 1600) continue;
      AV.people3d.draw(D, e);
    }
    for (const x of G.extraDyn) if (x.draw3) x.draw3(D);
    // landing: ambient wanderers are supplied by net.updateIdle through G.people
  }

  /* ---------- frame ---------- */
  const t0 = performance.now();
  let last = t0, frames = 0, fpsT = t0, fps = 0;
  const dbg = document.getElementById('dbg');

  function step(dt, env) {
    if (G.state === 'playing' && G.me) {
      updateMe(dt);
      for (const u of G.updaters) u.update && u.update(dt, env);
      const k = Math.min(1, dt * 7);
      cam.x += (G.me.x - cam.x) * k; cam.z += (G.me.y - cam.z) * k;
      cam.y += (G.me.gy + 22 - cam.y) * Math.min(1, dt * 5);
      if (G.camTarget) { cam.dist += (G.camTarget.dist - cam.dist) * Math.min(1, dt * 4); cam.pitch += (G.camTarget.pitch - cam.pitch) * Math.min(1, dt * 4); }
      animateEntity(G.me, dt);
      boom(dt);
    } else {
      updateLandingCam(dt);
      for (const u of G.updaters) u.updateIdle && u.updateIdle(dt, env);
    }
    for (const p of G.people.values()) animateEntity(p, dt);
  }

  function frame(now) {
    const raw = Math.max(0, (now - last) / 1000);
    last = now; G.t = (now - t0) / 1000;
    const hour = G.hourOverride !== null ? G.hourOverride : AV.istHour();
    // normal: one step capped at 50 ms. ?nodraw (tests): catch up in real time with 50 ms sub-steps
    const n = render.skip ? Math.min(20, Math.max(1, Math.ceil(raw / 0.05))) : 1;
    const dt = render.skip ? Math.min(0.05, raw / n) : Math.min(raw, 0.05);
    const env = { t: G.t, hour, dt };
    for (let i = 0; i < n; i++) step(dt, env);

    render.frame(env, fillDyn);

    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, over.width, over.height);
    octx.setTransform(render.view.dpr, 0, 0, render.view.dpr, 0, 0);
    drawOverlay(octx, env);

    frames++;
    if (now - fpsT > 500) { fps = Math.round((frames * 1000) / (now - fpsT)); frames = 0; fpsT = now; G.fps = fps; }
    if (dbg && q.has('debug')) dbg.textContent = `fps ${fps} tris ${(render.stats.tris / 1000) | 0}k chunks ${render.stats.drawn} dist ${cam.dist | 0} me ${G.me ? (G.me.x | 0) + ',' + (G.me.y | 0) : '-'} people ${G.people.size}`;
    requestAnimationFrame(frame);
  }

  G.init = function () {
    world.build();
    if (!render.init(canvas)) {
      document.getElementById('nogl').hidden = false;
      return false;
    }
    const rs = () => render.resize(canvas, over);
    rs(); window.addEventListener('resize', rs);
    return true;
  };
  G.run = function () { requestAnimationFrame(frame); };
})();
