/* eslint-disable @typescript-eslint/no-explicit-any */
// Lab grade v3 (from 2026-12-03): plus-minus no longer counts and the cutoffs are re-curved.
// The *2 database functions (supabase/migrations/20261203_lab_grade_v3.sql) give the same grade
// as before for every earlier game. Until that migration is applied, fall back to the v2 functions.
type Rpc = "game_grades" | "player_fan_grades" | "player_career";
export async function gradesRpc(client: any, fn: Rpc, args: Record<string, unknown>): Promise<{ data: any; error: any }> {
  const v3 = await client.rpc(`${fn}2`, args);
  return v3.error ? client.rpc(fn, args) : v3;
}
