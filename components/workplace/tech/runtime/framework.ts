// A small Vitest compatible test framework, as module source. The sandbox worker loads it as
// the "vitest" module for the intern's tests; unit tests load the same source in Node, so the
// acceptance checks are verified against the exact framework interns run. Written without
// template literals so it can live in a String.raw template.

export const FRAMEWORK_SOURCE = String.raw`
const tests = [];
const hooks = [];
const stack = [];
let file = "";

export function __setFile(path) { file = path; }
export function __reset() { tests.length = 0; hooks.length = 0; stack.length = 0; }
export function __count() { return tests.length; }

export function describe(name, fn) {
  stack.push(String(name));
  try { fn(); } finally { stack.pop(); }
}
describe.skip = function () {};
describe.only = describe;
describe.each = function (rows) { return function (name, fn) { rows.forEach(function (row) { describe(fill(name, row), function () { fn.apply(null, Array.isArray(row) ? row : [row]); }); }); }; };

export function it(name, fn, timeout) {
  tests.push({ file: file, name: stack.concat(String(name)).join(" > "), fn: fn, timeout: typeof timeout === "number" ? timeout : 2000 });
}
it.skip = function () {};
it.todo = function () {};
it.only = it;
it.each = function (rows) { return function (name, fn) { rows.forEach(function (row) { it(fill(name, row), function () { return fn.apply(null, Array.isArray(row) ? row : [row]); }); }); }; };
export const test = it;

export function beforeEach(fn) { hooks.push({ kind: "each", file: file, scope: stack.join(" > "), fn: fn }); }
export function beforeAll(fn) { hooks.push({ kind: "all", file: file, scope: stack.join(" > "), fn: fn, ran: false }); }
export function afterEach(fn) { hooks.push({ kind: "after", file: file, scope: stack.join(" > "), fn: fn }); }
export function afterAll() {}

function fill(name, row) {
  const values = Array.isArray(row) ? row : [row];
  let i = 0;
  return String(name).replace(/%[sdjio]/g, function () { return show(values[i++]); });
}

function show(v, depth) {
  depth = depth || 0;
  if (typeof v === "string") return JSON.stringify(v);
  if (v === null || v === undefined || typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return String(v);
  if (typeof v === "function") return v.__isSpy ? "[spy]" : "[Function " + (v.name || "anonymous") + "]";
  if (typeof v === "symbol") return v.toString();
  if (v && v.__asym) return v.text;
  if (v instanceof Date) return isNaN(v.getTime()) ? "Invalid Date" : "Date(" + v.toISOString() + ")";
  if (v instanceof Error) return v.name + ": " + v.message;
  if (typeof v.then === "function") return "Promise";
  if (depth > 2) return Array.isArray(v) ? "[...]" : "{...}";
  if (Array.isArray(v)) return "[" + v.slice(0, 20).map(function (x) { return show(x, depth + 1); }).join(", ") + (v.length > 20 ? ", ..." : "") + "]";
  if (v instanceof Map) return "Map(" + v.size + ")";
  if (v instanceof Set) return "Set(" + show(Array.from(v), depth) + ")";
  const keys = Object.keys(v);
  return "{ " + keys.slice(0, 12).map(function (k) { return k + ": " + show(v[k], depth + 1); }).join(", ") + (keys.length > 12 ? ", ..." : "") + " }";
}

function eq(a, b) {
  if (b && b.__asym) return b.test(a);
  if (a && a.__asym) return a.test(b);
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every(function (x, i) { return eq(x, b[i]); });
  if (a instanceof Set && b instanceof Set) return a.size === b.size && Array.from(a).every(function (x) { return b.has(x); });
  const ka = Object.keys(a).filter(function (k) { return a[k] !== undefined; });
  const kb = Object.keys(b).filter(function (k) { return b[k] !== undefined; });
  return ka.length === kb.length && ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k]); });
}

function subset(actual, expected) {
  if (expected && expected.__asym) return expected.test(actual);
  if (typeof expected !== "object" || expected === null) return eq(actual, expected);
  if (typeof actual !== "object" || actual === null) return false;
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length && expected.every(function (x, i) { return subset(actual[i], x); });
  return Object.keys(expected).every(function (k) { return subset(actual[k], expected[k]); });
}

function fail(message) {
  const error = new Error(message);
  error.name = "AssertionError";
  return error;
}

function lengthOf(v) { return v === null || v === undefined ? v : v.length; }

function throws(subject, expected, rejected) {
  let threw = rejected;
  let error = rejected ? subject : undefined;
  if (!rejected) {
    if (typeof subject !== "function") return [false, function () { return "expected a function to call, got " + show(subject); }];
    try { subject(); } catch (caught) { threw = true; error = caught; }
  }
  if (!threw) return [false, function (not) { return not ? "expected the function not to throw" : "expected the function to throw, but it returned normally"; }];
  if (expected === undefined) return [true, function () { return "expected the function not to throw, but it threw " + show(error); }];
  const message = error && error.message !== undefined ? String(error.message) : String(error);
  const ok = typeof expected === "string" ? message.indexOf(expected) >= 0
    : expected instanceof RegExp ? expected.test(message)
    : typeof expected === "function" ? error instanceof expected
    : eq(error, expected);
  return [ok, function (not) { return "expected the error " + show(message) + (not ? " not" : "") + " to match " + show(expected); }];
}

function spyCalls(spy) {
  if (!spy || !spy.__isSpy) throw fail("expected a spy created with vi.fn(), got " + show(spy));
  return spy.mock.calls;
}

const MATCHERS = {
  toBe: function (a, e) { return [Object.is(a, e), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be " + show(e); }]; },
  toEqual: function (a, e) { return [eq(a, e), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to equal " + show(e); }]; },
  toStrictEqual: function (a, e) { return [eq(a, e), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to strictly equal " + show(e); }]; },
  toMatchObject: function (a, e) { return [subset(a, e), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to match " + show(e); }]; },
  toBeNull: function (a) { return [a === null, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be null"; }]; },
  toBeUndefined: function (a) { return [a === undefined, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be undefined"; }]; },
  toBeDefined: function (a) { return [a !== undefined, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be defined"; }]; },
  toBeTruthy: function (a) { return [Boolean(a), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be truthy"; }]; },
  toBeFalsy: function (a) { return [!a, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be falsy"; }]; },
  toBeNaN: function (a) { return [Number.isNaN(a), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be NaN"; }]; },
  toContain: function (a, e) {
    const ok = typeof a === "string" ? a.indexOf(e) >= 0 : a && typeof a[Symbol.iterator] === "function" ? Array.from(a).indexOf(e) >= 0 : false;
    return [ok, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to contain " + show(e); }];
  },
  toContainEqual: function (a, e) { return [Array.isArray(a) && a.some(function (x) { return eq(x, e); }), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to contain an item equal to " + show(e); }]; },
  toHaveLength: function (a, e) { return [a !== null && a !== undefined && a.length === e, function (n) { return "expected length " + show(lengthOf(a)) + (n ? " not" : "") + " to be " + e + " (value " + show(a) + ")"; }]; },
  toMatch: function (a, e) { return [typeof a === "string" && (e instanceof RegExp ? e.test(a) : a.indexOf(e) >= 0), function (n) { return "expected " + show(a) + (n ? " not" : "") + " to match " + String(e); }]; },
  toBeGreaterThan: function (a, e) { return [a > e, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be greater than " + show(e); }]; },
  toBeGreaterThanOrEqual: function (a, e) { return [a >= e, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be at least " + show(e); }]; },
  toBeLessThan: function (a, e) { return [a < e, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be less than " + show(e); }]; },
  toBeLessThanOrEqual: function (a, e) { return [a <= e, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be at most " + show(e); }]; },
  toBeCloseTo: function (a, e, digits) { const d = digits === undefined ? 2 : digits; return [Math.abs(a - e) < Math.pow(10, -d) / 2, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be close to " + show(e); }]; },
  toBeInstanceOf: function (a, C) { return [a instanceof C, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to be an instance of " + (C && C.name); }]; },
  toHaveProperty: function (a, path, value) {
    const withValue = arguments.length >= 3;
    const keys = Array.isArray(path) ? path : String(path).split(".");
    let cur = a, has = true;
    for (let i = 0; i < keys.length; i++) { if (cur === null || cur === undefined || !(keys[i] in Object(cur))) { has = false; break; } cur = cur[keys[i]]; }
    const ok = has && (!withValue || eq(cur, value));
    return [ok, function (n) { return "expected " + show(a) + (n ? " not" : "") + " to have property " + String(path) + (withValue ? " equal to " + show(value) : ""); }];
  },
  toThrow: function (a, e) { return throws(a, e, false); },
  toThrowError: function (a, e) { return throws(a, e, false); },
  toHaveBeenCalled: function (spy) { const calls = spyCalls(spy); return [calls.length > 0, function (n) { return "expected the spy" + (n ? " not" : "") + " to have been called (called " + calls.length + " times)"; }]; },
  toHaveBeenCalledTimes: function (spy, times) { const calls = spyCalls(spy); return [calls.length === times, function (n) { return "expected the spy" + (n ? " not" : "") + " to be called " + times + " times, it was called " + calls.length + " times"; }]; },
  toHaveBeenCalledWith: function (spy) { const args = Array.prototype.slice.call(arguments, 1); const calls = spyCalls(spy); return [calls.some(function (c) { return eq(c, args); }), function (n) { return "expected the spy" + (n ? " not" : "") + " to be called with " + show(args) + "; calls were " + show(calls); }]; },
  toHaveBeenLastCalledWith: function (spy) { const args = Array.prototype.slice.call(arguments, 1); const calls = spyCalls(spy); return [calls.length > 0 && eq(calls[calls.length - 1], args), function (n) { return "expected the last call" + (n ? " not" : "") + " to be " + show(args) + "; calls were " + show(calls); }]; },
};

function run(name, value, args, not, rejected) {
  const result = (name === "toThrow" || name === "toThrowError") && rejected ? throws(value, args[0], true) : MATCHERS[name].apply(null, [value].concat(args));
  if (not ? result[0] : !result[0]) throw fail(result[1](not));
}

function matchers(actual, not, mode) {
  const api = {};
  Object.keys(MATCHERS).forEach(function (name) {
    api[name] = function () {
      const args = Array.prototype.slice.call(arguments);
      if (!mode) return run(name, actual, args, not, false);
      return Promise.resolve(actual).then(
        function (value) { if (mode === "rejects") throw fail("expected the promise to reject, but it resolved to " + show(value)); return run(name, value, args, not, false); },
        function (error) { if (mode === "resolves") throw fail("expected the promise to resolve, but it rejected with " + show(error)); return run(name, error, args, not, true); }
      );
    };
  });
  return api;
}

export function expect(actual) {
  const api = matchers(actual, false);
  api.not = matchers(actual, true);
  api.resolves = matchers(actual, false, "resolves");
  api.resolves.not = matchers(actual, true, "resolves");
  api.rejects = matchers(actual, false, "rejects");
  api.rejects.not = matchers(actual, true, "rejects");
  return api;
}

function asym(text, test) { return { __asym: true, text: text, test: test }; }
expect.arrayContaining = function (items) { return asym("ArrayContaining " + show(items), function (v) { return Array.isArray(v) && items.every(function (i) { return v.some(function (x) { return eq(x, i); }); }); }); };
expect.objectContaining = function (obj) { return asym("ObjectContaining " + show(obj), function (v) { return subset(v, obj); }); };
expect.stringContaining = function (s) { return asym("StringContaining " + show(s), function (v) { return typeof v === "string" && v.indexOf(s) >= 0; }); };
expect.stringMatching = function (re) { return asym("StringMatching " + String(re), function (v) { return typeof v === "string" && new RegExp(re).test(v); }); };
expect.any = function (C) { return asym("Any<" + (C && C.name) + ">", function (v) { return v !== null && v !== undefined && (v instanceof C || (C === Number && typeof v === "number") || (C === String && typeof v === "string") || (C === Boolean && typeof v === "boolean") || (C === Function && typeof v === "function")); }); };
expect.anything = function () { return asym("Anything", function (v) { return v !== null && v !== undefined; }); };

export const vi = {
  fn: function (impl) {
    const spy = function () {
      const args = Array.prototype.slice.call(arguments);
      spy.mock.calls.push(args);
      const value = spy.__impl ? spy.__impl.apply(this, args) : undefined;
      spy.mock.results.push({ type: "return", value: value });
      return value;
    };
    spy.__isSpy = true;
    spy.__impl = impl;
    spy.mock = { calls: [], results: [] };
    spy.mockImplementation = function (f) { spy.__impl = f; return spy; };
    spy.mockReturnValue = function (v) { spy.__impl = function () { return v; }; return spy; };
    spy.mockResolvedValue = function (v) { spy.__impl = function () { return Promise.resolve(v); }; return spy; };
    spy.mockRejectedValue = function (v) { spy.__impl = function () { return Promise.reject(v); }; return spy; };
    spy.mockClear = function () { spy.mock.calls = []; spy.mock.results = []; return spy; };
    return spy;
  },
  spyOn: function (obj, key) {
    const original = obj[key];
    const spy = vi.fn(function () { return original.apply(this, arguments); });
    obj[key] = spy;
    spy.mockRestore = function () { obj[key] = original; };
    return spy;
  },
};

function describeError(error) {
  if (error && error.name === "AssertionError") return error.message;
  if (error && error.name) {
    const where = String(error.stack || "").split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l.indexOf("at ") === 0; })[0];
    return error.name + ": " + error.message + (where ? "\n" + where : "");
  }
  return "Thrown: " + show(error);
}

// The first line of the stack outside this framework: where the failing check is, in the
// intern's test or code. The worker turns module addresses back into file paths.
function where(error) {
  const self = typeof import.meta !== "undefined" && import.meta.url ? import.meta.url : "";
  const lines = String((error && error.stack) || "").split("\n").map(function (l) { return l.trim(); });
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].indexOf("at ") !== 0) continue;
    if (self && lines[i].indexOf(self) >= 0) continue;
    if (!/:\d+:\d+\)?$/.test(lines[i])) continue;
    return lines[i];
  }
  return undefined;
}

function within(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise(function (_, reject) { timer = setTimeout(function () { reject(fail("timed out after " + ms + " ms: a promise that never settles, or a very slow loop?")); }, ms); }),
  ]).finally(function () { clearTimeout(timer); });
}

function inScope(hook, t) { return hook.file === t.file && (hook.scope === "" || t.name.indexOf(hook.scope + " > ") === 0); }

export async function __run(onStart) {
  const results = [];
  const clock = typeof performance !== "undefined" ? performance : Date;
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    if (onStart) onStart(t.file + " > " + t.name);
    const started = clock.now();
    try {
      for (let j = 0; j < hooks.length; j++) {
        const h = hooks[j];
        if (!inScope(h, t)) continue;
        if (h.kind === "all" && !h.ran) { h.ran = true; await h.fn(); }
        if (h.kind === "each") await h.fn();
      }
      await within(Promise.resolve().then(function () { return t.fn(); }), t.timeout);
      for (let j = 0; j < hooks.length; j++) if (hooks[j].kind === "after" && inScope(hooks[j], t)) await hooks[j].fn();
      results.push({ file: t.file, name: t.name, ok: true, ms: Math.round(clock.now() - started) });
    } catch (error) {
      results.push({ file: t.file, name: t.name, ok: false, ms: Math.round(clock.now() - started), error: describeError(error), where: where(error) });
    }
  }
  return results;
}
`;
