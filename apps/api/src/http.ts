import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { AppError } from '@autocheck/core';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const CORE = 'AUTOCHECK_CORE';
export const CONFIG = 'AUTOCHECK_CONFIG';
export const DB = 'AUTOCHECK_DB';
export const bearer = (r: Request) => /^Bearer ([0-9a-f]{64})$/.exec(r.headers.authorization ?? '')?.[1] ?? null;
/** O endereço manda sobre o corpo: não dá para pedir um id na URL e outro no conteúdo. */
export const inputOf = (r: Request) => ({ ...(r.body && typeof r.body === 'object' ? r.body : {}), ...r.params });
export const log = (d: Record<string, unknown>) => console.log(JSON.stringify({ em: new Date().toISOString(), ...d }));

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>(), id = res.locals.requestId as string;
    if (e instanceof AppError) return void res.status(e.status).json({ codigo: e.code, mensagem: e.message });
    const st = e instanceof HttpException ? e.getStatus() : (e as { status?: number })?.status;
    if (st && st >= 400 && st < 500) return void res.status(st).json({ codigo: 'requisicao', mensagem: st === 413 ? 'Arquivo grande demais.' : 'Requisição inválida.' });
    log({ nivel: 'erro', requestId: id, erro: (e as Error)?.message, pilha: (e as Error)?.stack });
    res.status(500).json({ codigo: 'erro_interno', mensagem: 'Algo deu errado do nosso lado. Tente de novo em instantes.', requestId: id });
  }
}
/** Registro de acesso sem dados pessoais: rota, situação e tempo. Tokens de convite ficam de fora. */
export function accessLog(req: Request, res: Response, next: NextFunction) {
  const t = performance.now();
  res.locals.requestId = randomUUID();
  res.setHeader('X-Request-Id', res.locals.requestId);
  res.setHeader('Cache-Control', 'no-store');
  res.on('finish', () => { if (process.env.NODE_ENV !== 'test') log({ nivel: 'info', requestId: res.locals.requestId, metodo: req.method, rota: req.path.replace(/[0-9a-f-]{20,}/g, ':id'), status: res.statusCode, ms: Math.round(performance.now() - t) }); });
  next();
}
/** Limite por endereço, em memória: vale por instância. Com várias instâncias, use o firewall da nuvem. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now(), k = req.ip ?? '';
    if (hits.size > 10_000) for (const [a, b] of hits) if (b.until < now) hits.delete(a);
    const h = hits.get(k);
    if (!h || h.until < now) hits.set(k, { n: 1, until: now + windowMs });
    else if (++h.n > max) return void res.status(429).json({ codigo: 'muitas_requisicoes', mensagem: 'Muitas tentativas. Aguarde um pouco.' });
    next();
  };
}
