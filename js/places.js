/* Amdavad Village — SAMPLE chai/cafe spots (demo data, NOT real businesses).
   In the real-map version these come from Google Places (searchNearby around the midpoint of two people).
   Shape is kept compatible: {id, name, kind, vibe, x, y, lat, lon}. */
(function () {
  'use strict';
  const AV = window.AV, world = AV.world;

  const SPEC = [
    ['riverfront', 'Riverfront Chai Tapri', 'tapri', 'river breeze', [-30, -40]],
    ['riverfront', 'Sunset Deck Café', 'cafe', 'sunset views', [30, 70]],
    ['atal', 'Kite Corner Chai', 'tapri', 'bridge views', [-100, -34]],
    ['lawgarden', 'Khau Gali Chai Stall', 'tapri', 'evening buzz', [-120, 60]],
    ['lawgarden', 'Garden Gate Café', 'cafe', 'AC seating', [70, 70]],
    ['manek', 'Old City Chai Adda', 'tapri', 'heritage lanes', [0, 0]],
    ['manek', 'Jalebi & Chai Corner', 'snacks', 'fresh & hot', [20, 90]],
    ['sidi', 'Jali View Café', 'cafe', 'quiet corner', [-70, 40]],
    ['kankaria', 'Lakeside Chai Point', 'tapri', 'lake view', [90, 0]],
    ['kankaria', 'Ferris View Café', 'cafe', 'wheel views', [-90, 20]],
    ['vastrapur', 'Lakeview Tapri', 'tapri', 'duck watching', [60, 6]],
    ['ashram', 'Courtyard Café', 'cafe', 'peaceful', [30, 50]],
    ['science', 'Dome Café', 'cafe', 'under the dome', [60, 90]],
  ];
  const UMB = ['#e4572e', '#2a9d8f', '#f4a261', '#7b2cbf', '#d1495b', '#3a86ff'];

  const places = (AV.places = { spots: [], byId: new Map() });

  places.init = function () {
    SPEC.forEach((s, i) => {
      const lm = world.lm.find((l) => l.id === s[0]);
      if (!lm) return;
      let x = lm.sp.x + s[4][0], y = lm.sp.y + s[4][1];
      if (!world.canStand(x, y, 12)) { const p = world.nearestWalkable(x, y); x = p.x; y = p.y; }
      const ll = world.unproject(x, y);
      const sp = { id: 'spot' + i, name: s[1], kind: s[2], vibe: s[3], lmId: lm.id, lmName: lm.name, x, y, lat: ll.lat, lon: ll.lon, sample: true, color: UMB[i % UMB.length] };
      places.spots.push(sp);
      places.byId.set(sp.id, sp);
      world.addItem({
        x, y2: y + 10, bx0: x - 34, bx1: x + 34, by0: y - 72, by1: y + 18, small: false,
        draw(ctx, _it, env) {
          ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 8, 24, 8, 0, 0, 6.3); ctx.fill();
          // stools
          ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 24, y - 2, 8, 10); ctx.fillRect(x + 16, y - 2, 8, 10);
          // table
          ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(x, y, 13, 6, 0, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#c9bb98'; ctx.fillRect(x - 1.5, y, 3, 10);
          // cups
          ctx.fillStyle = '#fff'; ctx.fillRect(x - 6, y - 5, 4, 4); ctx.fillRect(x + 3, y - 5, 4, 4);
          // umbrella pole + canopy
          ctx.fillStyle = '#8d8d8d'; ctx.fillRect(x - 1, y - 52, 2, 52);
          ctx.fillStyle = sp.color; ctx.beginPath(); ctx.moveTo(x - 30, y - 42); ctx.quadraticCurveTo(x, y - 76, x + 30, y - 42); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(x, y - 62); ctx.lineTo(x + k * 14, y - 44); ctx.lineTo(x + k * 4, y - 44); ctx.closePath(); ctx.fill(); }
          if (env.zoom > 0.55) { ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('☕', x, y - 49); ctx.textAlign = 'left'; }
        },
      });
      world.addEmissive([x - 40, y - 80, x + 40, y + 20], (ctx, env) => env.glow(ctx, x, y - 40, 42, [255, 200, 120], 0.45));
    });
    world.items.sort((a, b) => a.y2 - b.y2);
  };

  // nearest spots to the midpoint of two points, best total walking distance first
  places.suggest = function (a, b, n) {
    n = n || 3;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    return places.spots
      .map((s) => ({ s, score: Math.hypot(s.x - mx, s.y - my) * 0.6 + (Math.hypot(s.x - a.x, s.y - a.y) + Math.hypot(s.x - b.x, s.y - b.y)) * 0.4 }))
      .sort((p, q) => p.score - q.score).slice(0, n).map((o) => o.s);
  };
  // approximate: 1 world unit ~ 2.86 m, walking ~ 1.4 m/s
  places.walkMin = (x0, y0, x1, y1) => Math.max(1, Math.round((Math.hypot(x1 - x0, y1 - y0) * 2.86) / 1.4 / 60));
  places.metres = (d) => Math.round(d * 2.86);
  places.mapsUrl = (spot) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('cafe near ' + spot.lmName + ' Ahmedabad');
})();
