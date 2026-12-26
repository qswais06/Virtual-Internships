"use client";
import { createContext, useContext } from "react";
import type { Film, View } from "./content/program";
import type { Sandbox } from "./runtime/sandbox";

export type Nav = {
  view: View;
  go: (view: View) => void;
  play: (film: Film) => void;
  toast: (text: string) => void;
  demo: boolean;
  openEod: () => void;
  sandbox: Sandbox | null;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav() {
  const nav = useContext(NavContext);
  if (!nav) throw new Error("Nav context missing");
  return nav;
}
