# Paper Nest connector — store submissions (prepared 2026-12-18)

Everything both stores ask for, ready to paste. Eric submits; neither store accepts a submission from an outside tool.

## Shared answers

| Field | Answer |
|---|---|
| Name | Paper Nest |
| Server URL | https://paper-nest.ginzgroup.workers.dev/mcp |
| One-liner (≤200) | Read, add and tick off tasks in the Paper Nest lists you choose — your nested to-do lists, from any chat. |
| Documentation URL | https://paper-nest.ginzgroup.workers.dev/connect |
| Privacy policy URL | https://paper-nest.ginzgroup.workers.dev/privacy |
| Support contact | ginzgroup@gmail.com |
| Company | GinzGroup Inc. — https://paper-nest.ginzgroup.workers.dev |
| Icon | public/icon-512.png (served at /icon-512.png) |
| Categories | Productivity; Task management |
| Auth | OAuth 2.1 (Supabase OAuth server, dynamic client registration). No client ID/secret to enter. |
| Reads/writes | Both. Reads ticked lists; adds tasks; ticks/unticks tasks. Never deletes. |
| Underlying API | Our own (Supabase project paper-nest, ovoaerswrzgedqnfnpju). |
| Health data / sponsored content | No / No |

### Description (≤2,000)

Paper Nest is a to-do app where lists nest inside each other like squares within squares. This connector lets your AI work with the lists you choose.

When you connect, you sign in with your Paper Nest account and tick which lists the AI may see. Ticking a list includes every list inside it; anything you leave unticked stays private. You can change this at any time in Paper Nest.

Once connected, you can ask things like:
- "What's on my Errands list?"
- "Add milk, eggs and bread to Errands."
- "Add 'call the plumber' to Home, due tomorrow at 9."
- "Tick off milk on Errands."

The connector can list your ticked lists, read their tasks (with due dates, priorities and notes), add tasks, and tick or untick tasks. It cannot delete anything, and it cannot see lists you did not tick. Changes appear in Paper Nest the next time you open it, on the web or iPhone app.

### Tools

| Tool | Title | Read-only | Destructive | Open world |
|---|---|---|---|---|
| list_squares | List squares | yes | — | no |
| read_square | Read a square | yes | — | no |
| add_tasks | Add tasks | no | no | no |
| set_done | Tick or untick a task | no | no | no |

Justifications: the two read tools never change data. add_tasks only appends; set_done is reversible (untick). None reach the public internet.

### Test prompts and expected results (reviewer account)

1. "List my Paper Nest squares." → Home, Home › Errands, Work (and the lists inside them) with open counts.
2. "What's on my Errands list?" → the Errands tasks with [ ] / [x].
3. "Add 'buy batteries' to Errands." → "Added to Home › Errands: buy batteries."
4. "Tick off buy batteries in Errands." → "Ticked off "buy batteries" in Home › Errands."
5. "What's in Health?" (an unticked list) → explains it can't see that square and lists the ones it can.

### Reviewer test account (Eric creates — no MFA, must not expire)

- Email: a dedicated inbox (e.g. a new Gmail) — confirm it once, then never sign in with MFA.
- Sign in to the web app once so the sample lists are saved, then connect once and tick Home and Work.
- Put the email and password ONLY in the store portals' reviewer fields, never in this repo.

## Claude — Connectors Directory

Where: claude.ai/directory/manage → Submit new → MCP connector (needs a paid Claude plan).
Steps the portal asks for, in order: Connection (paste the server URL) → Tools (synced; all four have title + annotations) → Listing (table above) → Use cases → Company → Authentication ("Required", OAuth, leave client ID/secret empty — dynamic registration) → Data handling → Test & launch (reviewer account + "I've run every tool as a custom connector") → Compliance (7 boxes) → Submit.
Before submitting: add the server as a custom connector in Claude and run all four tools once.

## ChatGPT — Plugin directory

Where: platform.openai.com → Plugins → new plugin → With MCP (remote server).
First: complete individual or business identity verification in the OpenAI Platform dashboard for "GinzGroup Inc." (or Eric's name). Use a project with global (not EU) data residency.
Fields: name, logo, description, company URL, privacy policy URL, server URL + auth (OAuth, dynamic registration), tool scan, test prompts + expected responses (above), reviewer account, countries.
Before submitting: test it in ChatGPT developer mode (Settings → Apps → Advanced settings → Developer mode → Create app with the server URL) and run all four tools.

## Open questions for Eric
- Support email: ginzgroup@gmail.com OK, or a Paper Nest address?
- Privacy policy promises deletion within 30 days of an emailed request — OK?
