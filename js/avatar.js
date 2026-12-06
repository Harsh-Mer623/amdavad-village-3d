/* Amdavad Village — avatars drawn in code (no image files). Chibi top-down 3/4 walkers. */
(function () {
  'use strict';
  const AV = window.AV;

  const SKINS = ['#f7d5b5', '#eab98f', '#d39a6b', '#b57849', '#8d5a35', '#6b4026'];
  const OUTFITS = ['#e4572e', '#2a9d8f', '#f4a261', '#3a86ff', '#8338ec', '#ef476f', '#06d6a0', '#ffbe0b'];
  const HAIRS = ['#1f1a17', '#3b2a20', '#6a4a30', '#a0522d', '#b9b9b9'];
  const STYLES = [
    { id: 'short', label: 'Short' }, { id: 'long', label: 'Long' }, { id: 'bun', label: 'Bun' },
    { id: 'topi', label: 'Gandhi topi' }, { id: 'pagdi', label: 'Pagdi' }, { id: 'cap', label: 'Cap' },
  ];
  const DIRS = ['down', 'left', 'right', 'up'];

  function randomLook(r) {
    r = r || Math.random;
    return { skin: Math.floor(r() * SKINS.length), outfit: Math.floor(r() * OUTFITS.length), hair: Math.floor(r() * HAIRS.length), style: STYLES[Math.floor(r() * STYLES.length)].id };
  }

  /* Draw with feet at (x,y). phase = walk cycle radians, moving = bool, dir = 'down'|'left'|'right'|'up'. */
  function drawAvatar(ctx, look, x, y, o) {
    o = o || {};
    const dir = o.dir || 'down', moving = !!o.moving, phase = o.phase || 0, s = o.scale || 1;
    const skin = SKINS[look.skin] || SKINS[1], outfit = OUTFITS[look.outfit] || OUTFITS[0], hair = HAIRS[look.hair] || HAIRS[0];
    const ls = moving ? Math.sin(phase) : 0;
    const bob = moving ? Math.abs(Math.sin(phase)) * 1.6 : Math.sin((o.t || 0) * 2.2) * 0.35;
    const side = dir === 'left' || dir === 'right';
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    // shadow
    ctx.fillStyle = o.ghost ? 'rgba(0,0,0,0.12)' : 'rgba(25,20,15,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 0.5, 9.5, 3.8, 0, 0, 6.3); ctx.fill();

    // legs
    ctx.fillStyle = '#33415c';
    const lx = side ? -3 + ls * 1.4 : -4.4, rx = side ? 0.2 - ls * 1.4 : 0.6;
    ctx.fillRect(lx, -9, 3.8, 9 + ls * 0.9);
    ctx.fillRect(rx, -9, 3.8, 9 - ls * 0.9);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(lx, -1.6 + ls * 0.9, 3.8, 1.8);
    ctx.fillRect(rx, -1.6 - ls * 0.9, 3.8, 1.8);

    const by = -bob;
    // back arm (for left/right) / both arms
    ctx.fillStyle = skin;
    const aSw = moving ? ls * 2.2 : 0;
    if (!side) {
      ctx.fillStyle = outfit; ctx.fillRect(-9.5, -19 + by + aSw, 3.6, 8); ctx.fillRect(5.9, -19 + by - aSw, 3.6, 8);
      ctx.fillStyle = skin; ctx.fillRect(-9.5, -11.5 + by + aSw, 3.6, 2.6); ctx.fillRect(5.9, -11.5 + by - aSw, 3.6, 2.6);
    }
    // torso
    ctx.fillStyle = outfit;
    rr(ctx, -6.8, -21 + by, 13.6, 13.4, 3.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(-6.8, -11 + by, 13.6, 3.4);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-5, -20 + by, 3, 6);
    if (side) {
      const ax = dir === 'left' ? -2.2 : -1.4;
      ctx.fillStyle = outfit; ctx.fillRect(ax, -19 + by - aSw * 0.4, 3.6, 8);
      ctx.fillStyle = skin; ctx.fillRect(ax, -11.5 + by - aSw * 0.4, 3.6, 2.6);
    }

    // head
    const hy = -28.2 + by;
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, hy, 6.6, 0, 6.3); ctx.fill();
    const st = look.style;
    const hairCap = (full) => {
      ctx.fillStyle = hair; ctx.beginPath();
      if (full) ctx.arc(0, hy, 7, 0, 6.3); else ctx.arc(0, hy - 0.4, 7, Math.PI * 0.98, Math.PI * 2.02);
      ctx.fill();
    };
    if (st === 'short') { hairCap(dir === 'up'); }
    else if (st === 'long') {
      hairCap(dir === 'up');
      ctx.fillStyle = hair;
      if (dir === 'up') ctx.fillRect(-7, hy - 1, 14, 14);
      else if (side) ctx.fillRect(dir === 'left' ? 1.5 : -7, hy - 2, 5.5, 13);
      else { ctx.fillRect(-7, hy - 2, 3.4, 13); ctx.fillRect(3.6, hy - 2, 3.4, 13); }
    } else if (st === 'bun') {
      hairCap(dir === 'up');
      ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(side ? (dir === 'left' ? 4 : -4) : 0, hy - 8, 3.6, 0, 6.3); ctx.fill();
    } else if (st === 'topi') {
      hairCap(dir === 'up');
      ctx.fillStyle = '#f6f3e8'; ctx.beginPath(); ctx.moveTo(-6.8, hy - 3.5); ctx.quadraticCurveTo(0, hy - 13, 6.8, hy - 3.5); ctx.lineTo(6.8, hy - 1.8); ctx.lineTo(-6.8, hy - 1.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-6.8, hy - 2.4, 13.6, 0.9);
    } else if (st === 'pagdi') {
      const pc = ['#e4572e', '#ffb703', '#d1495b', '#2a9d8f'][look.outfit % 4];
      ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, hy, 6.9, 0, 6.3); ctx.fill();
      ctx.fillStyle = skin; if (dir !== 'up') { ctx.beginPath(); ctx.ellipse(0, hy + 2.6, 5.2, 4.1, 0, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = pc; ctx.beginPath(); ctx.ellipse(0, hy - 3.6, 8.4, 5.6, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(0, hy - 3.6, 6.4, 3.4, 0, 0.1, 2.9); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, hy - 4.4, 4, 2, 0, 0, 6.3); ctx.stroke();
      ctx.fillStyle = shadeHex(pc, -0.2); ctx.beginPath(); ctx.arc(side ? (dir === 'left' ? 6 : -6) : 6, hy - 1, 2.4, 0, 6.3); ctx.fill();
    } else if (st === 'cap') {
      hairCap(dir === 'up');
      const cc = ['#3a86ff', '#e4572e', '#222', '#06d6a0'][look.outfit % 4];
      ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(0, hy - 1, 7.1, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
      if (dir === 'down') ctx.fillRect(-6.2, hy - 2, 12.4, 2.6);
      else if (side) ctx.fillRect(dir === 'left' ? -11 : 3, hy - 2.4, 8, 2.6);
    }

    // face
    if (dir !== 'up') {
      ctx.fillStyle = '#2b2118';
      const ey = hy + 0.8;
      if (dir === 'down') { ctx.beginPath(); ctx.arc(-2.5, ey, 0.95, 0, 6.3); ctx.arc(2.5, ey, 0.95, 0, 6.3); ctx.fill(); }
      else { const fx = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.arc(fx * 4.1, ey, 0.95, 0, 6.3); ctx.arc(fx * 1.3, ey, 0.95, 0, 6.3); ctx.fill(); }
      ctx.strokeStyle = 'rgba(60,30,20,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath();
      if (dir === 'down') ctx.arc(0, hy + 2.9, 1.6, 0.15 * Math.PI, 0.85 * Math.PI); else ctx.arc((dir === 'left' ? -2.6 : 2.6), hy + 2.9, 1.2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,110,110,0.22)';
      if (dir === 'down') { ctx.beginPath(); ctx.arc(-4.2, hy + 2.4, 1.3, 0, 6.3); ctx.arc(4.2, hy + 2.4, 1.3, 0, 6.3); ctx.fill(); }
    }
    ctx.restore();
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shadeHex(h, a) { return AV.shade(h, a); }

  AV.avatar = { SKINS, OUTFITS, HAIRS, STYLES, DIRS, randomLook, draw: drawAvatar };
})();
