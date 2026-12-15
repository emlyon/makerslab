// Vue multiple : aujourd'hui, cette semaine, semaine prochaine, un type d'événement…
// Objectif : lisible en passant devant l'écran → QUOI (titre) · QUAND (jour + heure) · OÙ.
// Chaque événement est une carte : carré rouge (jour + heure, repris du carré du logo) + titre.
const { doc } = require('../lib/svg');
const { emlyonLogo, signatureLogo, qrHexagon, background } = require('../lib/layout');
const i18n = require('../lib/i18n');

// Grille selon le nombre d'événements : une colonne jusqu'à 4, deux colonnes au-delà
function grid(n) {
  if (n <= 4) return { cols: 1, rows: Math.max(n, 1) };
  return { cols: 2, rows: Math.ceil(n / 2) };
}

function card(T, config, e, { x, y, w, h, lang, showDate }) {
  const C = config.colors;
  const pad = Math.round(Math.min(h * 0.14, 36));
  const sq = h; // carré plein hauteur
  let s = `<g class="evenement" id="evt-${e.id}">`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`;
  s += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" fill="${C.red}"/>`;

  // Carré : JOUR (capitales) / heure en grand / date
  const dayLabel = i18n.weekday(e.start, lang).toLocaleUpperCase('fr');
  const inner = sq - pad * 2;
  const day = T.block({
    text: dayLabel,
    font: 'sansSemiBold',
    size: sq * 0.13,
    minSize: sq * 0.08,
    letterSpacing: 0.03,
    x: x + pad,
    y: y + pad,
    maxWidth: inner,
    maxLines: 1,
    fill: '#fff'
  });
  s += day.svg;
  const hour = T.block({
    text: i18n.time(e.start, lang),
    font: 'display',
    size: sq * 0.34,
    minSize: sq * 0.2,
    x: x + pad,
    y: day.bottom + sq * 0.1,
    maxWidth: inner,
    maxLines: 1,
    fill: '#fff'
  });
  s += hour.svg;
  if (showDate) {
    s += T.block({
      text: i18n.shortDate(e, lang),
      font: 'sans',
      size: sq * 0.11,
      minSize: sq * 0.07,
      x: x + pad,
      y: y + sq - pad - sq * 0.11 * 0.73,
      maxWidth: inner,
      maxLines: 1,
      fill: '#fff'
    }).svg;
  }

  // Texte : catégorie · titre · horaires et lieu
  const tx = x + sq + pad * 1.3;
  const tw = w - sq - pad * 2.3;
  const cat = config.categories.find((c) => c.id === e.category);
  let label = e.labelOverride || (cat ? cat.label[lang] : '');
  if (label.toLowerCase() === e.title.toLowerCase()) label = cat && cat.id !== 'workshop' ? (lang === 'fr' ? 'Atelier' : 'Workshop') : '';
  const k = T.block({
    text: label,
    font: 'sansSemiBold',
    size: Math.min(h * 0.11, 26),
    minSize: 16,
    uppercase: true,
    letterSpacing: 0.06,
    x: tx,
    y: y + pad,
    maxWidth: tw,
    maxLines: 1,
    fill: C.red
  });
  s += k.svg;
  const metaSize = Math.min(h * 0.12, 30);
  const metaY = y + h - pad - metaSize * 0.73;
  const titleTop = k.bottom + h * 0.08;
  s += T.block({
    text: e.title,
    font: 'display',
    size: Math.min(h * 0.3, 64),
    minSize: Math.min(h * 0.14, 30),
    lineHeight: 1.08,
    x: tx,
    y: titleTop,
    maxWidth: tw,
    maxHeight: metaY - titleTop - h * 0.1,
    maxLines: 3,
    valign: 'middle',
    fill: C.black
  }).svg;
  const place = config.campuses[e.campus]?.place[lang] || "makers’ lab";
  s += T.block({
    text: `${i18n.timeRange(e.start, e.end, lang)}  ·  ${place}`,
    font: 'sans',
    size: metaSize,
    minSize: 16,
    x: tx,
    y: metaY,
    maxWidth: tw,
    maxLines: 1,
    fill: C.grey
  }).svg;
  return s + '</g>';
}

