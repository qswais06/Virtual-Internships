"use client";
import { createContext, useContext } from "react";
import type { Intern } from "./types";

export type Tab = "overview" | "interns" | "tasks" | "messages" | "team";

export type Nav = {
  interns: Intern[];
  now: number;
  go: (tab: Tab) => void;
  openIntern: (id: string) => void;
  openTask: (id: string) => void;
  openReport: (id: string) => void;
  message: (thread: string) => void;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav() {
  const nav = useContext(NavContext);
  if (!nav) throw new Error("Console navigation missing");
  return nav;
}
