/* ------------------------------------------------------------- Mars rovers
 * Routes and positions: NASA/JPL MMGIS layers for Mars 2020 and MSL (localization by the rover teams). Raw images:
 * the missions' public raw image feeds (NASA/JPL-Caltech). The route is thinned to points 10 m apart for drawing;
 * distances are the teams' own odometry totals. */
const ROVERS = [
  { k: "m20", name: "Perseverance", dir: "M20", col: "#7dffa8", agency: "NASA/JPL-Caltech", img: "https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=40&page=0&order=sol+desc" },
  { k: "msl", name: "Curiosity", dir: "MSL", col: "#ffd27d", agency: "NASA/JPL-Caltech", img: "https://mars.nasa.gov/api/v1/raw_image_items/?order=sol+desc&per_page=40&page=0&condition_1=msl:mission" },
];
// [driven, latest raw images, route since landing, open full size]
const ROV_T = {
  en: ["Driven", "Latest raw images", "Route since landing", "open full size"], fi: ["Ajettu", "Uusimmat raakakuvat", "Reitti laskeutumisesta", "avaa täysikokoisena"],
  sv: ["Kört", "Senaste råbilder", "Färdväg sedan landningen", "öppna i full storlek"], nb: ["Kjørt", "Siste råbilder", "Rute siden landingen", "åpne i full størrelse"],
  da: ["Kørt", "Seneste råbilleder", "Rute siden landingen", "åbn i fuld størrelse"], de: ["Gefahren", "Neueste Rohbilder", "Route seit der Landung", "in voller Größe öffnen"],
  fr: ["Parcouru", "Dernières images brutes", "Trajet depuis l'atterrissage", "ouvrir en taille réelle"], es: ["Recorrido", "Últimas imágenes sin procesar", "Ruta desde el aterrizaje", "abrir a tamaño completo"],
  it: ["Percorsi", "Ultime immagini grezze", "Percorso dall'atterraggio", "apri a grandezza piena"], nl: ["Gereden", "Nieuwste ruwe beelden", "Route sinds de landing", "op volle grootte openen"],
  pt: ["Percorrido", "Imagens brutas mais recentes", "Trajeto desde o pouso", "abrir em tamanho real"], pl: ["Przejechano", "Najnowsze surowe zdjęcia", "Trasa od lądowania", "otwórz w pełnym rozmiarze"],
  zh: ["行驶", "最新原始图像", "着陆以来的路线", "打开原图"], ja: ["走行距離", "最新の生画像", "着陸以来のルート", "原寸で開く"],
};
const MARS_M_PER_DEG = 59160; // 2π · 3389.5 km / 360

/* route as [lon, lat] pairs (null between pieces), sol marks and the last localized position */
function thinRoute(trav, way) {
  const pts = [], marks = []; let last = null, lastSol = -1e9;
  for (const f of trav.features || []) {
    const g = f.geometry; if (!g) continue;
    const lines = g.type === "MultiLineString" ? g.coordinates : [g.coordinates];
    for (const line of lines) for (const c of line) {
      const lo = c[0], la = c[1];
      if (last) {
        const dx = (lo - last[0]) * Math.cos(la * RAD) * MARS_M_PER_DEG, dy = (la - last[1]) * MARS_M_PER_DEG, d = Math.hypot(dx, dy);
        if (d < 10) continue; if (d > 2000) pts.push(null); // a gap in the record
      }
      last = [lo, la]; pts.push([+lo.toFixed(6), +la.toFixed(6)]);
    }
    const sol = f.properties?.sol; if (sol != null && sol - lastSol >= 250 && pts.length) { marks.push([pts.length - 1, sol]); lastSol = sol; }
  }
  const wf = (way.features || []).filter((f) => f.properties && f.properties.lat != null), w = wf[wf.length - 1]?.properties || {};
  return { pts, marks, last: { lat: w.lat, lon: w.lon, sol: w.sol, dist: w.dist_total_m ?? null }, start: pts.find(Boolean) };
}

