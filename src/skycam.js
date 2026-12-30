/* ------------------------------------------------------------- live all-sky cameras in the sky view
 * A fisheye image of the whole sky (an all-sky camera's latest still) is warped into the sky view's projection, so the real sky
 * lies under the computed stars, lines and labels. The observer moves to the camera. Nothing is built in: cameras come from the
 * card's `sky_cameras` option, with the geometry of each image:
 *   center [x, y] and radius as fractions of the image height (the horizon circle), rotation = where north is, in degrees
 *   clockwise from up, mirror = east on the right (an image seen from above), lens equidistant (default) or equisolid. */
const SKYCAM_T = {
  en: ["Live camera", "image", "off", "image not loading"], fi: ["Live-kamera", "kuva", "pois", "kuva ei lataudu"], sv: ["Livekamera", "bild", "av", "bilden laddas inte"],
  nb: ["Live-kamera", "bilde", "av", "bildet lastes ikke"], da: ["Live-kamera", "billede", "fra", "billedet indlæses ikke"], de: ["Live-Kamera", "Bild", "aus", "Bild lädt nicht"],
  fr: ["Caméra en direct", "image", "arrêt", "l'image ne se charge pas"], es: ["Cámara en vivo", "imagen", "apagada", "la imagen no carga"], it: ["Camera live", "immagine", "spenta", "l'immagine non si carica"],
  nl: ["Live-camera", "beeld", "uit", "beeld laadt niet"], pt: ["Câmara ao vivo", "imagem", "desligada", "a imagem não carrega"], pl: ["Kamera na żywo", "obraz", "wył.", "obraz się nie ładuje"],
  zh: ["实时相机", "图像", "关闭", "图像无法加载"], ja: ["ライブカメラ", "画像", "オフ", "画像を読み込めません"],
};

