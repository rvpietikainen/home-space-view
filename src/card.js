/* ------------------------------------------------------------------ card */
const DEFAULTS = {
  zoom: 1, texture_size: 4096, max_fps: 30, nasa_api_key: "", transition_speed: 1, idle_return: 60, spin: 0, min_magnitude: 2.5,
  satellites: ["stations", "visual"], launches: 10, pass_min_elevation: 10,
  show: { sky: true, temperature: false, wind: false, redshift: false, dipole: false, milky_way: true, constellations: true, const_names: true, ground: true, atmosphere: true, night_mode: false, night_lights: true, today: false, aurora: true, iss: true, satellites: true, launches: true, moon: true, mars: true, solar: true, sun: true, earthquakes: true, people: true, home: true, stars: true, info: true, borders: true, labels: true, grid: false, date_line: false, orbits: true, probes: true, belts: true, small_bodies: true, space_weather: true, cme_cones: true, heliosphere: true, sites: true, auto_return: true },
};
const SHOW_KEYS = Object.keys(DEFAULTS.show);
const SAT_GROUPS = ["stations", "visual", "starlink", "oneweb", "gps-ops", "galileo", "glo-ops", "beidou", "weather", "noaa", "geo", "science", "amateur"];

class HomeSpaceView extends HTMLElement {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement("home-space-view-editor"); }
  static formSchema() {
    return {
      schema: [
        { type: "grid", name: "", flatten: true, schema: [
          { name: "latitude", selector: { number: { min: -90, max: 90, step: 0.0001, mode: "box" } } },
          { name: "longitude", selector: { number: { min: -180, max: 180, step: 0.0001, mode: "box" } } },
          { name: "height", selector: { text: {} } },
          { name: "zoom", selector: { number: { min: 0.6, max: 14, step: 0.1, mode: "slider" } } },
          { name: "language", selector: { select: { mode: "dropdown", options: Object.keys(STR) } } },
          { name: "scene", selector: { select: { mode: "dropdown", options: ["earth", "sky", "moon", "mars", "solar"] } } },
          { name: "min_magnitude", selector: { number: { min: 0, max: 8, step: 0.5, mode: "slider" } } },
          { name: "preset", selector: { select: { mode: "dropdown", options: [{ value: "", label: "—" }, ...PRESET_KEYS.map((k, i) => ({ value: k, label: CT.en[1][i] }))] } } },
          { name: "control_entity", selector: { entity: { filter: [{ domain: "input_text" }, { domain: "text" }, { domain: "sensor" }] } } },
        ] },
        { name: "satellites", selector: { select: { multiple: true, mode: "list", options: SAT_GROUPS } } },
        { name: "entities", selector: { entity: { multiple: true, filter: [{ domain: "person" }, { domain: "device_tracker" }] } } },
        { type: "expandable", name: "show", title: "Layers", schema: SHOW_KEYS.map((k) => ({ name: k, selector: { boolean: {} } })) },
        { type: "expandable", name: "", flatten: true, title: "Advanced", schema: [
          { name: "texture_size", selector: { select: { options: ["2048", "4096", "8192"] } } },
          { name: "max_fps", selector: { number: { min: 5, max: 60, step: 5, mode: "slider" } } },
          { name: "transition_speed", selector: { select: { mode: "dropdown", options: [{ value: "0.5", label: "Slow" }, { value: "1", label: "Normal" }, { value: "2", label: "Fast" }, { value: "4", label: "Very fast" }] } } },
          { name: "idle_return", selector: { number: { min: 0, max: 600, step: 10, mode: "box", unit_of_measurement: "s" } } },
          { name: "spin", selector: { number: { min: 0, max: 10, step: 0.5, mode: "slider" } } },
          { name: "launches", selector: { number: { min: 0, max: 25, step: 1, mode: "box" } } },
          { name: "pass_min_elevation", selector: { number: { min: 0, max: 60, step: 5, mode: "box", unit_of_measurement: "°" } } },
          { name: "events_home_only", selector: { boolean: {} } },
          { name: "satellite_source", selector: { text: {} } },
          { name: "launch_source", selector: { text: {} } },
          { name: "nasa_api_key", selector: { text: {} } },
          { name: "control_id", selector: { text: {} } },
        ] },
      ],
      computeLabel: (s) => ({ preset: "Style", control_entity: "Control entity (commands from automations)", events_home_only: "Events list: only what is visible at home", control_id: "Card id for commands (optional)", transition_speed: "Speed of flights and transitions", latitude: "Latitude (default: Home Assistant location)", longitude: "Longitude", height: "Height (e.g. 480px, 100vh)", zoom: "Start zoom", language: "Language (default: Home Assistant)", scene: "Start view", min_magnitude: "Smallest earthquake", satellites: "Satellite groups (CelesTrak)", entities: "People and trackers (default: all persons)", texture_size: "Earth image size", max_fps: "Max frames per second", idle_return: "Return home after (0 = never)", spin: "Idle rotation (°/s)", launches: "Launches to fetch", pass_min_elevation: "Minimum pass elevation", satellite_source: "Orbital elements URL ({group} = CelesTrak group; default CelesTrak)", launch_source: "Launch Library 2 base URL (default ll.thespacedevs.com/2.3.0)", nasa_api_key: "NASA API key for coronal mass ejections (default DEMO_KEY, free key at api.nasa.gov)" })[s.name] || s.name.replace(/_/g, " "),
    };
  }
  setConfig(config) {
    this._raw = config;
    let local = {}; try { local = JSON.parse(localStorage.getItem("home-space-view:layers") || "{}"); } catch (e) { /* private mode */ }
    let lp = null; try { lp = localStorage.getItem("home-space-view:preset"); } catch (e) { /* private mode */ }
    const pre = PRESETS[fold(config.preset)], show = { ...DEFAULTS.show, ...(pre ? pre.show : {}) }; // a preset is the starting point, `show` refines it
    for (const [k, v] of Object.entries(config.show || {})) if (typeof v === "boolean") show[k] = v; // null/undefined keep the default
    for (const [k, v] of Object.entries(local)) if (typeof v === "boolean" && k in show) show[k] = v;  // choices made in the card's own layer menu
    this.cfg = { ...DEFAULTS, ...Object.fromEntries(Object.entries(config).filter(([, v]) => v != null && v !== "")), show };
    // unless set: 2048 on phones and small or low-memory devices (a 4096 map is 64 MB of GPU memory and no sharper on a small screen)
    this.cfg.texture_size = +config.texture_size || (Math.max(screen.width || 0, screen.height || 0) * (devicePixelRatio || 1) < 1400 || (navigator.deviceMemory || 8) <= 2 ? 2048 : 4096);
    this.preset = PRESETS[lp] ? lp : pre ? fold(config.preset) : null; this.cfg.fx = PRESETS[this.preset]?.fx ?? 1;
    if (this.wrap) this.applyHeight();
  }
  set layout(l) { this._layout = l; if (this.wrap) this.applyHeight(); }
  applyHeight() {
    const st = this.wrap.style;
    if (this.cfg.height || this._layout !== "panel") { st.height = this.cfg.height || (this._layout === "grid" ? "100%" : "480px"); return; }
    // a panel fills what is left under the toolbar. 100vh on a phone is the height without the browser's address bar, so the card
    // came out taller than the screen and its top slid under the toolbar; dvh follows the bar (older browsers keep the vh line)
    st.height = "calc(100vh - var(--header-height, 56px) - var(--safe-area-inset-top, 0px))";
    st.height = "calc(100dvh - var(--header-height, 56px) - var(--safe-area-inset-top, 0px))";
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, rows: 8, min_columns: 6, min_rows: 4 }; }
  set hass(h) {
    this._hass = h;
    if (!this.lang) this.lang = pickLang(this.cfg.language || h.locale?.language || h.language);
    if (!this.home) {
      const la = +(this.cfg.latitude ?? h.config.latitude), lo = +(this.cfg.longitude ?? h.config.longitude); this.home = [la, lo];
      this.cam = { earth: { v: { lat: la, lon: lo, zoom: this.cfg.zoom }, t: { lat: la, lon: lo, zoom: this.cfg.zoom } }, moon: { v: { lat: 0, lon: 0, zoom: 1 }, t: { lat: 0, lon: 0, zoom: 1 } },
        mars: { v: { lat: 0, lon: 0, zoom: 1 }, t: { lat: 0, lon: 0, zoom: 1 } }, solar: { v: { lat: 55, lon: -90, zoom: 0.7 }, t: { lat: 55, lon: -90, zoom: 1 } }, sky: { v: { lat: 25, lon: 180, zoom: 1 }, t: { lat: 25, lon: 180, zoom: 1 } } };
      this.setScene("earth");
      if (this.gl && this.cfg.scene && this.cfg.scene !== "earth") this.enterScene(this.cfg.scene);
      if (!this.autoRet()) { try { const r = JSON.parse(localStorage.getItem(this.lastKey()) || "null"); if (r && this.cam[r.sc] && [r.lat, r.lon, r.zoom].every(Number.isFinite)) this.restoreLast = r; } catch (e) { /* ignore */ } }
    }
    this.subscribeControl(h); this.watchControl(h);
  }
  ss(k) { const o = SS[this.lang] || SS.en; return k ? o[k] ?? SS.en[k] : o; }
  ev(k) { return (EV[this.lang] || EV.en)[k] ?? EV.en[k]; }
  fl(i) { return (FL[this.lang] || FL.en)[i]; }
  /* NOAA radio blackout scale from the X-ray class: M1 R1, M5 R2, X1 R3, X10 R4, X20 R5 */
  rScale(cl) { const v = parseFloat(cl.slice(1)) || 1; return cl[0] === "X" ? (v >= 20 ? 5 : v >= 10 ? 4 : 3) : cl[0] === "M" ? (v >= 5 ? 2 : 1) : 0; }
  nextCME() { const now = Date.now(); return (this.cmes || []).filter((c) => c.arr && c.arr > now - 6 * 36e5).sort((a, b) => a.arr - b.arr)[0]; }
  spaceWxRows(rows) {
    const lv = this.xrLevel(), F = (i) => this.fl(i), c = this.nextCME();
    if (lv) { const cl = this.xr.current_class, R = this.rScale(cl); rows.push(`☀ <b>${F(0)}</b> ${this.esc(cl)}${R ? ` · ${F(1)} (R${R})` : ""}`); }
    if (c) rows.push(`☀ ${F(2)} → ${this.ss("n")[3]} <b>${this.fmt("dt", c.arr)}</b> (WSA-Enlil)${c.gb ? ` · ${F(5)}` : ""}`);
  }
  lt(sec) { return sec < 3600 ? `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s` : `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min`; }
  t(k, vars) { let s = (STR[this.lang] || STR.en)[k] ?? STR.en[k]; if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace("{" + a + "}", b); return s; }
  get loc() { return { zh: "zh-CN", nb: "nb-NO" }[this.lang] || this.lang; }
  fmtFar(ms) { return this.fmt(Math.abs(ms - Date.now()) < 300 * 864e5 ? "dt" : "dty", ms); } // with the year when it is not near
  fmt(kind, ms) {
    const tz = this._hass?.config?.time_zone, key = kind + this.lang;
    const opts = { time: { hour: "2-digit", minute: "2-digit" }, day: { weekday: "short", day: "numeric", month: "short" }, dt: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, dty: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }, date: { year: "numeric", month: "long", day: "numeric" } }[kind];
    this._fmts ||= {};
    try { this._fmts[key] ||= new Intl.DateTimeFormat(this.loc, { ...opts, timeZone: tz }); } catch (e) { this._fmts[key] ||= new Intl.DateTimeFormat(this.loc, opts); }
    return this._fmts[key].format(ms);
  }
  rel(ms) {
    const s = (ms - Date.now()) / 1000, a = Math.abs(s), r = (this._rtf ||= new Intl.RelativeTimeFormat(this.loc, { numeric: "auto" }));
    return a < 3600 ? r.format(Math.round(s / 60), "minute") : a < 172800 ? r.format(Math.round(s / 3600), "hour") : r.format(Math.round(s / 86400), "day");
  }
  num(x, d = 0) { return new Intl.NumberFormat(this.loc, { maximumFractionDigits: d, minimumFractionDigits: d }).format(x); }
  esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  compass(az) { return this.t("cmp")[Math.round(wrap360(az) / 45) % 8]; }

  connectedCallback() {
    if (!this.root) this.build();
    this.running = true; requestAnimationFrame((t) => this.frame(t));
    this.timers = [setInterval(() => this.refreshData(), 60e3)]; this.refreshData(true);
    this.io = new IntersectionObserver((e) => { this.onScreen = e[e.length - 1].isIntersecting; }); this.io.observe(this);
  }
  disconnectedCallback() { this.running = false; (this.timers || []).forEach(clearInterval); this.io?.disconnect(); this.unsubscribeControl(); }

  build() {
    this.root = this.attachShadow({ mode: "open" });
    if (this._hass && !this.lang) this.lang = pickLang(this.cfg.language || this._hass.locale?.language || this._hass.language);
    this.root.innerHTML = `<style>
      :host{display:block;height:100%} ha-card{overflow:hidden;height:100%}
      .wrap{position:relative;width:100%;background:#000;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-family:var(--ha-font-family-body,var(--paper-font-body1_-_font-family,system-ui,sans-serif))}
      canvas{width:100%;height:100%;display:block;transition:opacity .25s}
      .panel{position:absolute;color:#e6eeff;background:rgba(4,10,26,.62);border-radius:10px;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
      .info{left:10px;top:10px;max-width:min(62%,460px);font-size:13px;line-height:1.5;padding:8px 11px;pointer-events:none}
      .info.small{font-size:11px;line-height:1.4;padding:5px 8px;max-width:72%}
      b{font-weight:600;color:#fff} .row{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .btns{position:absolute;right:8px;top:8px;display:flex;gap:6px}
      button{font:inherit;font-size:12px;color:#dfe8ff;background:rgba(4,10,26,.62);border:1px solid rgba(160,190,255,.25);border-radius:16px;padding:4px 10px;cursor:pointer;backdrop-filter:blur(5px)}
      button:hover{background:rgba(30,50,100,.75)}
      .detail{left:10px;bottom:22px;width:min(320px,calc(100% - 20px));font-size:12.5px;line-height:1.5;padding:10px 12px;cursor:default}
      .detail h3{margin:0 24px 4px 0;font-size:15px;font-weight:600;color:#fff;line-height:1.3}
      .detail .sub{color:#aebbe0;margin-bottom:4px} .detail .note{color:#8fa0c8;font-size:11px;margin-top:6px}
      .detail a,.src a{color:#9fd0ff;text-decoration:none} .detail a:hover,.src a:hover{text-decoration:underline}
      .x{position:absolute;right:6px;top:4px;border:0;background:none;font-size:18px;padding:2px 6px;color:#aebbe0}
      .src{right:10px;top:42px;bottom:22px;width:min(440px,calc(100% - 20px));overflow:auto;font-size:12px;line-height:1.45;padding:12px 14px;cursor:default}
      .src h3{margin:0 24px 8px 0;font-size:14px} .src div{margin-bottom:8px} .src i{color:#8fa0c8;font-style:normal}
      .ly{right:10px;top:42px;width:210px;font-size:13px;padding:10px 12px;cursor:default;max-height:calc(100% - 64px);overflow:auto}
      .ly h3{margin:0 24px 6px 0;font-size:14px} .ly label{display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer} .ly input{accent-color:#7fc4ff;margin:0}
      .ly .rs{margin-top:8px;font-size:11px}
      .scn{display:flex} .scn button{border-radius:0;margin-left:-1px} .scn button:first-child{border-radius:16px 0 0 16px;margin-left:0} .scn button:last-child{border-radius:0 16px 16px 0}
      .scn button.on{background:rgba(50,90,170,.8);color:#fff}
      .evp{right:10px;top:42px;bottom:22px;width:min(420px,calc(100% - 20px));overflow:auto;font-size:12.5px;line-height:1.5;padding:12px 14px;cursor:default}
      .evp .hm{display:flex;align-items:center;gap:6px;font-size:12px;color:#aebbe0;margin:-2px 0 8px;cursor:pointer} .evp .hm input{accent-color:#7fc4ff;margin:0} .evp .e.nv{opacity:.55} .evp .ecp{flex:0 0 44px;margin-left:auto;align-self:center}
      .evp h3{margin:0 24px 8px 0;font-size:14px} .evp .e{display:flex;gap:8px;padding:2px 0} .evp .e b{flex:0 0 auto;min-width:84px;font-weight:600} .evp .e i{color:#8fa0c8;font-style:normal}
      .stg{left:50%;transform:translateX(-50%);bottom:20px;display:flex;gap:3px;padding:4px;max-width:calc(100% - 20px);overflow-x:auto;scrollbar-width:none}
      .stg button{font-size:11px;padding:3px 8px;white-space:nowrap;background:transparent;border-color:transparent} .stg button.on{background:rgba(50,90,170,.8);border-color:rgba(160,190,255,.35)} .stg .go{border-color:rgba(160,190,255,.35)}
      .wrap.solar .detail{bottom:56px} .wrap.solar .info{max-width:calc(100% - 20px)}
      .detail img{width:100%;border-radius:6px;margin:4px 0;display:block}
      .wrap.nightmode{filter:grayscale(1) sepia(1) saturate(7) hue-rotate(-38deg) brightness(.78)}
      .lg{right:10px;top:50%;transform:translateY(-50%);padding:7px 9px 6px;font-size:10.5px;line-height:1.2;color:#cfdaf5;pointer-events:none}
      .lg .t{font-weight:600;color:#fff;text-align:center;margin-bottom:6px;white-space:nowrap} .lg .t.sep{margin-top:9px}
      .lg .sc{position:relative;height:120px;width:42px} .lg .bar{position:absolute;right:2px;top:0;bottom:0;width:9px;border-radius:4px}
      .lg .sc span{position:absolute;right:17px;transform:translateY(-50%);white-space:nowrap} .lg .sc i{position:absolute;right:0;width:13px;height:2px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6);transform:translateY(-50%)}
      .lg .hm{text-align:center;margin-top:6px;white-space:nowrap} .lg .w{display:flex;align-items:center;gap:6px;white-space:nowrap;margin:2px 0} .lg .w i{display:inline-block;width:16px}
      .credit{position:absolute;right:8px;bottom:5px;font-size:10px;color:rgba(190,210,255,.55);pointer-events:none;text-align:right}
      .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9fb4dd;font-size:14px;pointer-events:none}
      .sr{right:10px;top:42px;width:min(300px,calc(100% - 20px));padding:8px;cursor:default}
      .sr input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(160,190,255,.3);border-radius:8px;padding:6px 9px;outline:none}
      .sr .it{display:flex;gap:8px;padding:5px 6px;border-radius:6px;cursor:pointer;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .sr .it:hover,.sr .it.on{background:rgba(50,90,170,.6)}
      .sr .ic{flex:0 0 18px;text-align:center;color:#9fd0ff} .sr .em{color:#8fa0c8;font-size:12px;padding:6px}
      .pr{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px} .pr .pt{width:100%;font-size:11px;color:#8fa0c8} .pr button{font-size:11px;padding:3px 8px} .pr button.on{background:rgba(50,90,170,.8);color:#fff}
      .evp,.src,.sr,.detail{box-sizing:border-box} /* their widths include the padding: on a phone they used to stick out of the card's left edge */
      [hidden]{display:none!important}
    </style><ha-card><div class="wrap"><canvas></canvas><div class="panel info"></div>
      <div class="btns"><span class="scn"></span><button class="b-sr" title="Search">🔍</button><button class="b-ev" title="Events">📅</button><button class="b-ly" title="Layers">☰</button><button class="b-src" title="Sources">ⓘ</button></div>
      <div class="panel lg" hidden></div><div class="panel ly" hidden></div><div class="panel evp" hidden></div><div class="panel stg" hidden></div>
      <div class="panel detail" hidden></div><div class="panel src" hidden></div><div class="panel sr" hidden><input type="search" enterkeyhint="go"><div class="sl"></div></div><div class="msg"></div><div class="credit"></div></div></ha-card>`;
    const $ = (s) => this.root.querySelector(s);
    this.wrap = $(".wrap"); this.cv = $("canvas"); this.ctx = this.cv.getContext("2d"); this.infoEl = $(".info"); this.btnsEl = $(".btns"); this.msgEl = $(".msg");
    this.detailEl = $(".detail"); this.srcEl = $(".src"); this.creditEl = $(".credit"); this.scnEl = $(".scn"); this.evEl = $(".evp"); this.lgEl = $(".lg");
    this.applyHeight();
    this.scnEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { this.travel(b.dataset.s); this.lastInput = performance.now(); } });
    this.lyEl = $(".ly"); this.stgEl = $(".stg");
    this.stgEl.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; this.lastInput = performance.now();
      if (b.dataset.sk) { this.skyTimeBtn(b.dataset.sk); return; }
      if (b.classList.contains("back")) { this.unfocus(); return; }
      if (b.classList.contains("go")) { if (this.tour) this.tour = false; else { if (this.target.zoom < CZ_STAGES[7] * 1.5) this.target.zoom = this.view.zoom = 1; this.tour = { t0: performance.now(), z0: Math.min(1, this.view.zoom) }; } }
      else { this.tour = false; this.target.zoom = CZ_STAGES[+b.dataset.i]; }
      this.renderStages(); this.dirty = true;
    });
    this.srEl = $(".sr"); this.srIn = $(".sr input"); this.srList = $(".sr .sl");
    const only = (el) => { for (const x of [this.srcEl, this.lyEl, this.evEl, this.srEl]) if (x !== el) x.hidden = true; el.hidden = !el.hidden; return !el.hidden; };
    $(".b-sr").addEventListener("click", () => { if (only(this.srEl)) { this.srIn.placeholder = this.ct(2); this.srIn.value = ""; this.renderSearch(); setTimeout(() => this.srIn.focus(), 0); } });
    this.srIn.addEventListener("input", () => this.renderSearch());
    this.srIn.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") this.pickSearch(0); if (e.key === "Escape") this.srEl.hidden = true; });
    this.srList.addEventListener("click", (e) => { const it = e.target.closest(".it"); if (it) this.pickSearch(+it.dataset.i); });
    $(".b-src").addEventListener("click", () => { if (only(this.srcEl)) this.renderSources(); });
    $(".b-ly").addEventListener("click", () => { if (only(this.lyEl)) this.renderLayers(); });
    $(".b-ev").addEventListener("click", () => { if (only(this.evEl)) this.renderEvents(); });
    this.evEl.addEventListener("click", (e) => { if (e.target.closest(".x")) this.evEl.hidden = true; });
    this.evEl.addEventListener("change", (e) => { if (!e.target.closest(".hm")) return; try { localStorage.setItem("home-space-view:ev-home", e.target.checked ? "1" : "0"); } catch (x) { /* private mode */ } this.renderEvents(); this.lastInfo = 0; });
    this.lyEl.addEventListener("change", (e) => { const k = e.target.dataset.k; if (k) this.setLayer(k, e.target.checked); });
    this.lyEl.addEventListener("click", (e) => {
      if (e.target.closest(".x")) this.lyEl.hidden = true;
      const pb = e.target.closest("[data-p]"); if (pb) { this.applyPreset(pb.dataset.p); this.renderLayers(); }
      if (e.target.closest(".rs")) { try { localStorage.removeItem("home-space-view:layers"); localStorage.removeItem("home-space-view:preset"); } catch (x) { /* ignore */ } this.setConfig(this._raw); this.renderLayers(); this.afterLayerChange(); }
    });
    this.detailEl.addEventListener("click", (e) => { if (e.target.closest(".x")) { this.sel = null; this.detailEl.hidden = true; } if (e.target.closest(".fo") && this.sel) this.focusOn(this.sel); if (e.target.closest(".obs") && this.sel) this.setObserver(this.sel.ref); if (e.target.closest(".obsoff")) this.setObserver(null); });
    this.srcEl.addEventListener("click", (e) => { if (e.target.closest(".x")) this.srcEl.hidden = true; });
    this.renderSceneBtns();
    this.gl = new GlobeGL(this.cfg.texture_size);
    if (this.gl.broken) { this.msgEl.textContent = this.t("nogl"); return; }
    this.msgEl.textContent = this.t("load");
    const w = this.gl.maxTex;
    loadImage(gibs("BlueMarble_NextGeneration", w, w / 2)).then((im) => { this.gl.texture("day", im, { mip: true }); this.msgEl.textContent = ""; this.dirty = true; }).catch(() => { this.msgEl.textContent = "NASA GIBS ✕"; });
    this.stars = []; this.borders = this.coast = this.lakes = [];
    this.useChunk("geo", () => { this.borders = decodeBorders(NE_BORDERS); this.coast = decodeBorders(NE_COAST); this.lakes = decodeBorders(NE_LAKES); this.labelLang = null; });
    this.useChunk("stars", () => { this.stars = decodeStars(); this.starCache = null; });
    if (this.scene) this.setScene(this.scene);
    if (this.home && this.cfg.scene && this.cfg.scene !== "earth") this.enterScene(this.cfg.scene);
    this.updateCredit();
    this.bindInput();
  }
  /* a data chunk, then fn once it is there; the search index and the view are rebuilt with the new data */
  useChunk(c, fn) {
    if (chunkOk[c]) { if (fn) fn(); return true; }
    loadChunk(c).then(() => { if (fn) fn(); this.sIdx = null; this.dirty = true; this.lastInfo = 0; if (this.srEl && !this.srEl.hidden) this.renderSearch(); }).catch(() => {});
    return false;
  }
  /* the solar system's deep-sky data: built once its chunk has arrived, an empty sky meanwhile */
  cosmos() {
    if (chunkOk.deep && !this.cz) { // the cosmic web (about 0.1 s) is built while the card is idle, not on the frame that first needs it
      const cz = (this.cz = buildCosmos()); (window.requestIdleCallback || ((f) => setTimeout(f, 500)))(() => { if (!cz.web) cz.web = makeWeb(); }, { timeout: 5000 });
    }
    if (chunkOk.deep && !this.cz.gal.length && !this.galReq && (!this.galFail || Date.now() - this.galFail > 36e5)) { // 2MRS from VizieR; after a failure, again in an hour
      this.galReq = true; const cz = this.cz;
      load2MRS().then((g) => { this.galReq = false; if (!g) { this.galFail = Date.now(); return; } cz.gal = galAU(g); this.dirty = true; this.lastInfo = 0; });
    }
    if (chunkOk.deep) { const cz = this.cz; if (!cz.far && chunkOk.stars && this.stars.length) { farStars(cz, this.stars); this.sIdx = null; } return cz; }
    this.useChunk("deep");
    return this.czEmpty || (this.czEmpty = buildCosmos());
  }
  buildLabels() {
    const lang = this.lang || "en"; if (this.labelLang === lang) return; this.labelLang = lang;
    this.places = NE_PLACES.map((p) => ({ v: ll2v(p[0], p[1]), rank: p[2], name: p[4]?.[lang] || p[3] }));
    const dn = regionNames(String(this.loc || "").toLowerCase().startsWith(lang) ? this.loc : lang);
    this.countries = NE_COUNTRIES.map((c) => { let name = c[0]; try { name = dn?.of(c[0]) || c[0]; } catch (e) { /* unknown code */ } return { v: ll2v(c[1], c[2]), rank: c[3], name }; });
  }
  updateCredit() {
    const s = this.cfg.show, parts = this.scene === "sky" ? ["Yale BSC", "Tycho-2", "NASA/JPL", "CelesTrak", "NOAA SWPC"] : this.scene === "body" ? [this.body?.look === "trek" ? this.body.credit : this.body?.kind === "sun" ? "NASA SDO · Helioviewer" : "", "IAU WGCCRE", "Yale BSC"] : this.scene === "moon" ? ["NASA/GSFC/ASU LROC", "IAU"] : this.scene === "mars" ? ["NASA/USGS Viking MDIM 2.1", "IAU", s.sites && "NASA/JPL-Caltech MMGIS"] : this.scene === "solar" ? ["NASA/JPL Horizons", "JPL SBDB", "NOAA SWPC", "NASA DONKI", "Yale BSC", "2MRS"] : ["NASA GIBS", s.aurora && "NOAA SWPC", s.earthquakes && "USGS", (s.satellites || s.iss) && "CelesTrak", s.launches && "Launch Library 2", (s.borders || s.labels) && "Natural Earth", s.labels && "Wikidata", (s.temperature || s.wind) && "NOAA GFS"];
    this.creditEl.textContent = parts.filter(Boolean).join(" · ");
  }
  renderLayers() {
    const L = LY[this.lang] || LY.en, C = this.czT(), keys = [...(SCENE_LAYERS[this.scene] || LAYER_KEYS), ...(this.cfg.idle_return > 0 ? ["auto_return"] : [])];
    const nm = (k) => (k === "auto_return" ? C.ret : SKY_LYR.includes(k) ? this.skyLy(k) : RS_LYR.includes(k) ? this.rsT(RS_LYR.indexOf(k)) : this.scene === "solar" && k === "labels" ? C.lyr[7] : k in CZ_LYR ? C.lyr[CZ_LYR[k]] : L[2][LAYER_KEYS.indexOf(k)]);
    this.lyEl.innerHTML = `<button class="x" title="${this.esc(this.t("close"))}">×</button><h3>${this.esc(L[0])}</h3>` + this.presetRow() +
      keys.map((k) => `<label><input type="checkbox" data-k="${k}" ${this.cfg.show[k] ? "checked" : ""}>${this.esc(nm(k))}</label>`).join("") + `<button class="rs">↺ ${this.esc(L[1])}</button>`;
  }
  /* coronal mass ejections from NASA DONKI; the cache is shared by every card in the browser, so DEMO_KEY's hourly limit is never reached */
  loadCMEs() {
    const KEY = "home-space-view:cme", now = Date.now(), st = this._hass?.states?.["sensor.home_space_view_cme_arrival"];
    if (st) { // the Home Space View integration asks NASA already: take its list and leave the key's hourly limit to it
      const L = st.attributes?.cmes; if (!Array.isArray(L)) return;
      this.cmes = L.map((c) => ({ ...c, t: Date.parse(c.t), t21: Date.parse(c.t21), arr: c.arr ? Date.parse(c.arr) : null })).filter((c) => c.t21);
      return;
    }
    try { const c = JSON.parse(localStorage.getItem(KEY) || "null"); if (c && (now - c.at < 3 * 36e5 || (c.fail && now - c.fail < 36e5))) { if (c.list) this.cmes = c.list; return; } } catch (e) { /* ignore */ }
    const day = (ms) => new Date(ms).toISOString().slice(0, 10);
    getJSON(`https://api.nasa.gov/DONKI/CME?startDate=${day(now - 10 * 864e5)}&endDate=${day(now)}&api_key=${encodeURIComponent(this.cfg.nasa_api_key || "DEMO_KEY")}`).then((d) => {
      const list = [];
      for (const c of d || []) {
        const a = (c.cmeAnalyses || []).find((x) => x.isMostAccurate) || (c.cmeAnalyses || [])[0];
        if (!a || a.longitude == null || a.latitude == null || !a.speed || !a.time21_5) continue;
        const en = (a.enlilList || []).find((e) => e.estimatedShockArrivalTime) || null;
        list.push({ id: c.activityID, t: Date.parse(c.startTime), t21: Date.parse(a.time21_5), v: a.speed, lon: a.longitude, lat: a.latitude, ha: a.halfAngle || 15, type: a.type, src: c.sourceLocation || "", link: c.link, arr: en ? Date.parse(en.estimatedShockArrivalTime) : null, gb: en ? !!en.isEarthGB : false });
      }
      this.cmes = list; try { localStorage.setItem(KEY, JSON.stringify({ at: now, list })); } catch (e) { /* ignore */ }
    }).catch(() => { // over the key's limit or offline: every card in this browser waits an hour, keeping what it had
      try { const c = JSON.parse(localStorage.getItem(KEY) || "null") || {}; localStorage.setItem(KEY, JSON.stringify({ ...c, at: c.at || 0, fail: now })); } catch (e) { /* ignore */ }
    });
  }
  /* front of a CME in AU: drag-based model (Vršnak et al. 2013, Solar Phys. 285, 295): the ejection relaxes towards the solar wind speed w.
     w = 400 km/s and γ = 0.5e-7 /km (inside the published 0.2–2e-7 range) reproduce WSA-Enlil's arrival times for recent fast CMEs. */
  cmeFront(c, now) {
    const at = (ms) => { const t = (ms - c.t21) / 1000, w = 400, gm = 0.5e-7, dv = c.v - w; if (t <= 0) return 0; return ((dv >= 0 ? Math.log(1 + gm * dv * t) : -Math.log(1 - gm * dv * t)) / gm + w * t) / 149597870.7; };
    const r = at(now); if (!(c.arr > c.t21)) return 0.1 + r;
    const ra = at(c.arr); return 0.1 + (ra > 0 ? r * 0.885 / ra : r); // with NASA's arrival time (WSA-Enlil) the front is timed to reach the Earth (~0.985 AU) then
  }
  /* how a CME meets the Earth: 2 = head on (inside the cone), 1 = a glancing blow, 0 = misses (or no forecast) */
  cmeHit(c) { if (!c.arr) return 0; const sep = Math.acos(Math.cos(c.lat * RAD) * Math.cos(c.lon * RAD)) * DEG; return c.gb && sep > Math.min(60, c.ha) ? 1 : 2; }
  cmeCol(c) { return ["255,180,110", "255,125,75", "255,60,50"][this.cmeHit(c)]; }
  cmeLabel(c, now) {
    const h = this.cmeHit(c), eta = (c.arr - now) / 36e5, when = !c.arr || eta < -12 ? "" : eta > 0 && eta < 48 ? ` → ${Math.max(1, Math.round(eta))} h` : ` → ${this.fmt(eta > 0 ? "day" : "time", c.arr)}`;
    return `${this.fl(2)} ${this.num(c.v)} km/s${h === 1 ? ` · ${this.fl(5)}` : ""}${when}`;
  }
  xrLevel() { const x = this.xr; if (!x || Date.now() - Date.parse(x.time_tag) > 30 * 60e3) return 0; const c = x.current_class || ""; return c[0] === "X" ? 2 : c[0] === "M" ? 1 : 0; }
  setLayer(k, on) {
    let local = {}; try { local = JSON.parse(localStorage.getItem("home-space-view:layers") || "{}"); } catch (e) { /* ignore */ }
    local[k] = on; try { localStorage.setItem("home-space-view:layers", JSON.stringify(local)); localStorage.removeItem("home-space-view:preset"); } catch (e) { /* ignore */ }
    this.preset = null; this.cfg.fx = 1;
    this.cfg.show[k] = on; this.afterLayerChange();
  }
  afterLayerChange() { this.refreshData(false); this.updateCredit(); this.infoEl.hidden = !this.cfg.show.info; this.lastInfo = 0; this.dirty = true; }
  renderSources() {
    const s = this.cfg.show, on = { earth: 1, moon: s.moon, mars: s.mars, solar: s.solar, aurora: s.aurora, earthquakes: s.earthquakes, satellites: s.satellites || s.iss, launches: s.launches, borders: s.borders || s.labels, labels: s.labels, iss: s.iss, always: 1 };
    this.srcEl.innerHTML = `<button class="x" title="${this.esc(this.t("close"))}">×</button><h3>${this.esc(this.t("sources"))}</h3>` +
      SOURCES.filter((x) => on[x.k]).map((x) => `<div><b>${x.url ? `<a href="${x.url}" target="_blank" rel="noopener">${this.esc(x.name)}</a>` : this.esc(x.name)}</b><br>${this.esc(x.what)}${x.lic ? `<br><i>${this.esc(x.lic)}</i>` : ""}</div>`).join("") +
      `<div><i>Home Space View ${VERSION} · MIT License</i></div>`;
  }

  /* ------------------------------------------------------------ data */
  async refreshData(first) {
    if (!this.gl || this.gl.broken) return;
    const now = Date.now(), s = this.cfg.show, due = (k, ms) => { if (first || !this.due?.[k] || now - this.due[k] > ms) { (this.due ||= {})[k] = now; return true; } return false; };
    if ((s.satellites || s.iss) && due("sat", 30 * 60e3)) this.loadSats();
    if (s.iss && !this.issRec && due("iss", 4 * 60e3)) this.loadIssFallback().catch(() => {});
    if (s.launches && this.cfg.launches > 0 && due("ll", this.launchSoon ? 5 * 60e3 : 20 * 60e3)) this.loadLaunches();
    if (s.temperature || s.wind) this.loadWeather();
    if (s.earthquakes && due("eq", 5 * 60e3)) {
      const m = this.cfg.min_magnitude, feed = m >= 4.5 ? "4.5_day" : m >= 2.5 ? "2.5_day" : m >= 1 ? "1.0_day" : "all_day";
      getJSON(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`).then((d) => {
        this.quakes = d.features.filter((f) => f.properties.mag >= m).map((f) => ({ id: f.id, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], depth: f.geometry.coordinates[2], mag: f.properties.mag, place: f.properties.place, time: f.properties.time, url: f.properties.url }));
      }).catch(() => {});
    }
    if (s.night_lights && !this.nightReq) { this.nightReq = 1; const w = this.gl.maxTex; loadImage(gibs("VIIRS_Black_Marble", w, w / 2)).then((im) => { this.gl.texture("night", im, { mip: true }); this.dirty = true; }).catch(() => { this.nightReq = 0; }); }
    if (this.scene === "solar" && due("flr", 15 * 60e3)) getJSON("https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json").then((d) => { this.flares = d; }).catch(() => {});
    if ((this.scene === "solar" || s.sun) && due("xr", 5 * 60e3)) getJSON("https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json").then((d) => { this.xr = d[0]; }).catch(() => {});
    if (due("cme", this._hass?.states?.["sensor.home_space_view_cme_arrival"] ? 5 * 60e3 : 30 * 60e3)) this.loadCMEs();
    if (s.today && due("today", 3 * 36e5)) {
      // NOAA-20 and NOAA-21 pass about 50 min apart, so together they close each other's swath gaps; the day before fills what is still missing
      const w = Math.min(this.cfg.texture_size, this.gl.maxTex);
      [["today", 1], ["today2", 2]].forEach(([key, ago]) => {
        const urls = TODAY_LAYERS.map((L) => gibs(L, w, w / 2) + "&TIME=" + gibsDay(ago));
        Promise.all(urls.map((u) => loadImage(u).catch(() => null))).then((ims) => { const im = mergeSwaths(ims.filter(Boolean)); if (im) { this.gl.texture(key, im, { mip: true }); this.dirty = true; } });
      });
      loadIRClouds(Math.min(2048, w)).then((r) => { if (r) { this.gl.texture("ir", r.data, { w: r.w, h: r.h, mip: true }); this.irDay = r.day; this.dirty = true; } }).catch(() => {});
    }
    if (s.aurora && due("aur", 15 * 60e3)) {
      getJSON("https://services.swpc.noaa.gov/json/ovation_aurora_latest.json").then((d) => {
        const px = new Uint8Array(360 * 181 * 4); this.auroraGrid = new Uint8Array(360 * 181);
        for (const [lon, lat, v] of d.coordinates) { const i = (lat + 90) * 360 + (lon % 360); this.auroraGrid[i] = v; px[i * 4] = Math.min(255, v * 2.55); px[i * 4 + 3] = 255; }
        this.gl.texture("aur", px, { w: 360, h: 181 }); this.dirty = true;
      }).catch(() => {});
      getJSON("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json").then((d) => { const last = d[d.length - 1]; this.kp = Array.isArray(last) ? parseFloat(last[1]) : parseFloat(last.Kp); }).catch(() => {});
    }
  }
  async loadSats() {
    const groups = [...new Set([...(this.cfg.show.iss ? ["stations"] : []), ...(this.cfg.show.satellites ? this.cfg.satellites : [])])], seen = new Set(), all = [];
    for (const g of groups) {
      if (!/^[a-z0-9-]+$/.test(g)) continue;
      const src = (this.cfg.satellite_source || "https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=csv").replace("{group}", g);
      const txt = await cachedFetch("gp:" + src, src, 12 * 36e5, "text");
      if (!txt) break; // CelesTrak policy: stop querying after an error
      if (!/^OBJECT_NAME/.test(txt)) continue;
      for (const s of parseOMM(txt, g)) if (!seen.has(s.id)) { seen.add(s.id); all.push(s); }
      if (!all.length) continue;
      this.sats = this.cfg.show.satellites ? all.slice() : all.filter((s) => s.id === 25544);
      const iss = all.find((s) => s.id === 25544)?.rec || null; if (iss && !this.issRec) this.passT = 0; this.issRec = iss;
      this.satPos = null; this.dirty = true;
    }
  }
  async loadIssFallback() {
    const t = Math.floor(Date.now() / 1000), ts = Array.from({ length: 10 }, (_, i) => t - 30 * 60 + i * 10 * 60);
    const d = await getJSON(`https://api.wheretheiss.at/v1/satellites/25544/positions?timestamps=${ts.join(",")}&units=kilometers`);
    this.issFb = d.map((p) => ({ t: p.timestamp * 1000, v: ll2v(p.latitude, p.longitude), alt: p.altitude, vel: p.velocity / 3600 }));
  }
  async loadLaunches() {
    const n = Math.min(25, this.cfg.launches | 0), ttl = this.launchSoon ? 15 * 60e3 : 60 * 60e3;
    const base = (this.cfg.launch_source || "https://ll.thespacedevs.com/2.3.0").replace(/\/$/, "");
    const d = await cachedFetch("ll2:" + base + n, `${base}/launches/upcoming/?limit=${n}&mode=normal`, ttl);
    if (!d) return;
    const old = new Map((this.launches || []).map((L) => [L.id + L.net, L.track]));
    this.launches = parseLaunches(d).sort((a, b) => a.net - b.net);
    const now0 = Date.now();
    if ((this.launches || []).some((L) => L.net < now0 + 30 * 60e3 && L.net > now0 - 3 * 36e5) || this.launchSoon) {
      const p = await cachedFetch("ll2:prev" + base, `${base}/launches/previous/?limit=3&mode=normal`, 15 * 60e3);
      const recent = parseLaunches(p).filter((L) => now0 - L.net < 3 * 36e5 && !this.launches.some((x) => x.id === L.id));
      this.launches = [...recent, ...this.launches].sort((a, b) => a.net - b.net);
    }
    for (const L of this.launches) L.track = old.get(L.id + L.net) || launchTrack(L);
    const now = Date.now(); this.launchSoon = this.launches.some((L) => Math.abs(L.net - now) < 2 * 36e5);
    this.dirty = true;
  }
  issNow(ms) {
    if (this.issRec) { const p = satEcef(this.issRec, ms); return p && { v: norm(p.r), alt: len3(p.r) - R_EARTH, speed: p.speed, r: p.r }; }
    const T = this.issFb; if (!T || T.length < 2 || ms < T[0].t || ms > T[T.length - 1].t) return null;
    let i = 0; while (i < T.length - 2 && T[i + 1].t < ms) i++;
    const a = T[i], b = T[i + 1], k = (ms - a.t) / (b.t - a.t), v = norm(slerp(a.v, b.v, k));
    return { v, alt: a.alt + (b.alt - a.alt) * k, speed: a.vel, r: scale(v, R_EARTH + a.alt) };
  }
  people() {
    const h = this._hass; if (!h || !this.cfg.show.people) return [];
    const ids = this.cfg.entities || Object.keys(h.states).filter((e) => e.startsWith("person."));
    return ids.map((id) => h.states[id]).filter((s) => s && s.attributes.latitude != null)
      .map((s) => ({ id: s.entity_id, name: s.attributes.friendly_name || s.entity_id, lat: +s.attributes.latitude, lon: +s.attributes.longitude, changed: Date.parse(s.last_changed) }));
  }

  /* ----------------------------------------------------------- scenes */
  setScene(sc, keepTrip) {
    if (!keepTrip) this.trip = null;
    this.scene = sc; this.view = this.cam[sc].v; this.target = this.cam[sc].t; this.dirty = true;
    if (this.scnEl) this.renderSceneBtns();
    if (this.creditEl) this.updateCredit();
    this.sel = null; if (this.detailEl) this.detailEl.hidden = true;
    this.lastInfo = 0;
    if (this.lyEl && !this.lyEl.hidden) this.renderLayers();
    if (this.wrap) { this.wrap.classList.toggle("solar", sc === "solar"); this.wrap.classList.toggle("nightmode", sc === "sky" && !!this.cfg.show.night_mode); }
    this.focus = null; this.fw = 0; this.fpos = null; this.flight = null; this.leaving = null;
    if (this.stgEl) { this.stgEl.hidden = sc !== "solar" && sc !== "sky"; this.tour = false; if (sc === "solar") this.renderStages(); else if (sc === "sky") this.renderSkyTime(); }
  }
  renderSceneBtns() {
    const list = ["earth", "sky", "moon", "mars", "solar"].filter((k) => k === "earth" || this.cfg.show[k] !== false), sym = { earth: "⊕", sky: "✧", moon: "☾", mars: "♂", solar: "☉" };
    const name = { earth: this.t("earth"), sky: this.skyName(), moon: this.t("moon"), mars: this.ss("n")[4], solar: this.ss("solar") };
    this.scnEl.hidden = list.length < 2;
    this.scnEl.innerHTML = list.map((k) => `<button data-s="${k}" class="${k === this.scene ? "on" : ""}" title="${this.esc(name[k])}">${sym[k]}${k === this.scene && !this.small ? " " + this.esc(name[k]) : ""}</button>`).join("")
      + (this.scene === "body" && this.body ? `<button data-s="body" class="on">● ${this.esc(this.body.name)}</button>` : "");
  }
  enterScene(sc, z0 = 0.55) {
    if (sc === "sky") return this.enterSky();
    if (sc === "moon") return this.enterMoon(z0);
    if (sc === "mars") { const m = marsView(Date.now()); this.cam.mars = { v: { lat: m.earth[0], lon: m.earth[1], zoom: z0 }, t: { lat: m.earth[0], lon: m.earth[1], zoom: 1 } }; this.setScene("mars"); this.loadBody("mars", 2); return; }
    if (sc === "solar") { this.cam.solar.t.zoom = 1; this.cam.solar.v.zoom = 0.7; this.due && (this.due.flr = 0); this.setScene("solar"); this.refreshData(); return; }
    this.setScene("earth");
  }
  enterMoon(z0 = 0.55) {
    const o = moonOrientation(days(Date.now()));
    this.cam.moon.v = { lat: o.earth[0], lon: o.earth[1], zoom: z0 }; this.cam.moon.t = { lat: o.earth[0], lon: o.earth[1], zoom: 1 };
    this.setScene("moon");
    this.loadBody("moon", 2);
  }
  async loadBody(body, z) {
    const L = (this.lvl ||= {}), Q = (this.lvlQ ||= {});
    if (Q[body] >= z || L[body] >= z) return;
    Q[body] = z; if (!L[body]) this.msgEl.textContent = this.t("load");
    const cols = 2 ** (z + 1), rows = 2 ** z, c = document.createElement("canvas"); c.width = cols * 256; c.height = rows * 256;
    const g = c.getContext("2d"), jobs = []; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) jobs.push([r, k]);
    let ok = 0;
    const tile = body === "mars" ? marsTile : body === "moon" ? moonTile : this.body?.tile;
    const worker = async () => { while (jobs.length) { const [r, k] = jobs.shift(); try { const im = await loadImage(tile(z, r, k)); g.drawImage(im, k * 256, r * 256); ok++; } catch (e) { /* missing tile */ } } };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (ok > (rows * cols) / 2) { this.gl.texture(body, c, { mip: true }); L[body] = z; this.dirty = true; }
    if (this.scene === body || (this.scene === "body" && this.body?.tex === body)) this.msgEl.textContent = ok ? "" : "NASA Trek ✕";
  }

  /* ----------------------------------------------------------- input */
  bindInput() {
    const P = new Map(), el = this.wrap; let pinch = 0, down = null;
    const ui = (e) => e.composedPath().some((n) => n.classList && ((n.classList.contains("panel") && !n.classList.contains("info")) || ["BUTTON", "A", "INPUT", "LABEL"].includes(n.tagName)));
    el.addEventListener("pointerdown", (e) => { if (ui(e)) return; if (this.tour) { this.tour = false; this.renderStages(); } el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.lastInput = performance.now(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; el.style.cursor = "grabbing"; });
    const end = (e) => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pinch = 0; el.style.cursor = "grab";
      if (down && e.type === "pointerup" && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600) this.click(e);
      down = null;
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("pointermove", (e) => {
      if (!P.has(e.pointerId)) return; const [x0, y0] = P.get(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.lastInput = performance.now();
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoomBy(d / pinch); pinch = d; down = null; return; }
      if (this.scene === "sky") { const k = this.skyFov() / Math.min(this.cv.clientWidth, this.cv.clientHeight); this.skyFollow = null; this.target.lon = wrap180(this.target.lon - (e.clientX - x0) * k); this.target.lat = clamp(this.target.lat + (e.clientY - y0) * k, -20, 89.5); this.view.lat = this.target.lat; this.view.lon = this.target.lon; return; }
      if (this.scene === "solar") { const up = Math.cos(this.target.lat * RAD) < 0 ? -1 : 1; this.target.lon = wrap180(this.target.lon - (e.clientX - x0) * 0.35 * up); this.target.lat = wrap180(this.target.lat + (e.clientY - y0) * 0.35); this.view.lat = this.target.lat; this.view.lon = this.target.lon; return; }
      const k = ((this.camDist() - 1) / (this.fpx || 400)) * DEG * 0.9 * Math.min(2, window.devicePixelRatio || 1), cl = Math.cos(this.target.lat * RAD);
      this.target.lon = wrap180(this.target.lon - ((e.clientX - x0) * k) / ((cl < 0 ? -1 : 1) * Math.max(0.2, Math.abs(cl))));
      this.target.lat = wrap180(this.target.lat + (e.clientY - y0) * k);
      this.view.lat = this.target.lat; this.view.lon = this.target.lon;
    });
    el.addEventListener("wheel", (e) => { if (ui(e)) return; e.preventDefault(); this.lastInput = performance.now(); this.zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    el.addEventListener("dblclick", (e) => {
      if (ui(e)) return;
      if (this.scene === "solar") { const h = this.pickAt(e); if (h && (h.kind === "sun" || this.focusable(h.kind))) this.focusOn(h); return; } // a miss does nothing: ↩ and the stage buttons go back
      if (this.scene === "sky") { const h = this.pickAt(e); if (h?.v) { this.skySel = { kind: h.kind, ref: h.ref, name: h.name, v: h.v }; this.skyLookV(h.v, 2.5); } return; }
      this.goHome();
    });
  }
  pickAt(e) {
    const r = this.cv.getBoundingClientRect(), dpr = this.dpr || 1, x = (e.clientX - r.left) * dpr, y = (e.clientY - r.top) * dpr;
    let best = null, bd = 1e9;
    for (let i = (this.hits || []).length - 1; i >= 0; i--) { const h = this.hits[i], d = Math.hypot(h.x - x, h.y - y) - h.r; if (d < 8 * dpr && d < bd) { bd = d; best = h; } }
    return best;
  }
  click(e) {
    const best = this.pickAt(e);
    if (!best) { if (this.sel) { this.sel = null; this.detailEl.hidden = true; } return; }
    if (best.kind === "moon") { this.enterMoon(0.08); return; }
    if (best.kind === "mark") return;
    if (best.kind.startsWith("sky")) { this.skySel = { kind: best.kind, ref: best.ref, name: best.name, v: best.v }; this.lastInfo = 0; this.dirty = true; return; }
    if (best.kind === "sun" && !this.flares) getJSON("https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json").then((d) => { this.flares = d; if (this.sel?.kind === "sun") this.renderDetail(); }).catch(() => {});
    this.sel = { kind: best.kind, ref: best.ref }; this.selInfo = null;
    if (best.kind === "sat") this.selInfo = { passes: satPasses(best.ref.rec, this.home[0], this.home[1], Date.now(), 48, this.cfg.pass_min_elevation).filter((p) => p.vis) };
    this.renderDetail(); this.dirty = true;
  }
  /* focus in the solar view: the view centres on an object (and follows it) instead of the Sun */
  focusable(k) { return ["sun", "planet", "probe", "small", "cstar", "cgal", "ccl"].includes(k); }
  /* small bodies: the built-in list plus, from the integration, the interstellar objects and those passing Earth (with their
     JPL approach time and distance as an 11th item). Kept while the state objects stay the same, so drawing allocates nothing. */
  smallBodies() {
    const st = this._hass?.states || {}, a = st["sensor.home_space_view_next_close_approach"]?.attributes?.orbits, b = st["sensor.home_space_view_interstellar_objects"]?.attributes?.orbits;
    if (this.sbC && this.sbC.a === a && this.sbC.b === b && this.sbC.s === SMALL_BODIES) return this.sbC.list; // the list arrives with the deep chunk
    const list = SMALL_BODIES.slice(), num = (r) => /^(\d+) /.exec(r[0])?.[1];
    const ism = b?.length ? b.map((r) => (r[10] ? r : [...r, INTERSTELLAR.find((x) => x[0].split("/")[0] === r[0].split("/")[0])?.[10] || { est: 1 }])) : INTERSTELLAR;
    for (const r of ism.concat(Array.isArray(a) ? a : [])) { // a built-in one (Apophis) gets the approach data instead of a twin
      const n = num(r), i = n ? list.findIndex((x) => num(x) === n) : -1;
      if (i >= 0 && i < SMALL_BODIES.length) list[i] = [...list[i].slice(0, 10), { ...r[10], n: r[0] }]; else list.push(r); // n: its JPL name, for find
    }
    if (this.sbC) this.sIdx = null; // the search index lists them
    this.sbC = { a, b, s: SMALL_BODIES, list }; return list;
  }
  focusPos(f, d) { const r = f.ref; return f.kind === "sun" ? [0, 0, 0] : f.kind === "planet" ? planetXYZ(PLANETS[r], d) : f.kind === "probe" ? probeXYZ(r, d) : f.kind === "small" ? sbXYZ(r, d) : r.v; }
  focusName(f) { return f.kind === "sun" ? this.ss("n")[0] : f.kind === "planet" ? this.ss("n")[f.ref + 1] : f.kind === "probe" ? f.ref.name : f.kind === "small" ? f.ref[0] : czName(f.ref.n, this.lang); }
  speed() { return clamp(+this.cfg.transition_speed || 1, 0.25, 8); }
  focusOn(h) {
    if (this.scene !== "solar" || !h) return;
    if (["sun", "planet", "small", "cstar"].includes(h.kind) && this.globeOf(h)) { this.go(h, { into: true }); return; } // bodies: all the way to their own globe
    if (!this.focusable(h.kind)) return;
    this.go(h, { z: this.focusZoom(h) });
  }
  focusZoom(h) {
    const ly = (x) => x * AU_LY;
    if (h.kind === "cstar") return 200 / ly(6); if (h.kind === "cgal") return 200 / ly(Math.max(3e5, h.ref.kly * 3000)); if (h.kind === "ccl") return 200 / ly(4e7);
    const r = len3(this.focusPos(h, days(Date.now()) + TT_UTC / 86400) || [1, 0, 0]); return 200 / clamp(1.6 * r, 0.15, 400);
  }
  unfocus(keepZoom) {
    if (!this.focus) return;
    if (keepZoom) { this.focus = null; this.lastInfo = 0; this.renderStages(); this.dirty = true; return; } // zoomed far out: glide back to the natural centre
    this.go(null, { z: this.focus.prev ?? 1 });
  }
  fly(to, z1, then) { this.go(to, { z: z1, then }); }
  flyInto(h) { this.go(h, { into: true }); }
  /* ---- one scale from a globe close up to the map of the solar system and beyond: a body changes hands between the two when its true size on
     the map grows to the size of its dot; the direction of view and "up" carry over, so nothing jumps */
  gF() { return (0.44 * Math.min(this.cv.width, this.cv.height)) / Math.tan(Math.asin(1 / 3.2)); } // the globe camera's focal length [px]
  rsOf(zg) { const D = 1 + 2.2 / zg; return this.gF() / Math.sqrt(D * D - 1); } // a globe's radius on the screen at zoom zg [px]
  zgOf(rs) { return 2.2 / (Math.sqrt(1 + (this.gF() / rs) ** 2) - 1); }
  hKm(h) { return h.kind === "sun" ? 695700 : h.kind === "planet" ? PLANETS[h.ref][3] : this.bodyFor(h)?.r || 1; }
  dotPx(h) { const d = this.dpr || 1; return d * (h.kind === "planet" ? 2.2 + 1.4 * Math.log10(PLANETS[h.ref][3] / 1000 + 1) : h.kind === "small" ? (h.ref[1] === 2 ? 2.2 : 1.7) : h.kind === "cstar" ? { A: 2.8, F: 2.5, G: 2.3, K: 2.1, M: 1.7 }[h.ref.sp] || 2 : 6); }
  zHand(h) { return (200 * this.dotPx(h) * 149597870.7) / (Math.min(this.cv.width, this.cv.height) * 0.46 * this.hKm(h)); } // map zoom where the true size equals the dot
  globeOf(h) { return !h ? null : h.kind === "planet" && h.ref === 2 ? "earth" : h.kind === "planet" && h.ref === 3 && this.cfg.show.mars ? "mars" : ["sun", "planet", "small", "cstar"].includes(h.kind) && this.bodyFor(h) ? "body" : null; }
  hOf(sc) { return sc === "earth" ? { kind: "planet", ref: 2 } : sc === "mars" ? { kind: "planet", ref: 3 } : sc === "body" ? this.body?.h : null; }
  linked(sc) { return !!this.hOf(sc) && (sc !== "earth" || this.cfg.show.solar); }
  frameA(sc, d) { return sc === "body" ? this.bodyFrame(this.body, d) : starFrame(sc, d); }
  toEcl(A, v) { const q = add(add(scale(A[0], v[0]), A[1], v[1]), A[2], v[2]), c = Math.cos(E2000), n = Math.sin(E2000); return [q[0], q[1] * c + q[2] * n, -q[1] * n + q[2] * c]; } // globe frame -> ecliptic
  solarLL(N) { return [Math.asin(clamp(N[2], -1, 1)) * DEG, Math.atan2(-N[0], -N[1]) * DEG]; } // the map camera that looks along -N
  solarN(V) { const az = V.lon * RAD, el = V.lat * RAD; return [-Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)]; }
  nearA() { const h = this.hOf(this.scene); return h && this.linked(this.scene) ? clamp(Math.log(this.view.zoom / this.zgOf(this.dotPx(h))) / Math.log(4), 0, 1) : 1; } // fades in what the map does not show
  rollFor(sc) { // near the hand-over the globe camera turns about the line of sight until its "up" is the map's
    const h = this.hOf(sc); if (!h || !this.linked(sc)) return 0;
    const V = this.view, w = clamp(1 - Math.log(V.zoom / this.zgOf(this.dotPx(h))) / Math.log(10), 0, 1); if (w <= 0) return 0;
    const A = this.frameA(sc, days(Date.now()) + TT_UTC / 86400), la = V.lat * RAD, lo = V.lon * RAD, N = ll2v(V.lat, V.lon), U = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], R = cross(scale(N, -1), U);
    const [el, az] = this.solarLL(this.toEcl(A, N)).map((x) => x * RAD), Us = [Math.sin(az) * Math.sin(el), Math.cos(az) * Math.sin(el), Math.cos(el)];
    return w * Math.atan2(dot(Us, this.toEcl(A, R)), dot(Us, this.toEcl(A, U)));
  }
  toSolar(sc, trip) { // globe -> map
    const h = this.hOf(sc), d = days(Date.now()) + TT_UTC / 86400, A = this.frameA(sc, d), V = this.view, T = this.target, [el, az] = this.solarLL(this.toEcl(A, ll2v(V.lat, V.lon))), k = this.zHand(h) / this.dotPx(h);
    this.cam.solar = { v: { lat: el, lon: az, zoom: k * this.rsOf(V.zoom) }, t: { lat: el, lon: az, zoom: k * this.rsOf(T.zoom) } };
    this.setScene("solar", trip); this.refreshData();
    if (!trip) { this.focus = { kind: h.kind, ref: h.ref, prev: 1 }; this.fw = 1; this.fpos = this.focusPos(this.focus, d); this.renderStages(); }
  }
  toGlobe(h, trip) { // map -> globe
    const sc = this.globeOf(h); if (!sc) return;
    if (sc === "body") { this.body = this.bodyFor(h); this.prepBody(this.body); }
    const d = days(Date.now()) + TT_UTC / 86400, A = this.frameA(sc, d), V = this.view, T = this.target, ll = this.bodyLL(A, ecl2eq(this.solarN(V))), k = this.dotPx(h) / this.zHand(h);
    this.cam[sc] = { v: { lat: ll[0], lon: ll[1], zoom: this.zgOf(k * V.zoom) }, t: { lat: ll[0], lon: ll[1], zoom: this.zgOf(k * T.zoom) } };
    this.setScene(sc, trip);
    if (sc === "mars") this.loadBody("mars", 2);
  }
  /* a trip: pull back from a globe, fly over the map, go in to a globe. Over the map the zoom and pan follow van Wijk & Nuij (2003), which keeps
     the apparent speed constant; the globe parts zoom at that same rate, and the whole trip eases only at its two ends */
  go(to, o = {}) {
    const RHO = 1.4, d = days(Date.now()) + TT_UTC / 86400, segs = [], sc0 = this.scene;
    let A = null, w0;
    if (sc0 === "solar") { const F = this.flight; A = F ? (F.e > 0.5 ? F.to : F.from) : this.focus && { kind: this.focus.kind, ref: this.focus.ref }; w0 = 200 / this.view.zoom; }
    else { A = this.hOf(sc0); const rs0 = this.rsOf(this.view.zoom), rs1 = this.dotPx(A); if (rs0 > rs1) segs.push({ k: "out", S: Math.log(rs0 / rs1) / RHO, rs0 }); w0 = 200 / this.zHand(A); }
    const into = o.into ? this.globeOf(to) : null, w1 = into ? 200 / this.zHand(to) : 200 / (o.z || 1);
    const D = len3(add(to ? this.focusPos(to, d) : [0, 0, 0], A ? this.focusPos(A, d) : [0, 0, 0], -1));
    segs.push({ k: "map", ...vanWijk(w0, w1, D, RHO), from: A, to: to && { kind: to.kind, ref: to.ref }, D });
    if (into) { const rs0 = this.dotPx(to), rs1 = this.rsOf(into === "earth" ? this.cfg.zoom : 1); segs.push({ k: "in", S: Math.max(0, Math.log(rs1 / rs0) / RHO), rs0, sc: into, h: to }); }
    let S = 0; for (const g of segs) { g.s0 = S; S += g.S; }
    this.trip = { t0: performance.now(), T: clamp(520 * S, 2600, 14000) / this.speed(), S, segs, prev: sc0 === "solar" ? (this.focus?.prev ?? this.view.zoom) : 1, then: o.then };
    if (sc0 === "solar") this.flight = { from: A, to: segs.find((g) => g.k === "map").to, e: 0 };
    this.focus = null; this.fw = 0; this.tour = false; this.leaving = null; this.lastInput = performance.now(); this.lastInfo = 0; this.renderStages(); this.dirty = true;
  }
  stepTrip() {
    const P = this.trip, t = clamp((performance.now() - P.t0) / P.T, 0, 1), s = P.S * tripEase(t, P.T), V = this.view, T = this.target;
    const g = P.segs.find((x) => s < x.s0 + x.S) || P.segs[P.segs.length - 1], ls = clamp(s - g.s0, 0, g.S);
    if (g.k === "out") V.zoom = T.zoom = this.zgOf(g.rs0 * Math.exp(-1.4 * ls));
    else if (g.k === "map") {
      if (this.scene !== "solar") this.toSolar(this.scene, true);
      const F = (this.flight ||= { from: g.from, to: g.to, e: 0 }); F.from = g.from; F.to = g.to;
      V.zoom = T.zoom = 200 / g.w(ls); F.e = g.D > 0 ? clamp(g.u(ls) / g.D, 0, 1) : 1;
    } else {
      if (this.scene !== g.sc) { V.zoom = T.zoom = this.zHand(g.h); this.toGlobe(g.h, true); g.v0 = ll2v(this.view.lat, this.view.lon); g.v1 = g.sc === "earth" ? ll2v(...this.home) : this.litDir(g.sc, g.h, g.v0); }
      const z = this.zgOf(g.rs0 * Math.exp(1.4 * ls)); this.view.zoom = this.target.zoom = z;
      if (g.v1) { // on the way in the camera swings round to home (Earth) or to the lit side (the others)
        const e = g.S > 0 ? ls / g.S : 1, k = e * e * (3 - 2 * e), th = Math.acos(clamp(dot(g.v0, g.v1), -1, 1)), v = th < 1e-4 ? g.v1 : add(scale(g.v0, Math.sin((1 - k) * th) / Math.sin(th)), g.v1, Math.sin(k * th) / Math.sin(th));
        this.view.lat = this.target.lat = Math.asin(clamp(v[2], -1, 1)) * DEG; this.view.lon = this.target.lon = Math.atan2(v[1], v[0]) * DEG;
      }
    }
    if (t >= 1) this.endTrip();
  }
  litDir(sc, h, m) { // a view at most 40° from the Sun's direction, turned as little as possible from m; the Sun from Earth; stars as they are
    if (h.kind === "cstar") return null;
    const d = days(Date.now()) + TT_UTC / 86400, A = this.frameA(sc, d);
    if (h.kind === "sun") { const u = ecl2eq(planetXYZ(PLANETS[2], d)); return norm(A.map((x) => dot(x, u))); } // the Sun from Earth's side, where today's SDO image is
    const u = ecl2eq(scale(this.focusPos(h, d), -1)), sv = norm(A.map((x) => dot(x, u))), c = dot(m, sv), lim = 40 * RAD;
    if (Math.acos(clamp(c, -1, 1)) <= lim) return null;
    let p = add(m, sv, -c); p = len3(p) > 1e-6 ? norm(p) : norm(cross(sv, [0, 0, 1]));
    return add(scale(sv, Math.cos(lim)), p, Math.sin(lim));
  }
  endTrip() {
    const P = this.trip, g = P.segs[P.segs.length - 1]; this.trip = null;
    if (g.k === "map") { this.flight = null; if (g.to) { this.focus = { ...g.to, prev: P.prev }; this.fw = 1; this.fpos = this.focusPos(g.to, days(Date.now()) + TT_UTC / 86400); } else { this.focus = null; this.fw = 0; this.fpos = null; } }
    this.lastInfo = 0; this.renderStages(); this.dirty = true;
    if (P.then) P.then();
  }
  /* the body view: any planet, dwarf planet, asteroid, comet, the Sun or a star as a globe you can turn */
  bodyFor(h) {
    const n = this.ss("n");
    if (h.kind === "sun") return { ...BODY.sun, h: { kind: "sun" }, key: "sun", kind: "sun", name: n[0], tex: "b_sun" };
    if (h.kind === "planet") { const key = PLANETS[h.ref][0]; return BODY[key] && { ...BODY[key], h: { kind: h.kind, ref: h.ref }, key, kind: "planet", name: n[h.ref + 1], tex: "b_" + key }; }
    if (h.kind === "small") {
      const row = h.ref, name = sbName(row[0]), low = name.toLowerCase(), key = Object.keys(BODY).find((k) => low.includes(k));
      const b = { look: "rock", col: "#8a8278", r: row[10]?.r || 1, est: !!row[10]?.est || (row[10]?.ld != null && !key), ...(key ? BODY[key] : {}), h: { kind: "small", ref: row }, key: key || low, kind: "small", name, tex: "b_" + (key || low), comet: row[1] === 1, shape: !(key && BODY[key].tile) };
      b.shp = bodyShape(key, [...b.tex].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 2147483647, 7), b.r, b.comet); return b;
    }
    if (h.kind === "cstar") { const sp = h.ref.sp, rad = h.ref.rad; return { h: { kind: "cstar", ref: h.ref }, key: "star", kind: "star", name: czName(h.ref.n, this.lang), r: 695700 * (rad || STAR_R[sp] || 1), col: STAR_COL[sp] || "#fff", look: "star", est: !rad, tex: "b_star_" + sp }; }
    return null;
  }
  bodyFrame(b, d) { const R = b.rot || [270, 0, 66.56, 0, 0, 900], T = d / 36525; return bodyAxes((R[0] + R[1] * T) * RAD, (R[2] + R[3] * T) * RAD, wrap360(R[4] + R[5] * d) * RAD); } // unknown spin: about the ecliptic pole
  bodyLL(A, u) { const v = norm(u); return [Math.asin(clamp(dot(v, A[2]), -1, 1)) * DEG, Math.atan2(dot(v, A[1]), dot(v, A[0])) * DEG]; }
  bodyPos(b, d) { return b.kind === "sun" ? [0, 0, 0] : this.focusPos(b.h, d); }
  prepBody(b) {
    if (this.gl.tex[b.tex]) return;
    if (b.look === "trek") { this.loadBody(b.tex, 2); return; }
    if (b.look === "map") { // a grey map shipped with the card, coloured by brightness
      const R = (this.mapReq ||= {}); if (R[b.tex]) return; R[b.tex] = 1;
      const im = new Image(); im.onload = () => {
        const c = bodyCanvas(im.width, im.height), x = c.getContext("2d"); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height), q = D.data, P = b.pal.map(([t, h]) => [t, hexRGB(h)]);
        const lut = Array.from({ length: 256 }, (_, v) => { const t = v / 255; let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [t0, c0] = P[i], [t1, c1] = P[i + 1], f = clamp((t - t0) / (t1 - t0), 0, 1); return c0.map((u, j) => u + (c1[j] - u) * f); });
        for (let i = 0; i < q.length; i += 4) { const L = lut[q[i]]; q[i] = L[0]; q[i + 1] = L[1]; q[i + 2] = L[2]; }
        x.putImageData(D, 0, 0); this.gl.texture(b.tex, c, { mip: true }); this.dirty = true;
      };
      im.onerror = () => { R[b.tex] = 0; this.gl.texture(b.tex, rockTexture(b, 7), { mip: true }); };
      if (!b.map && b.chunk) { R[b.tex] = 0; this.useChunk(b.chunk, () => { BODY.pluto.map = b.map = PLUTO_MAP; BODY.pluto.edge = b.edge = PLUTO_EDGE; this.prepBody(b); }); return; }
      im.src = b.map; return;
    }
    const seed = [...b.tex].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 2147483647, 7);
    this.gl.texture(b.tex, b.look === "bands" ? bandTexture(b) : b.look === "star" ? starTexture(b.col, seed) : rockTexture(b, seed), { mip: true });
  }
  diveBody(h) {
    const b = this.bodyFor(h); if (!b) return;
    this.body = b; this.prepBody(b);
    const d = days(Date.now()) + TT_UTC / 86400, A = this.bodyFrame(b, d), E = planetXYZ(PLANETS[2], d);
    const ll = b.kind === "star" ? [15, 0] : this.bodyLL(A, ecl2eq(add(E, this.bodyPos(b, d), -1))); // seen from Earth's side
    this.cam.body = { v: { lat: ll[0], lon: ll[1], zoom: 0.03 }, t: { lat: ll[0], lon: ll[1], zoom: 1 } };
    this.setScene("body");
  }
  drawBodyScene(g, K) {
    const b = this.body; if (!b) return;
    const d = days(Date.now()) + TT_UTC / 86400, s = this.cfg.show, A = this.bodyFrame(b, d), pos = this.bodyPos(b, d), star = b.look === "star";
    if (s.stars) this.drawStars(g, K, A);
    const sun = star ? hexRGB(b.col).map((v) => v / 255) : ll2v(...this.bodyLL(A, ecl2eq(scale(pos, -1)))), rS = len3(pos), lit = !star && b.kind !== "sun" && s.sun;
    const nA = this.nearA(); g.globalAlpha = nA;
    if (lit) this.drawSunDisc(g, K, sun, rS);
    g.globalAlpha = 1;
    if (b.rings) this.drawRings(g, K, b, sun, false);
    if (star) { // a soft bloom around a star
      const q = K.proj([0, 0, 0]), Rs = K.f / Math.sqrt(Math.max(1.0001, dot(K.C, K.C)) - 1);
      if (q) { const gr = g.createRadialGradient(q[0], q[1], Rs * 0.9, q[0], q[1], Rs * 3.2), [r0, g0, b0] = hexRGB(b.col); gr.addColorStop(0, `rgba(${r0},${g0},${b0},.35)`); gr.addColorStop(1, `rgba(${r0},${g0},${b0},0)`); g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], Rs * 3.2, 0, 7); g.fill(); }
    }
    const img = this.gl.render({ W: K.W, H: K.H, cx: K.cx, cy: K.cy, f: K.f, uCam: K.C, uR: K.R, uU: K.U, uF: K.F, uSun: sun, kind: star ? 4 : b.look === "bands" ? 3 : 1, day: b.tex, shine: star ? 0 : 0.008, shape: b.shp });
    if (img) g.drawImage(img, 0, 0);
    if (b.rings) this.drawRings(g, K, b, sun, true);
    if (lit) { g.globalAlpha = nA; this.drawSunlight(g, K, sun, this.view.zoom, rS); g.globalAlpha = 1; }
    if (b.kind === "sun") this.drawSdo(g, K, A, d);
    if (b.comet) this.drawComa(g, K, sun, len3(pos));
  }
  /* Saturn's rings in its equator plane: the far half before the globe, the near half after it; the unlit side looks dimmer */
  drawRings(g, K, b, sun, front) {
    const N = norm(K.C), th = Math.atan2(-N[0], N[1]), lit = Math.sign(sun[2]) === Math.sign(K.C[2]) ? 1 : 0.4, a0 = front ? th : th + Math.PI, n = 72;
    for (const [r0, r1, al, col] of b.rings) {
      g.beginPath(); let ok = true;
      for (let k = 0; k <= n && ok; k++) { const t = a0 + (Math.PI * k) / n, q = K.proj([r1 * Math.cos(t), r1 * Math.sin(t), 0]); if (!q) ok = false; else if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
      for (let k = n; k >= 0 && ok; k--) { const t = a0 + (Math.PI * k) / n, q = K.proj([r0 * Math.cos(t), r0 * Math.sin(t), 0]); if (!q) ok = false; else g.lineTo(q[0], q[1]); }
      if (!ok) continue; g.closePath(); g.fillStyle = col; g.globalAlpha = al * lit; g.fill();
    }
    g.globalAlpha = 1;
  }
  /* a comet near the Sun, seen close to the nucleus (illustration): a faint haze, gas jets from the sunlit side, and the start of
   * the tail pointing away from the Sun. Stronger nearer the Sun; none beyond 5 AU. */
  drawComa(g, K, sun, r) { // soft stretched glows: one continuous tail and five jets, no separate puffs
    if (r > 5) return; const q = K.proj([0, 0, 0]); if (!q) return;
    const a = clamp(1.5 / (r * r), 0.06, 1), Rs = K.f / Math.sqrt(Math.max(1.0001, dot(K.C, K.C)) - 1), tx = -dot(sun, K.R), ty = dot(sun, K.U), sl = Math.hypot(tx, ty);
    const ux = sl > 1e-3 ? tx / sl : 0, uy = sl > 1e-3 ? ty / sl : 1, L = Math.hypot(K.W, K.H) * sl; // (ux, uy): away from the Sun on screen
    g.save(); g.globalCompositeOperation = "lighter";
    const gc = g.createRadialGradient(q[0], q[1], Rs * 0.4, q[0], q[1], Rs * 5); gc.addColorStop(0, `rgba(200,225,255,${0.1 * a})`); gc.addColorStop(1, "rgba(200,225,255,0)");
    g.fillStyle = gc; g.beginPath(); g.arc(q[0], q[1], Rs * 5, 0, 7); g.fill();
    const glow = (cx, cy, ang, len, wid, al, col) => { // an ellipse len × wid, soft all round (a radial gradient stretched along ang)
      g.save(); g.translate(cx, cy); g.rotate(ang); g.scale(len / wid, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, wid);
      gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(0.5, `rgba(${col},${al * 0.45})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, wid, 0, 7); g.fill(); g.restore();
    };
    const ta = Math.atan2(uy, ux);
    if (L > 4) for (const [t0, t1, w, al] of [[0, 0.3, 1.3, 0.1], [0.05, 0.6, 2.4, 0.07], [0.15, 1, 4.2, 0.05]]) { const m = (L * (t0 + t1)) / 2; glow(q[0] + ux * m, q[1] + uy * m, ta, (L * (t1 - t0)) / 2 + Rs * w * 0.5, Rs * w, al * a, "170,210,255"); } // the tail widens and fades away from the Sun
    const s0 = Math.atan2(-uy, -ux); // jets leave the sunlit side
    for (const [o, len] of [[-0.75, 2.4], [-0.38, 3.2], [0.04, 2.0], [0.42, 2.8], [0.8, 2.2]]) {
      const th = s0 + o * Math.min(1, 0.4 + sl), cx = Math.cos(th), cy = Math.sin(th), l = Rs * len * (0.6 + 0.4 * sl), m = Rs * 0.4 + l / 2;
      glow(q[0] + cx * m, q[1] + cy * m, th, l / 2 + Rs * 0.15, Rs * 0.28, 0.13 * a, "215,235,255");
    }
    g.restore();
  }


  /* the Sun today: the latest SDO/HMI image (via Helioviewer) where you look at it from Earth's side; elsewhere it fades to the drawn surface */
  loadSdo() {
    this.sdoReq = 1; const im = new Image(), t = new Date(Date.now() - 30 * 60e3).toISOString().slice(0, 19) + "Z";
    im.onload = () => { this.sdo = { img: im, at: Date.now() }; this.sdoReq = 0; this.dirty = true; };
    im.onerror = () => { this.sdo = { at: Date.now() }; this.sdoReq = 0; };
    im.src = `https://api.helioviewer.org/v2/takeScreenshot/?date=${t}&imageScale=2.5&layers=${encodeURIComponent("[SDO,HMI,HMI,continuum,1,100]")}&x0=0&y0=0&width=900&height=900&display=true&watermark=false`;
  }
  drawSdo(g, K, A, d) {
    const S = this.sdo; if ((!S || Date.now() - S.at > 3 * 36e5) && !this.sdoReq) this.loadSdo(); if (!S?.img) return;
    const E = planetXYZ(PLANETS[2], d), e = ll2v(...this.bodyLL(A, ecl2eq(E))), a = clamp((dot(norm(K.C), e) - 0.94) / 0.05, 0, 1); if (a <= 0) return;
    const q = K.proj([0, 0, 0]), Rs = K.f / Math.sqrt(Math.max(1.0001, dot(K.C, K.C)) - 1), w = 900 * (Rs / ((0.982 * 959.63) / len3(E) / 2.5)); // the disc in these images is 1.8 % smaller than 959.63" (measured) if (!q) return;
    g.save(); g.beginPath(); g.arc(q[0], q[1], Rs * 0.998, 0, 7); g.clip(); g.globalAlpha = a; g.drawImage(S.img, q[0] - w / 2, q[1] - w / 2, w, w);
    g.globalCompositeOperation = "multiply"; g.fillStyle = "#ffd08c"; g.fillRect(q[0] - Rs, q[1] - Rs, 2 * Rs, 2 * Rs); g.restore();
  }
  bodyRows() {
    const b = this.body; if (!b) return [];
    const B = BD[this.lang] || BD.en, S = this.ss(), C = this.czT(), d = days(Date.now()) + TT_UTC / 86400, pos = this.bodyPos(b, d), E = planetXYZ(PLANETS[2], d), dE = len3(add(pos, E, -1));
    const rot = b.rot ? 24 / Math.abs(b.rot[5] / 360) : null, dur = rot == null ? "" : rot < 48 ? `${Math.floor(rot)} h ${Math.round((rot % 1) * 60)} min` : `${this.num(rot / 24, 1)} d`;
    const rows = [`● <b>${this.esc(b.name)}</b> · ${B.rad} <b>${b.est && b.kind === "small" ? "≈ " : ""}${this.num(b.r, b.r < 10 ? 2 : 0)} km</b>${dur ? ` · ${B.day} <b>${dur}</b>` : ""}`];
    if (b.kind === "star") { const x = b.h.ref; rows.push(`<b>${this.num(x.ly, x.ly < 100 ? 2 : 0)} ${C.ly}</b> · ${C.cls} ${this.esc(x.cls || x.sp)}`); rows.push(`<i>${b.est ? B.est : B.illus}${x.far ? " · Wikipedia" : ""}</i>`); return rows; }
    rows.push(`${S.fromE} <b>${this.czDist(dE)}</b> · ${S.lt} <b>${this.czLight(dE)}</b>${b.kind === "sun" ? "" : ` · ${B.fromS} <b>${this.czDist(len3(pos))}</b>`}`);
    if (b.kind !== "sun") { const f = 1 / len3(pos) ** 2; rows.push(`☀ ${B.light.replace("{p}", `<b>${f >= 10 ? this.num(f, 0) + " ×" : f >= 1 ? this.num(f, 1) + " ×" : this.num(f * 100, f < 0.01 ? 2 : 1) + " %"}</b>`)}`); }
    const xr = b.kind === "small" ? b.h.ref : null;
    if (xr?.[3] >= 1) rows.push(`✧ ${C.ism} · ${C.vinf} <b>${this.num(29.7847 / Math.sqrt(-xr[2]), 1)} km/s</b>`);
    if (xr?.[10]?.ld != null) rows.push(`☄ ${C.ca} <b>${this.fmtFar(Date.parse(xr[10].t))}</b> · <b>${this.num(xr[10].ld, 2)}</b> ${C.ld}`);
    if (b.kind === "sun") { this.spaceWxRows(rows); if (this.sdo?.img) rows.push(`<i>${B.surf}: SDO/HMI (NASA), ${B.sdo} · Helioviewer</i>`); return rows; }
    rows.push(`<i>${b.look === "trek" ? `${B.surf}: ${this.esc(b.credit)}` : b.look === "map" ? `${B.surf}: ${this.esc(b.credit)} · ${B.tint} · ${B.unimg.replace("{d}", -b.edge)}` : b.shp?.src != null ? B.shp.replace("{s}", b.shp.src || "") : b.shape && b.kind === "small" ? B.shape : B.illus}${b.comet ? ` · ${len3(pos) > 5 ? B.dorm : B.coma}` : ""}</i>`);
    return rows;
  }
  /* arriving at a globe: it starts as a dot and grows to its usual size */
  dive(sc, zT) {
    if (sc === "earth") { const [la, lo] = this.home; this.cam.earth = { v: { lat: la, lon: lo, zoom: 0.03 }, t: { lat: la, lon: lo, zoom: zT || this.cfg.zoom } }; this.setScene("earth"); }
    else if (sc === "moon") this.enterMoon(0.03); else if (sc === "mars") this.enterScene("mars", 0.03); else this.enterScene(sc);
  }
  /* leaving a globe: it shrinks to a dot, then the next view takes over */
  leave(then) { if (this.leaving) return; this.leaving = then; this.target.zoom = 0.03; this.tour = false; this.lastInput = performance.now(); }
  /* the view buttons: every change of view is a trip */
  travel(sc) {
    const cur = this.scene; if (sc === cur || this.trip || this.leaving) return;
    if (cur === "sky") { this.fromSky(sc); return; }
    if (sc === "sky") { if (cur !== "earth" && !this.pending) this.pending = { sc: "sky", fn: null, until: performance.now() + 40e3, asked: performance.now() }; this.toSky(); return; }
    if (cur === "earth" && sc === "moon") { this.enterMoon(0.08); return; } // the Moon is next door
    if (cur === "moon") { this.leave(() => { this.dive("earth", 0.6); if (sc !== "earth") { this.view.zoom = this.target.zoom = 0.1; this.travel(sc); } }); return; }
    if (sc === "moon") { this.go({ kind: "planet", ref: 2 }, { into: true, then: () => this.enterMoon(0.08) }); return; }
    if (sc === "solar") { this.go(null, { z: 1 }); return; }
    this.go(this.hOf(sc), { into: true });
  }
  /* zooming past the end of a view moves to the next one: Earth and Mars out to the solar system, the Moon out to Earth, and back in */
  overscroll(f, dir) {
    const now = performance.now(); if (now - (this.overT || 0) > 700 || this.overDir !== dir) this.over = 0;
    this.overT = now; this.overDir = dir; this.over += Math.abs(Math.log(f)); if (this.over < 0.5) return false; this.over = 0; return true;
  }
  zoomOutOf(sc) { if (sc === "moon") this.leave(() => this.dive("earth", 0.6)); }
  zoomBy(f) {
    if (this.trip) return; // trips are short: let them land
    if (this.scene === "sky") { this.target.zoom = clamp(this.target.zoom * f, 0.67, 60); return; }
    if (this.scene === "solar") {
      if (this.tour) { this.tour = false; this.renderStages(); }
      const fz = this.focus, hand = fz && this.globeOf(fz); // zooming in on a body ends in its globe (the hand-over is in frame())
      this.target.zoom = clamp(this.target.zoom * (this.target.zoom < 0.6 ? Math.pow(f, 2.5) : f), CZ_MIN, hand ? this.zHand(fz) * 3 : fz ? 6000 : 100); return; } // beyond the planets every step covers more decades
    if (this.leaving) { if (f > 1) { this.leaving = null; this.target.zoom = 0.6; } return; }
    if (this.linked(this.scene)) { this.target.zoom = clamp(this.target.zoom * (this.target.zoom < 0.6 ? Math.pow(f, 1.6) : f), this.zgOf(this.dotPx(this.hOf(this.scene))) * 0.4, { mars: 8, body: 8 }[this.scene] || 14); return; } // out to the map without a seam
    if (f < 1 && this.target.zoom <= 0.601 && this.scene === "moon") { if (this.overscroll(f, -1)) this.zoomOutOf(this.scene); return; }
    this.target.zoom = clamp(this.target.zoom * f, 0.6, { moon: 8, mars: 8, body: 8 }[this.scene] || 14);
  }
  autoRet() { return this.cfg.idle_return > 0 && this.cfg.show.auto_return !== false; }
  lastKey() { return "home-space-view:last:" + (this.cfg.control_id || location.pathname); }
  goHome() {
    if (this.scene === "sky") { Object.assign(this.target, { lat: 25, lon: 180, zoom: 1 }); this.skySel = null; this.skyFollow = null; }
    else if (this.scene === "moon") { const o = moonOrientation(days(Date.now())); Object.assign(this.target, { lat: o.earth[0], lon: o.earth[1], zoom: 1 }); }
    else if (this.scene === "mars") { const m = marsView(Date.now()); Object.assign(this.target, { lat: m.earth[0], lon: m.earth[1], zoom: 1 }); }
    else if (this.scene === "solar") { Object.assign(this.target, { lat: 55, lon: -90, zoom: 1 }); this.tour = false; this.focus = null; this.renderStages(); }
    else Object.assign(this.target, { lat: this.home[0], lon: this.home[1], zoom: this.cfg.zoom });
    this.lastInput = performance.now();
  }
  camDist() { return 1 + 2.2 / this.view.zoom; }

  /* ---------------------------------------------------------- frame */
  makeStars(n) { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); return { v: [q * Math.cos(a), q * Math.sin(a), z], m: Math.pow(r(), 3), c: r() }; }); }
  frame(ts) {
    if (!this.running) return;
    requestAnimationFrame((t) => this.frame(t));
    if (this.onScreen === false || document.hidden || !this.home || !this.gl || this.gl.broken) return;
    const sinceInput = performance.now() - (this.lastInput || 0), flying = this.scene === "earth" && this.launches?.some((L) => L.flying);
    const busy = sinceInput < 1500 || this.easing || this.tour || this.trip || this.leaving || this.glide || this.pending, fps = busy ? this.cfg.max_fps : flying || (this.scene === "earth" && this.cfg.show.sun && this.view.zoom < 3) || this.tour || (this.scene === "solar" && this.xrLevel()) ? 10 : (this.cmeVis && this.cfg.show.space_weather && (this.scene === "solar" || this.scene === "earth")) || (this.scene === "solar" && this.tailVis) || (this.ndFast && this.scene === "earth" && this.cfg.show.date_line) ? 15 : Math.min(4, this.cfg.max_fps), fpsWant = Math.min(this.cfg.max_fps, Math.max(fps, this.wantFps || 0)); // a layer that moves asks for its own rate
    if (ts - (this.lastFrame || 0) < 1000 / fpsWant && !this.dirty) return;
    const dt = Math.min(0.1, (ts - (this.lastFrame || ts)) / 1000); this.lastFrame = ts; this.dirty = false;
    const idle = sinceInput / 1000;
    if (this.queued) { const c = this.queued; this.queued = null; this.command(c); }
    this.stepPending(); this.stepGlide();
    if (this.restoreLast && !this.trip && !this.pending) { // auto-return off: start where this browser left the card
      const r = this.restoreLast; this.restoreLast = null; if (r.sc !== this.scene) this.enterScene(r.sc);
      Object.assign(this.target, { lat: r.lat, lon: r.lon, zoom: r.zoom }); Object.assign(this.view, { lat: r.lat, lon: r.lon });
    }
    if (!this.autoRet() && ts - (this.lastSave || 0) > 5000 && !this.trip && !this.leaving && !this.pending && !this.glide && !this.tour && ["earth", "moon", "mars", "solar", "sky"].includes(this.scene)) {
      this.lastSave = ts; const T = this.target, k = JSON.stringify({ sc: this.scene, lat: +T.lat.toFixed(3), lon: +T.lon.toFixed(3), zoom: +T.zoom.toPrecision(4) });
      if (k !== this.lastSaved) { this.lastSaved = k; try { localStorage.setItem(this.lastKey(), k); } catch (e) { /* private mode */ } }
    }
    if (this.autoRet() && !this.tour && !this.pending && !this.glide && Date.now() > (this.holdUntil || 0) && this.lastInput && idle > this.cfg.idle_return && idle < this.cfg.idle_return + 1) { const want = this.cfg.scene || "earth"; if (this.scene !== want) this.travel(want); else this.goHome(); }
    if (this.cfg.spin && idle > 5) this.target.lon = wrap180(this.target.lon + this.cfg.spin * dt);
    if (this.tour && this.scene === "solar") { // one decade every 2.5 s of wall time, whatever the frame rate
      const T0 = this.target; T0.zoom = this.view.zoom = Math.max(CZ_STAGES[7], this.tour.z0 * Math.pow(10, (-(performance.now() - this.tour.t0) * this.speed()) / 2500));
      if (T0.zoom <= CZ_STAGES[7] * 1.0001) { this.tour = false; this.renderStages(); }
    }
    if (this.trip) this.stepTrip(); // a trip sets the zoom itself
    if (this.leaving && this.view.zoom < 0.045) { const f = this.leaving; this.leaving = null; f(); }
    const V = this.view, T = this.target, k = 1 - Math.exp(-dt * 4 * this.speed()), dl = wrap180(T.lon - V.lon), dla = wrap180(T.lat - V.lat);
    this.easing = Math.abs(dl) > 0.01 || Math.abs(dla) > 0.01 || Math.abs(Math.log(T.zoom / V.zoom)) > 0.002 || !!this.trip || !!this.glide;
    V.lon = wrap180(V.lon + dl * k); V.lat = wrap180(V.lat + dla * k); V.zoom *= Math.exp(Math.log(T.zoom / V.zoom) * k);
    { const fT = this.focus ? 1 : 0, fw = this.fw || 0; this.fw = Math.abs(fT - fw) < 0.002 ? fT : fw + (fT - fw) * k; if (this.fw !== fT) this.easing = true; }
    if (!this.trip && !this.tour) { // the hand-over between a globe and the map, both ways, at the same size of the body
      const sc = this.scene;
      if (this.linked(sc) && V.zoom <= this.zgOf(this.dotPx(this.hOf(sc))) * 1.0005 && T.zoom < V.zoom) this.toSolar(sc);
      else if (sc === "solar" && this.focus && this.fw > 0.999 && this.globeOf(this.focus) && V.zoom >= this.zHand(this.focus) * 0.9995 && T.zoom > V.zoom) this.toGlobe(this.focus);
    }
    this.roll = this.linked(this.scene) ? this.rollFor(this.scene) : 0;
    this.wantFps = 0; try { this.draw(); } catch (e) { if (!this.drawErr) console.error("home-space-view", e); this.drawErr = e; }
    if (!busy && this.scene === "earth") this.maybeDetail();
    if ((this.scene === "moon" || this.scene === "mars") && V.zoom > 2.2 && this.gl.maxTex >= 4096 && this.lvl?.[this.scene] === 2) this.loadBody(this.scene, 3);
    if (performance.now() - (this.lastInfo || 0) > 1000) { this.lastInfo = performance.now(); this.updateInfo(); if (this.sel) this.renderDetail(); }
  }
  camera(W, H, dpr) {
    const N = ll2v(this.view.lat, this.view.lon), dist = this.camDist(), C = scale(N, dist), F = scale(N, -1);
    const la = this.view.lat * RAD, lo = this.view.lon * RAD; let U = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)]; // north up, and upside down past the poles: rotation is free
    let R = cross(F, U); const ro = this.roll || 0; if (ro) { U = add(scale(U, Math.cos(ro)), R, Math.sin(ro)); R = cross(F, U); } // turned about the line of sight near the hand-over to the map
    const f = (0.44 * Math.min(W, H)) / Math.tan(Math.asin(1 / 3.2)); this.fpx = f;
    const cx = W / 2, cy = H / 2 + (this.cfg.show.info && !this.small ? Math.min(H * 0.06, 30 * dpr) : 0);
    const proj = (p) => { const v = add(p, C, -1), z = dot(v, F); return z <= 1e-6 ? null : [cx + (dot(v, R) / z) * f, cy - (dot(v, U) / z) * f, z]; };
    const onSide = (p) => dot(p, C) > 1.0005;
    const hidden = (p) => { const dv = add(p, C, -1), L = len3(dv), r = scale(dv, 1 / L), b = dot(C, r), di = b * b - (dist * dist - 1); if (di <= 0) return false; const tn = -b - Math.sqrt(di); return tn > 0 && tn < L - 1e-4; };
    const ray = (x, y) => { const rd = norm(add(add(F, R, (x - cx) / f), U, -(y - cy) / f)), b = dot(C, rd), di = b * b - (dist * dist - 1); if (di < 0 || b > 0) return null; return add(C, rd, -b - Math.sqrt(di)); };
    return { N, C, F, U, R, f, cx, cy, dist, proj, onSide, hidden, ray, W, H, dpr };
  }

  draw() {
    const dpr = (this.dpr = Math.min(2, window.devicePixelRatio || 1)), W = Math.round(this.cv.clientWidth * dpr), H = Math.round(this.cv.clientHeight * dpr);
    if (!W || !H) return;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.small = this.cv.clientWidth < 560; this.infoEl.classList.toggle("small", this.small);
    { // on a phone the buttons take the top row: the info panel goes under them instead of behind them
      const cw = this.cv.clientWidth, bw = this.btnsEl.offsetWidth, key = cw + ":" + bw + ":" + this.scene;
      if (key !== this.infoKey) {
        this.infoKey = key; const avail = cw - bw - 30, max = this.scene === "solar" ? cw - 20 : this.small ? cw * 0.72 : Math.min(cw * 0.62, 460);
        this.infoUnder = avail < 230; this.infoEl.style.top = this.infoUnder ? this.btnsEl.offsetTop + this.btnsEl.offsetHeight + 6 + "px" : "";
        this.infoEl.style.maxWidth = (this.infoUnder ? cw - 20 : Math.min(max, avail)) + "px";
      }
    }
    const K = this.scene === "sky" ? this.skyCam(W, H, dpr) : this.camera(W, H, dpr), g = this.ctx; this.hits = []; this.boxes = []; this.buildLabels(); if (this.sel) this.sel.pos = null;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    if (this.scene === "sky") this.drawSkyScene(g, K); else if (this.scene === "moon") this.drawMoonScene(g, K); else if (this.scene === "mars") this.drawMarsScene(g, K); else if (this.scene === "solar") this.drawSolar(g, K); else if (this.scene === "body") this.drawBodyScene(g, K); else this.drawEarthScene(g, K);
    if (this.sel?.pos) { const q = this.sel.pos; g.lineWidth = 2 * dpr; g.strokeStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(q[0], q[1], 13 * dpr, 0, 7); g.stroke(); }
    if (this.cfg.show.info) this.drawScale(g, K);
  }
  /* scale bar with the info panel: true at the middle of the globe facing the camera (the limb is foreshortened). Not in the
     solar system, whose distances are on a log scale, nor in the sky. */
  drawScale(g, K) {
    const Rkm = this.scene === "earth" ? R_EARTH : this.scene === "moon" ? 1737.4 : this.scene === "mars" ? 3389.5 : this.scene === "body" ? this.body?.r : 0;
    if (!Rkm || !K.C || this.leaving) return;
    const dp = K.dpr, h = len3(K.C) - 1; if (h <= 0) return;
    const kmpx = (Rkm * h) / K.f, want = 110 * dp * kmpx, e = Math.pow(10, Math.floor(Math.log10(want))), nice = [5, 2, 1].map((m) => m * e).find((v) => v <= want) || e, w = nice / kmpx;
    const txt = nice >= 1 ? `${this.num(nice)} km` : `${this.num(Math.round(nice * 1000))} m`, x = 14 * dp, y = K.H - 26 * dp;
    g.save(); g.lineCap = "round"; g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 4 * dp; const bar = () => { g.beginPath(); g.moveTo(x, y - 4 * dp); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y - 4 * dp); g.stroke(); };
    bar(); g.strokeStyle = "rgba(235,242,255,.85)"; g.lineWidth = 1.4 * dp; bar(); g.restore();
    this.label(g, txt, x + w / 2, y - 8 * dp, { col: "rgba(235,242,255,.9)", size: 10.5, weight: 500 });
  }
  /* text label with a dark outline; with `avoid`, skipped when it would overlap an earlier one */
  label(g, txt, x, y, { col = "#e8f0ff", size = 12, weight = 600, avoid = false, align = "center", alpha = 1 } = {}) {
    const d = this.dpr; g.font = `${weight} ${size * d}px system-ui,sans-serif`;
    const w = g.measureText(txt).width, h = size * d, x0 = align === "center" ? x - w / 2 : x, box = [x0 - 2 * d, y - h, x0 + w + 2 * d, y + 3 * d];
    if (avoid && this.boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return false;
    this.boxes.push(box); const ga = this.ga ?? 1; g.globalAlpha = alpha * ga; g.textAlign = align; g.lineJoin = "round"; g.lineWidth = 3 * d; g.strokeStyle = "rgba(0,0,0,.78)"; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); g.globalAlpha = ga;
    return true;
  }
  dot(g, q, r, fill, ring) { const d = this.dpr; g.beginPath(); g.arc(q[0], q[1], r * d, 0, 7); g.fillStyle = fill; g.fill(); if (ring) { g.lineWidth = 1.5 * d; g.strokeStyle = ring; g.stroke(); } }
  polyline(g, K, pts, alt = 0) {
    g.beginPath(); let on = false;
    for (const p of pts) { const v = alt ? scale(p, 1 + alt) : p; const ok = alt ? !K.hidden(v) : K.onSide(v); const q = ok && K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; }
    g.stroke();
  }

  /* real stars (Yale Bright Star Catalogue) turned into the frame of the current view */
  /* the Milky Way and other unresolved starlight: Tycho-2 star counts, drawn small and blown up soft */
  loadGlow() {
    if (this.glowReq) return; if (!chunkOk.sky) { this.useChunk("sky", () => this.loadGlow()); return; } this.glowReq = 1;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const px = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, by = new Map();
      // red: brightness; green: the stars' mean colour index B-V (0 = -0.2, 255 = 1.6), so the glow takes the colour the stars really have
      for (let j = 0; j < H; j++) { const dec = 90 - ((j + 0.5) * 180) / H, f = Math.cos(dec * RAD); /* cells shrink in RA towards the poles: weight by cos(dec) */ for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, v = px[o]; if (v < 20) continue; const u = ll2v(dec, ((i + 0.5) * 360) / W), bv = Math.round(((px[o + 1] / 255) * 1.8 - 0.2) * 20) / 20; if (!by.has(bv)) by.set(bv, []); by.get(bv).push(u[0], u[1], u[2], (v / 255) * f); } }
      this.glow = { parts: [...by].map(([bv, a]) => [bvRGB(bv), new Float32Array(a)]), cell: Math.PI / H }; this.dirty = true;
    };
    im.src = "data:image/png;base64," + SKYGLOW;
  }
  drawGlow(g, K, M, mul) {
    const G = this.glow; if (!G) { this.loadGlow(); return; }
    const S = 4, lw = Math.ceil(K.W / S), lh = Math.ceil(K.H / S), c = this.glowCv || (this.glowCv = document.createElement("canvas")), c2 = this.glowCv2 || (this.glowCv2 = document.createElement("canvas"));
    for (const cc of [c, c2]) if (cc.width !== lw || cc.height !== lh) { cc.width = lw; cc.height = lh; }
    const x = c.getContext("2d"); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, lw, lh); x.globalCompositeOperation = "lighter"; // overlapping cells add up
    const base = (G.cell * K.f) / S, [m0, m1, m2] = M, F = K.F, R = K.R, U = K.U;
    for (const [col, A] of G.parts) { x.fillStyle = col; for (let i = 0; i < A.length; i += 4) {
      const u0 = A[i], u1 = A[i + 1], u2 = A[i + 2];
      const v0 = m0[0] * u0 + m0[1] * u1 + m0[2] * u2, v1 = m1[0] * u0 + m1[1] * u1 + m1[2] * u2, v2 = m2[0] * u0 + m2[1] * u1 + m2[2] * u2;
      const z = v0 * F[0] + v1 * F[1] + v2 * F[2]; if (z <= 0.05) continue;
      const sz = base / z + 0.5, px = (K.cx + ((v0 * R[0] + v1 * R[1] + v2 * R[2]) / z) * K.f) / S, py = (K.cy - ((v0 * U[0] + v1 * U[1] + v2 * U[2]) / z) * K.f) / S;
      if (px < -sz || py < -sz || px > lw + sz || py > lh + sz) continue;
      x.globalAlpha = A[i + 3]; x.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    } }
    // blur by about one cell, so the map turns into a smooth glow at any zoom
    const y = c2.getContext("2d"); y.clearRect(0, 0, lw, lh); y.filter = `blur(${Math.max(1, Math.min(24, base * 0.8)).toFixed(1)}px)`; y.drawImage(c, 0, 0); y.filter = "none";
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.26 * mul; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c2, 0, 0, K.W, K.H); g.restore();
  }
  drawStars(g, K, frame, mul = 1, names = true) {
    if (mul <= 0) return;
    const d = days(Date.now()) + TT_UTC / 86400, M = Array.isArray(frame) ? frame : starFrame(frame, d), dp = K.dpr, named = this.cfg.show.labels && names;
    this.drawGlow(g, K, M, mul);
    for (const st of this.stars) {
      const u = st.v, v = [dot(M[0], u), dot(M[1], u), dot(M[2], u)], z = dot(v, K.F); if (z <= 0) continue;
      const x = K.cx + (dot(v, K.R) / z) * K.f, y = K.cy - (dot(v, K.U) / z) * K.f; if (x < 0 || y < 0 || x > K.W || y > K.H) continue;
      const r = Math.max(0.85, 2.6 - 0.36 * st.m) * dp; g.globalAlpha = clamp(1.25 - st.m * 0.15, 0.24, 1) * mul; g.fillStyle = st.c;
      if (r > 1.3 * dp) { g.beginPath(); g.arc(x, y, r * 0.75, 0, 7); g.fill(); } else g.fillRect(x - r / 2, y - r / 2, r, r);
      if (named && st.n && st.m < 1.6) { g.globalAlpha = 1; this.label(g, st.n, x + 5 * dp, y + 3.5 * dp, { col: "rgba(200,215,240,.55)", size: 9.5, weight: 400, avoid: true, align: "left" }); }
    }
    g.globalAlpha = 1;
  }

  drawEarthScene(g, K) {
    const now = Date.now(), d = days(now), s = this.cfg.show, z = this.view.zoom, dp = K.dpr;
    const sun = bodyVec(sunPos(d), d), moon = moonPos(d), moonV = bodyVec(moon, d);
    if (s.stars) this.drawStars(g, K, "earth");
    if (s.sun) { g.globalAlpha = this.nearA(); this.drawSunDisc(g, K, sun); g.globalAlpha = 1; } // the Sun in the sky, where the sunlight comes from; the globe drawn next hides it when it is behind the Earth
    if (s.moon) { // the Moon in the sky, enlarged 4x so it can be seen, with its real phase; click to visit
      const mp = scale(moonV, moon.dist / R_EARTH), q = K.proj(mp);
      if (q) { const r = Math.max(6 * dp, ((1737 / R_EARTH) / q[2]) * K.f * 4); this.drawMoonDisc(g, q, r, sun, mp, K); if (!K.hidden(mp)) this.hits.push({ x: q[0], y: q[1], r, kind: "moon" }); }
    }
    let det = null;
    if (this.det && z >= 2.2) det = this.det.box;
    const img = this.gl.render({ W: K.W, H: K.H, cx: K.cx, cy: K.cy, f: K.f, uCam: K.C, uR: K.R, uU: K.U, uF: K.F, uSun: sun, kind: 0, day: "day", night: "night", aur: "aur", det: "det", detN: "detN", detT: "detT", today: s.today ? "today" : null, today2: "today2", ir: s.today ? "ir" : null, tmp: s.temperature ? "tmp" : null, detBox: det, nightOn: s.night_lights, aurOn: s.aurora ? clamp(1.2 / z, 0.1, 1) : 0, grid: s.grid, amb: 0.04 + 0.16 * clamp((z - 1.5) / 4, 0, 1) });
    if (img) g.drawImage(img, 0, 0);
    // borders and place names appear as you zoom in
    const lineSet = (sets, rgba, w) => { g.strokeStyle = rgba; g.lineWidth = w * dp; for (const pts of sets) { g.beginPath(); let on = false; for (let i = 0; i < pts.length; i += 3) { const v = [pts[i], pts[i + 1], pts[i + 2]]; const q = K.onSide(v) && K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } g.stroke(); } };
    if (s.borders && z > 1.2) lineSet(this.coast, `rgba(150,200,255,${clamp((z - 1.2) / 1.5, 0, 1) * 0.45})`, Math.min(1.3, 0.5 + z * 0.08));
    if (s.borders && z > 2.6) lineSet(this.lakes, `rgba(150,200,255,${clamp((z - 2.6) / 1.5, 0, 1) * 0.4})`, 0.8);
    if (s.borders && z > 1.4) {
      g.strokeStyle = `rgba(235,240,255,${clamp((z - 1.4) / 1.2, 0, 1) * 0.5})`; g.lineWidth = Math.min(1.4, 0.6 + z * 0.08) * dp;
      for (const pts of this.borders) { g.beginPath(); let on = false; for (let i = 0; i < pts.length; i += 3) { const v = [pts[i], pts[i + 1], pts[i + 2]]; const q = K.onSide(v) && K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } g.stroke(); }
    }
    const marks = []; // labels of markers are placed first so map labels give way to them
    if (s.home) { const p = ll2v(...this.home); if (K.onSide(p)) { const q = K.proj(p); if (q) marks.push([q, this.t("home"), "#bfffe8"]); } }
    g.font = `600 ${12 * dp}px system-ui,sans-serif`; for (const m of marks) { const w = g.measureText(m[1]).width / 2 + 4 * dp; this.boxes.push([m[0][0] - w, m[0][1] - 24 * dp, m[0][0] + w, m[0][1] + 6 * dp]); }
    if (s.labels && z > 1.5) {
      const cr = z < 2.2 ? 2 : z < 3.2 ? 3 : z < 4.5 ? 4 : z < 7 ? 5 : 9, a = clamp((z - 1.5) / 0.8, 0, 1);
      for (const c of this.countries) { if (c.rank > cr || !K.onSide(c.v)) continue; const q = K.proj(c.v); if (q) this.label(g, c.name.toUpperCase(), q[0], q[1], { col: "rgba(225,232,255,.78)", size: c.rank <= 2 ? 11 : 10, weight: 500, avoid: true, alpha: a }); }
      if (z > 2) {
        const pr = z < 2.8 ? 0 : z < 3.8 ? 1 : z < 5.5 ? 3 : z < 8 ? 4 : 6; let n = 0;
        for (const p of this.places) {
          if (p.rank > pr || n > 80 || !K.onSide(p.v)) continue; const q = K.proj(p.v); if (!q || q[0] < 0 || q[1] < 0 || q[0] > K.W || q[1] > K.H) continue;
          if (this.label(g, p.name, q[0] + 5 * dp, q[1] + 4 * dp, { col: "#f3f6ff", size: p.rank < 1 ? 12 : 11, weight: 500, avoid: true, align: "left" })) { this.dot(g, q, 2, "#f3f6ff"); n++; }
        }
      }
    }
    // earthquakes: size by magnitude, newest ones pulse
    if (s.date_line) this.drawNewDay(g, K, now);
    if (s.earthquakes && this.quakes) {
      let top = null;
      for (const qk of this.quakes) {
        const p = ll2v(qk.lat, qk.lon); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
        const age = (now - qk.time) / 36e5, r = Math.max(1.5, (qk.mag - 1.5) * 2.2);
        g.globalAlpha = age < 1 ? 0.95 : age < 6 ? 0.75 : 0.5; this.dot(g, q, r, "rgba(255,90,60,.35)", age < 1 ? "#ffd166" : "#ff6b4a");
        if (age < 1) { const ph = (now / 1400) % 1; g.globalAlpha = 1 - ph; g.beginPath(); g.arc(q[0], q[1], (r + ph * 14) * dp, 0, 7); g.strokeStyle = "#ffd166"; g.stroke(); }
        g.globalAlpha = 1; this.hits.push({ x: q[0], y: q[1], r: r * dp, kind: "quake", ref: qk }); if (this.sel?.ref === qk) this.sel.pos = q;
        if (!top || qk.mag > top.mag) top = { ...qk, q };
      }
      if (top && top.mag >= 4.5) this.label(g, `M ${top.mag.toFixed(1)}`, top.q[0], top.q[1] - 12 * dp, { col: "#ffb199", size: 11 });
    }
    if (s.wind) this.drawWind(g, K, z);
    if (s.sun) { g.globalAlpha = this.nearA(); this.drawSunlight(g, K, sun, z); g.globalAlpha = 1; }
    this.cmeVis = false; if (s.space_weather) this.drawCmeEarth(g, K, sun, now, z);
    this.drawMarks(g, K, "earth");
    this.drawSats(g, K, now);
    if (s.launches) this.drawLaunches(g, K, now);
    for (const pe of this.people()) {
      if (gcDist(pe.lat, pe.lon, ...this.home) < 1) continue; const p = ll2v(pe.lat, pe.lon); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      this.dot(g, q, 9, "#2a6df4", "#ffffff"); g.font = `700 ${10 * dp}px system-ui,sans-serif`; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText(pe.name.slice(0, 1).toUpperCase(), q[0], q[1] + 3.5 * dp);
      this.label(g, pe.name, q[0], q[1] - 14 * dp, { col: "#dbe6ff", size: 11 }); this.hits.push({ x: q[0], y: q[1], r: 9 * dp, kind: "person", ref: pe }); if (this.sel?.kind === "person" && this.sel.ref.id === pe.id) { this.sel.ref = pe; this.sel.pos = q; }
    }
    for (const [q, txt, col] of marks) { this.dot(g, q, 4.5, "#4df0b4", "#ffffff"); this.label(g, txt, q[0], q[1] - 11 * dp, { col, size: 12 }); }
  }

  /* the new day sweeping west: the time zones where the newest date has begun are tinted, the zone that has just passed
     midnight glows, and the label counts down to midnight at home (at the new year, to the new year). Zones are Natural
     Earth's, with summer time added in each hemisphere's summer. */
  /* New day: the zones already in the newest date are tinted; the zone midnight reaches next gets a line that sweeps across it
     from its east edge to its west edge as its midnight nears (from the last zone's midnight to its own), a count of the last
     seconds, and a flash when it gets there. On 31 December it is a New Year countdown. */
  drawNewDay(g, K, now) {
    if (!this.tz) { this.useChunk("tz", () => { this.tz = decodeTZ(TZ_ZONES, TZ_NAMES.split("|")); }); return; }
    const dp = K.dpr, C = K.C, D = len3(C), Ch = scale(C, 1 / D), hr = Math.sqrt(Math.max(0, 1 - 1 / (D * D))), T = performance.now() / 1000;
    const y = new Date(now).getUTCFullYear(), sun = (yy, m, last) => { const d = new Date(Date.UTC(yy, m, last ? 31 : 1)); if (last) d.setUTCDate(31 - ((d.getUTCDay() + 7) % 7)); else d.setUTCDate(1 + ((7 - d.getUTCDay()) % 7)); return d.getTime(); };
    const north = now >= sun(y, 2, 1) + 36e5 && now < sun(y, 9, 1) + 36e5, south = now < sun(y, 3, 0) || now >= sun(y, 9, 0); // Europe's dates for the north, Australia's for the south
    /* Fills: a point behind the globe is drawn outside the disc, pushed out along its own direction across the view (further the deeper
       it lies), and the whole drawing is clipped to the disc. A ring then never cuts across the globe, whatever its winding. */
    const th = 1.0005 / D, u1 = norm(cross(Ch, Math.abs(Ch[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), u2 = cross(Ch, u1);
    const O = K.proj([0, 0, 0]), rim = (t) => K.proj(add(add(scale(Ch, 1 / D), u1, hr * Math.cos(t)), u2, hr * Math.sin(t)));
    const far = (v) => { const dv = dot(v, Ch); if (dv > th) return K.proj(v); const w = norm(add(v, Ch, -dv)), ql = K.proj(add(scale(Ch, 1 / D), w, hr)); if (!ql || !O) return null;
      const sd = th - dv, f = Math.min(400, 1 + (6 * sd) / Math.max(1e-4, 1 + th - sd)); return [O[0] + (ql[0] - O[0]) * f, O[1] + (ql[1] - O[1]) * f]; };
    const insideLL = (ll, la, lo) => { let c = false; for (let a = 0, b = ll.length - 1; a < ll.length; b = a++) { const [ya, xa] = ll[a], [yb, xb] = ll[b]; if ((ya > la) !== (yb > la) && lo < ((xb - xa) * (la - ya)) / (yb - ya) + xa) c = !c; } return c; };
    const pip = (qs, x, y) => { let c = false; for (let a = 0, b = qs.length - 1; a < qs.length; b = a++) { const [xa, ya] = qs[a], [xb, yb] = qs[b]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) c = !c; } return c; };
    const limb = () => { g.beginPath(); for (let t = 0; t < 6.283; t += 0.05) { const q = rim(t); if (q) g.lineTo(q[0], q[1]); } g.closePath(); };
    const tv = norm(add(add(Ch, u1, 0.0137), u2, 0.0071)), Pc = K.proj(tv), cLL = v2ll(tv); // the test point sits just off the middle, never on a meridian a ring follows
    /* rings: [{ vs, has(lat, lon) }]. Whether a ring's drawn loop takes in the point facing the camera is checked against the ring itself:
       where they differ, the loop has wrapped round infinity (the ring takes in the point behind the globe) and a frame round it flips it. */
    const region = (rings) => { g.beginPath(); let wrap = false;
      for (const r of rings) { if (!r.vs.some((v) => dot(v, Ch) > th)) continue; const qs = []; let pa = null;
        for (const v of r.vs) { const q = far(v); if (!q) continue; const an = Math.atan2(q[1] - O[1], q[0] - O[0]), rq = Math.hypot(q[0] - O[0], q[1] - O[1]);
          if (pa && dot(v, Ch) <= th && pa.hid && Math.abs(wrap180((an - pa.an) / RAD)) > 60) { const R = Math.max(rq, pa.r) * 2, dA = wrap180((an - pa.an) / RAD) * RAD; // it passed behind the far side: go round outside, never across the disc
            for (let s2 = 1; s2 < 12; s2++) { const t = pa.an + (dA * s2) / 12; qs.push([O[0] + R * Math.cos(t), O[1] + R * Math.sin(t)]); } }
          qs.push(q); pa = { an, r: rq, hid: dot(v, Ch) <= th }; }
        if (qs.length < 3) continue;
        g.moveTo(qs[0][0], qs[0][1]); for (let k = 1; k < qs.length; k++) g.lineTo(qs[k][0], qs[k][1]); g.closePath();
        if (Pc && pip(qs, Pc[0], Pc[1]) !== r.has(cLL[0], cLL[1])) wrap = !wrap; }
      if (wrap) g.rect(-1e9, -1e9, 2e9, 2e9); };
    const outline = (rings) => { g.beginPath(); for (const r of rings) { const n = r.vs.length; for (let k = 0; k < n; k++) { const a = r.vs[k], b = r.vs[(k + 1) % n]; if (dot(a, Ch) > th && dot(b, Ch) > th) { const qa = K.proj(a), qb = K.proj(b); if (qa && qb) { g.moveTo(qa[0], qa[1]); g.lineTo(qb[0], qb[1]); } } } } };
    const eff = (z) => z.off + (z.dst === 1 && north ? 1 : z.dst === -1 && south ? 1 : 0), secs = (o) => ((((now / 1000 + o * 3600) % 86400) + 86400) % 86400); // seconds since local midnight
    const day = (z) => Math.floor((now / 36e5 + eff(z)) / 24);
    let newest = -1e9; for (const z of this.tz) newest = Math.max(newest, day(z));
    const ringOf = (r) => { if (!r.vs) { r.vs = Array.from({ length: r.length / 3 }, (_, i) => [r[3 * i], r[3 * i + 1], r[3 * i + 2]]); let pl = null; r.ll = r.vs.map((v) => { const [la, lo] = v2ll(v), x = pl == null ? lo : pl + wrap180(lo - pl); pl = x; return [la, x]; }); } /* longitudes kept continuous: a ring touching 180° must not jump round the globe */
      return { vs: r.vs, has: (la, lo) => insideLL(r.ll, la, lo) || insideLL(r.ll, la, lo + 360) || insideLL(r.ll, la, lo - 360) }; };
    const rings = (zs) => zs.flatMap((z) => z.rings.map(ringOf));
    const fillZ = (zs, style) => { g.save(); limb(); g.clip(); region(rings(zs)); g.fillStyle = style; g.fill("evenodd"); g.restore(); };
    const strokeZ = (zs) => { outline(rings(zs)); g.stroke(); };
    const offs = [...new Set(this.tz.map(eff))], left = (o) => 86400 - secs(o) || 86400;
    const oNext = offs.reduce((m, o) => (left(o) < left(m) ? o : m)), rem = left(oNext), since = Math.min(...offs.map(secs)), p = since / (since + rem);
    const next = this.tz.filter((z) => eff(z) === oNext), ce = oNext * 15, wr = (x) => ce + ((((x - ce + 540) % 360) + 360) % 360) - 180;
    const E = Math.max(...next.map((z) => wr(z.e))), W = Math.min(...next.map((z) => wr(z.w))), L = E - p * (E - W);
    const yearOf = (o, t) => { const d = new Date(t + o * 36e5); return { ny: d.getUTCMonth() === 0 && d.getUTCDate() === 1, y: d.getUTCFullYear() }; };
    const nyN = yearOf(oNext, now + rem * 1000 + 1000), fresh = this.tz.filter((z) => day(z) === newest), mid = fresh.filter((z) => secs(eff(z)) < 3600);
    const gold = (al) => `rgba(255,214,140,${al.toFixed(3)})`, fin = rem < 10 ? 0.6 + 0.4 * Math.sin(T * 12) : 1;
    this.ndFast = rem < 75 || since < 10; // the count and the flash want a smooth rate
    g.save(); g.lineJoin = "round"; fillZ(fresh, gold(0.08));
    g.globalCompositeOperation = "lighter";
    if (mid.length) { g.strokeStyle = gold(0.3); g.lineWidth = 1.1 * dp; strokeZ(mid); }
    if (since < 8) { const k = (1 - since / 8) ** 2, just = this.tz.filter((z) => secs(eff(z)) < 8); fillZ(just, `rgba(255,236,190,${(0.45 * k).toFixed(3)})`); g.strokeStyle = `rgba(255,246,220,${(0.9 * k).toFixed(3)})`; g.lineWidth = (2 + 6 * k) * dp; strokeZ(just); } // the flash
    g.strokeStyle = gold(0.22); g.lineWidth = 1 * dp; strokeZ(next);
    g.save(); limb(); g.clip(); region(rings(next)); g.clip("evenodd");
    { const band = []; for (let la = -89; la <= 89; la += 2) band.push(ll2v(la, E)); for (let la = 89; la >= -89; la -= 2) band.push(ll2v(la, L));
      region([{ vs: band, has: (la, lo) => { const x = wr(lo); return x <= E && x >= L; } }]); } // the swept band, E to L
    g.fillStyle = gold(0.1 + 0.08 * p); g.fill("evenodd"); // the part midnight has crossed
    const line = () => { g.beginPath(); let on = false; for (let la = -89; la <= 89; la += 1.5) { const v = ll2v(la, L), q = K.onSide(v) && K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else { g.moveTo(q[0], q[1]); on = true; } } };
    line(); g.strokeStyle = gold(0.28 * fin); g.lineWidth = 6 * dp; g.stroke(); g.strokeStyle = `rgba(255,244,214,${(0.95 * fin).toFixed(3)})`; g.lineWidth = 1.6 * dp; g.stroke();
    g.restore(); g.restore();
    const near = (z) => dot(z.c, Ch) + (z.name ? 0.05 : 0), big = next.slice().sort((a, b) => near(b) - near(a))[0]; // name the part nearest the middle of the view
    const sgn = oNext < 0 ? "−" : "+", ab = Math.abs(oNext), tag = nyN.ny ? `✦ ${nyN.y}` : "00:00", nm = big?.name || `UTC${sgn}${Math.floor(ab)}${ab % 1 ? ":" + String(Math.round((ab % 1) * 60)).padStart(2, "0") : ""}`;
    const txt = rem >= 60 ? `${nm} → ${tag} · ${Math.ceil(rem / 60)} min` : `${tag} · ${Math.ceil(rem)}`;
    if (big) { const la0 = clamp((big.s + big.n) / 2, -55, 65); let q = null; for (const dl of [0, 10, -10, 20, -20, 30, -30]) { const v = ll2v(clamp(la0 + dl, big.s, big.n), L); if (K.onSide(v)) { q = K.proj(v); break; } }
      if (q) this.label(g, txt, q[0] + 8 * dp, q[1], { col: "#ffe2a8", size: rem < 60 ? (rem < 10 ? 18 : 15) : 11, weight: 600, align: "left", avoid: true }); }
    if (since < 120 && mid.length) { const nd = yearOf(eff(mid[0]), now), lz = mid.filter((z) => K.onSide(z.c)).sort((a, b) => b.np * (1 + dot(b.c, Ch)) - a.np * (1 + dot(a.c, Ch)))[0], q = lz && K.proj(lz.c); if (q) this.label(g, nd.ny ? `✦ ${nd.y}` : "00:00", q[0], q[1], { col: "#fff0c8", size: nd.ny ? 16 : 12, weight: 600, avoid: true }); } // the label goes on the biggest part in view, not a speck of island
    const tz = this._hass?.config?.time_zone;
    if (this.home) { let lft = null; try { const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz || undefined, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now)), gv = (t) => +f.find((x) => x.type === t).value; lft = 86400 - (gv("hour") * 3600 + gv("minute") * 60 + gv("second")); } catch (e) { /* unknown zone */ }
      const pv = ll2v(...this.home); if (lft != null && K.onSide(pv)) { const q = K.proj(pv), hny = new Date(now + lft * 1000 + 6e4); let yr = 0, isNY = false;
        try { const f2 = new Intl.DateTimeFormat("en-GB", { timeZone: tz || undefined, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(hny), gv = (t) => +f2.find((x) => x.type === t).value; yr = gv("year"); isNY = gv("month") === 1 && gv("day") === 1; } catch (e) { /* unknown zone */ }
        if (lft < 75) this.ndFast = true;
        if (q) this.label(g, `${isNY ? yr : "00:00"} · ${lft >= 3600 ? `${Math.floor(lft / 3600)} h ${Math.floor((lft % 3600) / 60)} min` : lft >= 60 ? `${Math.floor(lft / 60)} min ${lft % 60} s` : `${lft} s`}`, q[0], q[1] + 16 * dp, { col: "#ffe2a8", size: lft < 60 ? 14 : 10.5, weight: 500 }); } }
  }

  /* flares and CMEs in the solar system view */
  drawSpaceWeather(g, K, P, d, now) {
    const dp = K.dpr, rmax = 200 / this.view.zoom, E = planetXYZ(PLANETS[2], d), eLon = Math.atan2(E[1], E[0]);
    const poly = (pts, close) => { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); };
    // flare light fronts: the X-ray light reached GOES (1 AU) at the peak, so its front is now 1 AU + c·Δt from the Sun
    for (const f of this.cfg.show.cme_cones !== false ? this.flares || [] : []) { // the flares' light fronts go with the cones layer
      const cl = f.max_class || "", v = parseFloat(cl.slice(1)) || 0; if (!(cl[0] === "X" || cl[0] === "M" || (cl[0] === "C" && v >= 5))) continue;
      const age = (now - Date.parse(f.max_time)) / 1000, r = 1 + age / 499.005; if (age < 0 || age > 3 * 86400 || r > rmax * 1.05) continue;
      const big = cl[0] === "X" ? 1 : cl[0] === "M" ? 0.55 : 0.25, pts = []; for (let k = 0; k <= 96; k++) { const a = (k / 96) * 2 * Math.PI; pts.push(P([r * Math.cos(a), r * Math.sin(a), 0])); }
      g.strokeStyle = `rgba(205,165,255,${0.2 + 0.45 * big})`; g.lineWidth = (0.7 + 1.3 * big) * dp; poly(pts); g.stroke();
      const q = P([r * 0.94, -r * 0.34, 0]); this.label(g, `${cl} ${this.fmt("time", Date.parse(f.max_time))}`, q[0], q[1], { col: "rgba(215,185,255,.8)", size: 9, weight: 500, avoid: true });
    }
    // coronal mass ejections: a cone from the Sun in the measured direction, its front where a constant speed would have taken it
    const soon = (c) => c.arr && c.arr > now - 12 * 36e5;
    const list = (this.cmes || []).map((c) => ({ c, r: this.cmeFront(c, now) })).filter(({ c, r }) => r > 0.1 && r < 2.2 && now - c.t < 5 * 864e5 && (c.type !== "S" || soon(c))).sort((a, b) => soon(b.c) - soon(a.c) || b.c.v - a.c.v).slice(0, 6);
    const sc = P([0, 0, 0]), T = performance.now() / 1000;
    this.cmeVis = list.length > 0; // the flux ropes move: frame() keeps the solar view at 15 fps while one is shown
    const hull = (pts) => { // convex hull (monotone chain): the cone's outline as seen from the camera
      const q = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
      for (const p of q) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let k = q.length - 1; k >= 0; k--) { const p = q[k]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    };
    list.forEach(({ c, r }, n) => {
      const lon = eLon + c.lon * RAD, lat = c.lat * RAD, D = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
      const A = norm(cross(D, Math.abs(D[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), B = cross(D, A), ha = Math.min(60, c.ha) * RAD, rim = [];
      for (let k = 0; k <= 36; k++) { const f = (k / 36) * 2 * Math.PI, u = add(add(scale(D, Math.cos(ha)), A, Math.cos(f) * Math.sin(ha)), B, Math.sin(f) * Math.sin(ha)); rim.push(P(scale(u, r))); }
      const fq = P(scale(D, r)), L = Math.hypot(fq[0] - sc[0], fq[1] - sc[1]) || 1, al = clamp(1.5 - r / 2, 0.3, 1), hot = soon(c);
      const col = this.cmeCol(c), hit = this.cmeHit(c), cone = this.cfg.show.cme_cones !== false, gr = g.createRadialGradient(sc[0], sc[1], 0, sc[0], sc[1], L * 1.08);
      // the cone: a faint shell, brighter towards the front, outlined from the Sun to the rim
      const ca = (hit === 2 ? 1.6 : hit ? 1.2 : 0.75) * al;
      gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.6, `rgba(${col},${0.004 * ca})`); gr.addColorStop(1, `rgba(${col},${0.018 * ca})`);
      const H = hull([sc, ...rim]); if (cone) { g.fillStyle = gr; poly(H, true); g.fill(); g.strokeStyle = `rgba(${col},${0.045 * ca})`; g.lineWidth = 0.7 * dp; poly(H, true); g.stroke(); }
      const prev = g.globalCompositeOperation; g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      // inside: now and then a jet of fire bursts from the Sun towards a new place in the cone, snakes a little, fades and is gone for a while
      const rad = Math.tan(ha), per = 7 - 2.5 * Math.min(1, c.v / 2000), u = T / per + n * 0.37, cyc = Math.floor(u), ph = u - cyc;
      const h = (m) => { const x = Math.sin((cyc * 7.31 + m) * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
      if (ph < 0.72) {
        const grow = Math.min(1, ph / 0.38), head = 1 - (1 - grow) ** 2.2, tail = ph < 0.4 ? 0 : ((ph - 0.4) / 0.32) ** 1.6 * 0.85, life = ph < 0.4 ? 1 : 1 - (ph - 0.4) / 0.32;
        const q = 0.8 * Math.sqrt(h(1)), ang = h(2) * 2 * Math.PI, fr = 1.2 + 1.3 * h(3), tw = (h(4) - 0.5) * 2, ph0 = h(5) * 6.28;
        const at = (s1) => { const d0 = Math.max(0.012, s1) * r, ps = ang + s1 * tw * 2 * Math.PI, wob = d0 * rad * 0.11 * Math.sin(s1 * fr * 2 * Math.PI - T * 2.2 + ph0);
          return P(add(add(add(scale(D, d0), A, Math.cos(ang) * d0 * rad * q), A, Math.cos(ps) * wob), B, Math.sin(ang) * d0 * rad * q + Math.sin(ps) * wob)); };
        const N = 42, pts = []; for (let k = 0; k <= N; k++) pts.push(at(tail + (head * r > 0 ? (head - tail) * k / N : 0)));
        for (const [wm, am] of [[9, 0.07], [4, 0.2], [1.6, 0.75]]) for (let k = 1; k <= N; k++) { // glow, flame, white-hot core
          const s1 = tail + (head - tail) * k / N, hot2 = 1 - s1, fl = 0.85 + 0.15 * Math.sin(k * 0.9 - T * 9), rgb = [255, Math.round(140 + 105 * hot2 * hot2), Math.round(30 + 190 * hot2 ** 3)].join(",");
          const edge = Math.min(1, k / 6) * Math.min(1, (N - k + 1) / 4);
          g.strokeStyle = `rgba(${rgb},${(am * life * al * fl * edge).toFixed(3)})`; g.lineWidth = wm * (0.55 + 0.6 * s1) * dp;
          g.beginPath(); g.moveTo(pts[k - 1][0], pts[k - 1][1]); g.lineTo(pts[k][0], pts[k][1]); g.stroke();
        }
        const hp = pts[N], hg = g.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 12 * dp); // the bright head while it is still flying
        hg.addColorStop(0, `rgba(255,235,200,${(0.55 * life * al).toFixed(3)})`); hg.addColorStop(1, "rgba(255,140,60,0)"); g.fillStyle = hg; g.beginPath(); g.arc(hp[0], hp[1], 12 * dp, 0, 7); g.fill();
      }
      // the front: a shock glowing where the ejection meets the solar wind
      const pulse = 0.75 + 0.25 * Math.sin(T * 2.4 + n);
      if (cone) { g.strokeStyle = `rgba(${col},${(0.06 * ca * pulse).toFixed(3)})`; g.lineWidth = 2.5 * dp; poly(rim); g.stroke(); g.strokeStyle = `rgba(255,225,190,${(0.08 * ca).toFixed(3)})`; g.lineWidth = 0.7 * dp; poly(rim); g.stroke(); }
      g.globalCompositeOperation = prev;
      this.hits.push({ x: fq[0], y: fq[1], r: 10 * dp, kind: "cme", ref: c }); if (this.sel?.kind === "cme" && this.sel.ref.id === c.id) this.sel.pos = fq;
      if (cone && (hot || n < 3)) this.label(g, this.cmeLabel(c, now), fq[0] + 6 * dp, fq[1] - 6 * dp, { col: hot ? "#ffb39e" : "rgba(255,210,160,.85)", size: 9.5, weight: 500, avoid: true, align: "left" });
    });
  }
  /* CMEs seen from the Earth view: thin streaks of particles coming in from the Sun's direction on screen, their heads glinting
     where the front is. The front reaches the Earth's limb at NASA's arrival time (the last 0.6 AU squeezed into a few Earth radii).
     Sideways the stream sits where the cone's direction puts it: over the Earth for a head-on hit, brushing its edge for a
     glancing blow, faintly past it for one that misses. Nothing is drawn over the globe. */
  drawCmeEarth(g, K, S, now, z) {
    const vis = clamp((3.4 - z) / 1.2, 0, 1) * this.nearA(); if (vis <= 0 || !this.cmes?.length) return;
    const o = K.proj([0, 0, 0]), qs = K.proj(S), qr = K.proj(K.R); if (!o || !qs || !qr) return;
    const d = days(now), Np = bodyVec({ ra: 270, dec: 90 - 23.4393 }, d), V = norm(cross(S, Np)), Nq = cross(V, S), dp = K.dpr, T = performance.now() / 1000;
    const Re = Math.hypot(qr[0] - o[0], qr[1] - o[1]), fs = dot(S, K.F), side = Math.max(0.35, Math.sqrt(Math.max(0, 1 - fs * fs)));
    let ex = qs[0] - o[0], ey = qs[1] - o[1]; const el = Math.hypot(ex, ey); if (el < 1e-3) { ex = -1; ey = 0; } else { ex /= el; ey /= el; }
    const nx = -ey, ny = ex, px = (v) => { const q = K.proj(v); return q ? [q[0] - o[0], q[1] - o[1]] : [0, 0]; }, Vs = px(V), Ns = px(Nq);
    const prev = g.globalCompositeOperation; g.globalCompositeOperation = "lighter"; g.lineCap = "round"; let any = false;
    const out = (x, y) => Math.hypot(x - o[0], y - o[1]) > Re * 1.02; // not over the globe
    const edge = (x0, y0) => Math.min(ex < -1e-6 ? -x0 / ex : ex > 1e-6 ? (K.W - x0) / ex : 1e9, ey < -1e-6 ? -y0 / ey : ey > 1e-6 ? (K.H - y0) / ey : 1e9); // along the Sun's direction to the screen's edge
    for (const c of this.cmes) {
      const r = this.cmeFront(c, now), dl = 0.985 - r; if (dl > 0.6 || dl < -0.25 || now - c.t > 6 * 864e5) continue;
      const sep = Math.acos(Math.cos(c.lat * RAD) * Math.cos(c.lon * RAD)), k = sep / (Math.min(60, c.ha) * RAD), hit = this.cmeHit(c); if (!hit && k > 2.4) continue;
      const ul = Math.cos(c.lat * RAD) * Math.sin(c.lon * RAD), un = Math.sin(c.lat * RAD), uh = Math.hypot(ul, un) || 1;
      let lx = (Vs[0] * ul + Ns[0] * un) / uh, ly = (Vs[1] * ul + Ns[1] * un) / uh; const lp = lx * nx + ly * ny, sg = lp >= 0 ? 1 : -1; // sideways, perpendicular to the Sun's direction on screen
      const offR = hit === 2 ? 0.7 * k : hit === 1 ? 1.15 : 1.6 + 1.2 * (k - 1), Rb = hit === 2 ? 0.9 : 0.45; // band centre and half-width, in Earth radii
      const xf = dl >= 0 ? 0.8 * Math.sqrt(dl / 0.6) : -0.5 * Math.sqrt(-dl / 0.25), start = 1.25, fade = vis * (dl >= 0 ? Math.min(1, (0.6 - dl) / 0.1) : 1 + dl / 0.25) * (hit ? 1 : 0.4); if (fade <= 0.02) continue;
      const col = this.cmeCol(c); let seed = Math.round(c.v * 7 + c.lon * 13 + 1000); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; any = true;
      const bx = o[0] + nx * sg * offR * Re, by = o[1] + ny * sg * offR * Re, A0 = Re * Math.sqrt(Math.max(0, 1 - offR * offR)), span = Math.max(Re * 0.5, Math.min(edge(bx, by), 4 * Re) - A0); // along the stream's own line: the limb (or the Earth's side) to the screen's edge
      if (edge(bx, by) < 0) continue; // the stream's line is off screen
      const at = (a, l) => { const A = a >= 0 ? A0 + a * span : A0 + a * 2 * Re; return [bx + ex * A + nx * l * Re, by + ey * A + ny * l * Re]; }; // a: 0 at the Earth, 1 at the screen's edge
      for (let j = 0; j < 30; j++) {
        const l = (rnd() * 2 - 1) * Rb, sp = 0.8 + 0.4 * rnd(), ph = rnd(), len = 0.08 + 0.08 * rnd(), head = start - ((T * 0.11 * sp + ph) % 1) * (start + 1.2), lo = xf; if (head < lo - len) continue;
        const hd = Math.max(head, lo), a = at(hd, l), b = at(Math.min(start, hd + len), l); if (!out(a[0], a[1]) && !out(b[0], b[1])) continue;
        const lg = g.createLinearGradient(a[0], a[1], b[0], b[1]); lg.addColorStop(0, `rgba(255,225,200,${(0.5 * fade).toFixed(3)})`); lg.addColorStop(0.3, `rgba(${col},${(0.35 * fade).toFixed(3)})`); lg.addColorStop(1, `rgba(${col},0)`);
        g.strokeStyle = lg; g.lineWidth = 0.9 * dp; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        if (head <= lo + 0.05 && out(a[0], a[1])) { const tw = Math.max(0, Math.sin(T * (3 + j % 5) + j)) ** 4; if (tw > 0.05) { g.fillStyle = `rgba(255,240,220,${(0.85 * tw * fade).toFixed(3)})`; g.beginPath(); g.arc(a[0], a[1], 1.2 * dp, 0, 7); g.fill(); } } // glints along the front
      }
      if (c.arr && fade > 0.3) { const lq = at(Math.max(xf, 0.1) + 0.12, Rb + 0.2); this.label(g, this.cmeLabel(c, now), clamp(lq[0], 110 * dp, K.W - 110 * dp), clamp(lq[1], 20 * dp, K.H - 20 * dp), { col: hit === 2 ? "#ff9a8a" : "#ffbf9e", size: 10, weight: 500, avoid: true }); }
    }
    g.globalCompositeOperation = prev; if (any) this.cmeVis = true;
  }
  /* the Earth glows with aurora colours from three hours before a predicted CME arrival to twelve hours after it */
  drawCmeImpact(g, K, P, d, now) {
    const c = (this.cmes || []).find((x) => x.arr && now > x.arr - 3 * 36e5 && now < x.arr + 12 * 36e5); if (!c) return;
    const dp = K.dpr, q = P(planetXYZ(PLANETS[2], d)), T = performance.now() / 1000, k = now < c.arr ? 1 - (c.arr - now) / (3 * 36e5) * 0.6 : 1 - ((now - c.arr) / (12 * 36e5)) * 0.7;
    const R = (16 + 5 * Math.sin(T * 1.7)) * dp, gr = g.createRadialGradient(q[0], q[1], 2 * dp, q[0], q[1], R);
    gr.addColorStop(0, `rgba(120,255,170,${(0.45 * k).toFixed(3)})`); gr.addColorStop(0.55, `rgba(90,230,150,${(0.18 * k).toFixed(3)})`); gr.addColorStop(1, "rgba(200,80,160,0)");
    const prev = g.globalCompositeOperation; g.globalCompositeOperation = "lighter"; g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fill();
    g.strokeStyle = `rgba(150,255,190,${(0.5 * k).toFixed(3)})`; g.lineWidth = 1 * dp; g.beginPath(); g.arc(q[0], q[1], R * 0.62, 0, 7); g.stroke(); g.globalCompositeOperation = prev;
    this.cmeVis = true;
  }
  /* sunlight: parallel rays streaming from the Sun's direction; they stop on the day side or pass the limb into space.
     The subsolar point (Sun overhead) gets a soft glow. Animated, so the card redraws at 10 fps while it is on. */
  drawSunDisc(g, K, S, r = 1) { // r: distance from the Sun [AU]; the disc shrinks as 1/r, its glow with the light (1/r²)
    const p = scale(S, 2000), dp = K.dpr, t = performance.now() / 1000, R = Math.max(1.6 * dp, (9 * dp * (1 + 0.3 * this.xrLevel())) / r), lum = clamp(1 / (r * r), 0.12, 2.2); // 2000 Earth radii: far enough that the direction is exact, near enough for the projection
    let q = dot(S, K.F) > 0 && K.proj(p);
    if (!q || q[0] < -R || q[1] < -R || q[0] > K.W + R || q[1] > K.H + R) {
      // the Sun is outside the picture: a soft glow on the edge of the screen on the side the light comes from
      const sx = dot(S, K.R), sy = -dot(S, K.U), inP = Math.hypot(sx, sy); if (inP < 0.12) return;
      const ux = sx / inP, uy = sy / inP, tt = Math.min(Math.abs((K.W / 2) / (ux || 1e-9)), Math.abs((K.H / 2) / (uy || 1e-9))), ex = K.cx + ux * tt, ey = K.cy + uy * tt;
      const G = Math.min(K.W, K.H) * 0.42 * Math.sqrt(lum), al = clamp((inP - 0.12) / 0.4, 0, 1) * (0.9 + 0.1 * Math.sin(t * 0.8)) * Math.min(1.4, Math.sqrt(lum)), gr = g.createRadialGradient(ex + ux * G * 0.2, ey + uy * G * 0.2, 0, ex + ux * G * 0.2, ey + uy * G * 0.2, G);
      gr.addColorStop(0, `rgba(255,232,170,${0.34 * al})`); gr.addColorStop(0.35, `rgba(255,205,130,${0.12 * al})`); gr.addColorStop(1, "rgba(255,180,90,0)");
      g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = gr; g.fillRect(0, 0, K.W, K.H); g.restore();
      this.hits.push({ x: clamp(ex, 14 * dp, K.W - 14 * dp), y: clamp(ey, 14 * dp, K.H - 14 * dp), r: 22 * dp, kind: "sun" });
      return;
    }
    g.save(); g.globalCompositeOperation = "lighter";
    const RG = Math.max(R * 7, 14 * dp * Math.sqrt(lum)); let gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], RG); gr.addColorStop(0, `rgba(255,230,170,${0.55 * Math.min(1, 0.4 + 0.6 * lum)})`); gr.addColorStop(0.25, "rgba(255,200,120,.18)"); gr.addColorStop(1, "rgba(255,170,80,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], RG, 0, 7); g.fill();
    g.translate(q[0], q[1]); g.rotate(t * 0.05);
    if (this.fx() > 0) for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); const l = R * (3.2 + 1.2 * Math.sin(t * 0.7 + i * 1.7)); gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, "rgba(255,225,160,.28)"); gr.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -R * 0.25); g.lineTo(l, 0); g.lineTo(0, R * 0.25); g.fill(); }
    g.restore();
    gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gr.addColorStop(0, "#fffdf2"); gr.addColorStop(0.7, "#fff0c2"); gr.addColorStop(1, "rgba(255,214,140,.9)");
    g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fill();
    if (!K.hidden(p)) { this.hits.push({ x: q[0], y: q[1], r: R * 1.5, kind: "sun" }); if (this.sel?.kind === "sun") this.sel.pos = q; }
  }
  drawSunlight(g, K, S, z, rAU = 1) { // rAU: distance from the Sun; the light falls as 1/r², shown as fewer and fainter streaks
    const fx = this.fx(); if (fx <= 0) return; // the streaks are an illustration: the realistic and minimal styles leave them out
    const flux = 1 / (rAU * rAU), nR = clamp(Math.round(40 * Math.sqrt(flux) * Math.max(1, fx)), 3, 100), amp = clamp(Math.pow(flux, 0.3), 0.25, 1.8) * Math.min(1.3, fx);
    const lv = this.xrLevel(), dp = K.dpr, Rsp = K.f / Math.sqrt(Math.max(1.0001, dot(K.C, K.C)) - 1), a = clamp((3 - z) / 1.2, 0, 1) * clamp((1 - Math.abs(dot(S, K.F))) / 0.35, 0, 1) * clamp((Rsp - 60 * dp) / (120 * dp), 0, 1) * (1 + 0.5 * lv) * amp, t = performance.now() / 1000; // a body small on screen gets no streaks (they would pile into a blaze around it); // foreshortened rays (Sun near the line of sight) fade out
    if (!this.rays) { let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; this.rays = Array.from({ length: 100 }, () => { const rr = 1.3 * Math.sqrt(r()), f = r() * 6.2832; return { u: rr * Math.cos(f), v: rr * Math.sin(f), ph: r() }; }); }
    const E1 = norm(Math.abs(S[2]) < 0.9 ? cross(S, [0, 0, 1]) : cross(S, [1, 0, 0])), E2 = cross(S, E1);
    if (a > 0) {
      // soft glowing streaks drifting slowly sunward-to-Earth: a wide faint stroke under a thin one, faded at both ends
      g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      for (const ray of this.rays.slice(0, nR)) {
        const o = add(scale(E1, ray.u), E2, ray.v), r2 = ray.u * ray.u + ray.v * ray.v, end = r2 < 1 ? Math.sqrt(1 - r2) : 0, start = 9; // rays that miss the Earth stop at the terminator plane
        const len = 1.8, L = start - end, head = start - ((t * 0.09 * (1 + lv) + ray.ph) % 1) * (L + len), tail = head + len, pts = [];
        for (let k = 0; k <= 16; k++) { const s = tail - (k / 16) * len; if (s > start || s < end) { pts.push(null); continue; } const p = add(o, S, s); pts.push(!K.hidden(p) && K.proj(p)); }
        for (let k = 1; k <= 16; k++) {
          const q0 = pts[k - 1], q1 = pts[k]; if (!q0 || !q1) continue;
          const env = Math.sin((Math.PI * (k - 0.5)) / 16) ** 2 * a * (r2 < 1 ? 1 : 0.7);
          g.strokeStyle = lv ? `rgba(235,225,255,${env * 0.11})` : `rgba(255,214,150,${env * 0.07})`; g.lineWidth = 7 * dp; g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.stroke();
          g.strokeStyle = `rgba(255,236,190,${env * 0.22})`; g.lineWidth = 1.6 * dp; g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.stroke();
        }
      }
      g.restore();
    }
    if (K.onSide(S)) { const q = K.proj(S); if (q) { const R = (14 + 3 * Math.sin(t * 2)) * dp, gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gr.addColorStop(0, "rgba(255,236,170,.55)"); gr.addColorStop(1, "rgba(255,210,120,0)"); g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fill(); this.hits.push({ x: q[0], y: q[1], r: 8 * dp, kind: "subsolar" }); } }
  }
  drawSats(g, K, now) {
    const s = this.cfg.show, dp = K.dpr;
    if (this.sats && (s.satellites || s.iss)) {
      const n = this.sats.length;
      if (!this.satPos || now - this.satT > (n > 600 ? 2000 : 250)) {
        this.satT = now; this.satPos = [];
        for (const sat of this.sats) { const p = satEcef(sat.rec, now); if (p) this.satPos.push({ sat, r: p.r, speed: p.speed }); }
      }
      const big = n > 600;
      for (const sp of this.satPos) {
        const pos = scale(sp.r, 1 / R_EARTH); if (K.hidden(pos)) continue; const q = K.proj(pos); if (!q) continue;
        const sat = sp.sat, named = SAT_NAMES[sat.id], col = SAT_COLORS[sat.group] || "#c9d6ff";
        if (sat.id === 25544) continue; // drawn below with its track
        const r = (named ? 2.4 : big ? 1 : 1.7) * dp;
        if (!big || named) { g.globalAlpha = 0.28; g.fillStyle = col; g.beginPath(); g.arc(q[0], q[1], r * 2.4, 0, 7); g.fill(); }
        g.globalAlpha = big && !named ? 0.75 : 1; g.fillStyle = col; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.globalAlpha = 1;
        if (named) this.label(g, named, q[0], q[1] - 7 * dp, { col, size: 10.5 });
        this.hits.push({ x: q[0], y: q[1], r: (named ? 7 : 3) * dp, kind: "sat", ref: sat }); if (this.sel?.ref === sat) { this.sel.pos = q; this.sel.now = sp; }
      }
      if (this.sel?.kind === "sat" && this.sel.ref.id !== 25544) this.drawOrbit(g, K, this.sel.ref.rec, now, SAT_COLORS[this.sel.ref.group] || "#c9d6ff");
    }
    if (s.iss) {
      // ISS: ground track 45 min back and ahead, refreshed every 30 s
      if (!this.issTrack || now - this.issTrackT > 30e3) { this.issTrackT = now; this.issTrack = []; for (let t = now - 45 * 60e3; t <= now + 45 * 60e3; t += 30e3) { const p = this.issNow(t); if (p) this.issTrack.push(p.v); } }
      if (this.issTrack.length > 1) { // the track ahead, and fainter the one already flown
        const m = Math.round((now - this.issTrackT) / 30e3) + 90; g.lineWidth = 1.6 * dp; g.setLineDash([5 * dp, 5 * dp]);
        g.strokeStyle = "rgba(130,220,255,.6)"; this.polyline(g, K, this.issTrack.slice(m)); g.strokeStyle = "rgba(130,220,255,.18)"; this.polyline(g, K, this.issTrack.slice(0, m + 1)); g.setLineDash([]); }
      const p = this.issNow(now); this.iss = p;
      if (p) {
        const pos = scale(p.v, 1 + p.alt / R_EARTH);
        if (!K.hidden(pos)) { const q = K.proj(pos); if (q) { this.drawIss(g, q, dp); this.label(g, `ISS ${Math.round(p.alt)} km`, q[0], q[1] - 12 * dp, { col: "#9fe4ff", size: 11 }); if (this.issRec) { const ref = this.sats?.find((x) => x.id === 25544); if (ref) { this.hits.push({ x: q[0], y: q[1], r: 10 * dp, kind: "sat", ref }); if (this.sel?.ref === ref) { this.sel.pos = q; this.sel.now = { r: p.r, speed: p.speed }; } } } } }
      }
      if (this.issRec && (!this.passT || now - this.passT > 15 * 60e3)) { this.passT = now; this.issPass = satPasses(this.issRec, this.home[0], this.home[1], now, 48, this.cfg.pass_min_elevation).find((x) => x.vis) || null; }
    }
  }
  drawOrbit(g, K, rec, now, col) {
    // the orbit as a ring in space (one period, frozen at the current Earth rotation) and the ground track ahead
    const P = rec.period * 60e3, g0 = -gmst(days(now)) * RAD, ring = [], track = [];
    for (let t = now; t <= now + P; t += P / 160) { const p = SGP.prop(rec, t); if (!p) break; ring.push(scale(rotZ(p.r, g0), 1 / R_EARTH)); const e = satEcef(rec, t); if (e) track.push(norm(e.r)); }
    g.lineWidth = 1.4 * K.dpr; g.strokeStyle = col; g.globalAlpha = 0.85; g.beginPath(); let on = false;
    for (const v of ring) { const q = !K.hidden(v) && K.proj(v); if (!q) { on = false; continue; } if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; }
    g.stroke(); g.globalAlpha = 0.5; g.setLineDash([4 * K.dpr, 5 * K.dpr]); this.polyline(g, K, track); g.setLineDash([]); g.globalAlpha = 1;
  }
  drawLaunches(g, K, now) {
    if (!this.launches) return;
    const dp = K.dpr, next = this.launches.find((L) => L.net > now && L.status !== "Failure"), pads = new Set();
    for (const L of this.launches) {
      const tr = L.track, el = now - L.net;
      L.flying = L.precise && el >= 0 && el <= tr.dur && (/In Flight|Success|Partial/.test(L.status) || (L.status === "Go" && el < 20 * 60e3));
      const showPath = L.flying || (L === next && L.net - now < 48 * 36e5 && L.precise) || this.sel?.ref === L;
      if (showPath) {
        const pts = tr.pts, cut = L.flying ? pts.findIndex((p) => p.t > now) : 0, split = cut < 0 ? pts.length : cut;
        const toV = (p) => scale(p.v, 1 + p.h / R_EARTH);
        g.lineWidth = 2 * dp; g.strokeStyle = "rgba(255,170,80,.95)"; if (split > 1) this.polyline(g, K, pts.slice(0, split).map(toV), 0.0001);
        g.setLineDash([3 * dp, 5 * dp]); g.lineWidth = 1.5 * dp; g.strokeStyle = L.flying ? "rgba(255,190,120,.6)" : "rgba(255,170,80,.55)";
        this.polyline(g, K, pts.slice(Math.max(0, split - 1)).map(toV), 0.0001); g.setLineDash([]);
        if (L.flying) {
          let i = Math.max(1, split), a = pts[i - 1], b = pts[Math.min(i, pts.length - 1)], k = b.t > a.t ? clamp((now - a.t) / (b.t - a.t), 0, 1) : 0;
          const v = scale(norm(slerp(a.v, b.v, k)), 1 + (a.h + (b.h - a.h) * k) / R_EARTH);
          if (!K.hidden(v)) { const q = K.proj(v); if (q) { this.drawRocket(g, q, dp, "#ffb15c"); this.label(g, `${L.mission} T+${this.clock(el)}`, q[0], q[1] - 13 * dp, { col: "#ffd2a1", size: 11 }); this.hits.push({ x: q[0], y: q[1], r: 9 * dp, kind: "launch", ref: L }); if (this.sel?.ref === L) this.sel.pos = q; } }
        }
      }
      if (L.net - now > 14 * 864e5 || now - L.net > 6 * 36e5) continue;
      const padKey = L.lat.toFixed(2) + "," + L.lon.toFixed(2); if (pads.has(padKey) && L !== next && this.sel?.ref !== L) continue; pads.add(padKey);
      const p = ll2v(L.lat, L.lon); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      this.drawRocket(g, q, dp, L === next ? "#ffb15c" : "#c98a4b", 0.8);
      if (L === next && !L.flying) this.label(g, `${L.mission} ${L.precise && L.net - now < 48 * 36e5 ? "T−" + this.clock(L.net - now) : this.fmt("day", L.net)}`, q[0], q[1] + 16 * dp, { col: "#ffd2a1", size: 10.5, avoid: true });
      this.hits.push({ x: q[0], y: q[1], r: 8 * dp, kind: "launch", ref: L }); if (this.sel?.ref === L && !L.flying) this.sel.pos = q;
    }
  }
  clock(ms) {
    ms = Math.abs(ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n) => String(n).padStart(2, "0");
    return h >= 48 ? this.rel(Date.now() + ms) : h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
  }
  drawRocket(g, q, dp, col, sc = 1) {
    g.save(); g.translate(q[0], q[1]); g.scale(dp * sc, dp * sc); g.fillStyle = col; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(3, -2); g.lineTo(3, 4); g.lineTo(5, 7); g.lineTo(-5, 7); g.lineTo(-3, 4); g.lineTo(-3, -2); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  drawMoonDisc(g, q, r, sun, mp, K) {
    // a small step from the Moon towards the Sun stays in front of the camera, so its screen direction is always defined
    const a = K.proj(mp), b = K.proj(add(mp, sun, 0.5)), ang = a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
    const k = Math.cos(Math.acos(clamp(dot(sun, norm(mp)), -1, 1))); // 1 = new, -1 = full
    g.save(); g.translate(q[0], q[1]); g.rotate(ang);
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = "#1b1f28"; g.fill();
    g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); g.fillStyle = "#e9edf3"; g.fill();
    g.restore();
  }
  drawIss(g, q, dp) {
    g.save(); g.translate(q[0], q[1]); g.fillStyle = "#e8f6ff";
    g.fillRect(-2 * dp, -2 * dp, 4 * dp, 4 * dp); g.fillStyle = "#6fb8ff"; g.fillRect(-11 * dp, -1.5 * dp, 7 * dp, 3 * dp); g.fillRect(4 * dp, -1.5 * dp, 7 * dp, 3 * dp); g.restore();
  }

  drawMoonScene(g, K) {
    const now = Date.now(), d = days(now), o = moonOrientation(d), sun = ll2v(o.sun[0], o.sun[1]), z = this.view.zoom, dp = K.dpr, s = this.cfg.show;
    if (s.stars) this.drawStars(g, K, "moon");
    if (s.sun) this.drawSunDisc(g, K, sun, 1);
    const shine = 0.02 + 0.05 * (1 + Math.cos(elongation(d) * RAD)) / 2; // earthshine: strongest at new moon
    const img = this.gl.render({ W: K.W, H: K.H, cx: K.cx, cy: K.cy, f: K.f, uCam: K.C, uR: K.R, uU: K.U, uF: K.F, uSun: sun, kind: 1, day: "moon", shine, grid: s.grid });
    if (img) g.drawImage(img, 0, 0);
    if (s.sun) this.drawSunlight(g, K, sun, z, 1);
    this.drawMarks(g, K, "moon");
    if (!this.gl.tex.moon) return;
    for (const [name, la, lo, kind] of s.labels ? MOON_FEATURES : []) {
      if (z < [0.8, 1.6, 2.6][kind]) continue; const p = ll2v(la, lo); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      this.label(g, name, q[0], q[1], { col: kind === 0 ? "rgba(200,215,255,.85)" : "rgba(230,230,230,.8)", size: kind === 0 ? 11 : 10, weight: kind === 0 ? 500 : 400, avoid: true });
    }
    for (const site of s.sites ? MOON_SITES : []) {
      const [name, la, lo, , , crew] = site, p = ll2v(la, lo); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      this.dot(g, q, crew ? 4 : 3, crew ? "#ffd166" : "#7fe0ff", "rgba(0,0,0,.6)");
      if (crew ? z > 0.9 : z > 2) this.label(g, name, q[0], q[1] - 8 * dp, { col: crew ? "#ffe3a1" : "#bdf1ff", size: 10.5, avoid: true });
      this.hits.push({ x: q[0], y: q[1], r: 5 * dp, kind: "site", ref: site }); if (this.sel?.ref === site) this.sel.pos = q;
    }
  }

  drawMarsScene(g, K) {
    const now = Date.now(), z = this.view.zoom, dp = K.dpr, s = this.cfg.show;
    if (!this.marsC || now - this.marsC.at > 60e3) this.marsC = { at: now, ...marsView(now) };
    const sun = ll2v(...this.marsC.sunIAU);
    if (s.stars) this.drawStars(g, K, "mars");
    if (s.sun) { g.globalAlpha = this.nearA(); this.drawSunDisc(g, K, sun, this.marsC.r); g.globalAlpha = 1; }
    const img = this.gl.render({ W: K.W, H: K.H, cx: K.cx, cy: K.cy, f: K.f, uCam: K.C, uR: K.R, uU: K.U, uF: K.F, uSun: sun, kind: 2, day: "mars", shine: 0.012, grid: s.grid });
    if (img) g.drawImage(img, 0, 0);
    if (s.sun) { g.globalAlpha = this.nearA(); this.drawSunlight(g, K, sun, z, this.marsC.r); g.globalAlpha = 1; }
    this.drawMarks(g, K, "mars");
    if (!this.gl.tex.mars) return;
    for (const [name, la, lo, kind] of s.labels ? MARS_FEATURES : []) {
      if (z < [0.8, 1.5, 2.4][kind]) continue; const p = ll2v(la, lo); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      this.label(g, name, q[0], q[1], { col: kind === 0 ? "rgba(255,225,200,.85)" : "rgba(240,230,220,.8)", size: kind === 0 ? 11 : 10, weight: kind === 0 ? 500 : 400, avoid: true });
    }
    if (s.sites) this.loadRovers();
    for (const site of s.sites ? MARS_SITES : []) {
      const [name, la, lo, , , active] = site, p = ll2v(la, lo); if (!K.onSide(p)) continue; const q = K.proj(p); if (!q) continue;
      if (active && this.roverByName(name)) continue; // drawn where the rover is now
      this.dot(g, q, active ? 4 : 3, active ? "#7dffa8" : "#ffc48a", "rgba(0,0,0,.6)");
      if (active || z > 1.3) this.label(g, name, q[0], q[1] - 8 * dp, { col: active ? "#c4ffd6" : "#ffe0c2", size: 10.5, avoid: true });
      this.hits.push({ x: q[0], y: q[1], r: 5 * dp, kind: "msite", ref: site }); if (this.sel?.ref === site) this.sel.pos = q;
    }
    if (s.sites) this.drawRovers(g, K, z);
  }
  /* solar system: true directions, distances on a log scale so Mercury and Voyager fit on one screen */
  solarProj(K) {
    const V = this.view, R = Math.min(K.W, K.H) * 0.46, rmax = 200 / V.zoom, a0 = 0.12, den = Math.log(1 + rmax / a0), az = V.lon * RAD, el = V.lat * RAD;
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), fl = clamp((V.zoom - 0.4) / 0.6, 0, 1), kn = R / rmax; // fl: weight of the log scale
    // galactic scales: turn the galactic plane to where the ecliptic was (so the Milky Way is seen from above) and centre on the galaxy
    const L = Math.log10(rmax), gb = clamp(L - 7, 0, 1), pan = clamp((L - 8.4) / 0.8, 0, 1) * clamp((11.8 - L) / 0.8, 0, 1), cz = this.cosmos(), G = cz.mw.G, O = scale(cz.mw.C, pan);
    const pre = gb > 0 || pan > 0 ? (v) => { const u = pan > 0 ? add(v, O, -1) : v; if (gb <= 0) return u; const w2 = [dot(G[0], u), dot(G[1], u), dot(G[2], u)]; return gb < 1 ? add(scale(u, 1 - gb), w2, gb) : w2; } : null;
    /* focus and flights pan the map on the screen (no fisheye), and the log scale, meant for a view centred on the Sun, gives way to a true scale */
    const d = days(Date.now()) + TT_UTC / 86400; let A = null, B = null, e = 1, wt = 0;
    if (this.flight) { const F = this.flight; e = F.e || 0; A = F.from ? this.focusPos(F.from, d) : null; B = F.to ? this.focusPos(F.to, d) : null; wt = (A ? 1 - e : 0) + (B ? e : 0); }
    else { if (this.focus) this.fpos = this.focusPos(this.focus, d) || this.fpos; B = this.fpos; wt = B ? this.fw || 0 : 0; e = wt; }
    const flE = fl * (1 - wt);
    const map = (v) => { const r = len3(v) || 1e-9, k = flE > 0 ? flE * ((R * Math.log(1 + r / a0)) / den / r) + (1 - flE) * kn : kn, x = v[0] * k, y = v[1] * k, w = v[2] * k, x1 = x * ca - y * sa, y1 = x * sa + y * ca; return [x1, -(y1 * se + w * ce), y1 * ce - w * se]; };
    const mp = (p) => (p ? map(pre ? pre(p) : p) : [0, 0, 0]), sA = this.flight ? mp(A) : [0, 0, 0], sB = mp(B), wa = this.flight ? 1 - e : 0, sx = wa * sA[0] + e * sB[0], sy = wa * sA[1] + e * sB[1];
    return (v0) => { const m = map(pre ? pre(v0) : v0); return [K.cx + m[0] - sx, K.cy + m[1] - sy, m[2]]; };
  }
  czT() { return CZ[this.lang] || CZ.en; }
  czStage() { const z = this.view.zoom; let b = 0; CZ_STAGES.forEach((v, i) => { if (Math.abs(Math.log(v / z)) < Math.abs(Math.log(CZ_STAGES[b] / z))) b = i; }); return b; }
  czCompact(v) { try { return new Intl.NumberFormat(this.loc || "en", { notation: "compact", maximumSignificantDigits: 2 }).format(v); } catch (e) { return this.num(v); } }
  czDist(au) { return au < 5000 ? `${this.num(au, au < 10 ? 1 : 0)} AU` : `${this.czCompact(au / AU_LY)} ${this.czT().ly}`; }
  czLight(au) { const sec = au * 499.005; return sec < 3e7 ? this.lt(sec) : `${this.czCompact(au / AU_LY)} ${this.czT().yrs}`; }
  renderStages() {
    if (!this.stgEl || this.stgEl.hidden) return;
    const C = this.czT(), i = this.czStage();
    this.stgEl.innerHTML = (this.focus ? `<button class="back on" title="${this.esc(C.back)}">↩ ${this.esc(this.focusName(this.focus))}</button>` : "") + C.st.map((n, k) => `<button data-i="${k}" class="${k === i ? "on" : ""}">${this.esc(n)}</button>`).join("") + `<button class="go" title="${this.esc(C.journey)}">${this.tour ? "❚❚" : "▶"}</button>`;
    this.stgAt = i;
  }

  /* solar system and beyond: true directions; distances on a log scale near the Sun, linear once you zoom out past the planets */
  drawSolar(g, K) {
    const now = Date.now(), d = days(now) + TT_UTC / 86400, s = this.cfg.show, dp = K.dpr, P = this.solarProj(K), names = this.ss("n"), z = this.view.zoom;
    const rmax = 200 / z, L = Math.log10(rmax), C = this.czT(), cz = this.cosmos(), R = Math.min(K.W, K.H) * 0.46;
    const win = (a, b) => clamp((L - a) / 0.4, 0, 1) * clamp((b - L) / 0.4, 0, 1);
    const on = (q, m = 2) => q[0] > -m && q[1] > -m && q[0] < K.W + m && q[1] < K.H + m;
    const dots = (arr, col, a, size, from = 0, to = arr.length) => { if (a <= 0.02) return; g.fillStyle = col; g.globalAlpha = a * (this.ga ?? 1); const sz = size * dp; for (let i = from; i < to; i += 3) { const q = P([arr[i], arr[i + 1], arr[i + 2]]); if (on(q)) g.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz); } g.globalAlpha = this.ga ?? 1; };
    const lab = (t, q, o = {}) => q && on(q, 40) && this.label(g, t, q[0], q[1], { size: 10, weight: 500, avoid: true, ...o });
    const pxAU = R / rmax; // screen pixels per AU (the scale is linear out here)
    const blobs = (x, arr, col, a, size, keep) => { x.fillStyle = col; x.globalAlpha = a; const sz = Math.max(1.5 * dp, size), m = sz; for (let i = 0, k = 0; i < arr.length; i += 3, k++) { if (keep && !keep(k)) continue; const q = P([arr[i], arr[i + 1], arr[i + 2]]); if (q[0] > -m && q[1] > -m && q[0] < K.W + m && q[1] < K.H + m) x.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz); } };
    const path = (fn, n) => { g.beginPath(); let started = false; for (let k = 0; k <= n; k++) { const v = fn(k); if (!v) { started = false; continue; } const q = P(v); if (started) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); started = true; } g.stroke(); };
    { const fz = this.flight ? (this.flight.e > 0.5 ? this.flight.to : this.flight.from) : this.focus; this.orbA = fz && this.globeOf(fz) ? clamp(Math.log10(this.zHand(fz) / z) / 1.2, 0, 1) : 1; } // orbits and labels give way to the globe
    if (this.focus && !this.flight && (L > { sun: 3.6, planet: 3.6, probe: 3.6, small: 3.6, cstar: 9.7, cgal: 13.4, ccl: 15.8 }[this.focus.kind] || (this.fpos && ["planet", "probe", "small"].includes(this.focus.kind) && rmax > 8 * len3(this.fpos)))) this.unfocus(true); // zoomed well out: back to the view centred on the Sun
    if (this.stgEl && !this.stgEl.hidden && this.czStage() !== this.stgAt) this.renderStages();
    if (this.czObs && !this.flight && this.focus?.ref !== this.czObs.ref) { this.czObs = null; this.rsCache = null; this.lastInfo = 0; } // focus moved elsewhere
    if (s.stars) this.drawSky(g, K, d, L); // the sky backdrop belongs to the inside of the Milky Way

    /* ---- beyond the planets, far to near */
    let w = L > 14.2 ? clamp((L - 14.2) / 0.5, 0, 1) : 0;
    if (w > 0) { // edge of the observable universe and the illustrative cosmic web beyond the 2MRS survey
      if (!cz.web) cz.web = makeWeb();
      const c0 = P([0, 0, 0]), re = (LY_EDGE * AU_LY * R) / rmax, ly = pxAU * AU_LY;
      // the edge: a faint glow filling the sphere, brightest at its rim (limb), where the light left 13.8 billion years ago
      const gh = g.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], re * 1.06);
      gh.addColorStop(0, `rgba(120,70,90,${0.02 * w})`); gh.addColorStop(0.8, `rgba(200,100,90,${0.06 * w})`); gh.addColorStop(0.93, `rgba(255,150,100,${0.34 * w})`); gh.addColorStop(0.97, `rgba(255,190,140,${0.22 * w})`); gh.addColorStop(1, "rgba(255,120,80,0)");
      g.fillStyle = gh; g.beginPath(); g.arc(c0[0], c0[1], re * 1.06, 0, 7); g.fill();
      this.glowPass(g, K, 0.9 * w, 2.5e8 * ly, (x) => blobs(x, cz.web, "#8b78ff", 0.16, 2e8 * ly));
      g.globalCompositeOperation = "lighter"; dots(cz.web, "#b4a8ff", 0.35 * w, 1.2); g.globalCompositeOperation = "source-over";
      lab(`${C.edge} · ${this.czDist(LY_EDGE * AU_LY)}`, [c0[0], c0[1] - re + 22 * dp], { col: "#ffc2a6", size: 11 });
      lab(`${C.web} (${C.illus})`, [c0[0], c0[1] + re * 0.55], { col: "rgba(200,190,255,.75)" });
    }
    w = win(12.0, 15.7);
    if (w > 0) { // 2MRS galaxies and the big clusters
      const ly = pxAU * AU_LY; // the galaxies' light smoothed over ~10 million light years shows the walls, filaments and voids between them
      const rsOn = s.redshift || this.czObs; // coloured by redshift: the warm glow steps back
      this.glowPass(g, K, w, 1.6e7 * ly, (x) => blobs(x, cz.gal, "#ffd9a6", rsOn ? 0.1 : 0.22, Math.max(1.2e7 * ly, 3 * dp)));
      if (rsOn) this.drawRedshift(g, P, cz, 0.9 * w, on, dp); else { g.globalCompositeOperation = "lighter"; dots(cz.gal, "#ffe9c4", 0.5 * w, 1.3); g.globalCompositeOperation = "source-over"; }
      for (const cl of cz.clusters) { const q = P(cl.v); if (!on(q, 30)) continue; g.strokeStyle = `rgba(255,214,150,${0.7 * w})`; g.lineWidth = dp; g.beginPath(); g.arc(q[0], q[1], 6 * dp, 0, 7); g.stroke(); if (s.labels) lab(czName(cl.n, this.lang), [q[0], q[1] - 9 * dp], { col: "#ffe1b0" }); this.hits.push({ x: q[0], y: q[1], r: 8 * dp, kind: "ccl", ref: cl }); if (this.sel?.ref === cl) this.sel.pos = q; }
      if (s.dipole) this.drawDipole(g, P, cz, w, rmax, dp, lab);
      this.drawHubble(g, P, cz, w, dp, lab, on);
    }
    w = win(10.2, 13.4);
    if (w > 0) for (const ga of cz.local) { // Local Group galaxies at their size
      const q = P(ga.v); if (!on(q, 30)) continue; const rr = Math.max(1.6 * dp, ((ga.kly * 500 * AU_LY * R) / rmax)), ax = rr > 5 * dp && lgAxes(ga);
      if (ax) { // a disc seen at its tilt: the circle of its radius mapped through the (linear) projection, and a round bright core
        const r3 = ga.kly * 500 * AU_LY, qa = P(add(ga.v, scale(ax[0], r3))), qb = P(add(ga.v, scale(ax[1], r3)));
        g.save(); g.transform(qa[0] - q[0], qa[1] - q[1], qb[0] - q[0], qb[1] - q[1], q[0], q[1]);
        const gd = g.createRadialGradient(0, 0, 0, 0, 0, 1.25); gd.addColorStop(0, `rgba(225,222,255,${0.6 * w})`); gd.addColorStop(0.45, `rgba(205,200,255,${0.32 * w})`); gd.addColorStop(1, "rgba(190,185,255,0)");
        g.fillStyle = gd; g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.fill(); g.restore();
        const gc = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], rr * 0.3); gc.addColorStop(0, `rgba(255,244,225,${0.9 * w})`); gc.addColorStop(1, "rgba(255,236,210,0)"); g.fillStyle = gc; g.beginPath(); g.arc(q[0], q[1], rr * 0.3, 0, 7); g.fill();
      } else {
        const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], rr * 1.6);
        gr.addColorStop(0, `rgba(235,230,255,${0.85 * w})`); gr.addColorStop(1, "rgba(200,190,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], rr * 1.6, 0, 7); g.fill();
      }
      if (s.labels && (ga.kly >= 15 || L < 11.6)) lab(czName(ga.n, this.lang), [q[0], q[1] - rr - 5 * dp], { col: "#ddd6ff", size: ga.kly >= 30 ? 11 : 9.5 });
      this.hits.push({ x: q[0], y: q[1], r: Math.max(7 * dp, rr), kind: "cgal", ref: ga }); if (this.sel?.ref === ga) this.sel.pos = q;
    }
    w = win(7.6, 11.9);
    if (w > 0) { // the Milky Way (illustration)
      const M = cz.mw, ly = pxAU * AU_LY, ty = (t) => (k) => M.t[k] === t, cq = P(M.C);
      this.glowPass(g, K, w, 900 * ly, (x) => {
        // the bulge's old yellow stars, the arms' young blue ones; dust lanes then take light away
        const rb = 7000 * ly, gr = x.createRadialGradient(cq[0], cq[1], 0, cq[0], cq[1], rb); gr.addColorStop(0, "rgba(255,214,150,.5)"); gr.addColorStop(0.35, "rgba(255,196,128,.2)"); gr.addColorStop(1, "rgba(255,190,120,0)");
        x.globalAlpha = 1; x.fillStyle = gr; x.beginPath(); x.arc(cq[0], cq[1], rb, 0, 7); x.fill();
        blobs(x, M.p, "#c9c0ec", 0.12, 3800 * ly, ty(1)); blobs(x, M.p, "#9fb8ff", 0.11, 1900 * ly, ty(0)); blobs(x, M.p, "#ffc98a", 0.13, 1700 * ly, ty(2)); blobs(x, M.p, "#ff7fae", 0.5, 700 * ly, ty(4));
        x.globalCompositeOperation = "destination-out"; blobs(x, M.p, "#000", 0.5, 1100 * ly, ty(3)); x.globalCompositeOperation = "lighter";
      });
      g.globalCompositeOperation = "lighter";
      for (const [t, col, a, sz] of [[1, "#8ea2d8", 0.28, 1.3], [0, "#b4ccff", 0.42, 1.4], [2, "#ffc48a", 0.3, 1.6], [4, "#ff9cc2", 0.85, 2]]) {
        g.fillStyle = col; g.globalAlpha = a * w; const S = sz * dp;
        for (let i = 0, k = 0; i < M.p.length; i += 3, k++) { if (M.t[k] !== t) continue; const q = P([M.p[i], M.p[i + 1], M.p[i + 2]]); if (on(q)) g.fillRect(q[0] - S / 2, q[1] - S / 2, S, S); }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if (L < 11.2) lab(`${C.st[4]} (${C.illus})`, (() => { const q = P(M.C); return [q[0], q[1] + Math.min(0.85 * R, 0.6 * R * (5.1e9 / rmax))]; })(), { col: "rgba(200,215,255,.8)", size: 11 });
    }
    const wn = win(4.7, 8.3), wf = win(5.4, 9.5); // the nearest stars, and the named bright stars out to a few thousand light years
    if (wn > 0 || wf > 0) for (const st of cz.stars) {
      const w = st.far ? wf : wn; if (w <= 0) continue;
      const q = P(st.v); if (!on(q, 20)) continue; const col = { O: "#b4c4ff", B: "#c4d2ff", A: "#dfe8ff", F: "#f4f2ff", G: "#fff2cf", K: "#ffd9a8", M: "#ffb48a" }[st.sp] || "#fff";
      g.globalAlpha = w; this.dot(g, q, (st.rad > 30 ? 0.6 : 0) + ({ O: 3, B: 2.9, A: 2.8, F: 2.5, G: 2.3, K: 2.1, M: 1.7 }[st.sp] || 2), col); g.globalAlpha = 1;
      if (s.labels) lab(czName(st.n, this.lang), [q[0] + 5 * dp, q[1] + 3.5 * dp], { col: "rgba(220,228,255,.8)", size: 9.5, align: "left", alpha: w });
      this.hits.push({ x: q[0], y: q[1], r: 6 * dp, kind: "cstar", ref: st }); if (this.sel?.ref === st) this.sel.pos = q;
    }
    w = win(3.2, 6.6) * (s.heliosphere ? 1 : 0);
    if (w > 0) { this.glowPass(g, K, 0.6 * w, 6000 * pxAU, (x) => blobs(x, cz.oort, "#aac4ff", 0.1, 5000 * pxAU)); dots(cz.oort, "#cfe0ff", 0.4 * w, 1.3); lab(`${C.oort} (${C.illus})`, P([0, 0, 0]).map((v, i) => (i === 1 ? v - 0.62 * R * Math.min(1, 6e4 / rmax) : v)), { col: "rgba(200,220,255,.8)", size: 11 }); }
    w = win(2.35, 4.4) * (s.heliosphere ? 1 : 0);
    if (w > 0) this.drawHeliosphere(g, P, w, path, lab, C, dp);

    /* ---- the planetary system */
    const A = clamp((3.5 - L) / 0.5, 0, 1);
    if (A > 0) { this.ga = A; g.globalAlpha = A; this.drawPlanetary(g, K, P, d, now, s, dp, names, z, path, dots, lab, C, cz, on); this.ga = 1; g.globalAlpha = 1; }
    else this.drawSunMark(g, P, dp, L, C);
  }
  /* soft light: fill() draws (in screen coordinates) into a canvas a third of the size, which is blurred and added on top */
  glowPass(g, K, alpha, blurPx, fill) {
    const S = 3, lw = Math.ceil(K.W / S), lh = Math.ceil(K.H / S), a = this.gpA || (this.gpA = document.createElement("canvas")), b = this.gpB || (this.gpB = document.createElement("canvas"));
    for (const c of [a, b]) if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; }
    const x = a.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.clearRect(0, 0, lw, lh);
    x.setTransform(1 / S, 0, 0, 1 / S, 0, 0); x.globalCompositeOperation = "lighter"; fill(x); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
    const y = b.getContext("2d"); y.clearRect(0, 0, lw, lh); y.filter = `blur(${clamp(blurPx / S, 0.6, 30).toFixed(1)}px)`; y.drawImage(a, 0, 0); y.filter = "none";
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, K.W, K.H); g.restore();
  }
  /* the sky backdrop of the solar view, turned exactly like the 3D view (azimuth, tilt and the turn to the galactic plane), with a fixed
     focal length: flying outwards does not magnify the sky. It shows the sky seen from here, so it fades before the Milky Way is seen from outside. */
  drawSky(g, K, d, L) {
    const mul = clamp((8.2 - L) / 0.6, 0, 1); if (mul <= 0) return;
    const V = this.view, az = V.lon * RAD, el = V.lat * RAD, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const E = starFrame("solar", d), gb = clamp(L - 7, 0, 1), G = this.cosmos().mw.G;
    const M = gb > 0 ? [0, 1, 2].map((r) => [0, 1, 2].map((c) => (1 - gb) * E[r][c] + gb * (G[r][0] * E[0][c] + G[r][1] * E[1][c] + G[r][2] * E[2][c]))) : E;
    const Ks = { ...K, F: [ce * sa, ce * ca, -se], R: [ca, -sa, 0], U: [se * sa, se * ca, ce], f: this.gF() };
    this.drawStars(g, Ks, M, mul, L < 3.4); // star names only while the planets are in view: farther out the real 3D stars take over
  }
  drawHeliosphere(g, P, w, path, lab, C, dp) {
    // nose towards the interstellar wind's origin (ecliptic 255.4°, +5.2°); shape: r = Rn·(1 + k·(1 − cos θ)), fitted to the Voyager crossings
    const bl = 5.2 * RAD, ll = 255.4 * RAD, n = [Math.cos(bl) * Math.cos(ll), Math.cos(bl) * Math.sin(ll), Math.sin(bl)], A = norm(cross(n, [0, 0, 1])), B = cross(n, A);
    const pt = (Rn, k, th, ph) => scale(add(scale(n, Math.cos(th)), add(scale(A, Math.cos(ph)), B, Math.sin(ph)), Math.sin(th)), Rn * (1 + k * (1 - Math.cos(th))));
    for (const [Rn, k, col] of [[110, 0.55, `rgba(110,200,255,${0.32 * w})`], [85, 0.35, `rgba(160,160,255,${0.22 * w})`]]) {
      g.strokeStyle = col; g.lineWidth = dp;
      for (let m = 0; m < 8; m++) path((j) => pt(Rn, k, (j / 36) * 0.95 * Math.PI, (m / 8) * 2 * Math.PI), 36);
      for (const th of [0.5, 1.1, 1.7, 2.3]) path((j) => pt(Rn, k, th, (j / 48) * 2 * Math.PI), 48);
    }
    lab(C.hp, P(scale(n, 110 * 1.08)), { col: `rgba(150,215,255,${w})`, size: 10.5 });
    lab(C.ts, P(scale(n, 85 * 0.86)), { col: `rgba(185,185,255,${w})`, size: 9.5 });
    const a1 = P(scale(n, 330)), a2 = P(scale(n, 170)), ang = Math.atan2(a2[1] - a1[1], a2[0] - a1[0]);
    g.strokeStyle = `rgba(150,215,255,${0.7 * w})`; g.lineWidth = 1.5 * dp; g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]);
    g.lineTo(a2[0] - 7 * dp * Math.cos(ang - 0.45), a2[1] - 7 * dp * Math.sin(ang - 0.45)); g.moveTo(a2[0], a2[1]); g.lineTo(a2[0] - 7 * dp * Math.cos(ang + 0.45), a2[1] - 7 * dp * Math.sin(ang + 0.45)); g.stroke();
    lab(C.wind, [a1[0], a1[1] - 6 * dp], { col: `rgba(150,215,255,${0.85 * w})`, size: 9.5 });
  }
  drawSunMark(g, P, dp, L, C) {
    const c = P([0, 0, 0]), a = clamp((L - 3.3) / 0.5, 0, 1), gr = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], 7 * dp);
    gr.addColorStop(0, "rgba(255,245,210,1)"); gr.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], 7 * dp, 0, 7); g.fill();
    if (a > 0) { g.strokeStyle = `rgba(140,255,190,${0.9 * a})`; g.lineWidth = 1.5 * dp; g.beginPath(); g.arc(c[0], c[1], 9 * dp, 0, 7); g.stroke(); this.label(g, C.you, c[0], c[1] - 13 * dp, { col: "#b9ffd2", size: 11, alpha: a }); }
    this.hits.push({ x: c[0], y: c[1], r: 9 * dp, kind: "sun" });
  }
  drawPlanetary(g, K, P, d, now, s, dp, names, z, path, dots, lab, C, cz, on) {
    if (s.orbits && this.orbA > 0) {
      g.globalAlpha = this.orbA; g.lineWidth = dp; g.setLineDash([2 * dp, 5 * dp]); g.strokeStyle = "rgba(140,170,230,.22)";
      for (const au of [1, 10, 100]) { if (au > 220 / z) continue; path((k) => [au * Math.cos((k / 120) * 2 * Math.PI), au * Math.sin((k / 120) * 2 * Math.PI), 0], 120); const q = P([au * 0.7071, -au * 0.7071, 0]); this.label(g, `${au} AU`, q[0], q[1], { col: "rgba(150,175,230,.55)", size: 9, weight: 400 }); }
      g.setLineDash([]);
      PLANETS.forEach((p, i) => { g.strokeStyle = i === 8 ? "rgba(200,190,170,.22)" : i === 2 ? "rgba(110,160,255,.5)" : "rgba(150,180,240,.3)"; g.lineWidth = dp; path((k) => keplerXYZ(p[1], p[2], d, (k / 180) * 2 * Math.PI), 180); });
      g.globalAlpha = 1;
    }
    if (s.belts) { // the dots are random; their distribution (Kirkwood gaps, L4/L5, plutinos, classical belt) is the real one
      const B = cz.belts, pts = [], jl = Math.atan2(...planetXYZ(PLANETS[4], d).slice(0, 2).reverse()) * DEG;
      for (const p of B.main) pts.push(...beltXYZ(p, d));
      const nm = pts.length; for (const [a, off, inc, Om] of B.trojans) { const l = (jl + off) * RAD; pts.push(a * Math.cos(l), a * Math.sin(l), a * Math.sin(inc * RAD) * Math.sin(l - Om * RAD)); }
      const nt = pts.length; for (const p of B.kuiper) pts.push(...beltXYZ(p, d));
      dots(pts, "#d8cbb0", 0.5, 1.2, 0, nm); dots(pts, "#d8c49a", 0.55, 1.2, nm, nt); dots(pts, "#aebfe0", 0.5, 1.2, nt);
      if (s.labels) { const jv = (jl + 60) * RAD; lab(C.belt, P([2.75 * 0.7, 2.75 * 0.7, 0]), { col: "rgba(230,215,185,.7)", size: 9.5 }); lab(C.trojans, P([5.2 * Math.cos(jv), 5.2 * Math.sin(jv), 0]), { col: "rgba(230,210,165,.7)", size: 9.5 }); if (220 / z > 44) lab(C.kuiper, P([-44 * 0.7, 44 * 0.7, 0]), { col: "rgba(185,205,240,.75)", size: 10 }); }
    }
    this.tailVis = false; if (s.small_bodies) for (const o of this.smallBodies()) {
      const kind = o[1], ism = o[3] >= 1, ca = o[10]?.ld != null, col = ism ? "rgba(120,240,205," : ca ? "rgba(255,170,95," : ["rgba(205,205,205,", "rgba(130,225,255,", "rgba(215,195,255,"][kind];
      if (s.orbits && this.orbA > 0 && (this.sel?.ref === o || ism || (ca && z > 8) || (kind === 2 && z < 3) || (kind === 0 && !ca && z > 2.5))) { g.globalAlpha = this.orbA; g.strokeStyle = col + (this.sel?.ref === o ? ".5)" : ".14)"); g.lineWidth = dp; path((k) => sbXYZ(o, d, (k / 240) * 2 * Math.PI), 240); g.globalAlpha = 1; }
      const v = sbXYZ(o, d), q = P(v); if (!on(q, 10)) continue; const r = len3(v);
      if (kind === 1 && r < 5) { // two tails: the ion tail straight away from the Sun, the dust tail a broader haze curving back along the orbit
        const tl = Math.min(0.5, 0.25 / r), t = P(scale(v, 1 + tl)), dx = t[0] - q[0], dy = t[1] - q[1], Lt = Math.hypot(dx, dy), T = performance.now() / 1000, prev = g.globalCompositeOperation;
        if (Lt > 3 * dp) {
          g.globalCompositeOperation = "lighter"; g.lineCap = "round";
          if (Lt > 40 * dp) { // close enough for the shape: the coma and the dust fan
            const m = norm(add(v, sbXYZ(o, d - 2), -1)), tD = P(add(scale(v, 1 + 0.8 * tl), m, -0.45 * tl * r)), cM = P(scale(v, 1 + 0.4 * tl)), fx = tD[0] - q[0], fy = tD[1] - q[1], fl = Math.hypot(fx, fy) || 1, nx = -fy / fl, ny = fx / fl;
            for (const [wf, al] of [[0.34, 0.07], [0.2, 0.08], [0.09, 0.09]]) { // soft edges from layers
              const hw = fl * wf, gd = g.createLinearGradient(q[0], q[1], tD[0], tD[1]); gd.addColorStop(0, `rgba(255,240,215,${al})`); gd.addColorStop(0.5, `rgba(240,225,200,${al * 0.55})`); gd.addColorStop(1, "rgba(230,215,190,0)");
              g.fillStyle = gd; g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(cM[0] + nx * hw * 0.45, cM[1] + ny * hw * 0.45, tD[0] + nx * hw, tD[1] + ny * hw);
              g.lineTo(tD[0] - nx * hw, tD[1] - ny * hw); g.quadraticCurveTo(cM[0] - nx * hw * 0.45, cM[1] - ny * hw * 0.45, q[0], q[1]); g.fill();
            }
            const R = clamp(Lt * 0.05, 4 * dp, 36 * dp), gc = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gc.addColorStop(0, "rgba(220,245,255,.55)"); gc.addColorStop(0.35, "rgba(170,225,255,.18)"); gc.addColorStop(1, "rgba(150,210,255,0)");
            g.fillStyle = gc; g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fill();
          }
          const lg = g.createLinearGradient(q[0], q[1], t[0], t[1]); lg.addColorStop(0, "rgba(140,200,255,.4)"); lg.addColorStop(1, "rgba(140,200,255,0)"); // the ion tail
          g.strokeStyle = lg; g.lineWidth = (Lt > 40 * dp ? 3.2 : 2.2) * dp; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(t[0], t[1]); g.stroke(); g.lineWidth = 0.8 * dp; g.stroke();
          for (let j = 0; j < 6; j++) { const ph = (j / 6 + T * 0.07) % 1, tw = Math.max(0, Math.sin(T * (2.3 + j * 0.7) + j * 1.9)) ** 6, a = 0.8 * tw * (1 - ph); if (a < 0.03) continue;
            const x = q[0] + dx * ph, y = q[1] + dy * ph; g.fillStyle = `rgba(225,245,255,${a.toFixed(3)})`; g.beginPath(); g.arc(x, y, 1.1 * dp, 0, 7); g.fill(); }
          g.globalCompositeOperation = prev; this.tailVis = true; } }
      this.dot(g, q, kind === 2 ? 2.2 : 1.7, col + ".95)");
      if (s.labels && (kind !== 0 || ism || z > 2.5) && !(ca && !o[10].n && Date.parse(o[10].t) - Date.now() > 60 * 864e5 && this.sel?.ref !== o)) lab(sbName(o[0]), [q[0] + 5 * dp, q[1] + 3.5 * dp], { col: col + ".8)", size: 9, align: "left" });
      this.hits.push({ x: q[0], y: q[1], r: 6 * dp, kind: "small", ref: o }); if (this.sel?.ref === o) this.sel.pos = q;
    }
    const items = PLANETS.map((p, i) => ({ kind: "planet", ref: i, v: planetXYZ(p, d) }));
    if (s.probes) for (const pr of PROBES) { const v = probeXYZ(pr, d); if (!v) continue; items.push({ kind: "probe", ref: pr, v });
      const span = len3(v) < 2 ? 150 : 730, st = Math.max(2, pr.step), n = Math.floor(span / st), pts = []; g.lineWidth = dp; // the path behind it, fading into the past
      for (let k = 0; k <= n; k++) { const w = probeXYZ(pr, d - span + k * st); pts.push(w ? P(w) : null); } pts.push(P(v));
      for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; if (!a || !b) continue; g.strokeStyle = `rgba(255,207,110,${(0.2 * (k / pts.length) ** 1.6).toFixed(3)})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
    if (s.space_weather) { this.drawSpaceWeather(g, K, P, d, now); this.drawCmeImpact(g, K, P, d, now); }
    const lv = s.space_weather ? this.xrLevel() : 0, sR = 22 * dp * (1 + 0.45 * lv + (lv ? 0.12 * Math.sin(performance.now() / 300) : 0)), c = P([0, 0, 0]), gr = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], sR);
    gr.addColorStop(0, "rgba(255,252,230,1)"); gr.addColorStop(0.22, "rgba(255,214,130,.95)"); gr.addColorStop(1, "rgba(255,150,50,0)"); g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], sR, 0, 7); g.fill();
    this.hits.push({ x: c[0], y: c[1], r: 9 * dp, kind: "sun" }); if (this.sel?.kind === "sun") this.sel.pos = c;
    for (const it of items) it.q = P(it.v);
    items.sort((a, b) => b.q[2] - a.q[2]);
    const vis = items.filter(({ q }) => on(q, 20)), pr = (p) => p.r || 2.2 + 1.4 * Math.log10(PLANETS[p.ref][3] / 1000 + 1);
    this.boxes.push([c[0] - 9 * dp, c[1] - 9 * dp, c[0] + 9 * dp, c[1] + 9 * dp]);
    for (const it of vis) {
      const q = it.q;
      if (it.kind === "planet") {
        const p = PLANETS[it.ref], r = (it.r = pr(it));
        if (it.ref === 5) { g.strokeStyle = "rgba(230,210,160,.8)"; g.lineWidth = 1.2 * dp; g.beginPath(); g.ellipse(q[0], q[1], r * 2.1 * dp, r * 0.8 * dp, -0.3, 0, 7); g.stroke(); }
        this.dot(g, q, r, p[4], it.ref === 2 ? "rgba(200,230,255,.9)" : "rgba(0,0,0,.5)");
      } else { g.save(); g.translate(q[0], q[1]); g.rotate(Math.PI / 4); g.fillStyle = "#ffcf6e"; g.fillRect(-2.6 * dp, -2.6 * dp, 5.2 * dp, 5.2 * dp); g.restore(); }
      this.hits.push({ x: q[0], y: q[1], r: 6 * dp, kind: it.kind, ref: it.ref }); if (this.sel?.ref === it.ref && this.sel.kind === it.kind) this.sel.pos = q;
    }
    if (!s.labels) return;
    const order = [2, 3, 1, 0, 4, 5, 6, 7, 8]; // Earth first: its label must never give way
    for (const it of vis.filter((x) => x.kind === "planet").sort((a, b) => order.indexOf(a.ref) - order.indexOf(b.ref))) {
      const q = it.q, t = names[it.ref + 1], o = { col: it.ref === 8 ? "rgba(220,210,195,.7)" : it.ref === 2 ? "#cfe4ff" : "#eef3ff", size: 11, avoid: true, alpha: this.orbA };
      if (!this.label(g, t, q[0], q[1] - (it.r + 5) * dp, o)) if (!this.label(g, t, q[0], q[1] + (it.r + 14) * dp, o)) this.label(g, t, q[0] + (it.r + 4) * dp, q[1] + 4 * dp, { ...o, align: "left" });
    }
    for (const it of vis.filter((x) => x.kind === "probe")) this.label(g, it.ref.name, it.q[0] + 6 * dp, it.q[1] + 3.5 * dp, { col: "#ffe2a6", size: 9.5, weight: 500, avoid: true, align: "left" });
  }

  /* ------------------------------------------------- regional detail */
  maybeDetail() {
    const z = this.view.zoom; if (z < 2.4 || this.detBusy || !this.gl.tex.day) return;
    const W = this.cv.width, H = this.cv.height, K = this.camera(W, H, this.dpr || 1), lats = [], lons = [];
    const c0 = this.view.lon; // longitudes relative to the view centre, so a view across 180° does not look 360° wide
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const p = K.ray((W * i) / 8, (H * j) / 8); if (p) { const [la, lo] = v2ll(p); lats.push(la); lons.push(wrap180(lo - c0)); } }
    if (lats.length < 4) return;
    let lo0 = Math.min(...lons) + c0, lo1 = Math.max(...lons) + c0, la0 = Math.min(...lats), la1 = Math.max(...lats);
    if (lo1 - lo0 > 120 || la1 - la0 > 80) return; // wide views: the global image is already sharp enough
    const pad = 0.12; let dl = (lo1 - lo0) * pad + 0.5, da = (la1 - la0) * pad + 0.5;
    lo0 = Math.max(-180, lo0 - dl); lo1 = Math.min(180, lo1 + dl); if (lo1 - lo0 < 2) return; la0 = Math.max(-90, la0 - da); la1 = Math.min(90, la1 + da);
    const G = 0.5; lo0 = Math.max(-180, Math.floor(lo0 / G) * G); lo1 = Math.min(180, Math.ceil(lo1 / G) * G); la0 = Math.max(-90, Math.floor(la0 / G) * G); la1 = Math.min(90, Math.ceil(la1 / G) * G); // a coarse grid: the request does not pinpoint the view (or a home it is centred on)
    const cur = this.det?.box;
    if (cur && lo0 >= cur[0] && lo1 <= cur[2] && la0 >= cur[1] && la1 <= cur[3] && (cur[2] - cur[0]) < (lo1 - lo0) * 2.5) return; // still covered and not too coarse
    const mx = Math.min(2048, this.gl.maxTex), ar = (lo1 - lo0) / (la1 - la0), w = ar >= 1 ? mx : Math.max(256, Math.round(mx * ar)), h = ar >= 1 ? Math.max(256, Math.round(mx / ar)) : mx;
    const box = [la0, lo0, la1, lo1], id = (this.detId = (this.detId || 0) + 1); this.detBusy = true;
    const today = this.cfg.show.today ? Promise.all(TODAY_LAYERS.map((L) => loadImage(gibs(L, w, h, box) + "&TIME=" + gibsDay(1)).catch(() => null))).then((a) => mergeSwaths(a.filter(Boolean))) : null;
    Promise.all([loadImage(gibs("BlueMarble_NextGeneration", w, h, box)), this.cfg.show.night_lights ? loadImage(gibs("VIIRS_Black_Marble", w, h, box)).catch(() => null) : null, today])
      .then(([day, night, tod]) => { if (id !== this.detId) return; this.gl.texture("det", day, { mip: true, clamp: true }); if (night) this.gl.texture("detN", night, { mip: true, clamp: true }); if (tod) this.gl.texture("detT", tod, { mip: true, clamp: true }); else delete this.gl.tex.detT; this.det = { box: [lo0, la0, lo1, la1] }; this.dirty = true; })
      .catch(() => {}).finally(() => { setTimeout(() => (this.detBusy = false), 800); });
  }

  /* --------------------------------------------------------- panels */
  updateInfo() {
    this.updateLegend();
    if (!this.cfg.show.info) { this.infoEl.hidden = true; return; }
    const rows = { sky: () => this.skyRows(), moon: () => this.moonRows(), mars: () => this.marsRows(), solar: () => this.solarRows(), body: () => this.bodyRows() }[this.scene]?.() || this.earthRows();
    const keep = this.cv.clientWidth < 380 ? 2 : this.small ? 4 : 6;
    this.infoEl.innerHTML = rows.slice(0, keep).map((r) => `<div class="row">${r}</div>`).join("");
  }
  earthRows(at) { // at: another place the sky is seen from (sunrise, aurora and weather there; the ISS passes are for home)
    const now = Date.now(), d = days(now), [la, lo] = at || this.home, away = !!at && (at[0] !== this.home[0] || at[1] !== this.home[1]), s = this.cfg.show, rows = [], key = `${la},${lo}`;
    if (!this.sunCache || now - this.sunCache.at > 10 * 60e3 || this.sunCache.key !== key) this.sunCache = { at: now, key, ...sunTimes(now, la, lo), full: nextPhase(now, 180) };
    const S = this.sunCache;
    if (S.allUp) rows.push(`☀ <b>${this.t("mid")}</b>`); else if (S.allDown) rows.push(`☀ <b>${this.t("polar")}</b>`);
    else { const len = S.rise && S.set && S.set > S.rise ? (S.set - S.rise) / 60e3 : null; rows.push(`☀ ${this.t("rise")} <b>${S.rise ? this.fmt("time", S.rise) : "–"}</b> · ${this.t("set")} <b>${S.set ? this.fmt("time", S.set) : "–"}</b>${len ? ` · ${this.t("len")} ${Math.floor(len / 60)} h ${Math.round(len % 60)} min` : ""}`); }
    if (s.launches && this.launches) {
      const fl = this.launches.find((L) => L.flying), nx = this.launches.find((L) => L.net > now && L.status !== "Failure");
      if (fl) rows.push(`🚀 <b>${this.esc(fl.mission)}</b> · ${this.t("inflight")} T+${this.clock(now - fl.net)}`);
      else if (nx) rows.push(`🚀 <b>${this.esc(nx.mission)}</b> · ${this.esc(nx.rocket)} · ${nx.precise && nx.net - now < 48 * 36e5 ? `<b>T−${this.clock(nx.net - now)}</b>` : `<b>${this.fmt(nx.precise ? "dt" : "day", nx.net)}</b>`}`);
    }
    if (s.iss && this.iss) {
      const P = this.issPass;
      if (P && !away) rows.push(`🛰 ISS ${this.t("vis")} <b>${this.fmt(P.vStart - now < 864e5 ? "time" : "dt", P.vStart)}</b> · ${this.t("maxel")} <b>${Math.round(P.maxEl)}°</b> · ${this.compass(P.azA)}→${this.compass(P.azB)} · ${Math.max(1, Math.round((P.vEnd - P.vStart) / 60e3))} min`);
      else rows.push(`🛰 ISS <b>${Math.round(this.iss.alt)} km</b> · ${this.num(Math.round((this.iss.speed * 3600) / 100) * 100)} km/h · ${inShadow(this.iss.r, bodyVec(sunPos(d), d)) ? this.t("shade") : this.t("sun")}`);
    }
    if (s.moon) { const e = elongation(d), lit = Math.round((1 - Math.cos(e * RAD)) * 50); rows.push(`☾ <b>${this.phaseName(e)}</b>, ${this.t("lit", { p: lit })}${S.full ? ` · ${this.t("full")} ${this.fmt("day", S.full)}` : ""}`); }
    if (s.aurora && (this.kp != null || this.auroraGrid)) {
      let here = "";
      if (this.auroraGrid) { const v = this.auroraGrid[(Math.round(la) + 90) * 360 + (wrap360(Math.round(lo)) % 360)] || 0, lv = v < 5 ? 0 : v < 20 ? 1 : v < 50 ? 2 : 3; here = ` · ${this.t("here")} <b>${this.t("lv")[lv]}</b> (${v} %)`; }
      rows.push(`✦ ${this.t("aurora")}${this.kp != null ? `: Kp <b>${this.kp.toFixed(1)}</b>` : ""}${here}`);
      if (s.sun) this.spaceWxRows(rows);
    }
    this.weatherRows(rows, [la, lo]);
    if (s.earthquakes && this.quakes) { const top = this.quakes.reduce((a, b) => (!a || b.mag > a.mag ? b : a), null); rows.push(`◎ ${this.t("quakes")}: <b>${this.quakes.length}</b>${top ? ` · ${this.t("max")} M ${top.mag.toFixed(1)} ${this.esc(top.place || "")}` : ""}`); }
    return rows;
  }
  tonight() {
    const now = Date.now(); if (!this.tnC || now - this.tnC.at > 10 * 60e3) this.tnC = { at: now, list: planetsTonight(now, ...this.home) }; return this.tnC.list;
  }
  marsRows() {
    const now = Date.now(), mv = this.marsC || marsView(now), mt = marsTime(now), S = this.ss(), rows = [], hm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
    rows.push(`♂ <b>${this.num(mv.dist * 149.6, 0)} ${this.ev("mkm")}</b> ${S.fromE} · ${S.lt} <b>${this.lt(mv.lt)}</b>`);
    rows.push(`L<sub>s</sub> <b>${this.num(mt.Ls, 1)}°</b> · ${S.ns[Math.floor(mt.Ls / 90)]} · ${this.t("lit", { p: Math.round(mv.lit * 100) })}`);
    rows.push(`☀ ${S.ltst}: Perseverance <b>${hm(mt.ltst(77.45))}</b> · Curiosity <b>${hm(mt.ltst(137.44))}</b>`);
    const tn = this.tonight().find((x) => x.i === 3);
    rows.push(`${this.ev("sky")}: ${tn ? `${this.ev("tonight")} <b>${tn.start - now < 15 * 60e3 ? this.ev("now") : this.fmt("time", tn.start)}–${this.fmt("time", tn.end)}</b> · ${Math.round(tn.alt)}° ${this.compass(tn.az)}` : this.ss("none")}`);
    if (!this.oppC || now - this.oppC.at > 36e5) this.oppC = { at: now, t: nextOpposition(3, now) };
    if (this.oppC.t) rows.push(`${this.ev("opp")} <b>${this.fmt("day", this.oppC.t)}</b>`);
    return rows;
  }
  solarRows() {
    if (this.view.zoom < 0.6) { // the cosmic zoom: where we are, how big the view is, how long light takes to cross it
      const C = this.czT(), i = this.czStage(), w = 400 / this.view.zoom, L = Math.log10(w / 2), rows = [`${this.focus ? `⌖ <b>${this.esc(this.focusName(this.focus))}</b> · ` : "☉ "}<b>${C.st[i]}</b>`, `${C.view} <b>${this.czDist(w)}</b> · ${C.light} <b>${this.czLight(w)}</b>`];
      const nG = this.cz?.gal.length / 3 | 0; if (L > 12.2 && L < 15.6 && nG) rows.push(`${this.num(nG)} ${C.gal} · 2MRS (Huchra et al. 2012) · VizieR`);
      this.rsRows(rows, L);
      if ((L > 7.8 && L < 11.6) || L > 14.4) rows.push(`<i>${L > 14.4 ? C.web : C.st[4]}: ${C.illus}</i>`);
      return rows;
    }
    const now = Date.now(), d = days(now) + TT_UTC / 86400, S = this.ss(), rows = [this.focus ? `⌖ <b>${this.esc(this.focusName(this.focus))}</b> · ${this.czT().scale}` : `☉ <b>${S.solar}</b> · ${S.logs}`];
    this.spaceWxRows(rows);
    const tn = this.tonight(); rows.push(`${this.ev("sky")}: ${tn.length ? tn.map((x) => `${S.n[x.i + 1]} <b>${x.start - now < 15 * 60e3 ? `${this.ev("now")}–${this.fmt("time", x.end)}` : this.fmt("time", x.start)}</b>`).join(" · ") : S.none}`);
    const v1 = PROBES.find((p) => p.name === "Voyager 1"), pv = v1 && probeXYZ(v1, d);
    if (pv) { const e = len3(add(pv, planetXYZ(PLANETS[2], d), -1)); rows.push(`Voyager 1 <b>${this.num(len3(pv), 1)} AU</b> · ${S.lt} <b>${this.lt((e * 149597870.7) / 299792.458)}</b>`); }
    if (this.flares) { const f = this.flares.filter((x) => now - Date.parse(x.max_time) < 864e5), top = f.reduce((a, b) => (!a || b.max_xrlong > a.max_xrlong ? b : a), null); rows.push(`${S.flares}: <b>${f.length}</b>${top ? ` · ${this.t("max")} <b>${this.esc(top.max_class)}</b>` : ""}`); }
    const E = this.events().filter((x) => (x.kind === "ecl" || x.kind === "met") && this.evShow(x));
    for (const x of E.slice(0, 2)) rows.push(`${x.icon} ${x.text} <b>${this.fmt(x.timed ? "dt" : "day", x.t)}</b>`);
    return rows;
  }
  events() {
    const now = Date.now(); if (this.evC && now - this.evC.at < 10 * 60e3) return this.evC.list;
    const [la, lo] = this.home, list = [], EC = this.ev("ecl"), idx = { solar: { total: 0, annular: 1, partial: 2, hybrid: 3 }, lunar: { total: 4, partial: 5, penumbral: 6 } };
    for (const e of eclipses(now, 6)) {
      let vis, note, t = e.t, P = null;
      if (e.kind === "lunar") { vis = [-1, 0, 1].some((h) => altitude(days(e.t + h * 36e5), la, lo, moonPos(days(e.t + h * 36e5))) > 0); note = vis ? `${this.ev("vis")}${e.type === "penumbral" ? ` (${this.ev("faint")})` : ""}` : this.ev("novis"); }
      else { // what home sees: the partial phase, its greatest moment and how much of the Sun is covered; under 1 % counts as not visible
        P = solarLocal(e.t, la, lo); vis = !!P && P.obsc >= 0.01;
        if (vis) t = P.t;
        note = !vis ? this.ev("novis") : P.type === "total" ? this.ev("ht") : P.type === "annular" ? this.ev("ha") : this.ev("hp").replace("{p}", this.num(P.obsc * 100, P.obsc < 0.1 ? 1 : 0));
      }
      list.push({ kind: "ecl", t, timed: true, vis, icon: e.kind === "solar" ? "◐" : "◑", pic: e.kind === "solar" && vis ? this.eclPic(P) : "", text: `${EC[idx[e.kind][e.type]]} · <i>${note}</i>` });
    }
    const MN = METEOR_NAMES[this.lang];
    for (const { m, t } of nextShowers(now, 3)) {
      const i = METEORS.indexOf(m), e = elongation(days(t)), lit = Math.round((1 - Math.cos(e * RAD)) * 50), ra = radiantBest(m, t, la, lo), vis = ra != null && ra >= 15; // radiant under 15°: few meteors
      list.push({ kind: "met", t, vis, icon: "☄", text: `${MN?.[i] || m[0]} · ${this.ev("peak")} · ZHR ${m[2]} · <i>${vis ? `${this.ev("rad").replace("{a}", Math.round(ra))} · ${this.ev("moonl").replace("{p}", lit)}` : `${this.ev("novis")}: ${this.ev(ra == null ? "nodark" : "radlow")}`}</i>` });
    }
    const south = la < 0, SE = this.ev("seas");
    for (const { lam, t } of nextSeasons(now).slice(0, 2)) list.push({ kind: "sea", t, timed: true, icon: "☀", text: SE[(lam / 90 + (south ? 2 : 0)) % 4] });
    for (const a of [0, 90, 180, 270]) { const t = nextPhase(now, a); if (t) list.push({ kind: "ph", t, timed: true, icon: "☾", text: (PHASES[this.lang] || PHASES.en)[a / 45] }); }
    for (const i of [3, 4, 5]) { const t = nextOpposition(i, now); if (t && t - now < 400 * 864e5) { const vis = 90 - Math.abs(la - planetSky(PLANETS[i], days(t)).dec) >= 10; list.push({ kind: "opp", t, vis, icon: ["♂", "♃", "♄"][i - 3], text: `${this.ss("n")[i + 1]} · ${this.ev("opp")}${vis ? "" : ` · <i>${this.ev("novis")}</i>`}` }); } }
    list.sort((a, b) => a.t - b.t);
    this.evC = { at: now, list }; return list;
  }
  /* the greatest phase as seen from home, drawn to scale: the Sun with the Moon's disc where it sits, the zenith up */
  eclPic(P) { // the Moon's whole disc as a faint outline, so even a small bite shows where it passes
    const R = 11, c = 22, id = `ecl${Math.round(P.t / 6e4)}`, x = (c + P.mx * R).toFixed(2), y = (c - P.my * R).toFixed(2), r = (P.mr * R).toFixed(2);
    return `<svg class="ecp" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><defs><clipPath id="${id}"><circle cx="${c}" cy="${c}" r="${R}"/></clipPath>` +
      `<radialGradient id="${id}g"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffc24a"/></radialGradient></defs>` +
      `<circle cx="${c}" cy="${c}" r="${R}" fill="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#0a1124" clip-path="url(#${id})"/>` +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="rgba(170,190,235,.5)" stroke-width="0.8" stroke-dasharray="2 2"/></svg>`;
  }
  // the events list can leave out what cannot be seen from home: the card option events_home_only, then the choice made in the list
  evHome() { try { const v = localStorage.getItem("home-space-view:ev-home"); if (v != null) return v === "1"; } catch (e) { /* private mode */ } return !!this.cfg.events_home_only; }
  evShow(x) { return x.vis !== false || !this.evHome(); }
  renderEvents() {
    const now = Date.now(), L = [...this.events()];
    for (const x of (this.launches || []).filter((x) => x.net > now).slice(0, 5)) L.push({ t: x.net, timed: x.precise, icon: "🚀", text: `${this.esc(x.mission)} · <i>${this.esc(x.rocket)}</i>` });
    for (const o of this.smallBodies()) if (o[10]?.ld <= 1) { const t = Date.parse(o[10].t); if (t > now && t - now < 400 * 864e5) L.push({ t, timed: true, icon: "☄", text: `${this.esc(sbName(o[0]))} · ${this.num(o[10].ld, 2)} ${this.esc(this.czT().ld)}` }); }
    if (this.issPass) L.push({ t: this.issPass.vStart, timed: true, icon: "🛰", text: `ISS · ${Math.round(this.issPass.maxEl)}° · ${this.compass(this.issPass.azA)}→${this.compass(this.issPass.azB)}` });
    L.sort((a, b) => a.t - b.t);
    this.evEl.innerHTML = `<button class="x" title="${this.esc(this.t("close"))}">×</button><h3>${this.esc(this.ev("ev"))}</h3>` +
      `<label class="hm"><input type="checkbox"${this.evHome() ? " checked" : ""}> ⌂ ${this.esc(this.ev("honly"))}</label>` +
      L.filter((x) => this.evShow(x)).map((x) => `<div class="e${x.vis === false ? " nv" : ""}"><b>${this.fmt(x.timed ? "dt" : "day", x.t)}</b><span>${x.icon} ${x.text}</span>${x.pic || ""}</div>`).join("") +
      `<div class="e"><i>Meeus (1998) · IMO · JPL · Launch Library 2</i></div>`;
  }
  phaseName(e) { const i = e < 10 || e >= 350 ? 0 : e < 80 ? 1 : e < 100 ? 2 : e < 170 ? 3 : e < 190 ? 4 : e < 260 ? 5 : e < 280 ? 6 : 7; return (PHASES[this.lang] || PHASES.en)[i]; }
  moonRows() {
    const now = Date.now(), d = days(now), e = elongation(d), m = moonPos(d), o = moonOrientation(d), [la, lo] = this.home, rows = [];
    if (!this.moonCache || now - this.moonCache.at > 10 * 60e3) {
      const prevNew = nextPhase(now - 30 * 864e5, 0), lastNew = (() => { let t = prevNew; for (let i = 0; i < 2; i++) { const n = nextPhase(t + 864e5, 0); if (n && n < now) t = n; } return t; })();
      this.moonCache = { at: now, ...moonTimes(now, la, lo), lastNew, ph: [0, 90, 180, 270].map((a) => [a, nextPhase(now, a)]).filter((x) => x[1]).sort((a, b) => a[1] - b[1]) };
    }
    const M = this.moonCache, lit = Math.round((1 - Math.cos(e * RAD)) * 50), age = M.lastNew ? (now - M.lastNew) / 864e5 : null;
    rows.push(`☾ <b>${this.phaseName(e)}</b> · ${this.t("lit", { p: lit })}${age != null ? ` · ${this.t("age", { d: this.num(age, 1) })}` : ""}`);
    rows.push(`↔ ${this.t("dist")} <b>${this.num(Math.round(m.dist / 100) * 100)} km</b> · ${this.num((2 * Math.atan(1737.4 / m.dist) * DEG * 60), 1)}′`);
    rows.push(`↑ ${this.t("mrise")} <b>${M.rise ? this.fmt("time", M.rise) : "–"}</b> · ${this.t("mset")} <b>${M.set ? this.fmt("time", M.set) : "–"}</b>`);
    rows.push(M.ph.slice(0, 2).map(([a, t]) => `${(PHASES[this.lang] || PHASES.en)[a / 45]} <b>${this.fmt("day", t)}</b>`).join(" · "));
    const ne = this.events().find((x) => x.kind === "ecl" && this.evShow(x)); if (ne) rows.splice(4, 0, `${ne.icon} ${ne.text} <b>${this.fmt("dt", ne.t)}</b>`);
    rows.push(`${this.t("libr")} ${o.earth[1] >= 0 ? "+" : ""}${this.num(o.earth[1], 1)}° / ${o.earth[0] >= 0 ? "+" : ""}${this.num(o.earth[0], 1)}°`);
    return rows;
  }
  renderDetail() {
    const S = this.sel; if (!S) { this.detailEl.hidden = true; return; }
    const now = Date.now(), x = S.ref, h = [], link = (u, txt) => `<a href="${this.esc(safeUrl(u))}" target="_blank" rel="noopener">${this.esc(txt)}</a>`;
    let title = "", sub = "", note = "";
    if (S.kind === "sat") {
      title = x.name; sub = `NORAD ${x.id} · ${x.group}`;
      const p = S.now || (() => { const e = satEcef(x.rec, now); return e && { r: e.r, speed: e.speed }; })();
      if (p) { const [pl, plo] = v2ll(p.r); h.push(`${this.t("alt")} <b>${this.num(len3(p.r) - R_EARTH)} km</b> · ${this.t("speed")} <b>${this.num(p.speed * 3600)} km/h</b>`); h.push(`${this.num(pl, 2)}°, ${this.num(plo, 2)}°`); }
      h.push(`${this.t("period")} <b>${this.num(x.rec.period, 1)} min</b> · ${this.t("incl")} <b>${this.num(x.rec.inclo * DEG, 1)}°</b>`);
      const ps = this.selInfo?.passes || [];
      h.push(ps.length ? ps.slice(0, 3).map((P) => `${this.t("vis")} <b>${this.fmt("dt", P.vStart)}</b> · ${Math.round(P.maxEl)}° · ${this.compass(P.azA)}→${this.compass(P.azB)}`).join("<br>") : this.t("nopass"));
      note = "CelesTrak · SGP4";
    } else if (S.kind === "launch") {
      title = x.mission; sub = `${x.rocket} · ${x.provider}`;
      h.push(`${this.esc(x.pad)}, ${this.esc(x.loc)}`);
      h.push(`<b>${this.fmt("dt", x.net)}</b> · ${x.precise && Math.abs(x.net - now) < 48 * 36e5 ? (x.net > now ? "T−" : "T+") + this.clock(x.net - now) : this.rel(x.net)}`);
      h.push(`${this.esc(this.t("st")[x.status] || x.status)}${x.orbit ? ` · ${this.t("orbit")} ${this.esc(x.orbit)}` : ""}${x.prob != null && x.prob >= 0 ? ` · ${this.t("prob")} ${x.prob} %` : ""}`);
      if (x.vids.length) h.push(x.vids.slice(0, 2).map((v) => "▶ " + link(v.url, `${this.t("watch")}${v.title ? ": " + v.title : ""}`.slice(0, 60))).join("<br>"));
      note = `${this.t("est")} (${this.num(x.track.plan.inc, 1)}°) · Launch Library 2 · The Space Devs`;
    } else if (S.kind === "quake") {
      title = `M ${x.mag.toFixed(1)}`; sub = x.place || "";
      h.push(`${this.rel(x.time)} · ${this.fmt("dt", x.time)}`); h.push(`${this.t("depth")} <b>${this.num(x.depth)} km</b>`);
      if (/^https:\/\/earthquake\.usgs\.gov\//.test(x.url || "")) h.push(link(x.url, "USGS ↗"));
      note = "U.S. Geological Survey";
    } else if (S.kind === "person") {
      title = x.name; h.push(`<b>${this.num(gcDist(x.lat, x.lon, ...this.home))} km</b> · ${this.rel(x.changed)}`);
    } else if (S.kind === "small") {
      const C = this.czT(), [name, kind, a, e, inc] = x, d = days(now) + TT_UTC / 86400, v = sbXYZ(x, d), E = planetXYZ(PLANETS[2], d), SS2 = this.ss();
      title = sbName(name); sub = e >= 1 ? `${C.ism} · ${C.kinds[kind]}` : C.kinds[kind];
      h.push(`${SS2.fromS} <b>${this.num(len3(v), 2)} AU</b> · ${SS2.fromE} <b>${this.num(len3(add(v, E, -1)), 2)} AU</b>`);
      if (x[10]?.ld != null) h.push(`${C.ca} <b>${this.fmtFar(Date.parse(x[10].t))}</b> · <b>${this.num(x[10].ld, 2)}</b> ${C.ld} (${this.num(x[10].ld * 384400, 0)} km)`);
      h.push(`${e >= 1 ? "q" : "a"} <b>${this.num(e >= 1 ? a * (1 - e) : a, 3)} AU</b> · e <b>${this.num(e, 3)}</b> · i <b>${this.num(inc, 1)}°</b>`);
      if (e >= 1) h.push(`${C.vinf} <b>${this.num(29.7847 / Math.sqrt(-a), 1)} km/s</b> · ${C.noret}`);
      else h.push(`${SS2.period} <b>${this.num(Math.pow(a, 1.5), a < 3 ? 2 : 1)} ${SS2.yr}</b> · q <b>${this.num(a * (1 - e), 2)} AU</b> · Q <b>${this.num(a * (1 + e), 1)} AU</b>`);
      note = "JPL Small-Body Database · two-body orbit" + (x[10]?.ld != null ? " · approach time and distance: JPL CNEOS (integrated)" : "") + (x[10]?.est ? " · size an estimate" : "");
    } else if (S.kind === "cstar") {
      const C = this.czT(); title = czName(x.n, this.lang); sub = `${C.cls} ${this.esc(x.cls || x.sp)}`;
      h.push(`<b>${this.num(x.ly, x.ly < 100 ? 2 : 0)} ${C.ly}</b> · ${this.num(x.ly * 0.306601, x.ly < 100 ? 2 : 0)} pc${x.rad ? ` · ⌀ <b>${this.num(x.rad * 2, x.rad < 10 ? 1 : 0)}</b> × ☉` : ""}`);
      note = x.far ? "Yale BSC" : "SIMBAD / RECONS (published distances)";
      if (x.art) h.push(link(`https://en.wikipedia.org/wiki/${encodeURIComponent(x.art.replace(/ /g, "_"))}`, `Wikipedia: ${x.art} ↗`) + ` <span style="opacity:.7">(CC BY-SA 4.0)</span>`);
    } else if (S.kind === "cgal" || S.kind === "ccl") {
      const C = this.czT(); title = czName(x.n, this.lang); sub = S.kind === "cgal" ? C.st[5] : C.st[6];
      h.push(`<b>${this.czCompact(x.mly * 1e6)} ${C.ly}</b>`);
      if (x.kly) h.push(`⌀ <b>${this.czCompact(x.kly * 1000)} ${C.ly}</b>`);
      if (S.kind === "ccl" && this.scene === "solar") h.push(this.czObs?.ref === x ? `<button class="obsoff">↩ ${this.esc(this.rsT(8))}</button>` : `<button class="obs">👁 ${this.esc(this.rsT(7))}</button>`);
      note = S.kind === "cgal" ? "McConnachie 2012 (AJ 144, 4) and later measurements" : "published redshift distances";
    } else if (S.kind === "cme") {
      const F = (i) => this.fl(i), r = this.cmeFront(x, now); title = F(3); sub = `${x.src ? x.src + " · " : ""}${this.fmt("dt", x.t)}`;
      h.push(`${F(8)} <b>${this.num(x.v)} km/s</b> · ${this.num(Math.abs(x.lon))}° ${x.lon >= 0 ? "W" : "E"}, ${this.num(Math.abs(x.lat))}° ${x.lat >= 0 ? "N" : "S"} · ±${this.num(x.ha)}°`);
      h.push(`<b>${this.num(r, 2)} AU</b> ${this.ss("fromS")}`);
      if (x.arr) h.push(`${F(4)}: <b>${this.fmt("dt", x.arr)}</b>${x.gb ? ` · ${F(5)}` : ""}`);
      if (x.link) h.push(link(x.link, "DONKI"));
      note = "NASA DONKI (CCMC) · DBM (Vršnak et al. 2013)";
    } else if (S.kind === "subsolar") {
      const d = days(now), v = bodyVec(sunPos(d), d), [la, lo] = v2ll(v), SUB = this.ev("sub"); title = SUB[0]; sub = SUB[1];
      h.push(`${this.num(Math.abs(la), 2)}° ${la >= 0 ? "N" : "S"}, ${this.num(Math.abs(lo), 2)}° ${lo >= 0 ? "E" : "W"}`);
    } else if (S.kind === "rover") {
      ({ title, sub, note } = this.roverDetail(x, h));
    } else if (S.kind === "msite") {
      const [name, la, lo, date, agency, active] = x, mt = marsTime(now), lh = mt.ltst(lo); title = name; sub = `${agency}${active ? " · " + this.ev("act") : ""}`;
      h.push(`<b>${this.fmt("date", Date.parse(date + "T12:00:00Z"))}</b>`); h.push(`${this.num(Math.abs(la), 2)}° ${la >= 0 ? "N" : "S"}, ${this.num(Math.abs(lo), 2)}° ${lo >= 0 ? "E" : "W"}`);
      h.push(`${this.ss("ltst")} <b>${String(Math.floor(lh)).padStart(2, "0")}:${String(Math.floor((lh % 1) * 60)).padStart(2, "0")}</b>`);
      note = "Mars24 (Allison & McEwen 2000)";
    } else if (S.kind === "sun") {
      const SS2 = this.ss(); title = SS2.n[0]; sub = SS2.sdo;
      h.push(`<img src="https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_0193.jpg" alt="SDO AIA 193" loading="lazy">`);
      const f = (this.flares || []).filter((q) => now - Date.parse(q.max_time) < 864e5).sort((a, b) => b.max_xrlong - a.max_xrlong);
      h.push(`${SS2.flares}: <b>${f.length}</b>${f.length ? " · " + f.slice(0, 3).map((q) => `<b>${this.esc(q.max_class)}</b> ${this.fmt("time", Date.parse(q.max_time))}`).join(", ") : ""}`);
      if (this.kp != null) h.push(`Kp <b>${this.kp.toFixed(1)}</b>`);
      note = "NASA SDO / AIA 193 Å · NOAA SWPC GOES";
    } else if (S.kind === "planet" || S.kind === "probe") {
      const SS2 = this.ss(), d = days(now) + TT_UTC / 86400, E = planetXYZ(PLANETS[2], d), v = S.kind === "planet" ? planetXYZ(PLANETS[x], d) : probeXYZ(x, d);
      if (S.kind === "planet") { title = SS2.n[x + 1]; } else { title = x.name; sub = `${x.agency} · ${SS2.launched} ${this.fmt("date", Date.parse(x.launch + "T12:00:00Z"))}`; }
      if (v) {
        const r = len3(v), e = len3(add(v, E, -1));
        h.push(`${SS2.fromS} <b>${this.num(r, r < 10 ? 3 : 1)} AU</b>${x === 2 && S.kind === "planet" ? "" : ` · ${SS2.fromE} <b>${this.num(e, e < 10 ? 3 : 1)} AU</b>`}`);
        if (!(x === 2 && S.kind === "planet")) h.push(`${this.num(e * 149.6, e < 10 ? 1 : 0)} ${this.ev("mkm")} · ${SS2.lt} <b>${this.lt((e * 149597870.7) / 299792.458)}</b>`);
        if (S.kind === "probe") { const v2 = probeXYZ(x, d + 1) || probeXYZ(x, d - 1), sp = v2 ? (len3(add(v2, v, -1)) * 149597870.7) / 86400 : null; if (sp) h.push(`${this.t("speed")} <b>${this.num(sp, 1)} km/s</b>`); }
      }
      if (S.kind === "planet") {
        h.push(`${SS2.period} <b>${this.num(Math.pow(PLANETS[x][1][0], 1.5), PLANETS[x][1][0] < 2 ? 2 : 1)} ${SS2.yr}</b>`);
        const tn = this.tonight().find((q) => q.i === x); if (tn) h.push(`${this.ev("tonight")} <b>${this.fmt("time", tn.start)}–${this.fmt("time", tn.end)}</b> · ${Math.round(tn.alt)}° ${this.compass(tn.az)}`);
        if (x >= 3 && x <= 7) { const t = nextOpposition(x, now); if (t) h.push(`${this.ev("opp")} <b>${this.fmt("day", t)}</b>`); }
        note = "JPL Keplerian elements (E. M. Standish)";
      } else note = "NASA/JPL Horizons";
    } else if (S.kind === "site") {
      const [name, la, lo, date, agency, crew] = x; title = name; sub = `${agency}${crew ? " · " + this.t("crew") : ""}`;
      h.push(`<b>${this.fmt("date", Date.parse(date + "T12:00:00Z"))}</b>`); h.push(`${this.num(Math.abs(la), 2)}° ${la >= 0 ? "N" : "S"}, ${this.num(Math.abs(lo), 2)}° ${lo >= 0 ? "E" : "W"}`);
    }
    if (this.scene === "solar" && this.focusable(S.kind) && this.focus?.ref !== S.ref) h.push(`<button class="fo">⌖ ${this.esc(this.czT().focus)}</button>`);
    this.detailEl.hidden = false;
    const html = `<button class="x" title="${this.esc(this.t("close"))}">×</button><h3>${this.esc(title)}</h3>${sub ? `<div class="sub">${this.esc(sub)}</div>` : ""}${h.map((r) => `<div>${r}</div>`).join("")}${note ? `<div class="note">${this.esc(note)}</div>` : ""}`;
    if (html !== this.detailHtml || !this.detailEl.firstChild) { this.detailHtml = html; this.detailEl.innerHTML = html; } // unchanged: keep the images as they are
  }
}

