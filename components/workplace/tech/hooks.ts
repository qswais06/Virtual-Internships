"use client";
import { useMemo } from "react";
import { useStore, type State } from "./store";
import { useNav } from "./nav";
import { focusTicket } from "./selectors";
import type { Ctx } from "./actions";
import type { TicketId } from "./content/tickets";

export function useCtx(): Ctx {
  const { store } = useStore();
  const nav = useNav();
  return useMemo(() => ({ getState: store.getState, dispatch: store.dispatch, sandbox: nav.sandbox, demo: nav.demo, toast: nav.toast }), [store, nav.sandbox, nav.demo, nav.toast]);
}

// The ticket the intern is most likely working on (see focusTicket).
export function activeTicket(state: State): TicketId | null {
  return focusTicket(state);
}
