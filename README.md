# AutoCheck

App de inspeção pré-compra de carros usados. Um só código gera Android, iOS e web.

**Link de teste:** https://wellingtondataengineering.github.io/autocheck-app/

No link, mensagens e pagamentos são simulados e os dados ficam só no navegador de quem abre. Não digite dados reais.

## Como testar em 5 minutos

1. **Entrar na minha conta → Testar com conta de exemplo → Compradora.** Já existe um laudo pronto. Peça outra inspeção, responda o convite do vendedor e simule o pagamento. Depois, o botão **Continuar como avaliador** leva o mesmo pedido pelos outros papéis, sem sair da conta.
2. **Minha conta → Sair.** Entre como **Avaliador.** Aceite o pedido, preencha os 8 grupos com fotos e envie o laudo.
3. **Sair.** Entre como **Coordenação.** Valide o laudo ou peça ajuste.
4. **Volte como Compradora.** Aceite ou conteste. O repasse aparece em Ganhos, na conta do avaliador.

Para ver o primeiro acesso, use **Quero inspecionar um carro** e crie uma conta com um número qualquer. O código aparece na tela.

## O que tem aqui

| Pasta | Conteúdo |
|---|---|
| `packages/core` | Regras de negócio, estados do pedido, dinheiro e validações. Usado pelo servidor e pelo app |
| `apps/api` | Servidor NestJS com PostgreSQL |
| `apps/mobile` | App React Native com Expo (comprador, avaliador e coordenação) |
| `docs/PRODUCAO.md` | O que falta para publicar de verdade |

## Rodar no computador

Requisito: Node 22 ou mais novo.

```bash
npm install
npm run api      # servidor em http://localhost:3333, sem instalar banco
npm run app      # app; tecle w para abrir no navegador
```

Para ligar o app ao servidor, copie `apps/mobile/.env.example` para `apps/mobile/.env` e preencha `EXPO_PUBLIC_API_URL`. Sem isso, o app usa as mesmas regras no próprio aparelho.

```bash
npm run typecheck
npm test
```

## Decisões que valem conhecer

- **O estado do pedido só muda em um lugar** (`orders-state.ts`), com transições permitidas e registro de quem fez.
- **Dinheiro em centavos e partidas dobradas.** O banco recusa lançamento que não fecha e não deixa alterar o que já foi gravado.
- **Laudo enviado não muda.** Correção gera nova versão, com impressão digital do conteúdo.
- **Checklist funciona sem internet.** Cada resposta e foto é salva na hora e enviada depois, sem duplicar.
- **Biometria protege uma chave**, guardada no cofre do aparelho. Sem ela, o servidor não renova a sessão.
