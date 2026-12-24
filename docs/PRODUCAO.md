# O que falta para produção

O servidor **se recusa a subir** com `APP_ENV=producao` enquanto os provedores forem de teste. É proposital.

## Depende de contrato ou decisão

| Item | O que fazer no código |
|---|---|
| Pagamento com retenção | Implementar `PaymentProvider` (`packages/core/src/kernel.ts`) e adaptar o webhook em `operacao.ts` ao formato do provedor |
| Código por WhatsApp e SMS | Implementar `Messenger` |
| Fotos em nuvem | Implementar `BlobStore` com bucket privado. Hoje as fotos ficam em disco |
| Prazo de contestação | Está em 48 horas (`DISPUTE_HOURS`). É uma decisão de negócio a confirmar |
| Consulta de histórico | A coordenação digita o resultado. Automatizar exige um fornecedor |
| Termos e privacidade | Os textos em `documentos.tsx` são um rascunho e precisam de revisão jurídica |
| Identificador do app | `br.com.autocheck.app` precisa ser confirmado antes da primeira publicação, porque não muda depois |

## Ainda não feito

- Notificação push. Hoje os avisos aparecem dentro do app
- Desfoque automático de placa e rosto. O link compartilhado mostra só os dados do laudo, sem fotos
- Verificação em duas etapas para a coordenação e painel separado do app
- Play Integrity e App Attest
- Conciliação diária com o extrato do provedor
- Infraestrutura como código, monitoramento e teste de restauração do backup
- Limite de requisições compartilhado entre instâncias. O atual vale por instância
- Teste em aparelhos reais de biometria, câmera e modo avião
- Teste de invasão

## Publicação

1. Contas de organização na Google Play e na App Store
2. `eas build` e `eas submit`. O APK gerado aqui usa assinatura de teste e não serve para a loja
3. Conta com código fixo e dados fictícios para os revisores das lojas
