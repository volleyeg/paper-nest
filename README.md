# Paper Nest

A nested to-do and reminders app: coloured liquid squares on an endless board, pinch to go in, with endless nesting.

- `public/index.html` is the whole app for now: one file, no build step.
- Every push to `main` goes live on Cloudflare as a Worker serving `public/`, set up in `wrangler.jsonc`.
- `docs/PLAN.md` is the one ordered list of work.
