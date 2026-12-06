/* Amdavad Village — world model: projection, Sabarmati river, procedural lots/buildings,
   collision mask and A* pathfinding. Landmarks plug in through AV.world.defineLandmark().
   Landmark coordinates are APPROXIMATE placeholders (verify with Google Places before the real-map swap). */
(function () {
  'use strict';
  const AV = window.AV;
  const { rng, clamp, shade } = AV;

  const W = 4300, H = 3290;
  const LON0 = 72.49, LON1 = 72.61, LAT0 = 23.085, LAT1 = 23.0;
  const CELL = 8;
  const GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL);

  // River geometry (world units). Water half-width 46, walls 50, promenade to 78, green belt to 94.
  const WATER_HALF = 46, WALL_HALF = 50, PROM_HALF = 78, BELT_HALF = 94, RIVER_CLEAR = 104;

  const world = (AV.world = {
    W, H, CELL, GW, GH, WATER_HALF, WALL_HALF, PROM_HALF, BELT_HALF,
    specs: [], lm: [], bridges: [], lots: [], items: [], ground: [], sky: [], emissive: [], lamps: [],
    ops: [], stalls: [], grid: null, gridDil: null, riverPts: [], ready: false,
  });

  function project(lat, lon) {
    return { x: ((lon - LON0) / (LON1 - LON0)) * W, y: ((LAT0 - lat) / (LAT0 - LAT1)) * H };
  }
  function unproject(x, y) {
    return { lat: LAT0 - (y / H) * (LAT0 - LAT1), lon: LON0 + (x / W) * (LON1 - LON0) };
  }
  world.project = project;
  world.unproject = unproject;

  /* ---------- river ---------- */
  function catmull(pts, n) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < n; s++) {
        const t = s / n, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function nearestOnPolyline(pts, x, y) {
    let best = { d: Infinity };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const l2 = dx * dx + dy * dy || 1;
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1);
      const px = a.x + dx * t, py = a.y + dy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < best.d) {
        const l = Math.sqrt(l2);
        best = { d, px, py, tx: dx / l, ty: dy / l, i, t };
      }
    }
    return best;
  }
  world.nearestRiver = (x, y) => nearestOnPolyline(world.riverPts, x, y);

  // Point on the river centreline at a given world y, with unit tangent and "west" normal.
  world.riverAtY = function (y) {
    const p = world.riverPts;
    for (let i = 0; i < p.length - 1; i++) {
      if ((p[i].y <= y && p[i + 1].y >= y) || (p[i].y >= y && p[i + 1].y <= y)) {
        const dy = p[i + 1].y - p[i].y || 1;
        const t = (y - p[i].y) / dy;
        const x = p[i].x + (p[i + 1].x - p[i].x) * t;
        let tx = p[i + 1].x - p[i].x, ty = dy;
        const l = Math.hypot(tx, ty);
        tx /= l; ty /= l;
        if (ty < 0) { tx = -tx; ty = -ty; }
        return { x, y, tx, ty, nx: -ty, ny: tx }; // +n points west
      }
    }
    return { x: p[0].x, y, tx: 0, ty: 1, nx: -1, ny: 0 };
  };
  world.onRiver = function (lat, off) {
    const r = world.riverAtY(project(lat, 72.5).y);
    return { x: r.x + r.nx * off, y: r.y + r.ny * off };
  };

  world.offsetRiver = function (off) {
    const p = world.riverPts, out = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      out.push({ x: p[i].x - ty * off, y: p[i].y + tx * off });
    }
    return out;
  };

  /* ---------- registries used by landmarks ---------- */
  world.defineLandmark = (spec) => world.specs.push(spec);
  world.addItem = (it) => world.items.push(it);
  world.addGround = (layer, bbox, fn) => world.ground.push({ layer, bbox, fn });
  world.addSky = (fn) => world.sky.push(fn);
  world.addEmissive = (bbox, fn) => world.emissive.push({ bbox, fn });
  world.blockRect = (x, y, w, h) => world.ops.push({ t: 0, s: 'r', x, y, w, h });
  world.blockCircle = (x, y, r) => world.ops.push({ t: 0, s: 'c', x, y, r });
  world.walkRect = (x, y, w, h) => world.ops.push({ t: 1, s: 'r', x, y, w, h });
  world.walkCircle = (x, y, r) => world.ops.push({ t: 1, s: 'c', x, y, r });

  /* ---------- drawing helpers for static things ---------- */
  function drawBuilding(ctx, b, env) {
    const { x, y, w, d, h } = b, y2 = y + d;
    let fade = false;
    const f = env.focus;
    if (f && y2 > f.y && f.x > x - 8 && f.x < x + w + 8 && f.y - 34 < y2 && f.y > y2 - h - d) fade = true;
    if (fade) ctx.globalAlpha = 0.38;
    ctx.fillStyle = 'rgba(40,30,20,0.17)';
    ctx.fillRect(x + 7, y2 - 3, w + h * 0.4, 11 + h * 0.22);
    ctx.fillStyle = b.wall;
    ctx.fillRect(x, y2 - h, w, h);
    if (env.zoom > 0.5 && w > 22 && h > 18) {
      const rows = Math.max(1, Math.floor((h - 10) / 15)), cols = Math.max(1, Math.floor((w - 6) / 17));
      ctx.fillStyle = b.win;
      ctx.beginPath();
      const ox = x + (w - cols * 17 + 8) / 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) ctx.rect(ox + c * 17, y2 - h + 7 + r * 15, 8, 8);
      ctx.fill();
      ctx.fillStyle = shade(b.wall, -0.3);
      ctx.fillRect(x + w / 2 - 4, y2 - 11, 8, 11);
    }
    ctx.fillStyle = b.roof;
    ctx.fillRect(x, y2 - h - d, w, d);
    ctx.fillStyle = b.rim;
    ctx.fillRect(x, y2 - h - d, w, 3);
    ctx.fillRect(x, y2 - h - d, 3, d);
    if (b.deco) {
      for (const k of b.deco) {
        if (k.t === 0) {
          ctx.fillStyle = '#9aa3a8';
          ctx.beginPath(); ctx.arc(x + k.dx, y2 - h - d + k.dy, k.s, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#7d868b'; ctx.fillRect(x + k.dx - k.s, y2 - h - d + k.dy, k.s * 2, 2);
        } else {
          ctx.fillStyle = '#c7ccce'; ctx.fillRect(x + k.dx, y2 - h - d + k.dy, k.s * 1.6, k.s);
        }
      }
    }
    if (fade) ctx.globalAlpha = 1;
  }

  function drawTree(ctx, t, env) {
    const r = t.r, f = env.focus;
    let fade = f && t.y2 > f.y && Math.abs(f.x - t.x) < r + 6 && f.y > t.y2 - r * 2.7;
    if (fade) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(30,40,20,0.22)';
    ctx.beginPath(); ctx.ellipse(t.x + 4, t.y2 + 1, r * 0.95, r * 0.34, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(t.x - 2.5, t.y2 - r * 1.0, 5, r * 1.0);
    const sw = env.zoom > 0.45 ? Math.sin(env.t * 1.1 + t.seed) * 1.3 : 0;
    ctx.fillStyle = t.c1;
    ctx.beginPath(); ctx.arc(t.x + sw, t.y2 - r * 1.6, r, 0, 6.3); ctx.fill();
    ctx.fillStyle = t.c2;
    ctx.beginPath(); ctx.arc(t.x - r * 0.28 + sw, t.y2 - r * 1.9, r * 0.62, 0, 6.3); ctx.fill();
    if (t.c3 && env.zoom > 0.5) {
      ctx.fillStyle = t.c3;
      for (let i = 0; i < 5; i++) {
        const a = t.seed * 7 + i * 1.7;
        ctx.fillRect(t.x + sw + Math.cos(a) * r * 0.6, t.y2 - r * 1.6 + Math.sin(a * 1.3) * r * 0.6, 3, 3);
      }
    }
    if (fade) ctx.globalAlpha = 1;
  }

  function drawLamp(ctx, l) {
    ctx.fillStyle = 'rgba(30,30,30,0.2)';
    ctx.fillRect(l.x - 1, l.y2 - 1, 8, 3);
    ctx.fillStyle = '#4b5258';
    ctx.fillRect(l.x - 1.5, l.y2 - 26, 3, 26);
    ctx.fillStyle = '#f6e7b4';
    ctx.beginPath(); ctx.arc(l.x, l.y2 - 28, 4.2, 0, 6.3); ctx.fill();
  }

  function drawBench(ctx, b) {
    ctx.fillStyle = 'rgba(30,30,30,0.18)';
    ctx.fillRect(b.x - 12, b.y2 - 1, 26, 5);
    ctx.fillStyle = '#6a4a35';
    ctx.fillRect(b.x - 12, b.y2 - 9, 24, 5);
    ctx.fillStyle = '#8a6347';
    ctx.fillRect(b.x - 12, b.y2 - 14, 24, 4);
    ctx.fillStyle = '#3b3b3b';
    ctx.fillRect(b.x - 11, b.y2 - 4, 3, 4);
    ctx.fillRect(b.x + 8, b.y2 - 4, 3, 4);
  }

  /* 2.5D box used by landmarks. (x,y2) = left/baseline corner; d = depth; h = wall height */
  world.box = function (ctx, x, y2, w, d, h, roof, wall) {
    ctx.fillStyle = 'rgba(40,30,20,0.17)';
    ctx.fillRect(x + 7, y2 - 3, w + h * 0.4, 11 + h * 0.22);
    ctx.fillStyle = wall;
    ctx.fillRect(x, y2 - h, w, h);
    ctx.fillStyle = roof;
    ctx.fillRect(x, y2 - h - d, w, d);
    ctx.fillStyle = shade(roof, 0.25);
    ctx.fillRect(x, y2 - h - d, w, 3);
  };

  const GREENS = [['#4f8a3c', '#68a44d'], ['#46803a', '#5f9c48'], ['#5a9442', '#78b457'], ['#3f7a40', '#58934f']];
  world.addTree = function (x, y, r, rand, flower) {
    const g = GREENS[Math.floor(rand() * GREENS.length)];
    const gul = flower || rand() < 0.07; // gulmohar: orange blossoms
    world.addItem({
      kind: 'tree', x, y2: y, bx0: x - r - 3, bx1: x + r + 3, by0: y - r * 2.7, by1: y + 6, r, seed: rand() * 100,
      c1: gul ? '#4b8a38' : g[0], c2: gul ? '#e0683f' : g[1], c3: gul ? '#f09a5b' : rand() < 0.2 ? '#f7d85b' : null,
      draw: drawTree,
    });
  };
  world.addLamp = function (x, y, glow) {
    const it = { kind: 'lamp', x, y2: y, bx0: x - 6, bx1: x + 8, by0: y - 36, by1: y + 4, glow: glow || 90, small: true, draw: drawLamp };
    world.addItem(it);
    world.lamps.push(it);
  };
  world.addBench = (x, y) => world.addItem({ kind: 'bench', x, y2: y, bx0: x - 14, bx1: x + 15, by0: y - 16, by1: y + 6, small: true, draw: drawBench });

  /* ---------- build ---------- */
  const OLD_CENTER_LL = [23.0262, 72.5845];

  const PAL = {
    old: { roofs: ['#c97b5a', '#d9a066', '#b5694f', '#e0b07a', '#cf8e64', '#bd7a52'], win: 'rgba(60,40,30,0.55)' },
    west: { roofs: ['#d8d4cc', '#c9cfd6', '#e3d5c1', '#b9c4c9', '#dcc9b6', '#cbd3c4'], win: 'rgba(40,70,95,0.5)' },
    east: { roofs: ['#e8c9a0', '#d9b8a8', '#c7d0b0', '#e5d3a5', '#d8c0b0', '#cdb99a'], win: 'rgba(50,60,80,0.5)' },
  };

  function build() {
    const rand = rng(20261206);

    // river
    const ctlLL = [[23.1, 72.5872], [23.085, 72.587], [23.07, 72.5862], [23.061, 72.584], [23.048, 72.5775], [23.037, 72.5712],
      [23.027, 72.5705], [23.018, 72.5725], [23.01, 72.576], [23.0, 72.58], [22.985, 72.5815]];
    world.riverPts = catmull(ctlLL.map((p) => project(p[0], p[1])), 14);
    world.ops.push({ t: 0, s: 'stroke', pts: world.riverPts, w: WATER_HALF * 2 });

    // bridges
    const bridgeDefs = [
      ['subhash', 'Subhash Bridge', 23.0605], ['dadhichi', 'Dadhichi Bridge', 23.0475], ['atal', 'Atal Bridge', 23.0368],
      ['nehru', 'Nehru Bridge', 23.0262], ['ellis', 'Ellis Bridge', 23.0222], ['sardar', 'Sardar Bridge', 23.0128],
    ];
    for (const [id, name, lat] of bridgeDefs) {
      const r = world.riverAtY(project(lat, 72.5).y);
      const b = { id, name, x: r.x, y: r.y, tx: r.tx, ty: r.ty, ax: r.nx, ay: r.ny, len: 214, wid: id === 'atal' ? 64 : 52 };
      b.ang = Math.atan2(b.ay, b.ax);
      world.bridges.push(b);
      world.ops.push({ t: 1, s: 'rr', x: b.x, y: b.y, w: b.len, h: b.wid, ang: b.ang });
    }

    // landmarks: resolve positions
    for (const spec of world.specs) {
      const p = spec.pos(world);
      const ll = unproject(p.x, p.y);
      world.lm.push(Object.assign({}, spec, { x: p.x, y: p.y, lat: ll.lat, lon: ll.lon }));
    }

    // lots
    const oc = project(OLD_CENTER_LL[0], OLD_CENTER_LL[1]);
    const districtAt = (x, y) => {
      if (Math.hypot(x - oc.x, y - oc.y) < 520) return 'old';
      const r = nearestOnPolyline(world.riverPts, x, y);
      return (x - r.px) * r.ty - (y - r.py) * r.tx < 0 ? 'west' : 'east';
    };
    world.districtAt = districtAt;
    const lots = world.lots;
    const lotOK = (x, y, w, h) => {
      if (x < 44 || y < 44 || x + w > W - 44 || y + h > H - 44) return false;
      const pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h], [x + w / 2, y + h / 2], [x + w / 2, y], [x + w / 2, y + h], [x, y + h / 2], [x + w, y + h / 2]];
      for (const p of pts) if (nearestOnPolyline(world.riverPts, p[0], p[1]).d < RIVER_CLEAR) return false;
      const cx = x + w / 2, cy = y + h / 2, hr = Math.hypot(w, h) / 2;
      for (const lm of world.lm) if (lm.excl && Math.hypot(cx - lm.x, cy - lm.y) < lm.excl + hr * 0.7) return false;
      for (const b of world.bridges) {
        const u = (cx - b.x) * b.ax + (cy - b.y) * b.ay, v = (cx - b.x) * b.tx + (cy - b.y) * b.ty;
        if (Math.abs(u) < 270 && Math.abs(v) < 38 + hr * 0.8) return false;
      }
      for (const l of lots) if (x < l.x + l.w + 12 && x + w > l.x - 12 && y < l.y + l.h + 12 && y + h > l.y - 12) return false;
      return true;
    };

    const grids = [
      { name: 'old', lot: 66, road: 26, ox: 17, oy: 11 },
      { name: 'west', lot: 104, road: 38, ox: 5, oy: 23 },
      { name: 'east', lot: 84, road: 32, ox: 29, oy: 3 },
    ];
    for (const g of grids) {
      const per = g.lot + g.road;
      for (let j = 0; j * per < H; j++) {
        let skip = false;
        for (let i = 0; i * per < W; i++) {
          if (skip) { skip = false; continue; }
          const x = g.ox + i * per, y = g.oy + j * per;
          if (districtAt(x + g.lot / 2, y + g.lot / 2) !== g.name) continue;
          let w = g.lot;
          if (g.name !== 'old' && rand() < 0.16 && districtAt(x + per + g.lot / 2, y + g.lot / 2) === g.name) { w = g.lot * 2 + g.road; }
          if (!lotOK(x, y, w, g.lot)) {
            if (w !== g.lot && lotOK(x, y, g.lot, g.lot)) w = g.lot; else continue;
          }
          if (w !== g.lot) skip = true;
          const r = rand();
          const kind = r < 0.07 ? 'park' : r < 0.12 ? 'empty' : r < 0.15 ? 'plaza' : 'built';
          lots.push({ x, y, w, h: g.lot, kind, dist: g.name, dots: [] });
        }
      }
    }

    // fill lots
    let bid = 0;
    const addBuilding = (x, y, w, d, hgt, dist) => {
      const pal = PAL[dist];
      const roof = pal.roofs[Math.floor(rand() * pal.roofs.length)];
      const b = {
        x, y, w, d, h: hgt, roof, wall: shade(roof, -0.24), rim: shade(roof, 0.22), win: pal.win, id: bid++,
        deco: [], dist, x0: x, y2: y + d, bx0: x - 2, bx1: x + w + hgt * 0.45, by0: y + d - hgt - d - 2, by1: y + d + 14,
        draw: null,
      };
      if (w > 30 && rand() < 0.6) b.deco.push({ t: 0, dx: 8 + rand() * (w - 16), dy: 8 + rand() * Math.max(2, d - 14), s: 5 });
      if (w > 30 && rand() < 0.5) b.deco.push({ t: 1, dx: 6 + rand() * (w - 18), dy: 5 + rand() * Math.max(2, d - 10), s: 7 });
      b.draw = (ctx, _it, env) => drawBuilding(ctx, b, env);
      b.lit = rand() < 0.55;
      world.addItem(b);
      world.blockRect(x, y, w, d);
      world.buildings = world.buildings || [];
      world.buildings.push(b);
    };

    for (const l of lots) {
      if (l.kind === 'park') {
        for (let i = 0; i < 10; i++) l.dots.push({ x: rand() * l.w, y: rand() * l.h, c: rand() < 0.5 ? '#f4d35e' : '#f08a8a' });
        const n = 4 + Math.floor(rand() * 4);
        for (let i = 0; i < n; i++) world.addTree(l.x + 14 + rand() * (l.w - 28), l.y + 22 + rand() * (l.h - 30), 11 + rand() * 6, rand);
        continue;
      }
      if (l.kind === 'empty') {
        const n = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < n; i++) world.addTree(l.x + 10 + rand() * (l.w - 20), l.y + 20 + rand() * (l.h - 24), 9 + rand() * 5, rand);
        continue;
      }
      if (l.kind === 'plaza') {
        world.addTree(l.x + l.w / 2, l.y + l.h / 2 + 8, 13, rand, true);
        continue;
      }
      const m = 4;
      if (l.dist === 'old') {
        const nx = l.w > 100 ? 3 : rand() < 0.4 ? 1 : 2, ny = rand() < 0.3 ? 1 : 2;
        const gw = (l.w - 2 * m - (nx - 1) * 3) / nx, gh = (l.h - 2 * m - (ny - 1) * 3) / ny;
        for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
          addBuilding(l.x + m + a * (gw + 3), l.y + m + b * (gh + 3), gw, gh, 14 + rand() * 20, 'old');
        }
      } else if (l.dist === 'west') {
        const r = rand();
        if (r < 0.5) {
          const w = l.w - 16 - rand() * 18, d = l.h - 18 - rand() * 22;
          addBuilding(l.x + 8 + rand() * (l.w - w - 16), l.y + 8 + rand() * (l.h - d - 16), w, d, 34 + rand() * 54, 'west');
        } else if (r < 0.82) {
          const half = (l.w - 24 - 14) / 2;
          for (let a = 0; a < 2; a++) addBuilding(l.x + 12 + a * (half + 14), l.y + 12, half, l.h - 26, 30 + rand() * 40, 'west');
        } else {
          const tw = 46 + rand() * 12;
          addBuilding(l.x + l.w / 2 - tw / 2, l.y + l.h / 2 - tw / 2, tw, tw, 100 + rand() * 40, 'west');
          world.addTree(l.x + 14, l.y + l.h - 10, 10, rand);
          world.addTree(l.x + l.w - 14, l.y + l.h - 10, 10, rand);
        }
      } else {
        const n = 2;
        const cw = (l.w - 12 - 10 * (n - 1)) / n, ch = (l.h - 12 - 10) / 2;
        for (let a = 0; a < n; a++) for (let b = 0; b < 2; b++) {
          if (rand() < 0.15) { world.addTree(l.x + 6 + a * (cw + 10) + cw / 2, l.y + 6 + b * (ch + 10) + ch, 10, rand); continue; }
          addBuilding(l.x + 6 + a * (cw + 10), l.y + 6 + b * (ch + 10), cw, ch, 20 + rand() * 20, 'east');
        }
      }
      if (rand() < 0.3) world.addTree(l.x + (rand() < 0.5 ? 2 : l.w - 2), l.y + l.h + 8, 10, rand);
    }

    // riverfront belt: trees, lamps, benches
    for (const side of [1, -1]) {
      const off = 98 * side;
      const pts = world.offsetRiver(off);
      let acc = 0, accLamp = 0, accBench = 0;
      const lampPts = world.offsetRiver(64 * side), benchPts = world.offsetRiver(70 * side);
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        acc += seg; accLamp += seg; accBench += seg;
        const nearBridge = (p) => world.bridges.some((b) => Math.abs((p.x - b.x) * b.tx + (p.y - b.y) * b.ty) < 70);
        if (acc > 84) { acc = 0; if (!nearBridge(pts[i]) && pts[i].y > 30 && pts[i].y < H - 30) world.addTree(pts[i].x + (rand() - 0.5) * 20, pts[i].y + (rand() - 0.5) * 10, 11 + rand() * 4, rand); }
        if (accLamp > 72) { accLamp = 0; const p = lampPts[i]; if (!nearBridge(p) && p.y > 30 && p.y < H - 30) world.addLamp(p.x, p.y, 96); }
        if (accBench > 250) { accBench = 0; const p = benchPts[i]; if (!nearBridge(p) && p.y > 30 && p.y < H - 30) world.addBench(p.x, p.y); }
      }
    }

    // landmark internals
    for (const lm of world.lm) if (lm.init) lm.init(lm, world, rng(lm.x * 13 + lm.y * 7));

    // lamps at lot corners in the old city & on bridges
    for (const b of world.bridges) for (const s of [-1, 1]) for (const k of [-70, 0, 70]) {
      world.addLamp(b.x + b.ax * k + b.tx * (b.wid / 2 + 4) * s, b.y + b.ay * k + b.ty * (b.wid / 2 + 4) * s, 86);
    }

    world.items.sort((a, b) => a.y2 - b.y2);
    world.ground.sort((a, b) => a.layer - b.layer);
    world.maxItemH = 190;
    buildMask();
    world.spawnPoints();
    world.ready = true;
  }
  world.build = build;

  /* ---------- collision mask & pathfinding ---------- */
  function buildMask() {
    const c = document.createElement('canvas');
    c.width = GW; c.height = GH;
    const m = c.getContext('2d', { willReadFrequently: true });
    m.fillStyle = '#fff'; m.fillRect(0, 0, GW, GH);
    m.scale(1 / CELL, 1 / CELL);
    for (const op of world.ops) {
      const col = op.t ? '#fff' : '#000';
      m.fillStyle = col; m.strokeStyle = col;
      if (op.s === 'r') m.fillRect(op.x, op.y, op.w, op.h);
      else if (op.s === 'c') { m.beginPath(); m.arc(op.x, op.y, op.r, 0, 6.2832); m.fill(); }
      else if (op.s === 'rr') { m.save(); m.translate(op.x, op.y); m.rotate(op.ang); m.fillRect(-op.w / 2, -op.h / 2, op.w, op.h); m.restore(); }
      else if (op.s === 'stroke') {
        m.lineWidth = op.w; m.lineJoin = 'round'; m.beginPath();
        op.pts.forEach((p, i) => (i ? m.lineTo(p.x, p.y) : m.moveTo(p.x, p.y))); m.stroke();
      }
    }
    m.fillStyle = '#000';
    m.fillRect(0, 0, W, 26); m.fillRect(0, H - 26, W, 26); m.fillRect(0, 0, 26, H); m.fillRect(W - 26, 0, 26, H);
    const d = m.getImageData(0, 0, GW, GH).data;
    const grid = new Uint8Array(GW * GH);
    for (let i = 0; i < grid.length; i++) grid[i] = d[i * 4] > 127 ? 1 : 0;
    const dil = new Uint8Array(GW * GH);
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x;
      if (!grid[i]) continue;
      dil[i] = grid[i - 1] && grid[i + 1] && grid[i - GW] && grid[i + GW] && grid[i - GW - 1] && grid[i - GW + 1] && grid[i + GW - 1] && grid[i + GW + 1] ? 1 : 0;
    }
    world.grid = grid; world.gridDil = dil;
  }

  world.walkAt = (x, y) => {
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0;
    if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return false;
    return world.grid[cy * GW + cx] === 1;
  };
  world.canStand = (x, y, r) => {
    r = r === undefined ? 5 : r;
    return world.walkAt(x, y) && world.walkAt(x + r, y) && world.walkAt(x - r, y) && world.walkAt(x, y + r) && world.walkAt(x, y - r);
  };

  // nearest comfortable (dilated-walkable) cell to a world point, as cell index, or -1
  function nearestFreeCell(x, y, maxR) {
    const cx = clamp((x / CELL) | 0, 0, GW - 1), cy = clamp((y / CELL) | 0, 0, GH - 1);
    if (world.gridDil[cy * GW + cx]) return cy * GW + cx;
    maxR = maxR || 60;
    for (let r = 1; r <= maxR; r++) {
      let best = -1, bd = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        if (world.gridDil[ny * GW + nx]) { const dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = ny * GW + nx; } }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  world.nearestWalkable = (x, y) => {
    const c = nearestFreeCell(x, y, 80);
    if (c < 0) return { x, y };
    return { x: (c % GW) * CELL + CELL / 2, y: ((c / GW) | 0) * CELL + CELL / 2 };
  };

  const N = GW * GH;
  const G = new Float32Array(N), PAR = new Int32Array(N), SEEN = new Uint32Array(N), CLOSED = new Uint32Array(N);
  let stamp = 0;
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

  function los(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), n = Math.ceil(len / 4);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!world.canStand(x0 + dx * t, y0 + dy * t, 6)) return false;
    }
    return true;
  }

  world.findPath = function (sx, sy, tx, ty) {
    const s = nearestFreeCell(sx, sy), t = nearestFreeCell(tx, ty);
    if (s < 0 || t < 0) return null;
    if (los(sx, sy, tx, ty) && world.canStand(tx, ty, 6)) return [{ x: tx, y: ty }];
    stamp++;
    const heap = [], hf = [];
    const push = (i, f) => {
      heap.push(i); hf.push(f);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (hf[p] <= hf[k]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]]; [hf[p], hf[k]] = [hf[k], hf[p]]; k = p;
      }
    };
    const pop = () => {
      const top = heap[0], li = heap.pop(), lf = hf.pop();
      if (heap.length) {
        heap[0] = li; hf[0] = lf;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1, r = l + 1; let m = k;
          if (l < heap.length && hf[l] < hf[m]) m = l;
          if (r < heap.length && hf[r] < hf[m]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]]; [hf[m], hf[k]] = [hf[k], hf[m]]; k = m;
        }
      }
      return top;
    };
    const tx0 = t % GW, ty0 = (t / GW) | 0;
    const hh = (i) => { const dx = Math.abs((i % GW) - tx0), dy = Math.abs(((i / GW) | 0) - ty0); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
    G[s] = 0; SEEN[s] = stamp; PAR[s] = -1; push(s, hh(s));
    let found = false, guard = 0;
    while (heap.length && guard++ < 160000) {
      const cur = pop();
      if (CLOSED[cur] === stamp) continue;
      CLOSED[cur] = stamp;
      if (cur === t) { found = true; break; }
      const cx = cur % GW, cy = (cur / GW) | 0;
      for (const [dx, dy, c] of NB) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const ni = ny * GW + nx;
        if (!world.gridDil[ni] || CLOSED[ni] === stamp) continue;
        if (dx && dy && (!world.gridDil[cy * GW + nx] || !world.gridDil[ny * GW + cx])) continue;
        const ng = G[cur] + c;
        if (SEEN[ni] !== stamp || ng < G[ni]) { SEEN[ni] = stamp; G[ni] = ng; PAR[ni] = cur; push(ni, ng + hh(ni)); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let i = t; i >= 0; i = PAR[i]) cells.push({ x: (i % GW) * CELL + CELL / 2, y: ((i / GW) | 0) * CELL + CELL / 2 });
    cells.reverse();
    // string-pull
    const out = [];
    let cx = sx, cy = sy, idx = 0;
    while (idx < cells.length - 1) {
      let j = cells.length - 1;
      while (j > idx && !los(cx, cy, cells[j].x, cells[j].y)) j--;
      if (j === idx) j = idx + 1;
      out.push(cells[j]); cx = cells[j].x; cy = cells[j].y; idx = j;
    }
    const lastP = out[out.length - 1];
    if (world.canStand(tx, ty, 6) && (!lastP || Math.hypot(lastP.x - tx, lastP.y - ty) > 1)) out.push({ x: tx, y: ty });
    return out;
  };

  // Choose a comfortable spawn for each landmark (walkable, near its "spawn" hint or centre).
  world.spawnPoints = function () {
    for (const lm of world.lm) {
      const hint = lm.spawn ? { x: lm.x + lm.spawn[0], y: lm.y + lm.spawn[1] } : { x: lm.x, y: lm.y };
      lm.sp = world.nearestWalkable(hint.x, hint.y);
    }
  };

  // Ground height: bridge decks are raised slightly and ramp at the ends.
  world.heightAt = function (x, y) {
    for (const b of world.bridges) {
      const dx = x - b.x, dy = y - b.y;
      if (Math.abs(dx) > b.len || Math.abs(dy) > b.len) continue;
      const u = dx * b.ax + dy * b.ay, v = dx * b.tx + dy * b.ty;
      if (Math.abs(v) > b.wid / 2 + 2) continue;
      const e = b.len / 2 - Math.abs(u);
      if (e < -4) continue;
      const k = Math.max(0, Math.min(1, (e + 4) / 40));
      return 5 * k * k * (3 - 2 * k);
    }
    return 0;
  };
})();
