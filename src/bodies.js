/* ------------------------------------------------------------- bodies you can fly to
 * Radii [km] and rotation models of the IAU Working Group on Cartographic Coordinates and Rotational Elements (Archinal et al. 2018,
 * Celest. Mech. Dyn. Astr. 130:22): pole α0, δ0 [deg] with their rates per Julian century, prime meridian W0 [deg] and its rate [deg/day].
 * Surfaces: NASA Trek mosaics where they exist (Mercury: MESSENGER, Ceres and Vesta: Dawn), Pluto from New Horizons and today's Sun from SDO; the others are drawn from what
 * is known (band latitudes and colours of the giant planets, overall colour of the small bodies) and labelled as illustrations. */
/* van Wijk & Nuij (2003), "Smooth and efficient zooming and panning": over a path of length S the view width w(s) and the pan u(s) keep the
 * perceived speed constant; w0, w1: the half widths at the two ends, D: the distance between their centres, rho: zoom against pan */
function vanWijk(w0, w1, D, rho) {
  const r2 = rho * rho;
  if (!(D > 1e-12 * Math.max(w0, w1))) { const k = Math.sign(Math.log(w1 / w0)) || 1; return { S: Math.abs(Math.log(w1 / w0)) / rho, w: (s) => w0 * Math.exp(k * rho * s), u: () => 0 }; }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * D * D) / (2 * w0 * r2 * D), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * D * D) / (2 * w1 * r2 * D), r0 = -Math.asinh(b0), r1 = -Math.asinh(b1), c0 = Math.cosh(r0), s0 = Math.sinh(r0);
  return { S: (r1 - r0) / rho, w: (s) => (w0 * c0) / Math.cosh(rho * s + r0), u: (s) => (w0 / r2) * (c0 * Math.tanh(rho * s + r0) - s0) };
}
/* the pace of a trip: speeding up over its first ~0.8 s, steady, slowing down over its last ~1.3 s (t: 0..1 of T ms) */
function tripEase(t, T) {
  const a = Math.min(0.22, 800 / T), b = Math.min(0.32, 1300 / T), v = 1 / (1 - a / 2 - b / 2);
  if (t < a) return (v * t * t) / (2 * a);
  if (t < 1 - b) return v * (a / 2 + (t - a));
  const x = t - (1 - b); return v * (a / 2 + (1 - b - a) + x - (x * x) / (2 * b));
}
const trekTile = (body, layer) => (z, r, c) => `https://trek.nasa.gov/tiles/${body}/EQ/${layer}/1.0.0/default/default028mm/${z}/${r}/${c}.jpg`;
const ringBands = () => { // Saturn's rings, in Saturn radii: C, B, Cassini division, A, with the ripples of their brightness
  const out = [], rnd = czRng(1610);
  for (const [a, b, al, col, n] of [[1.239, 1.527, 0.22, "#8c8070", 6], [1.527, 1.95, 0.82, "#dccba6", 10], [1.95, 2.025, 0.08, "#6e6658", 1], [2.025, 2.27, 0.6, "#cbbb96", 7]]) {
    for (let k = 0; k < n; k++) out.push([a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, al * (0.75 + 0.5 * rnd()), col]);
  }
  out.push([2.32, 2.33, 0.25, "#cbbb96"]); // F ring
  return out;
};
const BODY = {
  sun: { r: 695700, rot: [286.13, 0, 63.87, 0, 84.176, 14.1844], look: "star", col: "#ffe7bf" },
  mercury: { r: 2439.4, rot: [281.0103, -0.0328, 61.4155, -0.0049, 329.5988, 6.1385108], look: "trek", tile: trekTile("Mercury", "Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m"), credit: "NASA/JHUAPL/CIW MESSENGER · NASA Trek" },
  venus: { r: 6051.8, rot: [272.76, 0, 67.16, 0, 160.2, -1.4813688], look: "bands", turb: 4, bands: [[90, "#d6c89e"], [60, "#e2d4aa"], [20, "#ebdfb6"], [-20, "#eadcb2"], [-60, "#e0d2a8"], [-90, "#d4c69c"]] },
  jupiter: {
    r: 69911, rot: [268.056595, -0.006499, 64.495303, 0.002413, 284.95, 870.536], look: "bands", turb: 1.2, spot: [-22.5, 40, 7, 4.5, "#c8714c"],
    bands: [[90, "#847e72"], [62, "#a99c86"], [40, "#c9bba0"], [33, "#ddd0b4"], [28.5, "#ddd0b4"], [26, "#a6866a"], [23.5, "#a6866a"], [21, "#e8dbc0"], [18, "#e8dbc0"], [15.5, "#b07c55"], [8.5, "#b88a62"], [6.5, "#ece0c6"], [-5.5, "#efe2c8"], [-8, "#b8845c"], [-18, "#b07a54"], [-20.5, "#e6d9bd"], [-24.5, "#e6d9bd"], [-27, "#a88a6d"], [-31, "#a88a6d"], [-34, "#cfc1a4"], [-45, "#c4b59a"], [-62, "#a69a85"], [-90, "#848072"]],
  },
  saturn: {
    r: 58232, rot: [40.589, -0.036, 83.537, -0.004, 38.9, 810.7939024], look: "bands", turb: 0.8, rings: ringBands(),
    bands: [[90, "#8f9496"], [78, "#a9a58f"], [60, "#c8b88f"], [45, "#d2c294"], [32, "#dccb9c"], [22, "#d9c695"], [12, "#e9d8ab"], [-12, "#ead8aa"], [-22, "#d6c292"], [-35, "#dccb9e"], [-50, "#ccb98d"], [-70, "#b9a985"], [-90, "#a39a85"]],
  },
  uranus: { r: 25362, rot: [257.311, 0, -15.175, 0, 203.81, -501.1600928], look: "bands", turb: 0.5, bands: [[90, "#c4e8ec"], [50, "#b0dfe6"], [0, "#a4d9e1"], [-50, "#a2d6de"], [-90, "#9fd3db"]] },
  neptune: { r: 24622, rot: [299.36, 0, 43.46, 0, 249.978, 541.1397757], look: "bands", turb: 0.8, bands: [[90, "#5a80dc"], [45, "#4b72d2"], [25, "#5b84e0"], [0, "#4f78d8"], [-20, "#3f66c6"], [-30, "#4a72d2"], [-60, "#5a80d8"], [-90, "#6a8ce0"]] },
  pluto: { r: 1188.3, rot: [132.993, 0, -6.163, 0, 302.695, 56.3625225], look: "map", map: null, edge: -31, chunk: "pluto", credit: "NASA/JHUAPL/SwRI New Horizons · USGS", col: "#d2b892", col2: "#a5704f",
    pal: [[0, "#2e1a14"], [0.3, "#6e4330"], [0.55, "#b08866"], [0.8, "#ddc9b0"], [1, "#f6f0e8"]] }, // brightness to colour: dark tholins red-brown, nitrogen ice white
  ceres: { r: 469.7, rot: [291.418, 0, 66.764, 0, 170.65, 952.1532], look: "trek", tile: trekTile("Ceres", "Ceres_Dawn_FC_HAMO_ClrShade_DLR_Global_60ppd_Oct2016"), credit: "NASA/JPL-Caltech/UCLA/MPS/DLR/IDA Dawn · NASA Trek" },
  vesta: { r: 262.7, rot: [309.031, 0, 42.235, 0, 285.39, 1617.3329428], look: "trek", tile: trekTile("Vesta", "Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd"), credit: "NASA/JPL-Caltech/UCLA/MPS/DLR/IDA Dawn · NASA Trek", col: "#a09484" },
  // small bodies by a word of their name: mean radius [km], colour; shapes and surfaces unknown here (illustrations)
  pallas: { r: 256, look: "rock", col: "#9d958c" }, hygiea: { r: 217, look: "rock", col: "#5e5a55" }, eros: { r: 8.4, look: "rock", col: "#a08a6e" },
  apophis: { r: 0.17, look: "rock", col: "#8f857a" }, bennu: { r: 0.245, look: "rock", col: "#3e3b38" }, phaethon: { r: 2.6, look: "rock", col: "#7a746e" },
  eris: { r: 1163, look: "rock", col: "#ecebe6" }, haumea: { r: 798, look: "rock", col: "#e8e6e0" }, makemake: { r: 715, look: "rock", col: "#c9a27e" },
  sedna: { r: 500, look: "rock", col: "#b45a3c" }, gonggong: { r: 615, look: "rock", col: "#b06a4a" }, quaoar: { r: 555, look: "rock", col: "#a97a5e" },
  orcus: { r: 455, look: "rock", col: "#a4a09a" }, halley: { r: 5.5, look: "rock", col: "#2e2b28", col2: "#3d3833" }, encke: { r: 2.4, look: "rock", col: "#2e2b28" },
  churyumov: { r: 2, look: "rock", col: "#2f2c2a", col2: "#45403a" }, swift: { r: 13, look: "rock", col: "#2e2b28" }, tempel: { r: 1.8, look: "rock", col: "#2e2b28" }, pons: { r: 17, look: "rock", col: "#2e2b28" },
};
/* shapes of small bodies measured by spacecraft: one or two ellipsoids [centre, semi-axes] in km fitted to the published size,
 * simplified (the real ones have more hills and hollows). Halley: Giotto, 16 × 8.2 × 7.5 km (Keller et al. 1987); 67P: Rosetta,
 * lobes 4.1 × 3.3 × 1.8 and 2.6 × 2.3 × 1.8 km; Eros: NEAR, 34.4 × 11.2 × 11.2 km; Bennu: OSIRIS-REx, 565 × 535 × 508 m;
 * Haumea: occultation 2017, 2322 × 1704 × 1026 km; Pallas 568 × 532 × 448 km; Vesta and Ceres: Dawn. */
