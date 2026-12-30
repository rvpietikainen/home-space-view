#!/usr/bin/env python3
"""Builds src/cosmos.js: everything beyond the planets, for the zoom out to the edge of the observable universe.

  python3 tools/build_cosmos.py /path/to/2mrs_1175_done.dat src/cosmos.js

Inputs
  * 2MASS Redshift Survey catalog v2.4 (Huchra et al. 2012, ApJS 199, 26), from http://tdc-www.harvard.edu/2mrs/
    The catalog file itself is NOT redistributed (its terms ask for that). Only rounded 3D positions of a random
    subset are embedded, and only entries whose redshifts come from the six sources cited in SOURCES below.
    Distance = cz / H0 with H0 = 70 km/s/Mpc (Hubble's law), which is fine at these distances but ignores peculiar
    velocities, so nearby structures look stretched along the line of sight ("fingers of God").
  * JPL Small-Body Database API (https://ssd-api.jpl.nasa.gov/doc/sbdb.html): osculating orbital elements.
  * Star, Local Group and cluster positions below: published coordinates and distances (facts), written out here.
"""
import base64, json, math, random, struct, sys, time, urllib.parse, urllib.request

H0 = 70.0
REDSHIFT_SOURCES = {  # bibcode prefix -> reference
    "20112MRS": "Huchra et al. 2012, ApJS 199, 26 (2MASS Redshift Survey)",
    "20096dF.": "Jones et al. 2009, MNRAS 399, 683 (6dF Galaxy Survey)",
    "2011SDSS": "Aihara et al. 2011, ApJS 193, 29 (SDSS DR8)",
    "1999PASP": "Falco et al. 1999, PASP 111, 438 (Updated Zwicky Catalog)",
    "1991RC3.": "de Vaucouleurs et al. 1991, Third Reference Catalogue of Bright Galaxies",
    "1999ApJS": "Huchra et al. 1999, ApJS 121, 287 (CfA Redshift Survey)",
}
E = math.radians(23.4392911)

def ecl(ra, dec, d):
    a, b = math.radians(ra), math.radians(dec)
    x, y, z = d * math.cos(b) * math.cos(a), d * math.cos(b) * math.sin(a), d * math.sin(b)
    return [x, y * math.cos(E) + z * math.sin(E), -y * math.sin(E) + z * math.cos(E)]

