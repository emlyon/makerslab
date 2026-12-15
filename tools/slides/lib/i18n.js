// Formats de dates et libellés FR / EN (dates « murales » en UTC fictif, voir events.js)
const fmt = (lang, opts) => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { timeZone: 'UTC', ...opts });

const cap = (s) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);

function weekday(d, lang, style = 'long') {
  return cap(fmt(lang, { weekday: style }).format(d).replace('.', ''));
}

function dayMonth(d, lang) {
  if (lang === 'fr') {
    const day = d.getUTCDate();
    return `${day === 1 ? '1er' : day} ${fmt('fr', { month: 'long' }).format(d)}`;
  }
  return `${fmt('en', { month: 'long' }).format(d)} ${ordinal(d.getUTCDate())}`;
}

function ordinal(n) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return `${n}${s}`;
}

// 19h, 19h30 (fr) — 19:00 (en)
function time(d, lang) {
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return lang === 'fr' ? `${h}h${m === '00' ? '' : m}` : `${String(h).padStart(2, '0')}:${m}`;
}

function timeRange(a, b, lang) {
  return `${time(a, lang)} – ${time(b, lang)}`;
}

// "Lundi 14 décembre" / "Monday December 14th"
function fullDate(d, lang) {
  return `${weekday(d, lang)} ${dayMonth(d, lang)}`;
}

// "du 14 au 20 décembre" / "December 14th – 20th"
function period(a, b, lang) {
  const last = new Date(b.getTime() - 86400000);
  const sameMonth = a.getUTCMonth() === last.getUTCMonth();
  if (lang === 'fr') {
    return sameMonth
      ? `du ${a.getUTCDate()} au ${dayMonth(last, 'fr')}`
      : `du ${dayMonth(a, 'fr')} au ${dayMonth(last, 'fr')}`;
  }
  return sameMonth
    ? `${dayMonth(a, 'en')} – ${ordinal(last.getUTCDate())}`
    : `${dayMonth(a, 'en')} – ${dayMonth(last, 'en')}`;
}

const sameDay = (a, b) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);

// Date complète d'un événement, sur un ou plusieurs jours
function when(e, lang, sep = ', ') {
  if (sameDay(e.start, e.end)) return `${fullDate(e.start, lang)}${sep}${timeRange(e.start, e.end, lang)}`;
  const a = `${weekday(e.start, lang)} ${dayMonth(e.start, lang)}`;
  const b = `${weekday(e.end, lang)} ${dayMonth(e.end, lang)}`;
  return lang === 'fr'
    ? `Du ${a.toLowerCase()} au ${b.toLowerCase()}${sep}${timeRange(e.start, e.end, lang)}`
    : `${a} – ${b}${sep}${timeRange(e.start, e.end, lang)}`;
}

// Date courte (sous l'heure dans les cartes) : "7 décembre" ou "7 → 10 décembre"
function shortDate(e, lang) {
  if (sameDay(e.start, e.end)) return dayMonth(e.start, lang);
  const sameMonth = e.start.getUTCMonth() === e.end.getUTCMonth();
  if (lang === 'fr') return `${sameMonth ? e.start.getUTCDate() : dayMonth(e.start, lang)} → ${dayMonth(e.end, lang)}`;
  return sameMonth ? `${dayMonth(e.start, lang)} → ${ordinal(e.end.getUTCDate())}` : `${dayMonth(e.start, lang)} → ${dayMonth(e.end, lang)}`;
}

const L = {
  scan: { fr: 'Scannez pour vous inscrire', en: 'Scan to register' },
  scanAll: { fr: 'Tous les événements', en: 'All events' },
  free: { fr: 'Gratuit, sur inscription', en: 'Free, registration required' },
  more: { fr: 'et d’autres événements…', en: 'and more…' },
  page: { fr: 'page', en: 'page' }
};

const t = (key, lang) => L[key][lang] || L[key].en;

module.exports = { weekday, dayMonth, time, timeRange, fullDate, period, when, shortDate, sameDay, t, cap };
