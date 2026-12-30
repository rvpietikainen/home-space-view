/* ------------------------------------------------------------- weather: temperature and wind
 * NOAA GFS 1° forecast for the hour nearest to now (public domain, AWS Open Data): 2 m temperature as a colour layer,
 * 10 m wind as drifting particles. Values are the model's, at the forecast's valid time shown in the info panel. */
const TMP_STOPS = [[-40, [92, 48, 140]], [-25, [64, 90, 220]], [-10, [80, 170, 245]], [0, [228, 242, 255]], [10, [130, 220, 150]], [20, [255, 214, 70]], [30, [255, 140, 50]], [40, [215, 40, 50]]];
function tmpRGB(c) {
  if (c <= TMP_STOPS[0][0]) return TMP_STOPS[0][1]; const L = TMP_STOPS[TMP_STOPS.length - 1]; if (c >= L[0]) return L[1];
  const k = TMP_STOPS.findIndex((s) => s[0] > c), [a, A] = TMP_STOPS[k - 1], [b, B] = TMP_STOPS[k], w = (c - a) / (b - a);
  return A.map((x, i) => Math.round(x + (B[i] - x) * w));
}
// [temperature, wind, forecast valid, at home]
const WX_T = {
  en: ["Temperature", "Wind", "GFS forecast for", "home"], fi: ["Lämpötila", "Tuuli", "GFS-ennuste klo", "kotona"], sv: ["Temperatur", "Vind", "GFS-prognos för", "hemma"],
  nb: ["Temperatur", "Vind", "GFS-prognose for", "hjemme"], da: ["Temperatur", "Vind", "GFS-prognose for", "hjemme"], de: ["Temperatur", "Wind", "GFS-Vorhersage für", "zu Hause"],
  fr: ["Température", "Vent", "Prévision GFS pour", "à la maison"], es: ["Temperatura", "Viento", "Pronóstico GFS para", "en casa"], it: ["Temperatura", "Vento", "Previsione GFS per", "a casa"],
  nl: ["Temperatuur", "Wind", "GFS-verwachting voor", "thuis"], pt: ["Temperatura", "Vento", "Previsão GFS para", "em casa"], pl: ["Temperatura", "Wiatr", "Prognoza GFS na", "w domu"],
  zh: ["气温", "风", "GFS 预报时间", "家中"], ja: ["気温", "風", "GFS 予報時刻", "自宅"],
};

