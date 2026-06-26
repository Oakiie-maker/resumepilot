# ResumePilot — Product Document

## 1. Overview

**ResumePilot** helps job seekers build a professional resume and tailor it to a specific job description using AI — without the scope creep of job search or application tracking. The product does one thing well: turn a user's raw career information into a polished, ATS-friendly, role-specific resume and cover letter, fast.

**Non-goals:** job board integration, application tracking, interview prep, salary data. Resisting this scope is the product's edge — most competitors (Teal, Rezi, Jobscan) try to be a full job-search suite and dilute the core resume experience.

**Business model:** the app is free to use, with no subscription. Monetization comes from aggregated, anonymized insights derived from resume and job-description content (see Section 11) — not from individual users' identifiable data. This is a deliberate choice over selling identifiable leads (e.g., to recruiters), which carries materially higher legal and trust risk for comparatively little early-stage benefit. See Section 11 for the full model.

---

## 2. Target user & problem

- **Who:** active job seekers applying to multiple roles, especially across different sub-fields or seniority framings (e.g., a PM applying to both "Product Manager" and "Senior PM, Growth" roles).
- **Problem:** writing one resume that works for every application is a losing strategy against ATS keyword matching and human skimming. Manually re-tailoring a resume per job is tedious and easy to get wrong (overclaiming, awkward keyword stuffing, inconsistent formatting).
- **Why now:** ATS adoption is near-universal at mid-size+ companies; keyword/skill matching increasingly gates whether a human ever sees the resume.

---

## 3. User flow

1. User enters personal info once (name, contact, links).
2. User fills in education, experience, skills, certifications, projects — this becomes their **master resume**, stored and reusable across applications.
3. For a specific application, user pastes the job description (and optionally company name).
4. AI analyzes the JD and the master resume, then produces:
   - A rewritten professional summary targeted to the role
   - Rewritten experience bullets (same underlying facts, sharper framing/verbs, alignment to JD language)
   - A list of the user's skills that match the JD ("matched skills")
   - A list of JD keywords/skills the resume doesn't currently cover ("missing keywords") — flagged for the user to add *only if true*
5. User reviews the AI output side-by-side with the original (toggle, not silent overwrite), generates a cover letter from the same inputs, picks a template, and exports as PDF or DOCX.
6. The tailored resume is saved as a variant of the master resume, so the user can return and re-edit without starting over.

---

## 4. Core features (MVP)

| Feature | Description |
|---|---|
| **Resume builder** | Structured forms for personal details, education, experience (with bullet-level editing), skills, certifications, projects. Live preview alongside the form. |
| **AI resume tailoring** | Paste a JD → get a tailored summary, rewritten bullets, matched skills, missing keywords. Original content is never silently lost — tailoring is a reviewable layer on top of the master resume. |
| **Cover letter generator** | One-click generation from resume + JD + company name. Editable before export. |
| **Templates** | Professional, Modern, Minimal — single-column, ATS-safe layouts (no tables/columns/graphics that confuse ATS parsers). |
| **Export** | PDF (direct) and DOCX (editable in Word). |
| **Resume storage** | Save master resume and named tailored variants ("Resume — Acme Corp PM role"); edit any of them later. |

### Explicitly out of scope for MVP
- Job search / job board scraping
- Application status tracking
- LinkedIn profile import (nice-to-have for v2)
- Multi-page / academic CV support (v2)

---

## 5. AI tailoring — design principles

This is the feature users are actually paying for, so its behavior needs to be trustworthy, not just impressive:

1. **Never invent facts.** The AI rewrites framing and verb choice; it does not add employers, metrics, or skills the user didn't provide. Missing keywords are *surfaced to the user*, never silently inserted.
2. **Reversible by default.** Tailoring produces a variant the user can toggle on/off against their original content — never an irreversible overwrite.
3. **Same bullet count in, same bullet count out.** Keeps the rewrite anchored to the user's actual experience rather than padding.
4. **ATS-safe output only.** Single-column layout, standard section headers, no text-in-images, no tables for layout — across all three templates.

**Risk to manage:** AI resume tools have a real failure mode where users end up with resumes that subtly overstate their experience because it's easy to accept AI suggestions without scrutiny. Mitigating this (clear "matched" vs "missing — verify before adding" labeling, side-by-side review before export) is a trust feature, not a nice-to-have.

---

## 6. Templates

All three are single-column and ATS-parseable by construction:

- **Professional** — serif headers, navy section rules, conservative spacing. Best for corporate, finance, legal, government roles.
- **Modern** — sans-serif throughout, slightly bolder section labels, subtle color accent. Best for tech, startups, marketing.
- **Minimal** — black and white, maximum whitespace, no color. Best for academic, design portfolios (paired with a separate portfolio link), or roles where the resume itself shouldn't compete with a portfolio.

---

