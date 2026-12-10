# legacy/ (frozen)

This folder holds the old ACE website (Next.js 15, Tailwind 4), moved here unchanged on 2026-12-09.
It is still the live site, deployed from `main`. Treat it as **read-only reference**: mine it for content (universities, courses, copy, logos)
but do not refactor it or add features to it.

- Run it: `cd legacy && npm i && npm run dev`
- Env it uses: `ADMIN_PASSWORD`, `NEXT_PUBLIC_META_PIXEL_ID`, GA4 id, SMTP vars for `/api/send-email`
- Deploy note: the host (probably Vercel) builds from `ace_group_of_institutions/`. Before `future` merges into `main`,
  change the project's **Root Directory** to `legacy`, or the live site will fail to build.
- `todo.txt` is the old task list. Its exam list (CAT, GATE, NET, RRB, SSC, TNPSC, Puducherry VAO/UDC/LDC, Banking) feeds the new exam taxonomy.
