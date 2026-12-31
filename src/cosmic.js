/* ------------------------------------------------------------------ cosmos
 * Everything beyond the planets, in AU, ecliptic J2000, centred on the Sun.
 * Measured: stars, Local Group, clusters (published coordinates), 2MRS galaxies (redshift distances), small-body orbits (JPL SBDB).
 * Illustrations (labelled so in the card): belt particles (the real structure: Kirkwood gaps, Trojans at L4/L5, plutinos, classical
 * belt; the individual dots are random), the Oort cloud, the Milky Way's arms, and the cosmic web beyond the 2MRS survey. */
const AU_LY = 63241.077, AU_MLY = 6.3241077e10, LY_EDGE = 46.5e9;
const CZ_STAGES = [1, 0.5, 1.33e-3, 2.1e-4, 3.95e-8, 9e-10, 3.5e-12, 5.7e-14]; // zoom of each stage in the solar view
const DIVE_Z = 600; // solar-view zoom at which Earth and Mars hand over to their own views
const CZ_MIN = 5e-14;

function czRng(seed) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; r.g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2832 * r()); return r; }
function czName(n, lang) { return typeof n === "string" ? n : n[lang] || n.en; }

/* Kepler's equation for any elliptical orbit, M in [0, 2π). Newton's method started from π converges for every M and e < 1
   (Charles & Tatum 1998); a negative M with that start does not, which made Halley's comet jump about. */
function kepE(M, e) { M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); let E = e < 0.8 ? M : Math.PI; for (let k = 0; k < 40; k++) { const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-11) break; } return E; }
/* A small body's short name: "99942 Apophis" -> "Apophis", "153814 (2001 WN5)" -> "2001 WN5"; a provisional designation
   such as "2026 XP5" stays whole (its first number is the year of discovery, not a catalogue number) */
function sbName(s) { return /^\d{4} [A-Z]{2}\d*$/.test(s) ? s : /^\d+\s+\((.+)\)$/.exec(s)?.[1] || s.replace(/^\d+\s+/, ""); }

/* Hyperbolic Kepler equation e sinh H − H = M, Newton from asinh(M/e); f is monotonic, so it converges for every M */
function kepH(M, e) { let H = Math.asinh(M / e); for (let k = 0; k < 60; k++) { const dH = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); H -= dH; if (Math.abs(dH) < 1e-12) break; } return H; }

/* The three interstellar objects known on 30.12.2026, JPL SBDB elements (heliocentric, two-body). A hyperbolic row has a < 0,
   M = 0 at the perihelion time (in the epoch slot) and n = k/|a|^1.5. The last item: radius in km, an estimate (the nuclei are
   unresolved; 3I/ATLAS between 0.16 and 2.8 km, Jewitt et al. 2025). The integration's list replaces this one when it has one. */
const INTERSTELLAR = [["1I/ʻOumuamua",0,-1.272345,1.2011338,122.74171,24.59691,241.81054,0,2458006.00732,0.686746949,{"r":0.1,"est":1}],["2I/Borisov",1,-0.8514923,3.3564758,44.05264,308.14773,209.12369,0,2458826.05285,1.254391264,{"r":0.4,"est":1}],["3I/ATLAS",1,-0.2638835,6.1234674,175.24031,323.02518,128.79694,0,2460977.9418,7.270858064,{"r":1,"est":1}]];

/* SBDB osculating elements, two-body: [name, kind, a, e, i, Ω, ω, M, epoch JD, n °/d]; d = days since J2000 (TT).
   Eover draws the orbit: an eccentric anomaly 0..2π, or for a hyperbola the same range spread over the arc within 120 AU. */
