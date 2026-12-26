// The Balesh engineering team for the internship. The manager and the mentor have illustrated
// characters and voices; everyone else appears with initials. Everyone here is fictional.

export type PersonId = "manager" | "mentor" | "qubti" | "swais" | "nsour";

export type Person = {
  id: PersonId;
  name: string;
  role: string;
  short: string;
  initials: string;
  tint: string;
  owns: string;
  hello: string;
  sprite?: "manager" | "mentor";
};

export const PEOPLE: Record<PersonId, Person> = {
  manager: {
    id: "manager", name: "Your manager", role: "Virtual engineering lead", short: "Manager", initials: "MG", tint: "#0E4E5C", sprite: "manager",
    owns: "Priorities, scope and release decisions. Your standups and one to ones.",
    hello: "Welcome aboard. My door is open: if scope, priorities or a deadline get in your way, tell me early. I would rather hear about a problem on day one than on day nine.",
  },
  mentor: {
    id: "mentor", name: "Your mentor", role: "Virtual senior engineer", short: "Mentor", initials: "MT", tint: "#8A5A2B", sprite: "mentor",
    owns: "Code review, pairing, how the codebase fits together.",
    hello: "Hey, I'm your virtual mentor for the two weeks. When you get stuck, show me what you tried and what happened, and we'll trace it together. I review your pull requests, so expect honest comments.",
  },
  qubti: {
    id: "qubti", name: "Suhail Qubti", role: "Product and partnerships", short: "Product", initials: "SQ", tint: "#B0417A",
    owns: "What we build and why: briefs, scope, what students and employers see.",
    hello: "Hi! I write most of the briefs, so if a ticket is unclear, ask me before you guess. I care a lot about what students and employers actually see on their phones.",
  },
  swais: {
    id: "swais", name: "Qais Swais", role: "Backend engineer, on call this fortnight", short: "Backend", initials: "QS", tint: "#2F6FAE",
    owns: "The API, the data and how it is stored, logs, the payment provider, and the Premium and apply code.",
    hello: "Hey. I own the API and the data, I'm on call these two weeks, and I'm building promo codes for Premium, so I'll probably ask you to review that. If you need logs, a sample of real data, or to know how something is stored, ask me and say what it's for.",
  },
  nsour: {
    id: "nsour", name: "Salma Nsour", role: "Student support and quality", short: "Support", initials: "SN", tint: "#C0612B",
    owns: "Messages from students and employers, screenshots, who was affected, and testing on real phones and slow networks: what counts as done.",
    hello: "Hello! Everything students and employers send us lands with me first, and I test everything on real phones and slow connections before it ships. If you need a screenshot, the exact words someone used, or how to prove something works, ask me.",
  },
};

export const TEAM: PersonId[] = ["manager", "mentor", "qubti", "swais", "nsour"];
export const COFFEE: PersonId[] = ["qubti", "swais", "nsour"];
export const authorName = (id: string) => (id in PEOPLE ? PEOPLE[id as PersonId].name.split(" ")[0] : id === "rami" ? "A former intern" : id === "intern" ? "You" : id);
