import type { TaskQuestion, TaskSpec } from "../taskSpec";

// A task the generator really wrote for this brief, played back by the console guide so the
// walkthrough shows real output without calling the AI. Regenerate by running the brief through
// Add task and copying the questions and the approved spec here.

export const EXAMPLE_BRIEF = "Students want to save internships to look at later. Build a simple Saved list: a heart button on each listing card, and a Saved page that shows what they saved.";

export const EXAMPLE_QUESTIONS: TaskQuestion[] = [
  {
    "id": "saved_only_logic",
    "question": "Should the intern build only the saving logic and its tests, and leave the heart button and Saved page as simple pieces the reviewer checks in Preview?",
    "why": "It decides whether the task centres on a testable module under src/ or also on screen work in Preview."
  },
  {
    "id": "provide_stub",
    "question": "Should we give the intern a starter file with empty functions for saving and listing saved internships?",
    "why": "A stub lowers difficulty and fixes the shape of the code; without it the intern designs the module from scratch."
  },
  {
    "id": "closed_listings",
    "question": "Should the Saved page show what happens to a saved internship after its deadline passes, for example marking it as closed?",
    "why": "It adds work with Amman dates and the existing deadline code, which raises difficulty and adds acceptance checks."
  },
  {
    "id": "premium_limit",
    "question": "Should free students have a limit on how many internships they can save, with no limit for Premium?",
    "why": "It ties the feature to Premium and adds a rule the intern must build and test."
  },
  {
    "id": "ask_teammate",
    "question": "Should some rule, such as the save limit or how saved items are ordered, be left out of the ticket so the intern has to ask a teammate in the Team room?",
    "why": "It decides whether the task exercises communication and framing by making the intern find a missing fact."
  },
  {
    "id": "tests_required",
    "question": "Must the pull request include new tests that cover saving, removing and showing saved internships?",
    "why": "It sets whether tests are part of what counts as done and how CI acceptance checks are framed."
  },
  {
    "id": "plant_bug",
    "question": "Should we plant a small bug in existing code that the Saved page will expose, such as how pay is shown on a card?",
    "why": "It turns the feature into a stretch task where the intern must notice and fix a real fault on the way."
  }
];

