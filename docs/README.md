# ☁️ Cloud Cost Estimator

A static web app that estimates and compares monthly cloud costs across **AWS, Azure and Google Cloud**.
No backend, no build step, no dependencies — just open `index.html`.

## Features

- Compute (multiple VM groups), object / block / archive storage, managed database (with HA option), network egress, serverless functions
- Side-by-side comparison of AWS, Azure and Google Cloud with a "Cheapest" badge
- Region multipliers and pricing models: on-demand, 1-year, 3-year, spot
- Currency switch (USD / INR / EUR) with editable exchange rate
- Stacked bar chart (plain canvas), detailed cost breakdown table
- Budget tracker, automatic savings tips
- Export to CSV, print, shareable link, auto-save in the browser, dark / light theme

## Project structure

```
index.html     page layout
style.css      styling (light / dark / print)
pricing.js     sample price data (edit to update prices)
script.js      calculation + UI logic
firebase.json  Firebase Hosting config
```

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# or
python -m http.server 8000
```

## Deploy to GitHub Pages

```bash
git init
git add .
git commit -m "Cloud Cost Estimator"
git branch -M main
git remote add origin https://github.com/<your-username>/cloud-cost-estimator.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
Your site will be live at `https://<your-username>.github.io/cloud-cost-estimator/`.

## Deploy to Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase init hosting     # choose your project; public directory: .  ; single-page app: No; overwrite index.html: No
firebase deploy
```

The included `firebase.json` already points to the current folder. Firebase prints your live URL
(`https://<project-id>.web.app`) when the deploy finishes.

## Updating prices

Open `pricing.js` and edit the rates. All values are USD and approximate list prices used for planning only.
Always verify with the official calculators:

- https://calculator.aws
- https://azure.microsoft.com/pricing/calculator
- https://cloud.google.com/products/calculator

## How costs are calculated

- **Compute** = hourly rate × region multiplier × pricing-model multiplier × count × hours
- **Storage** = GB × per-GB-month rate × region multiplier
- **Database** = instance rate × 730 h × count (× 2 if HA) + storage
- **Network** = (egress GB − free GB) × per-GB rate
- **Serverless** = billable requests + billable GB-seconds after the free tier