## 7. Export: PDF vs. DOCX

- **PDF** is the default and recommended export — guarantees the layout the user reviewed is exactly what's submitted, and is what most ATS and recruiters expect.
- **DOCX** is offered because some employers explicitly require Word format, and some users want to do further manual editing. Implementation note: DOCX generation requires building real Office Open XML (not just renaming an HTML file) to avoid garbled formatting in Word — see Section 9.

---

## 8. Data & privacy

Resumes contain PII (full name, contact info, work history) and sometimes implicitly sensitive data (employment gaps, visa status mentioned in a JD). Given the business model relies on using this data (Section 11), privacy design isn't a checkbox — it's load-bearing.

- **Consent is explicit and upfront**, not buried in a ToS. At signup, the user sees plainly that anonymized, aggregated patterns from their resume/JD content (skills, titles, keyword trends — never their name or contact info) may be used to power insights products sold to third parties. This is a toggle the user actively confirms, not a pre-checked box.
- **Opt-out is real and easy.** A user can disable data use for aggregation at any time from account settings; this stops future contributions but doesn't retroactively un-aggregate already-pooled stats (which, if done correctly, can't be traced back to them anyway — see Section 11).
- **No resale of identifiable data.** Personal info (name, email, phone, employer names in some cases) is never included in anything sold externally. This is a hard line, not a configurable setting — selling identifiable profiles is a different business with different legal obligations (see Section 11).
- **No training on personal data without separate consent.** If a future version uses usage data to improve the AI model itself, that's a distinct opt-in from the aggregation-for-insights consent, since it's a different use with different implications.
- **Retention:** job descriptions pasted in are anonymized/aggregated soon after use and not retained in identifiable form longer than needed for the tailoring session, unless the user explicitly saves the tailored variant.
- **Deletion:** account + data deletion should be straightforward and complete for identifiable data. Already-aggregated, anonymized statistics are not user-specific by design, so they aren't part of a deletion request — this should be stated plainly in the privacy policy so it isn't a surprise.
- **Compliance note:** this section reflects product-design intent, not legal advice. GDPR (EU users) and CCPA (California users) impose specific requirements around disclosure, the right to opt out of "sale" of personal data, and what counts as sufficiently anonymized. A privacy lawyer should review the actual consent flow and privacy policy language before launch — what counts as truly "anonymized" (vs. just de-identified but re-identifiable) is a real legal distinction, not just a technical one.

---

## 9. Technical notes for implementation

- **Tailoring/cover letter generation:** LLM call (e.g., Claude) with structured JSON output — see prototype for a working prompt pattern that constrains the model to (a) match existing bullet count, (b) not fabricate metrics, (c) separate "matched" from "missing" keywords rather than blending them.
- **PDF export:** straightforward — render the resume view and use a print-to-PDF path (browser print, or a server-side headless-Chrome/wkhtmltopdf render for consistent output across devices).
- **DOCX export:** needs a real OOXML generator (e.g., the `docx` npm library or `python-docx`) mapped from the same structured resume data model used for the preview — not an HTML-to-DOCX conversion, which tends to produce bloated, inconsistently-formatted Word files.
- **Data model:** keep "master resume" and "tailored variants" as separate records that reference a shared base, so a user editing their master experience can optionally propagate updates to variants rather than forking permanently.

---

## 10. Prototype

A working end-to-end prototype (resume builder → AI tailoring → live preview → cover letter → PDF export) was built alongside this doc, using the Professional template, to validate the core flow before further investment. Key things it validates:

- The tailoring prompt reliably returns structured, bounded output (no runaway fabrication) when explicitly constrained.
- A side-by-side "tailored vs. original" toggle is the right trust mechanism — users should never feel the AI silently rewrote their resume.
- Live preview-while-editing (rather than a multi-step wizard) matches how people actually think about resumes as a single visual document.

---

## 11. Monetization: aggregate insights model

### 11.1 What gets sold

Not individual data. The product (Section 4) stays completely free with no paywall. Revenue comes from a separate insights product built on top of pooled, anonymized patterns across all users:

- Skill-demand trends by role/industry/region over time (e.g., "% of 'Data Analyst' postings requiring Python, by quarter")
- Title and seniority-framing trends (e.g., how often "Growth PM" vs. "Product Manager, Growth" appears)
- Keyword-gap patterns (in aggregate: which skills job seekers most commonly lack relative to JD requirements in a given field)
- Resume-writing pattern trends (in aggregate: which summary/bullet phrasing patterns correlate with which industries)

**Buyers:** HR tech companies, recruiting agencies, career coaching platforms, workforce researchers, possibly universities/career centers. This is the same category of product Glassdoor, Indeed, and LinkedIn already sell ("hiring trends," "talent insights," "economic graph" data) — there's an established market and established willingness to pay.

### 11.2 What never gets sold

