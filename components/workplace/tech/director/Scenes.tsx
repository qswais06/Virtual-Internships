"use client";
import { CheckCircle2, FlaskConical, GitBranch, GitMerge, GitPullRequest, MessageSquare, Ticket } from "lucide-react";
import Character from "../../Character";
import Person from "../ui/Person";
import { PEOPLE, TEAM } from "../content/people";
import type { Scene } from "./script";
import d from "../../internship/director/director.module.css";

// Motion scenes for the kickoff, before the live tour of the workspace.
export default function SceneStage({ scene }: { scene: Scene }) {
  return (
    <div className={d.stage} aria-hidden="true">
      <div className={d.stageInner}>
        {scene === "company" && (
          <div className={d.welcome}>
            <div className={d.welcomeFace}><Character name="manager" speaking /></div>
            <div>
              <p className={d.kicker}>Balesh · For companies</p>
              <h1 className={d.big}>The virtual internship.</h1>
              <p className={d.sub}>What your interns do, and how your team runs it.</p>
            </div>
          </div>
        )}
        {scene === "welcome" && (
          <div className={d.welcome}>
            <div className={d.welcomeFace}><Character name="manager" speaking /></div>
            <div>
              <p className={d.kicker}>Balesh · Engineering</p>
              <h1 className={d.big}>Welcome to the team.</h1>
              <p className={d.sub}>Ten workdays, real code, real reviews.</p>
            </div>
          </div>
        )}
        {scene === "product" && (
          <div className={d.street}>
            <p className={d.kicker}>What we build</p>
            <h2 className={d.title}>A student app that people depend on</h2>
            <div className={d.shops}>
              {[
                { t: "Find internships", s: "Search in Arabic and English, filters, deadlines", warn: "Closes 3 hours early" },
                { t: "Apply", s: "Phone number, a note, one click", warn: "Sent twice" },
                { t: "Premium", s: "University promo codes, monthly or semester", warn: "Payment refused" },
              ].map((x, i) => (
                <div key={x.t} className={d.shop} style={{ animationDelay: `${i * 140}ms` }}>
                  <div className={d.shopArt} style={{ background: "#fff", display: "grid", alignContent: "center", gap: 6, padding: 18 }}>
                    <strong style={{ fontSize: 20, color: "#0C1B2A" }}>{x.t}</strong>
                    <span style={{ fontSize: 14, color: "#3E4C59" }}>{x.s}</span>
                  </div>
                  <span className={d.problem} style={{ animationDelay: `${500 + i * 160}ms` }}>{x.warn}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "team" && (
          <div className={d.students}>
            <p className={d.kicker}>Your team</p>
            <h2 className={d.title}>People to work with, and to ask</h2>
            <div className={d.crowd} style={{ gap: 14 }}>
              {TEAM.map((id, i) => (
                <div key={id} className={d.squad} style={{ width: 112, animationDelay: `${i * 90}ms` }}>
                  <Person id={id} size={64} />
                  <strong style={{ fontSize: 13.5, color: "#0C1B2A" }}>{PEOPLE[id].name.split(" ")[0]}</strong>
                  <span style={{ fontSize: 11.5, color: "#3E4C59", textAlign: "center", lineHeight: 1.3, fontWeight: 500 }}>{PEOPLE[id].short}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "loop" && (
          <div className={d.formula}>
            <p className={d.kicker}>How every change ships</p>
            <div className={d.tiles}>
              {[{ i: <Ticket size={34} />, t: "Ticket" }, { i: <GitBranch size={34} />, t: "Branch" }, { i: <FlaskConical size={34} />, t: "Test" }, { i: <GitPullRequest size={34} />, t: "Pull request" }, { i: <MessageSquare size={34} />, t: "Review" }, { i: <GitMerge size={34} />, t: "Merge" }].map((x, n) => (
                <div key={x.t} className={d.tileWrap}>
                  {n > 0 && <span className={d.plus} style={{ animationDelay: `${n * 150}ms` }}>›</span>}
                  <div className={d.tile} style={{ animationDelay: `${n * 150}ms`, width: 140, height: 140 }}>{x.i}<span>{x.t}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "weeks" && (
          <div className={d.role}>
            <p className={d.kicker}>Your two weeks</p>
            <div className={d.weeks} style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className={d.week}><small>Week 1</small><strong>Fix and learn</strong>{["Two bugs from students", "Review Qais's code", "A design doc", "Arabic search"].map(t => <span key={t}><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> {t}</span>)}</div>
              <div className={d.week} style={{ animationDelay: "160ms" }}><small>Week 2</small><strong>Own it</strong>{["Share links", "A bad morning in production", "The slow network bug", "Someone else's half finished work", "Demo day"].map(t => <span key={t}><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> {t}</span>)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
