# Handoff: Sami's session, December 26 and 27, 2026

> **Update, December 28, 2026:** Day 1 and Day 2 were rebuilt after this was written. Read [STATUS.md](STATUS.md) for the current version, the decisions and what is open. The open question for Qais is closed. The list of what Sami wants and the working rules below still apply.

For Qais, and for any Claude session that continues this work. Written by Claude at the end of Sami's session.

## Read this first

- **Day 1 has to be redesigned.** Sami's full requirements are below, in Sami's own words.
- **Claude's first design was rejected.** Sami said "i dont like it" about the clickable mockup and did not say why. Do not build from it.
- **Qais decides what was wrong with it.** Claude asked Sami what to change: the look, the flow or the content. Sami answered "let qais answer this". See the open question below.
- **No product code for the new Day 1 exists.** The app still runs the Day 1 that Qais pushed in `480d345`.
- **The repository is public and contains the answers.** Make it private before any student sees the project.

## Open question for Qais

Open `design/day1-mockup.html` in a browser and compare it with the requirements below. What is the biggest problem: the look, the way it flows, or the content? Your answer sets the direction for the next design.

## What Sami wants for Day 1

These points are decided. The mockup was rejected, but these requirements were not.

1. The current story is boring, has too little interaction, and its questions are general instead of based on a case or an app.
2. Use the Rasif case, made deep: a full written case study plus a small codebase that belong together.
3. Teach first. Interns know university theory but not how to apply it. They may never have met rate limiting, API integration and similar topics. Day 1 needs information modules and intuitive visual lectures on them.
4. The parts are: case study and content, visuals, codebase. The intern sees an idea explained, sees it in pictures, then sees it in real code and applies it by writing code.
5. The order is free. The intern can return to the content, the visuals and the code as often as needed.
6. During visuals and explanations, stop and ask a question with limited time, so there is less room for AI-written answers.
7. The intern can ask the AI about anything that is unclear.
8. The current mentor block is annoying and makes the app hard to navigate.
9. Redesign the UI and UX completely. The only limits are the colour scheme and the project rules.
10. Question types: simple code writing, discussion, open questions with real back and forth, decisions with a reason, trade-offs, and why option X instead of Y.
11. Include unstructured problems that need theory the intern already has or learned here.
12. No hints, such as "remember section 2 of the case study". It works like an open book exam: the intern may open the content, but it only reminds them of concepts and never holds the answer.
13. Day 1 must be a full day of work.
14. Sami asked for a merge of two ideas: a free workbench (learn, case, code) and an investigation that starts from the incident. The mockup was Claude's version of that merge.

## What happened

| Step | Result |
| --- | --- |
| Connected the repository | Cloned, then moved to a folder that OneDrive does not sync. The old copy went to the Recycle Bin. |
| Installed and ran the app | Works on Windows with Node 24. |
| Upgraded Next.js | 16.2.9 to 16.5.3, together with `eslint-config-next`. `npm audit` went from 3 vulnerable packages (1 critical, 2 high) to 0. |
| Pull request 1 | Opened and merged. `main` was moved to the commit directly, without a merge commit. |
| Pulled Launch night (`480d345`) | Lint, 106 tests, type check and build all passed. |
| Ran Launch night locally | Fixed a Docker Desktop crash, started Postgres 16, and ran `npm run demo`. All 22 checks passed. No AI keys were set. |
| Discussed Day 1 | Requirements collected, approaches compared, one mockup made and rejected. |

## Files changed

### In GitHub

| File | Change | Commit |
| --- | --- | --- |
| `package.json` | `next` and `eslint-config-next` to 16.5.3 | `68523da` |
| `package-lock.json` | Matching package versions | `68523da` |
| `AGENTS.md` | Two blocks added at the end. `next dev` writes them, not Claude, and adds them again if they are removed. | with this file |
| `design/day1-mockup.html` | The rejected mockup, kept only as a record. Open it in a browser. It is not part of the app. | with this file |
| `HANDOFF.md` | This file | with this file |

Claude did not change any of Qais's Launch night code.