- Names, emails, phone numbers, links (LinkedIn/portfolio URLs), addresses
- Any single user's resume or cover letter content, in raw or lightly-modified form
- Anything granular enough that a buyer could plausibly reconstruct who a specific person is (see k-anonymity note below)

### 11.3 How anonymization actually has to work

This is the part that's easy to get wrong by being too casual about it. Stripping the name off a resume is not sufficient anonymization — if you report "a 34-year-old VP of Engineering in Boise, Idaho uses these 5 skills," that's likely one identifiable person even with the name removed.

The aggregation pipeline should enforce, at minimum:
- **k-anonymity threshold**: never publish or sell a statistic derived from fewer than some minimum N (e.g., 25–50) underlying records in that exact slice (role × region × seniority, etc.). If a slice has fewer than N people, it gets rolled up into a broader bucket (wider region, broader title family) or suppressed entirely.
- **No free-text passthrough.** Aggregate products report *statistics about* text (keyword frequencies, phrase pattern categories), never excerpts or paraphrases of any individual's actual resume/JD text.
- **Separation of identity and content at ingestion.** Personal info (name/contact) should be stored separately from the resume content used for aggregation, ideally keyed by an internal ID with no join path exposed to the analytics/aggregation pipeline.

### 11.4 Why this model over the alternatives (recap)

| | This model (aggregate insights) | Selling identifiable leads |
|---|---|---|
| Legal bar | Lower — true anonymization generally falls outside strict PII-sale rules | Higher — explicit consent, opt-out-of-sale mechanisms (CCPA), DPAs with buyers |
| Trust/PR risk | Low if disclosed clearly | High — this is what users mean by "they sold my data" |
| Time to meaningful revenue | Slower — needs real volume (thousands of users) before stats are dense enough to sell | Faster, but front-loaded legal/compliance cost |
| Buildable solo/early | Yes | Not advisable without legal counsel first |

### 11.5 Practical sequencing

1. **Launch** with the consent toggle live from day one (Section 8) — even before you have enough volume to sell anything. Retrofitting consent after the fact, once you have user data already collected without it, is the scenario that creates real legal exposure.
2. **Instrument aggregation early** (the pipeline in Section 12) even while volume is small — it's much easier to build the anonymization-safe pipeline from the start than to bolt it onto raw stored data later.
3. **Don't sell anything until k-anonymity thresholds are comfortably met** across the slices you'd report on. Selling from thin data both risks re-identification and produces stats too noisy to be worth paying for anyway.
4. **Revisit recruiter-lead monetization (Option 3) only later, if at all**, and only with separate, explicit, opt-in consent and legal review — it is a genuinely different product with different obligations, not a natural extension of this one.

---

## 12. Technical notes: aggregation pipeline

This is additive to Section 9 — the same backend that handles AI tailoring also needs an aggregation path:

- **Ingestion-time separation:** when a resume or JD is saved, personal-info fields and content fields go to logically separate tables/stores from the start (e.g., a `users`/`profiles` table with identity, vs. a `resume_content` table keyed by an internal ID with no name/email column). This makes "never expose identity to the analytics layer" an architectural property, not a policy you have to remember to enforce.
- **Extraction, not storage of raw text, for aggregation:** a batch job periodically processes new resume/JD content into structured signals — skill mentions, title strings (normalized), keyword frequencies — and writes *those* into a separate aggregation store. The aggregation store should not contain full free-text content at all, only extracted/structured signals, so there's nothing to leak even if that store were exposed.
- **k-anonymity enforcement at query time:** the layer that serves insights (internal dashboard or external data product) checks underlying N before returning any sliced statistic, and suppresses or broadens any slice below threshold (Section 11.3). This logic belongs in the serving layer, not just "best effort" at reporting time.
- **Consent flag propagation:** a user's consent state (Section 8) needs to gate whether their records enter the aggregation extraction job at all — checked at the extraction step, not just at the UI level, so a revoked consent reliably stops future contribution.
- **Stack suggestion:** this doesn't need a heavy data-engineering stack at MVP scale — a scheduled serverless function (or simple cron job) doing extraction into a separate Postgres table/schema is enough until volume is large enough to justify a real warehouse (e.g., BigQuery/Snowflake) for the insights product itself.

---

## 13. Open questions for next iteration

 (current prototype) or multi-pass (e.g., a separate ATS-keyword-density check after the rewrite)?
- How much should the product warn users about over-tailoring (resumes that read as obviously keyword-stuffed to a human reviewer, even if they pass ATS)?
- Is LinkedIn import worth the OAuth/scraping complexity for v2, given it would significantly reduce the data-entry friction in step 1–2 of the flow?
- What's the minimum viable user volume before aggregate insights are dense/reliable enough to actually sell, and is there a bridge revenue source (e.g., a later optional premium tier) worth keeping open while volume builds?
