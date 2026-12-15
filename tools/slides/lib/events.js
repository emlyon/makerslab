// Normalisation des événements Eventbrite (data/events.json) et des événements récurrents.
// Les heures Eventbrite `start.local` sont déjà à l'heure de Paris : on les manipule comme
// des dates « murales » (UTC fictif) pour ne dépendre ni du fuseau de la machine ni de la CI.

const FR_WORDS = /\b(formation|atelier|initiation|découverte|débutants?|pour|avec|les|des|du|la|le|et|à|au|sur|en)\b/gi;
const EN_WORDS = /\b(training|workshop|beginners?|for|with|the|and|to|of|how|learn|your|on|in)\b/gi;

// "2026-12-16T17:45:00" → Date UTC fictive
const wall = (s) => new Date(s.slice(0, 19) + 'Z');

function detectLang(title, summary) {
  const t = `${title} ${title} ${summary || ''}`;
  const fr = (t.match(FR_WORDS) || []).length + (/[éèàçù]/i.test(title) ? 2 : 0);
  const en = (t.match(EN_WORDS) || []).length;
  return fr > en ? 'fr' : 'en';
}

function detectCampus(e) {
  const s = `${e.venue?.name || ''} ${e.venue?.address?.city || ''} ${e.name?.text || ''}`;
  if (/paris/i.test(s)) return 'paris';
  if (/lyon|[ée]cully/i.test(s)) return 'lyon';
  return null; // inconnu : traité comme Lyon, mais signalé dans le rapport
}

function cleanTitle(title) {
  return title
    .replace(/@\s*makers[’']?\s*lab\s*(lyon|paris)?/gi, '')
    .replace(/\s*[-–]\s*(lyon|paris)\s*$/i, '')
    .replace(/\(?\s*(by\s+)?PNP\s*\)?/g, '')
    .replace(/\s*[-–]\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function categorize(title, config) {
  return config.categories.find((c) => c.match.test(title)) || config.categories[config.categories.length - 1];
}

function fromEventbrite(raw, config) {
  const title = cleanTitle(raw.name.text);
  const summary = raw.summary || '';
  const cat = categorize(raw.name.text, config);
  return {
    id: raw.id,
    source: 'eventbrite',
    title,
    rawTitle: raw.name.text,
    summary,
    description: raw.description?.text || '',
    url: raw.url,
    start: wall(raw.start.local),
    end: wall(raw.end.local),
    campus: detectCampus(raw) || 'lyon',
    campusGuessed: !detectCampus(raw),
    venueName: raw.venue?.name || '',
    created: raw.created || '',
    lang: detectLang(title, summary),
    category: cat.id,
    image: raw.logo?.original?.url || raw.logo?.url || null,
    isPNP: /\bpnp\b/i.test(raw.name.text)
  };
}

// Événements identiques (même titre, mêmes horaires, même campus) : on n'en garde qu'un,
// le premier créé, et on note les autres dans `duplicates` pour le rapport.
function mergeDuplicates(events) {
  const groups = new Map();
  for (const e of events) {
    if (e.source !== 'eventbrite') continue;
    const key = [e.campus, e.title.toLowerCase().replace(/\s+/g, ' '), +e.start, +e.end].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const dropped = new Set();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
    const [kept, ...rest] = group;
    kept.duplicates = rest;
    for (const d of rest) dropped.add(d);
  }
  return events.filter((e) => !dropped.has(e));
}

// Occurrences d'une règle « n-ième jour de semaine du mois » entre deux dates
function occurrences(rec, from, to) {
  const out = [];
  const [sh, sm] = rec.start.split(':').map(Number);
  const [eh, em] = rec.end.split(':').map(Number);
  for (let y = from.getUTCFullYear(), m = from.getUTCMonth(); new Date(Date.UTC(y, m, 1)) <= to; m++) {
    const first = new Date(Date.UTC(y, m, 1));
    const offset = (rec.rule.weekday - first.getUTCDay() + 7) % 7;
    const day = 1 + offset + (rec.rule.nth - 1) * 7;
    const start = new Date(Date.UTC(y, m, day, sh, sm));
    if (start.getUTCMonth() !== ((m % 12) + 12) % 12) continue;
    const end = new Date(Date.UTC(y, m, day, eh, em));
    if (end >= from && start <= to) {
      out.push({
        ...rec,
        id: `${rec.id}-${start.toISOString().slice(0, 10)}`,
        recurringId: rec.id,
        source: 'recurring',
        start,
        end,
        summary: rec.headline
      });
    }
  }
  return out;
}

function loadEvents(rawEvents, config, { from, to }) {
  const ev = rawEvents
    .filter((e) => !config.exclude.some((re) => re.test(e.name.text)))
    .map((e) => fromEventbrite(e, config));
  const rec = config.recurring.flatMap((r) => occurrences(r, from, to));
  return [...mergeDuplicates(ev), ...rec].sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
}

// Bornes des plages de dates (dates « murales »)
function dayStart(d) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
function addDays(d, n) {
  return new Date(d.getTime() + n * 86400000);
}
function monday(d) {
  const s = dayStart(d);
  return addDays(s, -((s.getUTCDay() + 6) % 7));
}
function rangeOf(range, today, maxDays = 28) {
  const t = dayStart(today);
  switch (range) {
    case 'today':
      return [t, addDays(t, 1)];
    case 'week':
      return [monday(t), addDays(monday(t), 7)];
    case 'next-week':
      return [addDays(monday(t), 7), addDays(monday(t), 14)];
    case 'upcoming':
    default:
      return [t, addDays(t, maxDays)];
  }
}

module.exports = { loadEvents, rangeOf, wall, dayStart, addDays, monday, cleanTitle, detectLang };
