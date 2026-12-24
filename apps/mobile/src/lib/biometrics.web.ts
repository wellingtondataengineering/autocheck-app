import { kv } from './storage';
export const available = async () => false;
export const createKey = async (): Promise<string> => { throw new Error('Biometria disponível só no app instalado.'); };
export const readKey = async (): Promise<string | null> => null;
export const dropKey = async () => undefined;
export const confirmIdentity = async (_reason: string) => true;
export const secret = { get: async () => kv.get('sessao'), set: async (v: string) => kv.set('sessao', v), del: async () => kv.del('sessao') };
