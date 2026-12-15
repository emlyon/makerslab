// Sommaire « Cette semaine » : une colonne par jour, comme un agenda mural.
// Les jours passés sont estompés, aujourd'hui est mis en avant (en-tête rouge).
// Samedi et dimanche n'apparaissent que s'il s'y passe quelque chose.
const { doc } = require('../lib/svg');
const { emlyonLogo, signatureLogo, qrHexagon, background } = require('../lib/layout');
const { addDays, dayStart } = require('../lib/events');
const i18n = require('../lib/i18n');
const list = require('./list');

function render({ view, campus, events, from, to, today, next, T, config }) {
  const C = config.colors;
  const lang = view.lang || 'fr';
  const W = config.width;
  const H = config.height;
  let body = background(config, C[view.color || 'blue'][0]);
  body += list.header({ view, campus, from, to, T, config, lang });

  body += qrHexagon(config.siteUrl, { cx: W - 190, cy: H - 205, r: 120, colors: C, T, caption: i18n.t('scanAll', lang) });

  if (!events.length) {
    body += list.empty({ view, next, T, config, lang, area: { x: 80, y: 300, w: W - 480, h: H - 370 } });
    return finish({ view, campus, config, lang, body });
  }

  // Jours affichés : lundi → vendredi, + week-end s'il y a des événements
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i);
    const evs = events.filter((e) => dayStart(e.start) <= d && e.end > d && !(e.end.getTime() === d.getTime()));
    if (i < 5 || evs.length) days.push({ d, evs });
  }

  const area = { x: 80, y: 290, w: W - 80 - 360, h: H - 290 - 60 };
  const gap = 18;
  const cw = (area.w - gap * (days.length - 1)) / days.length;
  const headH = 112;
  const t0 = dayStart(today).getTime();

  days.forEach(({ d, evs }, i) => {
    const x = area.x + i * (cw + gap);
    const isToday = d.getTime() === t0;
    const past = d.getTime() < t0;
    let s = `<g class="jour"${past ? ' opacity="0.45"' : ''}>`;
    // En-tête du jour
    s += `<rect x="${x}" y="${area.y}" width="${cw}" height="${headH}" fill="${isToday ? C.red : '#fff'}"/>`;
    const fg = isToday ? '#fff' : C.red;
    const dn = T.block({
      text: i18n.weekday(d, lang),
      font: 'sansSemiBold',
      size: 30,
      minSize: 20,
      uppercase: true,
      letterSpacing: 0.06,
      x: x + 20,
      y: area.y + 24,
      maxWidth: cw - 40,
      maxLines: 1,
      fill: fg
    });
    s += dn.svg;
    s += T.block({
      text: isToday ? (lang === 'fr' ? 'Aujourd’hui' : 'Today') : i18n.dayMonth(d, lang),
      font: 'sans',
      size: 26,
      minSize: 18,
      x: x + 20,
      y: dn.bottom + 20,
      maxWidth: cw - 40,
      maxLines: 1,
      fill: isToday ? '#fff' : C.grey
    }).svg;

    // Événements du jour, empilés
    const top = area.y + headH + gap;
    const avail = area.y + area.h - top;
    const n = Math.max(evs.length, 1);
    const ch = Math.min((avail - gap * (n - 1)) / n, 380);
    evs.forEach((e, j) => {
      const y = top + j * (ch + gap);
      s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="#fff"/>`;
      s += `<rect x="${x}" y="${y}" width="8" height="${ch}" fill="${C.red}"/>`;
      const multi = !i18n.sameDay(e.start, e.end);
      const hour = T.block({
        text: multi ? i18n.timeRange(e.start, e.end, lang) : i18n.time(e.start, lang),
        font: 'sansSemiBold',
        size: multi ? 30 : Math.min(60, ch * 0.2),
        minSize: 22,
        x: x + 26,
        y: y + 22,
        maxWidth: cw - 46,
        maxLines: 1,
        fill: C.red
      });
      s += hour.svg;
      s += T.block({
        text: e.title,
        font: 'display',
        size: Math.min(42, ch * 0.15),
        minSize: 24,
        lineHeight: 1.08,
        x: x + 26,
        y: hour.bottom + 18,
        maxWidth: cw - 46,
        maxHeight: y + ch - 20 - (hour.bottom + 18),
        maxLines: 5,
        fill: C.black
      }).svg;
    });
    s += '</g>';
    body += s;
  });

  return finish({ view, campus, config, lang, body });
}

function finish({ view, campus, config, lang, body }) {
  const title = `${view.title[lang]} – ${config.campuses[campus].label[lang]}`;
  return { svg: doc({ width: config.width, height: config.height, title, body }), title };
}

module.exports = { render };
