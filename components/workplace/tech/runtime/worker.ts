import { FRAMEWORK_SOURCE } from "./framework";

// Source of the worker that runs the intern's code. It lives inside an opaque origin frame
// with no network access (see sandbox.ts). Files become ES modules through blob URLs with
// their relative imports rewritten; "vitest" resolves to the framework. Test runs isolate
// module graphs per test file, like Vitest. The preview worker keeps one module graph per
// version of the files and answers small operations that drive the student app preview.
// Written without template literals so it fits in a String.raw template.

const BODY = String.raw`
const TICK = String.fromCharCode(96);
const IMPORT_RE = /(\bimport\s*\(\s*|\bfrom\s*|\bimport\s+)(["'])([^"'\n]+)\2/g;
let files = {};
let built = {};
let urlToPath = {};
let frameworkUrl = null;
let logs = [];

function blob(code) { return URL.createObjectURL(new Blob([code], { type: "text/javascript" })); }

function clean(text) {
  let s = String(text);
  Object.keys(urlToPath).forEach(function (url) { s = s.split(url).join(urlToPath[url]); });
  if (frameworkUrl) s = s.split(frameworkUrl).join("vitest");
  return s.replace(/blob:[^\s)]+/g, "(module)");
}

function show(v) {
  if (typeof v === "string") return v;
  try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }
}

["log", "info", "warn", "error", "debug"].forEach(function (level) {
  console[level] = function () {
    logs.push({ level: level === "debug" ? "log" : level, text: clean(Array.prototype.map.call(arguments, show).join(" ")).slice(0, 2000) });
    if (logs.length > 300) logs.shift();
  };
});

function takeLogs() { const out = logs; logs = []; return out; }

function resolvePath(from, spec) {
  const parts = from.split("/");
  parts.pop();
  spec.split("/").forEach(function (seg) {
    if (seg === "" || seg === ".") return;
    if (seg === "..") parts.pop(); else parts.push(seg);
  });
  const p = parts.join("/");
  if (files[p] !== undefined) return p;
  if (files[p + ".js"] !== undefined) return p + ".js";
  if (files[p + "/index.js"] !== undefined) return p + "/index.js";
  return p;
}

function specs(code) {
  const out = [];
  code.replace(IMPORT_RE, function (m, pre, q, spec) { out.push(spec); return m; });
  return out;
}

function build(path, chain) {
  if (built[path]) return built[path];
  if (files[path] === undefined) throw new Error("Cannot find " + path);
  if (chain.indexOf(path) >= 0) throw new Error("Circular import: " + chain.concat(path).join(" imports "));
  const next = chain.concat(path);
  const map = {};
  specs(files[path]).forEach(function (spec) {
    if (spec === "vitest") { map[spec] = frameworkUrl; return; }
    if (spec.charAt(0) !== ".") throw new Error(path + " imports \"" + spec + "\", a package. This workspace cannot install packages; use code from the repo.");
    const target = resolvePath(path, spec);
    if (files[target] === undefined) throw new Error(path + " imports \"" + spec + "\", but " + target + " does not exist.");
    map[spec] = build(target, next);
  });
  const code = files[path].replace(IMPORT_RE, function (m, pre, q, spec) { return pre + q + (map[spec] || spec) + q; });
  const url = blob(code + "\n//# sourceURL=" + path);
  built[path] = url;
  urlToPath[url] = path;
  return url;
}

function bracketHint(code) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  let line = 1, mode = null;
  for (let i = 0; i < code.length; i++) {
    const c = code[i], n = code[i + 1];
    if (c === "\n") line++;
    if (mode === "line") { if (c === "\n") mode = null; continue; }
    if (mode === "block") { if (c === "*" && n === "/") { mode = null; i++; } continue; }
    if (mode) {
      if (c === "\\") { i++; continue; }
      if (c === mode) mode = null;
      else if (c === "\n" && mode !== TICK) return " Check line " + (line - 1) + ": a string is not closed.";
      continue;
    }
    if (c === "/" && n === "/") { mode = "line"; i++; continue; }
    if (c === "/" && n === "*") { mode = "block"; i++; continue; }
    if (c === "'" || c === "\"" || c === TICK) { mode = c; continue; }
    if (c === "(" || c === "[" || c === "{") stack.push({ c: c, line: line });
    else if (pairs[c]) {
      const top = stack.pop();
      if (!top || top.c !== pairs[c]) return " Check line " + line + ": this " + c + " has no matching " + pairs[c] + ".";
    }
  }
  if (stack.length) return " Check line " + stack[stack.length - 1].line + ": this " + stack[stack.length - 1].c + " is never closed.";
  return "";
}

function describeError(error) {
  if (!error) return "Thrown: " + String(error);
  if (error.name === "AssertionError") return clean(error.message);
  const where = String(error.stack || "").split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l.indexOf("at ") === 0; })[0];
  return clean((error.name || "Error") + ": " + error.message + (where ? "\n" + where : ""));
}

async function diagnose(error) {
  if (!error || error.name !== "SyntaxError") return describeError(error);
  const urls = Object.keys(urlToPath);
  for (let i = 0; i < urls.length; i++) {
    try { await import(urls[i]); }
    catch (e) {
      if (e && e.name === "SyntaxError") {
        const path = urlToPath[urls[i]];
        return "SyntaxError in " + path + ": " + e.message + "." + bracketHint(files[path] || "");
      }
    }
  }
  return "SyntaxError: " + error.message;
}

async function runTests(msg) {
  files = msg.files;
  logs = [];
  frameworkUrl = blob(FRAMEWORK);
  const fw = await import(frameworkUrl);
  fw.__reset();
  const loadErrors = [];
  for (let i = 0; i < msg.tests.length; i++) {
    const path = msg.tests[i];
    built = {};
    try {
      fw.__setFile(path);
      await import(build(path, []));
    } catch (e) {
      loadErrors.push({ file: path, error: await diagnose(e) });
    }
  }
  const results = await fw.__run(function (name) { postMessage({ type: "progress", running: name }); });
  postMessage({ type: "done", result: { results: results.map(function (r) { return { file: r.file, name: r.name, ok: r.ok, ms: r.ms, error: r.error ? clean(r.error) : undefined, where: r.where ? clean(r.where) : undefined }; }), loadErrors: loadErrors, logs: takeLogs() } });
}

// ── preview: the student app runs the intern's modules
function mod(path) { return import(build(path, [])); }
function attempt(fn) { try { return { value: fn() }; } catch (e) { return { error: describeError(e) }; } }
function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
function emit(event) { postMessage({ type: "event", event: event }); }

let seed = 7;
function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

let searcher = null;
let liveFilters = {};
let network = "fast";
let applyState = null;

async function ensureSearcher() {
  if (searcher) return searcher;
  const client = await mod("src/search/client.js");
  const filtering = await mod("src/search/filters.js");
  const data = await mod("src/data/listings.js");
  const load = function (query, options) {
    return new Promise(function (resolve, reject) {
      const ms = network === "slow" ? 400 + Math.floor(rand() * 1700) : 30 + Math.floor(rand() * 40);
      const filters = Object.assign({}, liveFilters, { query: query });
      emit({ kind: "request", query: String(query), ms: ms });
      const timer = setTimeout(function () {
        try {
          const found = typeof filtering.search === "function" ? filtering.search(data.LISTINGS, filters) : data.LISTINGS.filter(function (l) { return filtering.matches(l, filters); });
          resolve(found.map(function (l) { return l.id; }));
        } catch (e) { reject(e); }
      }, ms);
      const signal = options && options.signal;
      if (signal && typeof signal.addEventListener === "function") {
        signal.addEventListener("abort", function () {
          clearTimeout(timer);
          const err = new Error("The search was cancelled");
          err.name = "AbortError";
          reject(err);
        });
      }
    });
  };
  const render = function (results, query) {
    const ids = Array.isArray(results) ? results.map(function (r) { return typeof r === "string" ? r : r && r.id; }).filter(Boolean) : [];
    emit({ kind: "render", query: query === undefined ? null : String(query), ids: ids });
  };
  searcher = client.createSearch(load, render);
  return searcher;
}

async function ensureApply() {
  if (applyState) return applyState;
  const submit = await mod("src/apply/submit.js");
  const server = { posts: [], apps: [], keys: {}, failNext: false, net: "fast" };
  const api = {
    post: function (path, body, options) {
      const key = options && options.idempotencyKey ? String(options.idempotencyKey) : null;
      server.posts.push({ listingId: body && body.listingId, key: key });
      emit({ kind: "post", listingId: body && body.listingId, key: key });
      const fails = server.failNext;
      server.failNext = false;
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          if (fails) { reject(new Error("network timeout")); return; }
          if (key && server.keys[key]) { resolve({ id: server.keys[key] }); return; }
          const id = "app_" + (server.apps.length + 1);
          server.apps.push({ id: id, listingId: body && body.listingId, phone: body && body.phone, key: key });
          if (key) server.keys[key] = id;
          resolve({ id: id });
        }, server.net === "slow" ? 1600 : 350);
      });
    },
  };
  const send = typeof submit.createApplier === "function" ? submit.createApplier(api) : function (form) { return submit.submitApplication(api, form); };
  applyState = { server: server, send: send, wrapped: typeof submit.createApplier === "function" };
  return applyState;
}

function inbox(state) { return { posts: state.server.posts.length, apps: state.server.apps.slice(-20), wrapped: state.wrapped }; }

const OPS = {
  cards: async function (args) {
    const data = await mod("src/data/listings.js");
    const format = await mod("src/internships/format.js");
    const deadline = await mod("src/internships/deadline.js");
    const at = new Date(args.now);
    return data.LISTINGS.map(function (l) {
      return {
        id: l.id, title: l.title, titleAr: l.titleAr, company: l.company, city: l.city, field: l.field, paid: l.paid, remote: l.remote, deadline: l.deadline, stipendRaw: l.stipend === undefined ? null : l.stipend,
        stipend: attempt(function () { return format.stipendLabel(l); }),
        badge: attempt(function () { return deadline.deadlineLabel(l, at); }),
        open: attempt(function () { return deadline.isOpen(l, at); }),
      };
    });
  },
  search: async function (args) {
    liveFilters = args.filters || {};
    network = args.network === "slow" ? "slow" : "fast";
    const search = await ensureSearcher();
    Promise.resolve().then(function () { return search(args.query || ""); }).catch(function (e) {
      if (e && e.name === "AbortError") return;
      emit({ kind: "searchError", query: args.query || "", error: describeError(e) });
    });
    return { sent: true };
  },
  phone: async function (args) {
    const phone = await mod("src/apply/phone.js");
    return attempt(function () { return phone.normalizePhone(args.input); });
  },
  apply: async function (args) {
    const state = await ensureApply();
    state.server.net = args.network === "slow" ? "slow" : "fast";
    if (args.failNext) state.server.failNext = true;
    try {
      const result = await state.send({ listingId: args.listingId, phone: args.phone, note: "" });
      return { result: result, inbox: inbox(state) };
    } catch (e) {
      return { error: describeError(e), inbox: inbox(state) };
    }
  },
  inbox: async function () { return inbox(await ensureApply()); },
  plans: async function () {
    const plans = await mod("src/billing/plans.js");
    const money = await mod("src/lib/money.js");
    const config = await mod("src/config.js");
    return { flag: Boolean(config.FLAGS && config.FLAGS.promoCodes), plans: Object.keys(plans.PLANS).map(function (k) { const p = plans.PLANS[k]; return { id: p.id, name: p.name, price: p.price, display: money.formatJod(p.price) }; }) };
  },
  checkout: async function (args) {
    const checkout = await mod("src/billing/checkout.js");
    const provider = await mod("src/lib/provider.js");
    const money = await mod("src/lib/money.js");
    const p = provider.createProvider();
    try {
      const result = checkout.checkout(p, { planId: args.planId, student: "stu_preview", code: args.code || undefined, now: new Date(args.now) });
      const charged = p.charges[0];
      return { ok: Boolean(result && result.ok), error: result && result.error, amount: charged ? charged.amount : null, display: charged ? money.formatJod(charged.amount) : null };
    } catch (e) {
      return { ok: false, thrown: describeError(e) };
    }
  },
  share: async function (args) {
    const query = await mod("src/search/query.js");
    return attempt(function () { return String(query.toQuery(args.filters)); });
  },
  open: async function (args) {
    const query = await mod("src/search/query.js");
    return attempt(function () { return query.fromQuery(args.link); });
  },
};

self.onmessage = function (event) {
  const msg = event.data || {};
  if (msg.type === "test") {
    runTests(msg).catch(function (e) { postMessage({ type: "done", result: { results: [], loadErrors: [{ file: "", error: String(e && e.message || e) }], logs: takeLogs() } }); });
  } else if (msg.type === "load") {
    files = msg.files || {};
    built = {};
    frameworkUrl = blob(FRAMEWORK);
  } else if (msg.type === "call") {
    Promise.resolve().then(function () {
      const op = OPS[msg.op];
      if (!op) throw new Error("Unknown preview action " + msg.op);
      return op(msg.args || {});
    }).then(
      function (value) { postMessage({ type: "result", id: msg.id, result: { value: value, logs: takeLogs() } }); },
      function (error) { diagnose(error).then(function (text) { postMessage({ type: "result", id: msg.id, result: { error: text, logs: takeLogs() } }); }); }
    );
  }
};
`;

export const WORKER_SOURCE = "const FRAMEWORK = " + JSON.stringify(FRAMEWORK_SOURCE) + ";\n" + BODY;
