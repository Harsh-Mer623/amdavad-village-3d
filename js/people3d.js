/* Amdavad Village 3D — blocky humanoid avatars built from boxes and low-poly spheres every frame.
   Uses the same look object as the 2D portraits: {skin, outfit, hair, style}. */
(function () {
  'use strict';
  const AV = window.AV, M = AV.m4, col = AV.col, mulC = AV.mulC, A = AV.avatar;
  const T = M.trans, RY = M.rotY, RX = M.rotX, RZ = M.rotZ, mul = M.mul;
  const PANTS = ['#33415c', '#3d3a4a', '#4a4036', '#2f4a4f', '#51423a'];

  function draw(D, e) {
    const look = e.look || { skin: 1, outfit: 0, hair: 0, style: 'short' };
    const mb = D.mb, t = D.t;
    const skin = col(A.SKINS[look.skin] || A.SKINS[1]);
    const outfit = col(A.OUTFITS[look.outfit] || A.OUTFITS[0]);
    const hair = col(A.HAIRS[look.hair] || A.HAIRS[0]);
    const pants = col(PANTS[(look.outfit + look.hair) % PANTS.length]);
    const ghost = !!e.ghost, mixG = (c) => (ghost ? [c[0] * 0.5 + 0.45, c[1] * 0.5 + 0.5, c[2] * 0.5 + 0.55] : c);
    const sk = mixG(skin), of = mixG(outfit), ha = mixG(hair), pa = mixG(pants), shoe = mixG(col('#2b2b2b'));
    const ph = (e.phase || 0) * 0.2, mv = e.moving ? 1 : 0;
    const sw = Math.sin(ph) * 0.8 * mv;
    let jump = 0;
    if (e.jumpT !== undefined) { const k = (D.t - e.jumpT) / 0.6; if (k >= 0 && k <= 1) jump = Math.sin(k * Math.PI) * 22; }
    const bob = (mv ? Math.abs(Math.sin(ph)) * 1.5 : Math.sin(t * 2 + (e.seed || 0)) * 0.25) + jump;
    const gy = e.gy || 0;
    const base = mul(T(e.x, gy + bob, e.y), RY(e.face || 0));
    const leanZ = mv ? 0.08 : 0;

    // legs
    for (const s of [-1, 1]) {
      mb.setM(mul(base, mul(T(s * 2.9, 16, 0), RX(s * sw))));
      mb.box(0, -16, 0, 4.4, 16, 4.6, pa, { ao: 0.9 });
      mb.box(0, -16, 0.9, 4.8, 3.4, 6.4, shoe);
    }
    // torso (slightly leaning)
    mb.setM(mul(base, mul(T(0, 16, 0), RX(leanZ))));
    mb.box(0, 0, 0, 11.6, 14.2, 6.8, of, { ao: 0.82 });
    mb.box(0, 0, 0, 11.9, 3.2, 7.1, pa);
    if (look.outfit % 3 === 1) mb.box(0, 8, 3.45, 3, 6, 0.3, mulC(of, 1.35)); // kurta placket
    // arms
    const waveA = e.waveT !== undefined && D.t - e.waveT < 1.8 ? 1 : 0;
    for (const s of [-1, 1]) {
      let ang = -s * sw * 1.05, zr = s * 0.06;
      if (waveA && s === 1) { ang = -2.5 + Math.sin(D.t * 11) * 0.28; zr = 0.2; }
      mb.setM(mul(base, mul(T(s * 7.2, 29.6, 0), mul(RZ(zr), RX(ang)))));
      mb.box(0, -6.5, 0, 3.4, 6.6, 3.8, of);
      mb.box(0, -13, 0, 3.2, 6.6, 3.6, sk);
    }
    // head
    mb.setM(mul(base, mul(T(0, 35.8, 0.4), RX(leanZ * 0.5))));
    mb.ico(0, 0, 0, 6.1, 6.2, 5.9, sk, 1);
    mb.box(-2.4, 0.6, 5.35, 1.3, 1.5, 0.5, mixG(col('#1d1612')));
    mb.box(2.4, 0.6, 5.35, 1.3, 1.5, 0.5, mixG(col('#1d1612')));
    mb.box(0, -2.6, 5.5, 3, 0.6, 0.4, mixG(col('#a04a3a')));
    switch (look.style) {
      case 'long':
        mb.ico(0, 1.8, -0.4, 6.7, 5.6, 6.5, ha, 1); mb.box(0, -9.6, -3.6, 9.4, 13, 3.2, ha);
        break;
      case 'bun':
        mb.ico(0, 1.8, -0.4, 6.5, 5.3, 6.3, ha, 1); mb.ico(0, 7.6, -1.5, 2.8, 2.8, 2.8, ha, 0);
        break;
      case 'topi':
        mb.ico(0, 2, -0.4, 6.4, 5, 6.2, ha, 1); mb.box(0, 5.2, 0, 9.4, 3.4, 11.4, mixG(col('#f6f3ea')));
        break;
      case 'pagdi':
        mb.ico(0, 3.4, -0.2, 7.5, 5.8, 7.4, mixG(col('#f4a261')), 1); mb.box(0, 2.2, 0, 14.4, 1.4, 14, mixG(col('#e4572e')), { ao: 1 });
        break;
      case 'cap':
        mb.ico(0, 2.6, -0.3, 6.5, 4.4, 6.3, of, 1); mb.box(0, 2.4, 6.6, 8.4, 1, 5, mulC(of, 0.8));
        break;
      default:
        mb.ico(0, 2, -0.4, 6.4, 5.2, 6.2, ha, 1);
    }
    mb.setM(null);
    if (!ghost) D.shadow(e.x, e.y, 9.5, 6.2, 0.5, gy + 1.2);
  }
  AV.people3d = { draw };
})();
