# ResumePilot

AI-powered resume builder and job-description tailoring tool. Free to use;
monetized via anonymized, aggregated insights (see `ResumePilot-Product-Doc.md`
for the full product rationale).

## Quick start (local development)

```bash
npm install
cp .env.local.example .env.local   # then fill in real keys
npm run dev
```

Visit http://localhost:3000

## Going live

See **DEPLOY.md** for the full, exact step-by-step deployment guide
(Anthropic API key, Supabase setup, GitHub, Vercel).

## Project structure

```
app/
  api/tailor/          → AI resume tailoring endpoint (server-side, keeps API key secret)
  api/cover-letter/    → AI cover letter generation endpoint
  api/extract-signals/ → consent-gated anonymized data extraction endpoint
  layout.js, page.js   → Next.js app shell
components/
  ResumePilotApp.jsx   → the full resume builder UI
lib/
  supabase-browser.js  → client-side Supabase connection (safe, RLS-protected)
  supabase-admin.js    → server-only Supabase connection (service role key)
supabase/
  schema.sql           → database tables + access rules - run this in Supabase once
```
