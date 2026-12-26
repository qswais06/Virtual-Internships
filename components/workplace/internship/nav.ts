"use client";
import { createContext, useContext } from "react";
import type { View } from "./content/program";

export type Film = "kickoff" | "worked";

export type Nav = {
  view: View;
  go: (view: View) => void;
  play: (film: Film) => void;
  toast: (text: string) => void;
  demo: boolean;
  openEod: () => void;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav() {
  const nav = useContext(NavContext);
  if (!nav) throw new Error("Nav context missing");
  return nav;
}
