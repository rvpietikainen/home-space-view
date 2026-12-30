/* ------------------------------------------------------------ vectors */
const RAD = Math.PI / 180, DEG = 180 / Math.PI, R_EARTH = 6371;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const norm = (v) => { const l = len3(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// body-fixed unit vector: x = (0°N, 0°E), y = (0°N, 90°E), z = north pole
const ll2v = (lat, lon) => { const a = lat * RAD, b = lon * RAD; return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]; };
const v2ll = (v) => [Math.asin(clamp(v[2] / (len3(v) || 1), -1, 1)) * DEG, Math.atan2(v[1], v[0]) * DEG];
const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-6) return b; const s = Math.sin(w); return add(scale(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s); };
const wrap360 = (x) => ((x % 360) + 360) % 360, wrap180 = (x) => wrap360(x + 180) - 180;
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
const gcDist = (la1, lo1, la2, lo2) => Math.acos(clamp(dot(ll2v(la1, lo1), ll2v(la2, lo2)), -1, 1)) * R_EARTH;

/* ----------------------------------------------------------- astronomy
 * Low-precision formulas: Astronomical Almanac (Sun), Meeus "Astronomical Algorithms" ch. 47 (main Moon terms)
 * and ch. 53 (optical libration). Accurate to a fraction of a degree, which is what a globe needs. */
const days = (ms) => ms / 864e5 + 2440587.5 - 2451545.0;
const gmst = (d) => wrap360(280.46061837 + 360.98564736629 * d);
const obliq = (d) => (23.439 - 3.6e-7 * d) * RAD;
function sunPos(d) {
  const g = wrap360(357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = wrap360(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)), e = obliq(d), l = L * RAD;
  const dist = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
  return { lon: L, dist: dist * 149597870.7, ra: wrap360(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) * DEG), dec: Math.asin(Math.sin(e) * Math.sin(l)) * DEG };
}
function moonPos(d) {
  const L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
  const D = (297.85 + 12.190749 * d) * RAD, Ms = (357.529 + 0.98560028 * d) * RAD;
  const lon = wrap360(L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F));
  const lat = 5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F);
  const dist = 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D);
  const e = obliq(d), l = lon * RAD, b = lat * RAD;
  const ra = wrap360(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) * DEG);
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) * DEG;
  return { lon, lat, dist, ra, dec, F: wrap360(F * DEG) };
}
const bodyVec = (p, d) => ll2v(p.dec, wrap180(p.ra - gmst(d))); // direction in Earth-fixed coordinates
const elongation = (d) => wrap360(moonPos(d).lon - sunPos(d).lon);
function altitude(d, lat, lon, p) {
  const H = (gmst(d) + lon - p.ra) * RAD, f = lat * RAD, de = p.dec * RAD;
  return Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H)) * DEG;
}
const sunElevation = (d, lat, lon) => altitude(d, lat, lon, sunPos(d));
function riseSet(ms, altFn, h0, step = 300e3) {
  const m = new Date(ms); m.setHours(0, 0, 0, 0); const t0 = m.getTime();
  let rise = null, set = null, prev = altFn(t0), allUp = prev > h0, allDown = !allUp;
  for (let t = t0 + step; t <= t0 + 864e5; t += step) {
    const e = altFn(t), x = t - (step * (e - h0)) / (e - prev);
    if (e > h0) allDown = false; else allUp = false;
    if (prev <= h0 && e > h0 && rise == null) rise = x;
    if (prev > h0 && e <= h0 && set == null) set = x;
    prev = e;
  }
  return { rise, set, allUp, allDown };
}
const sunTimes = (ms, lat, lon) => riseSet(ms, (t) => sunElevation(days(t), lat, lon), -0.833, 120e3);
const moonTimes = (ms, lat, lon) => riseSet(ms, (t) => { const d = days(t); return altitude(d, lat, lon, moonPos(d)); }, 0.125, 300e3);
// next time the Moon-Sun elongation reaches `target` degrees (0 new, 90 first quarter, 180 full, 270 last quarter)
function nextPhase(ms, target) {
  const f = (t) => wrap180(elongation(days(t)) - target);
  let t = ms, a = f(t);
  for (let i = 0; i < 31 * 4; i++) {
    const t1 = t + 6 * 36e5, b = f(t1);
    if (a < 0 && b >= 0 && b - a < 90) { let lo = t, hi = t1; for (let k = 0; k < 30; k++) { const c = (lo + hi) / 2; if (f(c) < 0) lo = c; else hi = c; } return (lo + hi) / 2; }
    t = t1; a = b;
  }
  return null;
}
// sub-Earth point (optical libration) and sub-solar point on the Moon, selenographic degrees (Meeus ch. 53)
function moonOrientation(d) {
  const m = moonPos(d), s = sunPos(d), I = 1.54242 * RAD, Om = 125.0445479 - 0.0529539 * d;
  const sel = (lam, bet) => {
    const W = (lam - Om) * RAD, b = bet * RAD;
    const A = Math.atan2(Math.sin(W) * Math.cos(b) * Math.cos(I) - Math.sin(b) * Math.sin(I), Math.cos(W) * Math.cos(b)) * DEG;
    return [Math.asin(-Math.sin(W) * Math.cos(b) * Math.sin(I) - Math.sin(b) * Math.cos(I)) * DEG, wrap180(A - m.F)];
  };
  const k = m.dist / s.dist;
  const lamH = s.lon + 180 + k * DEG * Math.cos(m.lat * RAD) * Math.sin((s.lon - m.lon) * RAD), betH = k * m.lat;
  return { earth: sel(m.lon, m.lat), sun: sel(lamH, betH) };
}

