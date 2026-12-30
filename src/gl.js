/* ------------------------------------------------------------- renderer
 * One full-screen triangle; the fragment shader ray-casts a unit sphere, so the globe stays perfectly
 * round at any zoom and needs no mesh. Used for the Earth and the Moon. */
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uCen; uniform float uFoc, uTexW, uNight, uAur, uGrid, uHasNight, uHasAur, uKind, uShine, uHasDet, uHasDetN, uAmb, uHasToday, uHasDetT, uHasToday2, uHasIR, uHasTmp;
uniform vec4 uDet;
uniform float uShp, uLump, uSeed; uniform vec3 uC1, uA1, uC2, uA2;       // a small body's shape: two ellipsoids (centre, semi-axes) and bumps
uniform vec3 uCam, uR, uU, uF, uSun;
uniform sampler2D tDay, tNight, tAur, tDet, tDetN, tToday, tDetT, tToday2, tIR, tTmp;
out vec4 o;
const float PI = 3.14159265;
float sdE(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-6); }
float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float sdB(vec3 p) {                                                         // the body: two lobes melted together, smooth bumps on top
  float d = smin(sdE(p - uC1, uA1), sdE(p - uC2, uA2), .14);
  return d + uLump * (sin(dot(p, vec3(5.3, 2.1, -3.7)) + uSeed) * .5 + sin(dot(p, vec3(-2.9, 6.1, 4.3)) + 2. * uSeed) * .3
    + sin(dot(p, vec3(9.7, -7.3, 6.9)) + 3.1 + uSeed) * .15 + sin(dot(p, vec3(-13.1, 11.7, -10.3)) + 1.7) * .08);
}
vec3 nB(vec3 p) { const vec2 e = vec2(1., -1.) * 1.5e-3; return normalize(e.xyy * sdB(p + e.xyy) + e.yyx * sdB(p + e.yyx) + e.yxy * sdB(p + e.yxy) + e.xxx * sdB(p + e.xxx)); }
void main(){
  vec2 q = (gl_FragCoord.xy - uCen) / uFoc;
  vec3 rd = normalize(uF + uR * q.x + uU * q.y);
  float b = dot(uCam, rd), c = dot(uCam, uCam) - 1., disc = b * b - c, fw = max(fwidth(disc), 1e-7);
  if (b >= 0.) { o = vec4(0.); return; }
  if (disc < -fw) {
    if (uKind > 3.5) { float hs = sqrt(max(dot(uCam, uCam) - b * b, 0.)) - 1., gs = exp(-hs / .05) * .85 + exp(-hs / .35) * .22; o = vec4(uSun * gs, gs); return; } // star: glow (uSun carries its colour)
    if (uKind > 2.5) { o = vec4(0.); return; }
    if (uKind > 1.5) { float hm = sqrt(max(dot(uCam, uCam) - b * b, 0.)) - 1.; vec3 pm = normalize(uCam - rd * b); float gm = exp(-hm / .01) * smoothstep(-.2, .5, dot(pm, uSun)) * step(hm, .06); o = vec4(vec3(1., .66, .45) * gm * .45, gm * .3); return; }
    if (uKind > .5) { o = vec4(0.); return; }
    float h = sqrt(max(dot(uCam, uCam) - b * b, 0.)) - 1.;             // atmosphere halo around the limb
    vec3 pc = normalize(uCam - rd * b);
    float g = exp(-h / .018) * (.12 + .88 * smoothstep(-.3, .4, dot(pc, uSun))) * step(h, .15);
    o = vec4(vec3(.30, .58, 1.) * g * .8, g * .5); return;
  }
  float t = -b - sqrt(max(disc, 0.)), cov = clamp(disc / fw + .5, 0., 1.), sh = 1.;
  vec3 n = normalize(uCam + rd * t), sp = n;
  if (uShp > .5) {                                                        // a shaped small body inside its bounding sphere
    float t1 = -b + sqrt(max(disc, 0.)), tt = t, md = 1e9, tm = t; bool hit = false;
    for (int i = 0; i < 110; i++) { float d = sdB(uCam + rd * tt); if (d < md) { md = d; tm = tt; } if (d < 3e-4 * tt) { hit = true; break; } tt += max(d * .7, 1e-4 * tt); if (tt > t1) break; }
    t = hit ? tt : tm; cov = hit ? 1. : clamp(1. - md / (1.2 * t / uFoc), 0., 1.); if (cov <= 0.) { o = vec4(0.); return; }
    vec3 p = uCam + rd * t; n = nB(p); sp = normalize(p);
    if (dot(n, uSun) > 0.) {                                              // its own shadow: lobes and hills shade each other
      float ts = .004; for (int i = 0; i < 40; i++) { float d = sdB(p + n * .002 + uSun * ts); sh = min(sh, 10. * d / ts); if (sh < .02 || ts > 2.) break; ts += clamp(d * .8, .006, .15); }
      sh = clamp(sh, 0., 1.);
    }
  }
  float lon = atan(sp.y, sp.x), lat = asin(clamp(sp.z, -1., 1.)), view = max(dot(n, -rd), .05);
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
  float lod = max(0., log2(uTexW / (2. * PI) * t / uFoc / view));
  vec3 base = textureLod(tDay, uv, lod).rgb;
  float dla = degrees(lat), dlo = degrees(lon), detF = 0.; vec2 duv = vec2(0.);
  if (uHasDet > .5) {                                                     // sharper regional image when zoomed in
    duv = vec2((dlo - uDet.x) / (uDet.z - uDet.x), (uDet.w - dla) / (uDet.w - uDet.y));
    vec2 e = min(duv, 1. - duv); detF = clamp(min(e.x, e.y) * 25., 0., 1.);
    if (detF > 0.) base = mix(base, texture(tDet, duv).rgb, detF);
  }
  float wt = 0., ca = 0., cl = 0.;
  if (uHasToday > .5) {                                                   // latest satellite day on top, gaps filled from the day before, then the base map
    vec4 a1 = textureLod(tToday, uv, lod); vec3 td = a1.rgb / max(a1.a, .004); wt = smoothstep(.3, .7, a1.a); // gaps are transparent: divide out the coverage
    float cv = textureLod(tToday, uv, lod + 4.5).a;                     // coverage around this point: fades the image out over ~1.5° at its edge
    if (uHasToday2 > .5) { vec4 a2 = textureLod(tToday2, uv, lod); td = mix(a2.rgb / max(a2.a, .004), td, wt); wt = max(wt, smoothstep(.3, .7, a2.a)); cv = max(cv, textureLod(tToday2, uv, lod + 4.5).a); }
    if (uHasIR > .5) wt *= smoothstep(.45, .97, cv);                     // where night infrared can take over, no hard edge
    if (uHasDetT > .5 && detF > 0.) { vec4 a3 = texture(tDetT, duv); float wd = smoothstep(.3, .7, a3.a) * detF; td = mix(td, a3.rgb / max(a3.a, .004), wd); wt = max(wt, wd); }
    base = mix(base, td, wt);
  }
  if (uHasIR > .5) {                                                      // night-pass infrared clouds where no daylight image exists
    vec4 ir = textureLod(tIR, uv, lod); ca = ir.a; cl = ir.r / max(ir.a, .004);
    base = mix(base, vec3(cl), ca * (1. - wt) * .85);
  }
  float l = dot(n, uSun);
  vec3 col;
  if (uKind > 3.5) {                                                       // star: shines by itself, darker towards the limb
    col = base * (.38 + .62 * pow(view, .6)) * 1.2;
  } else if (uKind > 2.5) {                                               // giant planets and Venus: soft terminator, limb darkening
    float lit = smoothstep(-.05, .1, l);
    col = base * (uShine + lit * (.12 + 1.05 * pow(max(l, 0.), .6))) * (.6 + .4 * sqrt(view));
  } else if (uKind > .5) {                                                // Moon: airless, hard terminator, earthshine
    float lit = (uKind > 1.5 ? smoothstep(-.06, .08, l) : smoothstep(-.012, .035, l)) * sh;
    if (uKind > 1.5) base = pow(base, vec3(.85)) * 1.15;
    col = base * (uShine + lit * (.16 + 1.1 * pow(max(l, 0.), .55)));
  } else {
    vec3 day = pow(base, vec3(.82)) * 1.15;
    float dayf = smoothstep(-.14, .06, l);
    col = day * (uAmb + dayf * (.62 + .62 * pow(max(l, 0.), .7)));       // brighter day side, soft but narrow twilight
    col *= mix(vec3(.72, .84, 1.2), vec3(1.), dayf);
    if (uHasNight > .5) {
      vec3 nl = textureLod(tNight, uv, max(0., lod - .5)).rgb;
      if (uHasDetN > .5 && detF > 0.) nl = mix(nl, texture(tDetN, duv).rgb, detF);
      float k = smoothstep(.13, .6, max(nl.r, nl.g)) * 1.25 * (1. - .75 * ca); col += k * vec3(1., .8, .5) * (1. - dayf) * uNight;
    }
    col += vec3(.10, .12, .16) * cl * ca * (1. - dayf);                    // clouds stay faintly visible on the night side
    if (uHasTmp > .5) {                                                       // forecast temperature, readable on the night side too
      vec3 tc = texture(tTmp, vec2((mod(dlo + 360., 360.) + .5) / 360., (dla + 90.5) / 181.)).rgb;
      col = mix(col, tc * (.45 + .55 * max(dayf, .35)), .6);
    }
    if (uHasAur > .5) {
      float a = texture(tAur, vec2((mod(dlo + 360., 360.) + .5) / 360., (dla + 90.5) / 181.)).r; a = smoothstep(.02, .5, a);
      vec3 ac = mix(vec3(.15, 1., .45), vec3(.85, .30, 1.), smoothstep(.6, 1., a)); col += ac * a * .7 * (1. - dayf * .9) * uAur;
    }
    col += vec3(1., .6, .3) * .05 * exp(-pow(l / .03, 2.));
    col += vec3(.25, .5, 1.) * pow(1. - view, 3.) * max(dayf, .12) * .8;
  }
  if (uGrid > 0.) {
    float px = degrees(t / uFoc / view);
    float a1 = abs(fract(dla / 15. + .5) - .5) * 15., a2 = abs(fract(dlo / 15. + .5) - .5) * 15. * cos(lat);
    float g = max(1. - smoothstep(.2, .9, a1 / px), (1. - smoothstep(.2, .9, a2 / px)) * step(abs(dla), 80.));
    col = mix(col, vec3(.6, .8, 1.), g * .14 * uGrid);
  }
  o = vec4(min(col, vec3(1.)) * cov, cov);
}`;

class GlobeGL {
  constructor(maxTex) {
    this.canvas = document.createElement("canvas");
    const g = (this.g = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }));
    if (!g) { this.broken = true; return; }
    const prog = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { console.error("home-space-view shader", g.getShaderInfoLog(s)); this.broken = true; return; }
      g.attachShader(prog, s);
    }
    g.bindAttribLocation(prog, 0, "a"); g.linkProgram(prog); this.prog = prog;
    this.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    this.tex = {}; this.size = {}; this.loc = {}; this.maxTex = Math.min(maxTex, g.getParameter(g.MAX_TEXTURE_SIZE));
    this.black = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.black); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.broken = true; });
  }
  texture(name, src, opts = {}) {
    const g = this.g; if (this.broken) return;
    const t = this.tex[name] || (this.tex[name] = g.createTexture());
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (opts.w) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, opts.w, opts.h, 0, g.RGBA, g.UNSIGNED_BYTE, src);
    else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    if (opts.mip) g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, opts.mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, opts.clamp ? g.CLAMP_TO_EDGE : g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    this.size[name] = opts.w || src.naturalWidth || src.width;
  }
  render(v) {
    const g = this.g; if (this.broken || !this.tex[v.day]) return null;
    if (this.canvas.width !== v.W || this.canvas.height !== v.H) { this.canvas.width = v.W; this.canvas.height = v.H; }
    g.viewport(0, 0, v.W, v.H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(this.prog);
    const u = (n) => this.loc[n] || (this.loc[n] = g.getUniformLocation(this.prog, n));
    g.uniform2f(u("uCen"), v.cx, v.H - v.cy); g.uniform1f(u("uFoc"), v.f); g.uniform1f(u("uTexW"), this.size[v.day] || 2048);
    for (const k of ["uCam", "uR", "uU", "uF", "uSun"]) g.uniform3fv(u(k), v[k]);
    const has = (k) => (k && this.tex[k] ? 1 : 0);
    g.uniform1f(u("uKind"), v.kind); g.uniform1f(u("uShine"), v.shine || 0); g.uniform1f(u("uAmb"), v.amb ?? 0.035); g.uniform1f(u("uHasToday"), v.today && this.tex[v.today] ? 1 : 0);
    g.uniform1f(u("uNight"), v.nightOn ? 1 : 0); g.uniform1f(u("uAur"), v.aurOn ? 1 : 0); g.uniform1f(u("uGrid"), v.grid ? 1 : 0); g.uniform1f(u("uHasIR"), has(v.ir)); g.uniform1f(u("uHasTmp"), has(v.tmp));
    g.uniform1f(u("uHasNight"), has(v.night)); g.uniform1f(u("uHasAur"), has(v.aur)); g.uniform1f(u("uHasDet"), v.detBox ? has(v.det) : 0); g.uniform1f(u("uHasDetN"), v.detBox ? has(v.detN) : 0); g.uniform1f(u("uHasDetT"), v.detBox && v.today ? has(v.detT) : 0); g.uniform1f(u("uHasToday2"), v.today ? has(v.today2) : 0);
    g.uniform4fv(u("uDet"), v.detBox || [0, 0, 1, 1]);
    const S = v.shape; g.uniform1f(u("uShp"), S ? 1 : 0); g.uniform1f(u("uLump"), S ? S.lump : 0); g.uniform1f(u("uSeed"), S ? S.seed : 0);
    for (const k of ["c1", "a1", "c2", "a2"]) g.uniform3fv(u("u" + k.toUpperCase()), S ? S[k] : [0, 0, 0]);
    [["tDay", v.day], ["tNight", v.night], ["tAur", v.aur], ["tDet", v.det], ["tDetN", v.detN], ["tToday", v.today], ["tDetT", v.detT], ["tToday2", v.today2], ["tIR", v.ir], ["tTmp", v.tmp]].forEach(([n, k], i) => {
      g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, (k && this.tex[k]) || this.black); g.uniform1i(u(n), i);
    });
    g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.drawArrays(g.TRIANGLES, 0, 3);
    return this.canvas;
  }
}
