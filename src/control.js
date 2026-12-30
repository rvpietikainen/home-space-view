/* ------------------------------------------- control from Home Assistant, style presets, search
 * Home Assistant can drive the card. An automation writes a command to an entity the card watches
 * (`control_entity`, e.g. an input_text: works for every user), or fires the event `home_space_view`
 * (only cards of admin users receive it: Home Assistant lets other users subscribe to its own events only).
 * A command is JSON or short text:
 *   {"view": "earth", "lat": 60.17, "lon": 24.94, "zoom": 6, "text": "Headline", "hold": 120}
 *   "mars" · "moon 0.67 23.47 3" · "find Betelgeuse" · "preset realistic" · "layer aurora on" · "home"
 */
const PRESETS = {
  minimal: { fx: 0, show: { night_lights: true, today: false, sun: true, aurora: false, satellites: false, iss: true, launches: false, earthquakes: false, borders: false, labels: false, people: false, stars: true, grid: false, info: false, home: true, orbits: false, probes: false, belts: false, small_bodies: false, space_weather: false, heliosphere: false, sites: false } },
  full: { fx: 1, show: { night_lights: true, today: true, sun: true, aurora: true, satellites: true, iss: true, launches: true, earthquakes: true, borders: true, labels: true, people: true, stars: true, grid: false, info: true, home: true, orbits: true, probes: true, belts: true, small_bodies: true, space_weather: true, heliosphere: true, sites: true } },
  spectacular: { fx: 1.6, show: { night_lights: true, today: true, sun: true, aurora: true, satellites: true, iss: true, launches: true, earthquakes: false, borders: false, labels: false, people: false, stars: true, grid: false, info: false, home: true, orbits: true, probes: true, belts: true, small_bodies: true, space_weather: true, heliosphere: true, sites: false } },
  realistic: { fx: 0, show: { night_lights: true, today: true, sun: true, aurora: false, satellites: false, iss: false, launches: false, earthquakes: false, borders: false, labels: false, people: false, stars: true, grid: false, info: false, home: false, orbits: false, probes: false, belts: false, small_bodies: false, space_weather: false, heliosphere: false, sites: false } },
};
const PRESET_KEYS = Object.keys(PRESETS);
// [style heading, [minimal, full, spectacular, realistic], search placeholder, no results]
const CT = {
  en: ["Style", ["Minimal", "Full", "Spectacular", "Realistic"], "Search…", "Nothing found"],
  fi: ["Tyyli", ["Pelkistetty", "Täysi", "Näyttävä", "Realistinen"], "Hae…", "Ei osumia"],
  sv: ["Stil", ["Avskalad", "Full", "Effektfull", "Realistisk"], "Sök…", "Inga träffar"],
  nb: ["Stil", ["Enkel", "Full", "Spektakulær", "Realistisk"], "Søk…", "Ingen treff"],
  da: ["Stil", ["Enkel", "Fuld", "Spektakulær", "Realistisk"], "Søg…", "Ingen resultater"],
  de: ["Stil", ["Schlicht", "Vollständig", "Spektakulär", "Realistisch"], "Suchen…", "Nichts gefunden"],
  fr: ["Style", ["Épuré", "Complet", "Spectaculaire", "Réaliste"], "Rechercher…", "Aucun résultat"],
  es: ["Estilo", ["Sencillo", "Completo", "Espectacular", "Realista"], "Buscar…", "Sin resultados"],
  it: ["Stile", ["Essenziale", "Completo", "Spettacolare", "Realistico"], "Cerca…", "Nessun risultato"],
  nl: ["Stijl", ["Eenvoudig", "Volledig", "Spectaculair", "Realistisch"], "Zoeken…", "Niets gevonden"],
  pt: ["Estilo", ["Simples", "Completo", "Espetacular", "Realista"], "Pesquisar…", "Nada encontrado"],
  pl: ["Styl", ["Minimalny", "Pełny", "Efektowny", "Realistyczny"], "Szukaj…", "Brak wyników"],
  zh: ["风格", ["简洁", "完整", "炫丽", "写实"], "搜索…", "未找到"],
  ja: ["スタイル", ["シンプル", "フル", "華やか", "リアル"], "検索…", "見つかりません"],
};
const fold = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function parseCommand(s) {
  if (s && typeof s === "object") return s;
  s = String(s ?? "").trim(); if (!s || s === "unknown" || s === "unavailable") return null;
  if (s[0] === "{") { try { return JSON.parse(s); } catch (e) { return null; } }
  const w = s.split(/\s+/), k = fold(w[0]), rest = s.slice(w[0].length).trim(), nums = rest.split(/[\s,;]+/).map(Number);
  if (k === "home") return { home: true };
  if (k === "preset" || k === "style") return { preset: fold(rest) };
  if (k === "find" || k === "search" || k === "go") return { find: rest };
  if (k === "observer" || k === "havaitsija") return { observer: rest || false };
  if (k === "layer" && w[1]) return { layers: { [w[1]]: !/^(off|false|0|no)$/i.test(w[2] || "on") } };
  if (k === "sky") {
    const c = { view: "sky" }, a = rest.split(/\s+/);
    const w0 = fold(a[0] || ""), more = a.slice(1).join(" ");
    if (w0 === "follow" || w0 === "seuraa") { c.follow = more; return c; }
    if (w0 === "pass" || w0 === "ylilento") { c.pass = more || "ISS"; return c; }
    if (w0 === "time" || w0 === "aika") { c.time = more; return c; }
    if (w0 === "camera" || w0 === "kamera") { c.camera = more || true; return c; }
    if (a[0] && !Number.isFinite(+a[0])) { c.find = rest; return c; }
    if (Number.isFinite(nums[0])) c.az = nums[0]; if (Number.isFinite(nums[1])) c.alt = nums[1]; if (Number.isFinite(nums[2])) c.zoom = nums[2];
    return c;
  }
  if (["earth", "moon", "mars", "solar"].includes(k)) {
    const c = { view: k };
    if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) { c.lat = nums[0]; c.lon = nums[1]; if (Number.isFinite(nums[2])) c.zoom = nums[2]; }
    else if (rest && Number.isFinite(nums[0])) c.zoom = nums[0];
    return c;
  }
  return { find: s };
}

