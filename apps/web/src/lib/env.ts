// Environment access. Server-only values must never be imported into client components.

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export const publicEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
};

export function num(name: string, fallback: number): number {
  const v = process.env[name];
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export const limits = {
  practiceSessionsPerSet: () => num("PRACTICE_SESSIONS_PER_SET", 2),
  practiceMaxMessages: () => num("PRACTICE_MAX_MESSAGES", 60),
  budgetPerStudentUsd: () => num("AI_DAILY_BUDGET_USD_PER_STUDENT", 1.0),
  budgetTotalUsd: () => num("AI_DAILY_BUDGET_USD_TOTAL", 30.0),
};

export const prices = () => ({
  input: num("AI_PRICE_INPUT_PER_MTOK", 4),
  output: num("AI_PRICE_OUTPUT_PER_MTOK", 20),
  cacheRead: num("AI_PRICE_CACHE_READ_PER_MTOK", 0.2),
  cacheWrite: num("AI_PRICE_CACHE_WRITE_PER_MTOK", 5),
});

export function costUsd(u: { input: number; output: number; cacheRead: number; cacheWrite: number }): number {
  const p = prices();
  return (u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * p.cacheWrite) / 1e6;
}
