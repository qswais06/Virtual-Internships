import "server-only";
import type { TrackId } from "./build";

// The practice teammate writes the files nobody in the team has. Their code works and passes its
// tests, and every file comes with one question a team should talk about. Launch night shows the price of most of them.
export const MATE_FILES: Record<TrackId, { code: string; commit: string; why: string; ask: string }> = {
  stock: {
    commit: "Take a pair in one step, the shop uses the same door",
    why: "The database checks and takes the pair in one step. The till in Amman uses the same function, so there is only one number.",
    ask: "We take the pair first and the money after. While a slow payment runs, nobody else can have that pair. Is that the right way round?",
    code: `// stock.js: nobody is promised a pair that does not exist
async function reserve(db, size) {
  const rows = await db.query(
    "UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > 0 RETURNING stock",
    [size]
  );
  return rows.length === 1;
}

async function giveBack(db, size) {
  await db.query("UPDATE sizes SET stock = stock + 1 WHERE size = $1", [size]);
}

// the till in Amman takes from the same pairs
async function sellInShop(db, size) {
  return reserve(db, size);
}
`,
  },
  payments: {
    commit: "One key for every order, five payments a second",
    why: "Every order has one key, so a second try can't charge twice. I send five a second. The company allows ten, but I want to be safe.",
    ask: "I send five payments a second and we may send ten. Do we want people to wait that long?",
    code: `// payments.js: everybody pays exactly once
async function pay(bank, order) {
  const key = "order-" + order.id;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await bank.charge({ amount: order.total, key });
    } catch (err) {
      // silence is not a no, so ask again with the same key
    }
  }
  return null;
}

// five a second, to be very safe
function payAt(place) {
  return Math.floor(place / 5) * 1000;
}
`,
  },
  gate: {
    commit: "Count tries for every account, one pair for one phone",
    why: "I count the tries of every account and start again after a while. One phone number gets one pair, so forty accounts with one phone don't help.",
    ask: "Somebody whose payment fails can't try again, because their phone number is used up. Is that okay?",
    code: `// gate.js: real people get in, and nobody takes everything
function createGate({ limit, windowMs }) {
  const tries = new Map();
  const phones = new Set();

  return {
    allow(account, now) {
      const mine = tries.get(account);
      if (!mine || now - mine.start >= windowMs) {
        tries.set(account, { start: now, count: 1 });
        return true;
      }
      mine.count = mine.count + 1;
      return mine.count <= limit;
    },

    onePair(phone) {
      if (phones.has(phone)) return false;
      phones.add(phone);
      return true;
    },
  };
}
`,
  },
  pages: {
    commit: "Keep a copy of the number, labels fifty at a time",
    why: "Everybody gets a copy of the number, so the database gets one question and not a thousand. Labels come fifty at a time.",
    ask: "My copy can say there is a pair when it is already gone. How old may that number be?",
    code: `// pages.js: everybody can look, and the database stays calm
function createPages(db, keepMs) {
  const copies = new Map();

  return {
    async left(size, now) {
      const copy = copies.get(size);
      if (copy && now - copy.at < keepMs) return copy.stock;

      const rows = await db.query("SELECT stock FROM sizes WHERE size = $1", [size]);
      copies.set(size, { at: now, stock: rows[0].stock });
      return rows[0].stock;
    },
  };
}

async function labels(db, after) {
  return db.query("SELECT id, size FROM orders WHERE id > $1 ORDER BY id LIMIT 50", [after]);
}
`,
  },
};
