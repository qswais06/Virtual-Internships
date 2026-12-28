# Where Launch night stands

Last updated: December 28, 2026, by Claude at the end of Qais's session.

For Sami, and for any AI agent that opens this project after a pull. It says what the app does today, what was decided, what was turned down, and what is still open.

**For agents: read this file first, then `AGENTS.md` for where things live in the code.** `HANDOFF.md` is history from December 27. Its list of what Sami wants and Sami's working rules still count. Its description of the app does not. When the files disagree, this one is newer.

**Before you push, update this file**: the date, what changed, and anything that was decided.

## After you pull

1. Run `npm install`. There are new packages.
2. Restart the app. New tables and columns are added by themselves on the first request. Nothing is deleted.
3. Compare your `.env.local` with `.env.example`. The Launch night voice no longer uses `OPENAI_API_KEY`. The Retell values are new and optional.
4. For the free voice, run `npm run voice:local` once and restart. It downloads 92 MB from huggingface.co. **On Windows it only downloads the voice. Recording new lines needs a Mac.** Nobody has tried the free voice on Windows yet.
5. Make a new team in `/admin` to try things. Day 2 work from teams made before this version was not tested with it.
6. Use Chrome on a computer, with sound on and the microphone allowed.

## The app today

A student works for three days on one story. Rasif, a made up sneaker shop in Amman, had 180 pairs of a shoe and sold 300. The next launch is coming.

### Day 1: learn it

- Six pages: the road of an order, the slow page, the last pair, paid twice, the gate, and the rush.
- The mentor reads each page with the student out loud, with an everyday comparison, code, and a board the mentor draws on while talking.
- Nothing is locked. A student can stop, ask, draw, or jump to any second and come back.
- Students can select words to highlight them, add a note, or have them drawn or explained.
- 24 exercises. **New: seven of them are guided coding.** The mentor explains a small step and shows the same idea somewhere else. The student writes the line and checks it. Hints, and then the line itself, come only when the student asks.
- The functions they write here are the ones they need again on Day 2.

### Day 2: solve it together (rebuilt)

Every student gets a specialisation. Each one is a file and a git branch.

| Specialisation | File | Its job |
| --- | --- | --- |
| The stock | `stock.js` | Nobody is promised a pair that does not exist |
| The payments | `payments.js` | Everybody pays exactly once |
| The gate | `gate.js` | Real people get in, and nobody takes everything |
| The pages | `pages.js` | Everybody can look, and the database stays calm |

1. **The meeting.** A live call with the shop owner, up to 12 minutes of talking. Pausing stops the clock.
   - Six facts are the baseline. Everybody has them at the end, so everybody can draw the simplest solution.
   - A student who is quiet or stuck gets a funny paper note from the mentor. The notes get clearer in three steps and never tell the fact.
   - A student who asks well gets a harder question. Four of those open an extra feature in the code.
   - When somebody leaves too early, the mentor steps in, up to two times, and offers questions to pick from. After that the mentor fills in what is missing.
2. **The whiteboard.** Drag and drop parts, arrows and paper notes, like draw.io, with the student's own notebook beside it. Students can try bad situations on their drawing.
3. **Their file.** The board makes the files, with empty functions. The student writes the code, runs the tests, and pushes a branch with git commands.
4. **The team.** One shared board and one `main`. They read each other's branches, discuss, merge, solve conflicts, and play launch night on the merged code until everybody agrees.

A practice teammate, played by AI, writes the parts nobody took, and joins a student who is alone.

### Day 3: keep it alive

Two coding tasks, a live outage, a message to the owner, and a personal report. The gate task now builds on the simple gate from Day 1.

### Company side (`/admin`)

Teams, invite links, opening days, stepping in as the mentor, and inviting a student to real work. New: it shows each student's code, their tries, whether they asked to see a line, their Day 2 file, and what the mentor had to fill in.

## What changed since the last push (`b03cc07`)

- Talking back and forth with the mentor and the owner works by voice, with a free voice on your own computer or with Retell (paid).
- Highlights, notes and "draw this" on the Day 1 pages, drawings inside the pages, and warmer colours.
- A calmer script for the mentor. All lines were recorded again, as `.m4a` files instead of `.mp3`.
- The student holds the pen in the notebook. The mentor only helps with what they started, when they ask.
- Guided coding on Day 1.
- All of Day 2, as described above.
- The five measures were adjusted. A student gets no credit for facts the mentor filled in.

