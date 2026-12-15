// Slide d'un événement (composition B de la charte : texte dans un conteneur rouge, image dans un conteneur).
// Langue = langue de l'événement.
const { doc } = require('../lib/svg');
const { buildContainer } = require('../lib/containers');
const { emlyonLogo, signatureLogo, qrHexagon, background, badge } = require('../lib/layout');
const i18n = require('../lib/i18n');

// Ce qui se lit en premier, selon la séquence : l'heure (aujourd'hui), le jour (cette semaine), la date (plus tard)
function whenText(e, emphasis, lang) {
  if (!i18n.sameDay(e.start, e.end)) return i18n.when(e, lang, '\n');
  const range = i18n.timeRange(e.start, e.end, lang);
  if (emphasis === 'time') return range;
  if (emphasis === 'day') return `${i18n.weekday(e.start, lang)}\n${range}`;
  return i18n.when(e, lang, '\n');
}

/**
 * sequence (optionnel) : { color, emphasis, badge } — index / count : position dans la séquence
 */
function render({ event: e, image, T, config, sequence, index, count }) {
  const C = config.colors;
  const W = config.width;
  const H = config.height;
  const lang = e.lang;
  const cat = config.categories.find((c) => c.id === e.category) || {};
  const pastel = C[sequence?.color || cat.color || 'blue'];
  const emphasis = sequence?.emphasis || 'date';
  let defs = '';
  let body = background(config, pastel[0]);

  // Image Eventbrite dans un conteneur (à droite)
  const hasImage = !!image;
  if (hasImage) {
    const box = { x: 1060, y: 120, w: 800, h: 560 };
    // silhouette propre à chaque événement (graine = identifiant), carré du logo en haut à droite
    const shape = buildContainer({ x: box.x, y: box.y, width: box.w, height: box.h, rows: 2, figures: 'random', seed: `${e.id}-image`, square: 'top-right' });
    defs += `<clipPath id="clip-image"><path d="${shape.d}"/></clipPath>`;
    body += `<g clip-path="url(#clip-image)"><image id="visuel" href="${image}" xlink:href="${image}" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="xMidYMid slice"/></g>`;
  }

  // Conteneur rouge du texte : silhouette propre à l'événement (graine = identifiant)
  const tb = hasImage ? { x: 80, y: 240, w: 1060, h: 780 } : { x: 80, y: 240, w: 1360, h: 780 };
  const shape = buildContainer({ x: tb.x, y: tb.y, width: tb.w, height: tb.h, rows: 3, figures: 'random', seed: e.id });
  body += `<path id="conteneur" fill="${C.red}" d="${shape.d}"/>`;
  // Zone de texte : rectangle le plus large entièrement dans le conteneur, moins une marge
  const safe = shape.safeArea(28);
  const px = safe.x;
  const pw = safe.width;
  const top = safe.y;
  const bottom = safe.y + safe.height;

  // On empile depuis le bas : lieu, date (1 ou 2 lignes), puis le titre occupe le reste.
  const place = T.block({
    text: config.campuses[e.campus]?.place[lang] || "makers’ lab",
    font: 'sans',
    size: 38,
    minSize: 30,
    x: px,
    y: bottom - 38 * 0.73,
    maxWidth: pw,
    maxLines: 1,
    fill: '#fff',
    id: 'lieu'
  });
  const when = T.block({
    text: whenText(e, emphasis, lang),
    font: 'sansSemiBold',
    size: emphasis === 'time' ? 64 : 48,
    minSize: 32,
    lineHeight: 1.2,
    x: px,
    y: place.top - 24 - 140,
    maxHeight: 140,
    valign: 'bottom',
    maxWidth: pw,
    maxLines: 2,
    balance: false,
    fill: '#fff',
    id: 'date'
  });
  const labelText = cat.label && cat.label[lang].toLowerCase() !== e.title.toLowerCase() ? cat.label[lang] : '';
  const label = T.block({
    text: labelText,
    font: 'sansSemiBold',
    size: 28,
    uppercase: true,
    letterSpacing: 0.06,
    x: px,
    y: top,
    maxWidth: pw,
    maxLines: 1,
    fill: '#fff'
  });
  const titleTop = labelText ? label.bottom + 30 : top;
  const titleSpace = when.top - 50 - titleTop;
  const title = T.block({
    text: e.title,
    font: 'display',
    size: 96,
    minSize: 48,
    lineHeight: 1.05,
    x: px,
    y: titleTop,
    maxWidth: pw,
    maxLines: 3,
    maxHeight: titleSpace,
    fill: '#fff',
    id: 'titre'
  });
  body += label.svg + title.svg + when.svg + place.svg;
  // Résumé : seulement s'il reste au moins deux lignes de place
  const sumTop = title.bottom + 36;
  const sumSpace = when.top - 44 - sumTop;
  if (e.summary && sumSpace >= 30 * 0.73 + 30 * 1.3) {
    body += T.block({
      text: e.summary,
      font: 'sans',
      size: 30,
      minSize: 24,
      lineHeight: 1.3,
      x: px,
      y: sumTop,
      maxWidth: pw,
      maxLines: 3,
      maxHeight: sumSpace,
      fill: '#fff'
    }).svg;
  }

  // Logos, badge de séquence et QR
  body += emlyonLogo(170);
  if (sequence) {
    const text = (sequence.badge[lang] || sequence.badge.fr) + (count > 1 ? `  ·  ${index}/${count}` : '');
    body += badge(T, config, { text });
  }
  body += signatureLogo(config, hasImage ? { x: 1200, y: 760, height: 230 } : { x: W - 60 - 230, y: 40, height: 230 });
  body += qrHexagon(e.url, {
    cx: W - 250,
    cy: H - 250,
    r: 150,
    colors: C,
    T,
    caption: i18n.t('scan', lang)
  });

  return { svg: doc({ width: W, height: H, title: e.title, body, defs }), title: e.title };
}

module.exports = { render };
