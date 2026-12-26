"use client";
import { memo } from "react";
import type { View } from "./content/program";
import Shell from "./Shell";
import Today from "./views/Today";
import Tickets from "./views/Tickets";
import TeamRoom from "./views/TeamRoom";
import Docs from "./views/Docs";
import Handbook from "./views/Handbook";
import MyWork from "./views/MyWork";
import CodeView, { Rail } from "./code/CodeView";
import Pulls from "./pulls/Pulls";
import { useNav } from "./nav";
import { useStore } from "./store";
import s from "./tech.module.css";

// Pull requests open inside Code, beside the same rail.
function Reviews({ pr, tab }: { pr?: number; tab?: "conversation" | "files" | "checks" }) {
  const nav = useNav();
  const { state } = useStore();
  const back = () => nav.go({ name: "code" });
  const count = state.prs.filter(x => x.status === "open" && (x.number === 57 || x.number === 70 || x.author === "intern")).length;
  return (
    <div className={s.reviews}>
      <Rail active={{ files: false, tests: false, preview: false, ai: false }} onFiles={back} onTests={back} onPreview={back} onAi={back} onReviews={() => nav.go({ name: "pulls" })} reviews={count} reviewing />
      <div className={s.reviewsBody}><Pulls key={`${pr ?? "list"}:${tab ?? ""}`} initial={pr} initialTab={tab} /></div>
    </div>
  );
}

// The workspace for one view, rendered with the intern's store or with a walkthrough's
// sandbox store. Memoised so the walkthrough clock never re-renders it. Older views still
// arrive from walkthroughs and the help agent: Observability is now the INC-7 ticket.
function Workspace({ view, eodSignal }: { view: View; eodSignal: number }) {
  return (
    <Shell full={view.name === "code" || view.name === "pulls"}>
      {view.name === "today" && <Today eodSignal={eodSignal} />}
      {view.name === "tickets" && <Tickets key={view.ticket ?? "board"} initial={view.ticket} />}
      {view.name === "observe" && <Tickets key="INC-7:evidence" initial="INC-7" tab="evidence" />}
      {view.name === "code" && <CodeView key={`${view.file ?? ""}:${view.line ?? ""}`} initialFile={view.file} initialLine={view.line} />}
      {view.name === "pulls" && <Reviews pr={view.pr} tab={view.tab} />}
      {view.name === "messages" && <TeamRoom key={view.thread ?? "team"} initial={view.thread} />}
      {view.name === "handbook" && <Handbook key={view.page ?? "index"} initial={view.page} />}
      {view.name === "docs" && <Docs key={view.doc ?? "docs"} initial={view.doc} />}
      {view.name === "mywork" && <MyWork />}
    </Shell>
  );
}

export default memo(Workspace);
