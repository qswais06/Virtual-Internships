"use client";
import { ClipboardList, FileText, LineChart, UserPlus } from "lucide-react";
import Character from "../../Character";
import type { Scene } from "./script";
import d from "../../internship/director/director.module.css";

// Motion scenes that open the console guide, before the live tour of the console.
export default function SceneStage({ scene }: { scene: Scene }) {
  return (
    <div className={d.stage} style={{ zIndex: 97 }} aria-hidden="true">
      <div className={d.stageInner}>
        {scene === "console" && (
          <div className={d.welcome}>
            <div className={d.welcomeFace}><Character name="manager" speaking /></div>
            <div>
              <p className={d.kicker}>Your side</p>
              <h1 className={d.big}>The company console.</h1>
              <div className={d.helpers} style={{ animationDelay: "500ms" }}>
                {[{ i: <UserPlus size={16} />, t: "Add interns" }, { i: <ClipboardList size={16} />, t: "Give them work" }, { i: <LineChart size={16} />, t: "Follow progress" }, { i: <FileText size={16} />, t: "Review and report" }].map(x => <span key={x.t}>{x.i}{x.t}</span>)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