// En-tête commun des sommaires : logo, titre rouge, période · campus
function header({ view, campus, from, to, page = 1, pages = 1, T, config, lang }) {
  const C = config.colors;
  const W = config.width;
  const logo = 170;
  let s = emlyonLogo(logo);
  s += signatureLogo(config, { x: W - 60 - 190, y: 36, height: 190 });
  // Même taille de titre sur tous les sommaires : celle où le plus long tient sur la ligne
  const maxW = W - 60 - 190 - 40 - (logo + 70);
  const longest = Math.max(...[...config.sequences, ...config.views].map((v) => T.width(v.title[lang] || '', 'display', 96)));
  const size = Math.min(96, Math.floor((96 * maxW * 0.97) / longest));
  const title = T.block({
    text: view.title[lang],
    font: 'display',
    size,
    minSize: size * 0.9,
    x: logo + 70,
    y: 58,
    maxWidth: maxW,
    maxLines: 1,
    fill: C.red,
    id: 'titre'
  });
  s += title.svg;
  let sub;
  if (view.range === 'today') sub = i18n.fullDate(from, lang);
  else if (view.range === 'upcoming') sub = view.subtitle?.[lang] || '';
  else sub = i18n.period(from, to, lang);
  sub = [sub, config.campuses[campus].label[lang], pages > 1 ? `${page}/${pages}` : ''].filter(Boolean).join('  ·  ');
  s += T.block({
    text: sub,
    font: 'sansSemiBold',
    size: 32,
    uppercase: true,
    letterSpacing: 0.06,
    x: logo + 72,
    y: title.bottom + 34,
    maxWidth: 1180,
    maxLines: 1,
    fill: C.grey,
    id: 'sous-titre'
  }).svg;
  return s;
}

// Sommaire sans événement : on le dit, et on annonce le prochain (plutôt qu'un écran vide)
function empty({ view, next, T, config, lang, area }) {
  const C = config.colors;
  let s = '';
  const msg = T.block({
    text: view.empty?.[lang] || (lang === 'fr' ? 'Aucun événement' : 'No event'),
    font: 'display',
    size: 80,
    minSize: 54,
    x: area.x,
    y: area.y + 30,
    maxWidth: area.w,
    maxLines: 2,
    fill: C.black
  });
  s += msg.svg;
  if (next) {
    const k = T.block({
      text: lang === 'fr' ? 'Prochain rendez-vous' : 'Coming up next',
      font: 'sansSemiBold',
      size: 32,
      uppercase: true,
      letterSpacing: 0.06,
      x: area.x,
      y: msg.bottom + 90,
      maxWidth: area.w,
      maxLines: 1,
      fill: C.red
    });
    s += k.svg;
    s += card(T, config, next, { x: area.x, y: k.bottom + 30, w: Math.min(area.w, 1100), h: 260, lang, showDate: true });
  }
  return s;
}

/**
 * Une slide de la vue. Retourne { svg, title }.
 * opts: view, campus, events (déjà filtrés et paginés), from, to, page, pages, next, T, config
 */
function render({ view, campus, events, from, to, page = 1, pages = 1, next, T, config }) {
  const C = config.colors;
  const lang = view.lang || 'fr';
  const W = config.width;
  const H = config.height;
  let body = background(config, view.color === 'lab' ? C.labBackground : C[view.color || 'blue'][0]);
  body += header({ view, campus, from, to, page, pages, T, config, lang });
  const campusLabel = config.campuses[campus].label[lang];

  // QR code vers l'agenda
  body += qrHexagon(config.siteUrl, {
    cx: W - 190,
    cy: H - 205,
    r: 120,
    colors: C,
    T,
    caption: i18n.t('scanAll', lang)
  });

  // Cartes
  const area = { x: 80, y: 300, w: W - 80 - 400, h: H - 300 - 70 };
  if (!events.length) body += empty({ view, next, T, config, lang, area });
  const { cols, rows } = grid(events.length);
  const gap = rows > 3 ? 22 : 32;
  const cw = (area.w - gap * (cols - 1)) / cols;
  const ch = Math.min((area.h - gap * (rows - 1)) / rows, 300);
  const showDate = view.range !== 'today';
  const offset = Math.max(0, (area.h - (rows * ch + (rows - 1) * gap)) / 2.5);
  events.forEach((e, i) => {
    const c = Math.floor(i / rows); // ordre chronologique par colonne
    const r = i % rows;
    body += card(T, config, e, {
      x: area.x + c * (cw + gap),
      y: area.y + offset + r * (ch + gap),
      w: cw,
      h: ch,
      lang,
      showDate
    });
  });

  const docTitle = `${view.title[lang]} – ${campusLabel}${pages > 1 ? ` (${page}/${pages})` : ''}`;
  return { svg: doc({ width: W, height: H, title: docTitle, body }), title: docTitle };
}

module.exports = { render, header, empty, card };
