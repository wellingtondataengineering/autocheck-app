// Cópias da página inicial: assim cada endereço abre direto no GitHub Pages, sem depender da página 404.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const d = 'dist', base = '/autocheck-app';
let h = readFileSync(`${d}/index.html`, 'utf8').replace(/<html[^>]*>/, '<html lang="pt-BR">').replace(/<title>[^<]*<\/title>/, '<title>AutoCheck</title>');
h = h.replace('</head>', `<meta name="description" content="O laudo independente antes de você fechar a compra de um carro usado."><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><link rel="apple-touch-icon" href="${base}/icone.png"></head>`)
  .replace(/<noscript>[\s\S]*?<\/noscript>/, '<noscript>Ative o JavaScript para usar a AutoCheck.</noscript>');
writeFileSync(`${d}/index.html`, h);
for (const f of readdirSync('app')) { const n = f.replace(/\.tsx$/, ''); if (n.startsWith('_') || n === 'index') continue; mkdirSync(`${d}/${n}`, { recursive: true }); copyFileSync(`${d}/index.html`, `${d}/${n}/index.html`); copyFileSync(`${d}/index.html`, `${d}/${n}.html`); }
copyFileSync(`${d}/index.html`, `${d}/404.html`); copyFileSync('assets/icon.png', `${d}/icone.png`); writeFileSync(`${d}/.nojekyll`, '');
console.log('páginas prontas');
