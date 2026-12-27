// Reference answers for the coding exercises on Day 1 and the tasks on Day 3. Spoilers: students should not read this repository.
export const SOLUTIONS: Record<string, string> = {
  "slow.code": `function attachItems(orders, items) {
  const byId = new Map();
  for (const o of orders) { o.items = []; byId.set(o.id, o); }
  for (const i of items) byId.get(i.order_id)?.items.push(i);
}`,
  "twice.code": `function payOnce(store, order, charge) {
  const key = "order " + order.id, before = store.get(key);
  if (before !== undefined) return before;
  const receipt = charge(order.total);
  store.set(key, receipt);
  return receipt;
}`,
  "line.code": `function plan(waiting, perSecond) {
  const when = {};
  [...new Set(waiting)].forEach((id, i) => { when[id] = Math.floor(i / perSecond); });
  return when;
}`,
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
