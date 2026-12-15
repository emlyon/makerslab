// Utilitaires SVG : échappement, document, images embarquées, QR codes, rendu PNG.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function doc({ width, height, title, body, defs = '' }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<title>${esc(title)}</title>
<defs>${defs}</defs>
${body}
</svg>
`;
}

// Logo SVG (fichier) → <g> repositionné et redimensionné, classes CSS rendues uniques.
const logoCache = {};
function inlineSvg(file, { x, y, width, height, id }) {
  if (!logoCache[file]) logoCache[file] = fs.readFileSync(file, 'utf8');
  const src = logoCache[file];
  const vb = src.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);
  const prefix = id || 'l' + crypto.createHash('md5').update(file).digest('hex').slice(0, 6);
  // styles .stN { fill: … } → attributs fill directs (Illustrator et resvg les lisent tous deux)
  const classes = {};
  const style = (src.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  for (const m of style.matchAll(/((?:\.[\w-]+\s*,?\s*)+)\{([^}]*)\}/g)) {
    for (const cls of m[1].split(',').map((c) => c.trim().slice(1))) {
      classes[cls] = (classes[cls] || '') + m[2].replace(/\s+/g, ' ').trim();
    }
  }
  let inner = src
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<defs>[\s\S]*?<\/defs>/, '')
    .replace(/class="([^"]+)"/g, (_, c) => `style="${c.split(/\s+/).map((k) => classes[k] || '').join(' ')}"`)
    .replace(/id="([^"]+)"/g, (_, i) => `id="${prefix}-${i}"`);
  const w = width ?? (height * vb[2]) / vb[3];
  const h = height ?? (width * vb[3]) / vb[2];
  const s = Math.min(w / vb[2], h / vb[3]);
  return `<g id="${prefix}" transform="translate(${x} ${y}) scale(${round(s)}) translate(${-vb[0]} ${-vb[1]})">${inner}</g>`;
}

function dataUri(buffer, mime) {
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

function mimeOf(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.slice(0, 4).toString() === 'RIFF') return 'image/webp';
  if (buf.slice(0, 3).toString() === 'GIF') return 'image/gif';
  return 'application/octet-stream';
}

function fileDataUri(file) {
  const buf = fs.readFileSync(file);
  return dataUri(buf, mimeOf(buf));
}

// Image distante (visuel Eventbrite) mise en cache disque, puis embarquée en base64.
async function remoteDataUri(url, cacheDir) {
  if (!url) return null;
  fs.mkdirSync(cacheDir, { recursive: true });
  const file = path.join(cacheDir, crypto.createHash('md5').update(url).digest('hex'));
  if (!fs.existsSync(file)) {
    try {
      const res = await fetch(url, { headers: { Accept: 'image/jpeg,image/png;q=0.9' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    } catch (e) {
      console.warn(`[slides] image indisponible (${e.message}) : ${url}`);
      return null;
    }
  }
  return fileDataUri(file);
}

// QR code vectoriel (un seul <path>), net à toutes les tailles.
function qr(url, { x, y, size, color = '#000', background = '#fff', margin = 0 }) {
  const QR = require('qrcode');
  const code = QR.create(url, { errorCorrectionLevel: 'M' });
  const n = code.modules.size;
  const cell = size / (n + margin * 2);
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (code.modules.get(r, c)) d += `M${round(x + (c + margin) * cell)} ${round(y + (r + margin) * cell)}h${round(cell)}v${round(cell)}h${round(-cell)}z`;
    }
  }
  const bg = background ? `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${background}"/>` : '';
  return `<g class="qr">${bg}<path fill="${color}" shape-rendering="crispEdges" d="${d}"/></g>`;
}

function renderPng(svg, width) {
  const { Resvg } = require('@resvg/resvg-js');
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } });
  return r.render().asPng();
}

const round = (n) => Math.round(n * 100) / 100;

module.exports = { esc, doc, inlineSvg, fileDataUri, remoteDataUri, qr, renderPng, round };
