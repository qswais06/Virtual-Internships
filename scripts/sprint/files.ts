// Reference answers for the four files of Day 2, used by the tests and the demo. Spoilers.
export const FILES: Record<string, string> = {
  "stock.js": `async function reserve(db, size, keep = 0) {
  const rows = await db.query("UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > $2 RETURNING stock", [size, keep]);
  return rows.length === 1;
}
async function giveBack(db, size) {
  await db.query("UPDATE sizes SET stock = stock + 1 WHERE size = $1", [size]);
}
async function sellInShop(db, size) {
  return reserve(db, size);
}
`,
  "payments.js": `async function pay(bank, order) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await bank.charge({ amount: order.total, key: "order-" + order.id });
    } catch (err) {
      if (err.declined) return null;
    }
  }
  return null;
}
function payAt(place) {
  return Math.floor(place / 8) * 1000;
}
`,
  "gate.js": `function createGate({ limit, windowMs }) {
  const tries = new Map(), phones = new Set();
  return {
    allow(account, now) {
      const mine = tries.get(account);
      if (!mine || now - mine.start >= windowMs) {
        tries.set(account, { start: now, count: 1 });
        return true;
      }
      if (mine.count >= limit) return false;
      mine.count++;
      return true;
    },
    onePair(phone) {
      if (phones.has(phone)) return false;
      phones.add(phone);
      return true;
    },
    waitFor(account, now) {
      const mine = tries.get(account);
      return mine && mine.count >= limit ? Math.max(0, mine.start + windowMs - now) : 0;
    },
  };
}
`,
  "pages.js": `function createPages(db, keepMs) {
  const copies = new Map();
  return {
    async left(size, now) {
      const copy = copies.get(size);
      if (copy && now - copy.at < keepMs) return copy.answer;
      const answer = db.query("SELECT stock FROM sizes WHERE size = $1", [size]).then(rows => rows[0].stock);
      copies.set(size, { at: now, answer });
      return answer;
    },
  };
}
async function labels(db, after) {
  return db.query("SELECT id, size FROM orders WHERE id > $1 ORDER BY id LIMIT 50", [after]);
}
`,
};
