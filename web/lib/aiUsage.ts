/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "@supabase/supabase-js";

// Logs what each Claude call cost, so the stats hub can show AI spend next to X spend.
// USD per million tokens (input, output). Cache reads bill at 10% of input, cache writes at 125%.
const PRICES: Record<string, [number, number]> = {
  "claude-fable-5-2": [8, 40],
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export function claudeCost(model: string, u: any): number {
  const [pin, pout] = PRICES[model] ?? PRICES["claude-sonnet-5-5"];
  const input = (u?.input_tokens ?? 0) + 1.25 * (u?.cache_creation_input_tokens ?? 0) + 0.1 * (u?.cache_read_input_tokens ?? 0);
  return (input * pin + (u?.output_tokens ?? 0) * pout) / 1e6;
}

/** Records one Messages API answer in ai_usage. Never throws: logging must not break a feature. */
export async function logClaude(feature: string, body: any): Promise<void> {
  try {
    const u = body?.usage;
    if (!u) return;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    if (!key) return;
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mhphrklhfkvlecaeyaox.supabase.co";
    const db = createClient(url, key, { auth: { persistSession: false } });
    const model = String(body.model ?? "");
    await db.from("ai_usage").insert({
      feature, model, input_tokens: u.input_tokens ?? 0, output_tokens: u.output_tokens ?? 0,
      cache_read_tokens: u.cache_read_input_tokens ?? 0, cache_write_tokens: u.cache_creation_input_tokens ?? 0,
      cost: Number(claudeCost(model, u).toFixed(6)),
    });
  } catch {
    /* ignore */
  }
}
