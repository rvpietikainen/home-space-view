/* ------------------------------------------------------------- redshift, our motion, and the view from another galaxy
 * The 2MRS galaxies sit where their redshift puts them (distance = cz / H0), so the redshift of each one is known again here:
 *   cz = H0 · d. Colouring by it is measured data, but it shows the same thing as the distance, which the panel says.
 * Pull of the galaxies: the sum of r̂ / r² over the galaxies (each counted the same, the survey's selection not corrected) is
 *   computed from the data and compared with our motion against the cosmic microwave background (Planck 2018, measured).
 * Another observer: a uniform expansion seen from any galaxy looks the same; the arrows and colours from there follow Hubble's
 *   law v = H0 · d without the galaxies' own motions, so they are an illustration. */
const RS_LYR = ["redshift", "dipole"];
const RS_H0 = 70, RS_MLY_PER_MPC = 3.26156, RS_C = 299792.458, RS_MAX = 30000; // km/s/Mpc, Mly, km/s, colour scale top
const RS_STOPS = [[0, [130, 190, 255]], [5000, [205, 232, 255]], [10000, [255, 246, 220]], [17000, [255, 196, 120]], [24000, [255, 130, 80]], [30000, [235, 60, 60]]];
const CMB_DIPOLE = { ra: 167.942, dec: -6.944, v: 369.82 }; // Planck 2018 I, l = 264.021°, b = 48.253°
// [layer: colours, layer: motion, redshift, light travel, measured motion, computed pull, angle, see from here, back, observer, no centre, us, colour = distance,
//  short labels on the arrows: measured motion, computed pull]
const RS_T = {
  en: ["Redshift colours", "Our motion and pull", "Redshift", "light travel", "Our motion relative to the cosmic background · 370 km/s (measured, Planck)", "Pull of the galaxies (computed from {n} galaxies)", "the directions differ by {a}°", "See from here", "Back to the Milky Way", "Observer", "everything recedes from the observer: there is no centre (Hubble's law, illustration)", "Us", "the colour is also the distance: distances are computed from redshift", "CMB motion (measured)", "Pull of the galaxies (computed)"],
  fi: ["Punasiirtymävärit", "Liikkeemme ja veto", "Punasiirtymä", "valon matka", "Liikkeemme taustasäteilyyn nähden · 370 km/s (mitattu, Planck)", "Galaksien veto (laskettu {n} galaksista)", "suuntien ero {a}°", "Katso täältä", "Takaisin Linnunradalle", "Havaitsija", "kaikki loittonevat havaitsijasta: keskipistettä ei ole (Hubblen laki, havainnollistus)", "Me", "väri kertoo myös etäisyyden: etäisyydet on laskettu punasiirtymästä", "Liike taustasäteilyyn (mitattu)", "Galaksien veto (laskettu)"],
  sv: ["Rödförskjutningsfärger", "Vår rörelse och dragning", "Rödförskjutning", "ljusets färd", "Vår rörelse relativt bakgrundsstrålningen · 370 km/s (uppmätt, Planck)", "Galaxernas dragning (beräknad från {n} galaxer)", "riktningarna skiljer sig {a}°", "Se härifrån", "Tillbaka till Vintergatan", "Observatör", "allt avlägsnar sig från observatören: det finns inget centrum (Hubbles lag, illustration)", "Vi", "färgen visar också avståndet: avstånden är beräknade från rödförskjutningen", "Rörelse mot bakgrunden (uppmätt)", "Galaxernas dragning (beräknad)"],
  nb: ["Rødforskyvningsfarger", "Vår bevegelse og trekkraft", "Rødforskyvning", "lysets ferd", "Vår bevegelse i forhold til bakgrunnsstrålingen · 370 km/s (målt, Planck)", "Galaksenes trekk (beregnet fra {n} galakser)", "retningene skiller seg med {a}°", "Se herfra", "Tilbake til Melkeveien", "Observatør", "alt fjerner seg fra observatøren: det finnes ikke noe sentrum (Hubbles lov, illustrasjon)", "Vi", "fargen viser også avstanden: avstandene er beregnet fra rødforskyvningen", "Bevegelse mot bakgrunnen (målt)", "Galaksenes trekk (beregnet)"],
  da: ["Rødforskydningsfarver", "Vores bevægelse og træk", "Rødforskydning", "lysets rejse", "Vores bevægelse i forhold til baggrundsstrålingen · 370 km/s (målt, Planck)", "Galaksernes træk (beregnet ud fra {n} galakser)", "retningerne afviger {a}°", "Se herfra", "Tilbage til Mælkevejen", "Observatør", "alt fjerner sig fra observatøren: der er intet centrum (Hubbles lov, illustration)", "Os", "farven viser også afstanden: afstandene er beregnet ud fra rødforskydningen", "Bevægelse mod baggrunden (målt)", "Galaksernes træk (beregnet)"],
  de: ["Rotverschiebungsfarben", "Unsere Bewegung und Anziehung", "Rotverschiebung", "Lichtlaufzeit", "Unsere Bewegung gegenüber der Hintergrundstrahlung · 370 km/s (gemessen, Planck)", "Anziehung der Galaxien (berechnet aus {n} Galaxien)", "die Richtungen weichen um {a}° ab", "Von hier aus sehen", "Zurück zur Milchstraße", "Beobachter", "alles entfernt sich vom Beobachter: es gibt kein Zentrum (Hubble-Gesetz, Illustration)", "Wir", "die Farbe zeigt auch die Entfernung: die Entfernungen sind aus der Rotverschiebung berechnet", "Bewegung zum Hintergrund (gemessen)", "Anziehung der Galaxien (berechnet)"],
  fr: ["Couleurs du décalage vers le rouge", "Notre mouvement et l'attraction", "Décalage vers le rouge", "trajet de la lumière", "Notre mouvement par rapport au fond diffus cosmologique · 370 km/s (mesuré, Planck)", "Attraction des galaxies (calculée à partir de {n} galaxies)", "les directions diffèrent de {a}°", "Voir d'ici", "Retour à la Voie lactée", "Observateur", "tout s'éloigne de l'observateur : il n'y a pas de centre (loi de Hubble, illustration)", "Nous", "la couleur indique aussi la distance : les distances sont calculées à partir du décalage vers le rouge", "Mouvement / fond cosmique (mesuré)", "Attraction des galaxies (calculée)"],
  es: ["Colores de corrimiento al rojo", "Nuestro movimiento y la atracción", "Corrimiento al rojo", "viaje de la luz", "Nuestro movimiento respecto al fondo cósmico · 370 km/s (medido, Planck)", "Atracción de las galaxias (calculada con {n} galaxias)", "las direcciones difieren {a}°", "Ver desde aquí", "Volver a la Vía Láctea", "Observador", "todo se aleja del observador: no hay centro (ley de Hubble, ilustración)", "Nosotros", "el color también es la distancia: las distancias se calculan a partir del corrimiento al rojo", "Movimiento / fondo cósmico (medido)", "Atracción de las galaxias (calculada)"],
  it: ["Colori dello spostamento verso il rosso", "Il nostro moto e l'attrazione", "Spostamento verso il rosso", "viaggio della luce", "Il nostro moto rispetto al fondo cosmico · 370 km/s (misurato, Planck)", "Attrazione delle galassie (calcolata da {n} galassie)", "le direzioni differiscono di {a}°", "Guarda da qui", "Torna alla Via Lattea", "Osservatore", "tutto si allontana dall'osservatore: non c'è un centro (legge di Hubble, illustrazione)", "Noi", "il colore indica anche la distanza: le distanze sono calcolate dallo spostamento verso il rosso", "Moto / fondo cosmico (misurato)", "Attrazione delle galassie (calcolata)"],
  nl: ["Roodverschuivingskleuren", "Onze beweging en aantrekking", "Roodverschuiving", "reis van het licht", "Onze beweging ten opzichte van de achtergrondstraling · 370 km/s (gemeten, Planck)", "Aantrekking van de sterrenstelsels (berekend uit {n} stelsels)", "de richtingen verschillen {a}°", "Bekijk van hieruit", "Terug naar de Melkweg", "Waarnemer", "alles verwijdert zich van de waarnemer: er is geen middelpunt (wet van Hubble, illustratie)", "Wij", "de kleur is ook de afstand: de afstanden zijn berekend uit de roodverschuiving", "Beweging t.o.v. achtergrond (gemeten)", "Aantrekking van stelsels (berekend)"],
  pt: ["Cores do desvio para o vermelho", "O nosso movimento e a atração", "Desvio para o vermelho", "viagem da luz", "O nosso movimento em relação à radiação cósmica de fundo · 370 km/s (medido, Planck)", "Atração das galáxias (calculada a partir de {n} galáxias)", "as direções diferem {a}°", "Ver daqui", "Voltar à Via Láctea", "Observador", "tudo se afasta do observador: não há centro (lei de Hubble, ilustração)", "Nós", "a cor também é a distância: as distâncias são calculadas a partir do desvio para o vermelho", "Movimento / fundo cósmico (medido)", "Atração das galáxias (calculada)"],
  pl: ["Kolory przesunięcia ku czerwieni", "Nasz ruch i przyciąganie", "Przesunięcie ku czerwieni", "podróż światła", "Nasz ruch względem promieniowania tła · 370 km/s (zmierzony, Planck)", "Przyciąganie galaktyk (obliczone z {n} galaktyk)", "kierunki różnią się o {a}°", "Zobacz stąd", "Powrót do Drogi Mlecznej", "Obserwator", "wszystko oddala się od obserwatora: nie ma środka (prawo Hubble'a, ilustracja)", "My", "kolor to także odległość: odległości obliczono z przesunięcia ku czerwieni", "Ruch względem tła (zmierzony)", "Przyciąganie galaktyk (obliczone)"],
  zh: ["红移着色", "我们的运动与引力", "红移", "光行时间", "我们相对宇宙背景辐射的运动 · 370 km/s（实测，普朗克）", "星系的引力（由 {n} 个星系计算）", "两个方向相差 {a}°", "从这里看", "返回银河系", "观察者", "一切都在远离观察者：宇宙没有中心（哈勃定律，示意）", "我们", "颜色也代表距离：距离由红移算出", "相对背景辐射的运动（实测）", "星系引力（计算）"],
  ja: ["赤方偏移の色分け", "私たちの運動と引力", "赤方偏移", "光の旅", "宇宙背景放射に対する私たちの運動 · 370 km/s（観測、プランク）", "銀河の引力（{n} 個の銀河から計算）", "方向の差 {a}°", "ここから見る", "天の川銀河に戻る", "観測者", "すべてが観測者から遠ざかる：宇宙に中心はない（ハッブルの法則、イラスト）", "私たち", "色は距離も表す：距離は赤方偏移から計算", "背景放射に対する運動（観測）", "銀河の引力（計算）"],
};
function rsRGB(cz) {
  if (cz <= 0) return RS_STOPS[0][1]; const L = RS_STOPS[RS_STOPS.length - 1]; if (cz >= L[0]) return L[1];
  const k = RS_STOPS.findIndex((s) => s[0] > cz), [a, A] = RS_STOPS[k - 1], [b, B] = RS_STOPS[k], w = (cz - a) / (b - a);
  return A.map((x, i) => Math.round(x + (B[i] - x) * w));
}
const RS_BINS = 14, RS_COLS = Array.from({ length: RS_BINS }, (_, i) => `rgb(${rsRGB(((i + 0.5) / RS_BINS) * RS_MAX).join(",")})`);

