// Brown Bag Meeting : chaque premier mardi du mois.
// Fond #000063 à 10 % sur blanc ; textes en noir 100 % ; sur le sac, texte noir en mode « incrustation » (overlay).
const path = require('path');
const { doc, fileDataUri } = require('../lib/svg');
const { buildContainer } = require('../lib/containers');
const { emlyonLogo, signatureLogo } = require('../lib/layout');
const i18n = require('../lib/i18n');

const BAG = path.join(__dirname, '..', 'assets', 'brown-bag.jpg');

// Encre du texte imprimé sur le sac
const INK = '#3D2314';

function render({ event: e, T, config }) {
  const C = config.colors;
  const W = config.width;
  const H = config.height;
  const lang = e.lang || 'en';
  let body = `<rect id="fond" width="${W}" height="${H}" fill="${e.color ? C[e.color][0] : C.labBackground}"/>`;

  // Sac : le blanc de la photo disparaît dans le fond (produit)
  const bag = { x: 70, y: 190, w: 700 };
  bag.h = (bag.w * 934) / 900;
  const bagImg = fileDataUri(BAG);
  body += `<image id="sac" href="${bagImg}" xlink:href="${bagImg}" x="${bag.x}" y="${bag.y}" width="${bag.w}" height="${bag.h}" style="mix-blend-mode:multiply"/>`;

  // Texte imprimé sur le sac (incrustation), légèrement incliné comme la face avant
  const fx = bag.x + bag.w * 0.2;
  const fw = bag.w * 0.44;
  // Texte « imprimé » sur le kraft : mode produit, marron foncé (encre sur kraft), les plis du papier restent visibles
  let onBag = '';
  const topic = T.block({
    text: (e.topic || []).join('\n'),
    font: 'sansBold',
    size: 56,
    minSize: 34,
    lineHeight: 1.05,
    x: fx,
    y: bag.y + bag.h * 0.25,
    maxWidth: fw,
    maxHeight: bag.h * 0.3,
    align: 'center',
    fill: INK,
    opacity: 0.8,
    blend: 'multiply'
  });
  onBag += topic.svg;
  onBag += T.block({
    text: `${i18n.dayMonth(e.start, lang)}\n${i18n.timeRange(e.start, e.end, lang)}`,
    font: 'sansBold',
    size: 46,
    minSize: 30,
    maxLines: 2,
    lineHeight: 1.15,
    x: fx,
    y: bag.y + bag.h * 0.6,
    maxWidth: fw,
    align: 'center',
    fill: INK,
    opacity: 0.8,
    blend: 'multiply',
    id: 'date-sac'
  }).svg;
  body += `<g id="texte-sac" transform="rotate(4 ${fx + fw / 2} ${bag.y + bag.h / 2})">${onBag}</g>`;

  // Titre dans un conteneur rouge
  const tb = { x: 820, y: 150, w: 880, h: 190 };
  const shape = buildContainer({ x: tb.x, y: tb.y, width: tb.w, height: tb.h, rows: 1, seed: 'brown-bag' });
  body += `<path id="conteneur" fill="${C.red}" d="${shape.d}"/>`;
  body += T.block({
    text: e.title,
    font: 'display',
    size: 96,
    minSize: 60,
    x: tb.x + 50,
    y: tb.y,
    maxWidth: tb.w - 100,
    maxHeight: tb.h,
    maxLines: 1,
    valign: 'middle',
    align: 'center',
    fill: '#fff',
    id: 'titre'
  }).svg;

  const tx = 830;
  const tw = 1010;
  const headline = T.block({
    text: e.headline,
    font: 'display',
    size: 66,
    minSize: 48,
    lineHeight: 1.12,
    x: tx,
    y: tb.y + tb.h + 70,
    maxWidth: tw,
    maxLines: 3,
    fill: C.black,
    id: 'accroche'
  });
  body += headline.svg;
  body += T.block({
    text: e.body,
    font: 'sans',
    boldFont: 'sansBold',
    size: 38,
    minSize: 30,
    lineHeight: 1.38,
    x: tx,
    y: headline.bottom + 55,
    maxWidth: tw,
    maxHeight: 900 - headline.bottom - 55,
    fill: C.black,
    id: 'texte'
  }).svg;

  // Bandeau quand / où
  const band = { x: 470, y: 930, w: 1380, h: 110 };
  body += `<rect id="bandeau" x="${band.x}" y="${band.y}" width="${band.w}" height="${band.h}" fill="#fff"/>`;
  body += T.block({
    text: `${e.recurrenceLabel}  ·  ${i18n.timeRange(e.start, e.end, lang)}`,
    font: 'sansSemiBold',
    size: 36,
    minSize: 24,
    x: band.x + 50,
    y: band.y,
    maxWidth: 940,
    maxHeight: band.h,
    maxLines: 1,
    valign: 'middle',
    fill: C.black
  }).svg;
  body += T.block({
    text: config.campuses[e.campus].place[lang],
    font: 'sansSemiBold',
    size: 36,
    minSize: 24,
    x: band.x + 1000,
    y: band.y,
    maxWidth: band.w - 1050,
    maxHeight: band.h,
    maxLines: 1,
    valign: 'middle',
    align: 'right',
    fill: C.red
  }).svg;

  body += emlyonLogo(170);
  body += signatureLogo(config, { x: W - 60 - 170, y: 30, height: 170 });

  const title = `${e.title} – ${i18n.fullDate(e.start, lang)}`;
  return { svg: doc({ width: W, height: H, title, body }), title };
}

module.exports = { render };