# name (en, or {lang: name}), RA, Dec (deg, J2000), distance (light years), spectral class
STARS = [
    ("Proxima Centauri", 217.43, -62.68, 4.25, "M"), ("Alpha Centauri", 219.90, -60.83, 4.37, "G"),
    ({"en": "Barnard's Star", "fi": "Barnardin tähti", "sv": "Barnards stjärna", "de": "Barnards Pfeilstern"}, 269.45, 4.69, 5.96, "M"),
    ("Wolf 359", 164.12, 7.01, 7.86, "M"), ("Lalande 21185", 165.83, 35.97, 8.31, "M"), ("Sirius", 101.29, -16.72, 8.60, "A"),
    ("Luyten 726-8", 24.76, -17.95, 8.73, "M"), ("Ross 154", 282.46, -23.84, 9.70, "M"), ("Ross 248", 355.48, 44.18, 10.3, "M"),
    ("Epsilon Eridani", 53.23, -9.46, 10.5, "K"), ("Lacaille 9352", 346.47, -35.85, 10.7, "M"), ("Ross 128", 176.94, 0.80, 11.0, "M"),
    ("61 Cygni", 316.72, 38.75, 11.4, "K"), ({"en": "Procyon", "fi": "Prokyon", "pl": "Procjon"}, 114.83, 5.22, 11.5, "F"),
    ("Struve 2398", 280.69, 59.63, 11.5, "M"), ("Groombridge 34", 4.60, 44.02, 11.6, "M"), ("Tau Ceti", 26.02, -15.94, 11.9, "G"),
    ("Epsilon Indi", 330.84, -56.79, 11.9, "K"), ({"en": "Luyten's Star", "fi": "Luytenin tähti", "sv": "Luytens stjärna"}, 111.85, 5.23, 12.3, "M"),
    ({"en": "Kapteyn's Star", "fi": "Kapteynin tähti", "sv": "Kapteyns stjärna"}, 77.92, -45.02, 12.8, "M"), ("Kruger 60", 336.99, 57.70, 13.1, "M"),
    ("Wolf 1061", 247.58, -12.66, 14.1, "M"), ("Altair", 297.70, 8.87, 16.7, "A"), ("Vega", 279.23, 38.78, 25.0, "A"),
    ("Fomalhaut", 344.41, -29.62, 25.1, "A"), ("Pollux", 116.33, 28.03, 33.8, "K"), ({"en": "Arcturus", "fi": "Arkturus", "de": "Arktur"}, 213.92, 19.18, 36.7, "K"),
    ("Capella", 79.17, 46.00, 42.9, "G"), ("TRAPPIST-1", 346.62, -5.04, 40.7, "M"),
]
# Local Group: name, RA, Dec, distance (million light years), diameter (thousand light years)
LOCAL = [
    ({"en": "Large Magellanic Cloud", "fi": "Iso Magellanin pilvi", "sv": "Stora magellanska molnet", "de": "Große Magellansche Wolke"}, 79.98, -68.91, 0.163, 32),
    ({"en": "Small Magellanic Cloud", "fi": "Pieni Magellanin pilvi", "sv": "Lilla magellanska molnet", "de": "Kleine Magellansche Wolke"}, 13.22, -72.80, 0.20, 19),
    ({"en": "Andromeda Galaxy", "fi": "Andromedan galaksi", "sv": "Andromedagalaxen", "de": "Andromedagalaxie"}, 10.69, 41.27, 2.5, 152),
    ({"en": "Triangulum Galaxy", "fi": "Kolmion galaksi", "sv": "Triangelgalaxen", "de": "Dreiecksgalaxie"}, 23.46, 30.66, 2.73, 60),
    ("M32", 10.67, 40.87, 2.65, 7), ("M110", 10.09, 41.69, 2.7, 17), ("NGC 6822", 296.24, -14.80, 1.6, 7), ("IC 10", 5.07, 59.30, 2.5, 6),
    ("IC 1613", 16.20, 2.12, 2.4, 10), ("NGC 185", 9.74, 48.34, 2.0, 8), ("NGC 147", 8.30, 48.51, 2.5, 9), ("WLM", 0.49, -15.46, 3.0, 8),
    ("Leo I", 152.12, 12.31, 0.82, 2), ("Leo II", 168.37, 22.15, 0.69, 1), ("Fornax Dwarf", 40.00, -34.45, 0.46, 4), ("Sculptor Dwarf", 15.04, -33.71, 0.29, 2),
    ({"en": "Sagittarius Dwarf", "fi": "Jousimiehen kääpiögalaksi", "sv": "Skyttens dvärggalax", "de": "Sagittarius-Zwerggalaxie"}, 283.82, -30.58, 0.07, 10),
    ("Draco Dwarf", 260.04, 57.91, 0.26, 1), ("Ursa Minor Dwarf", 227.26, 67.22, 0.22, 1), ("Sextans Dwarf", 153.26, -1.62, 0.29, 2), ("Carina Dwarf", 100.39, -50.96, 0.33, 1),
    ("Pegasus Dwarf", 352.15, 14.74, 3.0, 5), ("Leo A", 149.86, 30.75, 2.6, 4), ("Aquarius Dwarf", 311.72, -12.85, 3.1, 2), ("Phoenix Dwarf", 27.78, -44.44, 1.4, 2),
    ("Tucana Dwarf", 340.46, -64.42, 2.9, 2), ("Cetus Dwarf", 6.55, -11.04, 2.5, 3),
]
CLUSTERS = [  # name, RA, Dec, distance (million light years)
    ({"en": "Virgo Cluster", "fi": "Neitsyen joukko", "sv": "Virgohopen", "de": "Virgo-Haufen"}, 187.70, 12.33, 54),
    ({"en": "Fornax Cluster", "fi": "Fornaxin joukko", "sv": "Fornaxhopen", "de": "Fornax-Haufen"}, 54.68, -35.46, 62),
    ({"en": "Hydra Cluster", "fi": "Hydran joukko", "sv": "Hydrahopen", "de": "Hydra-Haufen"}, 159.21, -27.51, 176),
    ({"en": "Centaurus Cluster", "fi": "Kentaurin joukko", "sv": "Kentaurhopen", "de": "Zentaurus-Haufen"}, 192.19, -41.30, 160),
    ({"en": "Perseus Cluster", "fi": "Perseuksen joukko", "sv": "Perseushopen", "de": "Perseus-Haufen"}, 49.94, 41.50, 250),
    ({"en": "Coma Cluster", "fi": "Coman joukko", "sv": "Comahopen", "de": "Coma-Haufen"}, 194.95, 27.99, 322),
    ({"en": "Great Attractor", "fi": "Suuri attraktori", "sv": "Den stora attraktorn", "de": "Großer Attraktor"}, 243.59, -60.89, 227),
    ({"en": "Shapley Supercluster", "fi": "Shapleyn superjoukko", "sv": "Shapleys superhop", "de": "Shapley-Superhaufen"}, 201.98, -31.49, 650),
]
SMALL = [  # SBDB designation, kind: 0 asteroid, 1 comet, 2 dwarf planet
    ("1", 2), ("4", 0), ("2", 0), ("10", 0), ("433", 0), ("99942", 0), ("101955", 0), ("3200", 0),
    ("136199", 2), ("136108", 2), ("136472", 2), ("90377", 0), ("225088", 0), ("50000", 0), ("90482", 0),
    ("1P", 1), ("2P", 1), ("67P", 1), ("109P", 1), ("55P", 1), ("12P", 1),
]

