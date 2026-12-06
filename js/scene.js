/* Amdavad Village 3D — static city geometry, built once from the world model (lots, buildings, trees,
   lamps, bridges, river, landmark ground paintings). Everything is chunked so only nearby chunks are drawn. */
(function () {
  'use strict';
  const AV = window.AV, world = AV.world, { MB, col, mulC, mixC } = AV, GLX = AV.glx, M = AV.m4, { shade, rng, clamp } = AV;

  const CH = 512;
  const MAT = { PLAIN: 0, FAC_MOD: 1, FAC_OLD: 2, PAVE: 3, SHADOW: 4 };
  const S = (AV.scene = { CH, MAT, chunks: new Map(), lamps: [], glows: [], dyn: [], texQuads: [], water: null, base: null, ready: false, sunShadow: [0.55, 0.83] });

  function chunkAt(x, z) {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), k = cx + ',' + cz;
    let c = S.chunks.get(k);
    if (!c) {
      c = { cx, cz, x: (cx + 0.5) * CH, z: (cz + 0.5) * CH, mb: [new MB(), new MB(), new MB(), new MB(), new MB()], vbo: [null, null, null, null, null] };
      S.chunks.set(k, c);
    }
    return c;
  }
  S.mb = (x, z, mat) => chunkAt(x, z).mb[mat || 0];

  const up = (mb, x0, z0, x1, z1, y, c, uv) => mb.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col(c), null, null, null, uv);
  S.flat = up;
  // soft blob shadow on the ground
  S.shadow = function (x, z, rx, rz, a, y) {
    const mb = S.mb(x, z, MAT.SHADOW), yy = y === undefined ? 1.1 : y;
    mb.quad([x - rx, yy, z + rz], [x + rx, yy, z + rz], [x + rx, yy, z - rz], [x - rx, yy, z - rz], [0, 0, 0], null, null, null, [0, 0, 1, 1], a);
  };
  // shadow cast by a tall box (sheared rectangle, soft edge approximated by a blob grid)
  S.boxShadow = function (cx, cz, w, d, h) {
    const k = Math.min(h * 0.38, 120), sx = S.sunShadow[0] * k, sz = S.sunShadow[1] * k;
    const mb = S.mb(cx, cz, MAT.SHADOW);
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y = 1.0;
    // hull of rect and shifted rect (hexagon via 4 triangles from centre)
    const pts = [[x0, z0], [x1, z0], [x1 + sx, z0 + sz], [x1 + sx, z1 + sz], [x0 + sx, z1 + sz], [x0, z1]];
    const cxm = cx + sx / 2, czm = cz + sz / 2;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      mb.tri([cxm, y, czm], [b[0], y, b[1]], [a[0], y, a[1]], [0, 0, 0], null, null, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], 0.3);
    }
  };

  /* ---------------- procedural textures ---------------- */
  function makeTextures(gl) {
    const T = {};
    // modern facade: one bay x one floor, alpha = window mask
    let p = new GLX.Paint(64, 64);
    p.fill(238, 236, 230, 0);
    p.noise(10, 3);
    p.rect(0, 0, 64, 2, 214, 212, 206, 0); // floor slab line
    p.rect(11, 12, 53, 47, 205, 210, 214, 0); // frame
    p.rect(13, 14, 51, 45, 78, 104, 124, 255); // glass
    p.rect(13, 14, 51, 25, 112, 140, 158, 255); // sky reflection
    p.rect(31, 14, 33, 45, 168, 176, 182, 255); // mullion
    p.rect(10, 47, 54, 51, 190, 186, 178, 0); // sill
    T.facMod = GLX.texFromPixels(gl, 64, 64, p.px, true);
    // old-city facade: shutters + balcony
    p = new GLX.Paint(64, 64);
    p.fill(244, 238, 226, 0);
    p.noise(16, 5);
    p.rect(0, 0, 64, 2, 220, 212, 196, 0);
    p.rect(14, 10, 50, 48, 226, 212, 184, 0); // arch surround
    p.rect(17, 13, 47, 46, 96, 74, 58, 255); // shutter wood
    p.rect(31, 13, 33, 46, 62, 46, 36, 255);
    for (let y = 16; y < 44; y += 4) p.rect(17, y, 47, y + 1, 128, 98, 74, 255);
    p.rect(8, 46, 56, 52, 200, 168, 132, 0); // balcony slab
    p.rect(8, 52, 56, 54, 150, 122, 96, 0);
    T.facOld = GLX.texFromPixels(gl, 64, 64, p.px, true);
    // paving tile
    p = new GLX.Paint(64, 64);
    p.fill(226, 213, 190, 255);
    p.noise(18, 7);
    p.rect(0, 0, 64, 2, 196, 182, 156, 255); p.rect(0, 31, 64, 33, 196, 182, 156, 255);
    p.rect(0, 0, 2, 64, 196, 182, 156, 255); p.rect(31, 0, 33, 64, 196, 182, 156, 255);
    T.pave = GLX.texFromPixels(gl, 64, 64, p.px, true);
    return T;
  }

  /* ---------------- helpers ---------------- */
  const OLD_T = ['#ecc79b', '#e0a081', '#efcd7e', '#d9b48b', '#a9cdbf', '#eab5ac', '#f1dfae'];
  const WEST_T = ['#dfe3e6', '#c9d2da', '#ece2d0', '#bccad4', '#dccfbe', '#d3d9c8'];
  const EAST_T = ['#eed7b0', '#e6c6b7', '#d0dbb8', '#eddcae', '#dcc9b8', '#e4d0a2'];
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function buildingHeight(b) {
    const raw = b.dist === 'old' ? 46 + b.h * 3.4 : b.dist === 'west' ? b.h * 4.4 : b.h * 3.8 + 24;
    return Math.round(raw / 30) * 30 + (b.dist === 'old' ? 0 : 2);
  }

  function markHeight(b, H) {
    if (!world.bldH) world.bldH = new Float32Array(world.GW * world.GH);
    const C = world.CELL, x0 = Math.max(0, ((b.x - 4) / C) | 0), x1 = Math.min(world.GW - 1, ((b.x + b.w + 4) / C) | 0), y0 = Math.max(0, ((b.y - 4) / C) | 0), y1 = Math.min(world.GH - 1, ((b.y + b.d + 4) / C) | 0);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) world.bldH[y * world.GW + x] = Math.max(world.bldH[y * world.GW + x], H);
  }
  world.heightAtCam = (x, z) => { if (!world.bldH) return 0; const cx = (x / world.CELL) | 0, cy = (z / world.CELL) | 0; if (cx < 0 || cy < 0 || cx >= world.GW || cy >= world.GH) return 0; return world.bldH[cy * world.GW + cx]; };

  function addBuilding(b) {
    const cx = b.x + b.w / 2, cz = b.y + b.d / 2;
    const H = buildingHeight(b), pal = b.dist === 'old' ? OLD_T : b.dist === 'west' ? WEST_T : EAST_T;
    const tint = pal[b.id % pal.length], roof = b.dist === 'old' ? '#b9694a' : '#9d978c';
    markHeight(b, H);
    const seed = hash(b.id + 1);
    const mat = b.dist === 'old' ? MAT.FAC_OLD : MAT.FAC_MOD;
    const mb = S.mb(cx, cz, mat), plain = S.mb(cx, cz, MAT.PLAIN);
    const bx = b.dist === 'old' ? 20 : 24;
    const tower = b.dist === 'west' && H > 330;
    const main = tower ? H * 0.84 : H;
    mb.box(cx, 0, cz, b.w, main, b.d, tint, { fac: { bx, fh: 30, em: 0.05 + seed * 0.9 }, top: roof });
    S.boxShadow(cx, cz, b.w, b.d, H);
    // ground-floor band (shop shutters feel) in plain colour
    plain.box(cx, 0, cz, b.w + 0.6, 7, b.d + 0.6, shade(tint, -0.25), { top: roof });
    // parapet
    const pc = shade(tint, -0.12), ph = 4, pt = 2;
    plain.box(cx, main, b.y + pt / 2, b.w, ph, pt, pc); plain.box(cx, main, b.y + b.d - pt / 2, b.w, ph, pt, pc);
    plain.box(b.x + pt / 2, main, cz, pt, ph, b.d - pt * 2, pc); plain.box(b.x + b.w - pt / 2, main, cz, pt, ph, b.d - pt * 2, pc);
    if (b.deco) for (const k of b.deco) {
      const rx = b.x + k.dx, rz = b.y + k.dy;
      if (k.t === 0) { plain.cyl(rx, main, rz, k.s * 1.5, k.s * 1.5, 14, 8, '#aab2b6'); plain.cone(rx, main + 14, rz, k.s * 1.7, 6, 8, '#8c959a'); } else plain.box(rx + 5, main, rz, k.s * 2.2, 8, k.s * 1.5, '#c9ced0');
    }
    if (b.dist === 'old' && b.w > 40 && seed > 0.35) { // little chhatri on the roof
      const rx = cx, rz = cz;
      for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) plain.cyl(rx + dx, main + ph, rz + dz, 0.9, 0.9, 12, 5, '#e8d6b0', { cap: false });
      plain.cyl(rx, main + ph + 12, rz, 8, 1, 6, 10, '#d9a45b');
    }
    if (tower) {
      const cw = b.w * 0.7, cd = b.d * 0.7;
      mb.box(cx, main, cz, cw, H - main, cd, shade(tint, -0.08), { fac: { bx, fh: 30, em: 0.05 + seed * 0.9 }, top: '#8a857c' });
      plain.cyl(cx, H, cz, 1.2, 0.6, 46, 5, '#c8cdd0');
      // lit sign band
      const sc = [[0.95, 0.35, 0.25], [0.2, 0.7, 0.85], [1.0, 0.75, 0.2], [0.55, 0.4, 0.9]][b.id % 4];
      plain.quad([cx - b.w * 0.34, main - 40, b.y + b.d + 0.6], [cx + b.w * 0.34, main - 40, b.y + b.d + 0.6], [cx + b.w * 0.34, main - 24, b.y + b.d + 0.6], [cx - b.w * 0.34, main - 24, b.y + b.d + 0.6], sc, null, null, null, null, 1);
    }
  }

  const TREE_TRUNK = '#6b4a2f';
  function addTree(t) {
    const r = t.r, x = t.x, z = t.y2, mb = S.mb(x, z, MAT.PLAIN);
    const trunkH = 44 + r * 1.2, R = r * 1.5;
    mb.cyl(x, 0, z, 2.6 + r * 0.12, 1.9 + r * 0.08, trunkH, 6, TREE_TRUNK, { cap: false });
    mb.ico(x, trunkH + R * 0.5, z, R, R * 0.8, R, mulC(col(t.c1), 1.18), 1, { jit: 0.26, seed: t.seed, em: -1 });
    mb.ico(x - R * 0.28, trunkH + R * 1.0, z + R * 0.12, R * 0.62, R * 0.54, R * 0.62, mulC(col(t.c2), 1.12), 0, { jit: 0.22, seed: t.seed + 3, em: -1 });
    if (t.c3) for (let i = 0; i < 6; i++) { const a = t.seed * 3 + i * 1.9, rr = R * 0.8; mb.ico(x + Math.cos(a) * rr, trunkH + R * (0.6 + 0.4 * Math.sin(a * 1.3)), z + Math.sin(a) * rr, 2.6, 2.6, 2.6, t.c3, 0); }
    S.shadow(x + R * 0.25, z + R * 0.35, R * 1.0, R * 0.8, 0.34);
  }
  function addLamp(l) {
    const x = l.x, z = l.y2, y0 = world.heightAt(x, z), mb = S.mb(x, z, MAT.PLAIN);
    mb.cyl(x, y0, z, 3.1, 2.1, 5, 6, '#3d444a');
    mb.cyl(x, y0 + 5, z, 1.5, 1.1, 62, 6, '#4b5258', { cap: false });
    mb.box(x + 3, y0 + 66, z, 10, 1.8, 3, '#4b5258');
    mb.ico(x + 7, y0 + 65, z, 3.6, 2.6, 3.6, '#fff0c4', 0, { em: 1 });
    S.lamps.push({ x: x + 7, y: y0 + 65, z, r: Math.min(l.glow || 90, 110) * 0.9 });
  }
  function addBench(b) {
    const x = b.x, z = b.y2, y0 = world.heightAt(x, z), mb = S.mb(x, z, MAT.PLAIN);
    mb.box(x, y0 + 8, z, 26, 2.4, 8.5, '#8a6347');
    mb.box(x, y0 + 14, z - 4, 26, 8, 1.8, '#7a553c');
    mb.box(x - 10, y0, z, 2.5, 8, 7, '#33383c'); mb.box(x + 10, y0, z, 2.5, 8, 7, '#33383c');
  }
  S.addStall = function (st) {
    const { x, y2, w, d, c1, c2 } = st, cx = x + w / 2, cz = y2 - d / 2, mb = S.mb(cx, cz, MAT.PLAIN);
    mb.box(cx, 0, cz, w, 17, d, '#f1e4c6', { top: '#8a5a3a' });
    mb.box(cx, 17, y2 + 1, w + 1, 3.2, 3, '#c79a62'); // counter
    const rnd = rng((x * 7 + y2 * 13) | 0);
    for (let i = 0; i < 4; i++) mb.box(x + 4 + i * ((w - 8) / 3), 20, y2 + 1, 4.4, 3.4 + rnd() * 2, 3.4, ['#e63946', '#ffb703', '#8ac926', '#f78c6b', '#c77dff'][(rnd() * 5) | 0]);
    for (const px of [x - 1, x + w + 1]) mb.cyl(px, 0, y2 + 7, 0.9, 0.9, 38, 5, '#6a5a48', { cap: false });
    const n = Math.max(4, Math.round((w + 6) / 6)), sw = (w + 6) / n, xs = x - 3;
    for (let i = 0; i < n; i++) {
      const cc = col(i % 2 ? c2 : c1), a = xs + i * sw, b = a + sw;
      mb.quad2([a, 46, cz - d / 2 - 1], [b, 46, cz - d / 2 - 1], [b, 36, y2 + 9], [a, 36, y2 + 9], cc);
      mb.tri([a, 36, y2 + 9], [b, 36, y2 + 9], [(a + b) / 2, 30.5, y2 + 9.6], cc, cc, cc);
    }
    S.shadow(cx + 4, y2 + 3, w * 0.75, d + 8, 0.28);
    if (st.glow) S.glows.push({ x: cx, y: 32, z: y2 + 6, r: 46, c: [255, 196, 108], a: 0.55 });
  };

  function addCafe(sp) {
    const x = sp.x, z = sp.y, mb = S.mb(x, z, MAT.PLAIN), c = col(sp.color);
    mb.cyl(x, 0, z, 13, 13, 1.2, 14, '#c9bb98');
    mb.cyl(x, 1.2, z, 1.6, 1.6, 15, 6, '#a39577', { cap: false });
    mb.cyl(x, 16, z, 14, 14, 1.4, 14, '#efe3c6');
    for (const s of [-1, 1]) { mb.cyl(x + s * 24, 0, z + 2, 4.4, 4, 12, 8, '#6b4a2f'); }
    mb.box(x - 5, 17.4, z + 1, 4, 3.4, 4, '#ffffff'); mb.box(x + 5, 17.4, z - 2, 4, 3.4, 4, '#ffffff');
    mb.cyl(x, 0, z - 4, 1.2, 1.2, 74, 6, '#8d8d8d', { cap: false });
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 6.2832, a1 = ((i + 1) / n) * 6.2832, cc = i % 2 ? c : mulC(c, 0.78);
      mb.tri([x, 82, z - 4], [x + Math.cos(a1) * 36, 62, z - 4 + Math.sin(a1) * 36], [x + Math.cos(a0) * 36, 62, z - 4 + Math.sin(a0) * 36], cc, cc, cc);
      mb.tri([x, 82, z - 4], [x + Math.cos(a0) * 36, 62, z - 4 + Math.sin(a0) * 36], [x + Math.cos(a1) * 36, 62, z - 4 + Math.sin(a1) * 36], cc, cc, cc);
    }
    S.shadow(x + 8, z + 6, 34, 26, 0.3);
    S.glows.push({ x, y: 60, z, r: 70, c: [255, 200, 120], a: 0.5 });
  }

  /* ---------------- bridges ---------------- */
  function bridgeH(L, u) { const e = L / 2 - Math.abs(u), k = clamp((e + 4) / 40, 0, 1); return 5 * k * k * (3 - 2 * k); }
  function addBridge(b) {
    const mb = S.mb(b.x, b.y, MAT.PLAIN), atal = b.id === 'atal', L = b.len, Wd = b.wid;
    mb.setM(M.trs(b.x, 0, b.y, -b.ang, 1, 1, 1));
    const deck = atal ? '#ece4d2' : '#bdb5a4', edge = atal ? '#ffffff' : '#9a9282', n = 26;
    const us = []; for (let i = 0; i <= n; i++) us.push(-L / 2 - 4 + (i / n) * (L + 8));
    for (let i = 0; i < n; i++) {
      const u0 = us[i], u1 = us[i + 1], h0 = bridgeH(L, u0), h1 = bridgeH(L, u1), hw = Wd / 2;
      mb.quad([u0, h0, -hw], [u0, h0, hw], [u1, h1, hw], [u1, h1, -hw], col(deck)); // top (normal up)
      for (const s of [-1, 1]) {
        const z = hw * s;
        const q = s > 0 ? [[u1, h1, z], [u0, h0, z], [u0, h0 - 3, z], [u1, h1 - 3, z]] : [[u0, h0, z], [u1, h1, z], [u1, h1 - 3, z], [u0, h0 - 3, z]];
        mb.quad(q[0], q[1], q[2], q[3], col(edge));
        mb.quad2([u0, h0 + 0.2, z * 0.96], [u1, h1 + 0.2, z * 0.96], [u1, h1 + 9, z * 0.96], [u0, h0 + 9, z * 0.96], col(edge));
        mb.quad([u0, h0 + 9, z * 0.99 + 0.7], [u1, h1 + 9, z * 0.99 + 0.7], [u1, h1 + 9, z * 0.99 - 0.7], [u0, h0 + 9, z * 0.99 - 0.7], col(edge));
      }
      // centre lane dashes on road bridges
      if (!atal && i % 2 === 0) mb.quad([u0, h0 + 0.2, 0.8], [u0, h0 + 0.2, -0.8], [u1, h1 + 0.2, -0.8], [u1, h1 + 0.2, 0.8], col('#efe9d8'));
    }
    for (const u of [-34, 34]) for (const v of [-1, 1]) mb.box(u, -3, v * (Wd / 2 - 4), 6, 8, 7, '#8f8674');
    if (atal) {
      const colors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];
      const R = Wd / 2 - 1.5, ribs = 13, segs = 12, y0 = 5;
      const pt = (u, a) => [u, y0 + Math.sin(a) * R * 0.95, Math.cos(a) * R];
      for (let k = 0; k < ribs; k++) {
        const u = -L / 2 + 22 + k * ((L - 44) / (ribs - 1));
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI, a1 = ((i + 1) / segs) * Math.PI, p0 = pt(u, a0), p1 = pt(u, a1);
          mb.quad2([p0[0] - 0.9, p0[1], p0[2]], [p0[0] + 0.9, p0[1], p0[2]], [p1[0] + 0.9, p1[1], p1[2]], [p1[0] - 0.9, p1[1], p1[2]], col('#ffffff'));
          const nx = Math.cos((a0 + a1) / 2) * 0.9, ny = Math.sin((a0 + a1) / 2) * 0.9;
          mb.quad2([u, p0[1] - ny * 0.9, p0[2] - nx], [u, p0[1] + ny * 0.9, p0[2] + nx], [u, p1[1] + ny * 0.9, p1[2] + nx], [u, p1[1] - ny * 0.9, p1[2] - nx], col('#f4f4f4'));
        }
        if (k < ribs - 1) {
          const un = u + (L - 44) / (ribs - 1);
          for (let i = 3; i < 9; i++) {
            const a0 = (i / segs) * Math.PI, a1 = ((i + 1) / segs) * Math.PI, p0 = pt(u, a0), p1 = pt(u, a1), q0 = pt(un, a0), q1 = pt(un, a1);
            if ((k + i) % 2 === 0) mb.quad2([p0[0], p0[1] - 0.2, p0[2]], [q0[0], q0[1] - 0.2, q0[2]], [q1[0], q1[1] - 0.2, q1[2]], [p1[0], p1[1] - 0.2, p1[2]], col(colors[(k + (i >> 1)) % colors.length]));
          }
        }
      }
      for (let k = 0; k < 9; k++) S.glows.push({ x: b.x + b.ax * (-L / 2 + 30 + k * ((L - 60) / 8)), y: 20, z: b.y + b.ay * (-L / 2 + 30 + k * ((L - 60) / 8)), r: 50, c: [[255, 110, 150], [255, 214, 110], [60, 230, 180], [70, 170, 230]][k % 4], a: 0.5 });
    }
    mb.setM(null);
  }

  /* ---------------- ground ---------------- */
  const GAP = { old: 26, west: 38, east: 32 };
  const PAD = { old: '#d8c9a9', west: '#d7d3c6', east: '#dacfb3' };
  function buildGround() {
    const W = world.W, H = world.H, m = 800;
    S.baseMB = new MB();
    S.baseMB.quad([-m, 0, H + m], [W + m, 0, H + m], [W + m, 0, -m], [-m, 0, -m], col('#9bb26d'));
    for (const l of world.lots) {
      const gp = GAP[l.dist] || 30, cx = l.x + l.w / 2, cz = l.y + l.h / 2, mb = S.mb(cx, cz, MAT.PLAIN), pv = S.mb(cx, cz, MAT.PAVE);
      up(mb, l.x - gp / 2, l.y - gp / 2, l.x + l.w + gp / 2, l.y + l.h + gp / 2, 0.25, '#52565c');
      // lane dashes (right & bottom roads)
      for (let t = l.y - gp / 2 + 4; t < l.y + l.h + gp / 2 - 6; t += 22) up(mb, l.x + l.w + gp / 2 - 0.7, t, l.x + l.w + gp / 2 + 0.7, t + 10, 0.32, '#e6dfc4');
      for (let t = l.x - gp / 2 + 4; t < l.x + l.w + gp / 2 - 6; t += 22) up(mb, t, l.y + l.h + gp / 2 - 0.7, t + 10, l.y + l.h + gp / 2 + 0.7, 0.32, '#e6dfc4');
      if (l.kind === 'park') {
        up(mb, l.x - 1.5, l.y - 1.5, l.x + l.w + 1.5, l.y + l.h + 1.5, 0.5, '#c9c2ae');
        up(mb, l.x, l.y, l.x + l.w, l.y + l.h, 0.62, '#83b65d');
        for (const d of l.dots) mb.box(l.x + d.x, 0.62, l.y + d.y, 2.6, 3, 2.6, d.c);
      } else if (l.kind === 'empty') {
        up(mb, l.x, l.y, l.x + l.w, l.y + l.h, 0.5, '#cdbf98');
      } else if (l.kind === 'plaza') {
        up(pv, l.x, l.y, l.x + l.w, l.y + l.h, 0.5, '#ffffff', [l.x / 24, l.y / 24, (l.x + l.w) / 24, (l.y + l.h) / 24]);
      } else {
        up(mb, l.x - 1.5, l.y - 1.5, l.x + l.w + 1.5, l.y + l.h + 1.5, 0.45, '#cfc9b9'); // kerb
        up(mb, l.x, l.y, l.x + l.w, l.y + l.h, 0.55, PAD[l.dist] || '#d8d0b8');
      }
    }
    // bridge approach avenues
    for (const b of world.bridges) {
      const mb = S.mb(b.x, b.y, MAT.PLAIN);
      mb.setM(M.trs(b.x, 0, b.y, -b.ang, 1, 1, 1));
      mb.quad([-270, 0.3, 24], [-270, 0.3, -24], [270, 0.3, -24], [270, 0.3, 24], col('#55595f'));
      for (let u = -262; u < 262; u += 24) mb.quad([u, 0.38, 0.8], [u, 0.38, -0.8], [u + 12, 0.38, -0.8], [u + 12, 0.38, 0.8], col('#e6dfc4'));
      mb.setM(null);
    }
  }

  function buildRiver() {
    const rp = world.riverPts, WH = world.WATER_HALF, WL = world.WALL_HALF, PH = world.PROM_HALF, BH = world.BELT_HALF;
    // chunk the river strips by segments so culling works
    const seg = 6;
    for (let i = 0; i < rp.length - 1; i += seg) {
      const part = rp.slice(Math.max(0, i - 1), Math.min(rp.length, i + seg + 2));
      const mid = part[(part.length / 2) | 0], mb = S.mb(mid.x, mid.y, MAT.PLAIN), pv = S.mb(mid.x, mid.y, MAT.PAVE);
      for (const s of [-1, 1]) {
        mb.ribbon(part, s * WH, s * WL, 0.9, '#a39d8c');
        pv.ribbon(part, s * WL, s * PH, 0.7, '#ffffff', 24, '#ffffff');
        mb.ribbon(part, s * PH, s * BH, 0.55, '#8dbf65');
        mb.ribbon(part, s * BH, s * (world.BELT_HALF + 12), 0.4, '#b9ca90');
        // coping line + shallow sand
        mb.ribbon(part, s * (WH - 7), s * WH, 0.35, '#c9b98e');
      }
    }
    const wm = (S.water = new MB());
    let acc = 0;
    for (let i = 0; i < rp.length - 1; i++) {
      const a = rp[i], b = rp[i + 1];
      const seg1 = [rp[Math.max(0, i - 1)], a, b, rp[Math.min(rp.length - 1, i + 2)]];
      const nrm = (p, q) => { const tx = q.x - p.x, ty = q.y - p.y, l = Math.hypot(tx, ty) || 1; return [-ty / l, tx / l]; };
      const n0 = nrm(seg1[0], seg1[2]), n1 = nrm(seg1[1], seg1[3]);
      const d = Math.hypot(b.x - a.x, b.y - a.y), u0 = acc / 120, u1 = (acc + d) / 120; acc += d;
      const p0 = [a.x + n0[0] * (WH - 4), 0.5, a.y + n0[1] * (WH - 4)], p1 = [a.x - n0[0] * (WH - 4), 0.5, a.y - n0[1] * (WH - 4)];
      const p2 = [b.x - n1[0] * (WH - 4), 0.5, b.y - n1[1] * (WH - 4)], p3 = [b.x + n1[0] * (WH - 4), 0.5, b.y + n1[1] * (WH - 4)];
      wm.tri(p0, p3, p2, [1, 1, 1], null, null, [u0, 0], [u1, 0], [u1, 1]);
      wm.tri(p0, p2, p1, [1, 1, 1], null, null, [u0, 0], [u1, 1], [u0, 1]);
    }
  }

  /* ---------------- landmark ground paintings -> textured quads ---------------- */
  function buildGroundPaintings(gl) {
    const env = { t: 0, zoom: 1, hour: 12, view: null, glow() {} };
    for (const g of world.ground) {
      if (g.layer !== 2 && g.layer !== 3) continue;
      const [x0, y0, x1, y1] = g.bbox, w = x1 - x0, h = y1 - y0, k = Math.min(3, 2048 / Math.max(w, h));
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
      const ctx = cv.getContext('2d');
      ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      try { g.fn(ctx, env); } catch (e) { console.warn('ground paint failed', e); }
      const tex = GLX.texFromCanvas(gl, cv);
      const mb = new MB(), y = g.layer === 2 ? 0.8 : 0.95;
      mb.quad([x0, y, y1], [x1, y, y1], [x1, y, y0], [x0, y, y0], [1, 1, 1], null, null, null, [0, 1, 1, 0]);
      S.texQuads.push({ tex, vbo: mb.upload(gl), cx: (x0 + x1) / 2, cz: (y0 + y1) / 2, r: Math.hypot(w, h) / 2, layer: g.layer });
    }
  }

  S.textures = null;
  S.build = function (gl) {
    S.textures = makeTextures(gl);
    buildGround();
    buildRiver();
    for (const b of world.bridges) addBridge(b);
    for (const b of world.buildings || []) addBuilding(b);
    for (const it of world.items) {
      if (it.kind === 'tree') addTree(it); else if (it.kind === 'lamp') addLamp(it); else if (it.kind === 'bench') addBench(it);
    }
    for (const st of world.stalls) S.addStall(st);
    for (const sp of (AV.places && AV.places.spots) || []) addCafe(sp);
    for (const lm of world.lm) { const f = AV.lm3d && AV.lm3d[lm.id]; if (f) f(lm, S, rng((lm.x * 31 + lm.y * 17) | 0)); }
    buildGroundPaintings(gl);
    // upload
    S.baseVBO = S.baseMB.upload(gl);
    S.waterVBO = S.water.upload(gl);
    for (const c of S.chunks.values()) c.vbo = c.mb.map((m) => (m.n ? m.upload(gl) : null));
    S.ready = true;
    let tris = 0; for (const c of S.chunks.values()) for (const v of c.vbo) if (v) tris += v.n / 3;
    S.stats = { chunks: S.chunks.size, tris: Math.round(tris), lamps: S.lamps.length };
  };
})();
