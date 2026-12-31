/* --------------------------------------------------------------- fetching
 * Every browser fetches public data itself. To respect the providers' limits (CelesTrak: once per update,
 * stop on errors; Launch Library 2: 15 requests per hour per IP) responses are cached in IndexedDB and
 * shared between all cards and tabs in the browser, and errors back off before retrying. */
const Store = {
  open() {
    return (this.p ||= new Promise((ok) => {
      try { const r = indexedDB.open("home-space-view", 1); r.onupgradeneeded = () => r.result.createObjectStore("c"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }
      catch (e) { ok(null); }
    }));
  },
  async get(k) { const db = await this.open(); if (!db) return this.mem?.[k] || null; return new Promise((ok) => { try { const q = db.transaction("c").objectStore("c").get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); } }); },
  async put(k, v) { const db = await this.open(); if (!db) { (this.mem ||= {})[k] = v; return; } try { db.transaction("c", "readwrite").objectStore("c").put(v, k); } catch (e) { /* quota: ignore */ } },
};
const inflight = {};
async function cachedFetch(key, url, ttl, kind = "json") {
  if (inflight[key]) return inflight[key];
  return (inflight[key] = (async () => {
    const c = await Store.get(key), now = Date.now();
    if (c && c.data != null && now - c.t < ttl) return c.data;
    if (c && c.until && now < c.until) return c.data ?? null;
    try {
      const r = await fetch(url);
      if (!r.ok) {
        let wait = r.status === 403 ? 24 * 36e5 : r.status === 429 ? 36e5 : r.status >= 500 ? 15 * 60e3 : 6 * 36e5;
        if (r.status === 429) { try { const m = /(\d+)\s*sec/.exec((await r.json()).detail || ""); if (m) wait = (+m[1] + 5) * 1000; } catch (e) { /* keep default */ } }
        console.warn(`home-space-view: ${url} answered ${r.status}, next try in ${Math.round(wait / 60e3)} min`);
        await Store.put(key, { t: c?.t || 0, data: c?.data ?? null, until: now + wait });
        return c?.data ?? null;
      }
      const data = kind === "json" ? await r.json() : await r.text();
      await Store.put(key, { t: now, data });
      return data;
    } catch (e) {
      await Store.put(key, { t: c?.t || 0, data: c?.data ?? null, until: now + 10 * 60e3 });
      return c?.data ?? null;
    }
  })().finally(() => delete inflight[key]));
}
const getJSON = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status + " " + u); return r.json(); };
const loadImage = (src) => new Promise((ok, fail) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = fail; im.src = src; });
const gibs = (layer, w, h, box = [-90, -180, 90, 180]) =>
  `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&CRS=EPSG:4326&BBOX=${box.map((x) => x.toFixed(4)).join(",")}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/jpeg`;
const TODAY_LAYERS = ["VIIRS_NOAA20_CorrectedReflectance_TrueColor", "VIIRS_NOAA21_CorrectedReflectance_TrueColor"];
const gibsDay = (ago) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10);
// union of swath images: 'lighten' keeps whichever satellite has data where the other has a black gap.
// Gaps then become transparent, so mipmaps average them away instead of darkening the swath edges.
/* only web links from outside data: a javascript: or data: URL in a feed must not become a clickable link */
function safeUrl(u) { return typeof u === "string" && /^https?:\/\//i.test(u.trim()) ? u.trim() : "#"; }
function mergeSwaths(ims) {
  if (!ims.length) return null;
  const c = document.createElement("canvas"); c.width = ims[0].naturalWidth || ims[0].width; c.height = ims[0].naturalHeight || ims[0].height;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(ims[0], 0, 0, c.width, c.height); g.globalCompositeOperation = "lighten"; for (const im of ims.slice(1)) g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i] < 26 && p[i + 1] < 26 && p[i + 2] < 26) { p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = 0; }
  g.globalCompositeOperation = "copy"; g.putImageData(d, 0, 0);
  return c;
}
/* night-side clouds where there is no daylight image (polar night, the dark side): VIIRS cloud mask of the
 * night pass (NOAA-20) for where the clouds are, I5 infrared brightness temperature for how high (colder = whiter).
 * The mask separates clouds from cold winter ground, which the infrared alone cannot. */
