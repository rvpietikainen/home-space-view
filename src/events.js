/* ------------------------------------------------------------- Mars
 * Mars24 algorithm: M. Allison and M. McEwen, "A post-Pathfinder evaluation of areocentric solar coordinates
 * with improved timing recipes for Mars seasons/days", Planetary and Space Science 48 (2000) 215–235.
 * Rotation model for the Earth-facing side: IAU WGCCRE 2000 (α0 = 317.68143°, δ0 = 52.88650°, W = 176.630° + 350.89198226°/d). */
const TT_UTC = 69.2; // seconds; TT − UTC around 2025–2030
const MARS_PBS = [[0.0071, 2.2353, 49.409], [0.0057, 2.7543, 168.173], [0.0039, 1.1177, 191.837], [0.0037, 15.7866, 21.736], [0.0021, 2.1354, 15.704], [0.002, 2.4694, 95.528], [0.0018, 32.8493, 49.095]];
function marsTime(ms) {
  const dt = (ms + TT_UTC * 1000) / 864e5 + 2440587.5 - 2451545.0; // TT days from J2000
  const M = (19.3871 + 0.52402073 * dt) * RAD, aFMS = 270.3871 + 0.524038496 * dt;
  const pbs = MARS_PBS.reduce((s, [A, tau, phi]) => s + A * Math.cos(((0.985626 * dt) / tau + phi) * RAD), 0);
  const nuM = (10.691 + 3e-7 * dt) * Math.sin(M) + 0.623 * Math.sin(2 * M) + 0.05 * Math.sin(3 * M) + 0.005 * Math.sin(4 * M) + 0.0005 * Math.sin(5 * M) + pbs;
  const Ls = wrap360(aFMS + nuM), l = Ls * RAD;
  const eot = 2.861 * Math.sin(2 * l) - 0.071 * Math.sin(4 * l) + 0.002 * Math.sin(6 * l) - nuM; // degrees
  const msd = (dt - 4.5) / 1.0274912517 + 44796.0 - 0.0009626, mst = wrap360(msd * 360) / 15; // hours at the prime meridian
  const subSolarLonW = wrap360(mst * 15 + eot + 180), dec = Math.asin(0.42565 * Math.sin(l)) * DEG + 0.25 * Math.sin(l);
  return { Ls, msd, mst, eot, sun: [dec, wrap180(-subSolarLonW)], ltst: (lonE) => wrap360(mst * 15 + lonE + eot) / 15 };
}
// ecliptic J2000 -> equatorial J2000
const E2000 = 23.4392911 * RAD;
const ecl2eq = (v) => [v[0], v[1] * Math.cos(E2000) - v[2] * Math.sin(E2000), v[1] * Math.sin(E2000) + v[2] * Math.cos(E2000)];
// direction (equatorial J2000) -> planetocentric [lat, east lon] on Mars at TT day d
function marsBodyLL(u, d) {
  const T = d / 36525, a0 = (317.68143 - 0.1061 * T) * RAD, d0 = (52.8865 - 0.0609 * T) * RAD, W = wrap360(176.63 + 350.89198226 * d) * RAD;
  const P = [Math.cos(d0) * Math.cos(a0), Math.cos(d0) * Math.sin(a0), Math.sin(d0)], node = norm(cross([0, 0, 1], P)), y0 = cross(P, node);
  const x = dot(u, node), y = dot(u, y0), z = dot(u, P), lon = Math.atan2(y, x) - W;
  return [Math.asin(clamp(z / len3(u), -1, 1)) * DEG, wrap180(lon * DEG)];
}
function marsView(ms) {
  const d = (ms + TT_UTC * 1000) / 864e5 + 2440587.5 - 2451545.0, E = planetXYZ(PLANETS[2], d);
  let Mv = planetXYZ(PLANETS[3], d), dist = len3(add(E, Mv, -1)), lt = (dist * 149597870.7) / 299792.458 / 86400;
  Mv = planetXYZ(PLANETS[3], d - lt); dist = len3(add(E, Mv, -1)); lt = (dist * 149597870.7) / 299792.458 / 86400; // light time
  const toEarth = ecl2eq(add(E, Mv, -1)), toSun = ecl2eq(scale(Mv, -1));
  const phase = Math.acos(clamp(dot(norm(toEarth), norm(toSun)), -1, 1)); // Sun–Mars–Earth angle
  return { earth: marsBodyLL(toEarth, d - lt), sunIAU: marsBodyLL(toSun, d - lt), dist, lt: lt * 86400, lit: (1 + Math.cos(phase)) / 2, r: len3(Mv) };
}
// planetocentric east longitudes; dates are landing dates (UTC)
const MARS_SITES = [
  ["Mars 3", -45, -158, "1971-12-02", "USSR", false], ["Viking 1", 22.27, -47.95, "1976-07-20", "NASA", false], ["Viking 2", 47.64, 134.29, "1976-09-03", "NASA", false],
  ["Mars Pathfinder", 19.13, -33.22, "1997-07-04", "NASA", false], ["Spirit", -14.57, 175.47, "2004-01-04", "NASA", false], ["Opportunity", -1.95, -5.53, "2004-01-25", "NASA", false],
  ["Phoenix", 68.22, -125.75, "2008-05-25", "NASA", false], ["Curiosity", -4.59, 137.44, "2012-08-06", "NASA", true], ["InSight", 4.5, 135.62, "2018-11-26", "NASA", false],
  ["Perseverance", 18.44, 77.45, "2021-02-18", "NASA", true], ["Zhurong", 25.07, 109.93, "2021-05-14", "CNSA", false],
];
// IAU names; kind 0 = large region, 1 = volcano/canyon/crater, 2 = smaller
const MARS_FEATURES = [
  ["Olympus Mons", 18.65, -133.8, 0], ["Valles Marineris", -13.9, -59.2, 0], ["Hellas Planitia", -42.4, 70.5, 0], ["Argyre Planitia", -49.7, -44, 0], ["Utopia Planitia", 46.7, 117.5, 0],
  ["Acidalia Planitia", 49.8, -21, 0], ["Amazonis Planitia", 24.8, -164, 0], ["Syrtis Major Planum", 8.4, 69.5, 0], ["Planum Boreum", 87, 15, 0], ["Planum Australe", -84, 160, 0],
  ["Arsia Mons", -8.26, -120.1, 1], ["Pavonis Mons", 1.48, -112.96, 1], ["Ascraeus Mons", 11.92, -104.08, 1], ["Elysium Mons", 25.02, 147.21, 1], ["Alba Mons", 40.47, -109.6, 1],
  ["Chryse Planitia", 28.4, -40.3, 1], ["Isidis Planitia", 12.9, 87, 1], ["Meridiani Planum", 0.2, -2.5, 1], ["Noctis Labyrinthus", -6.9, -102.6, 1],
  ["Gale", -5.4, 137.8, 2], ["Jezero", 18.38, 77.58, 2],
];

