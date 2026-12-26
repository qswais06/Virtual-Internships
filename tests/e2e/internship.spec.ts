import { test, expect, type Page } from "@playwright/test";
import { STORAGE_KEY } from "@/components/workplace/internship/store";

// The SWAT operations internship preview at /dev/workplace. AI stays off, so every reply is the
// written fallback and no provider is called.

async function fresh(page: Page) {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/dev/workplace");
  await page.evaluate(key => localStorage.removeItem(key), STORAGE_KEY);
  await page.reload();
}

async function selectPhrase(page: Page, block: string, phrase: string) {
  await page.evaluate(id => document.querySelector(`[data-block="${id}"]`)!.scrollIntoView({ block: "center" }), block);
  await page.waitForTimeout(300);
  await page.evaluate(({ block, phrase }) => {
    const el = document.querySelector(`[data-block="${block}"]`)!;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node: Text | null, pos = 0;
    const start = el.textContent!.indexOf(phrase);
    const range = document.createRange();
    while ((node = walker.nextNode() as Text | null)) {
      const len = node.data.length;
      if (start >= pos && start <= pos + len) range.setStart(node, start - pos);
      if (start + phrase.length >= pos && start + phrase.length <= pos + len) { range.setEnd(node, start + phrase.length - pos); break; }
      pos += len;
    }
    const sel = window.getSelection()!; sel.removeAllRanges(); sel.addRange(range);
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  }, { block, phrase });
}

test("an intern reads a case, highlights, works an exhibit, asks for data and clocks out", async ({ page }) => {
  test.setTimeout(150_000);
  await fresh(page);
  const welcome = page.getByRole("dialog", { name: /Welcome to the team/ });
  await expect(welcome).toBeVisible();
  await welcome.getByRole("button", { name: /Skip, show me my desk/ }).click();
  await expect(page.getByRole("heading", { name: "Welcome to the SWAT team" })).toBeVisible();
  await expect(page.getByText("Day 1 of 10", { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: "outputs/internship-today.png" });

  // Case reader: highlight, note, exhibit selection and pin
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Case library" }).click();
  await expect(page.getByRole("button", { name: /the study café/ })).toBeDisabled();
  await page.getByRole("button", { name: /the bakery/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /the bakery/ })).toBeVisible();
  await selectPhrase(page, "open.2", "writes tomorrow's numbers on a small whiteboard by the ovens");
  await page.getByRole("toolbar", { name: "Highlight selected text" }).getByRole("button", { name: "Problem" }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("The plan comes from memory every night.");
  await expect(page.locator("mark")).toHaveCount(1);
  await page.getByRole("navigation", { name: "Contents" }).getByRole("button", { name: /Production and closing counts/ }).click();
  const panel = page.getByRole("complementary", { name: "Side panel" });
  await panel.getByRole("columnheader", { name: "Day" }).getByRole("button").click();
  const grid = panel.getByRole("grid");
  await grid.locator('[data-cell="0:2"]').hover();
  await page.mouse.down();
  await grid.locator('[data-cell="3:3"]').hover();
  await page.mouse.up();
  await expect(panel.getByText(/Sum .* Average/)).toBeVisible();
  await panel.getByRole("button", { name: "Pin to my notes" }).click();
  await expect(page.getByRole("tab", { name: /My notes/ })).toContainText("2");
  await page.screenshot({ path: "outputs/internship-case.png" });

  // Mentor in written guidance mode, then a request to Suhail with a reply that attaches a document
  await page.getByRole("button", { name: "Your mentor", exact: true }).click();
  await panel.getByRole("button", { name: "Written guidance only" }).click();
  await panel.getByRole("textbox", { name: "Message your mentor" }).fill("Where should I start?");
  await panel.getByRole("button", { name: "Send message" }).click();
  await expect(panel.getByText("Written guidance").first()).toBeVisible();
  await page.getByRole("button", { name: "Close panel" }).click();
  await page.getByRole("button", { name: "Ask for data" }).click();
  await panel.getByRole("textbox", { name: "What do you need?" }).fill("Ka'ak sales by hour on Saturdays");
  await panel.getByRole("textbox", { name: "Why do you need it?" }).fill("To see when it sells out before suggesting more baking");
  await panel.getByRole("button", { name: "Send request" }).click();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: /Messages/ }).click();
  await page.getByRole("button", { name: /Suhail Qubti/ }).first().click();
  await expect(page.getByRole("button", { name: /Exhibit R1/ })).toBeVisible({ timeout: 25_000 });
  await page.getByRole("button", { name: /Exhibit R1/ }).click();
  await expect(page.getByRole("complementary", { name: "Side panel" }).getByText("Ka'ak units sold by hour, last four weekends")).toBeVisible();

  // End the day and start the next one
  await page.getByRole("button", { name: /End my day/ }).click();
  await page.getByRole("textbox", { name: "What I did today" }).fill("Read the bakery, highlighted the batch plan and asked Suhail for hourly sales.");
  await page.getByRole("button", { name: "Send and clock out" }).click();
  await page.getByRole("button", { name: "Start day 2" }).click();
  await expect(page.getByRole("heading", { name: "Two cases, two very different problems" })).toBeVisible();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Case library" }).click();
  await expect(page.getByRole("button", { name: /the study café/ })).toBeEnabled();
});

test("the kickoff walkthrough plays in a sandbox and leaves the intern's work untouched", async ({ page }) => {
  await fresh(page);
  await page.getByRole("dialog", { name: /Welcome to the team/ }).getByRole("button", { name: /Start with the kickoff/ }).click();
  const player = page.getByRole("region", { name: "Walkthrough player" });
  await expect(player).toBeVisible();
  await expect(player.getByText("Your manager · Virtual program lead")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(player.getByText(/This is your desk/)).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "outputs/internship-walkthrough.png" });
  await player.getByRole("button", { name: "Close walkthrough" }).click();
  await expect(player).toBeHidden();
  const evidence = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}").evidence?.length ?? 0, STORAGE_KEY);
  expect(evidence).toBe(0);
});

test("the program brief is a short card deck that counts as read on the last card", async ({ page }) => {
  await fresh(page);
  await page.getByRole("dialog", { name: /Welcome to the team/ }).getByRole("button", { name: /Skip, show me my desk/ }).click();
  await page.getByRole("navigation", { name: "Work areas" }).getByRole("button", { name: "Case library" }).click();
  await page.getByRole("button", { name: /program brief/ }).click();
  const deck = page.getByRole("region", { name: "Program brief cards" });
  await expect(deck.getByRole("heading", { level: 2 })).toHaveText(/One squad\. One business/);
  await deck.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(deck.getByRole("heading", { level: 2 })).toHaveText(/A host needs help/);
  await deck.getByRole("tab", { name: /No conflicts/ }).click();
  await expect(deck.getByRole("tabpanel")).toContainText("supplier relationship");
  await page.screenshot({ path: "outputs/internship-brief-cards.png" });
  await page.getByRole("button", { name: /^Card 10:/ }).click();
  await expect(deck.getByRole("button", { name: /Watch your mentor work through the bakery/ })).toBeVisible();
  await deck.getByRole("button", { name: "Back to today" }).click();
  await expect(page.locator('div[data-done="true"]', { hasText: "Go through the program brief" })).toBeVisible();
});
