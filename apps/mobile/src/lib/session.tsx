import { AppError, type Me, type OpInput, type OpName, type OpOutput } from '@autocheck/core';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as bio from './biometrics';
import { OfflineError, raw } from './gateway';
import { clearDrafts } from './draft';
import { memo } from './memo';
import type { Shot } from './photo';
import { kv, withLock } from './storage';

export type Profile = 'comprador' | 'avaliador' | 'coordenacao';
interface Saved { access: string; accessExpiresAt: string; refresh: string; me: Me }
interface SignInOptions { signup?: { name: string; terms: true }; profile?: Profile }
interface Ctx {
  state: 'carregando' | 'fora' | 'bloqueado' | 'dentro'; me: Me | null; profile: Profile;
  call<K extends OpName>(name: K, input?: OpInput<K>): Promise<OpOutput<K>>;
  /** Responde se o número já tinha conta. */
  signIn(phone: string, code: string, o?: SignInOptions): Promise<boolean>; signOut(everywhere?: boolean): Promise<void>; forget(keepWork?: boolean): Promise<void>;
  unlock(): Promise<void>; setLock(on: boolean): Promise<void>; setProfile(p: Profile): void; refreshMe(): Promise<void>; /** Troca a foto do perfil; `null` remove. */ setPhoto(s: Shot | null): Promise<void>;
}
const C = createContext<Ctx>(null as unknown as Ctx);
export const useSession = () => useContext(C);
const RELOCK_MS = 5 * 60e3;
const device = Platform.OS === 'web' ? 'Navegador' : Platform.OS === 'ios' ? 'iPhone' : 'Android';

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [state, setState] = useState<Ctx['state']>('carregando');
  const [me, setMe] = useState<Me | null>(null);
  const [profile, setProfileState] = useState<Profile>(() => (kv.get('perfil') as Profile) ?? 'comprador');
  const cur = useRef<Saved | null>(null), lock = useRef<string | null>(null), busy = useRef<Promise<Saved> | null>(null);

  const save = useCallback(async (s: Saved) => { cur.current = s; await bio.secret.set(JSON.stringify(s)); setMe(s.me); }, []);
  /** keepWork: a sessão caiu sem a pessoa pedir. O que ela ainda não enviou continua no aparelho. */
  const forget = useCallback(async (keepWork = false) => {
    cur.current = null; lock.current = null; await bio.secret.del(); await bio.dropKey();
    if (!keepWork) { await clearDrafts(); kv.del('cache:jobs'); kv.del('novo-pedido'); memo.clear(); }
    qc.clear(); setMe(null); setState('fora');
  }, [qc]);
  const load = async (): Promise<Saved | null> => { const s = await bio.secret.get(); return s ? (JSON.parse(s) as Saved) : null; };

  /** Uma renovação por vez, inclusive entre abas do navegador. */
  const renew = useCallback((): Promise<Saved> => (busy.current ??= withLock('sessao', async () => {
    const s = (await load()) ?? cur.current;
    if (!s) throw new AppError('sessao_invalida', 'Entre de novo.', 401);
    if (s.access !== cur.current?.access && Date.parse(s.accessExpiresAt) > Date.now() + 30e3) { cur.current = s; return s; }
    const n = await raw('auth.refresh', null, { refresh: s.refresh, lock: lock.current });
    await save(n); return n;
  }).finally(() => { busy.current = null; })), [save]);

  const call = useCallback(async <K extends OpName>(name: K, input?: OpInput<K>): Promise<OpOutput<K>> => {
    if (!cur.current) return raw(name, null, input);
    try {
      if (Date.parse(cur.current.accessExpiresAt) < Date.now() + 30e3) await renew();
      try { return await raw(name, cur.current.access, input); } catch (e) {
        if (!(e instanceof AppError && e.code === 'sessao_invalida')) throw e;
        await renew(); return await raw(name, cur.current.access, input);
      }
    } catch (e) {
      if (e instanceof AppError && e.code === 'biometria') setState('bloqueado');
      else if (e instanceof AppError && e.code === 'sessao_invalida') await forget(true);
      throw e;
    }
  }, [renew, forget]);

  const refreshMe = useCallback(async () => { const m = await call('me.get'); if (cur.current) await save({ ...cur.current, me: m }); }, [call, save]);

  const setPhoto = useCallback(async (s: Shot | null) => {
    if (s) await call('files.upload', { ...s, kind: 'perfil', mime: 'image/jpeg' });
    const m = await call('me.setPhoto', { fileId: s?.id ?? null }); if (cur.current) await save({ ...cur.current, me: m });
  }, [call, save]);

  const unlock = useCallback(async () => {
    const k = await bio.readKey();
    if (!k) { await forget(true); throw new AppError('biometria_mudou', 'A biometria do aparelho mudou. Entre com um novo código.'); }
    lock.current = k; setState('dentro');
    refreshMe().catch(() => undefined);
  }, [forget, refreshMe]);

  useEffect(() => { (async () => {
    const s = await load().catch(() => null);
    if (!s) return setState('fora');
    cur.current = s; setMe(s.me);
    if (s.me.locked) return setState('bloqueado');
    setState('dentro'); refreshMe().catch(() => undefined); // sem internet, continua com o que está salvo
  })(); }, []); // eslint-disable-line

  useEffect(() => {
    let left = 0;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') left = Date.now();
      if (st === 'active' && left && Date.now() - left > RELOCK_MS && cur.current?.me.locked) { lock.current = null; setState('bloqueado'); }
    });
    return () => sub.remove();
  }, []);

  const value = useMemo<Ctx>(() => ({
    state, me, profile, call, unlock, forget, refreshMe, setPhoto,
    signIn: async (phone, code, o = {}) => { const r = await raw('auth.verifyCode', null, { phone, code, device, signup: o.signup }); qc.clear();
      // Outra pessoa neste aparelho: abre no perfil dela, não no de quem usou antes.
      const p = o.profile ?? (kv.get('dono') === r.me.id ? null : r.me.roles.includes('coordenacao') ? 'coordenacao' : r.me.appraiserStatus ? 'avaliador' : 'comprador');
      if (p) { kv.set('perfil', p); setProfileState(p); }
      if (kv.get('dono') !== r.me.id) { await clearDrafts(); kv.del('cache:jobs'); kv.del('novo-pedido'); memo.clear(); kv.set('dono', r.me.id); }
      await save(r); setState('dentro'); return !r.isNew; },
    signOut: async (everywhere = false) => { try { await call('auth.logout', { everywhere }); } catch (e) { if (everywhere && e instanceof OfflineError) throw e; } await forget(); },
    setLock: async (on) => {
      if (on) { const k = await bio.createKey(); try { await call('auth.setLock', { lock: k }); } catch (e) { await bio.dropKey(); throw e; } lock.current = k; }
      else { await call('auth.setLock', { lock: null }); lock.current = null; await bio.dropKey(); }
      await save({ ...cur.current!, me: { ...cur.current!.me, locked: on } });
    },
    setProfile: (p) => { kv.set('perfil', p); setProfileState(p); },
  }), [state, me, profile, call, unlock, forget, refreshMe, setPhoto, save, qc]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
