"use client";
import Avatar from "../../internship/ui/Avatar";
import { PEOPLE, type PersonId } from "../content/people";
import type { Author } from "../store";

// A teammate's avatar: illustrated for the manager and the mentor, initials for everyone else.
export default function Person({ id, size = 32 }: { id: Author | "rami"; size?: number }) {
  if (id === "intern") return <Avatar initials="You" tint="#0C1B2A" size={size} />;
  if (id === "rami") return <Avatar initials="R" tint="#8A96A3" size={size} />;
  const p = PEOPLE[id as PersonId];
  return p.sprite ? <Avatar person={p.sprite} size={size} /> : <Avatar initials={p.initials} tint={p.tint} size={size} />;
}
