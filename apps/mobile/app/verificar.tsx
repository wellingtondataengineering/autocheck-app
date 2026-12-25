import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useOp } from '../src/lib/hooks';
import { IS_LOCAL } from '../src/lib/gateway';
import { Button, Card, Field, Notice, Row, Screen, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export default function Verify() {
  const { c: p = '' } = useLocalSearchParams<{ c: string }>(), [v, setV] = useState(p), [code, setCode] = useState(p), { c } = useTheme(), q = useOp('report.verify', { code }, { enabled: !!code, every: false }), d = q.data;
  return <Screen back title="Conferir um laudo"><T color={c.mute}>Digite o código que aparece no fim do laudo.</T><Field label="Código de verificação" value={v} onChangeText={(x) => setV(x.toUpperCase())} autoCapitalize="characters" maxLength={10} /><Button title="Conferir" busy={q.isFetching} need={v.trim().length < 6 ? ['código do laudo'] : []} onPress={() => (v.trim() === code ? q.refetch() : setCode(v.trim()))} />
    {q.isError && !q.isFetching ? <Notice tone="crit" title="Laudo não encontrado">{IS_LOCAL ? 'No ambiente de teste, só dá para conferir laudos criados neste aparelho.' : 'Confira o código. Se estiver certo, este laudo não foi emitido pela AutoCheck.'}</Notice> : null}
    {d ? <><Notice tone="ok" title="Laudo autêntico">Emitido e validado pela AutoCheck. Compare os dados com o documento que você recebeu.</Notice><Card><Row k="Laudo" v={d.code} /><Row k="Carro" v={`${d.model} ${d.year}`} /><Row k="Data" v={d.date} /><Row k="Veredito" v={d.verdict} /><Row k="Versão" v={String(d.version)} /><T v="small" color={c.mute} selectable>SHA-256: {d.contentHash}</T></Card></> : null}</Screen>;
}