async function loadIRClouds(w) {
  const h = w / 2, px = async (L, day) => {
    try { const im = await loadImage(gibs(L, w, h) + "&TIME=" + gibsDay(day)); const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  };
  for (const day of [1, 2]) {
    const [m, m2, b1, b2] = await Promise.all([["VIIRS_NOAA20_Clear_Sky_Confidence_Night", day], ["VIIRS_NOAA20_Clear_Sky_Confidence_Night", day + 1], ["VIIRS_NOAA20_Brightness_Temp_BandI5_Night", day], ["VIIRS_NOAA21_Brightness_Temp_BandI5_Night", day]].map(([L, d]) => px(L, d)));
    if (!m) continue;
    const out = new Uint8Array(w * h * 4), okB = (b, i) => b && (b[i + 2] > 14 || b[i] + b[i + 1] + b[i + 2] > 40); // JPEG gaps are black; the coldest colour is dark blue
    for (let i = 0; i < out.length; i += 4) {
      const M = m[i] > 70 ? m : m2 && m2[i] > 70 ? m2 : null; if (!M) continue; // mask colours run cream (cloudy) to dark red (clear)
      let a = Math.min(1, Math.max(0, (M[i + 1] - 40) / 190)); a = a * a * (3 - 2 * a);
      const B = okB(b1, i) ? b1 : okB(b2, i) ? b2 : null, Y = B ? (0.3 * B[i] + 0.59 * B[i + 1] + 0.11 * B[i + 2]) / 255 : 0.5;
      const v = 0.5 + 0.5 * Math.min(1, Math.max(0, (0.95 - Y) / 0.75));
      out[i] = out[i + 1] = out[i + 2] = Math.round(255 * v * a); out[i + 3] = Math.round(255 * a); // premultiplied, so mipmaps average gaps away
    }
    return { data: out, w, h, day };
  }
  return null;
}
const marsTile = (z, row, col) => `https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/${z}/${row}/${col}.jpg`;
const moonTile = (z, row, col) => `https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/${z}/${row}/${col}.jpg`;

/* ------------------------------------------------------------- satellites */
const SAT_NAMES = { 25544: "ISS", 48274: "Tiangong", 20580: "Hubble" };
const SAT_COLORS = { stations: "#ffd166", visual: "#8ff5d2", starlink: "#7aa7ff", oneweb: "#8fb3ff", "gps-ops": "#9cf29c", "glo-ops": "#9cf29c", galileo: "#9cf29c", beidou: "#9cf29c", weather: "#7fe0ff", noaa: "#7fe0ff", geo: "#ff9de2", science: "#ffb38a", amateur: "#d0a8ff" };
function parseOMM(text, group) {
  const lines = text.trim().split(/\r?\n/), head = lines.shift()?.split(",") || [], ix = (k) => head.indexOf(k), out = [];
  const I = { name: ix("OBJECT_NAME"), ep: ix("EPOCH"), no: ix("MEAN_MOTION"), e: ix("ECCENTRICITY"), i: ix("INCLINATION"), raan: ix("RA_OF_ASC_NODE"), w: ix("ARG_OF_PERICENTER"), m: ix("MEAN_ANOMALY"), id: ix("NORAD_CAT_ID"), b: ix("BSTAR") };
  if (I.no < 0 || I.ep < 0) return out;
  for (const ln of lines) {
    const f = ln.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"'));
    const epoch = Date.parse(f[I.ep] + (/[zZ]$/.test(f[I.ep]) ? "" : "Z"));
    if (!epoch) continue;
    try {
      const rec = SGP.init({ epoch, no: +f[I.no], ecc: +f[I.e], inc: +f[I.i], raan: +f[I.raan], argp: +f[I.w], ma: +f[I.m], bstar: +f[I.b] || 0 });
      out.push({ id: +f[I.id], name: SAT_NAMES[+f[I.id]] || f[I.name], group, rec });
    } catch (e) { /* skip bad element set */ }
  }
  return out;
}
// Earth-fixed position in km (TEME rotated by Greenwich sidereal time; polar motion ignored)
function satEcef(rec, ms) {
  const p = SGP.prop(rec, ms); if (!p) return null;
  const g = -gmst(days(ms)) * RAD;
  return { r: rotZ(p.r, g), speed: len3(p.v) };
}
function inShadow(r, sun) { const s = dot(r, sun); return s < 0 && len3(add(r, sun, -s)) < R_EARTH; }
// passes over an observer in the next `hours`; a pass is visible when the satellite is sunlit and the sky is dark
function satPasses(rec, lat, lon, t0, hours, minEl = 10, max = 4) {
  const up = ll2v(lat, lon), obs = scale(up, R_EARTH), E = norm(cross([0, 0, 1], up)), N = cross(up, E), out = [];
  let cur = null;
  for (let t = t0; t < t0 + hours * 36e5 && out.length < max; t += 20e3) {
    const p = satEcef(rec, t); if (!p) break;
    const rel = add(p.r, obs, -1), dist = len3(rel), el = Math.asin(dot(rel, up) / dist) * DEG;
    if (el > 0) {
      const az = wrap360(Math.atan2(dot(rel, E), dot(rel, N)) * DEG);
      cur ||= { start: t, maxEl: 0, vis: false };
      if (el > cur.maxEl) { cur.maxEl = el; cur.tMax = t; }
      if (el >= minEl) {
        const d = days(t), lit = !inShadow(p.r, bodyVec(sunPos(d), d)), dark = sunElevation(d, lat, lon) < -6;
        if (lit && dark) { if (!cur.vis) { cur.vis = true; cur.vStart = t; cur.azA = az; } cur.vEnd = t; cur.azB = az; }
      }
      cur.end = t;
    } else if (cur) { if (cur.maxEl >= minEl) out.push(cur); cur = null; }
  }
  return out;
}

/* --------------------------------------------------------------- launches
 * Launch Library 2 gives the pad, time, rocket and target orbit, but no trajectory. The path drawn is an
 * estimate: launch azimuth from the pad latitude and a typical inclination for the orbit type, a generic
 * ascent profile (~1900 km downrange at orbit insertion after ~9 min) and then the orbit itself. */
function launchPlan(L) {
  const lat = Math.abs(L.lat), nm = `${L.name} ${L.mission || ""}`.toLowerCase(), o = (L.orbit || "").toUpperCase(), vandy = /vandenberg/i.test(L.loc + L.pad);
  let inc = lat, south = false, alt = 220, kind = "orbit";
  if (o === "ISS" || /crew-\d|crew dragon|\bcrs-|cygnus|progress ms|soyuz ms|starliner|\bhtv|dream chaser|axiom|\bax-\d/.test(nm)) inc = 51.64;
  else if (/shenzhou|tianzhou|mengzhou/.test(nm)) inc = 41.5;
  else if (o === "SSO") { inc = 97.6; south = true; alt = 500; }
  else if (o === "PO") { inc = 90; south = true; alt = 500; }
  else if (o === "MEO") { inc = 55; alt = 300; }
  else if (/^(SUB|SO|SUBORBITAL)$/.test(o)) kind = "sub";
  else if (o && !/LEO/.test(o)) kind = "parking";
  else if (/starlink/.test(nm)) { inc = vandy ? 70 : 43; south = vandy; alt = 280; }
  else if (vandy) { inc = 70; south = true; }
  return { inc: Math.max(inc, lat + 0.2), south, alt, kind };
}
function launchTrack(L) {
  const plan = launchPlan(L), p0 = ll2v(L.lat, L.lon), E = norm(cross([0, 0, 1], p0)), N = cross(p0, E);
  let az = Math.asin(clamp(Math.cos(plan.inc * RAD) / Math.cos(L.lat * RAD), -1, 1)); if (plan.south) az = Math.PI - az;
  const dir = add(scale(N, Math.cos(az)), E, Math.sin(az));
  const sub = plan.kind === "sub", T = sub ? 420 : 540, D = sub ? 350 : 1900, H = plan.alt;
  const P = 2 * Math.PI * Math.sqrt((R_EARTH + H) ** 3 / 398600.4418), end = sub ? T : T + P * (plan.kind === "parking" ? 0.5 : 1);
  const pts = [];
  for (let t = 0; t <= end; t += 15) {
    let th, h;
    if (t <= T) { const k = t / T; th = (D * k * k) / R_EARTH; h = sub ? 105 * Math.sin(Math.PI * k) : H * (1 - (1 - k) ** 2); }
    else { th = D / R_EARTH + ((t - T) * 2 * Math.PI) / P; h = H; }
    pts.push({ t: L.net + t * 1000, v: rotZ(add(scale(p0, Math.cos(th)), dir, Math.sin(th)), -7.2921159e-5 * t), h, asc: t <= T });
  }
  return { pts, plan, dur: end * 1000, ins: T * 1000 };
}
function parseLaunches(d) {
  return (d?.results || []).map((r) => ({
    id: r.id, name: r.name, mission: r.mission?.name || r.name.split("|").pop().trim(), rocket: r.rocket?.configuration?.full_name || r.rocket?.configuration?.name || r.name.split("|")[0].trim(),
    provider: r.launch_service_provider?.name || "", net: Date.parse(r.net), precise: !r.net_precision || /second|minute|hour/i.test(r.net_precision.name || ""),
    status: r.status?.abbrev || "", pad: r.pad?.name || "", loc: r.pad?.location?.name || "", lat: +r.pad?.latitude, lon: +r.pad?.longitude,
    orbit: r.mission?.orbit?.abbrev || "", prob: r.probability, live: !!r.webcast_live,
    vids: [...(r.vid_urls || []), ...(r.mission?.vid_urls || [])].map((v) => ({ url: v.url, title: v.title || v.publisher || v.source })).filter((v) => /^https:\/\//.test(v.url || "")),
  })).filter((L) => isFinite(L.lat) && isFinite(L.lon) && L.net);
}

/* ------------------------------------------------------------ map data */
function decodeBorders(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const a = new Int16Array(u8.buffer), lines = [];
  for (let i = 0; i < a.length; ) { const n = a[i++], pts = new Float32Array(n * 3); for (let k = 0; k < n; k++, i += 2) { const v = ll2v(a[i + 1] / 100, a[i] / 100); pts.set(v, k * 3); } lines.push(pts); }
  return lines;
}

/* time zones from tools/build_tz.py: rings of unit vectors, edges cut to 2° so long meridian edges bend with the globe */
function decodeTZ(b64, names) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const a = new Int16Array(u8.buffer), out = [];
  for (let i = 0; i < a.length; ) {
    const nr = a[i++], off = a[i++] / 4, dst = a[i++], rings = [], c0 = off * 15; let c = [0, 0, 0], e = -999, w = 999, s = 90, n = -90, np = 0;
    for (let k = 0; k < nr; k++) {
      const m = a[i++], pts = []; for (let j = 0; j < m; j++, i += 2) { const x = a[i] / 100, y = a[i + 1] / 100, d = ((((x - c0 + 540) % 360) + 360) % 360) - 180; pts.push([x, y]); e = Math.max(e, d); w = Math.min(w, d); s = Math.min(s, y); n = Math.max(n, y); } np += m;
      const v = [];
      for (let j = 0; j < m; j++) { const [x0, y0] = pts[j], [x1, y1] = pts[(j + 1) % m], st = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2));
        for (let s = 0; s < st; s++) { const q = ll2v(y0 + ((y1 - y0) * s) / st, x0 + ((x1 - x0) * s) / st); v.push(q[0], q[1], q[2]); c = add(c, q); } }
      rings.push(new Float32Array(v));
    }
    out.push({ off, dst, rings, c: norm(c), e: c0 + e, w: c0 + w, s, n, np, name: (names || [])[out.length] || "" }); // e, w: east and west edges in degrees, unwrapped about the zone's own meridian
  }
  return out;
}

