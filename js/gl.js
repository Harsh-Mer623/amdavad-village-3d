/* Amdavad Village 3D — tiny WebGL2 toolkit written from scratch (no libraries):
   matrices, a growable mesh builder, shader programs and procedural textures. */
(function () {
  'use strict';
  const AV = window.AV;

  /* ---------------- mat4 (column-major) ---------------- */
  const M = (AV.m4 = {
    ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    persp(fovy, asp, n, f, o) {
      o = o || new Float32Array(16);
      const t = 1 / Math.tan(fovy / 2);
      o.fill(0);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
      return o;
    },
    lookAt(e, c, u, o) {
      o = o || new Float32Array(16);
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
      o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
      o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
      o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
      o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
      o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
      o[15] = 1;
      return o;
    },
    mul(a, b, o) {
      o = o || new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    },
    inv(m, o) {
      o = o || new Float32Array(16);
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7],
        a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
        b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
        b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      det = 1 / (det || 1);
      o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return o;
    },
    // transform helpers for the mesh builder's model matrix
    trs(tx, ty, tz, ry, sx, sy, sz, o) {
      o = o || new Float32Array(16);
      const c = Math.cos(ry), s = Math.sin(ry);
      o[0] = c * sx; o[1] = 0; o[2] = -s * sx; o[3] = 0;
      o[4] = 0; o[5] = sy; o[6] = 0; o[7] = 0;
      o[8] = s * sz; o[9] = 0; o[10] = c * sz; o[11] = 0;
      o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
      return o;
    },
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    trans(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
    scale(x, y, z) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
  });

  /* ---------------- colours ---------------- */
  const hexCache = {};
  const col = (AV.col = function (c) {
    if (Array.isArray(c) || c instanceof Float32Array) return c;
    let r = hexCache[c];
    if (!r) { const n = parseInt(c.slice(1), 16); r = hexCache[c] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
    return r;
  });
  const mulC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  AV.mulC = mulC;
  AV.mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  /* ---------------- mesh builder ----------------
     vertex = pos3 nrm3 col3 uv2 em1  (12 floats). An optional model matrix `m` is applied to everything pushed. */
  const STRIDE = 12;
  function MB() { this.d = new Float32Array(1 << 14); this.n = 0; this.m = null; this.nm = null; }
  AV.MB = MB;
  MB.STRIDE = STRIDE;
  MB.prototype.setM = function (m) { this.m = m; };
  MB.prototype.reset = function () { this.n = 0; this.m = null; };
  MB.prototype._grow = function () { const nd = new Float32Array(this.d.length * 2); nd.set(this.d); this.d = nd; };
  MB.prototype.vert = function (x, y, z, nx, ny, nz, c, u, v, em) {
    if ((this.n + 1) * STRIDE > this.d.length) this._grow();
    const m = this.m, d = this.d, o = this.n * STRIDE;
    if (m) {
      const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
      const NX = m[0] * nx + m[4] * ny + m[8] * nz, NY = m[1] * nx + m[5] * ny + m[9] * nz, NZ = m[2] * nx + m[6] * ny + m[10] * nz;
      const l = Math.hypot(NX, NY, NZ) || 1;
      x = X; y = Y; z = Z; nx = NX / l; ny = NY / l; nz = NZ / l;
    }
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz;
    d[o + 6] = c[0]; d[o + 7] = c[1]; d[o + 8] = c[2]; d[o + 9] = u; d[o + 10] = v; d[o + 11] = em || 0;
    this.n++;
  };
  // triangle with computed flat normal (CCW = front)
  MB.prototype.tri = function (a, b, c, ca, cb, cc, ua, ub, uc, em) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    ca = ca || [1, 1, 1]; cb = cb || ca; cc = cc || ca;
    ua = ua || [0, 0]; ub = ub || [1, 0]; uc = uc || [0, 1];
    this.vert(a[0], a[1], a[2], nx, ny, nz, ca, ua[0], ua[1], em);
    this.vert(b[0], b[1], b[2], nx, ny, nz, cb, ub[0], ub[1], em);
    this.vert(c[0], c[1], c[2], nx, ny, nz, cc, uc[0], uc[1], em);
  };
  // quad p0 p1 p2 p3 (CCW from the front). uv: [u0,v0,u1,v1] for p0=(u0,v0) p1=(u1,v0) p2=(u1,v1) p3=(u0,v1)
  MB.prototype.quad = function (p0, p1, p2, p3, c0, c1, c2, c3, uv, em) {
    c0 = c0 || [1, 1, 1]; c1 = c1 || c0; c2 = c2 || c0; c3 = c3 || c0;
    uv = uv || [0, 0, 1, 1];
    const a = [uv[0], uv[1]], b = [uv[2], uv[1]], c = [uv[2], uv[3]], d = [uv[0], uv[3]];
    this.tri(p0, p1, p2, c0, c1, c2, a, b, c, em);
    this.tri(p0, p2, p3, c0, c2, c3, a, c, d, em);
  };
  // double-sided quad
  MB.prototype.quad2 = function (p0, p1, p2, p3, c0, c1, c2, c3, uv, em) {
    this.quad(p0, p1, p2, p3, c0, c1, c2, c3, uv, em);
    this.quad(p3, p2, p1, p0, c3, c2, c1, c0, uv, em);
  };
  // Axis-aligned (then model-matrix transformed) box. o: {fac:{bx,fh,em}, top:colour, bot:false, ao:0.82}
  MB.prototype.box = function (cx, y0, cz, sx, sy, sz, c, o) {
    o = o || {};
    c = col(c);
    const hx = sx / 2, hz = sz / 2, y1 = y0 + sy;
    const top = o.top ? col(o.top) : mulC(c, 1.08), cb = mulC(c, o.ao || 0.84);
    const x0 = cx - hx, x1 = cx + hx, z0 = cz - hz, z1 = cz + hz;
    const fac = o.fac, bx = fac ? fac.bx : 1, fh = fac ? fac.fh : 1, em = fac ? fac.em : o.em || 0;
    const uw = fac ? sx / bx : 1, ud = fac ? sz / bx : 1, vv = fac ? sy / fh : 1;
    const ox = fac ? (fac.ox || 0) : 0;
    // +Z face
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cb, cb, c, c, [ox, 0, ox + uw, vv], em);
    // -Z face
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cb, cb, c, c, [ox, 0, ox + uw, vv], em);
    // +X face
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cb, cb, c, c, [ox, 0, ox + ud, vv], em);
    // -X face
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cb, cb, c, c, [ox, 0, ox + ud, vv], em);
    // top
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, top, top, top, fac ? [0.03, 0.03, 0.04, 0.04] : [0, 0, 1, 1], o.topEm || 0);
    if (o.bot) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], cb, cb, cb, cb, [0, 0, 1, 1]);
  };
  // frustum/cylinder (r0 bottom, r1 top)
  MB.prototype.cyl = function (cx, y0, cz, r0, r1, h, seg, c, o) {
    o = o || {};
    c = col(c);
    const cb = mulC(c, o.ao || 0.86), top = o.top ? col(o.top) : mulC(c, 1.08), em = o.em || 0;
    const y1 = y0 + h;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0 = [cx + c0 * r0, y0, cz + s0 * r0], p1 = [cx + c1 * r0, y0, cz + s1 * r0];
      const p2 = [cx + c1 * r1, y1, cz + s1 * r1], p3 = [cx + c0 * r1, y1, cz + s0 * r1];
      // outward-facing (CCW from outside): p1,p0,p3,p2 order
      this.quad(p1, p0, p3, p2, cb, cb, c, c, [i / seg, 0, (i + 1) / seg, 1], em);
      if (o.cap !== false && r1 > 0.01) this.tri([cx, y1, cz], [cx + c1 * r1, y1, cz + s1 * r1], [cx + c0 * r1, y1, cz + s0 * r1], top, top, top);
    }
  };
  // flat disc facing up
  MB.prototype.disc = function (cx, y, cz, r, seg, c, c2) {
    c = col(c); c2 = c2 ? col(c2) : c;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832;
      this.tri([cx, y, cz], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], c, c2, c2);
    }
  };
  // flat ring facing up
  MB.prototype.ring = function (cx, y, cz, r0, r1, seg, c) {
    c = col(c);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.quad([cx + c0 * r0, y, cz + s0 * r0], [cx + c1 * r0, y, cz + s1 * r0], [cx + c1 * r1, y, cz + s1 * r1], [cx + c0 * r1, y, cz + s0 * r1], c);
    }
  };
  // low-poly sphere (icosphere), flat shaded, optional jitter for blobby trees
  const ICO = (function () {
    const t = (1 + Math.sqrt(5)) / 2;
    const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .map((p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; });
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const sub = (verts, faces) => {
      const cache = {}, nv = verts.slice(), nf = [];
      const mid = (a, b) => {
        const k = a < b ? a + '_' + b : b + '_' + a;
        if (cache[k] !== undefined) return cache[k];
        const p = [(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2];
        const l = Math.hypot(p[0], p[1], p[2]);
        nv.push([p[0] / l, p[1] / l, p[2] / l]); return (cache[k] = nv.length - 1);
      };
      for (const [a, b, c] of faces) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
      return [nv, nf];
    };
    const [v1, f1] = sub(v, f);
    return { 0: [v, f], 1: [v1, f1] };
  })();
  MB.prototype.ico = function (cx, cy, cz, rx, ry, rz, c, detail, o) {
    o = o || {};
    c = col(c);
    const [vs, fs] = ICO[detail || 0];
    const jit = o.jit || 0, seed = o.seed || 0;
    const P = vs.map((p, i) => {
      const k = 1 + jit * (Math.sin(i * 12.9898 + seed * 78.233) * 0.5);
      return [cx + p[0] * rx * k, cy + p[1] * ry * k, cz + p[2] * rz * k];
    });
    for (const f of fs) {
      const a = P[f[0]], b = P[f[1]], d = P[f[2]];
      // shade by height for a hint of AO
      const sh = (p) => mulC(c, 0.8 + 0.3 * ((p[1] - cy) / ry * 0.5 + 0.5));
      this.tri(a, b, d, sh(a), sh(b), sh(d), null, null, null, o.em || 0);
    }
  };
  // cone / pyramid on circle
  MB.prototype.cone = function (cx, y0, cz, r, h, seg, c, o) { this.cyl(cx, y0, cz, r, 0.001, h, seg, c, Object.assign({ cap: false }, o)); };
  // ribbon along polyline pts[{x,y}] between offsets oa..ob (normal offsets), flat at height y. uv.x = along/uvs, uv.y = across 0..1
  MB.prototype.ribbon = function (pts, oa, ob, y, c, uvs, c2) {
    c = col(c); c2 = c2 ? col(c2) : c;
    let acc = 0;
    const cut = pts.length;
    for (let i = 0; i < cut - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const nrm = (j) => {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(cut - 1, j + 1)];
        let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        return [-ty, tx];
      };
      const n0 = nrm(i), n1 = nrm(i + 1), seg = Math.hypot(p1.x - p0.x, p1.y - p0.y), u0 = acc / (uvs || 1), u1 = (acc + seg) / (uvs || 1);
      acc += seg;
      const a = [p0.x + n0[0] * oa, y, p0.y + n0[1] * oa], b = [p0.x + n0[0] * ob, y, p0.y + n0[1] * ob];
      const cc = [p1.x + n1[0] * ob, y, p1.y + n1[1] * ob], d = [p1.x + n1[0] * oa, y, p1.y + n1[1] * oa];
      // keep the normal pointing up whichever side is 'outer'
      if (ob > oa) {
        this.tri(a, cc, d, c, c2, c, [u0, 0], [u1, 1], [u1, 0]);
        this.tri(a, b, cc, c, c2, c2, [u0, 0], [u0, 1], [u1, 1]);
      } else {
        this.tri(a, d, cc, c, c, c2, [u0, 0], [u1, 0], [u1, 1]);
        this.tri(a, cc, b, c, c2, c2, [u0, 0], [u1, 1], [u0, 1]);
      }
    }
  };
  MB.prototype.upload = function (gl) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, this.d.subarray(0, this.n * STRIDE), gl.STATIC_DRAW);
    return { buf: b, n: this.n };
  };

  /* ---------------- GL setup ---------------- */
  const GLX = (AV.glx = {});
  GLX.init = function (canvas) {
    const gl = canvas.getContext('webgl2', { antialias: !/lite/.test(location.search), alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    GLX.gl = gl;
    return gl;
  };
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => i + 1 + ' ' + l).join('\n'));
    return s;
  }
  GLX.program = function (gl, vs, fs, uniforms) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNrm'); gl.bindAttribLocation(p, 2, 'aCol'); gl.bindAttribLocation(p, 3, 'aUV'); gl.bindAttribLocation(p, 4, 'aEm');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {};
    for (const n of uniforms) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  };
  GLX.bindMesh = function (gl, vbo) {
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo.buf);
    const S = STRIDE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, S, 36);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, S, 44);
  };
  // dynamic buffer that is refilled every frame
  GLX.dynBuf = function (gl) {
    const b = { buf: gl.createBuffer(), cap: 0, n: 0 };
    return b;
  };
  GLX.fillDyn = function (gl, b, mb) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
    const need = mb.n * STRIDE * 4;
    if (need > b.cap) { b.cap = Math.max(need * 1.5, 1 << 16) | 0; gl.bufferData(gl.ARRAY_BUFFER, b.cap, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mb.d.subarray(0, mb.n * STRIDE));
    b.n = mb.n;
  };
  GLX.texFromPixels = function (gl, w, h, px, repeat) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  };
  // premultiplied canvas texture (landmark ground paintings)
  GLX.texFromCanvas = function (gl, cv) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  };

  /* ---------------- procedural texture painting on raw RGBA arrays ---------------- */
  GLX.Paint = function (w, h) {
    this.w = w; this.h = h; this.px = new Uint8Array(w * h * 4);
  };
  GLX.Paint.prototype.fill = function (r, g, b, a) { for (let i = 0; i < this.px.length; i += 4) { this.px[i] = r; this.px[i + 1] = g; this.px[i + 2] = b; this.px[i + 3] = a; } };
  GLX.Paint.prototype.rect = function (x0, y0, x1, y1, r, g, b, a) {
    for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, y1 | 0); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(this.w, x1 | 0); x++) {
      const i = (y * this.w + x) * 4; this.px[i] = r; this.px[i + 1] = g; this.px[i + 2] = b; this.px[i + 3] = a;
    }
  };
  GLX.Paint.prototype.noise = function (amp, seed) {
    const rnd = AV.rng(seed || 1);
    for (let i = 0; i < this.px.length; i += 4) { const n = (rnd() - 0.5) * amp; this.px[i] = Math.max(0, Math.min(255, this.px[i] + n)); this.px[i + 1] = Math.max(0, Math.min(255, this.px[i + 1] + n)); this.px[i + 2] = Math.max(0, Math.min(255, this.px[i + 2] + n)); }
  };
})();