function sbXYZ(o, d, Eover) {
  const [, , a, e, i, Om, w, M0, ep, n] = o;
  let xp, yp;
  if (e >= 1) {
    const A = Math.abs(a), H = Eover != null ? (Eover / Math.PI - 1) * Math.acosh((1 + 120 / A) / e) : kepH(n * RAD * (2451545 + d - ep), e);
    xp = A * (e - Math.cosh(H)); yp = A * Math.sqrt(e * e - 1) * Math.sinh(H);
  } else {
    let E = Eover;
    if (E == null) E = kepE(wrap360(M0 + n * (2451545 + d - ep)) * RAD, e);
    xp = a * (Math.cos(E) - e); yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  }
  const cw = Math.cos(w * RAD), sw = Math.sin(w * RAD), cO = Math.cos(Om * RAD), sO = Math.sin(Om * RAD), ci = Math.cos(i * RAD), si = Math.sin(i * RAD);
  return [(cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp, (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp, sw * si * xp + cw * si * yp];
}

function decodeI16(b64) { const bin = atob(b64), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new Int16Array(b.buffer); }

/* belt particles as [a, e, i, Ω, ϖ, L0]; positions follow from the mean motion, so the belts turn at the right speed */
function makeBelts() {
  const r = czRng(4242), main = [], kuiper = [], trojans = [];
  const gaps = [2.502, 2.825, 2.958, 3.279]; // Kirkwood gaps: 3:1, 5:2, 7:3 and 2:1 resonances with Jupiter
  while (main.length < 1100) { const a = 2.1 + 1.25 * Math.pow(r(), 0.85); if (gaps.some((g) => Math.abs(a - g) < 0.028) || a > 3.3) continue; main.push([a, 0.2 * r() * r(), Math.abs(r.g()) * 7, r() * 360, r() * 360, r() * 360]); }
  for (let k = 0; k < 360; k++) trojans.push([5.203 + 0.08 * r.g(), (k % 2 ? 60 : -60) + 13 * r.g(), Math.abs(r.g()) * 11, r() * 360]); // [a, offset from Jupiter, i, Ω]
  for (let k = 0; k < 900; k++) {
    const u = r();
    if (u < 0.28) kuiper.push([39.4 + 0.25 * r.g(), 0.1 + 0.2 * r(), Math.abs(r.g()) * 11, r() * 360, r() * 360, r() * 360]); // plutinos (3:2 with Neptune)
    else if (u < 0.85) kuiper.push([42 + 6 * r(), 0.08 * r(), Math.abs(r.g()) * (r() < 0.6 ? 2.5 : 12), r() * 360, r() * 360, r() * 360]); // classical belt, cold and hot
    else kuiper.push([50 + 60 * r() * r(), 0.3 + 0.35 * r(), Math.abs(r.g()) * 16, r() * 360, r() * 360, r() * 360]); // scattered disc
  }
  return { main, kuiper, trojans };
}
function beltXYZ(p, d) {
  const [a, e, i, Om, varpi, L0] = p, n = 0.9856076686 / Math.pow(a, 1.5), L = (L0 + n * d) * RAD, Mx = L - varpi * RAD;
  const lam = L + 2 * e * Math.sin(Mx), rr = a * (1 - e * Math.cos(Mx)), z = rr * Math.sin(i * RAD) * Math.sin(lam - Om * RAD);
  return [rr * Math.cos(lam), rr * Math.sin(lam), z];
}

/* the Milky Way seen from outside (illustration): 4-arm logarithmic spiral, pitch 12°, bar, bulge and disc; the Sun 26,700 ly from the
   centre between the Sagittarius and Perseus arms. Galactic frame from the IAU galactic centre and north pole directions. */
function makeMilkyWay() {
  const r = czRng(1977), gc = norm([-0.05488, -0.99382, -0.09647]), Z = norm([-0.86767, -0.00035, 0.49714]), X = norm(add(gc, Z, -dot(gc, Z))), Y = cross(Z, X);
  const R0 = 26700, C = scale(X, R0), tp = Math.tan(12 * RAD), pts = [], typ = [];
  const put = (R, phi, z, t) => { const u = add(scale(X, -Math.cos(phi)), Y, Math.sin(phi)), v = add(add(C, u, R), Z, z); pts.push(v[0] * AU_LY, v[1] * AU_LY, v[2] * AU_LY); typ.push(t); };
  for (let k = 0; k < 4; k++) for (let j = 0; j < 1100; j++) { const R = 10000 * Math.pow(5.2, r()), phi = (k * Math.PI) / 2 - Math.log(R / 22600) / tp + 0.11 * r.g(); put(Math.max(3000, R + 900 * r.g()), phi, 280 * r.g(), 0); }
  for (let j = 0; j < 700; j++) { const R = -11000 * Math.log(1 - 0.95 * r()), phi = r() * 6.2832; put(R, phi, 500 * r.g(), 1); }
  const bar = 27 * RAD; for (let j = 0; j < 600; j++) { const s = 15000 * (2 * r() - 1), w = 2200 * r.g(); const u = add(scale(X, -Math.cos(bar)), Y, Math.sin(bar)), v = add(add(add(C, u, s), cross(Z, u), w), Z, 900 * r.g()); pts.push(v[0] * AU_LY, v[1] * AU_LY, v[2] * AU_LY); typ.push(2); }
  for (let j = 0; j < 500; j++) put(Math.abs(3200 * r.g()), r() * 6.2832, 2200 * r.g(), 2);
  // dust lanes on the inner (concave) edges of the arms, and star-forming (H II) regions along them
  for (let k = 0; k < 4; k++) for (let j = 0; j < 500; j++) { const R = 10000 * Math.pow(5.2, r()), phi = (k * Math.PI) / 2 - Math.log(R / 22600) / tp + 0.05 * r.g(); put(Math.max(3000, R * 0.9 + 350 * r.g()), phi, 120 * r.g(), 3); }
  for (let k = 0; k < 4; k++) for (let j = 0; j < 45; j++) { const R = 12000 * Math.pow(4, r()), phi = (k * Math.PI) / 2 - Math.log(R / 22600) / tp + 0.06 * r.g(); put(R + 500 * r.g(), phi, 100 * r.g(), 4); }
  return { p: new Float64Array(pts), t: new Uint8Array(typ), C: scale(C, AU_LY), G: [X, Y, Z] }; // G: galactic axes (to the centre, l = 90°, north pole)
}

/* Oort cloud (illustration): 2,000–100,000 AU, the inner (Hills) part flattened towards the ecliptic */
function makeOort() { const r = czRng(1950), out = []; for (let k = 0; k < 1500; k++) { const R = 2000 * Math.pow(50, r()), z = 2 * r() - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z), f = R < 20000 ? 0.45 : 1; out.push(R * q * Math.cos(a), R * q * Math.sin(a), R * z * f); } return new Float64Array(out); }

/* cosmic web beyond the 2MRS survey (illustration): random nodes joined to their nearest neighbours, galaxies strewn along the filaments */
function makeWeb() {
  const r = czRng(1965), N = 220, nodes = [];
  while (nodes.length < N) { const R = 1.6e9 + (LY_EDGE * 0.97 - 1.6e9) * Math.cbrt(r()), z = 2 * r() - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); nodes.push([R * q * Math.cos(a), R * q * Math.sin(a), R * z]); }
  const pts = [];
  for (const A of nodes) {
    const near = nodes.map((B) => [B === A ? Infinity : Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), B]).sort((x, y) => x[0] - y[0]).slice(0, 3).map((x) => x[1]); // distances once, not in every comparison
    for (const B of near) { const L = len3(add(B, A, -1)), n = Math.min(60, Math.round(L / 6e8)); for (let k = 0; k < n; k++) { const t = r(), sp = 1.5e8 * (1 + 2 * Math.sin(Math.PI * t)); pts.push(A[0] + (B[0] - A[0]) * t + sp * r.g(), A[1] + (B[1] - A[1]) * t + sp * r.g(), A[2] + (B[2] - A[2]) * t + sp * r.g()); } }
    for (let k = 0; k < 14; k++) pts.push(A[0] + 2e8 * r.g(), A[1] + 2e8 * r.g(), A[2] + 2e8 * r.g());
  }
  return new Float64Array(pts.map((x) => x * AU_LY));
}

