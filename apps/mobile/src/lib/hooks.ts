import type { OpInput, OpName, OpOutput } from '@autocheck/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUI } from '../ui/kit';
import { OfflineError } from './gateway';
import { useSession } from './session';

export function useOp<K extends OpName>(name: K, input?: OpInput<K>, o: { enabled?: boolean; every?: number | false } = {}) {
  const { call } = useSession();
  return useQuery<OpOutput<K>>({ queryKey: [name, input ?? null], queryFn: () => call(name, input), enabled: o.enabled ?? true, refetchInterval: o.every ?? 5000 });
}
/** Ação com aviso de erro e atualização das telas. */
export function useAct<K extends OpName>(name: K, ok?: string | ((r: OpOutput<K>) => string | undefined)) {
  const { call } = useSession(), qc = useQueryClient(), { toast } = useUI();
  return useMutation<OpOutput<K>, Error, OpInput<K>>({
    mutationFn: (i) => call(name, i),
    onSuccess: async (r) => { await qc.invalidateQueries(); const m = typeof ok === 'function' ? ok(r) : ok; if (m) toast(m); },
    onError: (e) => { toast(e.message, 'crit'); if (!(e instanceof OfflineError)) qc.invalidateQueries(); },
  });
}