## Decided

Do not change these without asking Qais and Sami.

**Asked for by Qais**

- Voice, back and forth, is the most important part of the product.
- The mentor sounds like a calm, experienced engineer who talks to an intern. Not formal, not slangy.
- We guide and we do not do the work. Never write in the notebook, on the board or in the code for a student.
- Read code together before asking for the problem in it.
- Nothing on a page should read like an essay. Short text, clear steps, drawings.
- Everybody leaves the meeting with the same baseline. Strong students can go further.
- Each student has a specialisation, builds it on a branch, and the team merges and tests together until everybody is satisfied.
- The design follows the Balesh look: warm paper, teal, hand drawn pictures.
- Teams of 3 or 4, all on the same days. The AI leads, and a person at the company can step in.
- Computers only for now. No phone layout.
- This project stays separate from Balesh. No shared code or data.
- No invented names for people. Use roles, like "the owner" and "your mentor".
- Demo with real users by January 10, 2027. Putting it online with Replit comes later.

**Chosen by Claude while building, open to change**

- The four specialisations, the six baseline facts, and the extra features.
- Git is a small practice version inside the page. Nothing to install, and no real GitHub account.
- The practice teammate writes the parts nobody took.
- The mentor stops an early goodbye two times at most.
- Student code runs only in the student's own browser, closed off from the network. The server never runs it, so passed tests are what the browser reported. The company side says so.
- Scores never pick or reject anyone. People at the company decide.

## Turned down

Please do not bring these back.

- The first clickable mockup, `design/day1-mockup.html`. Sami did not like it, and Qais then described the version that is built now.
- The mentor as a chat box.
- A story that locks the student in and plays from start to end.
- The first plain, white design.
- The OpenAI voice.
- A slangy script.
- A notebook that writes itself.
- A plan page full of text on Day 2.

## Sami's Day 1 list, checked against the app

The numbers are from "What Sami wants for Day 1" in `HANDOFF.md`.

| Point | Now |
| --- | --- |
| 1 to 5, 7 to 9: a case, teaching first, pictures and code, free order, ask anything, no annoying mentor block, new design | Built. Sami has not reviewed it yet. |
| 6: questions with limited time | **Not built.** The app measures how long an answer takes, but there is no limit. |
| 10 and 11: code writing, open questions, decisions, trade offs, open problems | Built. Real back and forth needs AI credit. |
| 12: no hints | **Different.** Hints and shown lines exist, but only when the student asks, and the company side shows it. Qais asked for step by step guidance in the coding. |
| 13: a full day of work | **Unknown.** Nobody has timed it with real students. |

## Problems and gaps

- **The Anthropic account has no credit right now.** The mentor, the owner and the practice teammate give simple built in replies. If the answers look flat, check this before you change any code. The server log says "credit balance is too low".
- Because of that, the newest instructions for the AI (the Day 2 meeting, the notes, the practice teammate, and help with code) have not been tried with the real model. Test them first once there is credit.
- Live talk over Retell needs credit too, and was not tested in this version.
- The free voice is good for one or two people talking at the same time.
- With Retell, the mentor knows the code from the start of the call, not the newest lines. The free voice gets the newest code with every question.
- Not tested: Safari, screen readers, real students, and many students at once.
- **The repository is public and contains the answers.** Do not share it with students.

## What was checked

On December 28, in Chrome on a Mac:

- Lint, type check, 166 unit tests and the production build pass.
- `npm run demo` plays all three days as a team of three. All 48 checks pass, with the built in replies.
- All seven coding exercises from the first to the last step, the meeting by voice with simulated speech, the merge, and the company side.

## Next

- [ ] Sami tries all three days and says what to change
- [ ] Add AI credit, then test the mentor, the owner and the practice teammate with the real model
- [ ] Decide about limited time questions on Day 1
- [ ] Time Day 1 with a few real students
- [ ] Choose the voice for demo day: free for one or two at a time, Retell for more
- [ ] Test in Safari, above all the microphone
- [ ] Make the repository private, and use separate AI keys with a spending limit
- [ ] Put it online with a shared database

## Working together

- Pull before you start, and push small changes often.
- On merge conflicts, show the changes and wait for a yes before touching anything (Sami's rule).
- Never commit `.env.local` or any key.
- Before a push: `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`.
- After changing a line the mentor says, record it on a Mac with `npm run voice:local`. Without a recording the line shows as text.
