import type { Me } from '@autocheck/core';
import type { Profile } from './session';
const HOME = { comprador: '/pedidos', avaliador: '/avaliador', coordenacao: '/coordenacao' } as const;
export const homeOf = (p: Profile, me: Me | null) => HOME[p === 'coordenacao' && !me?.roles.includes('coordenacao') ? 'comprador' : p];
