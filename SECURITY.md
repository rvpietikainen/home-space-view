# Security

Report a security problem privately through GitHub's *Report a vulnerability* (Security tab), not in a public issue.

## Rules the code follows

These come from the review for the HACS default list and hold for every new feature and data source:

1. **Text from outside is escaped.** Anything from a network service, a Home Assistant entity or the configuration goes through
   `esc()` before it becomes HTML. Canvas text needs no escaping. Every place that writes HTML is listed in `tests/security.test.mjs`;
   a new one fails the tests until it has been reviewed. No `eval`, `new Function` or `document.write`.
2. **Requests say as little as possible.** A request to an outside service carries only what it needs. Where it must name a place,
   the place is rounded (the sharper-image request snaps to a 0.5° grid), and the README says which requests carry the area on screen.
3. **Secrets stay hidden.** API keys are masked in the integration's settings, never logged, and errors are logged without the URL.
4. **Home data stays home.** Camera images, entity states and positions are read through Home Assistant and handled in the browser;
   nothing is sent elsewhere. A camera that can move is moved only through Home Assistant's own services.
5. **Numbers are checked.** Values from outside that end up in styles, coordinates or URLs are parsed as numbers and checked for range.
