#!/usr/bin/env node
// Conteneurs de la charte emlyon, hors slides.
//
// Planche de démonstration (construction + variantes, SVG téléchargeables) :
//   npm run conteneurs                         → build/conteneurs/index.html
//
// Un conteneur seul, en SVG prêt pour Illustrator :
//   npm run conteneurs -- --width=1200 --height=800 --rows=3 --seed=forum --color=#E2001A
//   options : --cols= --overlap=0.15 --figures=metamorphosis|random|"4,5,6;8,9,0"
//             --square=top-left|top-right|bottom-left|bottom-right|none --orientation=charter|random
//             --construction (schéma étape 1 / étape 2) --out=fichier.svg
const fs = require('fs');
const path = require('path');
const { buildContainer } = require('./lib/containers');
const { renderPng } = require('./lib/svg');

const repoRoot = path.resolve(__dirname, '../..');
const RED = '#E2001A';
const PASTELS = ['#F9CFE3', '#BFE5FB', '#C3BCDE', '#FAE0C5', '#C9E4D6'];

function args() {
  const a = {};
  for (const arg of process.argv.slice(2)) {
    const m = arg.match(/^--([\w-]+)(?:=(.*))?$/);
    if (m) a[m[1]] = m[2] === undefined ? true : m[2];
  }
  return a;
}

function options(a) {
  const o = {
    x: 0,
    y: 0,
    width: Number(a.width || 1200),
    height: Number(a.height || 800),
    rows: a.rows ? Number(a.rows) : undefined,
    cols: a.cols ? Number(a.cols) : undefined,
    overlap: a.overlap != null ? Number(a.overlap) : undefined,
    seed: a.seed || 'emlyon',
    square: a.square === 'none' ? false : a.square,
    orientation: a.orientation
  };
  if (a.figures && /[\d;,]/.test(a.figures)) o.figures = a.figures.split(';').map((r) => r.split(',').map(Number));
  else if (a.figures) o.figures = a.figures;
  return o;
}

