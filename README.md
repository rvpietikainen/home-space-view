# Home Space View

A live 3D Earth, Moon, Mars and solar system for your Home Assistant dashboard, centred on your home.

<img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/earth.jpg" alt="The Earth with today’s clouds, city lights on the night side, satellites, a launch and aurora">

**[Try the live demo in your browser →](https://enneforge.com/space/)** (the same card, without Home Assistant)

## Getting started

### 1. What you need

- Home Assistant 2024.1 or newer, with your home's location set (*Settings → System → General*); the card centres on it.
- A browser with WebGL2: any current Chrome, Edge, Firefox or Safari, also on phones and tablets. Old wall tablets may be too slow for the full style (see [If something does not work](#if-something-does-not-work)).
- Internet access from the browser. The card fetches its data itself from free public services (NASA, NOAA, USGS, CelesTrak and others); no account or API key is needed. Nothing about you is sent to them except the requests themselves.

### 2. Install the card

Home Space View is in the default list of the Marketplace (HACS), so there is nothing to add first:

1. In Home Assistant go to *Settings → Marketplace* and search for **Home Space View**.
2. Open it and install it.
3. Reload the browser page (on a phone: close and reopen the app) so the new card is loaded.

The Marketplace adds the card to your dashboard resources by itself. If your dashboards are in YAML mode, the install dialog shows the resource to add.

On Home Assistant 2026.10 or older, install HACS and search for **Home Space View** there (type **Dashboard**) → *Download*.

**By hand**

1. Copy every file in `dist/` (`home-space-view.js` and the `hsv-*.js` data files beside it) to one folder, for example `/config/www/home-space-view/`. The data files must stay next to the main file.
2. *Settings → Dashboards → ⋮ → Resources → Add resource*: URL `/local/home-space-view/home-space-view.js`, type **JavaScript module**.
3. Reload the browser page.

### 3. Add it to a dashboard

1. Open a dashboard, choose ✏️ *Edit* → *Add card*, and search for **Home Space View**.
2. The preview shows the Earth centred on your home. The visual editor has every option; the defaults are a good start. *Save*.

Or in YAML:

```yaml
type: custom:home-space-view
```

The card likes room. It fills the cell in a *sections* view and the whole screen in a *panel* view; elsewhere it is 480 px high, or set `height`, e.g. `height: 700px`. A view of its own in panel mode makes a good wall display.

### 4. Find your way around

| Do this | What happens |
|---|---|
| Drag | Turn the globe, the sky or the solar system |
| Pinch, or scroll the mouse wheel | Zoom; on the Earth you can zoom from the whole planet to your neighbourhood, in the solar system out to the edge of the observable universe |
| Tap something | Details: a satellite's orbit and next passes, a launch, an earthquake, a planet, a star |
| Double-tap | On the Earth: back home. In the solar system: fly to the planet or star you tapped. In the sky: turn to look at it |
| Tap the Moon | Fly to a 3D Moon |

The buttons in the top right corner:

| Button | |
|---|---|
| ⊕ ✧ ☾ ♂ ☉ | Switch between the Earth, the sky seen from your home, the Moon, Mars and the solar system |
| 🔍 | Search: planets, moons, stars, satellites, cities, galaxies, comets and asteroids; the card flies to what you pick |
| 📅 | Sky events: eclipses as seen from home, meteor showers, launches, the next ISS pass and more |
| ☰ | Layers and styles for the current view; your choices are remembered in that browser |
| ⓘ | Where every piece of data comes from, and its licence |

If nobody touches the card for a minute it glides back to where it started (`idle_return`).

<img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/phone.jpg" alt="The card on a phone: the Earth, and the list of sky events with an eclipse drawn as seen from home" width="600">


### 5. Optional: the companion integration

The card works on its own. The [Home Space View integration](https://github.com/rvpietikainen/home-space-view-integration) adds what the card cannot do in a browser:

- sensors and events for automations: aurora chance, Kp, solar flares, earthquakes near you, the ISS overhead, close approaches of asteroids, new interstellar objects;
- a calendar of sky events (eclipses, meteor showers, launches, ISS passes) that works in any calendar card;
- an action, `home_space_view.show`, that turns every card to a place or an object.

Install it the same way: search for **Home Space View** in *Settings → Marketplace* (or HACS) and pick the one of type **Integration**, install it, restart Home Assistant, then *Settings → Devices & services → Add integration → Home Space View*. The card picks up the integration's space weather by itself; to let automations steer a card, also set `control_entity: sensor.home_space_view_command` on it (step 6).

### 6. Optional: let automations steer the card

With the integration installed, tell the card to listen:

```yaml
type: custom:home-space-view
control_entity: sensor.home_space_view_command
```

Then one action in any automation turns every such card, for example to the north when aurora is likely, or to Mars:

```yaml
action: home_space_view.show
data:
  view: earth
  latitude: 70
  longitude: 25
  zoom: 3
```

```yaml
action: home_space_view.show
data:
  view: mars
```

More examples, and a way to do it without the integration, are in [Control from Home Assistant](#control-from-home-assistant).

### 7. Optional: a live all-sky camera

If an all-sky camera near you publishes its latest image, or you have one of your own, the sky view can show the real sky under
the computed stars. Add it with `sky_cameras` and press 📷 in the sky view; [Live all-sky cameras](#live-all-sky-cameras) tells how.

### If something does not work

| Problem | Try this |
|---|---|
| "Custom element doesn't exist: home-space-view" | The resource is missing or the browser has an old copy: check *Settings → Dashboards → Resources*, then reload the page (on a phone, close the app completely) |
| The card stays black | The browser lacks WebGL2 or it is turned off (some kiosk browsers). Try another browser |
| Slow or jerky on an old tablet | `preset: minimal`, `texture_size: 2048`, `max_fps: 15` |
| No satellites for a while | CelesTrak limits how often one address may ask; the card keeps a copy for 12 hours. With many screens in the house, set `satellite_source` to your own cache |
| No coronal mass ejections | NASA's shared `DEMO_KEY` has run out for your address: get a free key at [api.nasa.gov](https://api.nasa.gov) and set `nasa_api_key` (or install the integration, which then fetches them for the card) |

## Features

- **Earth** in real sunlight, with the day/night line and city lights on the night side (NASA imagery)
- **Zoom in** for coastlines, lakes, borders, country names and cities, plus sharper regional imagery loaded for the area you are looking at
- **Today's clouds** (optional layer): the latest VIIRS true-colour images from NASA (NOAA-20 and NOAA-21, gaps filled from the day before) laid over the map, sharp also when zoomed in
- **Satellites** from CelesTrak, propagated in the browser with SGP4. Tap one to see its orbit, ground track and its next visible passes over your home
- **ISS:** position, ground track and the next time you can see it from your home (sunlit station, dark sky, above 10°)
- **Rocket launches** from Launch Library 2: pads, countdowns and an **estimated** ascent path. A launch in progress is animated with its T+ time, and webcast links appear when available
- **The Moon:** tap it in the sky, or use the ☾ button, for a 3D Moon with the real phase and libration, maria and craters, Apollo, Luna, Chang'e, Chandrayaan-3, SLIM and other landing sites, moonrise and moonset, distance and upcoming phases
- **Mars:** the side that faces Earth right now, with its real phase, IAU feature names, every landing site from Mars 3 to Perseverance and Zhurong, the season (Lₛ) and the local solar time at Perseverance and Curiosity (Mars24 algorithm), distance, light time, when Mars is in your night sky and the next opposition
- **Solar system:** planets in their true directions on a log distance scale, so Mercury and Voyager 1 fit on one screen. 14 spacecraft from NASA/JPL Horizons (Voyager 1 and 2, Pioneer 10 and 11, New Horizons, Parker Solar Probe, Solar Orbiter, BepiColombo, Juno, Europa Clipper, Juice, Lucy, Psyche, Hera) with their recent paths. Tap a planet or a probe for distances and light time, tap the Sun for the latest NASA SDO image and today's solar flares. Also the asteroid belt with its Kirkwood gaps, Jupiter's Trojans, the Kuiper belt, 21 comets, dwarf planets and asteroids on their JPL orbits, and the heliosphere
- **Zoom out to the edge of the observable universe:** keep zooming out of the solar system, or press ▶ for the journey (one power of ten every 2.5 seconds): heliosphere, Oort cloud, the 29 nearest stars in their real places, the Milky Way seen from above with a "you are here" marker, the Local Group, 7,000 real galaxies from the 2MASS Redshift Survey and the big clusters, and finally the edge of the observable universe 46.5 billion light years away. The info panel shows the view's width and how long light takes to cross it
- **Space weather:** X-ray flares from the GOES satellites (light fronts spreading at the speed of light in the solar system view; the Sun glows brighter and the sunlight on Earth strengthens during an M- or X-class flare, with the radio blackout level), coronal mass ejections from NASA DONKI drawn as see-through cones in their measured direction, each with a jet of fire that bursts, snakes and fades, and the WSA-Enlil forecast of when one reaches Earth: the front is timed to that arrival, a direct hit is red, a glancing blow orange, and a countdown and a glow round the Earth mark the arrival. CMEs on their way also show in the Earth view as thin glinting streaks from the Sun's side. The *CME info* layer hides the cones, the flare fronts and their labels, leaving only the jets
- **New day** (optional layer, ☰ in the Earth view): the zones already in the newest date are tinted, and a line sweeps across the zone midnight reaches next, from its east edge to its west edge, with the minutes left, a count of the last 60 seconds and a flash when it gets there. On 31 December it counts down to the new year zone by zone, and at home to your own midnight
- **Sunlight:** soft light streaming from the Sun's direction onto the day side; the Sun itself in the sky, or a glow on the screen edge on its side
- **Sky events** (📅): eclipses as seen from your home (how much of the Sun is covered and when, with a small picture of the greatest phase, the zenith up), a switch to list only what is visible at home, meteor shower peaks with moonlight, equinoxes and solstices, moon phases, oppositions, launches and the next ISS pass
- **Layers menu** (☰) in the card to turn layers on and off without editing the dashboard, with its own layers in each view (Earth, Moon, Mars, solar system); the choice is remembered per browser
- **Aurora** forecast (NOAA OVATION) drawn on the globe, the Kp index and the chance of aurora at your home
- **Earthquakes** from the last 24 hours (USGS). The newest pulse; tap one for details
- Your **household** (`person.*` with GPS) shown wherever they are
- Sunrise, sunset and day length, including midnight sun and polar night
- **The sky from your home** (✧): stars, planets, the Moon, satellites and the ISS where you would see them from the ground, with constellations and a red night mode. Add a **live all-sky camera** (📷) and its real image lies under the computed sky
- **Real stars** in every view: all 9,096 naked-eye stars of the Yale Bright Star Catalogue and the glow of the Milky Way from 2.5 million Tycho-2 stars, in their true places, turned to match Earth's rotation, the ecliptic, or the Moon's and Mars's own rotation
- A **scale bar** with the info panel in the Earth, Moon, Mars and body views (true at the middle of the globe)
- Drag to rotate, pinch or scroll to zoom, double-tap to return home, tap things for details
- **14 languages:** English, Finnish, Swedish, Norwegian, Danish, German, French, Spanish, Italian, Dutch, Portuguese, Polish, Chinese and Japanese. Country and city names follow the language

It is one JavaScript file with no dependencies, and it needs WebGL2.

## Gallery

All pictures are screenshots of the card, centred on Helsinki.

Like them? [Eight 4K desktop wallpapers rendered with the card](https://ko-fi.com/s/dd2ac436a7) are on Ko-fi, pay what you want (from €3).

| | |
|---|---|
| <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/japan.jpg" alt="Japan zoomed in, with today’s satellite clouds and city names"> | <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/weather.jpg" alt="Temperature and wind over Europe, with the colour key"> |
| Zoomed in: today’s clouds, cities and country names | Temperature and wind (NOAA GFS) |
| <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/sky.jpg" alt="The sky from home at night: Jupiter and Mars in Leo"> | <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/moon.jpg" alt="The Moon with its real phase and the Apollo landing sites"> |
| The sky from home, with constellations | The Moon: real phase, maria, landing sites |
| <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/mars.jpg" alt="Mars as seen from Earth now, with Perseverance and Curiosity"> | <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/solar.jpg" alt="The solar system on a log scale, with spacecraft"> |
| Mars: the side facing Earth now, the rovers’ local time | The solar system with 14 spacecraft |
| <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/milkyway.jpg" alt="The Milky Way seen from above, with our place in it"> | <img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/clusters.jpg" alt="7,000 galaxies from 2MRS, our motion and the cone of the pull"> |
| The Milky Way from above (illustration) | 7,000 real galaxies, our motion and where the pull comes from |

## Configuration

```yaml
type: custom:home-space-view
```

That is enough: the view centres on the location set in Home Assistant. Everything can also be set in the visual editor.

| Option | Default | Description |
|---|---|---|
| `latitude`, `longitude` | Home Assistant location | Centre of the view and the home marker |
| `height` | `480px`; fills the cell in sections views and the screen in panel views | Card height, e.g. `600px` |
| `zoom` | `1` | Starting zoom (0.6–14) |
| `scene` | `earth` | Start view: `earth`, `sky`, `moon`, `mars` or `solar` |
| `language` | Home Assistant language | e.g. `fi`, `sv`, `de` |
| `entities` | all `person.*` | People or trackers to show (need `latitude`/`longitude`) |
| `satellites` | `[stations, visual]` | CelesTrak groups, e.g. `starlink`, `gps-ops`, `galileo`, `weather`, `geo`, `science`, `amateur` |
| `launches` | `10` | Upcoming launches to fetch (0 = off) |
| `pass_min_elevation` | `10` | Lowest elevation counted as a visible pass (°) |
| `events_home_only` | `false` | Leave out of the events list what cannot be seen from home (the list's own ⌂ switch overrides it per browser) |
| `min_magnitude` | `2.5` | Smallest earthquake shown |
| `texture_size` | `4096`, `2048` on phones and small screens | Global Earth image width; set `2048` for slow devices |
| `max_fps` | `30` | Frame rate while you interact (idle: 4 fps; 10 fps during a launch or with satellites in the sky view, 24 fps with the wind layer) |
| `idle_return` | `60` | Seconds before returning to the start view (0 = never) |
| `spin` | `0` | Slow rotation in °/s when idle |
| `transition_speed` | `1` | Speed of flights and transitions (0.25–8) |
| `preset` | none | Style to start from: `minimal`, `full`, `spectacular` or `realistic` (see below); `show` refines it |
| `control_entity` | none | Entity whose state is a command for the card, e.g. `input_text.home_space_view` (see below) |
| `control_id` | none | Name of this card, so a command with `"card"` reaches only it |
| `satellite_source` | CelesTrak | URL template for orbital elements in CelesTrak CSV format, `{group}` = group name. Use your own cache or proxy if many devices in your network show the card |
| `launch_source` | `https://ll.thespacedevs.com/2.3.0` | Launch Library 2 base URL, e.g. your own caching proxy |
| `nasa_api_key` | `DEMO_KEY` | Key for NASA's API (coronal mass ejections). DEMO_KEY allows only 10 requests an hour per IP address (since late 2026), shared by everything on your network, so a free key of your own from [api.nasa.gov](https://api.nasa.gov) is recommended; the card asks at most once every 3 hours per browser, and not at all when the Home Space View integration is installed: it then takes the integration's list (`sensor.home_space_view_cme_arrival`, attribute `cmes`). A free key: [api.nasa.gov](https://api.nasa.gov/) |
| `sky_cameras` | none | Live all-sky camera images for the sky view (see [Live all-sky cameras](#live-all-sky-cameras)) |
| `show` | all on except `grid` and `today` | Layers: `night_lights`, `today`, `aurora`, `iss`, `satellites`, `launches`, `moon`, `mars`, `solar`, `sun`, `earthquakes`, `people`, `home`, `stars`, `info`, `borders`, `labels`, `grid`, `temperature`, `wind` (both off by default), `date_line` (the new day, off by default); sky view: `milky_way`, `constellations`, `const_names`, `ground`, `atmosphere`, `night_mode`; solar system: `orbits`, `probes`, `belts`, `small_bodies`, `space_weather`, `cme_cones` (CME info: the cones, flare fronts and labels), `heliosphere`; Moon and Mars: `sites`. `moon`, `mars` and `solar` also turn those views on or off. The in-card ☰ menu overrides these per browser |

```yaml
type: custom:home-space-view
satellites: [stations, visual, starlink]
show:
  earthquakes: false
  grid: true
```

### The sky view

✧ shows the sky from home as you would see it from the ground: drag to look around, zoom like binoculars, tap a star or planet for its altitude and direction.
Computed: the stars of the Yale Bright Star Catalogue, the Sun, the Moon with its phase and parallax, the planets, satellites (bright when sunlit, faint in the Earth's shadow) and the sky's colour from the Sun's altitude.
Illustrations: the Milky Way glow (from Tycho-2 star counts) and an aurora glow on the poleward horizon, from the NOAA OVATION probability near the place.
The strip at the bottom steps the time by an hour, back to now, or to the next visible ISS pass. Tapping an object shows its distance and today's rise and set; an active meteor shower shows its radiant.
Not modelled: refraction, haze, light pollution and clouds.

The ☰ menu adjusts the sky view: Milky Way, constellation lines and names, the ground (off: the whole sphere, with the Sun and objects below the horizon), the atmosphere (off: a dark sky even by day) and a red night mode that keeps your eyes dark-adapted. ✶ and ☾ in the strip toggle the constellations and night mode directly.

Search acts on the view you are in. In the sky view it turns the sky to what you search: a star, planet, comet, spacecraft, nearby star or galaxy (the Andromeda Galaxy, M13); searching a place on Earth moves the observer there. In the solar system view it focuses the object at that scale instead of flying into it; elsewhere it travels to it.

### Live all-sky cameras

An all-sky camera photographs the whole sky through a fisheye lens. Give the card the latest still image of one or more cameras,
and 📷 in the sky view's strip warps the image into the view: the real sky lies under the computed stars, constellation lines and
labels, and the observer moves to the camera. Stepping the time away from now hides the image. No camera is built in: many
observatories publish a latest image, each with its own terms of use, so check them before you add one.

```yaml
sky_cameras:
  - name: My camera
    image: https://example.org/allsky/latest.jpg   # or entity: camera.allsky (through Home Assistant)
    latitude: 65.08
    longitude: 25.90
    center: [0.5, 0.5]   # the zenith in the image, as fractions of its width and height
    radius: 0.41         # the horizon circle, as a fraction of the image height
    rotation: 0          # where north is, in degrees clockwise from up
    mirror: false        # true when east is on the right (an image drawn as seen from above)
    lens: equidistant    # or equisolid
    opacity: 0.9
    refresh: 60          # seconds
```

An image drawn by URL needs no CORS headers. A `camera.*` entity (for example Home Assistant's *Generic camera* with the still image URL)
goes through Home Assistant, so the image is cached there and automations can use it too. The command `{"view": "sky", "camera": "My camera"}`
(or `sky camera My camera`, `camera: false`) turns a camera on or off from Home Assistant.

**Where to find one.** Search the web for an all-sky camera near you: observatories, universities, aurora watchers and
astronomy clubs often publish a latest image that is refreshed every minute or two. The closer it is, the better it matches
your sky. Use the address of the still image itself (it ends in `.jpg` or `.png`), not the web page around it, and read the
site's terms. A camera of your own works the same way, for example a Raspberry Pi with the open-source
[Allsky](https://github.com/AllskyTeam/allsky) software.

**Fitting the image.** The card cannot know how each camera is mounted, so the numbers above describe it:

1. Open the image. `center` is the point straight overhead, usually the middle of the round sky area, and `radius` is how far
   that circle reaches, as a fraction of the image height. Start with `[0.5, 0.5]` and `0.45`.
2. On a clear night turn on 📷 and compare a bright star, planet or the Moon with its computed label.
3. If everything is turned around the centre, change `rotation` until they meet.
4. If one object meets but another goes the wrong way, east and west are swapped: set `mirror: true` and fit `rotation` again.
5. If objects overhead meet but those near the horizon do not, adjust `radius` a little or try `lens: equisolid`.

### Temperature and wind

The `temperature` and `wind` layers show NOAA's GFS forecast for the hour nearest to now (1° grid, read straight from NOAA's open data on AWS, refreshed every 3 hours): the 2 m air temperature as colour from −40 to +40 °C and the 10 m wind as drifting particles, brighter where it blows harder. The info panel shows the forecast's valid time and the model's temperature and wind at home. These are model values on a 100 km grid, not measurements: coasts, valleys and towns differ.

### Stars and small bodies up close

The 85 named bright stars (Rigel, Betelgeuse, Deneb…) also sit at their distances in the solar system view, so searching for
one there flies to it among its neighbours; in the sky view the same search points at it. Their distance, spectral class and
radius come from the English Wikipedia star articles (CC BY-SA 4.0, linked in the star's panel); Wikidata was tried first, but
for the brightest stars it often prefers Gaia parallaxes, which are unreliable for stars that bright.

Small bodies are no longer round: comet Halley (Giotto), 67P (Rosetta), Eros (NEAR), Bennu (OSIRIS-REx), Haumea, Pallas,
Vesta and Ceres take the size and proportions that were measured, as one or two smooth ellipsoids with their own shadows. The
real ones have more hills and hollows, and the surfaces are illustrations. Unmeasured bodies under 150 km get an invented
lumpy shape (comets two lobes, as most nuclei seen so far) and say so. Comet nuclei are dark, about a third of the Moon's
brightness; their coma and jets appear only within 5 AU of the Sun, and the panel says when a comet is too far for one.

### Interstellar visitors and close approaches

The three known interstellar objects, 1I/ʻOumuamua (2017), 2I/Borisov (2019) and 3I/ATLAS (2025), fly on their hyperbolic
paths in green: they are not bound to the Sun and pass only once, and the panel gives their speed far from the Sun (26, 32
and 58 km/s). Their sizes are estimates; the nuclei have never been resolved. With the
[integration](https://github.com/rvpietikainen/home-space-view-integration) installed, a newly numbered one (4I…) appears by
itself, and asteroids passing Earth appear in orange: those within 10 lunar distances in the next 60 days, and the known
ones of about 35 m and up that come inside the Moon's distance in the next hundred years, such as Apophis on 13 April 2029
at a tenth of the Moon's distance. Their panel gives JPL's time and distance for the pass. The time and distance are JPL's
integrated predictions; the card's own dot follows a two-body orbit, which is right to a fraction of a degree for these
far-off visitors but too coarse for the last hours of a close pass.

### Redshift, our motion, and the view from another galaxy

At the galaxy-cluster scale of the solar system view, two layers in the ☰ menu add to the 7,000 2MRS galaxies:

- **Redshift colours** colour each galaxy by its redshift, blue near, red far (0–30,000 km/s, z 0–0.1, light travel up to 1.4 billion years).
  This is the measured redshift, but the card places the galaxies at distance = redshift / H0, so the colour also shows the distance.
- **Our motion and pull** draws an arrow for our motion relative to the cosmic microwave background (370 km/s, measured by
  Planck) and a cone for where the pull of the galaxies comes from, computed here as the sum of r̂/r² over the galaxies. The cone
  is a visual estimate: its axis is the direction from all of them, and it opens as far as the direction wanders when the
  galaxies are resampled and the nearest or farthest ones are left out (inner cone two thirds of 60 trials, outer cone 95 %).
  That is only the spread of this simple sum: it counts every galaxy the same and misses the galaxies behind the Milky Way,
  so the true uncertainty is larger. The measured arrow is the Sun's motion, which includes its orbit around the centre of
  the Milky Way; the Local Group as a whole moves about 620 km/s some 20° away from it.

Tap a cluster and **See from here** (or the command `{"observer": "Coma"}`, `observer Coma`) moves the observer there: every
galaxy gets an arrow away from the observer, longer and redder the farther it is. From any galaxy the expansion looks the same,
so the universe has no centre. These arrows follow Hubble's law alone, without the galaxies' own motions (an illustration). The
survey is still centred on us, so from far away the galaxies crowd around the Milky Way: that is where they were observed from,
not where the middle is. **Back to the Milky Way** (or `{"observer": false}`) returns.

### Mars rovers

On Mars, Perseverance and Curiosity are drawn where they are now, with the route they have driven since landing (NASA/JPL MMGIS
localizations, updated by the rover teams every few days). Tap a rover for the distance driven, its position and local solar time,
a map of the whole route with sol numbers, and the six latest raw images from its cameras (NASA/JPL-Caltech), each linking to the full image.

### Styles

The ☰ menu has four styles; `preset:` picks the starting one. Choosing a style, or switching single layers, is remembered per browser; ↺ goes back to the card's configuration.

<img src="https://raw.githubusercontent.com/rvpietikainen/home-space-view/refs/heads/main/docs/images/styles.jpg" alt="The same Earth in the four styles: minimal, full, spectacular and realistic">

| Style | What it shows |
|---|---|
| `minimal` | The Earth with night lights, the Sun, stars, home and the ISS. No names, lines or info panel |
| `full` | Every layer, names and the info panel |
| `spectacular` | Today's clouds, aurora, satellites, launches, space weather and more sunlight streaks, without names and panels |
| `realistic` | Only what an eye in orbit would see: today's clouds, night lights, the Sun and stars. No markers, lines or illustrations |

### Control from Home Assistant

The card can be driven by automations: fly to a place, a planet or a star, mark a place with a headline, change the style or layers.

With the companion [Home Space View integration](https://github.com/rvpietikainen/home-space-view-integration) installed, set
`control_entity: sensor.home_space_view_command` and use the `home_space_view.show` action, which has a form in the automation editor.
The integration also brings the triggers: geomagnetic storms, flares, aurora at home, visible ISS passes, earthquakes, asteroids passing Earth, a new interstellar object, and a calendar of sky events.

Without it, create a text helper (Settings → Devices & services → Helpers → Text, max length 255), here `input_text.home_space_view`, and set it on the card:

```yaml
type: custom:home-space-view
control_entity: input_text.home_space_view
```

An automation then writes a command to it. Every card watching the entity follows, on every screen where it is open:

```yaml
action: input_text.set_value
target:
  entity_id: input_text.home_space_view
data:
  value: >-
    {"lat": {{ trigger.event.data.latitude }}, "lon": {{ trigger.event.data.longitude }},
     "zoom": 5, "text": "{{ trigger.event.data.title[:60] }}", "hold": 300}
```

Without a helper, an automation can fire the event `home_space_view` with the command as its data (`event: home_space_view`, `event_data: {view: mars}`). Home Assistant delivers events only to dashboards of admin users, so the helper is the dependable way.

| Command | Meaning |
|---|---|
| `view` | `earth`, `sky`, `moon`, `mars`, `solar`, or the name of anything the search finds (`saturn`, `ceres`, `voyager 1`, `proxima centauri`, `andromeda`) |
| `lat`, `lon`, `zoom` | A place on the Earth, or on the Moon or Mars with `view`. The view flies there along a great circle |
| `text`, `duration` | A pulsing marker with this headline at `lat`/`lon`, shown for `duration` seconds (default 600) |
| `find` | Search and go to the best match: planets, moons, small bodies, probes, stars, galaxies, cities, countries, Moon and Mars features and landing sites, the ISS |
| `observer` | The name of a galaxy cluster (Virgo, Fornax, Hydra, Centaurus, Perseus, Coma, Great Attractor, Shapley) to see the expanding universe from there, or `false` to return to the Milky Way |
| `az`, `alt`, `fov` | With `view: sky`: where to look (azimuth from north, altitude, field of view in degrees). With `lat`/`lon` the sky is seen from that place |
| `follow` | With `view: sky`: keep the view on a planet, the Moon or a satellite, e.g. `{"view": "sky", "follow": "ISS"}` during a pass |
| `time` | With `view: sky`: the sky at another time: `"22:00"` (today, or tomorrow if that is past), `"+3h"`, `"-1d"`, an ISO time, or `"now"` |
| `pass` | With `view: sky`: jump to the next visible pass of a satellite in the next 72 h and follow it, e.g. `{"view": "sky", "pass": "ISS"}` |
| `preset` | Change the style (not saved in the browser) |
| `layers` | e.g. `{"aurora": true, "labels": false}` |
| `home` | Back to the start view |
| `hold` | Seconds before the card may return to its start view (`idle_return`) |
| `card` | Only the card with this `control_id` |

The value can also be short text: `sky 180 30` (south, 30° up), `sky Jupiter`, `sky follow ISS`, `sky pass ISS`, `sky time 22:00`, `mars`, `moon 0.67 23.47 3` (Apollo 11), `earth 60.17 24.94 6`, `find Betelgeuse`, `preset realistic`, `layer aurora on`, `home`. Writing the same text twice does nothing, because the entity does not change: add something that changes, e.g. `"t": "{{ now() }}"` in JSON.
A command older than 30 s is not replayed when a dashboard is opened.

## What is measured and what is computed

Some things on the globe are fetched data and some are computed by the card:

| Shown | How |
|---|---|
| Earth and night imagery, today's clouds, Moon and Mars surfaces, the Sun | Fetched images (NASA) |
| Aurora forecast, Kp, earthquakes, launch schedule, temperature and wind forecast | Fetched data (NOAA, USGS, Launch Library 2, NOAA GFS model) |
| Satellite and ISS positions, visible passes | **Computed** with SGP4 from CelesTrak orbital elements. Accurate to about a kilometre for fresh elements; deep-space orbits (GPS, GEO) use a simplified model |
| Sun, Moon, phases, rise/set, libration | **Computed** with low-precision formulas, accurate to a fraction of a degree or about a minute |
| Planets | **Computed** from JPL Keplerian elements (Standish), within about 0.01 AU of JPL Horizons for 1800–2050 |
| Spacecraft | **Precomputed** positions from JPL Horizons, embedded when the card is built (2024–2031) and interpolated |
| Mars orientation, season, local time | **Computed:** IAU rotation model (agrees with JPL Horizons to about 0.01°) and Mars24 |
| Eclipses, meteor shower peaks, equinoxes, oppositions | **Computed:** Meeus ch. 54 for eclipses (2026–2028 checked against published dates and times); IMO peak solar longitudes. Solar eclipses as seen from home: the partial phase, its greatest moment and how much of the Sun is covered, from the full Meeus ch. 47 Moon (checked against JPL Horizons, Sun–Moon separation within 2″; 6 min 25 s of totality at Luxor on 2027-08-02, published 6 min 23 s); under 1 % covered counts as not visible. Meteor showers count as visible when the radiant gets above 15° in the dark (Sun below −12°) |
| Comets, dwarf planets, asteroids | **Computed:** two-body orbits from JPL Small-Body Database osculating elements (embedded). Good for a picture; perturbations by the planets are ignored |
| Nearest stars, Local Group, galaxy clusters | Published positions and distances (embedded) |
| 7,000 galaxies | **Derived** from the 2MASS Redshift Survey: distance = redshift / H0 (70 km/s/Mpc), so motions of the galaxies stretch nearby clusters along the line of sight |
| Surfaces of Venus, the giant planets, Saturn's rings, stars and most small bodies in the close-up view | **Illustrations** from known band latitudes, colours and radii, labelled as such in the card. Mercury, Ceres, Vesta, Pluto and the Sun are real images |
| Belt particles, Oort cloud, Milky Way arms, cosmic web beyond 2MRS | **Illustrations**, labelled as such in the card. The structure follows what is known (Kirkwood gaps, Trojans at L4/L5, plutinos, four spiral arms with a 12° pitch and a bar, the Sun 26,700 light years from the centre), dust lanes on the inner edges of the arms); the individual dots are random, and the glow is the same dots blurred. The Milky Way model has about 8,000 points for its 100–400 billion stars |
| Heliosphere | **Model:** a simple shape fitted to the Voyager crossings (termination shock 84–94 AU, heliopause about 120 AU), nose towards the interstellar wind |
| Coronal mass ejection fronts | **Model:** drag-based model (Vršnak et al. 2013) from the speed and direction NASA DONKI measured; the Earth arrival time shown is NASA's WSA-Enlil forecast |
| Rocket trajectories | **Estimated.** Real trajectories are not published as open data. The card uses the pad, a typical inclination for the target orbit and a generic ascent profile, and the path is labelled as an estimate |

## Data sources and licenses

Your browser fetches all data directly from these free services. Only the request itself is sent to them, and your Home Assistant data never leaves your network. Your home's coordinates are not sent anywhere, with one exception that works like any online map: when you zoom the Earth in closely (from zoom 2.4), the card asks NASA GIBS for a sharper image of the area on screen. That request names the area's corners, rounded outward to whole half degrees (about 55 km), so if you have zoomed in on your home, the area is roughly centred on it.

| Data | Source | License / terms |
|---|---|---|
| Earth imagery: Blue Marble Next Generation, Black Marble | [NASA GIBS](https://earthdata.nasa.gov/gibs) (NASA Earth Observatory, Suomi NPP VIIRS) | NASA imagery, no copyright. *We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).* |
| Today's clouds: VIIRS NOAA-20 and NOAA-21 corrected reflectance, last two days | [NASA GIBS](https://earthdata.nasa.gov/gibs) | NASA imagery, no copyright |
| Mars imagery: Viking MDIM 2.1 colour mosaic | [NASA Mars Trek](https://trek.nasa.gov/mars/) (NASA / JPL / USGS) | NASA mission data, no copyright |
| Spacecraft positions (embedded) | [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) | U.S. Government work |
| The Sun: latest AIA 193 Å image, X-ray flares | [NASA SDO](https://sdo.gsfc.nasa.gov/), [NOAA SWPC](https://www.swpc.noaa.gov/) GOES | Public domain. The image is loaded only when you tap the Sun |
| Moon imagery: LRO WAC global mosaic | [NASA Moon Trek](https://trek.nasa.gov/moon/) (NASA / GSFC / Arizona State University) | NASA mission data, no copyright |
| Aurora forecast (OVATION), planetary K-index | [NOAA SWPC](https://www.swpc.noaa.gov/) | U.S. Government work, public domain |
| Earthquakes | [USGS](https://earthquake.usgs.gov/earthquakes/feed/) | U.S. Government work, public domain |
| Temperature and wind: GFS 1° forecast, GRIB2 | [NOAA GFS on AWS Open Data](https://registry.opendata.aws/noaa-gfs-bdp-pds/) | U.S. Government work, public domain. Decoded in the browser |
| Constellation lines and names (embedded) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn | BSD 3-clause; the notice is kept in `src/constellations.js` |
| Orbital elements | [CelesTrak](https://celestrak.org/) | Free. Following the [usage policy](https://celestrak.org/usage-policy.php), each browser downloads a group at most every 12 h and backs off after errors |
| Launches | [Launch Library 2](https://thespacedevs.com/llapi) by The Space Devs | Free API, 15 requests per hour. Responses are cached and shared between cards and tabs |
| Coastlines, lakes, borders, countries, places (embedded) | [Natural Earth](https://www.naturalearthdata.com/) | Public domain. Made with Natural Earth |
| Time zones for the new day layer (embedded, simplified) | [Natural Earth](https://www.naturalearthdata.com/) 1:10m time zones | Public domain. Made with Natural Earth |
| City names in 14 languages (embedded) | [Wikidata](https://www.wikidata.org/) | CC0 1.0 |
| Country names, date and time formats | Unicode CLDR, via the browser's `Intl` API | Unicode License |
| Stars (embedded): positions, brightness, colour | [Yale Bright Star Catalogue](http://tdc-www.harvard.edu/catalogs/bsc5.html), 5th rev. ed. (Hoffleit & Warren 1991, NASA ADC V/50); names from the IAU Working Group on Star Names | Public domain |
| Distances, spectral classes and radii of the 85 named stars (embedded) | Star boxes of the English Wikipedia articles, read by `tools/build_stardist.py` | CC BY-SA 4.0; the table in `src/stardist.js` is shared under the same licence, with its notice and each article named |
| Comets, dwarf planets, asteroids, interstellar objects (embedded orbits) | [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) | Public domain (NASA/JPL) |
| Close approaches to Earth (with the integration) | [JPL CNEOS close-approach data](https://ssd-api.jpl.nasa.gov/doc/cad.html) | Public domain (NASA/JPL) |
| Galaxies (7,000 3D positions, fetched by your browser from [VizieR](https://vizier.cds.unistra.fr/) catalogue J/ApJS/199/26 at CDS or a mirror; nothing embedded) | [2MASS Redshift Survey](http://tdc-www.harvard.edu/2mrs/): J. P. Huchra et al., *The 2MASS Redshift Survey — Description and Data Release*, ApJS 199, 26 (2012). Redshifts from the 2MRS itself and from 6dFGS (D. H. Jones et al., MNRAS 399, 683, 2009), SDSS DR8 (H. Aihara et al., ApJS 193, 29, 2011), the Updated Zwicky Catalog (E. E. Falco et al., PASP 111, 438, 1999), RC3 (G. de Vaucouleurs et al., 1991) and the CfA Redshift Survey (J. P. Huchra et al., ApJS 121, 287, 1999). This publication makes use of data products from the Two Micron All Sky Survey, which is a joint project of the University of Massachusetts and the Infrared Processing and Analysis Center/California Institute of Technology, funded by the National Aeronautics and Space Administration and the National Science Foundation | Cited as the survey asks. VizieR: "This research has made use of the VizieR catalogue access tool, CDS, Strasbourg, France" (Ochsenbein et al. 2000, A&AS 143, 23). The card ships no catalogue data; the derived positions are cached only in your browser |
| Coronal mass ejections | [NASA DONKI](https://kauai.ccmc.gsfc.nasa.gov/DONKI/) (CCMC), through [api.nasa.gov](https://api.nasa.gov/) | U.S. Government work, public domain |
| Nearest stars, Local Group | Published coordinates and distances (RECONS; A. W. McConnachie, AJ 144, 4, 2012) | Facts |
| Milky Way glow (embedded 256 × 128 map of star density and mean colour) | Star counts from the [Tycho-2 Catalogue](https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/tycho2.html): E. Høg et al., *The Tycho-2 Catalogue of the 2.5 million brightest stars*, A&A 355, L27 (2000), ESA; via NASA HEASARC | Cited; only the derived map is included |
| Mercury, Ceres and Vesta imagery: MESSENGER MDIS and Dawn FC global mosaics | [NASA Trek](https://trek.nasa.gov/) (NASA / JHUAPL / CIW; NASA / JPL-Caltech / UCLA / MPS / DLR / IDA) | NASA mission data, no copyright |
| Pluto (embedded 1024 × 512 grey map) | New Horizons LORRI/MVIC global mosaic, 300 m/px, [USGS Astrogeology](https://astrogeology.usgs.gov/) (NASA / JHUAPL / SwRI), July 2017 | NASA mission data, no copyright. The colour is estimated from brightness; south of about 31° S Pluto was dark during the flyby and is filled with a neutral tone (the card says so) |
| The Sun close up: latest SDO/HMI continuum image | [Helioviewer](https://helioviewer.org/) (NASA / ESA), NASA SDO | Public data |
| Rotation of the planets and small bodies | IAU WGCCRE: B. A. Archinal et al., *Celest. Mech. Dyn. Astr.* 130, 22 (2018) | Facts |
| Lunar and Martian feature names | [IAU / USGS Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/) | Public domain |
| ISS position (only if CelesTrak is unreachable) | [wheretheiss.at](https://wheretheiss.at/) | Free API |

**Algorithms (implemented in this card):**
- SGP4: F. R. Hoots and R. L. Roehrich, *Spacetrack Report No. 3* (1980); D. A. Vallado, P. Crawford, R. Hujsak and T. S. Kelso, *Revisiting Spacetrack Report #3*, AIAA 2006-6753
- Sun and Moon: J. Meeus, *Astronomical Algorithms* (2nd ed., 1998), ch. 47 and 53; the *Astronomical Almanac* low-precision formulas
- Eclipses: Meeus, ch. 54
- Planets: E. M. Standish, *Keplerian Elements for Approximate Positions of the Major Planets*, NASA/JPL
- Mars time: M. Allison and M. McEwen, *A post-Pathfinder evaluation of areocentric solar coordinates with improved timing recipes for Mars seasons/days*, Planetary and Space Science 48 (2000) 215–235; Mars rotation: IAU WGCCRE report 2000
- Kepler's equation: Newton's method started from π (Charles & Tatum, Celestial Mechanics 69, 357, 1998)
- CME propagation: B. Vršnak et al., *Propagation of interplanetary coronal mass ejections: the drag-based model*, Solar Physics 285, 295 (2013)
- Meteor showers: International Meteor Organization, working list of visual meteor showers (peak solar longitudes, ZHR, radiants)

No Wikipedia text, Wikimedia Commons images or other copyrighted material is used. Facts such as coordinates, dates and orbital parameters are not subject to copyright.

## Roadmap

Ideas for coming versions. Nothing here is promised, and suggestions are welcome in the issues.

One rule runs through them: data a browser cannot fetch by itself comes built into each release, and when the companion integration is
installed it refreshes that data from the source, so the card stays current between releases.

**Next**

- **Your own camera, calibrated by the stars.** The sky view already lays an all-sky camera image under the computed sky, fitted by
  hand. Next: point a Home Assistant camera (fisheye or an ordinary lens) at the sky, give a rough place and direction, and the card
  fits it to the stars it sees, locally in the browser. A pan-tilt camera could then be steered from the map and follow a planet or the Moon.

**Later**

- **Closer to Earth:** a cloud-free satellite mosaic for sharp detail of your own town and landscape.
- **More about each body:** temperatures and their range, gravity, atmosphere, the length of the year and other facts in the panel.
- **Exoplanets:** the 6,000-odd confirmed planets of the NASA Exoplanet Archive at their stars, with size, orbit and temperature, among
  the nearest stars and in the Milky Way view. A snapshot comes with each release; with the integration, new discoveries arrive within a day.
- **Moons of the other planets:** Jupiter's Galilean moons and the rest, in their real places.
- **Images of satellites** where they exist.
- **Time travel in the solar system:** play the past at any speed with the paths drawn behind, run freely into the future with
  everything computed, or fast-forward to a chosen date; planned paths (for example a probe's) dashed.
- **A flight plan:** pick the places to visit and the card flies smoothly past the bodies, pausing at each.
- **More cities on Earth:** smaller towns appear as you zoom in.
- **Scale in the solar system:** rings at 1, 5 and 30 au, where a scale bar cannot work on a log scale.
- **Size comparison as a layer:** next to a star such as Altair, our Sun drawn to the same scale; likewise the Earth beside a planet
  or a moon, so sizes can be read at a glance.
- **A clearer view menu:** the buttons at the top as groups: the Earth; the sky from the surface; the planets (each with its symbol and name),
  asteroids and comets, spacecraft (the ISS among them), other objects; the stars, the Sun first.
- **The sky from anywhere:** with a body or a spacecraft in focus, the surface button opens the sky as seen from it: from aboard the
  ISS looking down at the Earth, from Voyager looking back at the Sun, from the surface of Mars, from the Sun itself.
- **A tidier layers menu:** the Earth's list has grown long, so layers in groups (lights and weather, objects in orbit, lines and
  labels…) with a switch for the whole group.
- **Lines on the globe:** the twilight band (civil, nautical and astronomical) on the surface as the Earth turns, the equator and the
  tropics of Cancer and Capricorn.
- **A flat map:** the globe unrolled onto a Mercator (or other) map.
- **Aircraft:** live planes from an open ADS-B source, if one with suitable terms can be found.
- **Your own looks:** the styles editable, presets included, and saved as your own; the panels and menus following Home Assistant's
  light or dark theme; the colours of lines, labels and layers adjustable, with colour presets to start from.
- **Search that knows where you are:** away from the Earth, places on the ground drop out of the results. A result opens first as
  information: what it is (star, asteroid, moon, spacecraft…), how far and in which direction from where you look, with its other
  facts; then the choice to fly there, turn to face it or highlight it.
- **Routes through highlighted objects:** several objects highlighted together make a path in the order picked, drawn as a figure
  like a constellation in whatever view is open, with the total distance along it. The path can be plotted (the flight plan above).
- **Numbers on the grids:** degree values along the latitude and longitude lines, and along the sky's grids.
- **Your own points of interest:** mark a place or an object by coordinates, or by a direction and distance from where you are,
  name it and keep it on the card.
- **A cosmic web that forms:** the large-scale view of the universe drawn as matter that gravity gathers into filaments and clusters.
- **A menu on a place:** press and hold a spot on the globe to open it in a map service, or drop a named pin there to keep as a
  landmark.

## Building

`dist/home-space-view.js` is built from `src/` by `python3 tools/build.py` (plain concatenation, no npm). The large embedded data files become `dist/hsv-<name>.js` modules that the card imports when a view first needs them; the card asks for them with the build's hash in the URL, so a browser never mixes an old data file with a new card. The embedded map data comes from `tools/wikidata_labels.py` and `tools/build_data.py`, the spacecraft table from `tools/build_ephem.py` (queries JPL Horizons; rerun it to extend the table), the stars from `tools/build_stars.py` (Yale Bright Star Catalogue file as argument), the Milky Way glow from `tools/build_skyglow.py` (Tycho-2 file from HEASARC as argument) and the cosmos table from `tools/build_cosmos.py` (2MRS catalogue file as argument, queries the JPL Small-Body Database). The catalogue files are not part of this repository.

**Tests.** `node --test tests/` (Node 20, no packages) loads the built `dist/` file, the one users get, in a sandbox and checks the
translations (all 14 languages have every entry), positions against known values, the CME model, the time zones and the build
itself. CI runs them on every push, after checking that `dist/` is a fresh build of `src/`.

## Translations

The translations were written for this card and have not been checked by native speakers. Corrections are welcome: see `src/i18n.js`.

## License

MIT. See [LICENSE](LICENSE). Data sources keep their own terms, listed above.

Built with Claude Code (Anthropic's AI coding assistant), directed and tested by the author.
