import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { sanitizeAiText } from "@/lib/ai/sanitize";

// One door to the model. Every caller has a built in fallback for a null answer, so a missing
// key or a bad minute at the API never stops a student.

const MODEL = process.env.SPRINT_MODEL || "claude-opus-5-6";
export const aiOn = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const quoted = (label: string, text: string) => `<${label}>\n${text.replaceAll(`</${label}>`, "")}\n</${label}>`;

type Turn = { role: "user" | "assistant"; content: string | unknown[] };
type Schema = Record<string, unknown>;
export const obj = (properties: Record<string, unknown>): Schema => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
export const list = (items: unknown): Schema => ({ type: "array", items });
export const str: Schema = { type: "string" };
export const oneOf = (values: readonly (string | number)[]): Schema => ({ type: typeof values[0] === "number" ? "integer" : "string", enum: values });

function clean<T>(v: T): T {
  if (typeof v === "string") return sanitizeAiText(v) as T;
  if (Array.isArray(v)) return v.map(clean) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, /^(id|from|to|kind|status|did|person|part|verdict|vote|topic)$/.test(k) ? x : clean(x)])) as T;
  return v;
}

export async function ask<T>(system: string, turns: Turn[], schema: Schema, effort: "low" | "medium" = "low", early?: (reply: string) => void): Promise<T | null> {
  if (!aiOn()) return null;
  const messages = turns.filter(t => (typeof t.content === "string" ? t.content.trim() : t.content.length));
  while (messages.length && messages[0].role === "assistant") messages.shift();
  const client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const run = client.beta.messages.stream({
        model: MODEL, max_tokens: 16000, messages,
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        output_config: { effort, format: { type: "json_schema", schema } },
        // a declined request is answered by a fallback model inside the same call
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      } as unknown as Parameters<typeof client.beta.messages.stream>[0]);
      // early hears the "reply" part of the answer while it is still being written
      if (early) run.on("text", (_, all) => { const m = /"reply"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(all); if (!m) return; try { early(sanitizeAiText(JSON.parse(`"${m[1]}"`))); } catch { /* cut in the middle of a character */ } });
      const res = await run.finalMessage();
      if (res.stop_reason !== "end_turn") { console.error("sprint ai stopped:", res.stop_reason); continue; }
      return clean(JSON.parse(res.content.map(b => (b.type === "text" ? b.text : "")).join("")) as T);
    } catch (e) {
      console.error("sprint ai failed:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
      if (e instanceof Anthropic.BadRequestError || e instanceof Anthropic.AuthenticationError) return null;
    }
  }
  return null;
}
