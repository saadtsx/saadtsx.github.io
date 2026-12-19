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

## Reproduce the HELM replay

Anuja Khatri reported missed boxed answers in [Stanford HELM #4398](https://github.com/stanford-crfm/helm/issues/4398). This independent replay covers one archived MMLU-Pro run. It measures answer extraction, not a change in model capability or an official leaderboard update.

Install [the patched HELM checkout](https://github.com/saadtsx/helm/tree/8afb830384d2938752c317ee44e287bf0275ce37) in a Python 3.11 environment and run `python replay_helm.py`. It checks the hashes of both public files, joins by instance ID and writes a compact sequence of original matches (1), additional matches (+) and remaining misses (0). No API key or model inference is required. The interactive plot follows prediction order.

The GitHub section fetches the 100 most recently created external non-draft PRs by saadtsx and displays the last 90 UTC days on load and every five minutes while visible. If GitHub cannot respond, the experiment remains available.


## Engineering log

The live view falls back to the public activity.json snapshot in the profile repository. The daily delivery replay checks out two pinned SDK versions with read-only permissions. Both see the same 101 replies and 50 simulated protobuf acknowledgements against a loopback HTTP server. A UTC date seed varies which replies are acknowledged. The first request gates the acknowledgements and the last marks completion. This exercises the fallback branch without contacting Inngest. Run the Daily delivery replay workflow manually to reproduce the current day.