/* ------------------------------------------------------------- eclipses
 * J. Meeus, Astronomical Algorithms (2nd ed.), chapter 54. Times are TT − ΔT; type and γ, no local circumstances. */
function eclipseAt(k) {
  const T = k / 1236.85, r = (x) => wrap360(x) * RAD;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 1.5e-7 * T ** 3 + 7.3e-10 * T ** 4;
  const M = r(2.5534 + 29.1053567 * k - 0.0000014 * T * T - 1.1e-7 * T ** 3), Mp = r(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 5.8e-8 * T ** 4);
  const F = r(160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 1.1e-8 * T ** 4), Om = r(124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3);
  if (Math.abs(Math.sin(F)) > 0.36) return null;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T, F1 = F - 0.02665 * RAD * Math.sin(Om), A1 = r(299.77 + 0.107408 * k - 0.009173 * T * T), S = Math.sin, C = Math.cos;
  const solar = Math.abs(k % 1) < 0.25;
  jde += (solar ? -0.4075 * S(Mp) + 0.1721 * E * S(M) : -0.4065 * S(Mp) + 0.1727 * E * S(M)) + 0.0161 * S(2 * Mp) - 0.0097 * S(2 * F1) + 0.0073 * E * S(Mp - M) - 0.005 * E * S(Mp + M)
    - 0.0023 * S(Mp - 2 * F1) + 0.0021 * E * S(2 * M) + 0.0012 * S(Mp + 2 * F1) + 0.0006 * E * S(2 * Mp + M) - 0.0004 * S(3 * Mp) - 0.0003 * E * S(M + 2 * F1) + 0.0003 * S(A1)
    - 0.0002 * E * S(M - 2 * F1) - 0.0002 * E * S(2 * Mp - M) - 0.0002 * S(Om);
  const P = 0.207 * E * S(M) + 0.0024 * E * S(2 * M) - 0.0392 * S(Mp) + 0.0116 * S(2 * Mp) - 0.0073 * E * S(Mp + M) + 0.0067 * E * S(Mp - M) + 0.0118 * S(2 * F1);
  const Q = 5.2207 - 0.0048 * E * C(M) + 0.002 * E * C(2 * M) - 0.3299 * C(Mp) - 0.006 * E * C(Mp + M) + 0.0041 * E * C(Mp - M);
  const W = Math.abs(C(F1)), g = (P * C(F1) + Q * S(F1)) * (1 - 0.0048 * W), u = 0.0059 + 0.0046 * E * C(M) - 0.0182 * C(Mp) + 0.0004 * C(2 * Mp) - 0.0005 * C(M + Mp);
  const t = (jde - 2440587.5) * 864e5 - TT_UTC * 1000, ag = Math.abs(g);
  if (solar) {
    if (ag > 1.5433 + u) return null;
    const type = ag > 0.9972 ? "partial" : u < 0 ? "total" : u > 0.0047 ? "annular" : u < 0.00464 * Math.sqrt(1 - g * g) ? "hybrid" : "annular";
    return { kind: "solar", type, t, gamma: g };
  }
  const pen = (1.5573 + u - ag) / 0.545, umb = (1.0128 - u - ag) / 0.545;
  if (pen <= 0) return null;
  return { kind: "lunar", type: umb >= 1 ? "total" : umb > 0 ? "partial" : "penumbral", t, gamma: g, mag: umb > 0 ? umb : pen };
}
function eclipses(ms, n = 4) {
  const out = [], k0 = Math.floor(((ms / 864e5 + 2440587.5 - 2451550.09766) / 29.530588861) * 2) / 2 - 0.5;
  for (let k = k0; out.length < n && k < k0 + 60; k += 0.5) { const e = eclipseAt(k); if (e && e.t > ms - 3 * 36e5) out.push(e); }
  return out;
}

