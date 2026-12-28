"use client";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Lightbulb, Star } from "lucide-react";
import { conflicted, trackOf, TRACKS } from "@/lib/sprint/build";
import type { StudentState } from "@/lib/sprint/types";
import { Board } from "./Board";
import type { Step } from "./Day2";
import { Editor } from "./Editor";
import { answerOf, Corner } from "./mentor";
import { runTests, type Result } from "./runner";
import { Results } from "./Tasks";
import { Term, useDesk } from "./Term";

// Stage 3: the whiteboard on one side, the files it made on the other. One of the files is theirs.
// They write it with their Day 1 code next to them, test it and put it on a branch of their own.
export function Make({ s, act, busy, nav, go }: Step) {
  const t = trackOf(s.track)!, git = s.git!, desk = useDesk(s, act), [file, setFile] = useState(t.file), [res, setRes] = useState<{ results: Result[]; error?: string } | null>(null), [run, setRun] = useState(false), [seen, setSeen] = useState(0), [why, setWhy] = useState(""), [ready, setReady] = useState(false);
  const code = desk.files[file] ?? "", mine = file === t.file, base = t.tests.filter(x => !x.extra), saved = answerOf<{ passed: string[]; done: boolean; extra: boolean }>(s, "build"), done = Boolean(saved?.done), lock = s.designDone;
  const names = [t.file, ...Object.keys(desk.files).filter(f => f !== t.file && (f === "shop.js" || !TRACKS.some(x => x.file === f))).sort()], others = TRACKS.filter(x => x.id !== s.track);
  const files = Object.fromEntries([...names.map(f => [f, { who: f === "shop.js" ? "Uses all the others" : "Made from your board", mine: f === t.file }]), ...others.map(x => [x.file, { who: whoHas(s, x.id) }])]);
  useEffect(() => { if (desk.files[file] === undefined) setTimeout(() => setFile(t.file), 0); }, [desk.files, file, t.file]);
  const test = async () => { setRun(true); const r = await runTests({ tests: t.tests }, desk.files[t.file] ?? ""); setRes(r); setSeen(seen + 1); setRun(false); await desk.flush(); await act("check", { file: t.file, code: desk.files[t.file], passed: r.results.filter(x => x.ok).map(x => x.name) }); };
  const need = res?.results.filter(r => base.some(b => b.name === r.name)) ?? [], extra = res?.results.filter(r => !base.some(b => b.name === r.name)) ?? [], passed = done && !res || (need.length > 0 && need.every(r => r.ok)), first = need.find(r => !r.ok);
  return <><main className="stage" style={{ flex: 1 }}><div className="in full">{nav}
    <div className="stack" style={{ gap: 6 }}><h1>{lock ? "The file you brought to your team" : `Write ${t.file}`}</h1>{!lock && <p className="lead">{t.job} Your whiteboard made the file, and the functions in it are empty. You wrote something very close to it on Day 1.</p>}</div>
    <div className="makegrid">
      <div className="stack">
        <Board small doc={s.design} own={t.part.name} files={files} onFile={f => (names.includes(f) ? setFile(f) : undefined)} onEdit={lock ? undefined : async doc => { await act("design", { doc }); await desk.flush(); if (await act("make")) desk.fresh(); }} />
        {!lock && <Term git={git} desk={desk} next={git.next.build} />}
        {!lock && git.pushed && <div className="card stack">{ready ? <><h2>One last thing</h2><p className="soft">Why did you build it this way, and what are you least sure about? Your team reads this first.</p>
          <textarea autoFocus className="field" rows={4} aria-label="Why did you build it this way?" value={why} onChange={e => setWhy(e.target.value)} /><div className="row"><button className="btn" disabled={!why.trim() || !!busy} onClick={async () => { await desk.flush(); if (await act("submitDesign", { why })) go("room"); }}>Go to my team</button><button className="link small" onClick={() => setReady(false)}>Not yet</button></div></>
          : <><p>{passed ? <><Check className="okmark" aria-hidden /> Your branch is with your team. They can read it now.</> : "Your branch is with your team, and not everything in it works yet. You can go on, and fix it together."}</p><div><button className={`btn ${passed ? "" : "alt"}`} onClick={() => setReady(true)}>Bring it to my team <ArrowRight aria-hidden /></button></div></>}</div>}
      </div>
      <div className="stack">
        <div className="tabs4" role="group" aria-label="Files">{names.map(f => <button key={f} aria-pressed={file === f} onClick={() => setFile(f)}>{f === t.file && <Star aria-hidden />}{f}</button>)}{others.map(x => <span key={x.id} title={`${whoHas(s, x.id)} writes this one`}>{x.file}</span>)}</div>
        <Editor key={file} value={code} onChange={lock ? undefined : v => desk.write(file, v)} readOnly={lock} rows={18} label={file} file={file} note={mine ? "yours" : undefined} />
        {!mine && <p className="soft small">{file === "shop.js" ? "This one puts everything together. Read it, so you know who calls your functions." : "This file came from your whiteboard. Your main job is the one with the star."}</p>}
        {!lock && <div className="row"><button className="btn" disabled={run || conflicted(desk.files[t.file] ?? "")} onClick={test}>{run ? "Running" : `Test ${t.file}`}</button><span className="soft small grow">{passed ? "Everything it needs works." : first ? `Look at this one first: ${first.name.toLowerCase()}.` : `${base.length} things have to work.`}</span></div>}
        {res && <div key={seen}><Results res={{ ...res, results: need }} /></div>}
        {passed && !lock && <div className="note extra5"><Lightbulb aria-hidden /><div><b>Want to go further?</b> {t.extra}{extra.length > 0 && <Results res={{ results: extra }} />}</div></div>}
        <section className="card stack"><h2>From Day 1</h2><p className="small soft">Open what you wrote then. This file works the same way.</p>{t.day1.map(d => { const a = answerOf<{ code?: string }>(s, d.step); return <details key={d.step}><summary>{d.name}</summary>{a?.code ? <Editor readOnly value={a.code} rows={6} label={`Your Day 1 code for ${d.name}`} /> : <p className="small soft" style={{ paddingTop: 8 }}>You have not written this one yet. It is in Day 1, and it is worth the ten minutes.</p>}</details>; })}</section>
        {lock && <div><button className="btn" onClick={() => go("room")}>Go to your team <ArrowRight aria-hidden /></button></div>}
      </div></div>
  </div></main><Corner s={s} act={act} step="build" code={`${file}\n${code}${res ? `\n\nTests: ${res.error ?? res.results.map(r => `${r.ok ? "pass" : "fail"}: ${r.name}${r.error ? ` (${r.error})` : ""}`).join("; ")}` : ""}`} /></>;
}
export const whoHas = (s: StudentState, track: string) => s.lanes.filter(l => l.id === track).map(l => (l.by === s.me.id ? "You" : l.by ? l.name : "The practice teammate")).join(" and ");