const SHAPES = {
  halley: { src: "Giotto 1986", lump: 0.035, lobes: [[[-3.3, 0, 0], [4.7, 4.1, 3.75]], [[3.6, 0.25, 0.1], [4.4, 3.6, 3.3]]] },
  churyumov: { src: "Rosetta", lump: 0.03, lobes: [[[-0.55, 0, -0.35], [2.05, 1.65, 1.0]], [[1.35, 0, 0.85], [1.3, 1.15, 0.9]]] },
  eros: { src: "NEAR Shoemaker", lump: 0.03, lobes: [[[-7.5, -0.9, 0], [9.7, 5.6, 5.4]], [[7.8, -0.6, 0.2], [9.4, 5.2, 5.2]]] },
  bennu: { src: "OSIRIS-REx", lump: 0.02, lobes: [[[0, 0, 0], [0.2825, 0.2675, 0.254]]] },
  haumea: { src: "2017", lump: 0, lobes: [[[0, 0, 0], [1161, 852, 513]]] },
  pallas: { src: "", lump: 0.01, lobes: [[[0, 0, 0], [284, 266, 224]]] },
  vesta: { src: "Dawn", lump: 0, lobes: [[[0, 0, 0], [286.3, 278.6, 223.2]]] },
  ceres: { src: "Dawn", lump: 0, lobes: [[[0, 0, 0], [482.2, 482.1, 445.9]]] },
};
/* a small body's shape for the globe shader, scaled into the unit sphere. Unmeasured ones under 150 km get an invented one
 * (comets: two lobes, as most nuclei seen so far; asteroids: a lumpy ellipsoid); larger unmeasured ones stay round. */
