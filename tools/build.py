#!/usr/bin/env python3
"""Concatenates src/ into dist/home-space-view.js (no npm, no bundler)."""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
version = re.search(r'"version":\s*"([^"]+)"', (root / "package.json").read_text()).group(1)
header = f"""/*!
 * Home Space View {version} — a live 3D Earth, Moon, Mars and solar system card for Home Assistant.
 * https://github.com/rvpietikainen/home-space-view  ·  MIT License (see LICENSE)
 *
 * Data is fetched by your browser from free public services; nothing about you is sent to them except the request.
 *   Earth imagery    NASA GIBS: Blue Marble NG, Black Marble (NASA Earth Observatory) · no copyright
 *   Moon imagery     NASA Moon Trek: LRO WAC mosaic (NASA/GSFC/Arizona State University) · no copyright
 *   Aurora, Kp       NOAA Space Weather Prediction Center · public domain
 *   Earthquakes      U.S. Geological Survey · public domain
 *   Orbital elements CelesTrak · free, cached 12 h per browser
 *   Launches         Launch Library 2 by The Space Devs · free API (trajectories are estimated by the card)
 *   Map data         Natural Earth · public domain (embedded)
 *   City names       Wikidata · CC0 (embedded)
 *   Mars imagery     NASA Mars Trek: Viking MDIM 2.1 colour mosaic (NASA/JPL/USGS) · no copyright
 *   Today's imagery  NASA GIBS: VIIRS NOAA-20 + NOAA-21 corrected reflectance (optional layer) · no copyright
 *   The Sun          NASA SDO AIA 193 latest image (shown on click), NOAA SWPC GOES X-ray flares · public domain
 *   Stars            Yale Bright Star Catalogue 5th ed. (NASA ADC V/50), IAU star names · public domain (embedded)
 *   Milky Way glow   Tycho-2 star counts (Høg et al. 2000, A&A 355, L27; ESA, via NASA HEASARC), derived map (embedded)
 *   Spacecraft       NASA/JPL Horizons, precomputed at build time (embedded) · U.S. Government work
 *   Small bodies     JPL Small-Body Database orbital elements (embedded) · public domain
 *   Galaxies         2MASS Redshift Survey (Huchra et al. 2012, ApJS 199, 26) and the redshift sources it lists; rounded
 *                    positions of 7,000 galaxies (embedded). 2MASS: UMass and IPAC/Caltech, funded by NASA and the NSF
 *   CMEs             NASA DONKI (CCMC) via api.nasa.gov · public domain
 *   Lunar and Martian names  IAU / USGS Gazetteer of Planetary Nomenclature · public domain
 * Computed here: Sun and Moon (Meeus; Astronomical Almanac), planets (JPL Keplerian elements, Standish),
 *   Mars time (Mars24, Allison & McEwen 2000), eclipses (Meeus ch. 54), meteor peaks (IMO solar longitudes),
 *   SGP4 (Vallado et al. 2006), CME drag-based model (Vršnak et al. 2013).
 */
const VERSION = "{version}";
"""
parts = ["i18n.js", "astro.js", "planets.js", "events.js", "ephem.js", "cosmos.js", "stars.js", "skyglow.js", "pluto.js", "cosmic.js", "bodies.js", "sgp4.js", "data.js", "services.js", "grib.js", "weather.js", "gl.js", "control.js", "constellations.js", "sky.js", "skycam.js", "rovers.js", "card.js"]
body = "\n".join((root / "src" / p).read_text() for p in parts)
out = root / "dist" / "home-space-view.js"
out.write_text("(() => {\n" + header + body + "\n})();\n")
print(out, out.stat().st_size, "bytes")