/* the named bright stars where they are: direction from the star catalogue, distance, class and radius from the Wikipedia star
 * boxes (BSC_DIST). The nearest ones are already in COSMOS_STARS: those only get the class and radius. */
function farStars(cz, sky) {
  const near = new Map(cz.stars.map((s) => [typeof s.n === "string" ? s.n : s.n.en, s])), alias = { "Rigil Kentaurus": "Alpha Centauri" }, c = Math.cos(E2000), sn = Math.sin(E2000);
  for (const [k, ly, sp, rad, cls, art] of BSC_DIST) {
    const st = sky[k]; if (!st?.n) continue; const had = near.get(alias[st.n] || st.n);
    if (had) { had.rad = rad || had.rad; had.cls = cls; had.art = art; continue; }
    const e = st.v, d = ly * AU_LY; // equatorial → ecliptic
    cz.stars.push({ n: st.n, v: [e[0] * d, (e[1] * c + e[2] * sn) * d, (-e[1] * sn + e[2] * c) * d], ly, sp, rad, cls, art, far: true });
  }
  cz.far = true;
}

/* how the larger Local Group galaxies lie: position angle of the major axis on the sky (° from north through east) and the
 * disc's inclination (°), published values (M31 Walterbos & Kennicutt 1987; M33 Corbelli & Salucci 2000; LMC van der Marel &
 * Kallivayalil 2014; SMC Stanimirović et al. 2004; M110, M32 from their axis ratios). Which edge is nearer is not resolved here.
 * The rest, mostly dwarf spheroidals, stay round. */
const LG_TILT = { "Andromeda Galaxy": [38, 77], "Triangulum Galaxy": [23, 55], "Large Magellanic Cloud": [150, 35], "Small Magellanic Cloud": [45, 60], M110: [170, 60], M32: [170, 37] };
function lgAxes(ga) {
  if (ga.ax !== undefined) return ga.ax;
  const T = LG_TILT[typeof ga.n === "string" ? ga.n : ga.n.en]; if (!T) return (ga.ax = null);
  const c = Math.cos(E2000), s = Math.sin(E2000), toEq = (v) => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c], toEcl = (v) => [v[0], v[1] * c + v[2] * s, -v[1] * s + v[2] * c];
  const u = norm(toEq(ga.v)), E = norm(cross([0, 0, 1], u)), N = cross(u, E), pa = T[0] * RAD, inc = T[1] * RAD;
  const A = add(scale(N, Math.cos(pa)), scale(E, Math.sin(pa))), B = add(scale(N, -Math.sin(pa)), scale(E, Math.cos(pa))), n = add(scale(u, Math.cos(inc)), scale(B, Math.sin(inc)));
  return (ga.ax = [toEcl(A), toEcl(cross(n, A))]); // two axes in the disc's plane
}

