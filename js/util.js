/* Amdavad Village — small shared helpers. No libraries. */
(function () {
  'use strict';
  const AV = (window.AV = window.AV || {});

  // Seeded RNG (mulberry32) so the city looks the same every load.
  AV.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  AV.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AV.lerp = (a, b, t) => a + (b - a) * t;
  AV.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  AV.pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
  AV.smooth = (t) => t * t * (3 - 2 * t);

  function hex2rgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  AV.hex2rgb = hex2rgb;
  AV.rgb2hex = (r, g, b) =>
    '#' + [r, g, b].map((v) => AV.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  // amt in -1..1: negative darkens, positive lightens.
  AV.shade = function (hex, amt) {
    const [r, g, b] = hex2rgb(hex);
    if (amt < 0) return AV.rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
    return AV.rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  };

  AV.mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Current hour (0-24, fractional) in India Standard Time regardless of the PC's timezone.
  AV.istHour = function () {
    const d = new Date();
    const utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    return (utc + 5.5) % 24;
  };

  // Tiny HTML escaper for chat text (we build DOM with textContent mostly, but be safe).
  AV.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
})();
