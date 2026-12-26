"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Plus, Search, Star, UserMinus, X } from "lucide-react";
import type { Applicant, CaseId, Family, SquadRole } from "../types";
import { CASE_BY_ID, CATEGORIES } from "../content/program";
import { APPLICANTS, FAMILIES, ROLES, SLOT_LABELS, TEAMS } from "../content/people";
import { cvDocument } from "../content/cv";
import { useStore } from "../store";
import { applicantById, hosts, placedIn, sharedSlots, squadChecks } from "../selectors";
import { useNav } from "../nav";
import Avatar from "../ui/Avatar";
import a from "../app.module.css";
import p from "../panel.module.css";
import s from "../people.module.css";

const DAYS5 = ["Sun", "Mon", "Tue", "Wed", "Thu"] as const;
const initials = (name: string) => name.split(" ").filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join("");
const NEEDS_HINT: Record<string, string> = {
  operations: "Someone to time and map how the work flows, someone comfortable with numbers for the baseline, and someone who can build the checklist or tool.",
  finance: "Someone who can cost and price things, someone to build a simple tracker, and someone who can explain money to the owner kindly.",
  marketing: "Someone who makes content people watch, someone who tracks what changes, and someone to talk to customers.",
  customer: "Someone who writes clear messages, someone who can map the customer's steps, and someone to measure complaints or waits.",
  people: "Someone to interview staff, someone to map roles and hours, and someone to document the new routine.",
};

export function Slots({ a: ap, shared }: { a: Applicant; shared?: string[] }) {
  return (
    <div className={s.slots} style={{ ["--fam" as string]: FAMILIES[ap.family].color }} aria-label={`Available: ${ap.slots.map(x => SLOT_LABELS[x]).join(", ")}`}>
      {DAYS5.map(d => (
        <div key={d}>{d}
          {(["AM", "PM"] as const).map(h => <i key={h} data-on={ap.slots.includes(`${d}${h}`)} data-shared={shared?.includes(`${d}${h}`) && ap.slots.includes(`${d}${h}`)} title={`${d} ${h === "AM" ? "morning" : "afternoon"}`} />)}
        </div>
      ))}
    </div>
  );
}