/* Galaxies of the 2MASS Redshift Survey (Huchra et al. 2012, ApJS 199, 26), fetched by the browser from VizieR, at CDS or a
 * mirror, the first time the cosmic zoom needs them; the catalogue is not shipped with the card. Two queries pick the
 * galaxies whose 2MASS name ends in 3 or 7, a spatially random fifth, of which 7,000 are kept. Distance = cz / H0
 * (H0 = 70 km/s/Mpc). The derived positions, rounded to a million light years, stay cached in this browser for 30 days. */
const GAL_HOSTS = ["https://vizier.cds.unistra.fr", "https://vizier.idia.ac.za", "https://vizier.cfa.harvard.edu", "http://vizier.china-vo.org", "http://vizier.nao.ac.jp"];
const GAL_KEY = "home-space-view:2mrs";
async function load2MRS() {
  try { const c = JSON.parse(localStorage.getItem(GAL_KEY) || "null"); if (c && Date.now() - c.at < 30 * 864e5) return decodeI16(c.b); } catch (e) { /* private mode */ }
  const q = (d) => `/viz-bin/asu-tsv?-source=J/ApJS/199/26/table3&-out=RAJ2000,DEJ2000,cz&-out.max=unlimited&cz=600..30000&ID=*${d}`;
  let last = ""; try { last = localStorage.getItem(GAL_KEY + ":host") || ""; } catch (e) { /* private mode */ }
  for (const h of [...new Set([last, ...GAL_HOSTS].filter(Boolean))]) { // the host that answered last time first: a mirror stays fast while CDS is down
    if (h.startsWith("http:") && location.protocol === "https:") continue; // a secure page may not fetch over plain http
    try {
      const get = (d) => fetch(h + q(d), AbortSignal.timeout ? { signal: AbortSignal.timeout(45000) } : {}).then((r) => (r.ok ? r.text() : ""));
      const rows = [];
      for (const txt of await Promise.all([get(3), get(7)])) for (const l of txt.split("\n")) { const f = l.split("\t"), ra = +f[0], de = +f[1], cz = +f[2]; if (l && l[0] !== "#" && f.length >= 3 && Number.isFinite(ra) && Number.isFinite(de) && cz >= 600 && cz <= 30000) rows.push([ra, de, cz]); }
      if (rows.length < 2000) continue; // an error page or a partial answer: try the next host
      let seed = 2012; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
      const keep = rows.slice(0, 7000), g = new Int16Array(keep.length * 3), c = Math.cos(E2000), s = Math.sin(E2000);
      keep.forEach(([ra, de, cz], i) => { const d = (cz / 70) * 3.26156, v = scale(ll2v(de, ra), d); g[i * 3] = Math.round(v[0]); g[i * 3 + 1] = Math.round(v[1] * c + v[2] * s); g[i * 3 + 2] = Math.round(-v[1] * s + v[2] * c); });
      try { let bin = ""; const b = new Uint8Array(g.buffer); for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]); localStorage.setItem(GAL_KEY, JSON.stringify({ at: Date.now(), b: btoa(bin) })); } catch (e) { /* full or private: fetch again next time */ }
      try { localStorage.setItem(GAL_KEY + ":host", h); } catch (e) { /* private mode */ }
      return g;
    } catch (e) { /* unreachable or too slow: next host */ }
  }
  return null;
}
const galAU = (g16) => { const gal = new Float64Array(g16.length); for (let i = 0; i < g16.length; i++) gal[i] = g16[i] * AU_MLY; return gal; };

function buildCosmos() {
  const gal = new Float64Array(0); // filled when load2MRS() answers
  return {
    stars: COSMOS_STARS.map(([n, x, y, z, ly, sp]) => ({ n, v: [x * AU_LY, y * AU_LY, z * AU_LY], ly, sp })),
    local: COSMOS_LOCAL.map(([n, x, y, z, mly, kly]) => ({ n, v: [x * AU_MLY, y * AU_MLY, z * AU_MLY], mly, kly })),
    clusters: COSMOS_CLUSTERS.map(([n, x, y, z, mly]) => ({ n, v: [x * AU_MLY, y * AU_MLY, z * AU_MLY], mly })),
    gal, belts: makeBelts(), mw: makeMilkyWay(), oort: makeOort(), web: null, // the web is built the first time it is needed
  };
}