def sbdb(sstr):
    url = "https://ssd-api.jpl.nasa.gov/sbdb.api?full-prec=true&sstr=" + urllib.parse.quote(sstr)
    d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "home-space-view-build/0.4"}), timeout=60))
    el = {e["name"]: float(e["value"]) for e in d["orbit"]["elements"] if e["value"] is not None}
    name = d["object"]["fullname"].strip()
    return name, [round(el["a"], 6), round(el["e"], 7), round(el["i"], 5), round(el["om"], 5), round(el["w"], 5), round(el["ma"], 5), float(d["orbit"]["epoch"]), round(el["n"], 9)]

def main(cat, out):
    import urllib.parse  # noqa: F401  (used by sbdb)
    rows = [l.split() for l in open(cat) if not l.startswith("#")]
    keep = [r for r in rows if r[27][:8] in REDSHIFT_SOURCES and 600 <= int(r[24]) <= 30000]
    random.seed(2012); random.shuffle(keep); keep = keep[:7000]
    pts = []
    for r in keep:
        d = int(r[24]) / H0 * 3.26156  # Mpc -> million light years
        pts += [round(v) for v in ecl(float(r[1]), float(r[2]), d)]
    gal = base64.b64encode(struct.pack(f"<{len(pts)}h", *pts)).decode()
    small = []
    for sstr, kind in SMALL:
        name, el = sbdb(sstr); time.sleep(0.4)
        name = name.split(" (")[0] if kind != 1 else name
        small.append([name, kind] + el); print(name, el, file=sys.stderr)
    stars = [[n, *[round(v, 3) for v in ecl(ra, de, d)], d, sp] for n, ra, de, d, sp in STARS]
    local = [[n, *[round(v, 4) for v in ecl(ra, de, d)], d, s] for n, ra, de, d, s in LOCAL]
    clusters = [[n, *[round(v, 1) for v in ecl(ra, de, d)], d] for n, ra, de, d in CLUSTERS]
    js = ("/* Generated by tools/build_cosmos.py. Galaxy positions: derived from the 2MASS Redshift Survey (see SOURCES); "
          "small bodies: JPL Small-Body Database; stars, Local Group, clusters: published coordinates. Do not edit. */\n"
          f"const COSMOS_STARS = {json.dumps(stars, ensure_ascii=False, separators=(',', ':'))}; // name, x, y, z (ly, ecliptic J2000), ly, class\n"
          f"const COSMOS_LOCAL = {json.dumps(local, ensure_ascii=False, separators=(',', ':'))}; // name, x, y, z (Mly), Mly, size kly\n"
          f"const COSMOS_CLUSTERS = {json.dumps(clusters, ensure_ascii=False, separators=(',', ':'))}; // name, x, y, z (Mly), Mly\n"
          f"const COSMOS_GAL = \"{gal}\"; // int16 x, y, z in million light years, {len(keep)} galaxies\n"
          f"const SMALL_BODIES = {json.dumps(small, ensure_ascii=False, separators=(',', ':'))}; // name, kind, a, e, i, Ω, ω, M, epoch JD, n °/d\n"
          f"const REDSHIFT_REFS = {json.dumps(list(REDSHIFT_SOURCES.values()))};\n")
    open(out, "w").write(js)
    print(len(keep), "galaxies,", len(js), "bytes", file=sys.stderr)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