const ControlMixin = {
  ct(i) { return (CT[this.lang] || CT.en)[i]; },
  /* ---- commands */
  watchControl(h) {
    const id = this.cfg.control_entity; if (!id) return;
    const st = h.states[id]; if (!st) return;
    const key = st.state + "|" + st.last_updated; if (this.ctlKey === key) return;
    const first = this.ctlKey === undefined; this.ctlKey = key;
    if (first && Date.now() - Date.parse(st.last_updated) > 30e3) return; // an old command is not replayed when the dashboard opens
    this.command(st.attributes?.command ?? st.state);
  },
  subscribeControl(h) {
    if (this.evSub || !h.connection || this.cfg.control_events === false) return;
    this.evSub = h.connection.subscribeEvents((e) => this.command(e.data), "home_space_view").catch(() => null); // not an admin: no events, no error
  },
  unsubscribeControl() { const s = this.evSub; this.evSub = null; s?.then((u) => u && u()).catch(() => {}); },
  command(raw) {
    const c = parseCommand(raw); if (!c || typeof c !== "object") return;
    if (c.card && this.cfg.control_id && c.card !== this.cfg.control_id) return; // addressed to another card
    if (!this.gl || !this.home) { this.queued = c; return; }
    this.lastInput = performance.now(); this.holdUntil = c.hold ? Date.now() + +c.hold * 1000 : 0;
    if (c.preset) this.applyPreset(fold(c.preset), false);
    if (c.layers && typeof c.layers === "object") { for (const [k, v] of Object.entries(c.layers)) if (k in this.cfg.show && typeof v === "boolean") this.cfg.show[k] = v; this.afterLayerChange(); if (!this.lyEl.hidden) this.renderLayers(); }
    if (c.speed) this.cfg.transition_speed = +c.speed || this.cfg.transition_speed;
    if (c.home) { this.navigate(this.cfg.scene || "earth", () => this.goHome()); return; }
    const view = fold(c.view || c.scene || "");
    if (view === "sky") {
      const hasLL = c.lat != null && c.lon != null && Number.isFinite(+c.lat) && Number.isFinite(+c.lon);
      if (hasLL && this.skyCamI != null && c.camera == null) this.skyCamOff(); // another place: the camera's image no longer fits
      if (hasLL) this.skyAt = [clamp(+c.lat, -90, 90), wrap180(+c.lon)]; else if (this.skyCamI == null) this.skyAt = null; // the sky from another place
      this.navigate("sky", () => {
        if (c.camera != null) { if (c.camera === false || /^(off|pois|false|0|no)$/i.test(String(c.camera))) this.skyCamOff(); else this.skyCamCycle(c.camera === true ? 0 : c.camera); }
        if (c.time != null) { const o = this.parseSkyTime(c.time); if (o != null) this.skyOff = o; } else if (!c.pass) this.skyOff = 0;
        if (c.pass) this.skyPass(c.pass === true ? "ISS" : c.pass);
        else if (c.find || c.follow) { if (!this.skyFind(c.find || c.follow, !!c.follow)) { const r = this.search(c.find || c.follow, 1)[0]; if (r?.sky) r.sky(); } }
        if (c.az != null) this.target.lon = wrap180(+c.az); if (c.alt != null) this.target.lat = clamp(+c.alt, -10, 89);
        if (c.zoom != null) this.target.zoom = clamp(+c.zoom, 0.67, 60); else if (c.fov != null) this.target.zoom = clamp(80 / +c.fov, 0.67, 60);
      });
      return;
    }
    if (c.lat != null && c.lon != null && Number.isFinite(+c.lat) && Number.isFinite(+c.lon)) {
      const sc = view === "moon" || view === "mars" ? view : "earth", lat = clamp(+c.lat, -90, 90), lon = wrap180(+c.lon);
      if (c.text || c.marker) this.addMark(sc, lat, lon, c.text || "", c.duration);
      this.navigate(sc, () => this.glideTo(lat, lon, c.zoom != null ? +c.zoom : null));
      return;
    }
    if (c.observer !== undefined) { // see the expanding universe from a galaxy cluster ("Coma", "Virgo"), or false: from us again
      const q = c.observer, off = !q || /^(off|pois|false|0|no|us|me)$/i.test(String(q));
      loadChunk("deep").then(() => this.navigate("solar", () => {
        if (off) { this.setObserver(null); return; }
        const f = fold(String(q)), names = (n) => (typeof n === "string" ? [n] : Object.values(n)).map(fold);
        const cl = this.cosmos().clusters.find((x) => names(x.n).some((n) => n === f || n.startsWith(f) || n.includes(f)));
        if (cl) this.setObserver(cl);
      }), () => {});
      return;
    }
    if (c.find) { this.findGo(c.find); return; }
    if (view) {
      if (["earth", "moon", "mars", "solar"].includes(view)) this.navigate(view, c.zoom != null ? () => { this.target.zoom = clamp(+c.zoom, 0.6, 14); } : null);
      else this.findGo(view);
    }
  },
  findGo(q) {
    const all = ["geo", "stars", "deep"];
    if (!all.every((c) => chunkOk[c])) { Promise.all(all.map((c) => loadChunk(c))).then(() => { this.sIdx = null; this.findGo(q); }, () => {}); return true; } // a command may come before the data
    const r = this.search(q, 1)[0]; if (r) this.searchGo(r); return !!r;
  },
  /* the same entry acts by the view: turn the sky to it, focus it in the solar system, or travel to it */
  searchGo(it) {
    if (this.scene === "sky" && it.sky) { it.sky(); return; }
    if (this.scene === "solar" && it.solar && !this.trip) { it.solar(); return; }
    it.go();
  },
  /* run fn once the view is in scene sc, travelling there first if needed */
  navigate(sc, fn) { // sc null: wait until the current trip has landed
    if ((sc == null || this.scene === sc) && !this.trip && !this.leaving) { if (fn) fn(); return; }
    this.pending = { sc, fn, until: performance.now() + 40e3, asked: 0 };
  },
  stepPending() {
    const p = this.pending, now = performance.now(); if (!p) return;
    if (now > p.until) { this.pending = null; return; }
    if (this.trip || this.leaving || this.glide) return;
    if (p.sc == null || this.scene === p.sc) { this.pending = null; if (p.fn) p.fn(); return; }
    if (now - p.asked > 3000) { p.asked = now; this.travel(p.sc); }
  },
  /* a flight over a globe: along the great circle, pulling back half-way when the places are far apart */
  glideTo(lat, lon, zoom, then) {
    const V = this.view, a = ll2v(V.lat, V.lon), b = ll2v(lat, lon), th = Math.acos(clamp(dot(a, b), -1, 1)), max = { moon: 8, mars: 8 }[this.scene] || 14;
    const z0 = V.zoom, z1 = clamp(zoom ?? V.zoom, 0.6, max), zFit = clamp(1.15 / (th * 1.2 + 0.08), 0.6, max), k = Math.max(0, Math.log(Math.min(z0, z1)) - Math.log(zFit));
    const T = clamp(1600 + 1400 * th + 350 * Math.abs(Math.log(z1 / z0)) + 500 * k, 1500, 7000) / this.speed();
    this.glide = { t0: performance.now(), T, a, b, th, z0, z1, k, sc: this.scene, then }; this.lastInput = this.glide.t0; this.dirty = true;
  },
  stepGlide() {
    const G = this.glide; if (!G) return;
    if (this.scene !== G.sc || this.lastInput > G.t0 + 1 || this.trip) { this.glide = null; return; } // the user took over
    const t = clamp((performance.now() - G.t0) / G.T, 0, 1), e = t * t * (3 - 2 * t), V = this.view, T = this.target;
    const v = G.th < 1e-5 ? G.b : add(scale(G.a, Math.sin((1 - e) * G.th) / Math.sin(G.th)), G.b, Math.sin(e * G.th) / Math.sin(G.th));
    V.lat = T.lat = Math.asin(clamp(v[2], -1, 1)) * DEG; V.lon = T.lon = Math.atan2(v[1], v[0]) * DEG;
    V.zoom = T.zoom = Math.exp(Math.log(G.z0) + (Math.log(G.z1) - Math.log(G.z0)) * e - 4 * e * (1 - e) * G.k);
    this.dirty = true; if (t >= 1) { this.glide = null; if (G.then) G.then(); }
  },
  /* ---- markers: a place from a news item or an automation, with its headline */
  addMark(sc, lat, lon, text, sec) { (this.marks ||= []).push({ sc, lat, lon, text: String(text).slice(0, 90), until: Date.now() + (+sec || 600) * 1000 }); if (this.marks.length > 8) this.marks.shift(); this.dirty = true; },
  drawMarks(g, K, sc) {
    if (!this.marks?.length) return; const now = Date.now(), dp = K.dpr, t = performance.now() / 1000;
    this.marks = this.marks.filter((m) => m.until > now);
    for (const m of this.marks) {
      if (m.sc !== sc) continue; const v = ll2v(m.lat, m.lon); if (!K.onSide(v)) continue; const q = K.proj(v); if (!q) continue;
      const ph = (t * 0.7) % 1; g.strokeStyle = `rgba(255,214,120,${0.9 * (1 - ph)})`; g.lineWidth = 2 * dp; g.beginPath(); g.arc(q[0], q[1], (6 + 22 * ph) * dp, 0, 7); g.stroke();
      g.fillStyle = "#ffd678"; g.beginPath(); g.arc(q[0], q[1], 4 * dp, 0, 7); g.fill();
      if (m.text) this.label(g, m.text, q[0], q[1] - 16 * dp, { col: "#ffe7b0", size: 13 });
      this.hits.push({ x: q[0], y: q[1], r: 10 * dp, kind: "mark", ref: m });
    }
    this.dirty = true; // the ring pulses
  },
  /* ---- style presets */
  applyPreset(name, save = true) {
    const P = PRESETS[name]; if (!P) return;
    Object.assign(this.cfg.show, P.show); this.cfg.fx = P.fx; this.preset = name;
    if (save) { try { const keep = JSON.parse(localStorage.getItem("home-space-view:layers") || "{}"); localStorage.setItem("home-space-view:layers", JSON.stringify({ ...keep, ...P.show })); localStorage.setItem("home-space-view:preset", name); } catch (e) { /* private mode */ } }
    this.afterLayerChange(); if (this.lyEl && !this.lyEl.hidden) this.renderLayers();
  },
  fx() { return this.cfg.fx ?? 1; },
  presetRow() {
    return `<div class="pr"><div class="pt">${this.esc(this.ct(0))}</div>` + PRESET_KEYS.map((k, i) => `<button data-p="${k}" class="${this.preset === k ? "on" : ""}">${this.esc(this.ct(1)[i])}</button>`).join("") + "</div>";
  },
  /* ---- search: one index for the search box and the "find" command */
  searchIndex() {
    if (this.sIdx?.lang === this.lang) return this.sIdx.items;
    // each entry: go (from a globe), sky (in the sky view: turn to it) and solar (in the solar system view: focus at that scale)
    const items = [], n = this.ss("n"), en = SS.en.n, add = (name, keys, ic, go, pri = 5, sky = null, solar = null) => items.push({ name, keys: [...new Set([name, ...keys].filter(Boolean).map(fold))], ic, go, pri, sky, solar });
    const solarFocus = (h) => () => this.go(h, { z: this.focusZoom(h) });
    const skyObj = (h, name) => () => { const eq = this.skyEqOf(h); if (eq) this.skyLookEq(eq, name); };
    add(n[0], [en[0], "sun"], "☉", () => this.goBody({ kind: "sun" }), 0, () => this.skyFind("sun"), solarFocus({ kind: "sun" }));
    PLANETS.forEach((p, i) => add(n[i + 1], [en[i + 1], p[0]], ["☿", "♀", "⊕", "♂", "♃", "♄", "⛢", "♆", "♇"][i], i === 2 ? () => this.navigate("earth", () => this.goHome()) : () => this.goBody({ kind: "planet", ref: i }), 0,
      i === 2 ? null : () => this.skyFind(en[i + 1]), solarFocus({ kind: "planet", ref: i })));
    add(this.t("moon"), ["moon", "luna"], "☾", () => this.navigate("moon", null), 0, () => this.skyFind("moon"), solarFocus({ kind: "planet", ref: 2 }));
    for (const row of this.smallBodies()) { const nmB = sbName(row[0]), h = { kind: "small", ref: row }; add(nmB, [row[0], row[10]?.n].filter(Boolean), "☄", () => this.goBody(h), 2, skyObj(h, nmB), solarFocus(h)); }
    for (const pr of PROBES) { const h = { kind: "probe", ref: pr }; add(pr.name, [], "🛰", () => this.goBody(h), 2, skyObj(h, pr.name), solarFocus(h)); }
    ["geo", "stars", "deep"].forEach((c) => this.useChunk(c)); // the index is rebuilt as each arrives
    const cz = this.cosmos(), nm = (x) => czName(x, this.lang), alt = (x) => (typeof x === "string" ? [] : Object.values(x));
    for (const st of cz.stars) { const h = { kind: "cstar", ref: st }; add(nm(st.n), alt(st.n), "✦", () => this.goBody(h), 3, skyObj(h, nm(st.n)), solarFocus(h)); }
    for (const ga of cz.local) { const h = { kind: "cgal", ref: ga }; add(nm(ga.n), alt(ga.n), "🌀", () => this.goBody(h), 3, skyObj(h, nm(ga.n)), solarFocus(h)); }
    for (const cl of cz.clusters) { const h = { kind: "ccl", ref: cl }; add(nm(cl.n), alt(cl.n), "✺", () => this.goBody(h), 4, skyObj(h, nm(cl.n)), solarFocus(h)); }
    const skyFrom = (la, lo) => () => { this.skyCamOff(); this.skyAt = [la, lo]; this.lastInfo = 0; this.dirty = true; }; // in the sky view a place on Earth is where the sky is seen from
    for (const [la, lo, , name, tr] of NE_PLACES) add(tr?.[this.lang] || name, [name, ...Object.values(tr || {})], "⌖", () => this.navigate("earth", () => this.glideTo(la, lo, 7)), 6, skyFrom(la, lo));
    let dn = null; try { dn = new Intl.DisplayNames([this.loc, "en"], { type: "region" }); } catch (e) { /* old browser */ }
    if (dn) { const de = new Intl.DisplayNames(["en"], { type: "region" }); for (const [cc, la, lo] of NE_COUNTRIES) { let a = cc, b = cc; try { a = dn.of(cc); b = de.of(cc); } catch (e) { /* unknown code */ } add(a, [b], "⊕", () => this.navigate("earth", () => this.glideTo(la, lo, 2.6)), 5, skyFrom(la, lo)); } }
    for (const [name, la, lo] of [...MOON_FEATURES, ...MOON_SITES]) add(name, [], "☾", () => this.navigate("moon", () => this.glideTo(la, lo, 3)), 6, () => this.skyFind("moon"));
    for (const [name, la, lo] of [...MARS_FEATURES, ...MARS_SITES]) add(name, [], "♂", () => this.navigate("mars", () => this.glideTo(la, lo, 3)), 6, () => this.skyFind("mars"), solarFocus({ kind: "planet", ref: 3 }));
    const in3d = new Set(cz.stars.map((s) => czName(s.n, "en")));
    for (const st of this.stars || []) if (st.n && !in3d.has(st.n)) add(st.n, [], "✧", () => this.navigate("sky", () => this.skyLookStar(st)), 3, () => this.skyLookStar(st));
    add("ISS", ["international space station", "iss"], "🛰", () => this.navigate("earth", () => { const p = this.issNow(Date.now()); if (p) { const [la, lo] = v2ll(p.v); this.glideTo(la, lo, 2.2); } }), 1, () => { if (!this.skyFind("iss", true)) this.skyPass("ISS"); });
    this.sIdx = { lang: this.lang, items };
    return items;
  },
  search(q, max = 8) {
    const f = fold(q); if (!f) return [];
    const out = [];
    for (const it of this.searchIndex()) {
      let s = 9; for (const k of it.keys) { const v = k === f ? 0 : k.startsWith(f) ? 1 : k.includes(" " + f) || k.includes("-" + f) ? 2 : k.includes(f) ? 3 : 9; if (v < s) s = v; }
      const here = (this.scene === "sky" && it.sky) || (this.scene === "solar" && it.solar) ? -3 : 0;
      if (s < 9) out.push([s * 10 + it.pri + here, it]);
    }
    const seen = new Set();
    return out.sort((a, b) => a[0] - b[0]).filter(([, it]) => { const k = fold(it.name); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, max).map((x) => x[1]);
  },
  /* to a body or object of the solar system and beyond, from wherever the view is */
  goBody(h) {
    if (this.scene === "moon" || this.leaving) { this.navigate("earth", () => this.goBody(h)); return; }
    if (this.trip) { this.navigate(null, () => this.goBody(h)); return; }
    if (h.kind === "planet" && h.ref === 2) { this.navigate("earth", () => this.goHome()); return; }
    if (this.globeOf(h)) this.go(h, { into: true }); else this.go(h, { z: this.focusZoom(h) });
  },
  renderSearch() {
    const q = this.srIn.value, list = this.search(q);
    this.srHits = list;
    this.srList.innerHTML = !q.trim() ? "" : list.length ? list.map((it, i) => `<div class="it${i === 0 ? " on" : ""}" data-i="${i}"><span class="ic">${it.ic}</span>${this.esc(it.name)}</div>`).join("") : `<div class="em">${this.esc(this.ct(3))}</div>`;
  },
  pickSearch(i) { const it = this.srHits?.[i]; if (!it) return; this.srEl.hidden = true; this.lastInput = performance.now(); this.searchGo(it); },
};
