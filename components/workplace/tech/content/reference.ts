// The team's JavaScript reference: the built in functions this codebase uses, in plain words
// with an example each. It opens in the Docs tab next to the code, and Ctrl+click (Cmd+click
// on a Mac) on a built in name in the editor jumps straight to its entry. Functions written
// by the team are not here: Ctrl+click jumps to their code instead.

export type RefEntry = { id: string; name: string; group: string; keys: string[]; what: string; example: string; note?: string };

export const REF_GROUPS = ["Text", "Regular expressions", "Lists", "Numbers and money", "Dates and time", "Links", "Waiting for things", "Tests"];

export const REFERENCE: RefEntry[] = [
  // Text
  { id: "includes", name: "text.includes(part)", group: "Text", keys: ["includes"], what: "True when part appears anywhere in text. Capital letters matter. Lists have includes too: it checks for an item.", example: `"Data analyst".includes("analyst")   // true\n"Data analyst".includes("Analyst")   // false\n["Amman", "Irbid"].includes("Irbid") // true` },
  { id: "lower", name: "text.toLowerCase()", group: "Text", keys: ["toLowerCase", "toUpperCase"], what: "A copy of the text in small letters. toUpperCase() gives capitals. Arabic has no capitals, so it comes back unchanged.", example: `"DATA Analyst".toLowerCase()  // "data analyst"\n" uj15 ".trim().toUpperCase()  // "UJ15"` },
  { id: "trim", name: "text.trim()", group: "Text", keys: ["trim"], what: "A copy without spaces at the start and the end. Spaces in the middle stay.", example: `"  data analyst ".trim()  // "data analyst"` },
  { id: "replace", name: "text.replace(find, with)", group: "Text", keys: ["replace", "replaceAll"], what: "A copy with matches replaced. With plain text it replaces the first match only. With a regular expression and the g flag it replaces every match.", example: `"إدارة".replace(/[أإآ]/g, "ا")  // "ادارة"\n"079 123".replace(/\\D/g, "")      // "079123"`, note: "The original text never changes; use the value replace returns." },
  { id: "split", name: "text.split(separator)", group: "Text", keys: ["split"], what: "Cuts text into a list at each separator.", example: `"تحليل بيانات".split(" ")   // ["تحليل", "بيانات"]\n"تحليل  بيانات".split(" ")  // ["تحليل", "", "بيانات"]`, note: "Two spaces in a row give an empty word. .filter(Boolean) removes empty words." },
  { id: "startsWith", name: "text.startsWith(start)", group: "Text", keys: ["startsWith", "endsWith"], what: "True when text begins with start. endsWith checks the end.", example: `"00962791234567".startsWith("00962")  // true` },
  { id: "slice", name: "text.slice(from, to)", group: "Text", keys: ["slice", "substring"], what: "Part of the text, from one position up to (not including) another. Positions start at 0. Lists have slice too.", example: `"00962791234567".slice(5)  // "791234567"\n"2026-10-05".slice(0, 7)   // "2026-10"` },
  { id: "string", name: "String(value)", group: "Text", keys: ["String", "toString"], what: "Turns any value into text. String(null) is \"null\", so code often writes String(value ?? \"\") to get empty text instead.", example: `String(42)          // "42"\nString(null ?? "")  // ""` },
  { id: "nullish", name: "a ?? b", group: "Text", keys: ["??"], what: "a, unless a is null or undefined; then b. Useful for defaults.", example: `listing.stipend ?? 0  // 0 when stipend is null` },

  // Regular expressions
  { id: "regex", name: "/pattern/flags", group: "Regular expressions", keys: ["RegExp", "test", "match"], what: "A pattern for finding text. Square brackets match any one of the characters inside. \\d is a digit 0 to 9, \\D anything else, \\s a space, + means one or more. The g flag means every match, not just the first.", example: `/[أإآ]/g     // any alef with hamza or madda\n/\\s+/g        // one or more spaces\n/^7[789]\\d{7}$/.test("791234567")  // true`, note: "\\d only knows 0 to 9, not Arabic digits like ٣. Turn those into 0 to 9 first; src/lib/arabic.js has toWesternDigits." },
  { id: "unicode", name: "Arabic letters and marks in a pattern", group: "Regular expressions", keys: ["u064B", "u0652", "u0640"], what: "Arabic letters are ordinary characters, so you can type them straight into a pattern. Tashkeel are separate invisible marks with codes \\u064B to \\u0652; tatweel is \\u0640.", example: `"هَندسة".replace(/[\\u064B-\\u0652]/g, "")  // "هندسة"`, note: "src/lib/arabic.js already has stripTashkeel, which does this for you." },

  // Lists
  { id: "filter", name: "list.filter(keep)", group: "Lists", keys: ["filter"], what: "A new list with only the items where keep returns true.", example: `[1, 2, 3, 4].filter(n => n > 2)            // [3, 4]\nLISTINGS.filter(listing => listing.paid)   // paid listings only` },
  { id: "map", name: "list.map(change)", group: "Lists", keys: ["map"], what: "A new list with change applied to every item.", example: `LISTINGS.map(listing => listing.id)  // ["nashmi-frontend", ...]` },
  { id: "every", name: "list.every(test) and list.some(test)", group: "Lists", keys: ["every", "some"], what: "every: true when test is true for all items. some: true when it's true for at least one.", example: `["data", "analyst"].every(word => text.includes(word))  // all words found?` },
  { id: "find", name: "list.find(test)", group: "Lists", keys: ["find", "findIndex"], what: "The first item where test is true, or undefined.", example: `PROMOS.find(promo => promo.code === "UJ15")  // { code: "UJ15", ... }` },
  { id: "join", name: "list.join(between)", group: "Lists", keys: ["join", "concat"], what: "Joins a list into one text. concat joins lists together.", example: `["a", "b"].join(" ")             // "a b"\n[1, 2].concat([3])              // [1, 2, 3]` },
  { id: "spread", name: "...list", group: "Lists", keys: ["..."], what: "Spreads a list or object into a new one.", example: `[...tags, "extra"]\n{ ...filters, query: "data" }` },
  { id: "map-object", name: "new Map()", group: "Lists", keys: ["Map", "set", "get", "has", "delete"], what: "Remembers a value for each key, such as one request per listing. set, get, has and delete do what they say.", example: `const inFlight = new Map();\ninFlight.set("petra-data", promise);\ninFlight.has("petra-data")  // true\ninFlight.delete("petra-data");` },

  // Numbers and money
  { id: "round", name: "Math.round(n)", group: "Numbers and money", keys: ["round", "floor", "ceil", "trunc", "Math"], what: "The nearest whole number; .5 goes up. Math.floor always goes down, Math.ceil always up.", example: `Math.round(4241.5)  // 4242\nMath.floor(4241.5)  // 4241\nMath.ceil(4241.2)   // 4242`, note: "Money here is in whole fils. Round where an amount is calculated, not where it's shown." },
  { id: "isInteger", name: "Number.isInteger(n)", group: "Numbers and money", keys: ["isInteger", "Number"], what: "True for whole numbers.", example: `Number.isInteger(4242)    // true\nNumber.isInteger(4241.5)  // false` },
  { id: "toFixed", name: "n.toFixed(digits)", group: "Numbers and money", keys: ["toFixed"], what: "Text with exactly that many digits after the point. It returns text, not a number.", example: `(4.99).toFixed(3)  // "4.990"` },

  // Dates and time
  { id: "date", name: "new Date(text)", group: "Dates and time", keys: ["Date", "getTime"], what: "A moment in time. With an offset like +03:00 it's Amman time. getTime() gives milliseconds since 1970 in UTC.", example: `new Date("2026-10-05T00:40:00+03:00")\n// the same moment as 2026-10-04T21:40 in UTC`, note: "Servers run in UTC. Between 00:00 and 03:00 in Amman, the UTC date is still yesterday." },
  { id: "intl", name: "Intl.DateTimeFormat", group: "Dates and time", keys: ["Intl", "DateTimeFormat", "format", "timeZone"], what: "Formats a moment in a chosen time zone. The en-CA locale writes dates as YYYY-MM-DD.", example: `new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Amman" })\n  .format(new Date("2026-10-04T21:40:00Z"))  // "2026-10-05"`, note: "src/lib/time.js wraps this as ammanDate()." },
  { id: "parse", name: "Date.parse(text)", group: "Dates and time", keys: ["parse"], what: "Milliseconds since 1970 for a date text. A plain date like \"2026-10-08\" means midnight UTC.", example: `(Date.parse("2026-10-08") - Date.parse("2026-10-06")) / 86400000  // 2` },

  // Links
  { id: "params", name: "URLSearchParams", group: "Links", keys: ["URLSearchParams", "searchParams", "append"], what: "Reads and writes the part of a link after the question mark, escaping special characters like & + # and spaces for you.", example: `const params = new URLSearchParams();\nparams.set("q", "R&D");\nparams.set("paid", "1");\nparams.toString()  // "q=R%26D&paid=1"\n\nnew URLSearchParams("?q=data").get("q")     // "data"\nnew URLSearchParams("?q=data").get("city")  // null`, note: "get returns null for a missing name, so write params.get(\"city\") || \"\"." },
  { id: "encode", name: "encodeURIComponent(text)", group: "Links", keys: ["encodeURIComponent", "decodeURIComponent"], what: "Escapes text for a link by hand. URLSearchParams does this for you and is harder to get wrong.", example: `encodeURIComponent("R&D")  // "R%26D"` },

  // Waiting for things
  { id: "async", name: "async and await", group: "Waiting for things", keys: ["async", "await"], what: "await pauses an async function until a promise has its value. Other code keeps running in the meantime, so two searches can be waiting at once and finish in any order.", example: `async function search(query) {\n  const results = await load(query);  // waits here\n  render(results, query);\n}` },
  { id: "promise", name: "Promise", group: "Waiting for things", keys: ["Promise", "then", "resolve", "reject", "all", "allSettled"], what: "A value that arrives later, or an error. Promise.all waits for several at once.", example: `await Promise.all([search("برم"), search("برمجة")]);` },
  { id: "finally", name: "try, catch and finally", group: "Waiting for things", keys: ["try", "catch", "finally"], what: "catch runs when something in try throws. finally runs either way, which makes it the place to reset a flag or clean up.", example: `sending = true;\ntry {\n  return await submitApplication(api, form);\n} finally {\n  sending = false;  // runs even when the request fails\n}` },
  { id: "abort", name: "AbortController", group: "Waiting for things", keys: ["AbortController", "abort", "signal", "AbortSignal"], what: "Cancels something that's on its way. Pass controller.signal to the work, call controller.abort() to cancel; the promise then rejects with an AbortError.", example: `const controller = new AbortController();\nload(query, { signal: controller.signal });\ncontroller.abort();` },
  { id: "timeout", name: "setTimeout(fn, ms)", group: "Waiting for things", keys: ["setTimeout", "clearTimeout"], what: "Runs fn once after ms milliseconds. Tests use it to make a fake request slow on purpose.", example: `const later = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms));` },

  // Tests
  { id: "describe", name: "describe and it", group: "Tests", keys: ["describe", "it", "test"], what: "describe groups tests about one thing. Each it is one test: a name that says what should happen, and a function that checks it.", example: `describe("stipendLabel", () => {\n  it("shows unpaid listings as unpaid", () => {\n    expect(stipendLabel({ paid: false, stipend: null })).toBe("Unpaid");\n  });\n});` },
  { id: "toBe", name: "expect(actual).toBe(expected)", group: "Tests", keys: ["expect", "toBe"], what: "Passes when actual is exactly expected. Use it for text, numbers and true or false. A failure shows both values, so read them first.", example: `expect(stipendLabel({ paid: true, stipend: 200000 })).toBe("JOD 200 a month");` },
  { id: "toEqual", name: "toEqual and toMatchObject", group: "Tests", keys: ["toEqual", "toMatchObject", "toStrictEqual"], what: "Compare objects and lists by what's inside. toEqual needs everything to match; toMatchObject only the parts you list.", example: `expect(fromQuery("?q=data")).toEqual({ query: "data", city: "", field: "", paid: false, remote: false });` },
  { id: "toContain", name: "toContain", group: "Tests", keys: ["toContain", "arrayContaining"], what: "Passes when a list has the item, or a text has the part.", example: `expect(ids).toContain("aqaba-business");` },
  { id: "matchers", name: "Other checks", group: "Tests", keys: ["toBeNull", "toBeTruthy", "toBeFalsy", "toMatch", "toThrow", "rejects", "not"], what: "toBeNull, toBeTruthy, toMatch(/pattern/), toThrow() for errors, rejects for promises that fail, and not in front of any check to flip it.", example: `expect(normalizePhone("12345")).toBeNull();\nexpect(label).not.toMatch(/JOD/);\nawait expect(search("data")).rejects.toThrow("offline");` },
  { id: "vi", name: "vi.fn()", group: "Tests", keys: ["vi", "fn", "mock", "calls", "spyOn"], what: "A fake function that records every call, so a test can check what was called and with what. render.mock.calls is the list of calls.", example: `const render = vi.fn();\nrender([1], "data");\nrender.mock.calls        // [[[1], "data"]]\nrender.mock.calls.at(-1) // the last call` },
];

const BY_KEY = new Map<string, RefEntry>();
for (const entry of REFERENCE) for (const key of entry.keys) if (!BY_KEY.has(key)) BY_KEY.set(key, entry);

export const refFor = (name: string) => BY_KEY.get(name) ?? null;
