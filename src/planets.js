/* ------------------------------------------------------------- planets
 * Keplerian elements and rates per Julian century, J2000 ecliptic: E. M. Standish, "Keplerian Elements for
 * Approximate Positions of the Major Planets" (NASA/JPL, valid 1800–2050). a [AU], e, I, L, ϖ, Ω [deg]. */
const PLANETS = [
  ["mercury", [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081], 2440, "#a9a39b"],
  ["venus", [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418], 6052, "#e8d3a2"],
  ["earth", [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0], 6371, "#4d8dff"],
  ["mars", [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343], 3390, "#d2693c"],
  ["jupiter", [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106], 69911, "#d9b48a"],
  ["saturn", [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794], 58232, "#e3cf98"],
  ["uranus", [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589], 25362, "#9fe0e8"],
  ["neptune", [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664], 24622, "#5b7ff0"],
  ["pluto", [39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684], [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482], 1188, "#c9b8a6"],
];
function keplerXYZ(el, rate, d, Mover) {
  const T = d / 36525, [a, e, I, L, w, O] = el.map((x, i) => x + rate[i] * T);
  const om = (w - O) * RAD, M = Mover != null ? Mover : wrap180(L - w) * RAD, Ir = I * RAD, Or = O * RAD;
  let E = M + e * Math.sin(M); for (let k = 0; k < 10; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const co = Math.cos(om), so = Math.sin(om), cO = Math.cos(Or), sO = Math.sin(Or), cI = Math.cos(Ir), sI = Math.sin(Ir);
  return [(co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp, (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp, so * sI * xp + co * sI * yp];
}
const planetXYZ = (p, d) => keplerXYZ(p[1], p[2], d);
// ecliptic vector -> right ascension / declination (degrees)
function eclToRaDec(v, d) { const e = obliq(d), x = v[0], y = v[1] * Math.cos(e) - v[2] * Math.sin(e), z = v[1] * Math.sin(e) + v[2] * Math.cos(e); return { ra: wrap360(Math.atan2(y, x) * DEG), dec: Math.atan2(z, Math.hypot(x, y)) * DEG }; }
function planetSky(p, d) { const E = planetXYZ(PLANETS[2], d), P = planetXYZ(p, d), g = add(P, E, -1); return { ...eclToRaDec(g, d), dist: len3(g), r: len3(P) }; }
// probe position from the embedded Horizons table (linear interpolation), or null outside its span
function probeXYZ(pr, d) {
  if (!pr.f) { const bin = atob(pr.xyz), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); pr.f = new Float32Array(u8.buffer); }
  const k = (d + 2451545 - pr.jd0) / pr.step, i = Math.floor(k); if (i < 0 || i >= pr.n - 1) return null;
  const t = k - i, f = pr.f, a = i * 3, b = a + 3;
  return [f[a] + (f[b] - f[a]) * t, f[a + 1] + (f[b + 1] - f[a + 1]) * t, f[a + 2] + (f[b + 2] - f[a + 2]) * t];
}
