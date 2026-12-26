import Character from "../../Character";

// Squircle avatars: illustrated sprites for the manager and the mentor, initials for everyone else.
export default function Avatar({ initials, tint, size = 36, person }: { initials?: string; tint?: string; size?: number; person?: "manager" | "mentor" }) {
  if (person) {
    return (
      <span style={{ width: size, height: size, borderRadius: size * 0.32, overflow: "hidden", display: "inline-block", flex: "none", background: person === "manager" ? "#DDEFF2" : "#F3EEE6" }}>
        <Character name={person} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.32, display: "inline-grid", placeItems: "center", flex: "none", background: tint ?? "#5B6B7B", color: "#fff", fontSize: Math.round(size * 0.36), fontWeight: 700, letterSpacing: "0.02em" }}>
      {initials}
    </span>
  );
}
