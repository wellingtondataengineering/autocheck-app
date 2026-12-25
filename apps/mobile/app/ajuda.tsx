import { HOLD } from '@autocheck/core';
import { useOp } from '../src/lib/hooks';
import { whatsapp } from '../src/lib/links';
import { useSession } from '../src/lib/session';
import { Button, Card, Screen, T } from '../src/ui/kit';
import { BottomNav } from '../src/ui/nav';
import { HowItWorks } from '../src/ui/intro';
export default function Help() {
  const { profile, state } = useSession(), inside = state === 'dentro', i = useOp('app.info', undefined, { every: false }), h = i.data?.disputeHours ?? 48, w = i.data?.supportWhatsapp;
  const Q = profile === 'avaliador' ? [['Quanto recebo?', 'R$ 315 por inspeção concluída, sem desconto depois.'], ['Quando recebo?', `Quando o comprador aceita o laudo ou ${h} horas depois da entrega, por Pix.`], ['E se não houver internet?', 'Faça o checklist normalmente. Tudo fica salvo no aparelho e é enviado quando a conexão voltar.'], ['Troquei minha chave Pix', 'Por segurança, os repasses esperam 24 horas depois da troca.'], ['Cheguei e o carro não estava lá', 'Use "Não consegui acesso ao carro". O comprador recebe o valor de volta.']]
    : [['Quanto custa?', 'R$ 450 por carro. A consulta de histórico, de R$ 35, é opcional.'], ['Como o vendedor recebe o convite?', 'Você informa o nome e o WhatsApp ou e-mail dele no pedido, e o app abre a mensagem com o convite pronto. Se vocês falam pelo chat do anúncio, é só colar o convite lá. O vendedor responde pelo link, sem instalar nada.'], ['Quando sou cobrado?', 'Só depois que o vendedor autoriza a visita. ' + HOLD + '.'], ['E se o vendedor desmarcar?', 'Você recebe tudo de volta.'], ['O laudo é uma garantia?', 'Não. Ele registra o estado do carro no dia e diz o que não deu para verificar.'], ['Discordo do laudo. E agora?', `Conteste em até ${h} horas depois da entrega. A coordenação analisa e o repasse fica retido.`]];
  return <Screen back={inside ? undefined : true} nav={inside ? <BottomNav /> : undefined} title="Ajuda">{profile === 'comprador' ? <HowItWorks /> : null}{Q.map(([q, a]) => <Card key={q}><T v="strong">{q}</T><T>{a}</T></Card>)}{w ? <Button title="Falar com a coordenação" icon="message-circle" onPress={() => whatsapp('Olá! Preciso de ajuda com a AutoCheck.', w)} /> : null}</Screen>;
}
