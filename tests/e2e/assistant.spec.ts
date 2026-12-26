import { expect, test } from "@playwright/test";

// The help agent in the browser, with the model's answer simulated: it must see the real page,
// point at and draft into it, never press Send for the intern, and let the intern undo a draft.

test("help sees the page, drafts the end of day update on request, and the intern can undo it", async ({ page }) => {
  let sentScreen = "";
  await page.route("**/api/dev/assistant/speech**", route => route.fulfill({ status: 503, json: { error: "Voice is not configured." } }));
  await page.route("**/api/dev/assistant", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { available: true, voice: false } });
    const body = route.request().postDataJSON() as { screen: string; vi: string; question: string };
    sentScreen = body.screen;
    const ref = (label: string) => body.screen.match(new RegExp(`^\\[(r\\d+)\\] \\S+ "${label}`, "m"))?.[1] ?? null;
    return route.fulfill({
      json: {
        speaker: "manager",
        say: "Here is a draft from what you did today. Read it, then send it yourself.",
        continue: false,
        actions: [
          { do: "fill", ref: ref("What I did today"), text: "Read the Olive and Oven case and its exhibits." },
          { do: "open", ref: ref("Send and clock out") },
        ],
      },
    });
  });

  await page.goto("/dev/workplace");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /Skip, show me my desk/ }).click();
  await page.getByRole("button", { name: "Ask your mentor or manager for help" }).click();
  await page.getByRole("button", { name: "Turn on AI help" }).click();
  await page.getByRole("textbox", { name: "Your question" }).fill("Fill in my end of day update please");
  await page.getByRole("button", { name: "Ask", exact: true }).click();

  const did = page.locator("#eod-did");
  await expect(did).toHaveValue("Read the Olive and Oven case and its exhibits.", { timeout: 15_000 });
  await expect(page.getByText(/Pointed at Send and clock out/)).toBeVisible({ timeout: 10_000 });

  // The agent saw the page itself, not the help panel, and could not press Send.
  expect(sentScreen).toContain('textbox "What I did today"');
  expect(sentScreen).not.toContain("Ask your mentor or manager...");
  await expect(page.getByRole("button", { name: /End my day \(0\/5\)/ })).toBeVisible();

  await page.getByRole("button", { name: "Undo draft" }).click();
  await expect(did).toHaveValue("");
  await expect(page.getByText(/Undid the draft/)).toBeVisible();
});

test("help sees the intern's own code as it is now, typing included, not just the day one copy", async ({ page }) => {
  const sent: { file?: { path: string; text: string }; changed?: Record<string, string>; deleted?: string[]; progress: string }[] = [];
  await page.route("**/api/dev/assistant/speech**", route => route.fulfill({ status: 503, json: { error: "Voice is not configured." } }));
  await page.route("**/api/dev/assistant", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { available: true, voice: false } });
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { speaker: "mentor", say: "Noted.", continue: false, actions: [] } });
  });
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/dev/tech-internship");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("dialog", { name: /Welcome to the team/ }).getByRole("button", { name: /Skip, show me my desk/ }).click();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Code" }).click();
  await page.getByRole("combobox", { name: "Ticket for the new branch" }).selectOption("BAL-141");
  await page.getByRole("button", { name: "Start branch" }).click();
  await page.getByRole("complementary", { name: "Files" }).getByRole("button", { name: /^format\.js/ }).click();
  const source = page.getByRole("textbox", { name: "Editing src/internships/format.js" });
  // Typed, not run and not committed: the agent must still see it.
  await source.fill((await source.inputValue()).replace("listing.stipend / 1000", "listing.stipend /* my change */"));

  const ask = async (q: string) => {
    const before = sent.length;
    await page.getByRole("textbox", { name: "Your question" }).fill(q);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect.poll(() => sent.length, { timeout: 15_000 }).toBe(before + 1);
    return sent[before];
  };
  await page.getByRole("button", { name: "Ask your mentor or manager for help" }).click();
  await page.getByRole("button", { name: "Turn on AI help" }).click();

  // The open file is sent exactly as it is in the editor.
  const first = await ask("What does line 7 do now?");
  expect(first.file?.path).toBe("src/internships/format.js");
  expect(first.file?.text.split("\n")[6]).toContain("listing.stipend /* my change */");
  expect(first.progress).toContain("changed files: src/internships/format.js");

  // Switch to another file: the edited one still travels with every question.
  await page.getByRole("complementary", { name: "Files" }).getByRole("button", { name: /^money\.js/ }).click();
  const second = await ask("Is my change in format.js right?");
  expect(second.file?.path).toBe("src/lib/money.js");
  expect(second.changed?.["src/internships/format.js"]).toContain("/* my change */");
  expect(second.deleted).toEqual([]);
});