function bodyShape(key, seed, r, comet) {
  let S = SHAPES[key];
  if (!S) {
    if (r >= 150) return null; const q = czRng(seed);
    S = comet ? { src: null, lump: 0.04, lobes: [[[-0.45, 0, 0], [0.62, 0.5 + 0.08 * q(), 0.45]], [[0.5, 0.06 * q.g(), 0.05 * q.g()], [0.45 + 0.1 * q(), 0.42, 0.38 + 0.06 * q()]]] }
      : { src: null, lump: 0.045, lobes: [[[0, 0, 0], [1, 0.68 + 0.17 * q(), 0.52 + 0.15 * q()]]] };
  }
  const L = S.lobes.length > 1 ? S.lobes : [S.lobes[0], S.lobes[0]], ext = Math.max(...L.map(([c, a]) => Math.hypot(...c) + Math.max(...a))) * (1 + 1.1 * S.lump) / 0.97;
  return { c1: L[0][0].map((v) => v / ext), a1: L[0][1].map((v) => v / ext), c2: L[1][0].map((v) => v / ext), a2: L[1][1].map((v) => v / ext), lump: S.lump, seed: (seed % 1000) / 100, src: S.src };
}
// stars by spectral class: typical main-sequence radius [solar radii] and colour (an estimate: the catalogue here gives only the class)
const STAR_R = { O: 10, B: 4, A: 1.7, F: 1.3, G: 1, K: 0.75, M: 0.3 };
const STAR_COL = { O: "#9bb0ff", B: "#aabfff", A: "#cad7ff", F: "#f8f7ff", G: "#fff1d8", K: "#ffd2a1", M: "#ffbe7a" };

