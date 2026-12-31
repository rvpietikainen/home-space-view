# Changelog

## 0.5.0

### New
- **Coronal mass ejections, redrawn:** a see-through cone in the measured direction with a jet of fire inside that bursts, snakes and
  fades, then bursts again somewhere else in the cone. A direct hit on Earth is red, a glancing blow orange, a miss pale. The front is
  timed to NASA's WSA-Enlil arrival, the label counts down the last 48 hours, and the Earth and its aurora oval glow from three hours
  before the arrival to twelve after.
- **CMEs in the Earth view:** those on their way, also the ones heading off to the side, as thin glinting streaks from the Sun's side.
- **CME info layer** (`cme_cones`, solar system): hides the cones, the flare light fronts and their labels, leaving only the jets.
- **New day layer** (`date_line`, Earth view, off by default): the zones already in the newest date are tinted, and a line sweeps across
  the zone midnight reaches next, east edge to west edge, with its name and the minutes left, a count of the last 60 seconds and a flash
  at midnight; then the next zone. On 31 December it counts down to the new year, and at home to your own midnight. Time zones from
  Natural Earth (public domain), loaded only when the layer is on.
- **Comets in the solar system:** a straight blue ion tail and a curved dusty tail (the V), with a coma, when you zoom close.
- **Scale bar** with the info panel in the Earth, Moon, Mars and body views.

### Changed
- The comet view draws its coma, tail and jets as a few soft stretched glows: smooth to turn, about a tenth of the work.
- Probe paths in the solar system and the ISS's past track fade into the past.
- The sunlight streaks fade out while a body is small on screen, where they piled into a blaze around it.
- The galaxy survey (2MRS) remembers which VizieR mirror answered last and asks it first.
- README: install by searching for Home Space View in the Marketplace (HACS); NASA's `DEMO_KEY` now allows only 10 requests an hour per
  address, so a free key of your own is recommended; a roadmap.

## 0.4.2
- The Mars rover panel escapes the sol values it takes from NASA's feeds before putting them into the page.
- The sharper-image request to NASA GIBS names the area on screen snapped outward to a 0.5° grid (about 55 km), and the README says so.

## 0.4.1
- No code changes: released after the HACS validation passed. The README links to the live page at https://enneforge.com/space/.

## 0.4.0
- First public release: the Earth in real sunlight with clouds, aurora, weather and earthquakes; satellites, the ISS and launches; the
  sky from home with live all-sky cameras; the Moon and Mars in 3D; the solar system with 14 spacecraft and a journey to the edge of
  the observable universe; sky events; four styles and 14 languages.