/* ------------------------------------------------------- Moon features
 * Names: IAU (Gazetteer of Planetary Nomenclature, USGS, public domain). Coordinates and dates are facts. */
const MOON_FEATURES = [
  ["Oceanus Procellarum", 20.7, -56.7, 0], ["Mare Imbrium", 32.8, -15.6, 0], ["Mare Serenitatis", 27.3, 18.4, 0], ["Mare Tranquillitatis", 8.4, 30.8, 0],
  ["Mare Crisium", 16.2, 59.1, 0], ["Mare Fecunditatis", -7.8, 53.7, 0], ["Mare Nectaris", -15.2, 35.5, 0], ["Mare Nubium", -21.3, -16.6, 0],
  ["Mare Humorum", -24.5, -39.0, 0], ["Mare Frigoris", 57.6, 1.4, 0], ["Mare Vaporum", 13.2, 4.1, 1], ["Mare Orientale", -19.9, -94.7, 1],
  ["Mare Moscoviense", 27.3, 148.1, 1], ["South Pole–Aitken", -53, -169, 1],
  ["Tycho", -43.3, -11.2, 1], ["Copernicus", 9.6, -20.1, 1], ["Kepler", 8.1, -38.0, 2], ["Aristarchus", 23.7, -47.4, 2], ["Plato", 51.6, -9.4, 2],
  ["Clavius", -58.6, -14.7, 2], ["Grimaldi", -5.5, -68.3, 2], ["Langrenus", -8.9, 61.1, 2], ["Shackleton", -89.7, 129.8, 2], ["Von Kármán", -44.8, 175.9, 2],
];
// name, lat, lon, date, agency, crewed
const MOON_SITES = [
  ["Apollo 11", 0.674, 23.473, "1969-07-20", "NASA", 1], ["Apollo 12", -3.012, -23.422, "1969-11-19", "NASA", 1], ["Apollo 14", -3.645, -17.471, "1971-02-05", "NASA", 1],
  ["Apollo 15", 26.132, 3.634, "1971-07-30", "NASA", 1], ["Apollo 16", -8.973, 15.5, "1972-04-21", "NASA", 1], ["Apollo 17", 20.191, 30.772, "1972-12-11", "NASA", 1],
  ["Luna 9", 7.08, -64.37, "1966-02-03", "USSR", 0], ["Surveyor 1", -2.47, -43.34, "1966-06-02", "NASA", 0], ["Luna 16", -0.68, 56.3, "1970-09-20", "USSR", 0],
  ["Luna 17 · Lunokhod 1", 38.24, -35.0, "1970-11-17", "USSR", 0], ["Luna 21 · Lunokhod 2", 25.85, 30.45, "1973-01-15", "USSR", 0], ["Luna 24", 12.71, 62.21, "1976-08-18", "USSR", 0],
  ["Chang'e 3", 44.12, -19.51, "2013-12-14", "CNSA", 0], ["Chang'e 4", -45.44, 177.6, "2019-01-03", "CNSA", 0], ["Chang'e 5", 43.06, -51.92, "2020-12-01", "CNSA", 0],
  ["Chang'e 6", -41.64, -153.99, "2024-06-01", "CNSA", 0], ["Chandrayaan-3", -69.37, 32.32, "2023-08-23", "ISRO", 0], ["SLIM", -13.32, 25.25, "2024-01-19", "JAXA", 0],
  ["IM-1 Odysseus", -80.13, 1.44, "2024-02-22", "Intuitive Machines / NASA", 0], ["Blue Ghost M1", 18.56, 61.81, "2025-03-02", "Firefly / NASA", 0],
];
