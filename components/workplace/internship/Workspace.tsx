"use client";
import { memo } from "react";
import type { View } from "./content/program";
import Shell from "./Shell";
import Today from "./views/Today";
import Library from "./views/Library";
import BriefCards from "./views/BriefCards";
import Messages from "./views/Messages";
import Shortlist from "./views/Shortlist";
import Squads from "./views/Squads";
import Leads from "./views/Leads";
import Kickoff from "./views/Kickoff";
import Final from "./views/Final";
import MyWork from "./views/MyWork";
import DocReader from "./reader/DocReader";

// The workspace UI for one view. Rendered with the intern's store, or with a sandbox store
// while a narrated walkthrough drives it. Memoised so the walkthrough clock, which re-renders
// the player many times a second, never re-renders the workspace underneath it.
function Workspace({ view, eodSignal }: { view: View; eodSignal: number }) {
  return (
    <Shell>
      {view.name === "today" && <Today eodSignal={eodSignal} />}
      {view.name === "library" && <Library />}
      {view.name === "brief" && <BriefCards />}
      {view.name === "doc" && <DocReader key={`${view.doc}:${view.exhibit ?? ""}`} doc={view.doc} initialExhibit={view.exhibit} />}
      {view.name === "messages" && <Messages key={view.thread ?? "inbox"} initial={view.thread} />}
      {view.name === "shortlist" && <Shortlist />}
      {view.name === "squads" && <Squads initialHost={view.host} />}
      {view.name === "leads" && <Leads />}
      {view.name === "kickoff" && <Kickoff initialHost={view.host} />}
      {view.name === "final" && <Final />}
      {view.name === "mywork" && <MyWork />}
    </Shell>
  );
}

export default memo(Workspace);
