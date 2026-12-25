import { exampleReport } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../src/lib/session';
import { Button, Notice, Screen } from '../src/ui/kit';
import { ReportBody } from '../src/ui/report';
export default function Example() {
  const { state } = useSession(), r = useRouter(), [rep] = useState(exampleReport), out = state === 'fora';
  return <Screen back eyebrow="Exemplo de laudo" title="Honda Civic EXL 2016" footer={<Button title={out ? 'Quero inspecionar um carro' : 'Pedir inspeção'} onPress={() => r.push(out ? '/cadastro?p=comprador' : '/novo')} />}>
    <Notice tone="main">Carro e resultados fictícios. No seu laudo, cada parte verificada traz as fotos do carro.</Notice><ReportBody r={rep} /></Screen>;
}