/* ------------------------------------------------------------- meteor showers
 * Peak solar longitude (J2000), zenithal hourly rate, radiant RA/Dec: IMO working list of visual meteor showers. */
const METEORS = [
  ["Quadrantids", 283.15, 80, 230, 49], ["Lyrids", 32.32, 18, 271, 34], ["Eta Aquariids", 45.5, 50, 338, -1], ["Southern Delta Aquariids", 127, 25, 340, -16],
  ["Perseids", 140.0, 100, 48, 58], ["Draconids", 195.4, 10, 262, 54], ["Orionids", 208, 20, 95, 16], ["Leonids", 235.27, 15, 152, 22],
  ["Geminids", 262.2, 150, 112, 33], ["Ursids", 270.7, 10, 217, 76],
];
// first time after ms when the Sun's ecliptic longitude reaches lam (degrees); low-precision Sun, good to a few hours
function sunLonTime(ms, lam) {
  let t = ms; const step = 864e5;
  for (let i = 0; i < 400; i++) { const a = wrap180(sunPos(days(t)).lon - lam), b = wrap180(sunPos(days(t + step)).lon - lam); if (a < 0 && b >= 0) { let lo = t, hi = t + step; for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (wrap180(sunPos(days(m)).lon - lam) < 0) lo = m; else hi = m; } return (lo + hi) / 2; } t += step; }
  return null;
}
const nextShowers = (ms, n = 3) => METEORS.map((m) => ({ m, t: sunLonTime(ms - 864e5, m[1]) })).filter((x) => x.t).sort((a, b) => a.t - b.t).slice(0, n);
const nextSeasons = (ms) => [0, 90, 180, 270].map((lam) => ({ lam, t: sunLonTime(ms, lam) })).filter((x) => x.t).sort((a, b) => a.t - b.t);

