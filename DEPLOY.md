# ResumePilot — Deployment Guide

This is a real Next.js project. Follow these steps in order. Steps marked
**(you)** require your own accounts/browser — I can't do those for you.
Steps marked **(code)** are already done in this project.

---

## What you're deploying

- **Frontend + backend in one app** (Next.js) — the AI calls happen in
  `app/api/tailor` and `app/api/cover-letter`, so your Anthropic key never
  reaches the browser.
- **Database + auth**: Supabase (Postgres + magic-link sign-in).
- **Hosting**: Vercel (free tier is enough to start).
- **Aggregation pipeline**: `app/api/extract-signals` — writes anonymized
  signals only, only for users who've opted in, re-checked server-side.

---

## Step 1 (you): Get an Anthropic API key

1. Go to https://console.anthropic.com
2. Sign up / log in → **API Keys** → **Create Key**
3. Copy it somewhere safe — you'll paste it into Vercel later, not into any file.
4. This is pay-as-you-go (not free) but cheap at low volume — check current
   pricing at https://www.anthropic.com/pricing before going live.

## Step 2 (you): Create a Supabase project

1. Go to https://supabase.com → sign up (free tier) → **New Project**
2. Pick a name and a database password (save the password somewhere safe).
3. Once created, go to **Project Settings → API**. You'll need three values
   from this page later: **Project URL**, **anon public key**, and
   **service_role key** (click "Reveal" for that one — keep it secret).

## Step 3 (you): Run the database schema

1. In Supabase, go to **SQL Editor → New query**.
2. Open `supabase/schema.sql` from this project, copy the whole file, paste
   it into the SQL editor, and click **Run**.
3. This creates all the tables (`profiles`, `resumes`, `tailored_variants`,
   `aggregation_signals`) with the access rules already configured — nothing
   else to do here.
4. Go to **Authentication → Providers** and confirm **Email** is enabled
   (it is by default) — this powers the magic-link sign-in.

## Step 4 (you): Push this code to GitHub

If you don't have a GitHub account, make one at https://github.com — it's free.

From a terminal, inside this project folder:
```bash
git init
git add .
git commit -m "Initial ResumePilot app"
```
Then create a new (empty) repository on GitHub, and follow the commands
GitHub shows you after creating it, which will look like:
```bash
git remote add origin https://github.com/YOUR-USERNAME/resumepilot.git
git branch -M main
git push -u origin main
```

## Step 5 (you): Deploy to Vercel

1. Go to https://vercel.com → sign up with your GitHub account.
2. Click **Add New → Project**, select your `resumepilot` repo, click **Import**.
3. Before clicking Deploy, expand **Environment Variables** and add these
   four (copy the names exactly):

   | Name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | from Step 1 |
   | `NEXT_PUBLIC_SUPABASE_URL` | from Step 2 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Step 2 |
   | `SUPABASE_SERVICE_ROLE_KEY` | from Step 2 |

4. Click **Deploy**. After a minute or two, you'll get a live URL like
   `resumepilot-yourname.vercel.app` — that's your live app.

## Step 6 (you, optional): Custom domain

1. Buy a domain (Namecheap, Google Domains, Cloudflare — roughly $10–15/yr).
2. In your Vercel project, go to **Settings → Domains**, add your domain.
3. Vercel will show you DNS records to add at your domain registrar — follow
   their exact instructions (this varies slightly by registrar).

---

## Verifying it works

1. Visit your live URL. You should see the sign-in screen (email magic link).
2. Sign in with your own email, click the link from the email.
3. You should see the consent screen — choose either option.
4. Fill in some resume info, paste a job description, click **Tailor my resume**.
5. If this works, your Anthropic key and Supabase wiring are both correct.
6. If you chose "contributing" on consent, open **Data settings** (header)
   after tailoring — you should see a logged extraction with no personal info.

## If something doesn't work

- **Tailoring fails / 500 error**: almost always the `ANTHROPIC_API_KEY` is
  missing or wrong in Vercel's environment variables. Check Vercel's
  **Deployments → [latest] → Functions → Logs** for the actual error.
- **Sign-in email never arrives**: check spam, and confirm Email auth is
  enabled in Supabase (Step 3.4). Supabase's free tier has a rate limit on
  auth emails — fine for testing, may need a custom SMTP provider before
  real launch volume (Supabase docs cover this under Authentication → SMTP).
- **"Invalid session" on extraction**: usually means the Supabase URL/keys
  in Vercel don't match the project you ran the schema in — double-check
  you copied from the same Supabase project in Steps 2 and 5.

## What's NOT included yet (next steps, not needed to go live)

- **Resume storage UI** — the `resumes` table exists in the schema, but the
  app doesn't yet have a "save/load resume" screen wired to it. Right now
  resume data lives only in the browser tab's memory and resets on refresh.
  This is the natural next feature to add.
- **DOCX export** — current export is PDF via browser print. Real DOCX
  generation needs the `docx` npm package wired into a new API route — see
  product doc Section 9 for the approach.
- **Payments** — not needed under the free + aggregate-data model, skip
  unless you add a premium tier later.
- **Selling the aggregated data itself** — the pipeline collects and stores
  it safely (k-anonymity view included in the schema), but actually
  packaging and selling it to buyers is a business/sales process outside
  the app itself.
