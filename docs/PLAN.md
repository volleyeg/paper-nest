# Paper Nest — the plan

The core idea is speed. Press one button, say it, and close the app. Get anywhere in seconds, and always know where you are, even 40 levels deep.
Rulings: keep the 3D fan of levels; one experience on every device; every panel must look beautiful in light and dark.

## Round 1 — web (no native needed)
1. DONE: Typed dates: "call printer tomorrow 9am @Work" sets the date, time, repeat and square.
2. DONE: Inbox suggestions: up to three suggested squares as coloured chips; one tap files the item, and it learns from past filing.
3. DONE: Jump-to search: type a few letters to find any square by name and path, then glide straight to it.
4. DONE: Stars and recents: one tap back to the places you use most.
5. DONE: A "you are here" depth label, plus back/forward history kept apart from the fan.
6. DONE: Sibling swipe: swipe the open square's header to move to the next or previous square at the same level.
7. DONE (badges; text peek left out, too crowded): Clues on squares: counts, due badges and a peek at the top items.
8. DONE: Type-to-move: "Move to…" by typing a square's name instead of dragging.

## Up next on the web
- DONE: Redo the first-run tour so it shows how the app really works today: tap or pinch to open, tap the circle to finish, tap a task for details, hold to drag or for the menu, swipe a title to the next square, search to jump, typing @square and dates, and the back button.

## Round 2 — iPhone shell (wrapped the same way as Vault)
- DONE: the wrapper app loads the live link (npm run ios:phone on the Mac).
- BUILT (needs Mac build): the Drop — Siri, Shortcuts and the Action Button add to the Inbox without opening the app.
- DONE: sync to the Hero App database (table paper_nest, one private row per person); sign in from View.
- A one-press voice "Drop" from the Lock Screen, Control Center, Action Button and Siri; it saves instantly and is sorted later.
- BUILT (needs the Mac rebuild): real notifications — buzz at the time, then +15/+30/+60 min until done; Done and Snooze buttons on the notification.
- BUILT on branch `widgets` (merge after the Drop + reminders test): widgets: Inbox count, Next up, and quick add.
- DONE: calendar events (read-only) in Today and the week strip, and Plan the day: hold a task and drag it onto a time.
- BUILT on branch `widgets`: share sheet into the Inbox.

## Test list (Eric, on the phone)
- AI: View → bottom line "AI:" should say "ready". Then + on the board → Brain dump with AI → type a few things → Sort it out → Add. In a square: + → List → "packing for a ski weekend" → Make this list with AI. Task details → Suggest steps with AI.
- Talking into Brain dump inside the iPhone app (after the next Mac build; microphone permission).
- Next Mac build (after merging native2): tick on widget, Live Activity, iPhone search; widgets, Control Center add, share sheet, calendar, place reminders, papernest://go links.
- Rapid add, undo/redo, smarter repeats, extra reminders, templates, priorities/start/This evening, headings, saved searches, import, links, shared squares live, sign-up confirm page.

## Still to do (2026-12-17)
- TestFlight setup so others can install the app (tomorrow morning).
- Built but not yet tested on Eric's phone (next Mac build): widgets, Control Center add button, share sheet, calendar, location reminders.
- Voice Drop straight from the Lock Screen / Control Center (today those open the app to add; the voice Drop is on the Action Button and Siri).
- DONE: shared squares update instantly (live connection; 15 s polling stays as a fallback).
- Email-in address: forward an email and it lands in the Inbox.
- Apple Watch app.

### Left over from the competitor research (not built yet)
Web, no Mac needed:
- BUILT (needs OPENAI_API_KEY secret on the paper-nest worker): AI brain dump (say or type → separate tasks with dates, squares, priorities, checked before adding), Suggest steps in task details, Make this list with AI. worker.js serves the app + /api/*, same approach as Vault's ai-proxy (whisper-1 + gpt-4o-mini tool calls, Supabase sign-in checked).
- DONE: templates (Save as template in any list or square menu; use from + ; synced) and Untick everything for reusable checklists.
- DONE: rapid add (box stays open, return adds the next) and undo history (curved arrow for a minute after a change; hold for the list; Redo in the toast). DONE: pinch two rows apart (fingers one above the other) to add a task in between. Not done: shake to undo.
- DONE: repeat every N days/weeks/months/years, "after done" counting, "every year" fixed; extra reminders before the due time (2 days … 15 min).
- DONE: priorities (p1/p2/p3 or !! typed; picker in details; shown on rows; sorts Today), start dates ("starting friday"; dims the row and keeps it out of Today until then), This evening group in Today + quick date.
- DONE: headings inside a list (+ → Heading), saved searches (Search → + Save this search; hold a chip to remove). DONE: one task in two squares (hold a task → Also show in…; ticking either ticks both; hold the copy to go to the original or remove it).
- DONE: import (View → Import tasks: paste a list with indents, or a Todoist/TickTick CSV or text file → new square).
- DONE: links to any square (menu → Copy a link; web #go=… works now, papernest://go/… after the next Mac build).
Needs the Mac build:
- BUILT on branch `native2` (merge before the next Mac build): tick tasks off on the widget, next task as a Live Activity (Lock Screen + Dynamic Island, within an hour of due), iPhone search (Spotlight) of squares and tasks.
- Apple Watch app.
Needs outside services:
- Email-in address; two-way Google/Outlook calendar sync; Slack/Gmail import; letting Claude or ChatGPT add tasks.

## Later
Sync and an account (on an existing database), shared squares, location reminders, Apple Watch, and an email-in address.

- BUILT (needs the Mac build): location reminders — saved places (current spot or address), Arrive/Leave per task, geofences that post the reminder even when the app is closed (max 20).
- BUILT: shared squares — Share with someone (square or list menu) makes an invite link; members sign in or create an account; changes sync every ~15 s (last edit wins per square). Tables paper_nest_squares + paper_nest_members, function pn_join. Not yet: creating an account in the app, live (instant) updates.
- DONE 2026-12-16: Paper Nest moved to its own Supabase project `paper-nest` (ovoaerswrzgedqnfnpju, ca-central-1) with paper_nest, paper_nest_squares, paper_nest_members, pn_join. Create an account added to sign-in. Old paper_nest* tables removed from the Hero App database 2026-12-17. Email confirmation page + app auto sign-in added.

## Your own AI (connector) — built 2026-12-18
- Hold a square → "Let AI see this square". Only switched-on squares (and what's inside them) are visible.
- Connector address: https://paper-nest.ginzgroup.workers.dev/mcp (mcp.js). Tools: list_squares, read_square, add_tasks, set_done.
- Sign-in is Supabase's OAuth 2.1 server; its Allow screen is the app itself (/oauth/consent → /?oauth=id).
- Repeating tasks can't be ticked by the AI yet (their next date is worked out on the phone).
- Test: add the address in Claude (Customize → Connectors → + → Add custom connector), Connect, Allow, then ask "what's on my Errands list?" and "add eggs to Errands".
