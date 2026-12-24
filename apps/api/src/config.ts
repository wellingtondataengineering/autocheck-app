import { randomBytes } from 'node:crypto';
import type { Config } from '@autocheck/core';

export interface ApiConfig extends Config { port: number; databaseUrl: string | null; dataDir: string; corsOrigins: string[]; webhookSecret: string; seed: boolean }
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const testMode = env.APP_ENV !== 'producao';
  const need = (k: string, min = 1) => {
    const v = env[k];
    if (v && v.length >= min) return v;
    if (testMode) return randomBytes(32).toString('hex');
    throw new Error(`Defina ${k}${min > 1 ? ` com pelo menos ${min} caracteres` : ''} para rodar em produção.`);
  };
  if (!testMode && !env.DATABASE_URL) throw new Error('Defina DATABASE_URL para rodar em produção.');
  const list = (v?: string) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const hours = Number(env.DISPUTE_HOURS ?? 48);
  if (!Number.isFinite(hours) || hours < 0) throw new Error('DISPUTE_HOURS inválido.');
  return {
    testMode, otpLimit: !(testMode && env.OTP_LIMIT === 'nao'), secret: need('APP_SECRET', 32), webhookSecret: need('WEBHOOK_SECRET', 32), port: Number(env.PORT ?? 3333), databaseUrl: env.DATABASE_URL ?? null, dataDir: env.DATA_DIR ?? '.data',
    coordinatorPhones: env.COORDINATOR_PHONES ? list(env.COORDINATOR_PHONES) : testMode ? ['11900000003'] : [], disputeHours: hours,
    corsOrigins: env.CORS_ORIGINS ? list(env.CORS_ORIGINS) : testMode ? ['http://localhost:8081'] : [], supportWhatsapp: env.SUPPORT_WHATSAPP ?? null, seed: testMode && env.SEED !== 'nao',
  };
}
