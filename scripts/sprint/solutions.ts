// Reference answers for the Day 3 tasks. Spoilers: students should not read this repository.
export const SOLUTIONS: Record<string, string> = {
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
