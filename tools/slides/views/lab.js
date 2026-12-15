// Offre permanente d'un espace du lab (Textile lab, Fabrication…) — composition A de la charte :
// grande photo dans un conteneur, à droite le titre, ce qu'on y apprend (FR puis EN) et le QR d'inscription.
// Fond lilas : couleur réservée aux ateliers permanents (rose, bleu, pistache = périodes ; pêche = Brown Bag).
const path = require('path');
const { doc, fileDataUri } = require('../lib/svg');
const { buildContainer } = require('../lib/containers');
const { emlyonLogo, signatureLogo, qrHexagon } = require('../lib/layout');

const ASSETS = path.join(__dirname, '..', 'assets');

function render({ announcement: a, T, config }) {
  const C = config.colors;
  const W = config.width;
  const H = config.height;
  let defs = '';
  let body = `<rect id="fond" width="${W}" height="${H}" fill="${a.color ? C[a.color][0] : C.labBackground}"/>`;

  // Photo dans un conteneur (silhouette propre à l'offre)
  const box = { x: 80, y: 200, w: 900, h: 800 };
  const shape = buildContainer({ x: box.x, y: box.y, width: box.w, height: box.h, rows: 3, figures: 'random', seed: a.id, square: 'bottom-left' });
  const img = fileDataUri(path.join(ASSETS, a.image));
  defs += `<clipPath id="clip-photo"><path d="${shape.d}"/></clipPath>`;
  body += `<g clip-path="url(#clip-photo)"><image id="photo" href="${img}" xlink:href="${img}" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="xMidYMid slice"/></g>`;

  // Colonne de texte
  const x = 1060;
  const w = W - x - 80;
  const kicker = T.block({
    text: [a.kicker.fr, a.kicker.en].filter(Boolean).join('  ·  '),
    font: 'sansSemiBold',
    size: 30,
    minSize: 22,
    uppercase: true,
    letterSpacing: 0.08,
    x,
    y: 250,
    maxWidth: w,
    maxLines: 1,
    fill: C.grey
  });
  body += kicker.svg;
  const title = T.block({
    text: a.title,
    font: 'display',
    size: 150,
    minSize: 90,
    x,
    y: kicker.bottom + 50,
    maxWidth: w,
    maxLines: 1,
    fill: C.red,
    id: 'titre'
  });
  body += title.svg;

  // Ce qu'on y apprend : un carré rouge (celui du logo) par ligne, français puis anglais
  let y = title.bottom + 80;
  for (const item of a.items) {
    const fr = T.block({ text: item.fr, font: 'sansSemiBold', size: 44, minSize: 30, x: x + 46, y, maxWidth: w - 46, maxLines: 1, fill: C.black });
    body += `<rect x="${x}" y="${fr.top}" width="${Math.round(fr.height)}" height="${Math.round(fr.height)}" fill="${C.red}"/>`;
    body += fr.svg;
    if (item.en && item.en !== item.fr) {
      const en = T.block({ text: item.en, font: 'sans', size: 32, minSize: 24, x: x + 46, y: fr.bottom + 18, maxWidth: w - 46, maxLines: 1, fill: C.grey });
      body += en.svg;
      y = en.bottom + 46;
    } else y = fr.bottom + 46;
  }

  // Note de langue, puis QR
  const note = [a.note?.fr, a.note?.en].filter(Boolean);
  let noteBottom = y;
  note.forEach((t, i) => {
    const b = T.block({ text: t, font: i === note.length - 1 && a.note?.en ? 'sansItalic' : 'sans', size: 32, minSize: 24, x, y: noteBottom + (i ? 14 : 10), maxWidth: w - 330, maxLines: 2, fill: C.black });
    body += b.svg;
    noteBottom = b.bottom;
  });

  body += emlyonLogo(170);
  body += signatureLogo(config, { x: W - 60 - 190, y: 36, height: 190 });
  body += qrHexagon(a.url, {
    cx: W - 230,
    cy: H - 230,
    r: 140,
    colors: C,
    T,
    caption: [a.cta.fr, a.cta.en].filter(Boolean).join('  ·  ')
  });

  const docTitle = `${a.title} – ${a.kicker.fr}`;
  return { svg: doc({ width: W, height: H, title: docTitle, body, defs }), title: docTitle };
}

module.exports = { render };
