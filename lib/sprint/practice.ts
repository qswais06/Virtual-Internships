// The small world every coding exercise runs in: a database, a payment company, a text message
// company and a clock. It is plain JavaScript in a string, because it runs next to the student's
// code in the closed frame (components/sprint/runner.ts) and in the unit tests.
//
// const db = createDb({ sizes: [{ size: 42, stock: 1 }] })
//   await db.query("UPDATE sizes SET stock = stock - 1 WHERE size = $1 AND stock > 0 RETURNING stock", [42])
//   db.asked: how many questions it got. db.tables.sizes: what is in it now
// const bank = createBank(["lost", "ok"])
//   await bank.charge({ amount: 95, key: "order-7" })
//   ok: it works. lost: the money moves and the answer never arrives. down: nothing happens, no answer
//   no: the card is declined (err.declined is true). busy: too many requests, they refuse to look at it
//   bank.taken: all the money that moved. bank.calls: how often it was asked
// const sms = createSms(["lost", "ok"])
//   await sms.send({ to: "079", text: "Hi", id: "m1" })   sms.inbox: what people really received
export const PRACTICE = String.raw`
function createDb(tables, wait) {
  wait = wait || function () { return Promise.resolve(); };
  var db = { asked: 0, biggest: 0, tables: tables };
  function table(name) { if (!Object.prototype.hasOwnProperty.call(tables, name)) throw new Error("There is no table called " + name + ". There is: " + Object.keys(tables).join(", ")); return tables[name]; }
  function value(t, row, params) {
    t = t.trim(); var m;
    if (/^\$\d+$/.test(t)) { var i = Number(t.slice(1)) - 1; if (i < 0 || i >= params.length) throw new Error("The question uses " + t + ", but the list behind it has " + params.length + " values."); return params[i]; }
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (/^'[^']*'$/.test(t)) return t.slice(1, -1);
    if (/^(true|false|null)$/i.test(t)) return t.toLowerCase() === "true" ? true : t.toLowerCase() === "false" ? false : null;
    m = /^(.+)\s*([+-])\s*(\S+)$/.exec(t);
    if (m) { var a = value(m[1], row, params), b = value(m[3], row, params); return m[2] === "+" ? a + b : a - b; }
    if (row && t in row) return row[t];
    throw new Error("The database does not know the word " + t + ".");
  }
  function match(where, params) {
    if (!where) return function () { return true; };
    var parts = where.split(/\s+AND\s+/i).map(function (c) { var m = /^(\w+)\s*(=)\s*ANY\s*\((.+)\)$/i.exec(c.trim()); if (m) return [m[0], m[1], "in", m[3]]; m = /^(.+?)\s*(<=|>=|<>|!=|=|<|>)\s*(.+)$/.exec(c.trim()); if (!m) throw new Error("The database did not understand this condition: " + c); return m; });
    return function (row) { return parts.every(function (m) { var a = value(m[1], row, params), b = value(m[3], row, params); return m[2] === "in" ? Array.isArray(b) && b.some(function (x) { return x == a; }) : m[2] === "=" ? a == b : m[2] === "<" ? a < b : m[2] === ">" ? a > b : m[2] === "<=" ? a <= b : m[2] === ">=" ? a >= b : a != b; }); };
  }
  function pick(cols, row) { cols = cols.trim(); if (cols === "*") return Object.assign({}, row); var out = {}; cols.split(",").forEach(function (c) { c = c.trim(); if (!(c in row)) throw new Error("The database does not know the word " + c + "."); out[c] = row[c]; }); return out; }
  function run(s, params) {
    var m;
    if ((m = /^SELECT (.+?) FROM (\w+)(?: WHERE (.+?))?(?: ORDER BY (\w+)( DESC| ASC)?)?(?: LIMIT (\S+))?$/i.exec(s))) {
      var rows = table(m[2]).filter(match(m[3], params)); if (m[4]) { var k = m[4], d = /DESC/i.test(m[5] || "") ? -1 : 1; rows = rows.slice().sort(function (a, b) { return (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * d; }); }
      if (m[6]) rows = rows.slice(0, value(m[6], null, params));
      return rows.map(function (r) { return pick(m[1], r); });
    }
    if ((m = /^UPDATE (\w+) SET (.+?)(?: WHERE (.+?))?(?: RETURNING (.+))?$/i.exec(s))) {
      var hit = table(m[1]).filter(match(m[3], params)), sets = m[2].split(",").map(function (x) { var e = /^\s*(\w+)\s*=\s*(.+)$/.exec(x); if (!e) throw new Error("The database did not understand SET " + m[2]); return e; });
      hit.forEach(function (r) { var next = sets.map(function (e) { return value(e[2], r, params); }); sets.forEach(function (e, i) { r[e[1]] = next[i]; }); });
      return m[4] ? hit.map(function (r) { return pick(m[4], r); }) : [];
    }
    if ((m = /^INSERT INTO (\w+) ?\((.+?)\) ?VALUES ?\((.+?)\)(?: RETURNING (.+))?$/i.exec(s))) {
      var names = m[2].split(","), vals = m[3].split(","), row = {}; if (names.length !== vals.length) throw new Error("INSERT needs one value for each column.");
      names.forEach(function (n, i) { row[n.trim()] = value(vals[i], null, params); }); table(m[1]).push(row); return m[4] ? [pick(m[4], row)] : [];
    }
    throw new Error("The database did not understand: " + s.slice(0, 80) + ". It knows SELECT, UPDATE and INSERT.");
  }
  db.query = async function (sql, params) {
    if (typeof sql !== "string") throw new Error("db.query needs the question in quotes first, then a list of values.");
    if (params !== undefined && !Array.isArray(params)) throw new Error("The values for db.query go in a list, like [42].");
    db.asked++; await wait(); var out = run(sql.replace(/\s+/g, " ").trim().replace(/;$/, ""), params || []); db.biggest = Math.max(db.biggest, out.length); await wait(); return out;
  };
  return db;
}
function silence(who) { return new Error("No answer from " + who + "."); }
function createBank(plan, wait) {
  wait = wait || function () { return Promise.resolve(); };
  var bank = { calls: 0, taken: 0, refused: 0, charges: [] }, keys = new Map();
  bank.charge = async function (ask) {
    if (!ask || typeof ask !== "object") throw new Error('bank.charge needs an object, like { amount: 95, key: "order-7" }.');
    if (typeof ask.amount !== "number") throw new Error("bank.charge needs an amount that is a number.");
    var what = (typeof plan === "function" ? plan(bank.calls, ask) : plan && plan[bank.calls]) || "ok"; bank.calls++; await wait();
    if (what === "down") throw silence("the payment company");
    if (what === "busy") { bank.refused++; throw new Error("The payment company refused: too many requests."); }
    if (what === "no") { var no = new Error("The card was declined."); no.declined = true; throw no; }
    var k = ask.key === undefined || ask.key === null ? null : String(ask.key), r = k === null ? null : keys.get(k);
    if (!r) { r = { id: "r" + (bank.charges.length + 1), paid: ask.amount }; bank.charges.push({ amount: ask.amount, key: k }); bank.taken += ask.amount; if (k !== null) keys.set(k, r); }
    await wait(); if (what === "lost") throw silence("the payment company");
    return r;
  };
  return bank;
}
function createSms(plan, wait) {
  wait = wait || function () { return Promise.resolve(); };
  var sms = { calls: 0, inbox: [] }, ids = new Set();
  sms.send = async function (m) {
    if (!m || typeof m !== "object") throw new Error('sms.send needs an object, like { to: "079", text: "Hi", id: "m1" }.');
    var what = (plan && plan[sms.calls]) || "ok"; sms.calls++; await wait();
    if (what === "down") throw silence("the message company");
    if (m.id === undefined || !ids.has(String(m.id))) { sms.inbox.push({ to: m.to, text: m.text }); if (m.id !== undefined) ids.add(String(m.id)); }
    await wait(); if (what === "lost") throw silence("the message company");
    return "sent";
  };
  return sms;
}
`;
