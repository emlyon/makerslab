// Rapport des problèmes à corriger à la source (Eventbrite), pour l'équipe :
// doublons, caractères non affichables (emojis), textes tronqués, images manquantes, campus inconnu.
// Écrit report.json + report.md ; dans GitHub Actions, ajoute des annotations et le résumé du job.
const fs = require('fs');
const path = require('path');

const LABELS = {
  doublon: 'Événements en double',
  caracteres: 'Caractères non affichables',
  'texte-tronque': 'Textes trop longs',
  image: 'Images indisponibles',
  campus: 'Campus non reconnu'
};

const FIELDS = { titre: 'titre', date: 'date', lieu: 'lieu', resume: 'résumé', summary: 'résumé', title: 'titre' };

function createReport() {
  const items = new Map();
  const add = (item) => {
    const key = [item.code, item.event?.id || '', item.detail || ''].join('|');
    if (!items.has(key)) items.set(key, { ...item, key });
  };
  return { add, items: () => [...items.values()] };
}

const day = (d) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(d);

function eventLine(e) {
  return `[${e.rawTitle || e.title}](${e.url}) — ${day(e.start)}, ${e.campus}`;
}

function toMarkdown(items, { date }) {
  if (!items.length) return `Aucun problème détecté (${date}).\n`;
  let md = `<!-- slides-report -->\n${items.length} problème(s) détecté(s) dans les événements Eventbrite à venir (génération du ${date}).\n`;
  md += `Ils sont à corriger dans Eventbrite ; cette issue se fermera d'elle-même quand ils auront disparu.\n`;
  for (const [code, label] of Object.entries(LABELS)) {
    const group = items.filter((i) => i.code === code);
    if (!group.length) continue;
    md += `\n### ${label}\n`;
    for (const i of group) md += `- ${i.message}\n`;
  }
  return md;
}

function message(item) {
  const e = item.event;
  switch (item.code) {
    case 'doublon':
      return `${eventLine(e)} : publié ${e.duplicates.length + 1} fois (${[e, ...e.duplicates].map((d) => `[${d.id}](${d.url})`).join(', ')}) : une seule slide est générée.`;
    case 'caracteres':
      return `${eventLine(e)} : ${item.chars.join(' ')} dans le ${FIELDS[item.field] || item.field}, retiré${item.chars.length > 1 ? 's' : ''} de la slide (la police ne les contient pas).`;
    case 'texte-tronque':
      return `${eventLine(e)} : ${FIELDS[item.field] || item.field} trop long pour la slide, coupé avec « … » (« ${item.text.slice(0, 90).trim()}… »).`;
    case 'image':
      return `${eventLine(e)} : image de l'événement indisponible, slide sans visuel.`;
    case 'campus':
      return `${eventLine(e)} : lieu « ${e.venueName || 'aucun'} » sans Lyon ni Paris, slide rangée à Lyon par défaut.`;
    default:
      return `${eventLine(e)} : ${item.code}`;
  }
}

function write(report, outDir, { date }) {
  const items = report.items().map((i) => ({ ...i, message: i.message || message(i) }));
  const json = items.map(({ event, ...rest }) => ({ ...rest, event: event && { id: event.id, title: event.rawTitle || event.title, url: event.url } }));
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ date, problems: json }, null, 2));
  const md = toMarkdown(items, { date });
  fs.writeFileSync(path.join(outDir, 'report.md'), md);

  for (const i of items) console.warn(`[slides] ⚠ ${i.message.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')}`);
  if (process.env.GITHUB_ACTIONS) {
    for (const i of items) console.log(`::warning title=${LABELS[i.code] || i.code}::${i.message.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n/g, ' ')}`);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Slides d'affichage dynamique\n\n${md}\n`);
  }
  return items;
}

module.exports = { createReport, write };
