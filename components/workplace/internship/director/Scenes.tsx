"use client";
import { ArrowRight, BookOpen, CalendarDays, Inbox, MessageCircle, Moon, Plus, Sun, Target, Users } from "lucide-react";
import Character from "../../Character";
import Cover from "../ui/Cover";
import { CASES } from "../content/program";
import { APPLICANTS, FAMILIES } from "../content/people";
import type { Scene } from "./script";
import d from "./director.module.css";

// Act one of the kickoff: motion graphics explaining SWAT before the live tour of the workspace.
// Each scene remounts per narrated beat so its animation starts with the voice.

const PROBLEMS = ["Leftovers every Friday", "Empty mornings", "Cold deliveries", "Prices below cost", "Invisible online", "Lost late arrivals"];
const initials = (n: string) => n.split(" ").filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join("");

export default function SceneStage({ scene }: { scene: Scene }) {
  return (
    <div className={d.stage} role="img" aria-label="Animated explanation of the SWAT program">
      <div className={d.stageInner}>
        {scene === "welcome" && (
          <div className={d.welcome}>
            <div className={d.welcomeFace}><Character name="manager" speaking /></div>
            <div>
              <p className={d.kicker}>Balesh · SWAT operations</p>
              <h2 className={d.big}>Welcome to the team.</h2>
              <p className={d.sub}>Your first two weeks start here.</p>
            </div>
          </div>
        )}
        {scene === "street" && (
          <div className={d.street}>
            <h2 className={d.title}>Good businesses, stuck on one thing.</h2>
            <div className={d.shops}>
              {CASES.map((c, i) => (
                <div key={c.id} className={d.shop} style={{ animationDelay: `${0.15 + i * 0.22}s` }}>
                  <div className={d.shopArt}><Cover c={c} /></div>
                  <span className={d.problem} style={{ animationDelay: `${1.1 + i * 0.35}s` }}>{PROBLEMS[i]}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "students" && (
          <div className={d.students}>
            <h2 className={d.title}>Students who want real work.</h2>
            <div className={d.crowd}>
              {APPLICANTS.concat(APPLICANTS.slice(0, 10)).map((ap, i) => (
                <span key={`${ap.id}${i}`} className={d.face} style={{ background: FAMILIES[ap.family].color, animationDelay: `${0.1 + i * 0.06}s` }}>{initials(ap.name)}</span>
              ))}
            </div>
            <p className={d.sub} style={{ animationDelay: "1.6s" }}>Most internships never let them near a real problem.</p>
          </div>
        )}
        {scene === "formula" && (
          <div className={d.formula}>
            <p className={d.kicker}>SWAT · Students With A Target</p>
            <div className={d.tiles}>
              {[
                { icon: Users, big: "1", label: "squad of students" },
                { icon: BookOpen, big: "1", label: "small business" },
                { icon: Target, big: "1", label: "number to move" },
                { icon: CalendarDays, big: "4", label: "weeks" },
              ].map((t, i, arr) => (
                <div key={t.label} className={d.tileWrap}>
                  <div className={d.tile} style={{ animationDelay: `${0.25 + i * 0.55}s` }}><t.icon size={26} /><strong>{t.big}</strong><span>{t.label}</span></div>
                  {i < arr.length - 1 && <Plus className={d.plus} size={22} style={{ animationDelay: `${0.5 + i * 0.55}s` }} />}
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "cohort" && (
          <div className={d.cohort}>
            <p className={d.kicker}>Cohort 1 · Full House</p>
            <h2 className={d.title}>Food and hospitality, Amman and Zarqa.</h2>
            <div className={d.timeline}>
              {[["6 to 7 Nov", "Bootcamp"], ["8 Nov to 5 Dec", "Four week sprint"], ["8 Dec", "Demo Day"]].map(([when, what], i) => (
                <div key={what} className={d.milestone} style={{ animationDelay: `${0.4 + i * 0.5}s`, flex: i === 1 ? 2.2 : 1 }}><strong>{what}</strong><span>{when}</span></div>
              ))}
            </div>
            <div className={d.squads}>
              {[0, 1, 2, 3].map(i => (
                <div key={i} className={d.squad} style={{ animationDelay: `${1.8 + i * 0.3}s` }}>
                  <div className={d.squadFaces}>{APPLICANTS.slice(i * 4, i * 4 + 4).map(ap => <span key={ap.id} style={{ background: FAMILIES[ap.family].color }}>{initials(ap.name)}</span>)}</div>
                  <ArrowRight size={16} />
                  <div className={d.squadHost}><Cover c={CASES[i]} /></div>
                </div>
              ))}
            </div>
          </div>
        )}
        {scene === "role" && (
          <div className={d.role}>
            <h2 className={d.title}>Your two weeks.</h2>
            <div className={d.weeks}>
              <div className={d.week} style={{ animationDelay: "0.3s" }}>
                <small>Week 1</small><strong>Find the hosts</strong>
                <div className={d.miniCovers}>{CASES.map((c, i) => <div key={c.id} className={i < 4 ? d.picked : d.notPicked} style={{ animationDelay: `${0.8 + i * 0.15}s` }}><Cover c={c} /></div>)}</div>
                <span>Investigate six businesses. Nominate the right four.</span>
              </div>
              <div className={d.week} style={{ animationDelay: "1.2s" }}>
                <small>Week 2</small><strong>Build the squads</strong>
                <div className={d.crowd} style={{ maxWidth: 260 }}>{APPLICANTS.slice(0, 12).map((ap, i) => <span key={ap.id} className={d.face} style={{ background: FAMILIES[ap.family].color, animationDelay: `${1.6 + i * 0.05}s`, width: 34, height: 34, fontSize: 12 }}>{initials(ap.name)}</span>)}</div>
                <span>Choose students and a lead for every host.</span>
              </div>
              <div className={d.week} style={{ animationDelay: "2.1s" }}>
                <small>Day 10</small><strong>Present the plan</strong>
                <div className={d.planIcon}><Character name="manager" /></div>
                <span>Your Cohort 1 plan, reviewed by your manager.</span>
              </div>
            </div>
          </div>
        )}
        {scene === "rhythm" && (
          <div className={d.rhythm}>
            <h2 className={d.title}>How a workday runs.</h2>
            <div className={d.loop}>
              {[
                { icon: Sun, title: "Morning brief", text: "Your manager sends the day's work." },
                { icon: BookOpen, title: "Do the work", text: "Read, mark, work the numbers." },
                { icon: Moon, title: "End of day", text: "Three lines to your manager." },
              ].map((x, i) => (
                <div key={x.title} className={d.loopStep} style={{ animationDelay: `${0.3 + i * 0.6}s` }}><x.icon size={24} /><strong>{x.title}</strong><span>{x.text}</span></div>
              ))}
            </div>
            <div className={d.helpers} style={{ animationDelay: "2.2s" }}>
              <span><MessageCircle size={16} />Your mentor helps you think</span>
              <span><Inbox size={16} />Suhail and the owners answer requests</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
