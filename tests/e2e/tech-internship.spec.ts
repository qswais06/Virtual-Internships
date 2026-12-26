import { test, expect, type Page } from "@playwright/test";
import { STORAGE_KEY } from "@/components/workplace/tech/store";

// The engineering internship preview at /dev/tech-internship. AI stays off, so reviews and
// replies are the written guidance and no provider is called.

async function fresh(page: Page) {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/dev/tech-internship");
  await page.evaluate(key => localStorage.removeItem(key), STORAGE_KEY);
  await page.reload();
  await page.getByRole("dialog", { name: /Welcome to the team/ }).getByRole("button", { name: /Skip, show me my desk/ }).click();
}

test("an intern reproduces BAL-141, fixes it with a test, and merges after review", async ({ page }) => {
  test.setTimeout(120_000);
  await fresh(page);
  await expect(page.getByRole("heading", { name: "Your first fix: stipends that look wrong" })).toBeVisible();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Code" }).click();
  await expect(page.getByText("JOD 0.200 a month").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("textbox", { name: "src/apply/phone.js, read only" }).or(page.getByRole("textbox", { name: "README.md, read only" }))).toBeVisible();

  await page.getByRole("combobox", { name: "Ticket for the new branch" }).selectOption("BAL-141");
  await page.getByRole("button", { name: "Start branch" }).click();
  await page.getByRole("complementary", { name: "Files" }).getByRole("button", { name: /^format\.js/ }).click();
  const source = page.getByRole("textbox", { name: "Editing src/internships/format.js" });
  await source.fill((await source.inputValue()).replace("return formatJod(listing.stipend / 1000) + \" a month\";", "if (listing.stipend === null) return \"Paid, amount not shared\";\n  return formatJod(listing.stipend) + \" a month\";"));
  await page.getByRole("complementary", { name: "Files" }).getByRole("button", { name: /^format\.test\.js/ }).click();
  const tests = page.getByRole("textbox", { name: "Editing tests/format.test.js" });
  await tests.fill((await tests.inputValue()).replace(/\}\);\s*$/, "\n  it(\"shows the monthly stipend in dinars\", () => {\n    expect(stipendLabel({ paid: true, stipend: 200000 })).toBe(\"JOD 200 a month\");\n  });\n});\n"));
  await page.getByRole("button", { name: "Run tests" }).first().click();
  await expect(page.getByText(/19 passed/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("tab", { name: /Preview/ }).click();
  await expect(page.getByText("JOD 200 a month").first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: "outputs/tech-internship-code.png" });

  await page.getByRole("button", { name: "Open pull request" }).click();
  const dialog = page.getByRole("dialog", { name: "Open a pull request" });
  await dialog.getByRole("textbox", { name: "Pull request title" }).fill("Show stipends in dinars, not fils");
  await dialog.getByRole("textbox", { name: "Pull request description" }).fill("BAL-141. Tested with a new test and in the preview.");
  await dialog.getByRole("button", { name: "Open pull request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Show stipends in dinars, not fils/ })).toBeVisible();
  await expect(page.getByText("approved", { exact: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Merge into main" }).click();
  await expect(page.getByText("Merged into main")).toBeVisible();
  await page.screenshot({ path: "outputs/tech-internship-pr.png" });

  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: /Today/ }).click();
  await expect(page.locator('[data-done="true"]', { hasText: "Fix BAL-141" }).first()).toBeVisible();
});

test("Your mentor's walkthrough plays in a sandbox and leaves the intern's work untouched", async ({ page }) => {
  test.setTimeout(90_000);
  await fresh(page);
  await page.getByRole("region", { name: "Today's route" }).getByRole("button", { name: /Watch your mentor fix a bug/ }).click();
  await page.getByRole("button", { name: "Watch", exact: true }).click();
  const player = page.getByRole("region", { name: "Walkthrough player" });
  await expect(player.getByText("Your mentor · Virtual senior engineer")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(player.getByText(/Before fixing anything|Run it\. Red|Now the fix/)).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "outputs/tech-internship-walkthrough.png" });
  await player.getByRole("button", { name: "Close walkthrough" }).click();
  await expect(player).toBeHidden();
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}"), STORAGE_KEY);
  expect(stored.repo?.branch ?? null).toBeNull();
  expect((stored.prs ?? []).map((p: { number: number }) => p.number)).toEqual([61]);
});