### Only on Sami's computer

- `.env.local`: `DATABASE_URL` and `ADMIN_PASSWORD` were filled with generated local values. Git ignores this file. Both AI keys were empty when last checked.
- Docker container `launch-night-pg` and its volume `launch-night-pgdata`, on port 55432. The container is stopped and its data is kept. Start it with `docker start launch-night-pg`. Qais's guide uses a different name and port, which is fine.

## Where Claude went wrong, and why

**The design**

1. **Built a mockup before understanding Sami's taste.** Claude did not ask which products or screens Sami likes, or what an exciting lesson looks like. "Go crazy" was treated as permission to choose alone.
2. **The mockup showed too little of what was asked.** One failure of seven was worked out, the lesson was two circles moving towards a number, and the mentor's replies were fixed text. The main complaint was boring storytelling and shallow interaction, and the mockup did not prove that this was solved.
3. **The teaching part was thin.** Sami had just asked for lectures and information modules. The mockup had one five-part animation and no reading material, course outline or plan for the day.
4. **Structure came before content.** Claude designed navigation first. The case, the lectures and the questions are what make the day good, and they were not written.

Points 1 to 4 are Claude's own reading. Sami has not confirmed the reason.

**The setup work**

5. **Cloned into OneDrive.** The folder was already there, so Claude used it and only mentioned the sync problem afterwards. That led to a move, and to a locked folder that Sami had to delete by hand.
6. **The first merge attempt failed.** Claude passed a private GitHub email address that GitHub rejected. The normal merge could have published a personal email, so Claude pushed the commit to `main` directly. It told Sami afterwards and should have asked first.
7. **Asked about databases when Sami only wanted to look.** Sami had to say "skip no need for now, i just wna see".
8. **Slow Docker diagnosis.** Claude waited 90 seconds for an engine that was not starting, then tried to start it, and only then read the logs. The log named the cause at once: a broken leftover file, `dockerInference`, in Docker's `run` folder. Renaming that folder fixed it.
9. **Gave a wrong number.** Claude told Sami that `480d345` has 78 voice clips. It has 76.
10. **Did not test everything.** Playwright (`test:e2e`), the database tests (`test:rls`), real AI replies, live voice, Safari and phones were not tested.

## Problems found in the current code

- `.env.example` lists `OPENAI_API_KEY` twice, on lines 11 and 12. If only the first is filled, the empty second one probably wins and live voice stays off. Remove one.
- `components/sprint/Join.tsx` line 13 gives one lint warning about `location.href`.
- Day 1 and Day 3 are linked. Day 3 asks students to code the gate they designed on Day 1, and `lib/sprint/metrics.ts` builds the "finding problems" score from Day 1 answers. `lib/sprint/student.ts`, `components/sprint/Admin.tsx`, `components/sprint/Sprint.tsx`, `scripts/sprint/demo.mts` and `tests/unit/sprint.test.ts` also depend on Day 1. A new Day 1 must update them.
- Real back and forth needs `ANTHROPIC_API_KEY`. Without it, answers are only checked for key words.

## What to do next

1. Qais answers the open question above, and names two or three products or lessons that feel right.
2. Agree on the topics. Claude's proposal, not yet approved: API contracts, database queries, race conditions, retries and idempotency, webhooks, rate limiting, caching and queues.
3. Write one topic completely before any layout work: the lecture, the case evidence, the code, the timed questions and the open problem. Let Sami try it.
4. Design the screens around that finished topic, and get Sami's approval.
5. Write the other topics, then build. Update the linked files listed above.
6. Time the day with real students. The seven-hour estimate was never tested.
7. Before the demo on January 10, 2027: make the repository private, use separate AI keys with a spending limit, test on a real iPhone and in Safari, and put it online with a shared database.

## Working rules from Sami

- On merge conflicts, show the changes and wait for confirmation before touching anything.
- Keep the project out of OneDrive.
- Follow the project rules in `AGENTS.md`.

## All of Sami's comments

In order and in Sami's words. Only a file path on Sami's computer was removed.

