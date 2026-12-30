# Decisions log

One entry per decision. Newest at the bottom. Never delete an entry; mark it superseded instead.

### D1 · 2026-12-09 · Monorepo with a frozen legacy folder
The old site moved unchanged to `legacy/` on branch `future`. New work goes in `apps/*` and `packages/*` (pnpm workspaces).

### D2 · 2026-12-09 · ~~Exam platform = Vite + React SPA on Cloudflare~~ (superseded by D8)
- The platform is internal and login-gated, so it needs no SSR or SEO. A static SPA on Cloudflare Pages is free, has unlimited static
  bandwidth, works with a CNAME from any DNS host, and avoids the Workers free-plan 3 MB script limit that a Next.js server bundle can hit.
- All authorisation is enforced in Postgres (RLS + `SECURITY DEFINER` RPCs). A tampered client can do no more than the DB allows.
- The website (`apps/web`) may still use Next.js or Astro; that choice is made with the redesign.

### D3 · 2026-12-09 · Separate Supabase project for the exam platform
This isolates student and exam data from the public website. The free plan allows two projects: `exam-prod` and `exam-staging`.
The website probably needs no database (forms can email). If it does, revisit this (Pro plan, or share prod with strict schemas).

### D4 · 2026-12-09 · Answer keys in a non-exposed `private` schema
PostgREST cannot reach them at all; they are read only inside `SECURITY DEFINER` functions. This is defence in depth on top of RLS.

### D5 · 2026-12-09 · Question versions are immutable; tests pin a version
Editing a question never changes past results. Key corrections for one test are per-test overrides, followed by a regrade.

### D6 · 2026-12-09 · Storage: Supabase Storage first, Cloudflare R2 (optional) for backups
Question images go in Supabase Storage (1 GB free, RLS-aware). Nightly `pg_dump` goes to R2 (10 GB free).
R2 for images only if storage grows past the free tier.

### D7 · 2026-12-09 · Google sign-in only in production; people are pre-registered
Anyone can own a Google account, so a login grants nothing by itself. Access comes from an admin-created `people` record
(matched by email on first login) or from admin approval of a pending request. The email/password provider is enabled **only** in local and CI, for automated tests.

### D8 · 2026-12-09 · One repo, Next.js everywhere, hosted on Vercel (supersedes D2)
- Owner's choice: Vercel hosting and Next.js for all apps. The website and the exam platform stay **separate apps and separate Vercel projects**
  (`ace-web`, `ace-exam`, plus `legacy` until cut-over) inside **one monorepo** that shares `packages/ui`, lint and TS config.
- They are not one Next.js app: a separate origin isolates cookies and CSP, the public site's deploys and marketing scripts (GA4, Meta Pixel)
  never touch the exam app, and one app's outage or bad deploy cannot take down the other.
- The security model is unchanged: Next.js server code acts as the signed-in user, so Postgres RLS and RPCs remain the enforcement layer.

### D9 · 2026-12-09 · Evaluation is teacher-triggered by default
Nothing is graded at save or submit. After the test closes for everyone, the teacher clicks **Start evaluation**, reviews (and fixes keys,
re-evaluates), then clicks **Release results**. *Instant* evaluation stays available as a per-test option (forced for practice tests).
Grading code exists only in SQL, so students can neither call it nor read it.

### D10 · 2026-12-09 · No import of student responses
Students always answer online. Teachers import questions with their answer keys from Excel. The earlier offline-response import is dropped.

### D11 · 2026-12-09 · Answer secrecy is tested, not assumed
Canary strings in keys and explanations, correctness-blind save responses, an allow-list for student payload fields, and random option ids
(TEST-PLAN SEC-15 to SEC-19).

### D12 · 2026-12-09 · Prior prototype reviewed; features folded in, code not reused
`aceexam` (Aug 2025) turned out to be a sign-in-and-sidebar prototype with no exam logic. From it and the OMR vendor templates we added:
exam categories as a first-class grouping, a staff dashboard with a "Needs your action" queue plus a Results hub, and TNPSC-style
"Answer not known" (option E) with a blank penalty. OMR result import is deferred, pending the owner's decision. Details: PLAN §13.