test("Inspect leads from a wrong label to its code and a failing test, and your mentor's plan ticks along", async ({ page }) => {
  test.setTimeout(120_000);
  await fresh(page);
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Code" }).click();
  const plan = page.getByRole("region", { name: "Your mentor's plan for BAL-141" });
  await expect(plan.getByText("See the bug yourself")).toBeVisible();
  await expect(page.getByText("JOD 0.200 a month").first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Inspect" }).click();
  await page.locator('[data-ins="stipend:nashmi-frontend"]').click();
  const inspector = page.getByRole("region", { name: "Inspect" });
  await expect(inspector.getByText("stipendLabel(listing)")).toBeVisible();
  await expect(inspector.getByText('"JOD 0.200 a month"')).toBeVisible();
  await expect(plan.getByText("Find the code that writes it")).toBeVisible();
  await inspector.getByRole("button", { name: "Open in editor" }).click();
  await expect(page.getByRole("textbox", { name: "src/internships/format.js, read only" })).toBeVisible();
  await page.getByRole("combobox", { name: "Ticket for the new branch" }).selectOption("BAL-141");
  await page.getByRole("button", { name: "Start branch" }).click();
  await inspector.getByRole("button", { name: "Write a test for this" }).click();
  await expect(page.getByRole("textbox", { name: "Editing tests/format.test.js" })).toHaveValue(/CHANGE ME: what should a student see\?/);
  await page.getByRole("button", { name: "Run tests" }).first().click();
  await expect(page.getByText(/18 passed, 1 failed/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Got", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^tests\/format\.test\.js:\d+$/ })).toBeVisible();
  await page.getByRole("tab", { name: /Preview/ }).click();
  await page.screenshot({ path: "outputs/tech-internship-inspect.png" });
});

test("an unfinished first ticket carries over: your manager answers it, and your mentor pairs on it next morning", async ({ page }) => {
  test.setTimeout(90_000);
  await fresh(page);
  await page.getByRole("button", { name: /End my day/ }).click();
  const eod = page.getByRole("region", { name: "End of day standup" });
  await expect(eod.getByText(/BAL-141 isn't finished/)).toBeVisible();
  await eod.getByLabel(/Where BAL-141 stands/).fill("Not started yet. I watched both walkthroughs.");
  await eod.getByLabel("What I did today").fill("Watched the kickoff and your mentor's fix.");
  await eod.getByLabel("What I found or decided").fill("The stipend looks like it is divided twice.");
  await eod.getByRole("button", { name: /Send and clock out/ }).click();
  await expect(page.getByText(/carries over: tomorrow starts with it/)).toBeVisible();
  await page.getByRole("button", { name: "Start day 2" }).click();
  await expect(page.getByText(/Thanks for being straight about BAL-141/)).toBeVisible();
  const carried = page.getByRole("region", { name: "Carried over" });
  await expect(carried.getByText("Fix BAL-141: stipends look wrong")).toBeVisible();
  await page.screenshot({ path: "outputs/tech-internship-carried.png" });
  await carried.getByRole("button", { name: "Pair with your mentor" }).click();
  await expect(page.getByRole("region", { name: "Your mentor's plan for BAL-141" }).getByText(/carried over from yesterday/)).toBeVisible();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: /Team room/ }).click();
  await page.getByRole("complementary", { name: "Channels and people" }).getByRole("button", { name: /Your mentor/ }).click();
  await expect(page.getByText(/BAL-141 is still open from yesterday/).first()).toBeVisible({ timeout: 10_000 });
});