const RedshiftMixin = {
  rsT(i) { return (RS_T[this.lang] || RS_T.en)[i]; },
  /* galaxies split into colour bins by redshift as seen from the observer (us: measured; another galaxy: Hubble's law) */
  rsBins(cz) {
    const o = this.czObs?.v || null, key = o ? o.join() : "us";
    if (this.rsCache?.key === key && this.rsCache.gal === cz.gal) return this.rsCache.bins;
    const G = cz.gal, bins = Array.from({ length: RS_BINS }, () => []), kms = RS_H0 / (RS_MLY_PER_MPC * 1e6 * AU_LY); // km/s per AU of distance
    for (let i = 0; i < G.length; i += 3) {
      const d = o ? Math.hypot(G[i] - o[0], G[i + 1] - o[1], G[i + 2] - o[2]) : Math.hypot(G[i], G[i + 1], G[i + 2]);
      bins[Math.min(RS_BINS - 1, Math.floor(((d * kms) / RS_MAX) * RS_BINS))].push(i);
    }
    this.rsCache = { key, gal: cz.gal, bins };
    return bins;
  },
  drawRedshift(g, P, cz, a, on, dp) {
    if (a <= 0.02) return; const sz = 1.6 * dp; g.globalAlpha = a * (this.ga ?? 1);
    this.rsBins(cz).forEach((B, b) => { g.fillStyle = RS_COLS[b]; for (const i of B) { const q = P([cz.gal[i], cz.gal[i + 1], cz.gal[i + 2]]); if (on(q)) g.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz); } });
    g.globalAlpha = 1;
  },
  /* the pull of the galaxies on us: Σ r̂/r² (computed once), and the direction of our motion against the CMB */
  rsDipole(cz) {
    if (this.rsDip?.gal === cz.gal) return this.rsDip;
    const G = cz.gal, d = [0, 0, 0], r5 = 5e6 * AU_LY; let n = 0;
    for (let i = 0; i < G.length; i += 3) { const x = G[i], y = G[i + 1], z = G[i + 2], r = Math.hypot(x, y, z); if (r < r5) continue; const k = 1 / (r * r * r); d[0] += x * k; d[1] += y * k; d[2] += z * k; n++; }
    const e = ll2v(CMB_DIPOLE.dec, CMB_DIPOLE.ra), cmb = [e[0], e[1] * Math.cos(E2000) + e[2] * Math.sin(E2000), -e[1] * Math.sin(E2000) + e[2] * Math.cos(E2000)]; // equatorial → ecliptic
    const pull = norm(d), ang = Math.acos(clamp(dot(pull, cmb), -1, 1)) * DEG;
    return (this.rsDip = { gal: cz.gal, pull, cmb, ang, n });
  },
  drawArrow(g, a, b, col, dp, wd = 2) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 3) return; const ux = dx / l, uy = dy / l, h = Math.min(10 * dp, l * 0.35);
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = wd * dp; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] - ux * h * 0.6, b[1] - uy * h * 0.6); g.stroke();
    g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * h - uy * h * 0.45, b[1] - uy * h + ux * h * 0.45); g.lineTo(b[0] - ux * h + uy * h * 0.45, b[1] - uy * h - ux * h * 0.45); g.closePath(); g.fill();
  },
  drawDipole(g, P, cz, a, rmax, dp, lab) {
    if (a <= 0.02 || this.czObs) return; const D = this.rsDipole(cz), o = P([0, 0, 0]), len = rmax * 0.55;
    const m = P(scale(D.cmb, len)), p = P(scale(D.pull, len));
    g.globalAlpha = a; this.drawArrow(g, o, m, "#ff8a8a", dp, 2.2); this.drawArrow(g, o, p, "#7fd8ff", dp, 2.2); g.globalAlpha = 1;
    const below = p[1] > m[1]; // each label on its own side of the two tips
    lab(this.rsT(13), [m[0], m[1] + (below ? -12 : 15) * dp], { col: "#ffb0b0", size: 10.5, avoid: false });
    lab(this.rsT(14), [p[0], p[1] + (below ? 15 : -12) * dp], { col: "#a8e6ff", size: 10.5, avoid: false });
  },
  /* seen from another galaxy: every galaxy flies away from the observer, faster the farther it is */
  drawHubble(g, P, cz, a, dp, lab, on) {
    const O = this.czObs; if (!O || a <= 0.02) return;
    const G = cz.gal, o = O.v, step = 30; // every tenth galaxy gets an arrow
    g.globalAlpha = 0.75 * a; g.lineWidth = dp;
    for (let i = 0, k = 0; i < G.length; i += step, k++) {
      const v = [G[i], G[i + 1], G[i + 2]], rel = [v[0] - o[0], v[1] - o[1], v[2] - o[2]], q = P(v); if (!on(q, 20)) continue;
      const t = P([v[0] + rel[0] * 0.1, v[1] + rel[1] * 0.1, v[2] + rel[2] * 0.1]), d = len3(rel), cz1 = (d * RS_H0) / (RS_MLY_PER_MPC * 1e6 * AU_LY);
      const col = RS_COLS[Math.min(RS_BINS - 1, Math.floor((cz1 / RS_MAX) * RS_BINS))];
      g.strokeStyle = col; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(t[0], t[1]); g.stroke();
      g.fillStyle = col; g.fillRect(t[0] - 1.2 * dp, t[1] - 1.2 * dp, 2.4 * dp, 2.4 * dp);
    }
    g.globalAlpha = 1;
    const qo = P(o); // the Milky Way keeps its own "you are here" label
    g.strokeStyle = "#ffffff"; g.lineWidth = 1.6 * dp; g.beginPath(); g.arc(qo[0], qo[1], 9 * dp, 0, 7); g.stroke();
    lab(`👁 ${this.rsT(9)}`, [qo[0], qo[1] + 20 * dp], { col: "#ffffff", size: 11, weight: 600, avoid: false });
  },
  setObserver(cl) {
    if (!cl) { this.czObs = null; this.rsCache = null; this.lastInfo = 0; this.dirty = true; if (this.sel) this.renderDetail(); this.unfocus(); return; }
    this.czObs = { v: cl.v, n: cl.n, ref: cl }; this.rsCache = null; this.lastInfo = 0;
    const h = { kind: "ccl", ref: cl }; this.go(h, { z: 200 / (5e8 * AU_LY) }); // a view half a billion light years across around the observer
    if (this.sel) this.renderDetail(); this.dirty = true;
  },
  /* info rows at the galaxy scale */
  rsRows(rows, L) {
    const s = this.cfg.show; if (!(L > 12.2 && L < 15.6)) return;
    if (s.redshift || this.czObs) {
      const bar = `<span style="display:inline-block;width:70px;height:7px;border-radius:3px;vertical-align:middle;background:linear-gradient(90deg,${RS_STOPS.map(([c, x]) => `rgb(${x.join(",")}) ${((c / RS_MAX) * 100).toFixed(0)}%`).join(",")})"></span>`;
      rows.push(`${this.esc(this.rsT(2))} ${bar} 0…${this.num(RS_MAX)} km/s · z 0…${this.num(RS_MAX / RS_C, 2)} · ${this.esc(this.rsT(3))} 0…${this.czLight((RS_MAX / RS_H0) * RS_MLY_PER_MPC * 1e6 * AU_LY)}`);
      rows.push(`<i>${this.esc(this.czObs ? this.rsT(10) : this.rsT(12))}</i>`);
    }
    if (s.dipole && !this.czObs && chunkOk.deep) { const D = this.rsDipole(this.cosmos()); rows.push(`➤ <span style="color:#7fd8ff">${this.esc(this.rsT(5).replace("{n}", this.num(D.n)))}</span> · <span style="color:#ff9a9a">${this.esc(this.rsT(4))}</span> · ${this.esc(this.rsT(6).replace("{a}", this.num(D.ang, 0)))}`); }
  },
};