const WeatherMixin = {
  wxT(i) { return (WX_T[this.lang] || WX_T.en)[i]; },
  loadWeather() {
    if (this.gfsReq && Date.now() - this.gfsReq < 3 * 36e5) return; this.gfsReq = Date.now();
    loadGFS({ t: "TMP:2 m above ground", u: "UGRD:10 m above ground", v: "VGRD:10 m above ground" }).then((d) => {
      this.gfs = d;
      const T = d.t, px = new Uint8Array(360 * 181 * 4);
      for (let j = 0; j < T.nj; j++) for (let i = 0; i < T.ni; i++) { const c = tmpRGB(T.values[j * T.ni + i] - 273.15), o = ((180 - j) * 360 + i) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255; }
      this.gl.texture("tmp", px, { w: 360, h: 181 }); this.wind = null; this.dirty = true; this.lastInfo = 0;
    }).catch(() => { this.gfsReq = Date.now() - 2.5 * 36e5; }); // try again in half an hour
  },
  /* bilinear value of a GFS field at a place */
  gfsAt(G, lat, lon) {
    const y = clamp(G.la1 - lat, 0, G.nj - 1), x = wrap360(lon - G.lo1), j = Math.min(Math.floor(y), G.nj - 2), i = Math.floor(x) % G.ni, i2 = (i + 1) % G.ni, fy = y - j, fx = x - Math.floor(x), V = G.values, n = G.ni;
    return (V[j * n + i] * (1 - fx) + V[j * n + i2] * fx) * (1 - fy) + (V[(j + 1) * n + i] * (1 - fx) + V[(j + 1) * n + i2] * fx) * fy;
  },
  /* particles drift with the 10 m wind: a few hundred to a few thousand, depending on the zoom; each keeps a short trail */
  drawWind(g, K, z) {
    const G = this.gfs; if (!G) return;
    const t0 = performance.now(), sc = this.windScale ?? 1; // fewer particles on a device that cannot keep up: windScale follows the measured cost
    const H = 9, N = 300 * Math.max(1, Math.round((clamp(1400 * Math.sqrt(Math.min(z, 6)), 900, 3000) * sc) / 300)), /* in steps: a zoom does not reset the particles every frame */ dp = this.dpr, now = performance.now();
    let W = this.wind;
    if (!W || W.n !== N) W = this.wind = { n: N, lat: new Float32Array(N), lon: new Float32Array(N), age: new Float32Array(N), max: new Float32Array(N), tr: new Float32Array(N * H * 2), len: new Uint8Array(N), t: now, acc: 0 };
    const dt = Math.min(0.1, (now - W.t) / 1000); W.t = now; W.acc += dt; const shift = W.acc >= 0.07; if (shift) W.acc = 0; // trails keep a point every 70 ms, whatever the frame rate
    const cv = v2ll(K.C), cap = clamp(160 / z, 8, 89) * RAD; // spawn inside the visible cap around the view's centre
    const spawn = (k) => {
      const c = ll2v(cv[0], cv[1]), e = norm(cross([0, 0, 1], c)), nn = cross(c, e), a = Math.random() * 2 * Math.PI, r = Math.acos(1 - Math.random() * (1 - Math.cos(cap)));
      const v = add(scale(c, Math.cos(r)), add(scale(e, Math.sin(r) * Math.cos(a)), nn, Math.sin(r) * Math.sin(a)));
      const [la, lo] = v2ll(v); W.lat[k] = la; W.lon[k] = lo; W.age[k] = 0; W.max[k] = 2 + Math.random() * 3; W.len[k] = 0;
    };
    const step = (3.2 / Math.pow(z, 0.8)) * dt; // degrees per second per m/s, so the drift looks alike at every zoom
    const buckets = [[], [], [], []];
    for (let k = 0; k < N; k++) {
      if (W.age[k] >= W.max[k] || W.max[k] === 0) spawn(k);
      const la = W.lat[k], lo = W.lon[k], u = this.gfsAt(G.u, la, lo), v = this.gfsAt(G.v, la, lo), sp = Math.hypot(u, v);
      W.lat[k] = clamp(la + v * step * 0.12, -89, 89); W.lon[k] = lo + (u * step * 0.12) / Math.max(0.2, Math.cos(la * RAD)); W.age[k] += dt;
      // trail: newest first
      const o = k * H * 2; if (shift || W.len[k] === 0) { W.tr.copyWithin(o + 2, o, o + (H - 1) * 2); if (W.len[k] < H) W.len[k]++; } W.tr[o] = W.lat[k]; W.tr[o + 1] = W.lon[k];
      if (W.len[k] < 2) continue;
      const pts = []; let ok = true;
      for (let h = 0; h < W.len[k]; h++) { const p = ll2v(W.tr[o + h * 2], W.tr[o + h * 2 + 1]); if (!K.onSide(p)) { ok = false; break; } const q = K.proj(p); if (!q) { ok = false; break; } pts.push(q); }
      if (!ok) { W.age[k] = W.max[k]; continue; }
      buckets[sp < 4 ? 0 : sp < 8 ? 1 : sp < 14 ? 2 : 3].push(pts);
    }
    g.lineCap = "round";
    buckets.forEach((B, b) => {
      g.strokeStyle = ["rgba(255,255,255,.28)", "rgba(255,255,255,.5)", "rgba(255,255,255,.75)", "rgba(255,236,200,.95)"][b]; g.lineWidth = (0.8 + b * 0.25) * dp;
      g.beginPath(); for (const pts of B) { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); } g.stroke();
    });
    this.wantFps = Math.max(this.wantFps || 0, 24);
    const ms = performance.now() - t0; W.cost = W.cost == null ? ms : W.cost * 0.9 + ms * 0.1;
    if (W.cost > 14 && sc > 0.25) { this.windScale = sc * 0.8; W.cost = null; } else if (W.cost < 5 && sc < 1) { this.windScale = Math.min(1, sc * 1.15); W.cost = null; }
  },
  weatherRows(rows, at) {
    const s = this.cfg.show, G = this.gfs; if (!(s.temperature || s.wind) || !G) return;
    const [la, lo] = at || this.home, T = this.gfsAt(G.t, la, lo) - 273.15, u = this.gfsAt(G.u, la, lo), v = this.gfsAt(G.v, la, lo), from = wrap360(Math.atan2(-u, -v) * DEG);
    rows.unshift(`🌡 ${this.esc(this.wxT(2))} <b>${this.fmt("dt", G.valid)}</b> · ${this.esc(this.wxT(3))} <b>${this.num(T, 1)} °C</b> · ${this.num(Math.hypot(u, v), 1)} m/s ${this.esc(this.compass(from))}`);
  },
  /* the key to the weather layers, on the right edge of the Earth view: the temperature colours with home marked, the wind trails */
  updateLegend() {
    const s = this.cfg.show, G = this.gfs, on = !!G && this.scene === "earth" && (s.temperature || s.wind), T = on ? this.gfsAt(G.t, ...this.home) - 273.15 : 0;
    const key = on ? `${+s.temperature}${+s.wind}${this.lang}${T.toFixed(1)}` : "";
    if (key === this.lgKey) return; this.lgKey = key; this.lgEl.hidden = !on; if (!on) return;
    const y = (c) => ((40 - clamp(c, -40, 40)) / 80) * 100, h = [];
    if (s.temperature) {
      const grad = [...TMP_STOPS].reverse().map(([c, x]) => `rgb(${x.join(",")}) ${y(c).toFixed(1)}%`).join(",");
      h.push(`<div class="t">°C</div><div class="sc"><div class="bar" style="background:linear-gradient(180deg,${grad})"></div>` +
        [40, 20, 0, -20, -40].map((c) => `<span style="top:${y(c)}%">${c > 0 ? "+" : c < 0 ? "−" : ""}${Math.abs(c)}</span>`).join("") +
        `<i style="top:${y(T).toFixed(1)}%"></i></div><div class="hm">⌂ ${this.num(T, 0)}°</div>`);
    }
    if (s.wind) h.push(`<div class="t${s.temperature ? " sep" : ""}">${this.esc(this.wxT(1))}, m/s</div>` + [["<4", ".28", 0.8], ["4–8", ".5", 1.05], ["8–14", ".75", 1.3], [">14", ".95", 1.55]]
      .map(([l, a, wd], i) => `<div class="w"><i style="border-top:${Math.max(1, wd * 1.4).toFixed(1)}px solid ${i === 3 ? `rgba(255,236,200,${a})` : `rgba(255,255,255,${a})`}"></i>${this.esc(l)}</div>`).join(""));
    this.lgEl.innerHTML = h.join("");
  },
};