/* ---------------------------------------------------------------- credits */
const SOURCES = [
  { k: "earth", name: "NASA GIBS", url: "https://earthdata.nasa.gov/gibs", what: "Blue Marble: Next Generation (NASA Earth Observatory) and Black Marble night lights (NASA Earth Observatory, Suomi NPP VIIRS)", lic: "NASA imagery, no copyright. We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)." },
  { k: "moon", name: "NASA Moon Trek", url: "https://trek.nasa.gov/moon/", what: "LRO Wide Angle Camera global mosaic: NASA / GSFC / Arizona State University", lic: "NASA mission data, no copyright" },
  { k: "mars", name: "NASA Mars Trek", url: "https://trek.nasa.gov/mars/", what: "Viking MDIM 2.1 colour mosaic: NASA / JPL / USGS", lic: "NASA mission data, no copyright" },
  { k: "mars", name: "Mars24 algorithm", url: "https://www.giss.nasa.gov/tools/mars24/help/algorithm.html", what: "Mars seasons and local solar time: Allison & McEwen, Planet. Space Sci. 48 (2000) 215–235", lic: "Published algorithm" },
  { k: "solar", name: "NASA/JPL Horizons", url: "https://ssd.jpl.nasa.gov/horizons/", what: "Spacecraft positions, precomputed when the card is built and interpolated (Voyager, New Horizons, Parker Solar Probe and others)", lic: "U.S. Government work" },
  { k: "solar", name: "JPL Keplerian elements", url: "https://ssd.jpl.nasa.gov/planets/approx_pos.html", what: "Approximate planet positions 1800–2050: E. M. Standish, JPL", lic: "U.S. Government work" },
  { k: "solar", name: "NASA SDO / NOAA SWPC", url: "https://sdo.gsfc.nasa.gov/", what: "Latest image of the Sun (AIA 193 Å, shown when the Sun is clicked) and GOES X-ray flares", lic: "Public domain" },
  { k: "solar", name: "JPL Small-Body Database", url: "https://ssd-api.jpl.nasa.gov/doc/sbdb.html", what: "Orbits of the comets, dwarf planets and asteroids shown (osculating elements, embedded at build time, two-body propagation)", lic: "Public domain (NASA/JPL)" },
  { k: "solar", name: "2MASS Redshift Survey", url: "https://doi.org/10.1088/0067-0049/199/2/26", what: "3D positions of 7,000 galaxies, fetched by your browser from VizieR (CDS, Strasbourg, or one of its mirrors: IDIA, CfA, China-VO, NAOJ) and derived there: distance from redshift with H0 = 70 km/s/Mpc, rounded, cached in the browser for 30 days. Huchra et al. 2012, ApJS 199, 26; the survey compiles its redshifts from its own observations and from 6dFGS (Jones et al. 2009), SDSS DR8 (Aihara et al. 2011), the Updated Zwicky Catalog (Falco et al. 1999), RC3 (de Vaucouleurs et al. 1991), the CfA survey (Huchra et al. 1999) and others. This research has made use of the VizieR catalogue access tool, CDS, Strasbourg, France (Ochsenbein et al. 2000, A&AS 143, 23). This publication makes use of data products from the Two Micron All Sky Survey, a joint project of the University of Massachusetts and IPAC/Caltech, funded by NASA and the NSF", lic: "Cited as the survey asks" },
  { k: "solar", name: "Stars, Local Group, clusters", url: "https://www.astro.gsu.edu/RECONS/", what: "Published positions and distances of the nearest stars (RECONS), the Local Group (McConnachie 2012) and galaxy clusters. The Milky Way's arms, belt particles, the Oort cloud and the cosmic web beyond 2MRS are drawn as labelled illustrations", lic: "Facts" },
  { k: "always", name: "NASA Trek: Mercury, Ceres, Vesta", url: "https://trek.nasa.gov/", what: "Close-up surfaces: MESSENGER MDIS (NASA / JHUAPL / CIW) and Dawn FC (NASA / JPL-Caltech / UCLA / MPS / DLR / IDA) global mosaics", lic: "NASA mission data, no copyright" },
  { k: "always", name: "New Horizons Pluto mosaic", url: "https://astrogeology.usgs.gov/", what: "Pluto close up: LORRI/MVIC global mosaic 300 m/px (NASA / JHUAPL / SwRI, USGS Astrogeology 2017), embedded at 1024 × 512; colour estimated from brightness, the unseen south filled", lic: "NASA mission data, no copyright" },
  { k: "always", name: "Helioviewer / SDO", url: "https://helioviewer.org/", what: "The Sun close up: the latest SDO/HMI continuum image, fetched when you go there", lic: "Public data (NASA / ESA)" },
  { k: "always", name: "IAU WGCCRE", url: "https://doi.org/10.1007/s10569-017-9805-5", what: "Radii and rotation of the planets and small bodies (Archinal et al. 2018)", lic: "Facts" },
  { k: "always", name: "Tycho-2 Catalogue", url: "https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/tycho2.html", what: "The glow of the Milky Way: a map of how many of its 2.5 million stars too faint for the eye lie in each part of the sky, and their mean colour (B−V from BT−VT). E. Høg et al., A&A 355, L27 (2000), ESA; via NASA HEASARC. Only the density map is included", lic: "Cited; derived map" },
  { k: "always", name: "NASA DONKI (CCMC)", url: "https://kauai.ccmc.gsfc.nasa.gov/DONKI/", what: "Coronal mass ejections: direction, speed and the WSA-Enlil Earth-arrival forecast, through api.nasa.gov (DEMO_KEY unless nasa_api_key is set); GOES X-ray flux and flares from NOAA SWPC", lic: "Public domain (US Government)" },
  { k: "always", name: "Yale Bright Star Catalogue", url: "http://tdc-www.harvard.edu/catalogs/bsc5.html", what: "All 9,096 naked-eye stars (to magnitude 6.5) in their real places, brightness and colour: D. Hoffleit and W. H. Warren Jr., 5th revised edition (1991), NASA Astronomical Data Center catalog V/50. Star names: IAU Working Group on Star Names", lic: "Public domain" },
  { k: "always", name: "Sky events", what: "Eclipses: J. Meeus, Astronomical Algorithms, 2nd ed. (1998), ch. 54. Meteor shower peaks: International Meteor Organization working list (solar longitudes). Computed in the card.", lic: "" },
  { k: "moon", name: "IAU / USGS Gazetteer of Planetary Nomenclature", url: "https://planetarynames.wr.usgs.gov/", what: "Lunar and Martian feature names", lic: "Public domain" },
  { k: "aurora", name: "NOAA Space Weather Prediction Center", url: "https://www.swpc.noaa.gov/", what: "OVATION aurora forecast, planetary K-index", lic: "U.S. Government work, public domain" },
  { k: "earthquakes", name: "U.S. Geological Survey", url: "https://earthquake.usgs.gov/earthquakes/feed/", what: "Earthquakes of the last 24 hours", lic: "U.S. Government work, public domain" },
  { k: "satellites", name: "CelesTrak", url: "https://celestrak.org/", what: "Orbital elements (GP data), fetched at most every 12 h per browser as the CelesTrak usage policy asks; positions computed with SGP4", lic: "Free to use, courtesy of CelesTrak" },
  { k: "launches", name: "Launch Library 2 · The Space Devs", url: "https://thespacedevs.com/llapi", what: "Upcoming launches; trajectories are estimated by the card", lic: "Free API, 15 requests per hour; data by The Space Devs" },
  { k: "borders", name: "Natural Earth", url: "https://www.naturalearthdata.com/", what: "Borders, country label points, populated places (made with Natural Earth)", lic: "Public domain" },
  { k: "labels", name: "Wikidata", url: "https://www.wikidata.org/", what: "City names in 14 languages", lic: "CC0 1.0" },
  { k: "labels", name: "Unicode CLDR (via the browser)", url: "https://cldr.unicode.org/", what: "Country names, dates and times", lic: "Unicode License" },
  { k: "iss", name: "wheretheiss.at", url: "https://wheretheiss.at/", what: "ISS position, only if CelesTrak is unavailable", lic: "Free API" },
  { k: "always", name: "Computed in the card", url: "", what: "Sun and Moon positions, phases, rise and set, libration (Meeus, Astronomical Algorithms; Astronomical Almanac); SGP4 (Hoots & Roehrich 1980; Vallado et al. 2006)", lic: "" },
];