const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function bodyCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
/* giant planets and Venus: colours between the band latitudes, edges stirred along the longitude */
function bandTexture(b) {
  const W = 1024, H = 512, c = bodyCanvas(W, H), x = c.getContext("2d"), im = x.createImageData(W, H), D = im.data, B = b.bands.map(([la, col]) => [la, hexRGB(col)]), t = b.turb || 1;
  const at = (la) => { for (let k = 0; k < B.length - 1; k++) if (la <= B[k][0] && la >= B[k + 1][0]) { const [l0, c0] = B[k], [l1, c1] = B[k + 1], u = (l0 - la) / (l0 - l1 || 1), s = u * u * (3 - 2 * u); return c0.map((v, i) => v + (c1[i] - v) * s); } return B[B.length - 1][1]; };
  const sp = b.spot;
  for (let j = 0; j < H; j++) {
    const la0 = 90 - ((j + 0.5) * 180) / H;
    for (let i = 0; i < W; i++) {
      const lo = ((i + 0.5) / W) * 2 * Math.PI - Math.PI, la = la0 + t * (0.6 * Math.sin(3 * lo + la0 * 0.31) + 0.3 * Math.sin(7 * lo + la0 * 0.7 + 1.3) + 0.15 * Math.sin(17 * lo - la0 * 1.1));
      let col = at(la);
      if (sp) { const dl = (wrap180(lo * DEG - sp[1]) / sp[2]) ** 2 + ((la0 - sp[0]) / sp[3]) ** 2; if (dl < 1.6) { const w = clamp((1.6 - dl) / 0.8, 0, 1), sc = hexRGB(sp[4]); col = col.map((v, k) => v + (sc[k] - v) * w); } }
      const o = (j * W + i) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0); return c;
}
/* rocky small bodies (illustration): an even colour with craters, wider towards the poles so they stay round on the globe */
function rockTexture(b, seed) {
  const W = 1024, H = 512, c = bodyCanvas(W, H), x = c.getContext("2d"), r = czRng(seed), C0 = hexRGB(b.col), C1 = hexRGB(b.col2 || b.col);
  // albedo: smooth noise in four octaves, seamless in longitude, between the body's two colours
  const oct = [[4, 0.45], [8, 0.27], [16, 0.16], [48, 0.12]].map(([n, a]) => ({ n, m: n / 2, a, g: Float32Array.from({ length: (n + 1) * (n / 2 + 1) }, r) }));
  const val = (o, u, v) => { const X = u * o.n, Y = v * o.m, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), g = (a, q) => o.g[Math.min(q, o.m) * (o.n + 1) + (a % o.n)];
    return (g(i, j) * (1 - sx) + g(i + 1, j) * sx) * (1 - sy) + (g(i, j + 1) * (1 - sx) + g(i + 1, j + 1) * sx) * sy; };
  const img = x.createImageData(W, H), p = img.data;
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    let v = 0; for (const o of oct) v += o.a * val(o, xx / W, yy / H);
    const t = Math.min(1, Math.max(0, (v - 0.5) * 2.4 + 0.5)), k = 0.86 + 0.28 * t, q = (yy * W + xx) * 4;
    p[q] = (C0[0] * (1 - t) + C1[0] * t) * k; p[q + 1] = (C0[1] * (1 - t) + C1[1] * t) * k; p[q + 2] = (C0[2] * (1 - t) + C1[2] * t) * k; p[q + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  if (b.comet) { // a comet nucleus: soft dark hollows and a few brighter patches (exposed ice); craters like the Moon's are rare
    for (let k = 0; k < 90; k++) {
      const la = Math.asin(r() * 1.9 - 0.95) * DEG, s = 4 + 30 * Math.pow(r(), 3), cx = r() * W, cy = ((90 - la) / 180) * H, st = 1 / Math.max(0.2, Math.cos(la * RAD)), br = r() < 0.12;
      x.save(); x.translate(cx, cy); x.scale(st, 1);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, s); gr.addColorStop(0, br ? "rgba(255,250,240,.18)" : "rgba(0,0,0,.22)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, s, 0, 7); x.fill(); x.restore();
    }
    return c;
  }
  // craters: a darker floor inside a thin bright rim, few large and many small (the lighting comes from the globe)
  for (let k = 0; k < 380; k++) {
    const la = Math.asin(r() * 1.9 - 0.95) * DEG, s = 1.5 + 24 * Math.pow(r(), 4), cx = r() * W, cy = ((90 - la) / 180) * H, st = 1 / Math.max(0.2, Math.cos(la * RAD));
    for (const ox of [0, -W, W]) {
      if (cx + ox + s * st < 0 || cx + ox - s * st > W) continue;
      x.save(); x.translate(cx + ox, cy); x.scale(st, 1);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, s); gr.addColorStop(0, "rgba(0,0,0,.2)"); gr.addColorStop(0.72, "rgba(0,0,0,.1)"); gr.addColorStop(0.9, "rgba(255,255,255,.14)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, s, 0, 7); x.fill(); x.restore();
    }
  }
  return c;
}
/* stars: granulation over the star's colour */
function starTexture(col, seed) { // fine granulation: noise in three small scales, a few per cent of contrast (limb darkening is in the shader)
  const W = 1024, H = 512, c = bodyCanvas(W, H), x = c.getContext("2d"), r = czRng(seed), C = hexRGB(col);
  const oct = [[96, 0.5], [192, 0.3], [384, 0.2]].map(([n, a]) => ({ n, m: n / 2, a, g: Float32Array.from({ length: (n + 1) * (n / 2 + 1) }, r) }));
  const val = (o, u, v) => { const X = u * o.n, Y = v * o.m, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, g = (a, q) => o.g[Math.min(q, o.m) * (o.n + 1) + (a % o.n)];
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy; };
  const img = x.createImageData(W, H), p = img.data;
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    let v = 0; for (const o of oct) v += o.a * val(o, xx / W, yy / H);
    const k = 0.93 + 0.14 * v, q = (yy * W + xx) * 4; p[q] = Math.min(255, C[0] * k); p[q + 1] = Math.min(255, C[1] * k); p[q + 2] = Math.min(255, C[2] * k); p[q + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
