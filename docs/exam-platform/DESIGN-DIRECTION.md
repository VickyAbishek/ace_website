# Exam platform: design direction (mockup v2)

Written before the v2 mockup was built, following the `frontend-design-direction` skill. The mockup is
`mockup.html` (earlier versions were removed on 2026-12-10; only the current one is kept).
This direction is interim: it gives way to the ACE design system once the brand folder arrives (ROADMAP workstream C).

## Contract
| | |
|---|---|
| Product surface | Internal exam platform (`apps/exam`): sign-in, student, teacher and admin screens |
| Student's job | See what is open now, take the test without losing an answer, read the result when released |
| Teacher's job | Clear the "needs action" queue: build, publish, evaluate and release tests; fix keys |
| Admin's job | Approve or reject people who signed in, and put them in batches |
| Primary action | Student: **Resume / Start test**. Teacher: the next lifecycle step of a test (Publish, Start evaluation, Release) |
| Hierarchy | Student: open tests, then upcoming, then history. Staff: needs-action queue, then live, then upcoming |
| Target viewports | `390x844` (students mostly use phones) and `1440x900` (staff use desktops) |

## Direction
1. **Purpose:** run a fair test end to end, with the answer key never reaching the student.
2. **Audience:** students preparing for TNPSC, SSC, banking, NEET and GATE (16–30, Tamil or English, often on low-end Android phones and patchy data); teachers who use it every day on a desktop.
3. **Tone:** exam-hall utilitarian. Student screens are calm and roomy; staff screens are dense, quiet and easy to scan; the exam screen has no decoration at all.
4. **Memorable detail: the OMR bubble.** Real TNPSC and SSC papers are OMR sheets, so every answer choice is a bubble the student "shades" in ink. The same bubble appears everywhere: options, the question palette ("answer sheet"), the result review (your bubble vs the correct one), the import preview and the editor, where the teacher shades the correct option to set the key.
5. **Second detail, for staff: the lifecycle rail.** Every test shows where it is: Draft → Scheduled → Open → Closed → Evaluated → Released. It appears as a mini rail on list rows and a labelled rail on the test pages, so "what do I do next" never needs reading.
6. **Constraints:** Next.js + Tailwind later; this mockup is one static HTML file. WCAG AA contrast, 44 px touch targets, visible focus, reduced motion respected, Tamil text in Noto Sans Tamil, tabular numbers for timers and scores.

## Reference observations behind the choices
- TCS iON and NTA exam screens (what these students practise on) use a right-hand question palette with answered / not answered / marked states. Kept, so the real exam feels familiar, but states differ in **shape** (dashed ring, solid ring, filled, corner flag) as well as colour.
- OMR sheets: bubbles shaded in dark pencil. Hence the ink-filled bubble rather than a green tile.
- The plan's lifecycle (PLAN.md §7) has exactly six stages plus "needs re-evaluation"; the rail mirrors it one-to-one.
- Brand tokens from `docs/PROJECT.md`: red `#D6232A` is kept for the brand mark and the one primary action per screen; navy `#0F1E3D` is the ink. The warm off-white page is cooled slightly (`#F6F4EF`) and status colours (green, amber, purple, blue) keep the palette from being one warm hue family.

## Content states (each is drawn on the "Screen states" page of the mockup)
| State | Trigger | Visible feedback | Safe next action |
|---|---|---|---|
| Loading | Dashboard opened on a slow connection | Skeleton keeps the final layout and card sizes; after 10 s "Still loading" | Retry |
| Empty | Student has no tests assigned; teacher's bank has no questions | Says why it is empty | Student: refresh or call the office. Teacher: import from Excel or add a question |
| Error | An answer save fails; a page fails to load | Names what failed (e.g. "Q 37 not saved yet") and that the answer is kept on the device | Automatic retry plus a manual Retry |
| Partial | Results released but a question was dropped; some questions have no explanation | Shows what is available and labels the gaps | Nothing required; the label explains |
| Success | Test submitted; results released | Confirms with time and counts | Back to dashboard; teacher can Unrelease |
| Permission | Unapproved sign-in, rejected sign-in, a test not assigned to the student, a teacher opening another teacher's test | Says where the boundary is and who controls it | Sign out, call the office, or ask an admin |

## v3: the ACE Institutes brand (2026-12-10)
`mockup.html` is now v3: the approved v2 structure restyled with the brand from AceSlide (PROJECT.md § Brand, DECISIONS D14).
- **Lockup** on every top bar: logo + condensed "ACE" + red rule + "INSTITUTES", then the product label "Exams".
- **Open tests: Countdown** (owner's pick, 2026-12-10, from three options). The test in progress is one panel with a red ring that empties as time runs out; on phones the ring sits above the text.
- **Sign-in: the exam desk** (owner's pick, 2026-12-10, after two rounds; made with Anthropic's frontend-design skill). Left: a flat illustration of an exam desk seen from above (OMR answer sheet with numbers and lettered bubbles, red pencil, stopwatch, eraser, book with the ACE mark, on a stitched desk mat). Right: logo, Google sign-in, help line. One arrival moment: the pencil shades question 5 and lifts away; skipped when reduced motion is on. On phones the desk fills the top of the screen, zoomed so the whole answer sheet, pencil and stopwatch show, and the form rises over it as a white sheet with rounded top corners; the Google button stays on the first screen down to a 375 × 667 phone.
- **Tear-off calendar** tiles for upcoming tests; **admit card** for test instructions.
- **Students see only their own course.** Sign-in shows no course list (the portal covers many govt and entrance exams, and a student enrolled in one course has no reason to see others); the brand panel shows a shaded OMR column instead. Student screens never name another course.
- Navy staff sidebar; condensed numerals for timer, scores and stats; serif page titles.
- Kept from v2: OMR bubbles (now in brand navy), answer-sheet shapes, lifecycle rail, all content states.

## Viewing the mockup
Each screen fills the whole window, as it would in the app. A floating arrow at the bottom right steps to the next screen, and a smaller back arrow and the ← → keys step either way; the counter shows where you are (hidden on phones). Links like `mockup.html#t-report` still open a screen directly.
