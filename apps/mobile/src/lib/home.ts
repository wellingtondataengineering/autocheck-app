import type { Me } from '@autocheck/core';
import type { Profile } from './session';
const HOME = { comprador: '/pedidos', avaliador: '/avaliador', coordenacao: '/coordenacao' } as const;
/** O papel de avaliador só fica guardado para quem já enviou o cadastro. */
export const holds = (p: Profile, me: Me | null) => p === 'comprador' || (p === 'avaliador' ? !!me?.appraiserStatus : !!me?.roles.includes('coordenacao'));
export const homeOf = (p: Profile, me: Me | null) => HOME[p === 'coordenacao' && !me?.roles.includes('coordenacao') ? 'comprador' : p];
