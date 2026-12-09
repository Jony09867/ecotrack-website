# EcoTrack website

An interactive concept site for EcoTrack, a waste collection coordination startup from Uzbekistan.

## What is included

- Responsive landing page explaining the problem, proposed solution, and pilot plan
- Simulated resident view with route progress and arrival estimate
- Simulated operator view with missed pickup report and resolution flow

The demo is illustrative only. It is not connected to live GPS, resident data, or a sanitation operator system.

## Run locally

This is a buildless static website. Open `dist/index.html` in a browser, or serve `dist/` with any static HTTP server. For example:

```bash
python3 -m http.server 8000 --directory dist
```

Then visit `http://localhost:8000`.

## Deployment

The site is published privately with ChatGPT Sites at [EcoTrack](https://ecotrack-pilot-2026.centrebek2004.chatgpt.site). The `.openai/hosting.json` file records its Sites project ID and static directory. GitHub is a separate copy of the source; pushing to GitHub does not automatically update the deployed Site.