/* ------------------------------------------------------------- planets in tonight's sky */
function altAz(d, lat, lon, p) {
  const H = (gmst(d) + lon - p.ra) * RAD, f = lat * RAD, de = p.dec * RAD;
  const alt = Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H) * Math.cos(de), Math.cos(f) * Math.sin(de) - Math.sin(f) * Math.cos(de) * Math.cos(H));
  return [alt * DEG, wrap360(az * DEG)];
}
// for Mercury..Saturn: first window in the next 24 h with the Sun below −6° and the planet above 5°
function planetsTonight(ms, lat, lon) {
  const out = [];
  for (const i of [0, 1, 3, 4, 5]) {
    let start = null, end = null, best = -90, bestAz = 0;
    for (let t = ms; t < ms + 24 * 36e5; t += 10 * 60e3) {
      const d = days(t), ok = sunElevation(d, lat, lon) < -6 && altAz(d, lat, lon, planetSky(PLANETS[i], d))[0] > 5;
      if (ok) { if (start == null) start = t; end = t; const [a, z] = altAz(d, lat, lon, planetSky(PLANETS[i], d)); if (a > best) { best = a; bestAz = z; } } else if (start != null) break;
    }
    if (start != null) out.push({ i, start, end, alt: best, az: bestAz });
  }
  return out.sort((a, b) => a.start - b.start);
}
// next opposition of an outer planet (geocentric longitude 180° from the Sun)
function nextOpposition(i, ms) {
  const el = (t) => { const d = days(t), g = add(planetXYZ(PLANETS[i], d), planetXYZ(PLANETS[2], d), -1); return wrap180(Math.atan2(g[1], g[0]) * DEG - sunPos(d).lon - 180); };
  let t = ms, a = el(t);
  for (let k = 0; k < 900; k++) { const b = el(t + 864e5); if (a > 0 && b <= 0 && a - b < 90) return t + (864e5 * a) / (a - b); a = b; t += 864e5; } // retrograde through 0; the ±180 jump is conjunction
  return null;
}

/* ------------------------------------------------------------- star frames
 * Rows of a matrix that turns an equatorial J2000 unit vector into the frame a scene is drawn in. Precession since
 * J2000 (about 0.4°) is ignored. Body frames use the IAU WGCCRE rotation elements (Moon: mean rotation only). */
function bodyAxes(a0, d0, W) {
  const P = [Math.cos(d0) * Math.cos(a0), Math.cos(d0) * Math.sin(a0), Math.sin(d0)], node = norm(cross([0, 0, 1], P)), y0 = cross(P, node), c = Math.cos(W), s = Math.sin(W);
  return [add(scale(node, c), y0, s), add(scale(node, -s), y0, c), P];
}
function starFrame(frame, d) {
  if (frame === "earth") { const g = gmst(d) * RAD, c = Math.cos(g), s = Math.sin(g); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; }
  if (frame === "solar") return [[1, 0, 0], [0, Math.cos(E2000), Math.sin(E2000)], [0, -Math.sin(E2000), Math.cos(E2000)]];
  const T = d / 36525;
  if (frame === "mars") return bodyAxes((317.68143 - 0.1061 * T) * RAD, (52.8865 - 0.0609 * T) * RAD, wrap360(176.63 + 350.89198226 * d) * RAD);
  return bodyAxes(269.9949 * RAD, 66.5392 * RAD, wrap360(38.3213 + 13.17635815 * d) * RAD); // Moon
}
const BV_COL = [[-0.1, "#a9c4ff"], [0.15, "#d4e0ff"], [0.45, "#f6f4ff"], [0.75, "#fff1d6"], [1.1, "#ffdcab"], [1.45, "#ffc48a"], [9, "#ffa970"]];
/* colour of starlight with colour index B-V, interpolated between the BV_COL steps */
function bvRGB(bv) {
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), T = BV_COL.slice(0, -1);
  if (bv <= T[0][0]) return T[0][1]; if (bv >= T[T.length - 1][0]) return T[T.length - 1][1];
  const k = T.findIndex((t) => t[0] > bv), [b0, c0] = T[k - 1], [b1, c1] = T[k], w = (bv - b0) / (b1 - b0), A = hx(c0), B = hx(c1);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * w)).join(",")})`;
}
function decodeStars() {
  const bin = atob(BSC), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  const dv = new DataView(b.buffer), out = [], nm = new Map(BSC_NAMES.map(([i, n]) => [i, n]));
  for (let i = 0, k = 0; i + 6 <= b.length; i += 6, k++) {
    const ra = (dv.getUint16(i, true) / 65535) * 360, de = (dv.getInt16(i + 2, true) / 32767) * 90, m = b[i + 4] / 25 - 2, bv = b[i + 5] / 80 - 0.5;
    out.push({ v: ll2v(de, ra), m, c: BV_COL.find((x) => bv < x[0])[1], n: nm.get(k) });
  }
  return out;
}
