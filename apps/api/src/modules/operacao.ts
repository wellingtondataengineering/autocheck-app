import { createHmac, timingSafeEqual } from 'node:crypto';
import { Controller, Get, HttpCode, Inject, Module, Post, Req, type OnApplicationShutdown } from '@nestjs/common';
import { AppError, type Core } from '@autocheck/core';
import type { Request } from 'express';
import type { ApiConfig } from '../config';
import type { Db } from '../db';
import { CONFIG, CORE, DB, log } from '../http';

@Controller()
export class OperationController implements OnApplicationShutdown {
  private timer?: NodeJS.Timeout; private busy: Promise<unknown> | null = null;
  constructor(@Inject(CORE) private readonly core: Core, @Inject(CONFIG) private readonly cfg: ApiConfig, @Inject(DB) private readonly db: Db) {}

  @Get('saude') vivo() { return { ok: true }; }
  @Get('pronto') async pronto() { await this.db.tx((q) => q('SELECT 1')); return { ok: true }; }

  /** Corpo assinado com HMAC-SHA256 no cabeçalho X-Assinatura. Repetições não têm efeito. */
  @Post('webhooks/pagamento') @HttpCode(200) async pagamento(@Req() r: Request & { rawBody?: Buffer }) {
    const good = createHmac('sha256', this.cfg.webhookSecret).update(r.rawBody ?? Buffer.alloc(0)).digest();
    const got = Buffer.from(String(r.headers['x-assinatura'] ?? ''), 'hex');
    if (got.length !== good.length || !timingSafeEqual(got, good)) throw new AppError('assinatura', 'Assinatura inválida.', 401);
    const { referencia, situacao } = r.body ?? {};
    if (typeof referencia !== 'string' || !['aprovado', 'recusado'].includes(situacao)) throw new AppError('dados_invalidos', 'Aviso inválido.', 422);
    return this.core.paymentEvent(referencia, situacao === 'aprovado');
  }

  startJobs(ms = 5000) {
    this.timer = setInterval(() => {
      if (this.busy) return;
      this.busy = this.core.tick().catch((e: Error) => log({ nivel: 'erro', msg: 'tarefas', erro: e.message })).finally(() => { this.busy = null; });
    }, ms);
  }
  async onApplicationShutdown() { clearInterval(this.timer); await this.busy; await this.db.close(); }
}
@Module({ controllers: [OperationController] })
export class OperationModule {}
