/* Amdavad Village — landmarks. Each one is drawn in code (no images).
   Positions are approximate (lat/lon -> world). Verify with Google Places when the real map is added. */
(function () {
  'use strict';
  const AV = window.AV, world = AV.world, shade = AV.shade;

  const STRIPES = [['#e4572e', '#fff1d6'], ['#2a9d8f', '#fff1d6'], ['#f4a261', '#fff1d6'], ['#7b2cbf', '#fff1d6'], ['#e9c46a', '#fff1d6'], ['#d1495b', '#fff1d6']];
  const circ = (ctx, x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };

  function addStall(x, y2, w, d, rand, glow) {
    const [c1, c2] = STRIPES[Math.floor(rand() * STRIPES.length)];
    const it = {
      x: x + w / 2, y2, bx0: x - 6, bx1: x + w + 10, by0: y2 - d - 56, by1: y2 + 10,
      draw(ctx) {
        world.box(ctx, x, y2, w, d, 18, '#8a5a3a', '#f3e8cc');
        const top = y2 - 18 - d - 6, n = Math.max(4, Math.round((w + 8) / 6)), sw = (w + 8) / n;
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = i % 2 ? c2 : c1;
          ctx.fillRect(x - 4 + i * sw, top - 12, sw + 0.5, 18);
          ctx.beginPath(); ctx.arc(x - 4 + i * sw + sw / 2, top + 6, sw / 2, 0, Math.PI); ctx.fill();
        }
      },
    };
    world.addItem(it);
    world.stalls.push({ x, y2, w, d, c1, c2, glow });
    world.blockRect(x, y2 - d, w, d);
    if (glow) world.addEmissive([x - 20, y2 - 70, x + w + 20, y2 + 20], (ctx, env) => env.glow(ctx, x + w / 2, y2 - 34, 48, [255, 200, 110], 0.7));
    return it;
  }

  function bunting(ctx, x1, y1, x2, y2, sag, cols, n) {
    ctx.strokeStyle = 'rgba(70,50,40,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); ctx.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
      const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2 + sag) + t * t * y2;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(bx - 4, by); ctx.lineTo(bx + 4, by); ctx.lineTo(bx, by + 9); ctx.fill();
    }
  }

  /* ---------------- Sabarmati Ashram ---------------- */
  world.defineLandmark({
    id: 'ashram', name: 'Sabarmati Ashram', emoji: '🕊️', blurb: "Gandhi's quiet riverside ashram. Best for slow, thoughtful chats.",
    pos: (w) => { const p = w.project(23.0607, 72.5808); return { x: p.x - 60, y: p.y }; },
    excl: 185, spawn: [-10, 70], labelDy: -70,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 135, y - 110, x + 100, y + 120], (ctx) => {
        ctx.fillStyle = '#b3cf86'; ctx.fillRect(x - 125, y - 100, 215, 190);
        ctx.strokeStyle = '#9bb872'; ctx.lineWidth = 3; ctx.strokeRect(x - 125, y - 100, 215, 190);
        ctx.fillStyle = '#e6dcc0'; ctx.fillRect(x - 24, y + 60, 28, 62);
        circ(ctx, x - 10, y + 26, 40, '#e6dcc0'); circ(ctx, x - 10, y + 26, 32, '#efe6cc');
      });
      const hut = (hx, hy2, hw, hd, roof) => {
        w.addItem({
          x: hx + hw / 2, y2: hy2, bx0: hx - 4, bx1: hx + hw + 14, by0: hy2 - 20 - hd, by1: hy2 + 14,
          draw(ctx) {
            w.box(ctx, hx, hy2, hw, hd, 24, roof, '#efe3c8');
            ctx.fillStyle = shade(roof, -0.25); ctx.fillRect(hx, hy2 - 24 - hd + hd - 3, hw, 3);
            ctx.fillStyle = '#7a5a3a'; ctx.fillRect(hx + hw / 2 - 5, hy2 - 14, 10, 14);
            ctx.fillStyle = '#b89a6a'; for (let i = 0; i < 4; i++) ctx.fillRect(hx + 6 + i * ((hw - 14) / 3), hy2 - 24, 3, 24);
          },
        });
        w.blockRect(hx, hy2 - hd, hw, hd);
      };
      hut(x - 108, y - 24, 62, 30, '#b5523b');
      hut(x + 14, y - 58, 58, 28, '#b5523b');
      hut(x - 70, y - 74, 52, 26, '#a64a35');
      hut(x + 30, y + 50, 46, 24, '#b5523b');
      w.addItem({
        x: x - 10, y2: y + 30, bx0: x - 26, bx1: x + 8, by0: y - 8, by1: y + 40,
        draw(ctx, _i, env) {
          const a = env.t * 0.9, cx = x - 10, cy = y + 16;
          ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.fillRect(cx - 10, y + 28, 24, 5);
          ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 6.2832); ctx.stroke();
          for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a + i * 1.047) * 12, cy + Math.sin(a + i * 1.047) * 12); ctx.stroke(); }
          ctx.fillRect(cx - 14, y + 22, 3, 8); ctx.fillRect(cx + 11, y + 22, 3, 8);
        },
      });
      w.addTree(x - 92, y + 52, 21, rand); w.addTree(x + 80, y - 86, 14, rand); w.addTree(x + 72, y + 80, 13, rand);
      w.addTree(x - 112, y - 84, 13, rand); w.addTree(x + 70, y - 10, 12, rand);
      w.addLamp(x - 40, y + 66, 70); w.addLamp(x + 14, y + 66, 70);
      w.addEmissive([x - 130, y - 100, x + 100, y + 100], (ctx, env) => {
        env.glow(ctx, x - 78, y - 28, 44, [255, 190, 110], 0.55); env.glow(ctx, x + 42, y - 62, 44, [255, 190, 110], 0.55);
      });
    },
  });

  /* ---------------- Sabarmati Riverfront ---------------- */
  world.defineLandmark({
    id: 'riverfront', name: 'Sabarmati Riverfront', emoji: '🌊', blurb: 'Promenade, flower park and sunset walks along the river. The meeting spot.',
    pos: (w) => w.onRiver(23.03, 205),
    excl: 205, spawn: [100, 20], labelDy: -78,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 130, y - 170, x + 130, y + 170], (ctx, env) => {
        ctx.fillStyle = '#a6c97a'; ctx.fillRect(x - 108, y - 160, 216, 320);
        ctx.strokeStyle = '#8fb467'; ctx.lineWidth = 3; ctx.strokeRect(x - 108, y - 160, 216, 320);
        // flower beds
        const cols = ['#ef476f', '#ffd166', '#f78c6b', '#c77dff', '#fff'];
        for (let r = 0; r < 4; r++) {
          ctx.fillStyle = '#8bb35e'; ctx.fillRect(x - 96, y - 150 + r * 34, 192, 24);
          for (let i = 0; i < 26; i++) { ctx.fillStyle = cols[(i + r * 2) % cols.length]; ctx.beginPath(); ctx.arc(x - 92 + i * 7.4, y - 138 + r * 34 + Math.sin(i * 1.7 + r) * 5, 2.6, 0, 6.3); ctx.fill(); }
        }
        // amphitheatre steps
        for (let i = 0; i < 4; i++) { ctx.strokeStyle = i % 2 ? '#d8d0bd' : '#e9e1d0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y + 60, 74 - i * 14, Math.PI, 0); ctx.stroke(); }
        circ(ctx, x, y + 60, 22, '#e9e1d0');
        // paths
        ctx.fillStyle = '#e9e1d0'; ctx.fillRect(x - 10, y - 14, 20, 40); ctx.fillRect(x + 80, y - 30, 30, 200);
        ctx.fillRect(x - 108, y + 150, 216, 14);
      });
      // gazebo
      w.addItem({
        x, y2: y - 40, bx0: x - 40, bx1: x + 46, by0: y - 120, by1: y - 30,
        draw(ctx) {
          w.box(ctx, x - 26, y - 40, 52, 26, 8, '#c25b3f', '#e8dcc0');
          ctx.fillStyle = '#e8dcc0'; for (const px of [-24, -8, 8, 22]) ctx.fillRect(x + px, y - 70, 4, 30);
          ctx.fillStyle = '#c25b3f'; ctx.beginPath(); ctx.moveTo(x - 36, y - 68); ctx.lineTo(x, y - 98); ctx.lineTo(x + 36, y - 68); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#e07a5c'; ctx.beginPath(); ctx.moveTo(x - 36, y - 68); ctx.lineTo(x, y - 98); ctx.lineTo(x, y - 68); ctx.closePath(); ctx.fill();
        },
      });
      w.blockRect(x - 26, y - 66, 52, 26);
      addStall(x - 96, y + 150, 30, 16, rand, true); addStall(x - 52, y + 150, 30, 16, rand, true); addStall(x + 40, y + 150, 30, 16, rand, true);
      for (const [dx, dy] of [[-90, -4], [-84, 40], [90, -120], [92, 100], [-92, 110]]) w.addTree(x + dx, y + dy, 12 + rand() * 4, rand);
      for (const dy of [-120, -40, 40, 120]) w.addLamp(x + 96, y + dy, 96);
      w.addBench(x - 40, y + 20); w.addBench(x + 40, y + 20); w.addBench(x - 20, y + 120);
    },
  });

  /* ---------------- Atal Pedestrian Bridge ---------------- */
  world.defineLandmark({
    id: 'atal', name: 'Atal Bridge', emoji: '🪁', blurb: 'Kite-inspired footbridge over the Sabarmati. The place to be at sunset.',
    pos: (w) => { const r = w.riverAtY(w.project(23.0368, 72.5).y); return { x: r.x, y: r.y }; },
    excl: 0, spawn: [0, 0], labelDy: -52,
    init(lm, w) {
      const b = w.bridges.find((q) => q.id === 'atal');
      w.addGround(5, [b.x - 130, b.y - 130, b.x + 130, b.y + 130], (ctx, env) => {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
        const cols = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
        const n = 12;
        for (let i = 0; i < n; i++) {
          const x0 = -b.len / 2 + 10 + i * ((b.len - 20) / n), seg = (b.len - 20) / n;
          ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = 0.82;
          ctx.beginPath(); ctx.moveTo(x0, -b.wid / 2 + 3); ctx.lineTo(x0 + seg, -b.wid / 2 + 9); ctx.lineTo(x0 + seg, b.wid / 2 - 9); ctx.lineTo(x0, b.wid / 2 - 3); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
        for (let i = 0; i <= n; i++) { const x0 = -b.len / 2 + 10 + i * ((b.len - 20) / n); ctx.beginPath(); ctx.moveTo(x0, -b.wid / 2 + 3); ctx.lineTo(x0, b.wid / 2 - 3); ctx.stroke(); }
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-b.len / 2, 0); ctx.lineTo(b.len / 2, 0); ctx.stroke();
        ctx.restore();
      });
      w.addEmissive([b.x - 130, b.y - 130, b.x + 130, b.y + 130], (ctx, env) => {
        const cols = [[239, 71, 111], [255, 209, 102], [6, 214, 160], [17, 138, 178]];
        for (let i = 0; i < 12; i++) {
          const u = -b.len / 2 + 14 + i * ((b.len - 20) / 12), px = b.x + b.ax * u, py = b.y + b.ay * u;
          env.glow(ctx, px, py, 34, cols[i % 4], 0.6 + 0.2 * Math.sin(env.t * 2 + i));
        }
      });
    },
  });

  /* ---------------- Law Garden ---------------- */
  world.defineLandmark({
    id: 'lawgarden', name: 'Law Garden', emoji: '🌳', blurb: 'Park by day, the famous evening street market (khau gali) by night.',
    pos: (w) => w.project(23.0258, 72.5611),
    excl: 235, spawn: [0, 40], labelDy: -66,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 160, y - 125, x + 160, y + 125], (ctx, env) => {
        ctx.fillStyle = '#a6c97a'; ctx.fillRect(x - 150, y - 115, 300, 230);
        ctx.strokeStyle = '#7fae5b'; ctx.lineWidth = 5; ctx.strokeRect(x - 150, y - 115, 300, 230);
        ctx.strokeStyle = '#e6dcc0'; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 140, y - 105); ctx.lineTo(x + 140, y + 105); ctx.moveTo(x + 140, y - 105); ctx.lineTo(x - 140, y + 105); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y + 105); ctx.lineTo(x, y + 30); ctx.stroke();
        ctx.lineCap = 'butt';
        circ(ctx, x, y, 54, '#e6dcc0'); circ(ctx, x, y, 44, '#cbbf9f'); circ(ctx, x, y, 38, '#7cc3dd');
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, 10 + ((env.t * 8 + i * 9) % 28), 0, 6.3); ctx.globalAlpha = 0.6 - ((env.t * 8 + i * 9) % 28) / 50; ctx.stroke(); ctx.globalAlpha = 1; }
        circ(ctx, x, y, 7, '#e6dcc0');
        const cols = ['#ef476f', '#ffd166', '#c77dff', '#f78c6b'];
        for (const [cx, cy] of [[-95, -60], [95, -60], [-95, 40], [95, 40]]) {
          ctx.fillStyle = '#8bb35e'; ctx.beginPath(); ctx.ellipse(x + cx, y + cy, 30, 18, 0, 0, 6.3); ctx.fill();
          for (let i = 0; i < 16; i++) { ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(x + cx + Math.cos(i * 2.4) * (4 + (i % 5) * 4.5), y + cy + Math.sin(i * 2.4) * (3 + (i % 4) * 3), 2.4, 0, 6.3); ctx.fill(); }
        }
      });
      w.blockCircle(x, y, 20);
      for (let i = 0; i < 9; i++) addStall(x - 134 + i * 31, y + 112, 26, 14, rand, true);
      for (const [dx, dy] of [[-130, -90], [-70, -100], [70, -100], [130, -90], [-135, 0], [135, 0], [-60, 60], [60, 60], [-120, 70], [120, 70], [-30, -70], [30, -70]]) w.addTree(x + dx, y + dy, 12 + rand() * 5, rand);
      for (const [dx, dy] of [[-60, -20], [60, -20], [-60, 20], [60, 20]]) w.addBench(x + dx, y + dy);
      for (const dx of [-130, -65, 0, 65, 130]) w.addLamp(x + dx, y + 100, 90);
      w.addEmissive([x - 160, y - 130, x + 160, y + 140], (ctx, env) => {
        for (let i = 0; i < 9; i++) env.glow(ctx, x - 121 + i * 31, y + 80, 36, [255, 205, 120], 0.55);
        env.glow(ctx, x, y, 60, [150, 220, 255], 0.35);
      });
    },
  });

  /* ---------------- Manek Chowk ---------------- */
  world.defineLandmark({
    id: 'manek', name: 'Manek Chowk', emoji: '🍢', blurb: 'The old-city square: jewellers by day, street food after dark.',
    pos: (w) => w.project(23.0242, 72.5873),
    excl: 108, spawn: [0, 0], labelDy: -64,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 105, y - 105, x + 105, y + 105], (ctx) => {
        circ(ctx, x, y, 100, '#d9c7a4'); circ(ctx, x, y, 84, '#cdb98f'); circ(ctx, x, y, 70, '#d9c7a4');
        ctx.strokeStyle = '#bfa97a'; ctx.lineWidth = 1;
        for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(i * 0.5236) * 100, y + Math.sin(i * 0.5236) * 100); ctx.stroke(); }
      });
      w.addGround(5, [x - 105, y - 105, x + 105, y + 105], (ctx) => {
        const cols = ['#ef476f', '#ffd166', '#06d6a0', '#f78c6b', '#c77dff'];
        bunting(ctx, x - 90, y - 30, x + 90, y - 30, 14, cols, 14);
        bunting(ctx, x - 70, y + 50, x + 70, y + 50, 12, cols, 11);
        bunting(ctx, x - 30, y - 80, x + 40, y + 70, 10, cols, 12);
      });
      w.addItem({
        x, y2: y + 6, bx0: x - 12, bx1: x + 14, by0: y - 70, by1: y + 10,
        draw(ctx) {
          ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.fillRect(x - 6, y + 2, 20, 6);
          ctx.fillStyle = '#b89a6a'; ctx.fillRect(x - 5, y - 58, 10, 62);
          ctx.fillStyle = '#e0b868'; ctx.fillRect(x - 8, y - 66, 16, 12);
          ctx.fillStyle = '#c25b3f'; ctx.beginPath(); ctx.moveTo(x - 10, y - 66); ctx.lineTo(x, y - 78); ctx.lineTo(x + 10, y - 66); ctx.fill();
        },
      });
      w.blockRect(x - 6, y - 6, 12, 10);
      const ring = 66;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832 + 0.4;
        addStall(x + Math.cos(a) * ring - 14, y + Math.sin(a) * ring * 0.9 + 8, 28, 14, rand, true);
      }
      w.addEmissive([x - 105, y - 105, x + 105, y + 105], (ctx, env) => env.glow(ctx, x, y - 40, 110, [255, 190, 100], 0.45));
    },
  });

  /* ---------------- Sidi Saiyyed Mosque ---------------- */
  world.defineLandmark({
    id: 'sidi', name: 'Sidi Saiyyed Mosque', emoji: '🕌', blurb: 'The tree-of-life jali windows. A calm corner of the old city.',
    pos: (w) => w.project(23.0272, 72.5806),
    excl: 150, spawn: [0, 78], labelDy: -92,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 115, y - 50, x + 115, y + 125], (ctx) => {
        ctx.fillStyle = '#e8d9b0'; ctx.fillRect(x - 105, y - 6, 210, 126);
        ctx.strokeStyle = '#cdb98f'; ctx.lineWidth = 3; ctx.strokeRect(x - 105, y - 6, 210, 126);
        ctx.fillStyle = '#d9c9a0'; for (let i = 0; i < 6; i++) ctx.fillRect(x - 60 + i * 20, y + 20, 10, 100);
      });
      const bx = x - 78, y2 = y + 8, bw = 156, bd = 40, bh = 58;
      w.addItem({
        x, y2, bx0: bx - 4, bx1: bx + bw + 30, by0: y2 - bh - bd - 14, by1: y2 + 16,
        draw(ctx) {
          w.box(ctx, bx, y2, bw, bd, bh, '#e7c77d', '#dcb866');
          ctx.fillStyle = '#e7c77d';
          for (let i = 0; i < 14; i++) ctx.fillRect(bx + 2 + i * 11, y2 - bh - bd - 5, 6, 6);
          for (let i = 0; i < 5; i++) {
            const ax = bx + 14 + i * 28, ay = y2, aw = 20;
            ctx.fillStyle = '#4e3a22';
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 34); ctx.arc(ax + aw / 2, ay - 34, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, ay); ctx.fill();
            if (i === 1 || i === 3) {
              ctx.strokeStyle = '#e7c77d'; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(ax + 10, ay); ctx.lineTo(ax + 10, ay - 42);
              for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.moveTo(ax + 10, ay - 6 - k * 11); ctx.quadraticCurveTo(ax + 10 + s * 9, ay - 12 - k * 11, ax + 10 + s * 7, ay - 22 - k * 11); }
              ctx.stroke();
            } else {
              ctx.strokeStyle = 'rgba(231,199,125,0.7)'; ctx.lineWidth = 1;
              ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(ax + 3 + k * 5, ay); ctx.lineTo(ax + 3 + k * 5, ay - 40); } ctx.stroke();
            }
          }
        },
      });
      w.blockRect(bx, y2 - bd, bw, bd);
      w.addTree(x - 96, y + 60, 13, rand); w.addTree(x + 96, y + 60, 13, rand); w.addTree(x - 100, y + 108, 12, rand);
      w.addLamp(x - 40, y + 70, 80); w.addLamp(x + 40, y + 70, 80);
      w.addEmissive([x - 100, y - 90, x + 100, y + 30], (ctx, env) => env.glow(ctx, x, y - 26, 90, [255, 200, 110], 0.5));
    },
  });

  /* ---------------- Kankaria Lake ---------------- */
  const K_R = 215;
  world.defineLandmark({
    id: 'kankaria', name: 'Kankaria Lake', emoji: '🎡', blurb: 'Lakefront, Ferris wheel, balloon rides and Nagina Wadi island.',
    pos: (w) => w.project(23.0072, 72.6015),
    excl: 330, spawn: [0, -K_R - 20], labelDy: -110, lakeR: K_R,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y, R = K_R;
      w.addGround(2, [x - R - 110, y - R - 110, x + R + 110, y + R + 110], (ctx) => {
        circ(ctx, x, y, R + 105, '#a6c97a');
        circ(ctx, x, y, R + 42, '#e9e1d0'); circ(ctx, x, y, R + 8, '#cfc8b6');
      });
      w.addGround(3, [x - R, y - R, x + R, y + R], (ctx, env) => {
        circ(ctx, x, y, R, '#5aa7c4'); circ(ctx, x, y, R - 14, '#62b0cb');
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 28; i++) {
          const a = i * 2.399, rr = 40 + ((i * 53) % (R - 60)), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
          const s = Math.sin(env.t * 1.4 + i);
          ctx.globalAlpha = 0.25 + 0.25 * s; ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // island + causeway
        ctx.fillStyle = '#cdbb97'; ctx.fillRect(x - 13, y - R, 26, R - 40);
        ctx.strokeStyle = '#a89572'; ctx.lineWidth = 2; ctx.strokeRect(x - 13, y - R, 26, R - 40);
        circ(ctx, x, y, 56, '#d8c9a4'); circ(ctx, x, y, 50, '#9fc47a');
      });
      w.addGround(4, [x - R, y - R, x + R, y + R], (ctx, env) => {
        for (let i = 0; i < 3; i++) {
          const a = env.t * (0.12 + i * 0.03) + i * 2.1, rr = 120 + i * 28, bx = x + Math.cos(a) * rr, by = y + Math.sin(a) * rr;
          ctx.fillStyle = 'rgba(20,50,70,0.25)'; ctx.beginPath(); ctx.ellipse(bx + 3, by + 4, 9, 5, 0, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(bx, by, 9, 5.5, a, 0, 6.3); ctx.fill();
          circ(ctx, bx + Math.cos(a + Math.PI) * -6, by + Math.sin(a + Math.PI) * -6, 3, '#fff');
          circ(ctx, bx + Math.cos(a) * 7, by + Math.sin(a) * 7, 1.6, '#ff9f1c');
        }
      });
      w.blockCircle(x, y, R); w.walkCircle(x, y, 56); w.walkRect(x - 13, y - R - 4, 26, R - 36);
      // pavilion on island
      w.addItem({
        x, y2: y + 18, bx0: x - 40, bx1: x + 46, by0: y - 56, by1: y + 24,
        draw(ctx) {
          w.box(ctx, x - 26, y + 18, 52, 28, 22, '#d96a4a', '#f1e3c4');
          circ(ctx, x, y - 22, 12, '#e8c24a');
          ctx.fillStyle = '#e8c24a'; ctx.fillRect(x - 1, y - 40, 2, 10);
        },
      });
      w.blockRect(x - 26, y - 10, 52, 28);
      w.addTree(x - 38, y + 22, 11, rand); w.addTree(x + 40, y + 20, 11, rand);
      // Ferris wheel (west of the lake)
      const fx = x - R - 78, fy = y + 22;
      w.addItem({
        x: fx, y2: fy, bx0: fx - 66, bx1: fx + 66, by0: fy - 160, by1: fy + 8,
        draw(ctx, _i, env) {
          const hubY = fy - 92, rr = 56, a0 = env.t * 0.22;
          ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.fillRect(fx - 30, fy - 2, 70, 8);
          ctx.strokeStyle = '#8d99a3'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(fx - 28, fy); ctx.lineTo(fx, hubY); ctx.lineTo(fx + 28, fy); ctx.stroke();
          ctx.strokeStyle = '#cfd6dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(fx, hubY, rr, 0, 6.2832); ctx.stroke();
          ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(fx, hubY, rr * 0.55, 0, 6.2832); ctx.stroke();
          const cols = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2'];
          for (let i = 0; i < 12; i++) {
            const a = a0 + (i * Math.PI) / 6, px = fx + Math.cos(a) * rr, py = hubY + Math.sin(a) * rr;
            ctx.strokeStyle = '#cfd6dc'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fx, hubY); ctx.lineTo(px, py); ctx.stroke();
            ctx.fillStyle = cols[i % 4]; ctx.fillRect(px - 5, py - 2, 10, 9);
          }
          circ(ctx, fx, hubY, 4, '#6b7680');
        },
      });
      w.blockRect(fx - 28, fy - 8, 56, 8);
      w.addEmissive([fx - 70, fy - 170, fx + 70, fy + 10], (ctx, env) => {
        const hubY = fy - 92, rr = 56, a0 = env.t * 0.22;
        for (let i = 0; i < 12; i++) { const a = a0 + (i * Math.PI) / 6; env.glow(ctx, fx + Math.cos(a) * rr, hubY + Math.sin(a) * rr, 22, i % 2 ? [255, 120, 160] : [255, 220, 120], 0.8); }
        env.glow(ctx, fx, hubY, 70, [255, 220, 150], 0.25);
      });
      // ring: lamps, trees, stalls
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.2832, rr = R + 22;
        w.addLamp(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 90);
      }
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * 6.2832 + 0.15, rr = R + 70 + rand() * 18, tx = x + Math.cos(a) * rr, ty = y + Math.sin(a) * rr;
        if (tx > 4250 || ty > 3250 || Math.hypot(tx - fx, ty - fy) < 80) continue;
        w.addTree(tx, ty, 12 + rand() * 5, rand);
      }
      for (const a of [0.9, 1.5, 2.2, 3.9, 4.4, 5.3]) {
        const rr = R + 58, sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr;
        if (sx > 4230 || sy > 3240) continue;
        addStall(sx - 14, sy + 8, 28, 14, rand, true);
      }
      for (const a of [0.3, 2.6, 3.4, 5.9]) w.addBench(x + Math.cos(a) * (R + 22), y + Math.sin(a) * (R + 22) + 6);
      // hot-air balloon
      w.addSky((ctx, env) => {
        const bx = x - 40 + Math.sin(env.t * 0.18) * 60, by = y - 150 + Math.cos(env.t * 0.27) * 14;
        ctx.fillStyle = 'rgba(30,50,70,0.2)'; ctx.beginPath(); ctx.ellipse(bx + 30, by + 150, 22, 10, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx - 14, by + 22); ctx.lineTo(bx - 7, by + 46); ctx.moveTo(bx + 14, by + 22); ctx.lineTo(bx + 7, by + 46); ctx.stroke();
        ctx.fillStyle = '#7a5a3a'; ctx.fillRect(bx - 8, by + 46, 16, 10);
        const grad = ['#e85d4a', '#ffd166', '#e85d4a', '#ffd166', '#e85d4a'];
        ctx.save(); ctx.beginPath(); ctx.ellipse(bx, by, 28, 34, 0, 0, 6.3); ctx.clip();
        for (let i = 0; i < 5; i++) { ctx.fillStyle = grad[i]; ctx.fillRect(bx - 28 + i * 11.2, by - 36, 11.4, 74); }
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(bx - 9, by - 10, 8, 14, -0.3, 0, 6.3); ctx.fill();
      });
    },
  });

  /* ---------------- Vastrapur Lake ---------------- */
  const V_R = 100;
  world.defineLandmark({
    id: 'vastrapur', name: 'Vastrapur Lake', emoji: '🦆', blurb: 'Jogging track and quiet benches. Good for morning walks.',
    pos: (w) => w.project(23.0366, 72.53),
    excl: 220, spawn: [0, -V_R - 16], labelDy: -70, lakeR: V_R,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y, R = V_R;
      w.addGround(2, [x - R - 80, y - R - 80, x + R + 80, y + R + 80], (ctx) => {
        circ(ctx, x, y, R + 75, '#a6c97a'); circ(ctx, x, y, R + 34, '#e9e1d0'); circ(ctx, x, y, R + 8, '#cfc8b6');
        ctx.strokeStyle = '#d9a66a'; ctx.lineWidth = 6; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(x, y, R + 22, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
      });
      w.addGround(3, [x - R, y - R, x + R, y + R], (ctx, env) => {
        circ(ctx, x, y, R, '#5aa7c4'); circ(ctx, x, y, R - 10, '#62b0cb');
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) { const a = i * 2.4, rr = 20 + ((i * 37) % (R - 30)); ctx.globalAlpha = 0.25 + 0.25 * Math.sin(env.t * 1.3 + i); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr - 5, y + Math.sin(a) * rr); ctx.lineTo(x + Math.cos(a) * rr + 5, y + Math.sin(a) * rr); ctx.stroke(); }
        ctx.globalAlpha = 1;
        for (let i = 0; i < 4; i++) { const a = env.t * 0.1 + i * 1.6, px = x + Math.cos(a) * (40 + i * 12), py = y + Math.sin(a) * (30 + i * 10); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px, py, 5, 3, a, 0, 6.3); ctx.fill(); circ(ctx, px + Math.cos(a) * 4, py + Math.sin(a) * 4, 1.6, '#ffb703'); }
      });
      w.blockCircle(x, y, R);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832 + 0.2, rr = R + 55 + rand() * 10; w.addTree(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 12 + rand() * 4, rand); }
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; w.addLamp(x + Math.cos(a) * (R + 16), y + Math.sin(a) * (R + 16), 84); }
      for (const a of [0.5, 2.0, 3.6, 5.0]) w.addBench(x + Math.cos(a) * (R + 30), y + Math.sin(a) * (R + 30) + 6);
    },
  });

  /* ---------------- Science City ---------------- */
  world.defineLandmark({
    id: 'science', name: 'Science City', emoji: '🔭', blurb: 'Big dome, big ideas. Where the tech crowd hangs out.',
    pos: (w) => w.project(23.0745, 72.499),
    excl: 240, spawn: [0, 120], labelDy: -118,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 200, y - 90, x + 200, y + 220], (ctx, env) => {
        ctx.fillStyle = '#e4dcc6'; ctx.fillRect(x - 190, y - 20, 380, 230);
        ctx.strokeStyle = '#cfc6ad'; ctx.lineWidth = 3; ctx.strokeRect(x - 190, y - 20, 380, 230);
        circ(ctx, x, y + 120, 44, '#cfc6ad'); circ(ctx, x, y + 120, 36, '#7cc3dd');
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) { const q = (env.t * 8 + i * 9) % 26; ctx.globalAlpha = 0.6 - q / 45; ctx.beginPath(); ctx.arc(x, y + 120, 6 + q, 0, 6.3); ctx.stroke(); }
        ctx.globalAlpha = 1;
      });
      w.blockCircle(x, y + 120, 36);
      const bx = x - 120, y2 = y + 40;
      w.addItem({
        x, y2, bx0: bx - 10, bx1: bx + 270, by0: y2 - 190, by1: y2 + 16,
        draw(ctx) {
          w.box(ctx, bx, y2, 240, 60, 52, '#c9d5de', '#aebdc9');
          ctx.fillStyle = '#7fa6c4'; for (let i = 0; i < 8; i++) ctx.fillRect(bx + 12 + i * 28, y2 - 40, 18, 28);
          const cx = x, cy = y2 - 52 - 30;
          ctx.fillStyle = '#b4c3cf'; ctx.beginPath(); ctx.arc(cx, cy + 4, 58, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#d6e0e8'; ctx.beginPath(); ctx.arc(cx - 8, cy - 4, 40, Math.PI, 1.5 * Math.PI + 0.8); ctx.lineTo(cx - 8, cy - 4); ctx.fill();
          ctx.strokeStyle = '#8fa3b3'; ctx.lineWidth = 1;
          for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 22, cy + 4); ctx.lineTo(cx + i * 8, cy - 54); ctx.stroke(); }
          ctx.fillStyle = '#8fa3b3'; ctx.fillRect(cx - 1.5, cy - 78, 3, 24);
        },
      });
      w.blockRect(bx, y2 - 60, 240, 60);
      for (const dx of [-170, -120, 120, 170]) w.addTree(x + dx, y + 80 + (dx > 0 ? 20 : 0), 12, rand);
      for (const dx of [-100, -50, 50, 100]) w.addLamp(x + dx, y + 70, 90);
      w.addBench(x - 70, y + 140); w.addBench(x + 70, y + 140);
      w.addEmissive([bx, y - 130, bx + 240, y + 50], (ctx, env) => { for (let i = 0; i < 8; i++) env.glow(ctx, bx + 21 + i * 28, y2 - 26, 26, [255, 235, 170], 0.55); env.glow(ctx, x, y2 - 90, 70, [180, 210, 255], 0.3); });
    },
  });

  /* ---------------- Gandhinagar gate ---------------- */
  world.defineLandmark({
    id: 'gate', name: 'Gandhinagar Gate', emoji: '🚌', blurb: 'The road north to GIFT City and Adalaj Stepwell. (Coming soon: ride the BRTS.)', soon: true,
    pos: () => ({ x: 3290, y: 150 }),
    excl: 120, spawn: [0, 100], labelDy: -118,
    init(lm, w, rand) {
      const x = lm.x, y = lm.y;
      w.addGround(2, [x - 100, y - 40, x + 100, y + 220], (ctx) => {
        ctx.fillStyle = '#d6cdb8'; ctx.fillRect(x - 80, y - 30, 160, 250);
        ctx.fillStyle = '#c3b8a0'; ctx.fillRect(x - 80, y - 30, 8, 250); ctx.fillRect(x + 72, y - 30, 8, 250);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([16, 14]); ctx.beginPath(); ctx.moveTo(x, y + 220); ctx.lineTo(x, y - 20); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 3; i++) { const cy = y + 70 + i * 40; ctx.beginPath(); ctx.moveTo(x - 20, cy + 14); ctx.lineTo(x, cy); ctx.lineTo(x + 20, cy + 14); ctx.lineTo(x + 20, cy + 22); ctx.lineTo(x, cy + 8); ctx.lineTo(x - 20, cy + 22); ctx.fill(); }
      });
      w.addItem({
        x, y2: y + 12, bx0: x - 100, bx1: x + 100, by0: y - 120, by1: y + 18,
        draw(ctx) {
          for (const px of [-70, 52]) w.box(ctx, x + px, y + 12, 18, 14, 74, '#b79a63', '#d9c9a3');
          ctx.fillStyle = '#2a6f97'; ctx.fillRect(x - 74, y - 100, 148, 30);
          ctx.fillStyle = '#1d557a'; ctx.fillRect(x - 74, y - 72, 148, 4);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillText('GANDHINAGAR  ▲', x, y - 87);
          ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = '#ffe9a8';
          ctx.fillText('GIFT City · Adalaj', x, y - 75);
          ctx.textAlign = 'left';
        },
      });
      w.blockRect(x - 70, y - 2, 18, 14); w.blockRect(x + 52, y - 2, 18, 14);
      w.addLamp(x - 60, y + 40, 90); w.addLamp(x + 60, y + 40, 90);
      w.addEmissive([x - 100, y - 120, x + 100, y + 60], (ctx, env) => env.glow(ctx, x, y - 90, 100, [150, 200, 255], 0.4));
    },
  });

  /* ---------------- sky life: kites + cloud shadows ---------------- */
  world.addSky((ctx, env) => {
    // drifting cloud shadows
    ctx.fillStyle = 'rgba(30,50,70,0.05)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 811 + env.t * (6 + i)) % (world.W + 600)) - 300, cy = (i * 467 + 120) % world.H;
      ctx.beginPath(); ctx.ellipse(cx, cy, 240 + i * 14, 90 + i * 6, 0, 0, 6.3); ctx.fill();
    }
    // kites over the river
    const L = world.lm.find((l) => l.id === 'atal');
    if (!L) return;
    const cols = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];
    for (let i = 0; i < 7; i++) {
      const ax = L.x - 120 + i * 40, ay = L.y + 50 + (i % 3) * 20;
      const kx = ax + Math.cos(env.t * 0.35 + i * 1.3) * 70, ky = ay - 150 - (i % 3) * 30 + Math.sin(env.t * 0.55 + i) * 26;
      ctx.strokeStyle = 'rgba(60,60,60,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + kx) / 2, (ay + ky) / 2 + 30, kx, ky); ctx.stroke();
      ctx.save(); ctx.translate(kx, ky); ctx.rotate(Math.sin(env.t * 0.8 + i) * 0.3);
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 0); ctx.lineTo(0, 17); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 17); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.strokeStyle = cols[(i + 2) % cols.length]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 17);
      for (let k = 1; k < 6; k++) ctx.lineTo(Math.sin(env.t * 3 + k + i) * 4, 17 + k * 5);
      ctx.stroke();
      ctx.restore();
    }
  });
})();
