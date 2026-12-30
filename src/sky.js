/* ------------------------------------------------------------- sky view
 * The sky from home (or any place) as an eye on the ground sees it. Perspective projection, so the horizon is a
 * straight line and the existing star and Milky Way drawing works unchanged.
 * Computed: stars (Yale BSC), the Sun, the Moon with its phase and parallax, the planets, satellites (SGP4, lit or in
 * the Earth's shadow), the sky's colour from the Sun's altitude.
 * Illustrated: the Milky Way glow (Tycho-2 star counts) and the aurora band on the northern horizon (NOAA OVATION
 * probability near the place). Not modelled: refraction, extinction by haze, light pollution, weather. */
const SKY_N = { en: "Sky", fi: "Taivas", sv: "Himlen", nb: "Himmelen", da: "Himlen", de: "Himmel", fr: "Ciel", es: "Cielo", it: "Cielo", nl: "Hemel", pt: "Céu", pl: "Niebo", zh: "星空", ja: "星空" };
// [below the horizon, illustration, aurora probability]
const SKY_T = {
  en: ["below the horizon", "illustration", "Aurora", "circumpolar", "does not rise today", "no visible pass in 72 h"], fi: ["horisontin alla", "havainnollistus", "Revontulet", "ei laske tänään", "ei nouse tänään", "ei näkyvää ylilentoa 72 h:n sisällä"], sv: ["under horisonten", "illustration", "Norrsken", "går inte ner i dag", "går inte upp i dag", "ingen synlig passage inom 72 h"],
  nb: ["under horisonten", "illustrasjon", "Nordlys", "går ikke ned i dag", "står ikke opp i dag", "ingen synlig passering innen 72 t"], da: ["under horisonten", "illustration", "Nordlys", "går ikke ned i dag", "står ikke op i dag", "ingen synlig passage inden for 72 t"], de: ["unter dem Horizont", "Illustration", "Polarlicht", "geht heute nicht unter", "geht heute nicht auf", "kein sichtbarer Überflug in 72 h"],
  fr: ["sous l'horizon", "illustration", "Aurore", "ne se couche pas aujourd'hui", "ne se lève pas aujourd'hui", "aucun passage visible sous 72 h"], es: ["bajo el horizonte", "ilustración", "Aurora", "no se pone hoy", "no sale hoy", "ningún paso visible en 72 h"], it: ["sotto l'orizzonte", "illustrazione", "Aurora", "non tramonta oggi", "non sorge oggi", "nessun passaggio visibile entro 72 h"],
  nl: ["onder de horizon", "illustratie", "Poollicht", "gaat vandaag niet onder", "komt vandaag niet op", "geen zichtbare overkomst binnen 72 u"], pt: ["abaixo do horizonte", "ilustração", "Aurora", "não se põe hoje", "não nasce hoje", "nenhuma passagem visível em 72 h"], pl: ["pod horyzontem", "ilustracja", "Zorza", "dziś nie zachodzi", "dziś nie wschodzi", "brak widocznego przelotu w 72 h"],
  zh: ["地平线以下", "示意", "极光", "今天不落", "今天不升", "72 小时内无可见过境"], ja: ["地平線の下", "イメージ", "オーロラ", "今日は沈まない", "今日は昇らない", "72 時間以内に見える通過なし"],
};
// sky-only layers: Milky Way, constellation lines, constellation names, ground, atmosphere, night mode
const SKY_LYR = ["milky_way", "constellations", "const_names", "ground", "atmosphere", "night_mode"];
const SKY_LY = {
  en: ["Milky Way", "Constellations", "Constellation names", "Ground", "Atmosphere", "Night mode (red)"], fi: ["Linnunrata", "Tähtikuviot", "Tähtikuvioiden nimet", "Maa", "Ilmakehä", "Yötila (punainen)"],
  sv: ["Vintergatan", "Stjärnbilder", "Stjärnbildsnamn", "Mark", "Atmosfär", "Nattläge (rött)"], nb: ["Melkeveien", "Stjernebilder", "Navn på stjernebilder", "Bakke", "Atmosfære", "Nattmodus (rød)"],
  da: ["Mælkevejen", "Stjernebilleder", "Navne på stjernebilleder", "Jord", "Atmosfære", "Nattilstand (rød)"], de: ["Milchstraße", "Sternbilder", "Sternbildnamen", "Boden", "Atmosphäre", "Nachtmodus (rot)"],
  fr: ["Voie lactée", "Constellations", "Noms des constellations", "Sol", "Atmosphère", "Mode nuit (rouge)"], es: ["Vía Láctea", "Constelaciones", "Nombres de constelaciones", "Suelo", "Atmósfera", "Modo nocturno (rojo)"],
  it: ["Via Lattea", "Costellazioni", "Nomi delle costellazioni", "Suolo", "Atmosfera", "Modalità notte (rossa)"], nl: ["Melkweg", "Sterrenbeelden", "Namen van sterrenbeelden", "Grond", "Atmosfeer", "Nachtmodus (rood)"],
  pt: ["Via Láctea", "Constelações", "Nomes das constelações", "Solo", "Atmosfera", "Modo noturno (vermelho)"], pl: ["Droga Mleczna", "Gwiazdozbiory", "Nazwy gwiazdozbiorów", "Grunt", "Atmosfera", "Tryb nocny (czerwony)"],
  zh: ["银河", "星座连线", "星座名称", "地面", "大气", "夜间模式（红色）"], ja: ["天の川", "星座線", "星座名", "地面", "大気", "ナイトモード（赤）"],
};
const PLANET_MAG = [-0.4, -4.2, 0, -1.0, -2.3, 0.6, 5.7, 7.8, 14.4]; // typical apparent magnitude
const PLANET_COL = ["#d8cfc2", "#fff6dc", "#fff", "#ffb48c", "#ffeccc", "#f5dfa4", "#c4ecf2", "#a8bfff", "#dccdb6"];
const mixRGB = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * clamp(t, 0, 1)));
const rgbS = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
/* zenith and horizon colours for a Sun altitude in degrees */
function skyColours(hs) {
  const N = [[2, 4, 12], [8, 14, 30]], A = [[10, 22, 58], [40, 50, 92]], C = [[34, 78, 158], [214, 152, 118]], D = [[46, 112, 206], [172, 202, 236]];
  const k = hs <= -18 ? [N, N, 0] : hs <= -6 ? [N, A, (hs + 18) / 12] : hs <= 0 ? [A, C, (hs + 6) / 6] : hs <= 10 ? [C, D, hs / 10] : [D, D, 0];
  return [mixRGB(k[0][0], k[1][0], k[2]), mixRGB(k[0][1], k[1][1], k[2])];
}

