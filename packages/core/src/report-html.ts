import type { BuyerOrder } from './modules/orders';
import { GROUPS, ITEM_STATUS, VERDICTS, brl, dateBR, timeBR } from './rules';

const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const COLOR = { ok: '#1d8a2e', warn: '#9a6700', crit: '#c81e1e', nv: '#4b5563' };

/** Laudo para PDF: o mesmo arquivo nos três sistemas. `photos` traz as imagens como data URI. */
export function reportHtml(o: BuyerOrder, photos: Record<string, string>, verifyUrl: string): string {
  const r = o.report;
  if (!r) throw new Error('Laudo ainda não entregue');
  const repair = r.repairMaxCents ? `<p><b>Reparos estimados:</b> ${brl(r.repairMinCents)} a ${brl(r.repairMaxCents)}</p>` : '';
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Laudo ${e(o.code)}</title><style>
@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:14px/1.45 "Source Sans 3","Segoe UI",Roboto,Arial,sans-serif;color:#071123;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:24px;margin:0}h2{font-size:16px;margin:22px 0 8px}p{margin:4px 0}.mute{color:#4b5563}.head{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #2e64ea;padding-bottom:12px}
.logo{font-weight:700;font-size:20px}.logo i{color:#2e64ea;font-style:normal}.box{background:#f3f6fb;border-radius:10px;padding:14px 16px;margin-top:14px;break-inside:avoid}
.it{border-top:1px solid #d9dee5;padding:10px 0;break-inside:avoid}.st{font-weight:700}.ph{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.ph img{width:150px;height:112px;object-fit:cover;border-radius:6px}
.mono{font-family:Consolas,monospace;font-size:11px;word-break:break-all}</style></head><body>
<div class="head"><div><div class="logo">Auto<i>Check</i></div><h1>${e(o.model)} ${o.year}</h1><p class="mute">${o.km.toLocaleString('pt-BR')} km${o.plate ? ` · placa ${e(o.plate)}` : ''} · ${e(o.district)}, São Paulo</p></div>
<div style="text-align:right"><b>Laudo ${e(o.code)}</b><p class="mute">Versão ${r.version}<br>${dateBR(r.submittedAt)}, ${timeBR(r.submittedAt)}</p></div></div>
<div class="box"><p class="mute">Veredito do avaliador</p><h1>${VERDICTS[r.verdict]}</h1><p>${e(r.summary)}</p>${repair}</div>
<h2>Itens inspecionados</h2>${r.items.map((i) => `<div class="it"><b>${e(GROUPS.find((g) => g.key === i.groupKey)?.label)}</b> <span class="st" style="color:${COLOR[i.status]}">${ITEM_STATUS[i.status]}</span>${i.note ? `<p>${e(i.note)}</p>` : ''}${i.fileIds.some((f) => photos[f]) ? `<div class="ph">${i.fileIds.map((f) => (photos[f] ? `<img src="${e(photos[f])}" alt="">` : '')).join('')}</div>` : ''}</div>`).join('')}
${r.historyText ? `<h2>Histórico do veículo</h2><p>${e(r.historyText)}</p>` : ''}${r.nextSteps ? `<h2>Próximos passos</h2><p>${e(r.nextSteps).replace(/\n/g, '<br>')}</p>` : ''}
<h2>Limites deste laudo</h2><p>O laudo registra o estado do carro no dia da visita. Não garante ausência de defeitos futuros. Itens marcados como "Não verificável" não foram avaliados, pelo motivo descrito.</p>
<div class="box"><p><b>Avaliador:</b> ${e(o.appraiser?.name)}, ${e(o.appraiser?.specialty)}, ${e(o.appraiser?.experience.toLowerCase())}. Revisado pela coordenação da AutoCheck.</p>
<p><b>Conferir autenticidade:</b> ${e(verifyUrl)}<br>Código <b>${e(r.verifyCode)}</b></p><p class="mono">SHA-256 ${e(r.contentHash)}</p></div></body></html>`;
}
