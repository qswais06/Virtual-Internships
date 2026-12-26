import type { Applicant } from "../types";
import { FAMILIES } from "./people";

// One page CV for each fictional applicant, as a standalone HTML document. The same markup is
// shown in the profile preview and printed to PDF by scripts/internship-cvs.mts.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function cvDocument(a: Applicant): string {
  const email = `${a.name.toLowerCase().replace(/\s+/g, ".")}@students.balesh.test`;
  const fam = FAMILIES[a.family];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(a.name)} CV</title><style>
  @page { size: A4; margin: 16mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color: #1c2430; font-size: 10.5pt; line-height: 1.45; background: #fff; }
  .wrap { max-width: 720px; margin: 0 auto; padding: 28px 30px; }
  header { border-bottom: 2px solid ${fam.color}; padding-bottom: 12px; margin-bottom: 14px; }
  h1 { font-size: 22pt; margin: 0; letter-spacing: -0.01em; }
  .sub { color: #4b5563; margin-top: 2px; }
  .contact { font-size: 9pt; color: #6b7280; margin-top: 6px; }
  h2 { font-size: 9pt; letter-spacing: 0.12em; text-transform: uppercase; color: ${fam.ink}; margin: 16px 0 6px; }
  .item { margin-bottom: 8px; }
  .row { display: flex; justify-content: space-between; gap: 12px; }
  .row b { font-size: 10.5pt; }
  .row span { color: #6b7280; font-size: 9.5pt; white-space: nowrap; }
  ul { margin: 3px 0 0; padding-left: 16px; }
  li { margin: 1px 0; }
  .skills span { display: inline-block; border: 1px solid #d1d5db; border-radius: 4px; padding: 1px 6px; margin: 0 4px 4px 0; font-size: 9pt; }
  .stamp { margin-top: 18px; font-size: 8pt; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 6px; }
  </style></head><body><div class="wrap">
  <header><h1>${esc(a.name)}</h1><div class="sub">${esc(a.major)} · ${esc(a.year)} · ${esc(a.university)}</div>
  <div class="contact">${esc(a.lives)}, Jordan · ${esc(email)} · Balesh profile</div></header>
  <h2>Profile</h2><div>${esc(a.headline)} Interested in ${esc(fam.label.toLowerCase())} work in a real business.</div>
  <h2>Education</h2>${a.cv.education.map(e => `<div class="item">${esc(e)}</div>`).join("")}
  <h2>Experience</h2>${a.cv.experience.map(x => `<div class="item"><div class="row"><b>${esc(x.title)}, ${esc(x.org)}</b><span>${esc(x.when)}</span></div><ul>${x.points.map(pt => `<li>${esc(pt)}</li>`).join("")}</ul></div>`).join("")}
  <h2>Projects</h2>${a.cv.projects.map(x => `<div class="item"><b>${esc(x.title)}</b><ul>${x.points.map(pt => `<li>${esc(pt)}</li>`).join("")}</ul></div>`).join("")}
  <h2>Skills</h2><div class="skills">${a.skills.map(s => `<span>${esc(s)}</span>`).join("")}</div>
  <h2>Languages and tools</h2><div>${esc(a.cv.languages)}</div><div>${esc(a.cv.tools)}</div>
  <div class="stamp">Fictional applicant created for the Balesh SWAT internship simulation. Not a real person.</div>
  </div></body></html>`;
}