const SkyMixin = {
  skyName() { return SKY_N[this.lang] || SKY_N.en; },
  skyLy(k) { return (SKY_LY[this.lang] || SKY_LY.en)[SKY_LYR.indexOf(k)]; },
  /* constellation figures as equatorial unit vectors, built once */
  constellations() {
    if (this.constV) return this.constV; if (!chunkOk.sky) { this.useChunk("sky"); return []; }
    this.constV = CONSTELLATIONS.map(([id, la, ra, dec, rank, names, lines]) => ({ id, la, rank, names, lab: ll2v(dec, ra), lines: lines.map((f) => { const out = []; for (let i = 0; i < f.length; i += 2) out.push(ll2v(f[i + 1], f[i])); return out; }) }));
    return this.constV;
  },
  drawConstellations(g, K, O, s, alpha) {
    const dp = K.dpr, W = K.W, H = K.H, z = this.view.zoom, ground = s.ground !== false;
    const cs = this.constellations();
    if (s.constellations) {
      g.strokeStyle = `rgba(120,170,255,${0.38 * alpha})`; g.lineWidth = dp; g.beginPath();
      for (const c of cs) for (const line of c.lines) {
        let prev = null;
        for (const e of line) {
          const v = O.loc(e), q = ground && v[2] < -0.02 ? null : K.proj(v); // a gnomonic view keeps great circles straight: segments are lines
          if (q && prev) { g.moveTo(prev[0], prev[1]); g.lineTo(q[0], q[1]); }
          prev = q;
        }
      }
      g.stroke();
    }
    if (s.const_names) for (const c of cs) {
      if (c.rank > (z < 1.5 ? 1 : z < 3 ? 2 : 3)) continue;
      const v = O.loc(c.lab); if (ground && v[2] < 0) continue; const q = K.proj(v); if (!q || q[0] < 0 || q[1] < 0 || q[0] > W || q[1] > H) continue;
      this.label(g, (c.names[this.lang] || c.la).toUpperCase(), q[0], q[1], { col: `rgba(150,185,255,${0.6 * alpha})`, size: 9.5, weight: 500, avoid: true });
    }
  },
  skyT(i) { return (SKY_T[this.lang] || SKY_T.en)[i]; },
  skyObs() { return this.skyAt || this.home; },
  skyMs() { return Date.now() + (this.skyOff || 0); },
  /* rows turning an equatorial J2000 unit vector into local east, north, up */
  skyFrame(d) {
    const [la, lo] = this.skyObs(), A = starFrame("earth", d), a = la * RAD, b = lo * RAD;
    const E = [-Math.sin(b), Math.cos(b), 0], N = [-Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a)], U = [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
    const row = (r) => [0, 1, 2].map((j) => r[0] * A[0][j] + r[1] * A[1][j] + r[2] * A[2][j]);
    return { M: [row(E), row(N), row(U)], E, N, U };
  },
  skyFov() { return clamp(80 / this.view.zoom, 0.5, 120); },
  skyCam(W, H, dpr) {
    const az = this.view.lon * RAD, al = clamp(this.view.lat, -89.5, 89.5) * RAD, fov = this.skyFov() * RAD;
    const F = [Math.sin(az) * Math.cos(al), Math.cos(az) * Math.cos(al), Math.sin(al)], R = [Math.cos(az), -Math.sin(az), 0], U = cross(R, F);
    const f = Math.min(W, H) / 2 / Math.tan(fov / 2), cx = W / 2, cy = H / 2;
    const proj = (v) => { const z = dot(v, F); if (z <= 1e-3) return null; return [cx + (dot(v, R) / z) * f, cy - (dot(v, U) / z) * f, z]; };
    return { F, R, U, f, cx, cy, W, H, dpr, al, proj, hidden: () => false, onSide: (v) => dot(v, F) > 0 };
  },
  altAzOf(v) { return [Math.asin(clamp(v[2], -1, 1)) * DEG, wrap360(Math.atan2(v[0], v[1]) * DEG)]; },
  /* everything in the sky now, as local unit vectors (east, north, up) */
  skyObjects(now) {
    const d = days(now), [la, lo] = this.skyObs(), Fr = this.skyFrame(d), M = Fr.M, loc = (u) => [dot(M[0], u), dot(M[1], u), dot(M[2], u)];
    const sp = sunPos(d), sun = loc(ll2v(sp.dec, sp.ra)), mp = moonPos(d), mg = scale(loc(ll2v(mp.dec, mp.ra)), mp.dist), moon = norm(add(mg, [0, 0, R_EARTH], -1)); // the Moon seen from the surface: about 1° of parallax
    const n = this.ss("n"), planets = [];
    PLANETS.forEach((p, i) => { if (i === 2) return; const ps = planetSky(p, d); planets.push({ kind: "skyplanet", ref: i, name: n[i + 1], v: loc(ll2v(ps.dec, ps.ra)), m: PLANET_MAG[i], col: PLANET_COL[i] }); });
    const sats = [], obs = scale(ll2v(la, lo), R_EARTH), sE = bodyVec(sp, d);
    const enu = (r) => { const x = add(r, obs, -1); return norm([dot(Fr.E, x), dot(Fr.N, x), dot(Fr.U, x)]); };
    if (this.cfg.show.satellites || this.cfg.show.iss) for (const s of this.sats || []) {
      if (!this.cfg.show.satellites && s.id !== 25544) continue;
      const p = satEcef(s.rec, now); if (!p) continue; const v = enu(p.r); if (v[2] < -0.02) continue;
      sats.push({ kind: "skysat", ref: s, name: s.name, v, lit: !inShadow(p.r, sE), iss: s.id === 25544, km: len3(add(p.r, obs, -1)) });
    }
    return { d, M, loc, sun, moon, moonDist: mp.dist, planets, sats };
  },
  drawSkyScene(g, K) {
    const now = this.skyMs(), s = this.cfg.show, dp = K.dpr, O = this.skyObjects(now), [hs] = this.altAzOf(O.sun), W = K.W, H = K.H;
    const atm = s.atmosphere !== false, ground = s.ground !== false;
    const night = atm ? clamp((-hs - 4) / 12, 0, 1) : 1, zoomGain = Math.max(0, Math.log2(this.view.zoom)) * 0.9, L = Math.min(6.6, -1.5 + 7.5 * night + zoomGain * night); // faintest magnitude seen
    this.skyHits = [];
    // sky: a gradient from the horizon colour to the zenith colour along the screen's vertical
    const [zen, hor] = skyColours(atm ? hs : -30), Yat = (a) => K.cy - K.f * Math.tan(clamp((a * RAD - K.al), -1.45, 1.45)), yH = K.cy + K.f * Math.tan(K.al);
    const gr = g.createLinearGradient(0, Yat(0), 0, Yat(Math.min(89, 60))); gr.addColorStop(0, rgbS(hor)); gr.addColorStop(0.35, rgbS(mixRGB(hor, zen, 0.6))); gr.addColorStop(1, rgbS(zen));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // the Sun's glow: round the Sun by day, low on the horizon in its direction during twilight
    if (atm && hs > -18) {
      const tw = hs < 8 ? clamp((hs + 18) / 18, 0, 1) * clamp((10 - hs) / 10, 0, 1) : 0, p = K.proj(hs > -1 ? O.sun : norm([O.sun[0], O.sun[1], 0.02]));
      if (p) { const R0 = K.f * (hs > 0 ? 0.55 : 0.9), gs = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R0); gs.addColorStop(0, `rgba(255,${hs > 3 ? 245 : 190},${hs > 3 ? 220 : 120},${0.55 * Math.max(tw, hs > 0 ? 0.5 : 0)})`); gs.addColorStop(1, "rgba(255,180,110,0)"); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = gs; g.fillRect(0, 0, W, H); g.restore(); }
    }
    // a live all-sky camera, when one is on: the real sky under the computed one (only at the present time)
    const cam = this.skyCamI != null && this.skyCamImg && !this.skyOff; if (cam) this.drawSkyCam(g, K);
    // Milky Way and stars
    if (s.stars && night > 0) {
      const moonUp = O.moon[2] > 0 ? clamp((1 - dot(O.sun, O.moon)) / 2, 0, 1) : 0; // a bright Moon washes out the Milky Way
      if (s.milky_way !== false && !cam) this.drawGlow(g, K, O.M, night * night * (1 - 0.6 * moonUp) * 1.15);
      for (const st of this.stars) {
        if (st.m > L) continue; const v = O.loc(st.v); if (ground && v[2] < -0.01) continue; const q = K.proj(v); if (!q || q[0] < -4 || q[1] < -4 || q[0] > W + 4 || q[1] > H + 4) continue;
        const ext = clamp(0.35 + v[2] * 6, 0.35, 1), r = clamp((L - st.m) * 0.42 + 0.55, 0.6, 4.2) * dp;
        g.globalAlpha = clamp((L - st.m) / 2.2, 0.18, 1) * ext * (cam ? 0.45 : 1); g.fillStyle = st.c;
        if (r > 1.3 * dp) { g.beginPath(); g.arc(q[0], q[1], r * 0.7, 0, 7); g.fill(); } else g.fillRect(q[0] - r / 2, q[1] - r / 2, r, r);
        if (st.n) { this.skyHits.push({ x: q[0], y: q[1], r: Math.max(r, 5 * dp), kind: "skystar", ref: st, name: st.n, v }); if (s.labels && st.m < 1.4 + zoomGain) { g.globalAlpha = 0.8 * ext; this.label(g, st.n, q[0] + 6 * dp, q[1] + 3.5 * dp, { col: "rgba(205,220,245,.75)", size: 10, weight: 400, avoid: true, align: "left" }); } }
      }
      g.globalAlpha = 1;
    }
    if (s.constellations || s.const_names) this.drawConstellations(g, K, O, s, cam ? 1 : Math.max(0.35, night));
    if (s.aurora && night > 0.25) this.drawSkyAurora(g, K, night);
    if (night > 0.3) { const lam = sunPos(O.d).lon; for (const m of METEORS) { if (Math.abs(wrap180(lam - m[1])) > 2.5) continue; const v = O.loc(ll2v(m[4], m[3])), q = v[2] > -0.05 && K.proj(v); if (!q) continue;
      g.strokeStyle = "rgba(255,214,150,.7)"; g.lineWidth = dp; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r0 = 4 * dp, r1 = (i % 2 ? 9 : 14) * dp; g.moveTo(q[0] + r0 * Math.cos(a), q[1] + r0 * Math.sin(a)); g.lineTo(q[0] + r1 * Math.cos(a), q[1] + r1 * Math.sin(a)); } g.stroke();
      if (s.labels) this.label(g, `${m[0]} · ZHR ${m[2]}`, q[0], q[1] + 24 * dp, { col: "rgba(255,220,170,.85)", size: 10.5 });
      this.skyHits.push({ x: q[0], y: q[1], r: 12 * dp, kind: "skymeteor", ref: m[0], name: `${m[0]} (ZHR ${m[2]})`, v, radec: { ra: m[3], dec: m[4] } }); } }
    if (s.grid) this.drawSkyGrid(g, K);
    // planets: visible against the sky when bright enough for its brightness
    for (const P of O.planets) {
      const q = (!ground || P.v[2] > -0.01) && K.proj(P.v); if (!q || q[0] < -20 || q[1] < -20 || q[0] > W + 20 || q[1] > H + 20) continue;
      const vis = P.m < L + 0.5 || P.m < -3.5 + 2 * Math.max(0, hs) / 10;
      const r = clamp(3.2 - 0.45 * P.m, 1.6, 5.2) * dp;
      g.globalAlpha = vis ? 1 : 0.35; const gp = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 3); gp.addColorStop(0, P.col); gp.addColorStop(0.3, P.col); gp.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gp; g.beginPath(); g.arc(q[0], q[1], r * 3, 0, 7); g.fill(); g.globalAlpha = 1;
      if (s.labels) this.label(g, P.name, q[0], q[1] - r - 8 * dp, { col: "#ffe9c2", size: 11.5, alpha: vis ? 1 : 0.55 });
      this.skyHits.push({ x: q[0], y: q[1], r: 10 * dp, kind: "skyplanet", ref: P.ref, name: P.name, v: P.v });
    }
    // the Moon, with its phase, at its real size (at least a few pixels)
    { const q = (!ground || O.moon[2] > -0.02) && K.proj(O.moon); if (q) { const r = Math.max(5 * dp, Math.atan(1737.4 / O.moonDist) * K.f); this.drawMoonDisc(g, q, r, O.sun, O.moon, K); if (s.labels && r < 30 * dp) this.label(g, this.t("moon"), q[0], q[1] - r - 9 * dp, { col: "#dfe6f2", size: 11.5 }); this.skyHits.push({ x: q[0], y: q[1], r: Math.max(r, 10 * dp), kind: "skymoon", name: this.t("moon"), v: O.moon }); } }
    // the Sun
    if (s.sun) { const q = (!ground || O.sun[2] > -0.02) && K.proj(O.sun); if (q) { const r = Math.max(5 * dp, Math.atan(695700 / 1.496e8) * K.f), gs = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 6); gs.addColorStop(0, "#fffdf2"); gs.addColorStop(0.16, "#fff3cf"); gs.addColorStop(0.3, "rgba(255,226,160,.45)"); gs.addColorStop(1, "rgba(255,210,130,0)"); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = gs; g.beginPath(); g.arc(q[0], q[1], r * 6, 0, 7); g.fill(); g.restore(); this.skyHits.push({ x: q[0], y: q[1], r: Math.max(r, 12 * dp), kind: "skysun", name: this.ss("n")[0], v: O.sun }); } }
    // satellites: sunlit ones shine, those in the Earth's shadow are faint
    for (const S of O.sats) {
      const q = K.proj(S.v); if (!q || q[0] < 0 || q[1] < 0 || q[0] > W || q[1] > H) continue;
      const seen = S.lit && hs < -4, r = (S.iss ? 2.6 : 1.5) * dp;
      g.globalAlpha = seen ? 1 : 0.3; g.fillStyle = S.iss ? "#ffd166" : "#bff5e4"; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.globalAlpha = 1;
      if (S.iss && (s.labels || s.iss)) this.label(g, "ISS", q[0], q[1] - 10 * dp, { col: "#ffd98a", size: 11 });
      this.skyHits.push({ x: q[0], y: q[1], r: 8 * dp, kind: "skysat", ref: S.ref, name: S.name, v: S.v, km: S.km });
    }
    // ground below the horizon, with the compass points on it; without ground only the horizon line
    if (!ground && yH < H && yH > 0) { g.setLineDash([6 * dp, 6 * dp]); g.strokeStyle = "rgba(200,215,240,.45)"; g.lineWidth = dp; g.beginPath(); g.moveTo(0, yH); g.lineTo(W, yH); g.stroke(); g.setLineDash([]); }
    if (ground && yH < H) {
      const gg = g.createLinearGradient(0, yH, 0, H); const top = mixRGB([10, 13, 18], [52, 60, 50], clamp((hs + 6) / 16, 0, 1)); gg.addColorStop(0, rgbS(top)); gg.addColorStop(1, rgbS(mixRGB(top, [0, 0, 0], 0.6)));
      g.fillStyle = gg; g.fillRect(0, Math.max(0, yH), W, H - Math.max(0, yH));
      g.strokeStyle = rgbS(mixRGB(hor, [255, 255, 255], 0.2), 0.5); g.lineWidth = dp; g.beginPath(); g.moveTo(0, yH); g.lineTo(W, yH); g.stroke();
    }
    for (let a = 0; a < 360; a += 45) { const q = K.proj([Math.sin(a * RAD), Math.cos(a * RAD), 0]); if (q && q[0] > 0 && q[0] < W) this.label(g, this.compass(a), q[0], Math.min(H - 8 * dp, q[1] + 15 * dp), { col: a % 90 ? "rgba(190,205,230,.6)" : "#dfe8ff", size: a % 90 ? 10.5 : 13 }); }
    // follow and selection
    const F = this.skyFollow; if (F) { const h = this.skyHits.find((x) => x.kind === F.kind && x.ref === F.ref) || (F.kind === "skymoon" || F.kind === "skysun" ? this.skyHits.find((x) => x.kind === F.kind) : null); if (h && h.v[2] > -0.05) { const [al, az] = this.altAzOf(h.v); this.target.lat = al; this.target.lon = wrap180(az); this.dirty = true; } }
    if (this.skySel?.eq) { const v = O.loc(this.skySel.eq), q = K.proj(v); this.skySel.v = v; if (q) this.skyHits.push({ x: q[0], y: q[1], r: 8 * dp, kind: this.skySel.kind, ref: this.skySel.ref, name: this.skySel.name, v }); }
    const S = this.skySel && this.skyHits.find((x) => x.kind === this.skySel.kind && (x.ref === this.skySel.ref || x.kind === "skymoon" || x.kind === "skysun"));
    if (S) { g.lineWidth = 1.5 * dp; g.strokeStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(S.x, S.y, Math.max(12 * dp, S.r + 4 * dp), 0, 7); g.stroke(); this.skySel.v = S.v; }
    this.hits.push(...this.skyHits);
    this.skyNow = { hs, sun: O.sun, moon: O.moon };
    if (this.wrap) this.wrap.classList.toggle("nightmode", !!s.night_mode);
    if (O.sats.length) this.wantFps = Math.max(this.wantFps || 0, this.skyFollow ? 30 : 10); // satellites move visibly: 10 frames a second is smooth enough, a followed one needs more
  },
  /* the aurora oval's probability near the place, drawn as a glow on the poleward horizon (illustration) */
  skyAurora() {
    const A = this.auroraGrid; if (!A) return 0; const [la, lo] = this.skyObs(), dir = la >= 0 ? 1 : -1; let p = 0;
    for (let k = 0; k <= 9; k++) { const lat = Math.round(la) + dir * k; if (lat < -90 || lat > 90) break; for (const dl of [-3, 0, 3]) { const lon = ((Math.round(lo + dl) % 360) + 360) % 360; p = Math.max(p, A[(lat + 90) * 360 + lon] * (1 - k / 11)); } }
    return p;
  },
  drawSkyAurora(g, K, night) {
    const p = this.skyAurora(); if (p < 3) return; const dp = K.dpr, a0 = this.skyObs()[0] >= 0 ? 0 : 180, top = 8 + 0.4 * p, al = clamp(p / 60, 0.12, 0.85) * night;
    g.save(); g.globalCompositeOperation = "lighter";
    for (let a = -80; a <= 80; a += 4) {
      const az = (a0 + a) * RAD, f = Math.cos((a / 80) * (Math.PI / 2)), b = K.proj([Math.sin(az), Math.cos(az), 0.02]), t = K.proj(norm([Math.sin(az), Math.cos(az), Math.tan(top * f * RAD)]));
      if (!b || !t) continue; const gr = g.createLinearGradient(0, b[1], 0, t[1]); gr.addColorStop(0, `rgba(60,255,140,${0.5 * al * f})`); gr.addColorStop(0.6, `rgba(40,220,120,${0.22 * al * f})`); gr.addColorStop(1, "rgba(150,90,255,0)");
      g.fillStyle = gr; g.fillRect(b[0] - 4 * dp, t[1], Math.abs((K.proj([Math.sin(az + 4 * RAD), Math.cos(az + 4 * RAD), 0.02]) || b)[0] - b[0]) + 8 * dp, b[1] - t[1]);
    }
    g.restore();
  },
  drawSkyGrid(g, K) {
    const dp = K.dpr; g.strokeStyle = "rgba(150,190,255,.18)"; g.lineWidth = dp;
    const line = (fn) => { g.beginPath(); let on = false; for (let i = 0; i <= 120; i++) { const q = K.proj(fn(i / 120)); if (!q || Math.abs(q[0]) > 1e5 || Math.abs(q[1]) > 1e5) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } g.stroke(); };
    for (let al = 15; al < 90; al += 15) { const c = Math.cos(al * RAD), sn = Math.sin(al * RAD); line((t) => [c * Math.sin(t * 2 * Math.PI), c * Math.cos(t * 2 * Math.PI), sn]); }
    for (let az = 0; az < 360; az += 30) { const s = Math.sin(az * RAD), c = Math.cos(az * RAD); line((t) => { const al = t * Math.PI / 2; return [s * Math.cos(al), c * Math.cos(al), Math.sin(al)]; }); }
  },
  skyRows() {
    const rows = [], S = this.skySel;
    this.skyCamRow(rows);
    if (this.skyAt) { const [la, lo] = this.skyAt; rows.push(`⌖ ${this.num(Math.abs(la), 2)}° ${la >= 0 ? "N" : "S"} ${this.num(Math.abs(lo), 2)}° ${lo >= 0 ? "E" : "W"}`); }
    if (S?.v) {
      const [al, az] = this.altAzOf(S.v), nm = S.name || "";
      rows.push(`✧ <b>${this.esc(nm)}</b> · ${al < 0 ? this.esc(this.skyT(0)) : `↑ ${this.num(al)}°`} · ${this.num(az)}° ${this.esc(this.compass(az))}${this.skyDist(S)}`);
      const rs = this.skyRiseSet(S); if (rs) rows.push(rs);
    }
    if (this.skyOff) rows.push(`🕒 <b>${this.fmt("dt", this.skyMs())}</b> (${this.skyOff > 0 ? "+" : "−"}${this.num(Math.abs(this.skyOff) / 36e5, 1)} h)`);
    const p = this.cfg.show.aurora ? this.skyAurora() : 0; if (p >= 3) rows.push(`✦ ${this.esc(this.skyT(2))}: ${this.num(p)} % · <i>${this.esc(this.skyT(1))}</i>`);
    return rows.concat(this.earthRows(this.skyAt));
  },
  skyDist(S) {
    const d = days(this.skyMs());
    if (S.kind === "skyplanet") return ` · ${this.num(planetSky(PLANETS[S.ref], d).dist, 2)} AU`;
    if (S.kind === "skymoon") return ` · ${this.num(Math.round(moonPos(d).dist / 100) * 100)} km`;
    if (S.kind === "skysun") return ` · ${this.num(sunPos(d).dist, 3)} AU`;
    if (S.kind === "skysat" && S.km) return ` · ${this.num(Math.round(S.km))} km`;
    return "";
  },
  /* rise and set on the local day of the view's time; satellites move too fast for this */
  skyRiseSet(S) {
    const [la, lo] = this.skyObs(), ms = this.skyMs(); let rs;
    if (S.kind === "skysun") rs = sunTimes(ms, la, lo); else if (S.kind === "skymoon") rs = moonTimes(ms, la, lo);
    else if (S.kind === "skyplanet") rs = riseSet(ms, (t) => { const d = days(t); return altitude(d, la, lo, planetSky(PLANETS[S.ref], d)); }, -0.5, 600e3);
    else if (S.kind === "skystar" || S.kind === "skymeteor" || S.kind === "skyeq") { const p = S.radec || (S.eq && { ra: wrap360(Math.atan2(S.eq[1], S.eq[0]) * DEG), dec: Math.asin(S.eq[2]) * DEG }) || { ra: wrap360(Math.atan2(S.ref.v[1], S.ref.v[0]) * DEG), dec: Math.asin(S.ref.v[2]) * DEG }; rs = riseSet(ms, (t) => altitude(days(t), la, lo, p), -0.5, 600e3); }
    if (!rs) return "";
    const tf = (t) => (t == null ? "–" : this.fmt("time", t));
    if (rs.allUp) return `↻ ${this.esc(this.skyT(3))}`; if (rs.allDown) return `↓ ${this.esc(this.skyT(4))}`;
    return `↑ ${tf(rs.rise)} · ↓ ${tf(rs.set)}`;
  },
  renderSkyTime() {
    const s = this.cfg.show, b = (k, txt, on, title) => `<button data-sk="${k}" class="${on ? "on" : ""}" title="${this.esc(title || "")}">${txt}</button>`;
    this.stgEl.innerHTML = b("-1", "−1 h") + b("0", "⟳") + b("1", "+1 h") + b("iss", "ISS ↗") + b("const", "✶", s.constellations, this.skyLy("constellations")) + b("night", "☾", s.night_mode, this.skyLy("night_mode")) +
      (this.skyCams().length ? b("cam", this.skyCamI != null ? `📷 ${this.esc(this.skyCams()[this.skyCamI].name || this.skyCamI + 1)}` : "📷", this.skyCamI != null, this.scT(0)) : "");
  },
  skyTimeBtn(k) {
    if (k === "iss") { this.skyPass("ISS"); return; }
    if (k === "cam") { this.skyCamCycle(); return; }
    if (k === "const" || k === "night") { const key = k === "const" ? "constellations" : "night_mode", on = !this.cfg.show[key]; this.setLayer(key, on); if (key === "constellations") this.setLayer("const_names", on); this.renderSkyTime(); this.dirty = true; return; }
    this.skyOff = +k === 0 ? 0 : (this.skyOff || 0) + +k * 36e5; this.lastInfo = 0; this.dirty = true;
  },
  /* the next visible pass of a satellite within three days: the view's time moves to just before it and follows it */
  skyPass(name) {
    const f = fold(name || "ISS"), S = (this.sats || []).find((x) => (f === "iss" ? x.id === 25544 : fold(x.name) === f || fold(x.name).startsWith(f))); if (!S) return false;
    const [la, lo] = this.skyObs(), P = satPasses(S.rec, la, lo, Date.now(), 72, 10, 40).find((p) => p.vis);
    if (!P) { this.msgEl.textContent = this.skyT(5); setTimeout(() => { if (this.msgEl.textContent === this.skyT(5)) this.msgEl.textContent = ""; }, 4000); return false; }
    this.skyOff = Math.max(0, P.vStart - 30e3 - Date.now()); this.skyFollow = { kind: "skysat", ref: S, t0: performance.now() };
    this.skySel = { kind: "skysat", ref: S, name: S.name, v: [0, 0, 1] }; const az = P.azA * RAD; this.skyLookV([Math.sin(az) * 0.9, Math.cos(az) * 0.9, 0.42], 1); this.lastInfo = 0;
    return true;
  },
  parseSkyTime(x) {
    if (x == null || x === "") return null; const s = String(x).trim();
    let m = s.match(/^([+-])\s*(\d+(?:[.,]\d+)?)\s*(h|min|m|d)?$/i); if (m) { const n = parseFloat(m[2].replace(",", ".")) * (m[1] === "-" ? -1 : 1), u = (m[3] || "h").toLowerCase(); return n * (u === "d" ? 864e5 : u === "h" ? 36e5 : 6e4); }
    m = s.match(/^(\d{1,2})[:.](\d{2})$/); if (m) { const t = new Date(); t.setHours(+m[1], +m[2], 0, 0); if (t.getTime() < Date.now() - 2 * 36e5) t.setDate(t.getDate() + 1); return t.getTime() - Date.now(); }
    if (fold(s) === "now" || fold(s) === "nyt") return 0;
    const t = Date.parse(s); return Number.isFinite(t) ? t - Date.now() : null;
  },
  skyLookEq(eq, name, kind = "skyeq") {
    const M = this.skyFrame(days(this.skyMs())).M, v = [dot(M[0], eq), dot(M[1], eq), dot(M[2], eq)];
    this.skySel = { kind, name, eq, v }; this.skyFollow = null; this.skyLookV(v, 2.5); this.lastInfo = 0;
  },
  /* where an object of the solar system or beyond is in Earth's sky, as an equatorial unit vector */
  skyEqOf(h) {
    const d = days(this.skyMs()), E = planetXYZ(PLANETS[2], d);
    const geo = (P) => (P ? ecl2eq(norm(add(P, E, -1))) : null);
    if (h.kind === "small") return geo(sbXYZ(h.ref, d));
    if (h.kind === "probe") return geo(probeXYZ(h.ref, d));
    if (h.kind === "cstar" || h.kind === "cgal" || h.kind === "ccl") return ecl2eq(norm(h.ref.v)); // far enough that Earth's place does not matter
    return null;
  },
  /* look at a local direction (east, north, up) */
  skyLookV(v, z) { const [al, az] = this.altAzOf(v); this.target.lat = clamp(al, -10, 89); this.target.lon = wrap180(az); if (z) this.target.zoom = Math.max(this.view.zoom, z); this.lastInput = performance.now(); this.dirty = true; },
  /* a star given as an equatorial unit vector */
  skyLookStar(st) { const M = this.skyFrame(days(this.skyMs())).M, v = [dot(M[0], st.v), dot(M[1], st.v), dot(M[2], st.v)]; this.skySel = { kind: "skystar", ref: st, name: st.n, v }; this.skyLookV(v, 2.5); this.lastInfo = 0; },
  skyFind(q, follow) {
    const f = fold(q); if (!f) return false;
    const O = this.skyObjects(this.skyMs()), n = this.ss("n"), en = SS.en.n;
    const cand = [...O.planets.map((P) => ({ ...P, keys: [P.name, en[P.ref + 1]] })), { kind: "skymoon", name: this.t("moon"), v: O.moon, keys: [this.t("moon"), "moon"] }, { kind: "skysun", name: n[0], v: O.sun, keys: [n[0], "sun"] },
      ...O.sats.map((S) => ({ ...S, keys: [S.name, S.iss ? "iss" : ""] }))];
    let hit = cand.find((c) => c.keys.some((k) => fold(k) === f)) || cand.find((c) => c.keys.some((k) => fold(k).startsWith(f)));
    if (!hit) { const st = this.stars.find((x) => x.n && fold(x.n) === f) || this.stars.find((x) => x.n && fold(x.n).startsWith(f)); if (st) { this.skyLookStar(st); return true; } return false; }
    this.skySel = { kind: hit.kind, ref: hit.ref, name: hit.name, v: hit.v }; this.skyLookV(hit.v, hit.kind === "skysat" ? 1.5 : 2.5); this.lastInfo = 0;
    this.skyFollow = follow ? { kind: hit.kind, ref: hit.ref, t0: performance.now() } : null;
    return true;
  },
  /* into the sky: down to home on the globe, then the view turns up */
  toSky() {
    if (this.glide?.then) return; // already on the way
    if (this.scene !== "earth") { this.travel("earth"); return; }
    const [la, lo] = this.skyObs(); this.glideTo(la, lo, 13, () => this.enterSky());
  },
  enterSky() {
    this.cam.sky ||= { v: { lat: 25, lon: 180, zoom: 1 }, t: { lat: 25, lon: 180, zoom: 1 } };
    this.cv.style.opacity = 0; this.setScene("sky"); requestAnimationFrame(() => { this.cv.style.opacity = 1; });
  },
  fromSky(sc) {
    const [la, lo] = this.home; this.skyFollow = null;
    this.cam.earth = { v: { lat: la, lon: lo, zoom: 13 }, t: { lat: la, lon: lo, zoom: this.cfg.zoom } };
    this.cv.style.opacity = 0; this.setScene("earth"); requestAnimationFrame(() => { this.cv.style.opacity = 1; });
    if (sc && sc !== "earth") this.navigate(sc, null);
  },
};
