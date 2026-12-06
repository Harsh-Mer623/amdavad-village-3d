/* Amdavad Village 3D — hand-built 3D versions of each landmark (in code, no models).
   Static parts go into the scene chunks; moving parts register a per-frame builder in S.dyn. */
(function () {
  'use strict';
  const AV = window.AV, { col, mulC } = AV, M = AV.m4, { shade } = AV;
  const L = (AV.lm3d = {});
  const PI2 = Math.PI * 2;
  const KITE = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];

  function gable(mb, x0, z0, x1, z1, y, h, c, ov) {
    ov = ov || 5;
    const a = [x0 - ov, y, z0 - ov], b = [x1 + ov, y, z0 - ov], cc = [x1 + ov, y, z1 + ov], d = [x0 - ov, y, z1 + ov];
    const rm = (z0 + z1) / 2, r0 = [x0 - ov, y + h, rm], r1 = [x1 + ov, y + h, rm];
    const c1 = col(c), c2 = mulC(c1, 0.8);
    mb.quad2(d, cc, r1, r0, c1);
    mb.quad2(b, a, r0, r1, c2);
    mb.tri(a, d, r0, c2, c2, c2); mb.tri(cc, b, r1, c2, c2, c2);
  }
  function bunting(mb, x1, y1, z1, x2, y2, z2, sag, n, flagH) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, t2 = (i + 1.1) / n;
      const px = (a, b, tt) => a + (b - a) * tt;
      const A = [px(x1, x2, t), px(y1, y2, t) - Math.sin(t * Math.PI) * sag, px(z1, z2, t)];
      const B = [px(x1, x2, t2), px(y1, y2, t2) - Math.sin(Math.min(1, t2) * Math.PI) * sag, px(z1, z2, t2)];
      const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - flagH, (A[2] + B[2]) / 2];
      const cc = col(KITE[i % KITE.length]);
      mb.tri(A, B, C, cc, cc, cc); mb.tri(B, A, C, cc, cc, cc);
    }
  }
  const pole = (mb, x, z, h, c) => mb.cyl(x, 0, z, 1.4, 1.1, h, 6, c || '#6b5a48', { cap: false });

  /* ---------------- Sabarmati Ashram ---------------- */
  L.ashram = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0);
    const hut = (hx, hy2, hw, hd, roof) => {
      const z0 = hy2 - hd, cx = hx + hw / 2, cz = hy2 - hd / 2;
      mb.box(cx, 0, cz, hw, 34, hd, '#efe3c8', { top: roof });
      gable(mb, hx, z0, hx + hw, hy2, 34, 15, roof, 6);
      for (let i = 0; i < 4; i++) mb.cyl(hx + 6 + i * ((hw - 12) / 3), 0, hy2 + 5, 1.5, 1.5, 32, 6, '#b89a6a', { cap: false });
      mb.box(cx, 0, hy2 + 0.4, 10, 22, 1.2, '#7a5a3a');
      S.shadow(cx + 6, cz + 8, hw * 0.7, hd * 0.9, 0.3);
    };
    hut(x - 108, y - 24, 62, 30, '#b5523b'); hut(x + 14, y - 58, 58, 28, '#b5523b');
    hut(x - 70, y - 74, 52, 26, '#a64a35'); hut(x + 30, y + 50, 46, 24, '#b5523b');
    // charkha (spinning wheel) that slowly turns
    mb.box(x - 10, 0, y + 30, 22, 2, 8, '#6b4a2f'); mb.box(x - 21, 0, y + 30, 2, 12, 5, '#6b4a2f'); mb.box(x + 1, 0, y + 30, 2, 12, 5, '#6b4a2f');
    S.dyn.push((D) => {
      const a = D.t * 0.9, cx = x - 10, cy = 17, cz = y + 33;
      for (let i = 0; i < 6; i++) {
        const aa = a + i * 1.047, x2 = cx + Math.cos(aa) * 13, y2 = cy + Math.sin(aa) * 13;
        D.mb.quad2([cx, cy, cz - 0.5], [x2, y2, cz - 0.5], [x2, y2, cz + 0.5], [cx, cy, cz + 0.5], col('#7a5a3a'));
      }
      for (let i = 0; i < 20; i++) { const a0 = (i / 20) * PI2, a1 = ((i + 1) / 20) * PI2; D.mb.quad2([cx + Math.cos(a0) * 13, cy + Math.sin(a0) * 13, cz - 0.6], [cx + Math.cos(a1) * 13, cy + Math.sin(a1) * 13, cz - 0.6], [cx + Math.cos(a1) * 13, cy + Math.sin(a1) * 13, cz + 0.6], [cx + Math.cos(a0) * 13, cy + Math.sin(a0) * 13, cz + 0.6], col('#6b4a2f')); }
    });
    S.glows.push({ x: x - 78, y: 24, z: y - 24, r: 60, c: [255, 190, 110], a: 0.4 }, { x: x + 42, y: 24, z: y - 58, r: 60, c: [255, 190, 110], a: 0.4 });
  };

  /* ---------------- Sabarmati Riverfront ---------------- */
  L.riverfront = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0), cz = y - 53;
    mb.cyl(x, 0, cz, 30, 29, 4, 12, '#e8dcc0');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI2; mb.cyl(x + Math.cos(a) * 24, 4, cz + Math.sin(a) * 24, 1.6, 1.6, 34, 6, '#f1e6cb', { cap: false }); }
    mb.cyl(x, 38, cz, 34, 1, 22, 12, '#c25b3f');
    mb.ico(x, 61, cz, 2.2, 2.2, 2.2, '#e8c24a', 0);
    S.shadow(x + 10, cz + 12, 36, 28, 0.3);
    // flower beds as little coloured tufts
    const rnd = AV.rng(11), cs = ['#ef476f', '#ffd166', '#f78c6b', '#c77dff', '#ffffff'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 24; i++) mb.ico(x - 92 + i * 7.6 + rnd() * 2, 2.6, y - 138 + r * 34 + Math.sin(i * 1.7 + r) * 5, 2.2, 2.2, 2.2, cs[(i + r * 2) % 5], 0);
  };

  /* ---------------- Law Garden ---------------- */
  L.lawgarden = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0);
    mb.cyl(x, 0, y, 56, 54, 5, 18, '#e6dcc0'); mb.cyl(x, 4.5, y, 40, 40, 1, 18, '#6fc0dd', { cap: true });
    mb.cyl(x, 5, y, 14, 12, 12, 12, '#d9cfb3'); mb.cyl(x, 17, y, 24, 22, 3, 14, '#e6dcc0'); mb.cyl(x, 20, y, 20, 20, 0.8, 14, '#6fc0dd');
    mb.cyl(x, 20, y, 4, 3, 22, 8, '#cfc4a4');
    S.dyn.push((D) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI2 + D.t * 0.4, ph = D.t * 3 + i, hh = 14 + Math.sin(ph) * 4;
        D.mb.cone(x + Math.cos(a) * 11, 22, y + Math.sin(a) * 11, 1.8, hh, 5, '#bfe9ff');
      }
      D.mb.cone(x, 40, y, 3.4, 22 + Math.sin(D.t * 4) * 4, 6, '#dff4ff');
    });
    for (const dx of [-95, 95]) for (const dy of [-60, 40]) {
      const rnd = AV.rng((dx * 3 + dy) | 0), cs = ['#ef476f', '#ffd166', '#c77dff', '#f78c6b'];
      mb.cyl(x + dx, 0, y + dy, 31, 31, 3.5, 12, '#8bb35e');
      for (let i = 0; i < 22; i++) { const a = rnd() * PI2, r = rnd() * 24; mb.ico(x + dx + Math.cos(a) * r, 4.4, y + dy + Math.sin(a) * r * 0.62, 2.1, 2.1, 2.1, cs[i % 4], 0); }
    }
    S.glows.push({ x, y: 30, z: y, r: 90, c: [150, 220, 255], a: 0.25 });
  };

  /* ---------------- Manek Chowk ---------------- */
  L.manek = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0);
    mb.box(x, 0, y + 1, 18, 14, 16, '#a88b5e');
    mb.box(x, 14, y + 1, 11, 74, 11, '#b89a6a');
    mb.box(x, 88, y + 1, 17, 14, 17, '#e0b868');
    mb.ico(x, 94, y + 1, 5, 5, 5, '#fff3c0', 0, { em: 1 });
    mb.cone(x, 102, y + 1, 13, 18, 8, '#c25b3f');
    mb.cyl(x, 120, y + 1, 0.8, 0.5, 8, 4, '#c8a050');
    const ring = 66;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI2 + 0.4, sx = x + Math.cos(a) * ring, sz = y + Math.sin(a) * ring * 0.9 + 8;
      bunting(mb, x, 98, y + 1, sx, 44, sz + 4, 6, 9, 7);
    }
    for (let k = 0; k < 4; k++) { const a = (k / 4) * PI2 + 0.8; pole(mb, x + Math.cos(a) * 96, y + Math.sin(a) * 96, 56); bunting(mb, x + Math.cos(a) * 96, 56, y + Math.sin(a) * 96, x + Math.cos(a + 1.57) * 96, 56, y + Math.sin(a + 1.57) * 96, 10, 12, 8); }
    S.glows.push({ x, y: 50, z: y, r: 130, c: [255, 190, 100], a: 0.4 });
  };

  /* ---------------- Sidi Saiyyed Mosque ---------------- */
  L.sidi = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0), pl = S.mb(x, y, 0);
    const bx = x - 78, bw = 156, bh = 74, z0 = y - 32, z1 = y + 8;
    pl.box(x, 0, (z0 + z1) / 2, bw, bh, 40, '#dcb866', { top: '#e7c77d' });
    for (let i = 0; i < 14; i++) pl.box(bx + 6 + i * 11, bh, z1 - 2, 6, 7, 3, '#e7c77d');
    for (let i = 0; i < 5; i++) {
      const ax = bx + 14 + i * 28, aw = 20, cx = ax + aw / 2, zf = z1 + 0.4, h0 = 44;
      pl.quad([ax, 0, zf], [ax + aw, 0, zf], [ax + aw, h0, zf], [ax, h0, zf], col('#4e3a22'));
      for (let k = 0; k < 8; k++) { const a0 = (k / 8) * Math.PI, a1 = ((k + 1) / 8) * Math.PI; pl.tri([cx, h0, zf], [cx + Math.cos(a0) * aw / 2, h0 + Math.sin(a0) * aw / 2, zf], [cx + Math.cos(a1) * aw / 2, h0 + Math.sin(a1) * aw / 2, zf], col('#4e3a22'), null, null); }
      const gold = col('#f1d68a');
      if (i === 1 || i === 3) {
        pl.quad([cx - 0.7, 2, zf + 0.3], [cx + 0.7, 2, zf + 0.3], [cx + 0.7, 52, zf + 0.3], [cx - 0.7, 52, zf + 0.3], gold, null, null, null, null, 0.7);
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const yb = 8 + k * 11;
          pl.quad2([cx, yb, zf + 0.35], [cx + s * 8, yb + 7, zf + 0.35], [cx + s * 8, yb + 8.4, zf + 0.35], [cx, yb + 1.4, zf + 0.35], gold, null, null, null, null, 0.7);
        }
      } else {
        for (let k = 0; k < 5; k++) pl.quad([cx - 8 + k * 4 - 0.4, 2, zf + 0.3], [cx - 8 + k * 4 + 0.4, 2, zf + 0.3], [cx - 8 + k * 4 + 0.4, 46, zf + 0.3], [cx - 8 + k * 4 - 0.4, 46, zf + 0.3], gold, null, null, null, null, 0.5);
      }
    }
    for (const dx of [-70, 70]) { mb.cyl(x + dx, bh, y - 12, 7, 6, 22, 8, '#d3ab5a'); mb.cone(x + dx, bh + 22, y - 12, 7.5, 10, 8, '#c25b3f'); }
    S.boxShadow(x, (z0 + z1) / 2, bw, 40, bh);
    S.glows.push({ x, y: 30, z: z1 + 14, r: 110, c: [255, 200, 110], a: 0.4 });
  };

  /* ---------------- Kankaria Lake ---------------- */
  L.kankaria = function (lm, S) {
    const x = lm.x, y = lm.y, R = lm.lakeR || 215, mb = S.mb(x, y, 0), K = S;
    // island pavilion + golden dome
    mb.box(x, 3, y + 4, 52, 36, 28, '#f1e3c4', { top: '#d96a4a' });
    for (const dx of [-20, -7, 7, 20]) mb.cyl(x + dx, 3, y + 20, 1.6, 1.6, 34, 6, '#fff3d8', { cap: false });
    mb.cyl(x, 39, y + 4, 22, 20, 5, 12, '#d96a4a');
    mb.ico(x, 44, y + 4, 16, 17, 16, '#e8c24a', 1);
    mb.cyl(x, 60, y + 4, 0.8, 0.5, 12, 4, '#c8a050');
    // Ferris wheel
    const fx = x - R - 78, fy = y + 22, hub = 98, rr = 72;
    for (const s of [-1, 1]) {
      mb.quad2([fx - 36, 0, fy + s * 7], [fx - 36 + 3, 0, fy + s * 7], [fx + 1.5, hub, fy + s * 7], [fx - 1.5, hub, fy + s * 7], col('#9aa6b0'));
      mb.quad2([fx + 36, 0, fy + s * 7], [fx + 36 - 3, 0, fy + s * 7], [fx - 1.5, hub, fy + s * 7], [fx + 1.5, hub, fy + s * 7], col('#9aa6b0'));
    }
    mb.box(fx, 0, fy, 90, 3, 22, '#7b858e');
    S.dyn.push((D) => {
      const a0 = D.t * 0.22, m = D.mb;
      for (const s of [-1, 1]) {
        const z = fy + s * 7;
        for (let i = 0; i < 28; i++) { const a = (i / 28) * PI2, b = ((i + 1) / 28) * PI2; m.quad2([fx + Math.cos(a) * rr, hub + Math.sin(a) * rr, z - 0.9], [fx + Math.cos(b) * rr, hub + Math.sin(b) * rr, z - 0.9], [fx + Math.cos(b) * rr, hub + Math.sin(b) * rr, z + 0.9], [fx + Math.cos(a) * rr, hub + Math.sin(a) * rr, z + 0.9], col('#dfe5ea')); }
        for (let i = 0; i < 12; i++) { const a = a0 + (i * PI2) / 12; m.quad2([fx, hub, z - 0.6], [fx + Math.cos(a) * rr, hub + Math.sin(a) * rr, z - 0.6], [fx + Math.cos(a) * rr, hub + Math.sin(a) * rr, z + 0.6], [fx, hub, z + 0.6], col('#cfd6dc')); }
      }
      for (let i = 0; i < 12; i++) {
        const a = a0 + (i * PI2) / 12, px = fx + Math.cos(a) * rr, py = hub + Math.sin(a) * rr;
        m.box(px, py - 11, fy, 9, 8, 15, KITE[i % KITE.length]);
        m.box(px, py - 3, fy, 11, 1.4, 17, '#f4f4f4');
        D.glow(px, py - 6, fy, 26, i % 2 ? [255, 120, 160] : [255, 220, 120], 0.8);
      }
      m.ico(fx, hub, fy, 5, 5, 5, '#6b7680', 0);
      D.glow(fx, hub, fy, 80, [255, 220, 150], 0.25);
    });
    // swan boats
    S.dyn.push((D) => {
      for (let i = 0; i < 3; i++) {
        const a = D.t * (0.12 + i * 0.03) + i * 2.1, rr2 = 120 + i * 28, bx = x + Math.cos(a) * rr2, bz = y + Math.sin(a) * rr2;
        const mm = M.mul(M.trans(bx, 1.4, bz), M.rotY(-a - 1.57));
        D.mb.setM(mm);
        D.mb.box(0, 0, 0, 22, 6, 11, '#ffffff'); D.mb.box(-9, 6, 0, 5, 14, 3, '#ffffff'); D.mb.ico(-9, 20, 0, 3.4, 3, 3, '#ffffff', 0);
        D.mb.box(-12.5, 18, 0, 3, 1.4, 1.4, '#ff9f1c');
        D.mb.setM(null);
      }
    });
    // balloon
    S.dyn.push((D) => {
      const bx = x - 40 + Math.sin(D.t * 0.18) * 60, by = 150 + Math.cos(D.t * 0.27) * 10, bz = y - 150;
      D.mb.setM(M.trans(bx, by, bz));
      const cs = ['#e85d4a', '#ffd166'];
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * PI2, a1 = ((i + 1) / 8) * PI2, c = col(cs[i % 2]);
        for (let k = 0; k < 4; k++) {
          const p0 = k / 4 * 3.1416, p1 = (k + 1) / 4 * 3.1416, r = (p) => Math.sin(p) * 34, y = (p) => -Math.cos(p) * 42;
          D.mb.quad2([Math.cos(a0) * r(p0), y(p0), Math.sin(a0) * r(p0)], [Math.cos(a1) * r(p0), y(p0), Math.sin(a1) * r(p0)], [Math.cos(a1) * r(p1), y(p1), Math.sin(a1) * r(p1)], [Math.cos(a0) * r(p1), y(p1), Math.sin(a0) * r(p1)], c);
        }
      }
      D.mb.box(0, -64, 0, 14, 10, 14, '#7a5a3a');
      for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) D.mb.quad2([dx * 0.5, -40, dz * 0.5], [dx * 0.5 + 0.4, -40, dz * 0.5], [dx, -54, dz], [dx + 0.4, -54, dz], col('#7a5a3a'));
      D.mb.setM(null);
      D.shadow(bx + 30, bz + 40, 24, 12, 0.18);
    });
  };

  /* ---------------- Vastrapur Lake ---------------- */
  L.vastrapur = function (lm, S) {
    const x = lm.x, y = lm.y;
    S.dyn.push((D) => {
      for (let i = 0; i < 4; i++) {
        const a = D.t * 0.1 + i * 1.6, px = x + Math.cos(a) * (40 + i * 12), pz = y + Math.sin(a) * (30 + i * 10);
        D.mb.setM(M.mul(M.trans(px, 1.2, pz), M.rotY(-a - 1.57)));
        D.mb.box(0, 0, 0, 12, 4, 7, '#ffffff'); D.mb.ico(-5, 8, 0, 2.4, 3.4, 2.4, '#ffffff', 0); D.mb.box(-7.6, 7.4, 0, 2.4, 1, 1, '#ffb703');
        D.mb.setM(null);
      }
    });
  };

  /* ---------------- Science City ---------------- */
  L.science = function (lm, S) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0), pl = S.mb(x, y, 0), z0 = y - 20, z1 = y + 40, bh = 92;
    pl.box(x, 0, (z0 + z1) / 2, 240, bh, 60, '#aebdc9', { top: '#c9d5de' });
    for (let i = 0; i < 8; i++) pl.quad([x - 120 + 12 + i * 28, 14, z1 + 0.4], [x - 120 + 30 + i * 28, 14, z1 + 0.4], [x - 120 + 30 + i * 28, 70, z1 + 0.4], [x - 120 + 12 + i * 28, 70, z1 + 0.4], col('#7fb0d4'), null, null, null, null, 0.6);
    const cx = x, cz = (z0 + z1) / 2, dome = 66;
    mb.cyl(cx, bh, cz, dome + 4, dome + 4, 5, 20, '#8fa3b3');
    // hemispherical dome
    for (let k = 0; k < 5; k++) for (let i = 0; i < 20; i++) {
      const p0 = (k / 5) * 1.5708, p1 = ((k + 1) / 5) * 1.5708, a0 = (i / 20) * PI2, a1 = ((i + 1) / 20) * PI2;
      const P = (p, a) => [cx + Math.cos(p) * Math.cos(a) * dome, bh + 5 + Math.sin(p) * dome * 0.95, cz + Math.cos(p) * Math.sin(a) * dome];
      const c = col((i + k) % 2 ? '#d6e0e8' : '#b4c3cf');
      mb.quad(P(p0, a1), P(p0, a0), P(p1, a0), P(p1, a1), c);
    }
    mb.cyl(cx, bh + 5 + dome * 0.95, cz, 1.6, 1, 28, 5, '#8fa3b3');
    for (const dx of [-100, 100]) mb.cyl(x + dx, 0, y + 80, 6, 6, 40, 8, '#cfd8de');
    // fountain jets in the pool at (x, y+120)
    S.dyn.push((D) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI2 + D.t * 0.3; D.mb.cone(x + Math.cos(a) * 18, 1, y + 120 + Math.sin(a) * 18, 1.6, 12 + Math.sin(D.t * 3 + i) * 4, 5, '#dff4ff'); }
      D.mb.cone(x, 1, y + 120, 3, 28 + Math.sin(D.t * 4) * 5, 6, '#e8f6ff');
    });
    S.glows.push({ x, y: 40, z: z1 + 10, r: 160, c: [180, 210, 255], a: 0.28 });
  };

  /* ---------------- Gandhinagar gate ---------------- */
  L.gate = function (lm, S, rnd, gl) {
    const x = lm.x, y = lm.y, mb = S.mb(x, y, 0);
    for (const px of [-70, 52]) { mb.box(x + px + 9, 0, y + 5, 18, 150, 14, '#d9c9a3', { top: '#b79a63' }); mb.box(x + px + 9, 150, y + 5, 22, 6, 18, '#b79a63'); }
    mb.box(x - 9, 118, y + 5, 124, 34, 4, '#2a6f97', { top: '#1d557a' });
    mb.box(x - 9, 116, y + 7.2, 124, 3, 1, '#1d557a');
    S.signs = S.signs || [];
    S.signs.push({ x: x - 9, y: 135, z: y + 8, w: 118, h: 28, text: ['GANDHINAGAR  ▲', 'GIFT City · Adalaj'] });
    S.glows.push({ x, y: 120, z: y + 20, r: 130, c: [150, 200, 255], a: 0.3 });
  };

  /* ---------------- sky life: kites over the Atal bridge ---------------- */
  L.atal = function (lm, S) {
    const b = AV.world.bridges.find((q) => q.id === 'atal');
    S.dyn.push((D) => {
      for (let i = 0; i < 8; i++) {
        const ax = b.x - 150 + i * 40, az = b.y + 60 + (i % 3) * 22;
        const kx = ax + Math.cos(D.t * 0.35 + i * 1.3) * 60, kz = az + Math.sin(D.t * 0.28 + i) * 40, ky = 150 + (i % 3) * 34 + Math.sin(D.t * 0.55 + i) * 16;
        D.mb.setM(M.mul(M.trans(kx, ky, kz), M.mul(M.rotY(D.t * 0.2 + i), M.rotX(-0.5 + Math.sin(D.t * 0.8 + i) * 0.15))));
        const c = col(KITE[i % KITE.length]);
        D.mb.quad2([0, 20, 0], [11, 0, 0], [0, -26, 0], [-11, 0, 0], c);
        D.mb.quad2([-0.5, 20, 0.1], [0.5, 20, 0.1], [0.5, -26, 0.1], [-0.5, -26, 0.1], col('#ffffff'));
        for (let k = 0; k < 6; k++) { const o = Math.sin(D.t * 3 + k + i) * 4; D.mb.quad2([o - 1.2, -26 - k * 7, 0], [o + 1.2, -26 - k * 7, 0], [o + 1.2, -33 - k * 7, 0], [o - 1.2, -33 - k * 7, 0], col(KITE[(i + k + 2) % 6])); }
        D.mb.setM(null);
      }
    });
  };
})();