const svgDoc = (w, h, body, title = 'Conteneur emlyon') =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>${title}</title>${body}</svg>\n`;

function single(a) {
  const o = options(a);
  const c = buildContainer(o);
  const body = a.construction
    ? c.constructionSvg({ step: 1 })
    : `<path id="conteneur" fill="${a.color || RED}" d="${c.d}"/>`;
  const svg = svgDoc(o.width, o.height, body, `Conteneur ${o.seed}`);
  const out = path.resolve(process.cwd(), a.out || `conteneur-${o.seed}.svg`);
  fs.writeFileSync(out, svg);
  console.log(`${out}  (grille ${c.grid.cols}×${c.grid.rows}, figures ${JSON.stringify(c.grid.figures)})`);
}

function gallery(a) {
  const outDir = path.resolve(repoRoot, a.out || 'build/conteneurs');
  fs.mkdirSync(outDir, { recursive: true });
  const items = [];

  // 1. Les planches de construction de la charte (p. 19 à 22)
  const charter = [
    { title: 'Charte p. 19 — 3 colonnes × 3 lignes', width: 428, height: 513, rows: 3, cols: 3 },
    { title: 'Charte p. 20 — 2 colonnes × 2 lignes', width: 513, height: 513, rows: 2, cols: 2 },
    { title: 'Charte p. 21-22 — 4 colonnes × 2 lignes', width: 834, height: 513, rows: 2, cols: 4 }
  ];
  for (const [i, c] of charter.entries()) {
    const k = buildContainer({ ...c, x: 20, y: 20 });
    const w = c.width + 40;
    const h = c.height + 40;
    const step1 = svgDoc(w, h, `<rect width="100%" height="100%" fill="#F2F3F2"/>${k.constructionSvg({ step: 1 })}`);
    const step2 = svgDoc(w, h, `<rect width="100%" height="100%" fill="#F2F3F2"/>${k.constructionSvg({ step: 2 })}`);
    fs.writeFileSync(path.join(outDir, `charte-${i + 1}-etape-1.svg`), step1);
    fs.writeFileSync(path.join(outDir, `charte-${i + 1}-etape-2.svg`), step2);
    items.push({ title: c.title, files: [`charte-${i + 1}-etape-1.svg`, `charte-${i + 1}-etape-2.svg`], note: JSON.stringify(k.grid.figures) });
  }

  // 2. Variantes : formats d'écran, bandeaux, portraits, tirages aléatoires
  const variants = [
    { title: 'Bandeau 1 ligne', width: 900, height: 180, rows: 1 },
    { title: 'Paysage 2 lignes', width: 900, height: 500, rows: 2 },
    { title: 'Paysage 3 lignes', width: 900, height: 600, rows: 3 },
    { title: 'Portrait 3 lignes', width: 500, height: 800, rows: 3, cols: 2 },
    { title: 'Carré 3×3, carré en bas à droite', width: 600, height: 600, rows: 3, cols: 3, square: 'bottom-right' },
    { title: 'Aléatoire (graine « forum »)', width: 900, height: 500, rows: 2, figures: 'random', seed: 'forum' },
    { title: 'Aléatoire (graine « makers »)', width: 900, height: 500, rows: 2, figures: 'random', seed: 'makers' },
    { title: 'Aléatoire, orientations libres', width: 900, height: 500, rows: 2, figures: 'random', orientation: 'random', seed: '10ans' },
    { title: 'Chevauchement fort (overlap 0.4)', width: 900, height: 500, rows: 2, overlap: 0.4 },
    { title: 'Grille imposée 4,0,4 / 0,4,0', width: 700, height: 460, rows: 2, cols: 3, figures: [[4, 0, 4], [0, 4, 0]] }
  ];
  for (const [i, v] of variants.entries()) {
    const k = buildContainer({ ...v, x: 20, y: 20 });
    const w = v.width + 40;
    const h = v.height + 40;
    const color = i % 3 === 0 ? RED : PASTELS[i % PASTELS.length];
    const final = svgDoc(v.width, v.height, `<path fill="${color}" d="${buildContainer({ ...v }).d}"/>`, v.title);
    const construction = svgDoc(w, h, `<rect width="100%" height="100%" fill="#F2F3F2"/>${k.constructionSvg({ step: 1 })}`);
    // zone de texte sûre, pour montrer où poser un titre
    const safe = buildContainer({ ...v }).safeArea(v.height * 0.06);
    const withText = svgDoc(
      v.width,
      v.height,
      `<path fill="${color}" d="${buildContainer({ ...v }).d}"/><rect x="${safe.x}" y="${safe.y}" width="${safe.width}" height="${safe.height}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="10 8"/>`
    );
    fs.writeFileSync(path.join(outDir, `variante-${i + 1}-construction.svg`), construction);
    fs.writeFileSync(path.join(outDir, `variante-${i + 1}.svg`), final);
    fs.writeFileSync(path.join(outDir, `variante-${i + 1}-zone-texte.svg`), withText);
    items.push({
      title: v.title,
      files: [`variante-${i + 1}-construction.svg`, `variante-${i + 1}-zone-texte.svg`],
      download: `variante-${i + 1}.svg`,
      note: `grille ${k.grid.cols}×${k.grid.rows} · ${JSON.stringify(k.grid.figures)}`
    });
  }

  const html = `<!doctype html><meta charset="utf-8"><title>Conteneurs emlyon</title>
<style>body{font:15px Inter,system-ui,sans-serif;background:#fff;color:#333;margin:32px;max-width:1500px}
h1{font-weight:600}section{margin:28px 0;padding-bottom:20px;border-bottom:1px solid #ddd}
.row{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}.row img{max-width:640px;max-height:420px;background:#F2F3F2}
code{color:#777;font-size:12px}a{color:#E2001A}</style>
<h1>Conteneurs de la charte emlyon</h1>
<p>Construction (charte p. 19-22) : une figure régulière par cellule, du carré au cercle, colonnes resserrées pour que les figures se chevauchent ;
le carré du logo est toujours présent ; l'union des figures forme le conteneur, intérieur plein. Pointillés : zone de texte sûre.</p>
${items
  .map(
    (it) => `<section><h3>${it.title}</h3><div class="row">${it.files.map((f) => `<a href="${f}"><img src="${f}" alt=""></a>`).join('')}</div>
<p><code>${it.note}</code>${it.download ? ` · <a href="${it.download}" download>télécharger le SVG</a>` : ''}</p></section>`
  )
  .join('\n')}`;
  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  if (a.png) {
    for (const f of fs.readdirSync(outDir).filter((f) => f.endsWith('.svg'))) {
      const svg = fs.readFileSync(path.join(outDir, f), 'utf8');
      const w = Number(svg.match(/width="(\d+)"/)[1]);
      fs.writeFileSync(path.join(outDir, f.replace('.svg', '.png')), renderPng(svg, w));
    }
  }
  console.log(`${items.length} planches → ${path.relative(process.cwd(), outDir)}/index.html`);
}

const a = args();
if (a.width || a.height) single(a);
else gallery(a);
