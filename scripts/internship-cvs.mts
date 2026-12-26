// Renders the fictional applicant CVs for the SWAT internship preview to PDF.
//   npx tsx scripts/internship-cvs.mts
// Writes public/workplace/internship/cvs/<id>.pdf using the locally installed Playwright Chromium.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { APPLICANTS } from "../components/workplace/internship/content/people";
import { cvDocument } from "../components/workplace/internship/content/cv";

const OUT = path.resolve("public/workplace/internship/cvs");
mkdirSync(OUT, { recursive: true });
// Same approach as lib/cv/pdf.ts locally: the installed Google Chrome channel.
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const page = await browser.newPage();
for (const a of APPLICANTS) {
  await page.setContent(cvDocument(a), { waitUntil: "load" });
  await page.pdf({ path: path.join(OUT, `${a.id}.pdf`), format: "A4", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  console.log(`ok ${a.id}`);
}
await browser.close();
