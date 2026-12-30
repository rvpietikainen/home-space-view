/* ------------------------------------------------------------- GRIB2
 * Just enough GRIB edition 2 to read NOAA GFS fields: grid template 3.0 (regular latitude/longitude), data
 * representation 5.0 (simple packing) and 5.3 (complex packing with spatial differencing), no bitmap.
 * Written from the WMO Manual on Codes (FM 92 GRIB edition 2) and NCEP's g2clib unpacking (comunpack.c). */
function gribDecode(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (dv.getUint32(0) !== 0x47524942 || u8[7] !== 2) throw new Error("not GRIB2");
  const sm16 = (o) => { const v = dv.getUint16(o); return v & 0x8000 ? -(v & 0x7fff) : v; }; // sign and magnitude
  const smN = (o, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + u8[o + i]; const top = 2 ** (8 * n - 1); return v >= top ? -(v - top) : v; };
  let p = 16, grid = null, drs = null, data = null;
  while (p < u8.length - 4) {
    if (dv.getUint32(p) === 0x37373737) break; // "7777"
    const len = dv.getUint32(p), sec = u8[p + 4];
    if (sec === 3) {
      const tpl = dv.getUint16(p + 12); if (tpl !== 0) throw new Error("grid template " + tpl);
      grid = { ni: dv.getUint32(p + 30), nj: dv.getUint32(p + 34), la1: dv.getInt32(p + 46) / 1e6, lo1: dv.getInt32(p + 50) / 1e6, la2: dv.getInt32(p + 55) / 1e6, lo2: dv.getInt32(p + 59) / 1e6, scan: u8[p + 71] };
      if (dv.getUint32(p + 46) & 0x80000000) grid.la1 = -(dv.getUint32(p + 46) & 0x7fffffff) / 1e6; // GRIB2 uses sign and magnitude here too
      if (dv.getUint32(p + 55) & 0x80000000) grid.la2 = -(dv.getUint32(p + 55) & 0x7fffffff) / 1e6;
    } else if (sec === 5) {
      const n = dv.getUint32(p + 5), tpl = dv.getUint16(p + 9);
      drs = { n, tpl, R: dv.getFloat32(p + 11), E: sm16(p + 15), D: sm16(p + 17), nbits: u8[p + 19] };
      if (tpl === 3) Object.assign(drs, {
        miss: u8[p + 22], ng: dv.getUint32(p + 31), wref: u8[p + 35], wbits: u8[p + 36], lref: dv.getUint32(p + 37), linc: u8[p + 41],
        llast: dv.getUint32(p + 42), lbits: u8[p + 46], order: u8[p + 47], ndes: u8[p + 48],
      });
      else if (tpl !== 0) throw new Error("data template " + tpl);
    } else if (sec === 6) { if (u8[p + 5] !== 255) throw new Error("bitmaps are not supported"); }
    else if (sec === 7) data = { off: p + 5, end: p + len };
    p += len;
  }
  if (!grid || !drs || !data) throw new Error("incomplete message");
  // bit reader
  let bit = data.off * 8;
  const read = (w) => { let v = 0; for (let i = 0; i < w; i++) { v = v * 2 + ((u8[bit >> 3] >> (7 - (bit & 7))) & 1); bit++; } return v; };
  const align = () => { bit = Math.ceil(bit / 8) * 8; };
  const n = drs.n, X = new Float64Array(n);
  if (drs.tpl === 0) { if (drs.nbits) for (let i = 0; i < n; i++) X[i] = read(drs.nbits); }
  else {
    if (drs.miss !== 0) throw new Error("missing-value management is not supported");
    let ival1 = 0, ival2 = 0, minsd = 0;
    if (drs.order > 0) {
      const o = bit >> 3, w = drs.ndes;
      ival1 = smN(o, w); if (drs.order === 2) ival2 = smN(o + w, w); minsd = smN(o + w * drs.order, w);
      bit += 8 * w * (drs.order + 1);
    }
    const ng = drs.ng, ref = new Float64Array(ng), wid = new Uint8Array(ng), len = new Uint32Array(ng);
    for (let g = 0; g < ng; g++) ref[g] = drs.nbits ? read(drs.nbits) : 0; align();
    for (let g = 0; g < ng; g++) wid[g] = drs.wref + (drs.wbits ? read(drs.wbits) : 0); align();
    for (let g = 0; g < ng; g++) len[g] = drs.lref + (drs.lbits ? read(drs.lbits) : 0) * drs.linc; align();
    len[ng - 1] = drs.llast;
    let k = 0;
    for (let g = 0; g < ng; g++) { const w = wid[g], r = ref[g]; for (let i = 0; i < len[g] && k < n; i++) X[k++] = r + (w ? read(w) : 0); }
    if (drs.order === 1) { X[0] = ival1; for (let i = 1; i < n; i++) X[i] = X[i] + minsd + X[i - 1]; }
    else if (drs.order === 2) { X[0] = ival1; X[1] = ival2; for (let i = 2; i < n; i++) X[i] = X[i] + minsd + 2 * X[i - 1] - X[i - 2]; }
  }
  const out = new Float32Array(n), e2 = 2 ** drs.E, d10 = 10 ** drs.D;
  for (let i = 0; i < n; i++) out[i] = (drs.R + X[i] * e2) / d10;
  return { ...grid, values: out };
}
/* the newest GFS run on the AWS open data bucket that has the forecast hour nearest to now; fields by their .idx names */
async function loadGFS(names) {
  const B = "https://noaa-gfs-bdp-pds.s3.amazonaws.com", now = Date.now();
  for (let back = 4; back <= 22; back += 6) {
    const run = new Date(now - back * 36e5); run.setUTCMinutes(0, 0, 0); run.setUTCHours(Math.floor(run.getUTCHours() / 6) * 6);
    const ymd = run.toISOString().slice(0, 10).replace(/-/g, ""), hh = String(run.getUTCHours()).padStart(2, "0");
    const fh = Math.max(0, Math.min(120, Math.round((now - run.getTime()) / 108e5) * 3)), f = String(fh).padStart(3, "0");
    const url = `${B}/gfs.${ymd}/${hh}/atmos/gfs.t${hh}z.pgrb2.1p00.f${f}`;
    let idx; try { const r = await fetch(url + ".idx"); if (!r.ok) continue; idx = (await r.text()).split("\n"); } catch (e) { continue; }
    const out = { run: run.getTime(), valid: run.getTime() + fh * 36e5 };
    for (const [key, name] of Object.entries(names)) {
      const i = idx.findIndex((l) => l.includes(`:${name}:`)); if (i < 0) throw new Error("no " + name);
      const a = +idx[i].split(":")[1], b = idx[i + 1] ? +idx[i + 1].split(":")[1] - 1 : "";
      const r = await fetch(url, { headers: { Range: `bytes=${a}-${b}` } }); if (!r.ok) throw new Error(r.status + " " + name);
      out[key] = gribDecode(await r.arrayBuffer());
    }
    return out;
  }
  throw new Error("no GFS run found");
}
