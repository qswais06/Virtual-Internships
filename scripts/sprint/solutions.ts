// Reference answers for the coding exercises on Day 1 and the tasks on Day 3. Spoilers: students should not read this repository.
// STEPS: the code after each small step of a Day 1 exercise. It holds exactly the lines the mentor
// shows when a student asks for them (coding.ts), and tests/unit/sprint.test.ts checks that.
export const STEPS: Record<string, string[]> = {
  "road.code": [
    `async function slowest(steps, now) {
  for (const step of steps) {
    await step.run();
  }
}`,
    `async function slowest(steps, now) {
  for (const step of steps) {
    const start = now();
    await step.run();
    const took = now() - start;
  }
}`,
    `async function slowest(steps, now) {
  let longest = 0, name = "";
  for (const step of steps) {
    const start = now();
    await step.run();
    const took = now() - start;
    if (took > longest) { longest = took; name = step.name; }
  }
  return name;
}`,
  ],
  "slow.code": [
    `async function listOrders(db, before) {
  const orders = await db.query(
    "SELECT * FROM orders WHERE created_at < $1 ORDER BY created_at DESC",
    [before]
  );
  return orders;
}`,
    `async function listOrders(db, before) {
  const orders = await db.query(
    "SELECT * FROM orders WHERE created_at < $1 ORDER BY created_at DESC LIMIT 50",
    [before]
  );
  return orders;
}`,
    `async function listOrders(db, before) {
  const orders = await db.query(
    "SELECT * FROM orders WHERE created_at < $1 ORDER BY created_at DESC LIMIT 50",
    [before]
  );
  const ids = orders.map(order => order.id);
  const items = await db.query(
    "SELECT * FROM order_items WHERE order_id = ANY($1)",
    [ids]
  );
  return orders;
}`,
    `async function listOrders(db, before) {
  const orders = await db.query(
    "SELECT * FROM orders WHERE created_at < $1 ORDER BY created_at DESC LIMIT 50",
    [before]
  );
  const ids = orders.map(order => order.id);
  const items = await db.query(
    "SELECT * FROM order_items WHERE order_id = ANY($1)",
    [ids]
  );
  for (const order of orders) {
    order.items = items.filter(item => item.order_id === order.id);
  }
  return orders;
}`,
  ],
  "lastpair.code": [
    `async function reserve(db, size) {
  await db.query(
    "UPDATE sizes SET stock = stock - 1 WHERE size = $1",
    [size]
  );
}`,
    `async function reserve(db, size) {
  await db.query(
    "UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > 0",
    [size]
  );
}`,
    `async function reserve(db, size) {
  const rows = await db.query(
    "UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > 0 RETURNING stock",
    [size]
  );
}`,
    `async function reserve(db, size) {
  const rows = await db.query(
    "UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > 0 RETURNING stock",
    [size]
  );
  return rows.length > 0;
}`,
  ],
  "twice.code": [
    `async function pay(bank, order) {
  const receipt = await bank.charge({ amount: order.total });
  return receipt;
}`,
    `async function pay(bank, order) {
  const receipt = await bank.charge({ amount: order.total, key: "order-" + order.id });
  return receipt;
}`,
    `async function pay(bank, order) {
  try {
    const receipt = await bank.charge({ amount: order.total, key: "order-" + order.id });
    return receipt;
  } catch (err) {
    // nobody answered
  }
}`,
    `async function pay(bank, order) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const receipt = await bank.charge({ amount: order.total, key: "order-" + order.id });
      return receipt;
    } catch (err) {
      // nobody answered
    }
  }
}`,
    `async function pay(bank, order) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const receipt = await bank.charge({ amount: order.total, key: "order-" + order.id });
      return receipt;
    } catch (err) {
      // nobody answered
    }
  }
  return null;
}`,
  ],
  "lab.code": [
    `function createGate({ limit, windowMs }) {
  let count = 0;

  return {
    allow(account, now) {
      count = count + 1;
      return count <= limit;
    },
  };
}`,
    `function createGate({ limit, windowMs }) {
  const tries = new Map();

  return {
    allow(account, now) {
      const count = (tries.get(account) ?? 0) + 1;
      tries.set(account, count);
      return count <= limit;
    },
  };
}`,
    `function createGate({ limit, windowMs }) {
  const tries = new Map();
  let start = 0;

  return {
    allow(account, now) {
      if (now - start >= windowMs) {
        tries.clear();
        start = now;
      }
      const count = (tries.get(account) ?? 0) + 1;
      tries.set(account, count);
      return count <= limit;
    },
  };
}`,
  ],
  "line.cache": [
    `function createPages(db, keepMs) {
  return {
    async left(size, now) {
      const rows = await db.query(
        "SELECT stock FROM sizes WHERE size = $1",
        [size]
      );
      return rows[0].stock;
    },
  };
}`,
    `function createPages(db, keepMs) {
  const copies = new Map();

  return {
    async left(size, now) {
      const copy = copies.get(size);
      if (copy) return copy.stock;

      const rows = await db.query(
        "SELECT stock FROM sizes WHERE size = $1",
        [size]
      );
      copies.set(size, { stock: rows[0].stock });
      return rows[0].stock;
    },
  };
}`,
    `function createPages(db, keepMs) {
  const copies = new Map();

  return {
    async left(size, now) {
      const copy = copies.get(size);
      if (copy && now - copy.at < keepMs) return copy.stock;

      const rows = await db.query(
        "SELECT stock FROM sizes WHERE size = $1",
        [size]
      );
      copies.set(size, { stock: rows[0].stock, at: now });
      return rows[0].stock;
    },
  };
}`,
  ],
  "line.code": [
    `function payAt(place, perSecond) {
  return place * 1000;
}`,
    `function payAt(place, perSecond) {
  return place * (1000 / perSecond);
}`,
  ],
};
export const SOLUTIONS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(STEPS).map(([id, all]) => [id, all.at(-1)!])),
  limiter: `function createLimiter({ limit, windowMs }) {
  const seen = new Map();
  return {
    allow(key, now) {
      const recent = (seen.get(key) || []).filter(t => now - t < windowMs);
      const ok = recent.length < limit;
      if (ok) recent.push(now);
      seen.set(key, recent);
      return ok;
    },
  };
}`,
  events: `function handleEvent(state, event) {
  state.seen = state.seen || {};
  if (state.seen[event.id]) return;
  state.seen[event.id] = true;
  const order = state.orders[event.orderId];
  if (!order) return;
  if (event.type === "pending") {
    if (order.status === "new") order.status = "pending";
    return;
  }
  if (event.type === "paid") {
    if (event.amount !== order.total) { order.status = "review"; return; }
    order.status = "paid"; order.paid += event.amount; state.stock[order.sku] -= 1;
  }
  if (event.type === "refunded" && order.status === "paid") {
    order.status = "refunded"; order.paid -= event.amount; state.stock[order.sku] += 1;
  }
}`,
};