const RoverMixin = {
  rovT(i) { return (ROV_T[this.lang] || ROV_T.en)[i]; },
  loadRovers() {
    if (this.rovers) return; this.rovers = {};
    for (const R of ROVERS) {
      const KEY = `home-space-view:rover:${R.k}`;
      try { const c = JSON.parse(localStorage.getItem(KEY) || "null"); if (c && Date.now() - c.at < 6 * 36e5) { this.rovers[R.k] = { ...R, ...c.d }; continue; } } catch (e) { /* ignore */ }
      const base = `https://mars.nasa.gov/mmgis-maps/${R.dir}/Layers/json/${R.dir}`;
      Promise.all([getJSON(`${base}_traverse.json`), getJSON(`${base}_waypoints.json`)]).then(([t, w]) => {
        const d = thinRoute(t, w); if (!d.pts.length || d.last.lat == null) return;
        this.rovers[R.k] = { ...R, ...d }; this.dirty = true;
        try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), d })); } catch (e) { /* storage full: keep it in memory */ }
      }).catch(() => {});
    }
  },
  roverByName(n) { return Object.values(this.rovers || {}).find((r) => r.name === n); },
  drawRovers(g, K, z) {
    const dp = this.dpr;
    for (const r of Object.values(this.rovers || {})) {
      if (z > 1.2) {
        g.strokeStyle = r.col; g.globalAlpha = 0.85; g.lineWidth = 1.6 * dp; g.lineJoin = "round"; g.beginPath(); let on = false;
        for (const p of r.pts) { if (!p) { on = false; continue; } const v = ll2v(p[1], p[0]); if (!K.onSide(v)) { on = false; continue; } const q = K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; }
        g.stroke(); g.globalAlpha = 1;
      }
      const v = ll2v(r.last.lat, r.last.lon); if (!K.onSide(v)) continue; const q = K.proj(v); if (!q) continue;
      const pulse = 1 + 0.25 * Math.sin(performance.now() / 400);
      g.beginPath(); g.arc(q[0], q[1], 7 * dp * pulse, 0, 7); g.strokeStyle = r.col; g.globalAlpha = 0.5; g.lineWidth = 1.2 * dp; g.stroke(); g.globalAlpha = 1;
      this.dot(g, q, 4, r.col, "rgba(0,0,0,.65)");
      this.label(g, `${r.name} · sol ${r.last.sol}`, q[0], q[1] - 11 * dp, { col: r.col, size: 11, weight: 600, avoid: true });
      this.hits.push({ x: q[0], y: q[1], r: 9 * dp, kind: "rover", ref: r }); if (this.sel?.ref === r) this.sel.pos = q;
      this.dirty = true; // the marker pulses
    }
  },
  loadRoverImages(r) {
    if (r.imgs || r.imgLoading) return; r.imgLoading = true;
    getJSON(r.img).then((d) => {
      const raw = r.k === "m20"
        ? (d.images || []).filter((i) => i.sample_type === "Full").map((i) => ({ src: i.image_files?.small || i.image_files?.medium, href: i.image_files?.large || i.image_files?.full_res, cam: i.camera?.instrument, sol: i.sol, t: Date.parse(i.date_taken_utc + "Z") }))
        : (d.items || []).filter((i) => !i.is_thumbnail).map((i) => ({ src: i.https_url, href: i.https_url, cam: i.instrument, sol: i.sol, t: Date.parse(i.date_taken) }));
      const seen = new Set(), out = [];
      for (const x of raw) { const cam = (x.cam || "").replace(/_(LEFT|RIGHT)(_[AB])?$/, ""); if (!x.src || seen.has(cam)) continue; seen.add(cam); out.push(x); if (out.length >= 6) break; }
      for (const x of raw) { if (out.length >= 6) break; if (x.src && !out.includes(x)) out.push(x); }
      r.imgs = out; r.imgLoading = false; if (this.sel?.ref === r) this.renderDetail();
    }).catch(() => { r.imgLoading = false; r.imgs = []; });
  },
  /* a map of the whole route, fitted to the panel */
  roverMap(r) {
    const W = 296, H = 150, P = r.pts.filter(Boolean); if (P.length < 2) return "";
    const la0 = P[0][1], k = Math.cos(la0 * RAD);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [lo, la] of P) { const x = lo * k, y = la; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = Math.min((W - 16) / Math.max(x1 - x0, 1e-6), (H - 16) / Math.max(y1 - y0, 1e-6)), ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
    const X = (lo) => (ox + (lo * k - x0) * s).toFixed(1), Y = (la) => (H - oy - (la - y0) * s).toFixed(1);
    let d = "", pen = false; for (const p of r.pts) { if (!p) { pen = false; continue; } d += `${pen ? "L" : "M"}${X(p[0])} ${Y(p[1])}`; pen = true; }
    const km = ((x1 - x0) / k) * MARS_M_PER_DEG / 1000, bar = [0.5, 1, 2, 5, 10, 20].find((b) => b * 1000 / MARS_M_PER_DEG * k * s > 50) || 20, bpx = (bar * 1000 / MARS_M_PER_DEG) * k * s;
    const marks = r.marks.filter((m, i) => i % 2 === 0).map(([i, sol]) => { const p = r.pts[i]; return p ? `<text x="${X(p[0])}" y="${Y(p[1])}" dx="4" dy="-3" font-size="9" fill="rgba(220,230,255,.6)">${this.esc(sol)}</text>` : ""; }).join("");
    const a = P[0], b = [r.last.lon, r.last.lat];
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;margin:6px 0;background:rgba(0,0,0,.25);border-radius:6px" aria-label="${this.esc(this.rovT(2))}">`
      + `<path d="${d}" fill="none" stroke="${r.col}" stroke-width="1.4" stroke-linejoin="round" opacity=".9"/>${marks}`
      + `<circle cx="${X(a[0])}" cy="${Y(a[1])}" r="3" fill="#fff" opacity=".8"/><circle cx="${X(b[0])}" cy="${Y(b[1])}" r="4" fill="${r.col}" stroke="#000" stroke-width="1"/>`
      + `<line x1="8" y1="${H - 8}" x2="${(8 + bpx).toFixed(1)}" y2="${H - 8}" stroke="#fff" stroke-width="1.5" opacity=".7"/><text x="8" y="${H - 12}" font-size="9" fill="rgba(255,255,255,.75)">${bar} km</text>`
      + `<text x="${W - 6}" y="12" font-size="9" text-anchor="end" fill="rgba(220,230,255,.6)">${this.esc(this.rovT(2))} · ${this.num(km, 1)} km</text></svg>`;
  },
  roverDetail(r, h) {
    this.loadRoverImages(r);
    const L = r.last, mt = marsTime(Date.now()), lh = mt.ltst(L.lon);
    h.push(`${this.esc(this.rovT(0))} <b>${L.dist != null ? this.num(L.dist / 1000, 1) + " km" : "–"}</b> · sol <b>${this.esc(L.sol)}</b>`);
    h.push(`${this.num(Math.abs(L.lat), 4)}° ${L.lat >= 0 ? "N" : "S"}, ${this.num(Math.abs(L.lon), 4)}° ${L.lon >= 0 ? "E" : "W"} · ${this.ss("ltst")} <b>${String(Math.floor(lh)).padStart(2, "0")}:${String(Math.floor((lh % 1) * 60)).padStart(2, "0")}</b>`);
    h.push(this.roverMap(r));
    if (r.imgs?.length) {
      const sol = r.imgs[0].sol;
      h.push(`${this.esc(this.rovT(1))} · sol ${this.esc(sol)}<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:4px">${r.imgs.map((x) =>
        `<a href="${this.esc(safeUrl(x.href || x.src))}" target="_blank" rel="noopener" title="${this.esc(`${x.cam} · sol ${x.sol} · ${this.rovT(3)}`)}"><img src="${this.esc(safeUrl(x.src))}" loading="lazy" alt="${this.esc(x.cam || "")}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:4px;display:block"></a>`).join("")}</div>`);
    }
    return { title: r.name, sub: `NASA · ${this.ev("act")}`, note: `${r.agency} · MMGIS` };
  },
};
