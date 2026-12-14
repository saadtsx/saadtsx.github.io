# [Abusaad Khan](https://saadtsx.github.io/)

Four engineering projects with small, inspectable experiments. The conveyor is an SVG illustration of the first ParcelQueue trace. Its animation compresses the timing. Checklane reads saved paired results. Ajeeb compares two example UTC timestamps locally. TraceDesk runs the exported model in the browser.

## Run locally

Use `python -m http.server 8073` and open http://localhost:8073/. Run `node --test test.mjs` with Node 22 or newer to check the fixtures and evaluate all 30 development questions.

## Refresh the evidence

Check out [ParcelQueue](https://github.com/saadtsx/ParcelQueue), [Checklane](https://github.com/saadtsx/Checklane), [ajeeb-platform](https://github.com/saadtsx/ajeeb-platform) and [TraceDesk](https://github.com/saadtsx/TraceDesk) alongside this directory. With clean checkouts, run `python snapshot.py`. Review the updated [commit IDs](data/versions.json), outputs and text together. The checks validate saved reports and run local inference. Reproducing the original database and HTTP runs requires the linked repositories.

Newsreader and Public Sans are served locally. Both font licenses are in fonts/.

## City films

The glass wordmark samples the active clip in a canvas. The two city clocks use the viewer's device time. Playback pauses when the banner leaves the viewport and defaults to stills for reduced motion. See [credits and reuse terms](film/credits.html).

With Playwright and Chromium installed, run `node checks/cities.cjs http://127.0.0.1:8073/` against the running server. Set CHROME=1 to use installed Chrome.
