/* Amdavad Village 3D — boot order: world -> renderer -> places -> 3D scene -> simulated people. */
(function () {
  'use strict';
  const AV = window.AV;
  if (!AV.game.init()) return;
  AV.places.init();
  AV.scene.build(AV.render.gl());
  AV.net.init();
  AV.game.run();
})();
