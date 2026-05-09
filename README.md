# Email Analysis Chat Copilot

A privacy-conscious Domo custom app that turns aggregated email performance evidence into a conversational analysis experience.

This repository is a public-safe template. It keeps the app structure and guardrails from the original internal build, but does not include raw email data, contact records, credentials, organization-specific Domo object IDs, or exported dashboard data.

## Framework

- Frontend: plain HTML, CSS, and JavaScript
- Domo runtime: `ryuu.js` and `domo.post`
- Backend: Domo Code Engine JavaScript function
- AI layer: Domo AI text generation API
- Charts: Chart.js

## Architecture

1. The browser app collects a user question and compact chat history.
2. The app calls a Domo Code Engine package alias.
3. Code Engine renders configured Domo KPI cards as aggregate evidence.
4. The function summarizes rendered card data and sends only aggregate evidence to the AI model.
5. The app displays the answer, verification metadata, evidence summaries, and optional charts.

## Privacy Design

- Do not commit raw email exports, contact records, CSV/XLSX extracts, or notebooks.
- Do not hard-code private Domo dataset, card, app, or package IDs in a public repository.
- Send aggregate rendered evidence to the model, not raw contact-level rows.
- Keep metric definitions explicit so answers can be verified.
- If evidence is incomplete, the assistant should say what is missing instead of guessing.

## Configuration

Replace the placeholder values before deploying inside your own Domo environment:

- `manifest.json`
  - `id`
  - `packageMapping[].packageId`
  - `packageMapping[].version`
- `codeengine-email-analysis-chat.js`
  - `DATASET`
  - `CARDS`
  - `DEFAULT_DATE_RANGE`
  - metric field names if your cards use different aliases

The browser app calls:

```js
domo.post('/domo/codeengine/v2/packages/emailAnalysisChat', payload)
```

The Code Engine function exported by this template is:

```js
module.exports = { emailAnalysisChat };
```

## Files

- `index.html` - app shell
- `app.css` - responsive UI styles
- `app.js` - chat interaction, Domo package call, chart rendering
- `codeengine-email-analysis-chat.js` - Code Engine function
- `manifest.json` - Domo app manifest template
- App thumbnail is intentionally omitted from this public template so screenshots do not leak internal dataset names, row counts, or object IDs.

## Local Preview

This app is designed to run inside Domo. You can open `index.html` locally to inspect the UI, but Domo-specific calls require the Domo app runtime.

## Portfolio Demo

The `demo/` folder contains a standalone, synthetic-data demo for a personal website or portfolio page. It does not call Domo, Code Engine, or any live dataset.

- Demo page: `demo/index.html`
- Recording script: `demo/record-demo.js`
- Generated assets:
  - `demo/assets/email-chatbot-dashboard-demo.webm`
  - `demo/assets/email-chatbot-dashboard-demo-poster.png`

To regenerate the recording:

```sh
NODE_PATH=/path/to/node_modules node demo/record-demo.js
```

Every campaign name, dashboard card ID, and metric in the demo is fake.