### D13 · 2026-12-09 · The 2025 app (`institute_exam_software`) reviewed: features kept, design replaced
It worked, but it leaked every answer key to the browser, scored in the browser, let users make themselves admin and committed its
service-role key. We keep its features (bilingual English/Tamil with a switch, smart question selection, reject with a reason, progress summary,
legacy CSV headers) and design out each failure (PLAN §13 table). Bilingual moves into v1, which revises an earlier default.

### D14 · 2026-12-10 · Brand comes from AceSlide; exam mockup v3 is the branded skeleton
The owner pointed to `~/Documents/ClaudeProjects/AceSlide` as the brand source. The exam platform uses its name (ACE Institutes), logo,
colours and three type families, and reuses its lockup and calendar components (ticket cards dropped at the owner's request; students see only their own course). Mockup v2 (structure) was approved; v3 only
restyles it (`docs/exam-platform/mockup.html`; v1 and v2 were kept beside it, then removed on 2026-12-10). Logo files are copied to `packages/ui/brand/`.
Two screen-only adjustments: darker reds (`#D93A2B`, `#C8321F`) wherever small text meets red, and status colours from the brand tints.

### D15 · 2026-12-10 · One repo for everything; the main domain serves the website, a subdomain serves exams (confirms D8)
- This repo (`ace_website`) is ACE's main repo: the public website and the exam platform both live here. Other repos, such as the 2025 app
  `institute_exam_software`, are reference only.
- Domains (the owner asked for this split and left the app structure to us):

  | Address | Serves | Vercel project |
  |---|---|---|
  | `www.acegroupofinstitute.in` | Public website | `legacy` until cut-over, then `ace-web` |
  | `acegroupofinstitute.in` | Permanent redirect to `www` | Same as the line above |
  | `exam.acegroupofinstitute.in` | Exam platform | `ace-exam` |

- **Two Next.js apps, not one app that routes by host name.** We considered one app with middleware rewrites per host and rejected it:
  - The exam login cookie is host-only on `exam.`, so it is never sent to the website and its analytics.
  - GA4 and Meta Pixel load only on the website. The exam app has no third-party scripts and keeps a strict CSP.
  - A website deploy can't break a live exam. Each app builds only when its own folder or a shared package changes.
  - The website stays static and fast; the exam app is fully dynamic. Neither has to compromise for the other.
- Shared through `packages/`: brand tokens, logo, fonts, lint and TypeScript config. Not shared: auth, the Supabase project, environment
  variables, analytics.
- The two apps meet only through links. The website links to `exam.` ("Online tests"). The exam sign-in's privacy link points to the
  website's privacy page, which Google also requires on an authorised domain before the sign-in app can be published.

### D16 · 2026-12-10 · Exam mockup v3 approved as the build reference
The owner approved `docs/exam-platform/mockup.html`: the branded v3, with the Countdown dashboard and the exam-desk sign-in. Each screen fills
the window, and a floating arrow steps through them. Phases 1 to 6 build their screens to match it.

### D17 · 2026-12-11 · Exam UI uses native elements and brand recipes, not shadcn/ui
Phase 1 builds its controls as a few small components in `apps/exam/src/components/ui` (button and chip class recipes, a `<dialog>` modal,
a pending-aware submit button) on top of the `@ace/ui` tokens. Native `<dialog>` and `<select>` give focus trapping, Escape and keyboard
use for free, so there is no Radix dependency, and the look is the approved mockup's rather than shadcn's restyled defaults.
Revisit if a later phase needs a complex widget (combobox, date range) that native elements cannot do well.

### D18 · 2026-12-11 · Question content: react-markdown + KaTeX behind rehype-sanitize; Excel via read-excel-file
Question text is markdown rendered by `react-markdown` with `remark-gfm` and `remark-math`, then `rehype-sanitize`, then `rehype-katex`
(the sanitiser sees only the author's markdown; KaTeX's trusted output is added after it). Raw HTML is never rendered and images come only
from the private bucket. XLSX import uses `read-excel-file` (first sheet, computed formula values) and the template uses `write-excel-file`,
both maintained and dependency-light, instead of SheetJS (whose npm package is stale; current builds ship from its own CDN).

### D19 · 2026-12-15 · Reports are SQL RPCs over first attempts; CSV is a route handler with a BOM
Every report (`report_test`, `report_items`, `report_person`, `report_batch`) is one `SECURITY DEFINER` RPC that checks access itself
and reads first attempts only, so it can never disagree with ranks or the evaluation screen. Before a test is evaluated they return
submission counts and nothing else. Charts are server-rendered HTML/SVG with no chart library (one series each, a table view beside them).
The student table's CSV comes from `/t/tests/:id/report/export`, a route handler that calls `report_test` as the signed-in user:
UTF-8 with a BOM for Excel and Tamil, RFC 4180 quoting, and text cells that start with `= + - @` prefixed with `'` (CSV injection).

### D20 · 2026-12-25 · TNPSC preset values stand as placeholders
The owner accepts the current TNPSC preset (+1.5 / 0, option E, −0.5 for blank) for v1. The values live in `public.marking_presets()`
and can be changed later in a new migration, and teachers can always override marks per test, so this no longer blocks anything.

### D21 · 2026-12-25 · Owner answers on cheating, release, review, language and location
- **Assume students will try to cheat.** The owner's early "not our concern" answer applied to the first trial test only and is
  withdrawn. Security stays strict: nothing about answers reaches a student before release (SECURITY-REVIEW A1 stays High), and
  behaviour events are kept so stronger anti-cheating (proctoring options, per-test settings) can be added for later batches.
- **No manual evaluation step.** Teachers never have to click "Evaluate" or "Release". When a test is scheduled, the teacher also sets
  its results publication time (`results_release_at`, default: latest close + 30 min; example: a 30-minute test open 16:00-18:00
  publishes at 18:30). Students start at any time inside the window. At the publication time pg_cron grades every attempt and
  releases. The evaluation screen stays for exceptions only: fixing a key or dropping a question (re-grades and re-publishes
  automatically) and publishing early or holding results back.
- **At release, students see their score and the full review:** their answer and the correct answer for every question (explanations
  too, where written). The owner's "marks only" answer is overridden by this decision; `solutions_visible` stays on by default.
- **The mark report must be downloadable.** The Phase 6 CSV export covers this.
- **Language:** one course uses English or Tamil; every other course is English only. Per-question Tamil fields stay optional; no change.
- **Location:** most students take tests from home on their own devices; nothing is restricted by IP or place.
- **Sample papers:** a full question set, answer key and student answer sheet will come from Madhan (owner action).

### D22 · 2026-12-25 · Security review fixes: reopen, images and sign-in rules
- An attempt cannot be reopened once its student could see the solutions (`SOLUTIONS_SEEN`), nor on an archived test.
  To give such a student another go, hide solutions first.
- Which images a student may open comes from the question text on the server: stem and option images while writing,
  plus explanation images once solutions are visible. A name listed in `media` but referenced nowhere is never served to students.
- Only Google sign-ins claim or create people unless `private.settings.email_links = on`, which only the local/CI seed sets.

### D23 · 2026-12-30 · Loading skeletons on every page; not-found pages answer 200
- Every page has a `loading.tsx` skeleton and the root layout shows a top progress bar, so slow Supabase round trips never
  look like a dead click. Action buttons show a spinner through `aria-busy`.
- Cost: a page streams behind its skeleton, so when it finds a record missing or forbidden (`notFound()`) the HTTP status
  is already `200`. The person still gets the not-found screen with no data, and Next.js adds `noindex`. Access stays
  enforced by RLS; E2E checks the not-found screen instead of the status. Route handlers (CSV exports) still return `404`.

### D24 · 2026-12-30 · Question import: one-answer template; names fixed on screen
- The template carries only what a one-correct-answer question needs (categories, subject, topic, difficulty, question,
  options A–D, correct, explanation), with fixed_order and the Tamil columns at the far right. Type, tags, numeric range
  and options E–F are still read when a file has them.
- Unrecognised names are grouped (one entry per name, with its row count) and fixed once for every row: match to an
  existing name (closest suggested), or, for admins, create the subject or topic. An unknown exam category is matched or
  left out; categories are still added on the Taxonomy page. The import itself no longer creates topics.