export default function Squads({ initialHost }: { initialHost?: CaseId }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const hostList = hosts(state);
  const [host, setHost] = useState<CaseId | undefined>(initialHost && hostList.includes(initialHost) ? initialHost : hostList[0]);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlyShared, setOnlyShared] = useState(false);
  const [hidePlaced, setHidePlaced] = useState(false);
  const [onlyLong, setOnlyLong] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const squad = host ? state.squads[host] : undefined;
  const memberIds = squad?.members.map(m => m.id) ?? [];
  const shared = sharedSlots(memberIds);
  const longlist = host ? state.longlist[host] ?? [] : [];

  const visible = APPLICANTS.filter(ap => {
    if (state.withdrawn?.student === ap.id) return false;
    const q = query.trim().toLowerCase();
    if (q && !`${ap.name} ${ap.major} ${ap.skills.join(" ")} ${ap.uniShort} ${ap.lives}`.toLowerCase().includes(q)) return false;
    if (onlyShared && memberIds.length && !ap.slots.some(sl => shared.includes(sl))) return false;
    if (hidePlaced && placedIn(state, ap.id) && placedIn(state, ap.id) !== host) return false;
    if (onlyLong && !longlist.includes(ap.id)) return false;
    return true;
  });

  if (!host) {
    return (
      <div className={a.page}>
        <p className={a.eyebrow}>Squad builder</p>
        <h1 className={a.h1}>Choose your hosts first</h1>
        <p className={a.lede}>Squads are built for the businesses you nominate. Sign debriefs for your strongest cases and lock in your shortlist, then come back.</p>
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          <button className={p.primary} onClick={() => nav.go({ name: "shortlist" })}>Open the shortlist</button>
          <button className={p.secondary} onClick={() => nav.go({ name: "library" })}>Case library</button>
        </div>
      </div>
    );
  }

  const c = CASE_BY_ID[host];
  const debrief = state.debriefs[host];
  const checks = squadChecks(state, host);
  const add = (id: string) => dispatch({ type: "addMember", host, id });
  const full = (squad?.members.length ?? 0) >= 4;
  const opened = open ? applicantById[open] : null;

  return (
    <div className={a.page} style={{ maxWidth: 1400 }}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Deliverable · days 6 to 9</p>
          <h1 className={a.h1}>Squad builder</h1>
          <p className={a.lede}>Eighteen students made the shortlist. Each colour is an area of strength. Open a card to read the application, the micro task and the CV, then build a squad of three or four for each host and say why each person fits that business.</p>
        </div>
      </div>
      <div className={s.hostTabs} role="tablist" aria-label="Hosts">
        {hostList.map(h => {
          const n = state.squads[h]?.members.length ?? 0;
          return <button key={h} role="tab" aria-selected={h === host} className={s.hostTab} onClick={() => setHost(h)}><i style={{ background: CASE_BY_ID[h].cover.accent }} />{CASE_BY_ID[h].name}<small>{n}/4</small></button>;
        })}
      </div>
      <div className={s.builder}>
        <div className={s.tray}>
          <div className={s.hostCard}>
            <small>Building the squad for</small>
            <h2>{c.name}</h2>
            <div className={s.hostMeta}>
              {debrief?.category && <span>{CATEGORIES[debrief.category].label}</span>}
              {debrief?.kpi && <span>Measure: {debrief.kpi}</span>}
              <span>{c.area}</span>
            </div>
            <p>{debrief?.bottleneck || "No bottleneck written yet. Your debrief for this case will help you choose the right people."}</p>
            <textarea aria-label="What this squad needs" dir="auto" value={squad?.needs ?? ""} placeholder={`What this squad needs. For example: ${NEEDS_HINT[debrief?.category || "operations"]}`} onChange={e => dispatch({ type: "squadNeeds", host, needs: e.target.value })} />
          </div>
          {state.withdrawn?.host === host && (squad?.members.length ?? 0) < 3 && (
            <div className={s.notice}><UserMinus size={14} style={{ verticalAlign: -2 }} /> {applicantById[state.withdrawn.student]?.name} withdrew. Choose a replacement and update the reasons.</div>
          )}
          <div className={s.seats} onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={e => { e.preventDefault(); setDragOver(false); const id = e.dataTransfer.getData("text/plain"); if (id) add(id); }} data-tour="seats">
            <div className={s.seatsHead}><strong>Squad</strong><span>{squad?.members.length ?? 0} of 3 to 4 · {shared.length ? `shared: ${shared.map(x => SLOT_LABELS[x]).join(", ")}` : "no shared half day yet"}</span></div>
            {squad?.members.map(m => {
              const ap = applicantById[m.id];
              return (
                <div key={m.id} className={s.seat}>
                  <div className={s.seatTop}>
                    <Avatar initials={initials(ap.name)} tint={FAMILIES[ap.family].color} size={34} />
                    <span><strong>{ap.name}</strong><small>{FAMILIES[ap.family].short} · {ap.uniShort} · {ap.hours}h a week</small></span>
                    <button className={p.iconButton} aria-label={`Remove ${ap.name}`} onClick={() => dispatch({ type: "removeMember", host, id: m.id })}><X size={15} /></button>
                  </div>
                  <select aria-label={`${ap.name}'s role`} value={m.role} onChange={e => dispatch({ type: "updateMember", host, id: m.id, patch: { role: e.target.value as SquadRole } })}>
                    <option value="">Role in the squad</option>
                    {(Object.keys(ROLES) as SquadRole[]).map(r => <option key={r} value={r}>{ROLES[r].label}: {ROLES[r].about}</option>)}
                  </select>
                  <textarea aria-label={`Why ${ap.name} for ${c.name}`} dir="auto" value={m.reason} placeholder={`Why ${ap.name.split(" ")[0]} for ${c.name}?`} onChange={e => dispatch({ type: "updateMember", host, id: m.id, patch: { reason: e.target.value } })} />
                </div>
              );
            })}
            {Array.from({ length: Math.max(0, 3 - (squad?.members.length ?? 0)) }, (_, i) => (
              <div key={i} className={s.emptySeat} data-drop={dragOver}>Seat {(squad?.members.length ?? 0) + i + 1}: drag a card here or press Add</div>
            ))}
            {(squad?.members.length ?? 0) === 3 && <div className={s.emptySeat} data-drop={dragOver}>Optional fourth seat</div>}
          </div>
          <div className={p.card} style={{ padding: 14 }}>
            <h3 className={p.cardTitle} style={{ marginBottom: 8 }}>Formation rules</h3>
            <div className={s.checks}>
              {checks.map(ch => <div key={ch.id}>{ch.ok ? <CheckCircle2 size={16} className={s.ok} /> : <AlertTriangle size={16} className={s.warn} />}<span><b>{ch.label}</b>{ch.detail}</span></div>)}
            </div>
          </div>
        </div>

        <div>
          <div className={s.paletteTools}>
            <span style={{ position: "relative", flex: 1, minWidth: 200, display: "flex" }}>
              <Search size={15} style={{ position: "absolute", left: 10, top: 10, color: "#8A96A3" }} />
              <input className={s.search} style={{ paddingLeft: 32 }} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search names, skills, universities, areas" aria-label="Search applicants" />
            </span>
            <button className={s.toggle} aria-pressed={onlyShared} onClick={() => setOnlyShared(v => !v)}>Fits the squad&apos;s times</button>
            <button className={s.toggle} aria-pressed={hidePlaced} onClick={() => setHidePlaced(v => !v)}>Hide placed</button>
            <button className={s.toggle} aria-pressed={onlyLong} onClick={() => setOnlyLong(v => !v)}><Star size={12} /> Longlist</button>
          </div>
          {(Object.keys(FAMILIES) as Family[]).map(f => {
            const list = visible.filter(ap => ap.family === f);
            if (!list.length) return null;
            return (
              <section key={f} className={s.family} aria-label={FAMILIES[f].label}>
                <div className={s.familyHead}>
                  <span className={s.familySwatch} style={{ background: FAMILIES[f].color }}>{FAMILIES[f].short[0]}</span>
                  <div><strong>{FAMILIES[f].label}</strong><small>{FAMILIES[f].about}</small></div>
                  <em>{list.length}</em>
                </div>
                <div className={s.cards}>
                  {list.map(ap => {
                    const where = placedIn(state, ap.id);
                    const fam = FAMILIES[ap.family], fam2 = FAMILIES[ap.second];
                    const starred = longlist.includes(ap.id);
                    return (
                      <div key={ap.id} role="button" tabIndex={0} className={s.card} draggable data-placed={where ? (where === host ? "here" : "other") : undefined}
                        style={{ ["--fam" as string]: fam.color, ["--fam2" as string]: fam2.color }}
                        onDragStart={e => e.dataTransfer.setData("text/plain", ap.id)}
                        onClick={() => { setOpen(ap.id); dispatch({ type: "viewProfile", id: ap.id }); }}
                        onKeyDown={e => { if (e.key === "Enter") { setOpen(ap.id); dispatch({ type: "viewProfile", id: ap.id }); } }}
                        data-tour={`card-${ap.id}`}>
                        <div className={s.band} />
                        <div className={s.cardBody}>
                          <div className={s.cardTop}>
                            <Avatar initials={initials(ap.name)} tint={fam.color} size={38} />
                            <span><strong>{ap.name}</strong><small>{ap.uniShort} · {ap.major} · {ap.year.replace(" year", "")}</small></span>
                          </div>
                          <p className={s.headline}>{ap.headline}</p>
                          <div className={s.skills}>{ap.skills.slice(0, 3).map(sk => <span key={sk}>{sk}</span>)}</div>
                          <Slots a={ap} shared={shared} />
                        </div>
                        <div className={s.cardFoot}>
                          {ap.team && <span className={`${s.tag} ${s.tagTeam}`}>{TEAMS[ap.team].name}</span>}
                          <span className={s.tag}>{ap.hours}h</span>
                          <span className={s.tag}>{ap.lives}</span>
                          {!ap.filming && <span className={s.tag}>No filming</span>}
                          {where && <span className={`${s.tag} ${where === host ? s.tagHere : s.tagElse}`}>{where === host ? "In this squad" : CASE_BY_ID[where].name}</span>}
                          <button className={s.starButton} aria-pressed={starred} aria-label={starred ? "Remove from longlist" : `Longlist for ${c.name}`} onClick={e => { e.stopPropagation(); dispatch({ type: "longlist", host, id: ap.id, on: !starred }); }}><Star size={14} fill={starred ? "currentColor" : "none"} /></button>
                          {!where && <button className={s.addButton} disabled={full} onClick={e => { e.stopPropagation(); add(ap.id); }}><Plus size={12} />Add</button>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      {opened && <Profile ap={opened} host={host} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Profile({ ap, host, onClose }: { ap: Applicant; host: CaseId; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [tab, setTab] = useState<"profile" | "application" | "task" | "cv">("profile");
  const where = placedIn(state, ap.id);
  const squad = state.squads[host];
  const starred = (state.longlist[host] ?? []).includes(ap.id);
  const fam = FAMILIES[ap.family];
  const teammates = ap.team ? APPLICANTS.filter(x => x.team === ap.team && x.id !== ap.id) : [];
  return (
    <aside className={p.drawer} aria-label={`${ap.name} profile`} style={{ width: "min(560px, 100vw)" }}>
      <div className={p.drawerHead}><strong>Applicant profile</strong><button className={p.iconButton} onClick={onClose} aria-label="Close profile"><X size={18} /></button></div>
      <div className={p.drawerBody}>
        <div className={s.profile}>
          <div className={s.profileHead}>
            <Avatar initials={initials(ap.name)} tint={fam.color} size={56} />
            <div><h2>{ap.name}</h2><p>{ap.major}, {ap.year} · {ap.university}</p></div>
          </div>
          <div className={s.profileTabs} role="tablist">
            {([["profile", "Overview"], ["application", "Application"], ["task", "Micro task"], ["cv", "CV"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
          </div>
          {tab === "profile" && (
            <>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>{ap.headline}</p>
              <div className={s.facts}>
                <div><small>Strongest in</small><strong style={{ color: fam.ink }}>{fam.label}</strong></div>
                <div><small>Also</small><strong style={{ color: FAMILIES[ap.second].ink }}>{FAMILIES[ap.second].label}</strong></div>
                <div><small>Lives in</small><strong>{ap.lives}</strong></div>
                <div><small>Time each week</small><strong>{ap.hours} hours</strong></div>
                <div><small>Filming</small><strong>{ap.filming ? "Happy to be filmed" : "Prefers not"}</strong></div>
                <div><small>Applied</small><strong>{ap.team ? `With ${TEAMS[ap.team].name}` : "Individually"}</strong></div>
              </div>
              <div><small style={{ fontSize: 12, color: "var(--muted-foreground)" }}>Available half days</small><Slots a={ap} /></div>
              <div className={s.skills}>{ap.skills.map(sk => <span key={sk}>{sk}</span>)}</div>
              {teammates.length > 0 && <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{TEAMS[ap.team!].story} Teammates: {teammates.map(t => t.name).join(", ")}.</p>}
              <div className={s.screen}><small>Balesh screening note</small>{ap.screenNote}</div>
            </>
          )}
          {tab === "application" && (
            <>
              <div className={s.answer}><h4>Which squad role fits you best, and why?</h4><p>{ap.answers.role}</p></div>
              <div className={s.answer}><h4>A time you fixed or improved something real</h4><p>{ap.answers.fixed}</p></div>
              <div className={s.answer}><h4>Days and times you can commit</h4><p>{ap.answers.availability}</p></div>
              <div className={s.answer}><h4>Experience in a restaurant, café, shop or family business</h4><p>{ap.answers.experience}</p></div>
            </>
          )}
          {tab === "task" && (
            <>
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>The application asked every student to spend 30 minutes at a café or shop, count people in and out, note the busiest ten minutes and write five lines on what slowed the business down.</p>
              <div className={s.tally}>
                <strong>Where: {ap.microTask.place}</strong>
                <strong>Count: {ap.microTask.count} · Busiest: {ap.microTask.busiest}</strong>
                <ol>{ap.microTask.lines.map(l => <li key={l}>{l}</li>)}</ol>
              </div>
            </>
          )}
          {tab === "cv" && (
            <>
              <a className={p.secondary} style={{ justifySelf: "start" }} href={`/workplace/internship/cvs/${ap.id}.pdf`} download={`${ap.name.replace(/ /g, "-")}-CV.pdf`}><Download size={15} />Download CV (PDF)</a>
              <iframe className={s.cvFrame} title={`${ap.name} CV`} srcDoc={cvDocument(ap)} sandbox="" />
            </>
          )}
          <div className={s.drawerActions}>
            {where === host
              ? <button className={p.secondary} onClick={() => dispatch({ type: "removeMember", host, id: ap.id })}><X size={14} />Remove from {CASE_BY_ID[host].name}</button>
              : <button className={p.primary} disabled={Boolean(where) || (squad?.members.length ?? 0) >= 4} onClick={() => dispatch({ type: "addMember", host, id: ap.id })}><Plus size={14} />{where ? `In the ${CASE_BY_ID[where].name} squad` : `Add to ${CASE_BY_ID[host].name}`}</button>}
            <button className={p.secondary} aria-pressed={starred} onClick={() => dispatch({ type: "longlist", host, id: ap.id, on: !starred })}><Star size={14} fill={starred ? "currentColor" : "none"} />{starred ? "Longlisted" : `Longlist for ${CASE_BY_ID[host].name}`}</button>
          </div>
        </div>
      </div>
    </aside>
  );
}