/* visual editor: ha-form with the defaults filled in, so switches show the real state; only changes are saved */
class HomeSpaceViewEditor extends HTMLElement {
  setConfig(c) { this._config = c; this.render(); }
  set hass(h) { this._hass = h; if (this.form) this.form.hass = h; }
  render() {
    if (!this.form) {
      const F = HomeSpaceView.formSchema(); this.form = document.createElement("ha-form"); this.form.schema = F.schema; this.form.computeLabel = F.computeLabel;
      this.form.addEventListener("value-changed", (e) => this.changed(e.detail.value)); this.appendChild(this.form);
    }
    const c = this._config || {}, show = { ...DEFAULTS.show }; for (const [k, v] of Object.entries(c.show || {})) if (typeof v === "boolean") show[k] = v;
    this.form.hass = this._hass; this.form.data = { ...DEFAULTS, ...c, texture_size: String(c.texture_size || DEFAULTS.texture_size), show };
  }
  changed(v) {
    const out = { type: this._config?.type || "custom:home-space-view" };
    for (const [k, val] of Object.entries(v)) {
      if (k === "type" || val == null || val === "") continue;
      if (k === "show") { const d = Object.fromEntries(Object.entries(val).filter(([x, y]) => typeof y === "boolean" && y !== DEFAULTS.show[x])); if (Object.keys(d).length) out.show = d; continue; }
      if (k === "texture_size" && +val === DEFAULTS.texture_size) continue;
      if (JSON.stringify(val) === JSON.stringify(DEFAULTS[k])) continue;
      out[k] = k === "texture_size" ? +val : val;
    }
    this._config = out; this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: out }, bubbles: true, composed: true }));
  }
}
if (!customElements.get("home-space-view-editor")) customElements.define("home-space-view-editor", HomeSpaceViewEditor);
Object.assign(HomeSpaceView.prototype, ControlMixin, SkyMixin, SkyCamMixin, RoverMixin, WeatherMixin, RedshiftMixin);
if (!customElements.get("home-space-view")) customElements.define("home-space-view", HomeSpaceView);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "home-space-view"))
  window.customCards.push({ type: "home-space-view", name: "Home Space View", description: "Live 3D Earth and Moon: sunlight, city lights, satellites, rocket launches, ISS passes, aurora and earthquakes.", preview: true, documentationURL: "https://github.com/rvpietikainen/home-space-view" });
console.info(`%c HOME-SPACE-VIEW %c ${VERSION} `, "background:#0b1a3a;color:#9fe4ff;font-weight:700", "background:#1d2b4f;color:#fff");
