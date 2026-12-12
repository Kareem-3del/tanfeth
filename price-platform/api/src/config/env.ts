/**
 * Environment, validated once at boot: a missing secret stops the process
 * instead of failing on the first request.
 */
export interface Env {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  adminEmail: string | null;
  adminPassword: string | null;
  openaiKey: string | null;
  aiModel: string;
  corsOrigins: string[];
  synchronize: boolean;
  /** Law 1448 (legal regime of a tender): first effective day, its statutory reserve rate, and the entity's own buffer before that. */
  law1448EffectiveFrom: Date | null;
  law1448ReserveRate: number | null;
  policyReserveRate: number;
}

function rate(name: string, v: string | undefined): number | null {
  if (v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 0.5) throw new Error(`${name} must be a fraction between 0 and 0.5 (e.g. 0.1)`);
  return n;
}

export function loadEnv(src: NodeJS.ProcessEnv = process.env): Env {
  const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((k) => !src[k]);
  if (missing.length) throw new Error(`Missing env: ${missing.join(', ')}`);
  if ((src.JWT_SECRET ?? '').length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return {
    port: Number(src.PORT ?? 3300),
    databaseUrl: src.DATABASE_URL!,
    jwtSecret: src.JWT_SECRET!,
    adminEmail: src.ADMIN_EMAIL || null,
    adminPassword: src.ADMIN_PASSWORD || null,
    openaiKey: src.OPENAI_API_KEY || null,
    aiModel: src.AI_MODEL || 'gpt-5-mini',
    corsOrigins: (src.CORS_ORIGINS ?? 'http://localhost:3310').split(',').map((s) => s.trim()).filter(Boolean),
    synchronize: src.DB_SYNCHRONIZE !== 'false',
    law1448EffectiveFrom: (() => {
      const v = src.LAW1448_EFFECTIVE_FROM;
      if (!v) return null;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) throw new Error('LAW1448_EFFECTIVE_FROM must be a date (YYYY-MM-DD)');
      return d;
    })(),
    law1448ReserveRate: rate('LAW1448_RESERVE_RATE', src.LAW1448_RESERVE_RATE),
    policyReserveRate: rate('RESERVE_POLICY_RATE', src.RESERVE_POLICY_RATE) ?? 0.1,
  };
}

export const ENV = Symbol('ENV');
