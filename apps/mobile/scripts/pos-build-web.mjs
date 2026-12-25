// Cópias da página inicial: assim cada endereço abre direto no GitHub Pages, sem depender da página 404.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const d = 'dist', base = '/autocheck-app';
let h = readFileSync(`${d}/index.html`, 'utf8').replace(/<html[^>]*>/, '<html lang="pt-BR">').replace(/<title>[^<]*<\/title>/, '<title>AutoCheck</title>');
// No Chrome do Android, o teclado encolhe a página em vez de cobrir o campo.
if (!/<meta name="viewport" content="[^"]+"/.test(h)) throw new Error('A página gerada mudou: sem viewport.');
h = h.replace(/(<meta name="viewport" content="[^"]+)"/, '$1, interactive-widget=resizes-content"');
h = h.replace('</head>', `<meta name="description" content="O laudo independente antes de você fechar a compra de um carro usado."><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><link rel="apple-touch-icon" href="${base}/icone.png"></head>`)
  .replace(/<noscript>[\s\S]*?<\/noscript>/, '<noscript>Ative o JavaScript para usar a AutoCheck.</noscript>');
// Abertura com a marca enquanto o app carrega, no lugar da tela em branco. O app remove quando fica pronto.
const abertura = `<div id="abertura" role="status" aria-label="Abrindo a AutoCheck" style="position:fixed;inset:0;z-index:9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#2e64ea;color:#fff;font:700 30px/1.2 system-ui,sans-serif"><svg width="88" height="88" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" fill="#fff"/><path d="M8 12.2l2.8 2.8L16.5 9" fill="none" stroke="#2e64ea" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>AutoCheck<noscript><span style="font-size:16px">Ative o JavaScript para usar o app.</span></noscript></div>`;
if (!h.includes('<div id="root"></div>')) throw new Error('A página gerada mudou: sem o ponto de entrada do app.');
h = h.replace('<div id="root"></div>', `${abertura}<div id="root"></div>`);
writeFileSync(`${d}/index.html`, h);
for (const f of readdirSync('app')) { const n = f.replace(/\.tsx$/, ''); if (n.startsWith('_') || n === 'index') continue; mkdirSync(`${d}/${n}`, { recursive: true }); copyFileSync(`${d}/index.html`, `${d}/${n}/index.html`); copyFileSync(`${d}/index.html`, `${d}/${n}.html`); }
copyFileSync(`${d}/index.html`, `${d}/404.html`); copyFileSync('assets/icon.png', `${d}/icone.png`); writeFileSync(`${d}/.nojekyll`, '');
console.log('páginas prontas');