const SkyCamMixin = {
  scT(i) { return (SKYCAM_T[this.lang] || SKYCAM_T.en)[i]; },
  skyCams() { return Array.isArray(this.cfg.sky_cameras) ? this.cfg.sky_cameras.filter((c) => c && (c.image || c.entity)) : []; },
  /* the next camera, or off after the last */
  skyCamCycle(to) {
    const cams = this.skyCams(); if (!cams.length) return;
    let i = to != null ? to : this.skyCamI == null ? 0 : this.skyCamI + 1;
    if (typeof i === "string") { const f = fold(i); i = cams.findIndex((c) => fold(c.name || "") === f); if (i < 0) i = 0; }
    if (i === false || i >= cams.length) { this.skyCamOff(); return; }
    if (this.skyCamI == null) this.skyCamPrevAt = this.skyAt || null;
    this.skyCamI = i; const c = cams[i];
    if (c.latitude != null && c.longitude != null) this.skyAt = [+c.latitude, +c.longitude];
    this.skyOff = 0; this.skyCamImg = null; this.skyCamErr = 0; this.skyCamAt = 0; this.skyWarp = null; this.loadSkyCam(true);
    this.renderSkyTime(); this.lastInfo = 0; this.dirty = true;
  },
  skyCamOff() { if (this.skyCamI == null) return; this.skyCamI = null; this.skyAt = this.skyCamPrevAt || null; this.skyCamImg = null; this.skyWarp = null; clearTimeout(this.skyCamTm); this.skyCamTm = null; this.renderSkyTime(); this.lastInfo = 0; this.dirty = true; },
  skyCamUrl(c) {
    if (c.entity) { const st = this._hass?.states?.[c.entity], p = st?.attributes?.entity_picture; return p ? this.hassUrl(p) : null; }
    return c.image + (c.image.includes("?") ? "&" : "?") + "_=" + Math.floor(Date.now() / 30e3);
  },
  hassUrl(p) { return /^https?:/.test(p) ? p : (this._hass?.hassUrl ? this._hass.hassUrl(p) : p); },
  loadSkyCam(now) {
    clearTimeout(this.skyCamTm); this.skyCamTm = null;
    const cams = this.skyCams(), c = cams[this.skyCamI]; if (!c) return;
    // the next image after `refresh` seconds while the sky view shows the camera; otherwise the timer stops and drawSkyCam starts it again
    const again = () => { this.skyCamTm = setTimeout(() => { this.skyCamTm = null; if (this.skyCamI != null && this.scene === "sky" && this.isConnected) this.loadSkyCam(); }, clamp(+c.refresh || 60, 15, 3600) * 1000); };
    const url = this.skyCamUrl(c); if (!url) { this.skyCamErr = 1; again(); return; }
    this.skyCamBusy = true; const im = new Image(); im.decoding = "async"; // drawn only on a 2D canvas: no CORS needed
    im.onload = () => { this.skyCamBusy = false; if (cams[this.skyCamI] !== c) return; this.skyCamImg = im; this.skyCamAt = Date.now(); this.skyCamErr = 0; this.skyWarp = null; this.dirty = true; this.lastInfo = 0; again(); };
    im.onerror = () => { this.skyCamBusy = false; this.skyCamErr = 1; this.lastInfo = 0; again(); };
    im.src = url;
  },
  /* image position of a local direction (east, north, up), or null below the horizon */
  skyCamPix(c, im, v) {
    const alt = Math.asin(clamp(v[2], -1, 1)), zd = Math.PI / 2 - alt; if (alt < -0.035) return null;
    const az = Math.atan2(v[0], v[1]), H = im.naturalHeight, ctr = c.center || [0.5, 0.5], R = (+c.radius || 0.42) * H;
    const g = c.lens === "equisolid" ? Math.sin(zd / 2) / Math.SQRT1_2 : zd / (Math.PI / 2), r = R * Math.min(g, 1.04);
    const phi = (+c.rotation || 0) * RAD + (c.mirror ? az : -az);
    return [ctr[0] * im.naturalWidth + r * Math.sin(phi), ctr[1] * H - r * Math.cos(phi)];
  },
  /* warp the image into the view: a mesh of small triangles, each drawn with its own affine transform; kept until the view moves */
  drawSkyCam(g, K) {
    const cams = this.skyCams(), c = cams[this.skyCamI], im = this.skyCamImg; if (!c || !im) return;
    if (!this.skyCamTm && !this.skyCamBusy && Date.now() - this.skyCamAt > clamp(+c.refresh || 60, 15, 3600) * 1000) this.loadSkyCam(); // back in the sky view after a while
    const W = K.W, H = K.H, key = [W, H, K.F.map((x) => x.toFixed(4)).join(), K.f.toFixed(2), this.skyCamAt].join("|");
    if (!this.skyWarp || this.skyWarp.key !== key) {
      const cv = this.skyWarp?.cv || document.createElement("canvas"); cv.width = W; cv.height = H; const o = cv.getContext("2d");
      const n = Math.round(clamp(Math.max(W, H) / (40 * K.dpr), 12, 26)), m = Math.round(n * H / W) || n, P = [];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const x = (i / n) * W, y = (j / m) * H, v = norm(add(add(K.F, K.R, (x - K.cx) / K.f), K.U, -(y - K.cy) / K.f));
        P.push([x, y, this.skyCamPix(c, im, v)]);
      }
      const tri = (a, b, d) => {
        if (!a[2] || !b[2] || !d[2]) return;
        const [x0, y0] = a, [x1, y1] = b, [x2, y2] = d, [u0, v0] = a[2], [u1, v1] = b[2], [u2, v2] = d[2];
        const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1); if (Math.abs(den) < 1e-6) return;
        const A = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den, C = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den, E = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / den;
        const B = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den, D = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den, F = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / den;
        const mx = (x0 + x1 + x2) / 3, my = (y0 + y1 + y2) / 3, gr = (x, y) => { const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * 0.7, y + (dy / l) * 0.7]; }; // a little bigger: no seams
        o.save(); o.beginPath(); o.moveTo(...gr(x0, y0)); o.lineTo(...gr(x1, y1)); o.lineTo(...gr(x2, y2)); o.closePath(); o.clip();
        o.setTransform(A, B, C, D, E, F); o.drawImage(im, 0, 0); o.restore();
      };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, a = P[p], b = P[p + 1], d = P[p + n + 1], e = P[p + n + 2]; tri(a, b, e); tri(a, e, d); }
      this.skyWarp = { key, cv };
    }
    g.globalAlpha = clamp(c.opacity != null ? +c.opacity : 0.9, 0, 1); g.drawImage(this.skyWarp.cv, 0, 0); g.globalAlpha = 1;
  },
  skyCamRow(rows) {
    const c = this.skyCams()[this.skyCamI]; if (!c) return;
    const st = this.skyCamErr ? this.scT(3) : this.skyCamAt ? `${this.scT(1)} ${this.fmt("time", this.skyCamAt)}` : "…";
    rows.unshift(`📷 ${this.esc(this.scT(0))}: <b>${this.esc(c.name || c.entity || "")}</b> · ${this.esc(st)}`);
  },
};
