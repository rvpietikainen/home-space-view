#!/usr/bin/env python3
"""Builds src/tz.js (time zones for the "new day" layer) from Natural Earth ne_10m_time_zones (public domain).

The zones are nominal (standard-time) offsets. A zone whose places keep summer time is flagged with its hemisphere, so the
card can add the hour in that hemisphere's summer; where only some of a zone's places keep it, the whole zone moves
(Queensland with New South Wales, for one).
Stream (Int16 little-endian): per zone [rings, offset in quarter hours, summer time (0 none, 1 north, -1 south)],
then per ring [count, lon*100, lat*100, ...], outer rings only, all turning the same way.

Usage: build_tz.py ne_10m_time_zones.geojson src/tz.js"""
import json, struct, sys, base64, math, re
sys.path.insert(0, __file__.rsplit("/", 1)[0])
src, out_path = sys.argv[1], sys.argv[2]

def simplify(pts, tol):
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-12; best, idx = 0, -1
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L if L > 1e-9 else math.hypot(pts[i][0] - ax, pts[i][1] - ay)
            if d > best: best, idx = d, i
        if best > tol: keep[idx] = True; stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]

def area(r): return sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1)) / 2

out, nz, npts, names = [], 0, 0, []

def short(pl):  # "Russia (Novosibirsk Oblast), Mongolia (western part)" -> "Russia, Mongolia"; oceans, Antarctica and stations get none
    seen = []
    for x in re.sub(r"\([^)]*\)", "", pl or "").split(","):
        x = " ".join(x.split())
        if x and x not in seen and not any(k in x for k in ("Antarctica", "Ocean", "Station", "Base")): seen.append(x)
    return ", ".join(seen[:2])

for f in json.load(open(src))["features"]:
    p, g = f["properties"], f["geometry"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    rings = []
    for poly in polys:
        r = [(x, y) for x, y in poly[0]]
        if len(r) > 3 and r[0] != r[-1]: r.append(r[0])
        s = simplify(r, 0.06)
        if len(s) < 4 or abs(area(s)) < 0.05: continue
        if area(s) < 0: s = s[::-1]
        rings.append(s[:-1])
    if not rings: continue
    dp = p.get("dst_places") or ""  # Natural Earth's notes are from 2012: Iran, Samoa and the Falklands have dropped summer time since
    st = 0 if not dp or any(k in dp for k in ("Iran", "Samoa", "Polynesia", "Halley", "Falkland", "Palmer")) else -1 if any(k in dp for k in ("New South Wales", "South Australia", "Lord Howe", "New Zealand", "Chatham", "McMurdo")) else 1
    out += [len(rings), round(p["zone"] * 4), st]; nz += 1; names.append(short(p.get("places")).replace("|", " "))
    for r in rings:
        out.append(len(r)); npts += len(r)
        for x, y in r: out += [round(x * 100), round(y * 100)]
data = base64.b64encode(struct.pack(f"<{len(out)}h", *out)).decode()
open(out_path, "w").write(f"""/* Time zones: Natural Earth 1:10m time zones (public domain), simplified by tools/build_tz.py. {nz} zones, {npts} points. */
const TZ_ZONES = "{data}";
const TZ_NAMES = {json.dumps("|".join(names), ensure_ascii=False)};
""")
print(nz, "zones", npts, "points", len(data), "bytes")
