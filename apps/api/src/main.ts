import { loadConfig } from './config';
import { log } from './http';
import { buildServer } from './server';

const cfg = loadConfig();
const { app, jobs } = await buildServer(cfg);
await app.listen(cfg.port, '0.0.0.0');
jobs();
log({ nivel: 'info', msg: 'api_no_ar', porta: cfg.port, ambiente: cfg.testMode ? 'teste' : 'producao' });
