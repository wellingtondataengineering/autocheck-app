import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { Global, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createCore, sandboxPayments, seed, silentMessenger, type Messenger, type PaymentProvider } from '@autocheck/core';
import helmet from 'helmet';
import { diskBlobs } from './blobs';
import type { ApiConfig } from './config';
import { embedded, migrate, pgStore, postgres, type Db } from './db';
import { CONFIG, CORE, DB, ErrorFilter, accessLog, rateLimit } from './http';
import { AppraisersModule } from './modules/avaliadores';
import { CoordinationModule } from './modules/coordenacao';
import { IdentityModule } from './modules/identidade';
import { InspectionsModule } from './modules/inspecoes';
import { ReportsModule } from './modules/laudos';
import { OperationController, OperationModule } from './modules/operacao';
import { OrdersModule } from './modules/pedidos';

export interface Extras { db?: Db; messenger?: Messenger; payments?: PaymentProvider; migrations?: string; authLimit?: number }
export async function buildServer(cfg: ApiConfig, x: Extras = {}) {
  // Trava de segurança: em produção, não sobe com mensagem e pagamento de mentira.
  if (!cfg.testMode && (!x.messenger || !x.payments)) throw new Error('Produção exige provedores reais de mensagem e pagamento. Veja docs/PRODUCAO.md.');
  const db = x.db ?? (cfg.databaseUrl ? postgres(cfg.databaseUrl) : await embedded(join(cfg.dataDir, 'pg')));
  await migrate(db, x.migrations ?? process.env.MIGRATIONS_DIR ?? 'migrations');
  const core = createCore({
    store: pgStore(db), now: () => new Date(), random: (n) => new Uint8Array(randomBytes(n)), blobs: diskBlobs(join(cfg.dataDir, 'fotos')),
    messenger: x.messenger ?? silentMessenger(), payments: x.payments ?? sandboxPayments(),
    config: { testMode: cfg.testMode, otpLimit: cfg.otpLimit, secret: cfg.secret, coordinatorPhones: cfg.coordinatorPhones, disputeHours: cfg.disputeHours, supportWhatsapp: cfg.supportWhatsapp },
  });
  if (cfg.seed) await seed(core.deps);

  @Global() @Module({ providers: [{ provide: CORE, useValue: core }, { provide: CONFIG, useValue: cfg }, { provide: DB, useValue: db }], exports: [CORE, CONFIG, DB] })
  class SharedModule {}
  @Module({ imports: [SharedModule, IdentityModule, OrdersModule, AppraisersModule, InspectionsModule, ReportsModule, CoordinationModule, OperationModule] })
  class AppModule {}

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, logger: ['error', 'warn'], bodyParser: true });
  app.useBodyParser('json', { limit: '5mb' });
  app.set('trust proxy', 1);
  app.use(helmet()); app.use(accessLog);
  app.use('/v1/auth', rateLimit(x.authLimit ?? 60, 60_000)); app.use('/v1', rateLimit((x.authLimit ?? 60) * 20, 60_000));
  app.enableCors({ origin: cfg.corsOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'], maxAge: 600 });
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  return { app, core, db, jobs: () => app.get(OperationController, { strict: false }).startJobs() };
}
