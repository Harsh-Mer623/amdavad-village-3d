/* Amdavad Village 3D — renderer: third-person camera, sky, fog, day/night, chunked city draw, water, glows.
   Raw WebGL2. World (x, y) maps to 3D (X = x, Z = y); +Y is up. */
(function () {
  'use strict';
  const AV = window.AV, world = AV.world, S = AV.scene, { MB, col } = AV, GLX = AV.glx, M = AV.m4, { clamp, lerp } = AV;

  const cam = { x: 3000, z: 1900, y: 22, yaw: 0, pitch: 0.42, dist: 190, fov: 0.95, min: 70, max: 900 };
  const view = { cw: 800, ch: 600, dpr: 1, w: 800, h: 600 };
  const mats = { proj: new Float32Array(16), view: new Float32Array(16), vp: new Float32Array(16), inv: new Float32Array(16), eye: [0, 0, 0] };
  const render = (AV.render = { cam, view, mats, stats: { drawn: 0, tris: 0 }, lite: false, skip: /nodraw/.test(location.search) });
  let gl, P = {}, dynMB, dynBuf, glowMB, glowBuf, shMB, shBuf, skyVAO, env0 = null;

  /* ---------------- time-of-day palette ---------------- */
  const K = [
    // hour, zenith, horizon, sunCol, skyAmb, gndAmb, fog, night, sunK, cloudLit, cloudDark
    [0, [0.02, 0.03, 0.09], [0.07, 0.09, 0.2], [0.34, 0.4, 0.62], [0.2, 0.24, 0.42], [0.09, 0.1, 0.17], [0.05, 0.07, 0.16], 1, 0.0, [0.2, 0.22, 0.36], [0.08, 0.09, 0.16]],
    [5, [0.02, 0.03, 0.09], [0.07, 0.09, 0.2], [0.34, 0.4, 0.62], [0.2, 0.24, 0.42], [0.09, 0.1, 0.17], [0.05, 0.07, 0.16], 1, 0.0, [0.2, 0.22, 0.36], [0.08, 0.09, 0.16]],
    [6.3, [0.28, 0.36, 0.62], [1.0, 0.62, 0.42], [1.0, 0.7, 0.46], [0.46, 0.42, 0.5], [0.3, 0.25, 0.25], [0.88, 0.62, 0.52], 0.3, 0.52, [1.0, 0.72, 0.55], [0.6, 0.45, 0.5]],
    [8.5, [0.26, 0.5, 0.86], [0.74, 0.86, 0.96], [1.0, 0.95, 0.85], [0.5, 0.57, 0.68], [0.34, 0.32, 0.28], [0.76, 0.84, 0.92], 0, 0.7, [1.0, 1.0, 1.0], [0.7, 0.76, 0.86]],
    [13, [0.22, 0.48, 0.88], [0.7, 0.84, 0.96], [1.0, 0.98, 0.92], [0.5, 0.58, 0.7], [0.35, 0.33, 0.29], [0.74, 0.83, 0.93], 0, 0.72, [1.0, 1.0, 1.0], [0.72, 0.78, 0.88]],
    [16.8, [0.3, 0.45, 0.78], [0.98, 0.82, 0.6], [1.0, 0.8, 0.54], [0.5, 0.48, 0.55], [0.33, 0.28, 0.25], [0.9, 0.74, 0.6], 0.05, 0.7, [1.0, 0.86, 0.7], [0.7, 0.62, 0.66]],
    [18.3, [0.36, 0.3, 0.56], [1.0, 0.55, 0.36], [1.0, 0.56, 0.3], [0.46, 0.38, 0.5], [0.3, 0.22, 0.25], [0.86, 0.5, 0.44], 0.35, 0.62, [1.0, 0.62, 0.5], [0.5, 0.36, 0.5]],
    [19.4, [0.09, 0.1, 0.27], [0.52, 0.3, 0.45], [0.55, 0.34, 0.42], [0.28, 0.28, 0.46], [0.14, 0.13, 0.22], [0.32, 0.2, 0.36], 0.8, 0.25, [0.5, 0.34, 0.5], [0.16, 0.14, 0.28]],
    [20.8, [0.02, 0.03, 0.09], [0.07, 0.09, 0.2], [0.34, 0.4, 0.62], [0.2, 0.24, 0.42], [0.09, 0.1, 0.17], [0.05, 0.07, 0.16], 1, 0.0, [0.2, 0.22, 0.36], [0.08, 0.09, 0.16]],
    [24, [0.02, 0.03, 0.09], [0.07, 0.09, 0.2], [0.34, 0.4, 0.62], [0.2, 0.24, 0.42], [0.09, 0.1, 0.17], [0.05, 0.07, 0.16], 1, 0.0, [0.2, 0.22, 0.36], [0.08, 0.09, 0.16]],
  ];
  function sky(h) {
    let i = 0;
    while (i < K.length - 2 && h > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], t0 = clamp((h - a[0]) / (b[0] - a[0] || 1), 0, 1), t = t0 * t0 * (3 - 2 * t0);
    const mix = (x, y) => (Array.isArray(x) ? x.map((v, k) => lerp(v, y[k], t)) : lerp(x, y, t));
    const o = { zen: mix(a[1], b[1]), hor: mix(a[2], b[2]), sunCol: mix(a[3], b[3]), skyAmb: mix(a[4], b[4]), gndAmb: mix(a[5], b[5]), fog: mix(a[6], b[6]), night: mix(a[7], b[7]), sunK: mix(a[8], b[8]), cLit: mix(a[9], b[9]), cDark: mix(a[10], b[10]) };
    const th = ((h - 6) / 12) * Math.PI;
    let d = h >= 5.5 && h <= 18.8 ? [Math.cos(th), Math.max(Math.sin(th) * 0.95, 0.07), 0.25] : [-0.35, 0.72, -0.4];
    const l = Math.hypot(d[0], d[1], d[2]); o.sun = [d[0] / l, d[1] / l, d[2] / l];
    { const k = o.sunK > 0.05 ? o.sunK : 0.35; o.sunCol = o.sunCol.map((v) => v * k); }
    o.day = 1 - o.night;
    return o;
  }
  render.skyAt = sky;

  /* ---------------- shaders ---------------- */
  const VS = `#version 300 es
  precision highp float;
  in vec3 aPos; in vec3 aNrm; in vec3 aCol; in vec2 aUV; in float aEm;
  uniform mat4 uVP;
  out vec3 vN; out vec3 vCol; out vec3 vW; out vec2 vUV; out float vEm;
  void main(){ vN=aNrm; vCol=aCol; vW=aPos; vUV=aUV; vEm=aEm; gl_Position=uVP*vec4(aPos,1.0); }`;

  const COMMON = `
  precision highp float;
  uniform vec3 uCam, uSunDir, uSunCol, uSkyAmb, uGndAmb, uFog;
  uniform float uFogStart, uFogK, uNight, uTime;
  float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
  float fogF(vec3 w){ float d=max(length(w-uCam)-uFogStart,0.); return clamp(1.-exp(-pow(d*uFogK,2.)),0.,1.); }
  `;
  const FS_MAIN = `#version 300 es
  ${COMMON}
  in vec3 vN; in vec3 vCol; in vec3 vW; in vec2 vUV; in float vEm;
  uniform sampler2D uTex; uniform int uMode;
  out vec4 o;
  void main(){
    float em=max(vEm,0.);
    if(vEm<-0.5){ float dc=length(vW-uCam); if(dc<95. && h21(floor(gl_FragCoord.xy))>(dc-28.)/67.) discard; }
    vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
    vec3 alb=vCol; float mask=0.; float a=1.;
    if(uMode==1||uMode==3){ vec4 t=texture(uTex,vUV); alb*=t.rgb; mask=t.a; }
    if(uMode==4){ vec4 t=texture(uTex,vUV); alb*=t.rgb; a=t.a; }
    if(N.y>0.9 && uMode!=4) alb*=0.93+0.14*vn(vW.xz*0.035)+0.04*vn(vW.xz*0.4);
    float nd=max(dot(N,uSunDir),0.);
    vec3 hemi=mix(uGndAmb,uSkyAmb,N.y*0.5+0.5);
    vec3 c=alb*(hemi+uSunCol*nd);
    if(uMode==1){
      vec2 cell=floor(vUV);
      float lit=step(h21(vec2(cell.x*7.+cell.y*13., em*91.)), 0.5);
      float g=mask*lit*uNight*step(0.005,em);
      c=mix(c, vec3(1.0,0.8,0.48)*(0.85+0.3*h21(cell+em)), g);
    } else if(uMode==0){
      c=mix(c, vCol*1.35+0.08, em*(0.3+0.7*uNight));
    }
    c=c/(1.0+0.16*c)*1.14;
    float f=fogF(vW);
    if(uMode==4){ c=mix(c, uFog*a, f); o=vec4(c,a); }
    else { c=mix(c,uFog,f); o=vec4(c,1.); }
  }`;
  const FS_WATER = `#version 300 es
  ${COMMON}
  in vec3 vN; in vec3 vCol; in vec3 vW; in vec2 vUV; in float vEm;
  uniform float uDay;
  out vec4 o;
  void main(){
    vec3 V=normalize(uCam-vW);
    float w1=vn(vW.xz*0.07+vec2(uTime*0.30,uTime*0.18)), w2=vn(vW.xz*0.19-vec2(uTime*0.25,-uTime*0.37)), w3=vn(vW.xz*0.5+vec2(uTime*0.6,uTime*0.4));
    vec3 n=normalize(vec3((w1-0.5)*0.30+(w2-0.5)*0.22+(w3-0.5)*0.1,1.,(w2-0.5)*0.30+(w1-0.5)*0.22+(w3-0.5)*0.1));
    float fres=pow(1.-max(dot(n,V),0.),3.);
    float edge=smoothstep(0.,0.3,vUV.y)*smoothstep(0.,0.3,1.-vUV.y);
    vec3 base=mix(vec3(0.27,0.60,0.70),vec3(0.10,0.34,0.48),edge);
    base*=0.2+0.8*mix(0.45,1.,uDay);
    vec3 col=mix(base,uFog*0.9+uSkyAmb*0.25,fres*0.65);
    vec3 H=normalize(uSunDir+V); float sp=pow(max(dot(n,H),0.),90.);
    col+=uSunCol*sp*1.3;
    col+=vec3(1.)*smoothstep(0.78,0.9,w3*0.6+w1*0.5)*0.07*uDay;
    col=mix(col,uFog,fogF(vW));
    o=vec4(col,1.);
  }`;
  const FS_SPR = `#version 300 es
  ${COMMON}
  in vec3 vN; in vec3 vCol; in vec3 vW; in vec2 vUV; in float vEm;
  uniform float uK;
  out vec4 o;
  void main(){
    float r=length(vUV*2.-1.); float a=1.-smoothstep(0.,1.,r); a*=a;
    o=vec4(vCol, a*vEm*uK*(1.-fogF(vW)));
  }`;
  const VS_SKY = `#version 300 es
  precision highp float;
  uniform mat4 uInv; out vec3 vRay;
  void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vec4 w=uInv*vec4(p*2.-1.,1.,1.); vRay=w.xyz/w.w; gl_Position=vec4(p*2.-1.,1.,1.); }`;
  const FS_SKY = `#version 300 es
  precision highp float;
  in vec3 vRay; uniform vec3 uCam, uZen, uHor, uSunDir, uSunCol, uCLit, uCDark; uniform float uTime, uNight, uSunK;
  out vec4 o;
  float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
  float fbm(vec2 p){ float a=0.5, s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(7.1,3.7); a*=0.5; } return s; }
  void main(){
    vec3 d=normalize(vRay-uCam); float h=d.y;
    vec3 col=mix(uHor,uZen,pow(clamp(h,0.,1.),0.5));
    if(h<0.) col=mix(uHor,uHor*0.7,clamp(-h*6.,0.,1.));
    float s=max(dot(d,uSunDir),0.);
    col+=uSunCol*(pow(s,500.)*2.5+pow(s,10.)*0.28)*uSunK;
    if(h>0.015){
      vec2 uv=d.xz/(h+0.1)*0.55+vec2(uTime*0.006,uTime*0.002);
      float c=fbm(uv); c=smoothstep(0.46,0.8,c);
      float lit=clamp(0.5+0.8*dot(d,uSunDir),0.,1.);
      vec3 cc=mix(uCDark,uCLit,lit);
      col=mix(col,cc,c*smoothstep(0.015,0.2,h)*0.9);
    }
    if(uNight>0.4&&h>0.){ vec2 q=floor(d.xz/(h+0.2)*90.); float st=step(0.9965,h21(q)); col+=vec3(st)*uNight*smoothstep(0.1,0.4,h)*0.9; }
    o=vec4(col,1.);
  }`;

  /* ---------------- init ---------------- */
  render.init = function (canvas) {
    gl = GLX.init(canvas);
    if (!gl) return false;
    const u = ['uVP', 'uCam', 'uSunDir', 'uSunCol', 'uSkyAmb', 'uGndAmb', 'uFog', 'uFogStart', 'uFogK', 'uNight', 'uTime', 'uTex', 'uMode', 'uDay', 'uK'];
    P.main = GLX.program(gl, VS, FS_MAIN, u);
    P.water = GLX.program(gl, VS, FS_WATER, u);
    P.spr = GLX.program(gl, VS, FS_SPR, u);
    P.sky = GLX.program(gl, VS_SKY, FS_SKY, ['uInv', 'uCam', 'uZen', 'uHor', 'uSunDir', 'uSunCol', 'uCLit', 'uCDark', 'uTime', 'uNight', 'uSunK']);
    dynMB = new MB(); glowMB = new MB(); shMB = new MB();
    dynBuf = GLX.dynBuf(gl); glowBuf = GLX.dynBuf(gl); shBuf = GLX.dynBuf(gl);
    skyVAO = gl.createVertexArray();
    vao = gl.createVertexArray();
    return true;
  };
  let vao;

  render.resize = function (canvas, over) {
    const dpr = Math.min(window.devicePixelRatio || 1, render.lite ? 1 : 1.75);
    const cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
    view.dpr = dpr; view.cw = cw; view.ch = ch; view.w = Math.round(cw * dpr); view.h = Math.round(ch * dpr);
    canvas.width = view.w; canvas.height = view.h;
    if (over) { over.width = view.w; over.height = view.h; }
  };

  /* ---------------- camera helpers ---------------- */
  render.forward = () => [Math.sin(cam.yaw), -Math.cos(cam.yaw)];
  function updateCam() {
    const f = render.forward(), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const e = mats.eye;
    const dd = cam.dist * (render.boomK || 1);
    e[0] = cam.x - f[0] * dd * cp; e[1] = cam.y + dd * sp; e[2] = cam.z - f[1] * dd * cp;
    // keep the eye above the ground
    if (e[1] < 14) e[1] = 14;
    M.lookAt(e, [cam.x, cam.y, cam.z], [0, 1, 0], mats.view);
    M.persp(cam.fov, view.w / view.h, 6, 7000, mats.proj);
    M.mul(mats.proj, mats.view, mats.vp);
    M.inv(mats.vp, mats.inv);
  }
  // screen pixel (css px) -> ground point (world x,y)
  render.toWorld = function (px, py) {
    const nx = (px / view.cw) * 2 - 1, ny = 1 - (py / view.ch) * 2, m = mats.inv;
    const un = (x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; };
    const a = un(nx, ny, -1), b = un(nx, ny, 1);
    let dy = b[1] - a[1];
    if (Math.abs(dy) < 1e-6) return null;
    let t = -a[1] / dy, hx = a[0] + (b[0] - a[0]) * t, hz = a[2] + (b[2] - a[2]) * t;
    const hh = world.heightAt(hx, hz);
    if (hh > 0) { t = (hh - a[1]) / dy; hx = a[0] + (b[0] - a[0]) * t; hz = a[2] + (b[2] - a[2]) * t; }
    if (t < 0) return null;
    return { x: hx, y: hz };
  };
  // world (x, y) + height -> css pixels
  render.toScreen = function (x, y, h) {
    const m = mats.vp, X = x, Y = h || 0, Z = y;
    const w = m[3] * X + m[7] * Y + m[11] * Z + m[15];
    const cx = (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w, cy = (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w;
    return { x: (cx * 0.5 + 0.5) * view.cw, y: (0.5 - cy * 0.5) * view.ch, w, vis: w > 0 && Math.abs(cx) < 1.4 && Math.abs(cy) < 1.4 };
  };

  /* ---------------- drawing ---------------- */
  function setCommon(p, sk, t, R) {
    const u = p.u;
    gl.uniformMatrix4fv(u.uVP, false, mats.vp);
    gl.uniform3fv(u.uCam, mats.eye); gl.uniform3fv(u.uSunDir, sk.sun); gl.uniform3fv(u.uSunCol, sk.sunCol);
    gl.uniform3fv(u.uSkyAmb, sk.skyAmb); gl.uniform3fv(u.uGndAmb, sk.gndAmb); gl.uniform3fv(u.uFog, sk.fog);
    gl.uniform1f(u.uFogStart, 220); gl.uniform1f(u.uFogK, 1.75 / (R - 220));
    gl.uniform1f(u.uNight, sk.night); gl.uniform1f(u.uTime, t);
    if (u.uDay) gl.uniform1f(u.uDay, sk.day);
  }
  const drawVBO = (v) => { GLX.bindMesh(gl, v); gl.drawArrays(gl.TRIANGLES, 0, v.n); render.stats.tris += v.n / 3; };

  const rightUp = [0, 0, 0, 0, 0, 0];
  render.frame = function (env, fillDyn) {
    if (!S.ready) return;
    updateCam();
    const sk = (env.sky = sky(env.hour)), t = env.t;
    if (render.skip) return; // ?nodraw=1 for fast logic tests
    const R = render.lite ? 1000 : clamp(cam.dist * 5.5, 1500, 3000);
    render.stats.drawn = 0; render.stats.tris = 0;
    gl.viewport(0, 0, view.w, view.h);
    gl.clearColor(sk.fog[0], sk.fog[1], sk.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    // sky
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P.sky.p); gl.bindVertexArray(skyVAO);
    const su = P.sky.u;
    gl.uniformMatrix4fv(su.uInv, false, mats.inv); gl.uniform3fv(su.uCam, mats.eye);
    gl.uniform3fv(su.uZen, sk.zen); gl.uniform3fv(su.uHor, sk.hor); gl.uniform3fv(su.uSunDir, sk.sun); gl.uniform3fv(su.uSunCol, sk.sunCol);
    gl.uniform3fv(su.uCLit, sk.cLit); gl.uniform3fv(su.uCDark, sk.cDark);
    gl.uniform1f(su.uTime, t); gl.uniform1f(su.uNight, sk.night); gl.uniform1f(su.uSunK, sk.sunK);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(vao);
    // opaque world
    gl.useProgram(P.main.p); setCommon(P.main, sk, t, R);
    gl.uniform1i(P.main.u.uTex, 0);
    gl.uniform1i(P.main.u.uMode, 0);
    drawVBO(S.baseVBO);
    // visible chunks
    const vis = [];
    const lim = R + 420;
    for (const c of S.chunks.values()) { if (Math.hypot(c.x - cam.x, c.z - cam.z) < lim) vis.push(c); }
    render.stats.drawn = vis.length;
    const modes = [0, 1, 1, 3];
    const texs = [null, S.textures.facMod, S.textures.facOld, S.textures.pave];
    for (let m = 0; m < 4; m++) {
      gl.uniform1i(P.main.u.uMode, modes[m]);
      if (texs[m]) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[m]); }
      for (const c of vis) if (c.vbo[m]) drawVBO(c.vbo[m]);
    }
    // water
    gl.useProgram(P.water.p); setCommon(P.water, sk, t, R);
    drawVBO(S.waterVBO);

    // landmark ground paintings (premultiplied)
    gl.useProgram(P.main.p);
    gl.uniform1i(P.main.u.uMode, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const q of S.texQuads) {
      if (Math.hypot(q.cx - cam.x, q.cz - cam.z) > lim + q.r) continue;
      gl.bindTexture(gl.TEXTURE_2D, q.tex); drawVBO(q.vbo);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // dynamic opaque stuff
    dynMB.reset(); glowMB.reset(); shMB.reset();
    const D = { mb: dynMB, t, night: sk.night, hour: env.hour, cam, sky: sk };
    D.glow = (x, y, z, r, c, a) => addBillboard(glowMB, x, y, z, r, [c[0] / 255, c[1] / 255, c[2] / 255], a);
    D.shadow = (x, z, rx, rz, a, y) => { const yy = y === undefined ? 1.2 : y; shMB.quad([x - rx, yy, z + rz], [x + rx, yy, z + rz], [x + rx, yy, z - rz], [x - rx, yy, z - rz], [0, 0, 0], null, null, null, [0, 0, 1, 1], a); };
    for (const f of S.dyn) f(D);
    if (fillDyn) fillDyn(D);
    // night glows
    if (sk.night > 0.08) {
      const g = sk.night;
      for (const l of S.lamps) { if (Math.abs(l.x - cam.x) > 800 || Math.abs(l.z - cam.z) > 800) continue; addBillboard(glowMB, l.x, l.y, l.z, l.r * 0.9, [1, 0.82, 0.5], 0.7 * g); }
      for (const l of S.glows) { if (Math.abs(l.x - cam.x) > 900 || Math.abs(l.z - cam.z) > 900) continue; addBillboard(glowMB, l.x, l.y, l.z, l.r, [l.c[0] / 255, l.c[1] / 255, l.c[2] / 255], l.a * g * 1.3); }
    }
    if (dynMB.n) {
      GLX.fillDyn(gl, dynBuf, dynMB);
      gl.useProgram(P.main.p); gl.uniform1i(P.main.u.uMode, 0);
      drawVBO(dynBuf);
    }
    // shadows (alpha)
    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.useProgram(P.spr.p); setCommon(P.spr, sk, t, R);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(P.spr.u.uK, 0.55 * (0.25 + 0.75 * sk.day));
    for (const c of vis) if (c.vbo[4]) drawVBO(c.vbo[4]);
    if (shMB.n) { GLX.fillDyn(gl, shBuf, shMB); drawVBO(shBuf); }
    // glows (additive)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniform1f(P.spr.u.uK, 1.0);
    if (glowMB.n) { GLX.fillDyn(gl, glowBuf, glowMB); drawVBO(glowBuf); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  };

  // camera-facing glow quad
  function addBillboard(mb, x, y, z, r, c, a) {
    const m = mats.view, rx = m[0], ry = m[4], rz = m[8], ux = m[1], uy = m[5], uz = m[9];
    mb.quad([x - rx * r - ux * r, y - ry * r - uy * r, z - rz * r - uz * r], [x + rx * r - ux * r, y + ry * r - uy * r, z + rz * r - uz * r],
      [x + rx * r + ux * r, y + ry * r + uy * r, z + rz * r + uz * r], [x - rx * r + ux * r, y - ry * r + uy * r, z - rz * r + uz * r], c, null, null, null, [0, 0, 1, 1], a);
  }
  render.gl = () => gl;
})();