1. "https://github.com/qswais06/Virtual-Internships connect to this repo"
2. "i dont want the folder to be synced with onedrive"
3. "Delete old folder"
4. "this session is still connected to it"
5. "done deleted, reconnect to the correct folder"
6. "install dependencies"
7. "install dependencies and run app"
8. "Upgrade Next.js"
9. "Open the PR"
10. "Turn on Auto-fix"
11. "i dont wnat issues during conflicts tell me the changes and i confirm"
12. "Turn it on"
13. "will this change effect qais?\"
14. "merge the pr, and qais will upgrade once he gets the notification"
15. "switch to updated main"
16. "qais pushed some changes i wna view them"
17. "Pull and restart"
18. "i have the keys were do u want me to put them"
19. "skip no need for now, i just wna see"
20. "docker is open, set up the database"
21. "It's running"
22. The Day 1 brief, sent with Qais's partner guide:

> we are gna start with design 1:
>
> 1. the current story telling is too boring, and there is minimal user interaction, the questions arent based on any case study or an actual app rather just general questions which dont make any sense
> 2. what we had in mind was having both the code base, and the case study, where there are acutal content being explain in terms of concepts, and implementation. The intern and the ai goes through the case study/content/extract which contains the requried information. after that the move the content aside and move through visuals to help the intern see adn visualize what he has just learned in terms of content. Then we move onto to the codebase in which the intern sees the acutal code and sees the concept come into practice.
> 3. this process isnt linear as the intern may need to go through the content/case study multiple times, and see the visuals more than once, and go through the codebase multiple times, there is no specific order, and this process should take up an entire days work. The intern may ask u on stuff he doesnt understand, and during the visuals and ur explainition, we stop the visuals and prompt the user a question in which he has limited time to answer to avoid ai generated answers.
> 4. the block for the ai is too annoying and very distrubing and makes the app very diificult to navigate>
> 5. go crazy with UIUX redesign it completely, u dont have any rules except following the color scheme abd the rules and stuff we discussed in qais's claude session
> 6. the questions should also include simple code writing, discussion and open ended questions with the ai, going back and forth with limited resistance requring him to go use ai assistance, this should help get what the student really thinks, and his true ideas, and decision making questions, picking an option and describibng why he picked that option, as well as tradeoffs of each scenario, and why i chose option x instead of y. also there should be questions on unstructured problems that require previous theoratical knowledge, either from the interns previous knowledge, or gained through the casestudies or concepts given, without assistance, meaning that the intern should completely recall on his own without hints (like remmeber section 2 from the case study, avoid this)
> 7. there should be very close interaction to some codebase, not neccessarilt a real codebase just something so the intern can gain the essential knowledge about what is needed for the role of this internship
> 8. A very important idea that the work should take a whole days worth of work
>
> i gave u qais's session notes in the .md file provided
> close any active docker containers related to this project

23. On which case to use:

> A, but make sure to include information modules, and some part of it intuiative lecture based visuals to teach the intern about the knowledge that he lacks, where we expect interns to have a good theoratical background from uni, yet lack the essential knowledge of applying it, they might not have core knowledge of the techniques and topics and ideas we are introducing to them (liek rate limiting, dealing with apis and integration, etc) so this part of phase 1 should introduce the stidents to them in terms of theory, and interns would see it live in the case study, and they will also be applying the knowledge they have gained in writing some code and solving questions on it

24. On how to build it:

> 1. in the part of the questions, yes there is no hints, but the student is free to use the content and case study, as sort of an open book exam, but the questions requiring deep unstructed problem solving so that the open book is only there to remind him of the basic concepts and not for the answers, as he needs to think of the solution using the information
> 2. merge between option 1 and 3, give me deeper explaination how it should be, and give me some visual designs

25. On the mockup:

> i dont like it, push all the changes u made to github so qais can continue, and also create me a handoff.md file with everything that happened here, along with all the files that changed, everywhere u went wrong nad why it went wrong, and also whats next to do, along with all my comments

26. When Claude asked what was wrong with the design: "let qais answer this"