export const EXAMPLE_SPEC: TaskSpec = {
  "title": "Let students save internships and see them on a Saved page",
  "kind": "feature",
  "summary": "Build the saving logic behind the heart button and the Saved page: save, unsave, check, and list saved internships with closed ones marked Closed by Amman date, then cover it with tests.",
  "story": "Students keep asking for a way to keep internships for later. In the last round of feedback several said they screenshot listing cards so they do not lose them, and one student said she found a paid data internship in Irbid, closed the tab, and could not find it again before the deadline.\n\nWe want something simple: a heart on each listing card, and a Saved page that lists what the student saved. Tapping the heart again removes it. Everyone gets this, free and Premium, with no limit on how many they can save.\n\nOn the Saved page, the student should see the internships that are still open first, newest saved at the top. Internships whose deadline has passed should stay on the page so the student knows what happened to them, but marked Closed and moved below the open ones. A student who saved something should still see it after refreshing the page or coming back the next day.\n\nThe design team already put the heart and the Saved page into the app and pointed them at a new saved module, but nothing behind them works yet, so right now the heart does nothing and the Saved page is always empty. I would like this in today so we can show it at the end of the internship review.",
  "context": "There is a new starter file at src/saved/saved.js with createSavedList(storage) and empty functions. The heart button on each card and the Saved page in Preview already call these functions, so once they work you can check the feature end to end in Preview. In the app, storage is the browser's localStorage (getItem and setItem with string values); in tests you can pass any small object with the same two methods. Listings come from src/data/listings.js and each has an id and a deadline, which is the last day students can apply as an Amman date in \"YYYY-MM-DD\" form. Shared date helpers live in src/lib/time.js and TIMEZONE is in src/config.js. Read the comments in the starter file for the exact shape each function should return. Tests go in tests/ and run with Run tests or Ctrl+Enter; CI also runs hidden acceptance checks for this ticket.",
  "acceptance": [
    "Saving a listing makes isSaved return true for it, saving it twice keeps a single entry, and removing it makes isSaved return false.",
    "Saved internships survive a new createSavedList built on the same storage, and a missing or unreadable stored value gives an empty list instead of an error.",
    "entries lists open internships first, newest saved at the top, followed by internships whose deadline has passed, each marked closed: true.",
    "A listing is still open for the whole of its deadline day in Amman and shows as closed from the first minute of the next Amman day, whatever the server's own clock zone is.",
    "Saved ids that no longer match any listing are left out of entries without breaking the page.",
    "The pull request adds tests in tests/ covering saving, removing, persistence, ordering and the Closed marking, and the heart and Saved page behave correctly in Preview."
  ],
  "hints": [
    "Start by reading src/saved/saved.js and listing every rule in the ticket as a test case before you write the functions. Then look at src/lib/time.js for what the repo already offers for Amman dates.",
    "Decide what you store for each saved item. An id alone is not enough to sort by newest saved, and passing now into save makes your ordering tests predictable. Wrap the read of storage so a broken value cannot crash the page.",
    "For Closed, compare the listing's deadline with ammanDate(now), not with a Date built from the deadline string. Test the edge: a deadline of 2026-10-08 with now at 2026-10-08T23:30:00+03:00 should be open, and with now at 2026-10-09T00:30:00+03:00 it should be closed."
  ],
  "steps": [
    {
      "title": "Read the ticket and the starter file",
      "how": "Open the ticket from the Board, start a branch from it, and read src/saved/saved.js. Write down each rule in the story (toggle, no limit, ordering, Closed, survives a refresh) so you can check them off."
    },
    {
      "title": "Write the tests first",
      "how": "Create tests/saved.test.js with a small fake storage object and one test per rule, including the Amman midnight edge for Closed and a stored value that is not valid JSON. Run them and watch them fail."
    },
    {
      "title": "Build save, remove, isSaved and toggle",
      "how": "Keep the saved items in storage under the key the starter file defines, record when each was saved, and avoid duplicates. Make reading storage safe when the value is missing or broken."
    },
    {
      "title": "Build entries",
      "how": "Match saved ids to listings, skip ids that no longer exist, mark each as closed using the Amman date for now, and order open items newest saved first, then closed ones."
    },
    {
      "title": "Check it in Preview",
      "how": "Save and unsave a few cards, reload, open the Saved page, and move the phone clock past a deadline such as the one for the Junior QA tester listing to confirm it moves down and shows Closed. If you notice anything else on the cards that looks wrong, note it in the pull request or tell your mentor rather than fixing it in this branch."
    },
    {
      "title": "Open the pull request",
      "how": "Say what you built, how a saved item is stored, how you decide Closed, and how you tested it, including what you checked in Preview. Reply to every review comment."
    }
  ],
  "files": [
    {
      "path": "src/saved/saved.js",
      "action": "create",
      "why": "Starter module that the heart button and Saved page in Preview already call; the intern fills in the functions.",
      "content": "// Saved internships. The heart on a listing card and the Saved page call these functions.\n// storage is anything with getItem(key) and setItem(key, value) holding strings, such as\n// the browser's localStorage. In tests, pass a small object with the same two methods.\n\nexport const STORAGE_KEY = \"balesh.saved\";\n\nexport function createSavedList(storage) {\n  return {\n    // Saves a listing for later. Saving the same listing again keeps one entry.\n    save(listingId, now = new Date()) {\n      // TODO\n    },\n\n    // Removes a listing from the saved list. Removing one that is not saved does nothing.\n    remove(listingId) {\n      // TODO\n    },\n\n    // Whether the listing is saved, for the heart on the card.\n    isSaved(listingId) {\n      // TODO\n      return false;\n    },\n\n    // Saves the listing if it is not saved, removes it if it is. Returns true when it is\n    // saved afterwards.\n    toggle(listingId, now = new Date()) {\n      // TODO\n      return false;\n    },\n\n    // What the Saved page shows: one { listing, savedAt, closed } for each saved listing\n    // found in listings. savedAt is an ISO string; closed is true once the deadline has\n    // passed in Amman.\n    entries(listings, now = new Date()) {\n      // TODO\n      return [];\n    },\n  };\n}\n"
    }
  ],
  "skills": [
    "framing",
    "quality",
    "evidence",
    "ownership",
    "communication"
  ],
  "minutes": 180,
  "difficulty": "standard"
};
