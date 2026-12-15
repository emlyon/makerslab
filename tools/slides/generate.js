#!/usr/bin/env node
// Génère les slides d'affichage dynamique (SVG autonomes + PNG 1920×1080).
//
//   npm run slides -- [--events=data/events.json] [--out=build/slides] [--date=2026-12-15]
//                     [--campus=lyon,paris] [--views=today,week,next-week,ai-workshops,announcements,events]
//                     [--days=14] [--no-png] [--editable]
//
// Sorties (URLs stables) : <campus>/today/summary.png, <campus>/today/1.png … (idem week, next-week),
// <campus>/brown-bag.png, <campus>/<vue thématique>.png, <campus>/events/<date>-<titre>-<id>.png
//
// --editable : ajoute des SVG avec du vrai texte (polices déclarées) à retoucher dans Illustrator.
const fs = require('fs');
const crypto = require('crypto');
const os = require('os');
const path = require('path');
const config = require('./config');
const { loadFonts, createTypesetter } = require('./lib/text');
const { renderPng, remoteDataUri, esc } = require('./lib/svg');
const { loadEvents, rangeOf, addDays, dayStart, wall } = require('./lib/events');
const listView = require('./views/list');
const weekView = require('./views/week');
const eventView = require('./views/event');
const brownbagView = require('./views/brownbag');
const labView = require('./views/lab');
const reporting = require('./lib/report');

const repoRoot = path.resolve(__dirname, '../..');

function args() {
  const a = {};
  for (const arg of process.argv.slice(2)) {
    const m = arg.match(/^--([\w-]+)(?:=(.*))?$/);
    if (m) a[m[1]] = m[2] === undefined ? true : m[2];
  }
  return a;
}

// Date et heure actuelles à Paris, en date « murale »
function parisNow() {
  const s = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'medium'
  }).format(new Date());
  return wall(s.replace(' ', 'T'));
}

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

function paginate(list, max) {
  if (list.length <= max) return [list];
  const pages = Math.ceil(list.length / max);
  const per = Math.ceil(list.length / pages);
  return Array.from({ length: pages }, (_, i) => list.slice(i * per, (i + 1) * per));
}

async function main() {
  const a = args();
  const eventsPath = path.resolve(repoRoot, a.events || 'data/events.json');
  const outDir = path.resolve(repoRoot, a.out || 'build/slides');
  const now = a.date ? wall(`${a.date}T00:00:00`) : parisNow();
  const today = dayStart(now);
  const campuses = (a.campus || Object.keys(config.campuses).join(',')).split(',');
  const wanted = a.views ? a.views.split(',') : null;
  const days = Number(a.days || 14);
  const png = !a['no-png'];
  const cacheDir = path.join(os.tmpdir(), 'makerslab-slides-cache');

  const fonts = loadFonts(config);
  const report = reporting.createReport();
  let current = null; // événement en cours de rendu, pour situer les signalements
  const T = createTypesetter(fonts, {
    mode: 'paths',
    onWarning: (w) => current && report.add({ ...w, event: current, detail: w.field })
  });
  const TE = a.editable ? createTypesetter(fonts, { mode: 'text', families: config.fontFamilies }) : null;
  console.log(`[slides] police de titre : ${path.basename(fonts.display.__file)}`);

  const raw = JSON.parse(fs.readFileSync(eventsPath, 'utf8'));
  const horizon = [addDays(dayStart(today), -7), addDays(dayStart(today), 60)];
  const all = loadEvents(raw, config, { from: horizon[0], to: horizon[1] });
  for (const e of all) if (e.source === 'recurring') e.labelOverride = 'Meeting';

  // Contrôles à la source, sur tous les événements Eventbrite à venir (pas seulement ceux affichés)
  for (const e of all.filter((e) => e.source === 'eventbrite' && e.end > today)) {
    if (e.duplicates) report.add({ code: 'doublon', event: e });
    if (e.campusGuessed) report.add({ code: 'campus', event: e });
    for (const [field, text, key] of [['titre', e.rawTitle, 'display'], ['résumé', e.summary, 'sans']]) {
      const chars = T.missing(text || '', key);
      if (chars.length) report.add({ code: 'caracteres', event: e, field, chars, detail: field });
    }
  }

  fs.mkdirSync(outDir, { recursive: true });
  const index = { generated: new Date().toISOString(), date: today.toISOString().slice(0, 10), slides: [] };

  // Empreinte du contenu des slides : le workflow ne redéploie que si elle change
  const hash = crypto.createHash('sha256');

  async function write(rel, render, meta) {
    const file = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    current = meta.event || null;
    const { svg, title } = await render(T);
    current = null;
    fs.writeFileSync(`${file}.svg`, svg);
    hash.update(rel).update(svg);
    if (png) fs.writeFileSync(`${file}.png`, renderPng(svg, config.width));
    if (TE) fs.writeFileSync(`${file}.editable.svg`, (await render(TE)).svg);
    const { event, ...info } = meta;
    index.slides.push({ ...info, title, svg: `${rel}.svg`, png: png ? `${rel}.png` : null });
    console.log(`[slides] ${rel}`);
  }

  for (const campus of campuses) {
    // Nettoie les slides précédentes de ce campus
    fs.rmSync(path.join(outDir, campus), { recursive: true, force: true });

    const inPeriod = (from, to, filter) =>
      all.filter(
        (e) =>
          e.campus === campus &&
          e.end > from &&
          e.start < to &&
          (e.source !== 'recurring' || e.inLists !== false) &&
          (!filter || filter(e))
      );
    const nextAfter = (t, filter) =>
      all.find((e) => e.campus === campus && e.start >= t && (e.source !== 'recurring' || e.inLists !== false) && (!filter || filter(e)));

    // 1. Séquences : sommaire + une slide par événement, à des emplacements fixes
    for (const seq of config.sequences) {
      if (wanted && !wanted.includes(seq.id)) continue;
      const [from, to] = rangeOf(seq.range, today);
      const list = inPeriod(from, to);
      const next = nextAfter(to);
      const dir = `${campus}/${seq.id}`;
      if (config.emptySummary !== 'next' && !list.some((e) => e.end > today)) {
        console.log(`[slides] ${dir} : aucun événement à venir, séquence non générée`);
        continue;
      }
      const summaryView = seq.summary === 'week' ? weekView : listView;
      const pages = seq.summary === 'week' ? [list] : paginate(list, config.maxPerSlide);
      for (const [i, events] of pages.entries()) {
        await write(
          `${dir}/summary${i ? `-${i + 1}` : ''}`,
          (t) => summaryView.render({ view: seq, campus, events, from, to, today, next, page: i + 1, pages: pages.length, T: t, config }),
          { campus, sequence: seq.id, type: 'sommaire', count: events.length }
        );
      }
      const first = seq.events === 'after-today' ? addDays(today, 1) : from;
      // end > today (et non now) : un événement garde sa slide toute la journée, pas de redéploiement à chaque fin d'atelier
      const own = list.filter((e) => e.source === 'eventbrite' && e.end > today && e.start >= first).slice(0, seq.slots);
      for (let slot = 1; slot <= seq.slots; slot++) {
        const e = own[slot - 1];
        if (e) {
          const image = await remoteDataUri(e.image, cacheDir);
          if (e.image && !image) report.add({ code: 'image', event: e });
          await write(
            `${dir}/${slot}`,
            (t) => eventView.render({ event: e, image, T: t, config, sequence: seq, index: slot, count: own.length }),
            { event: e, campus, sequence: seq.id, type: 'evenement', slot, id: e.id, start: e.start.toISOString().slice(0, 16) }
          );
        } else if (config.emptySlot === 'summary') {
          for (const ext of ['svg', 'png']) {
            const src = path.join(outDir, `${dir}/summary.${ext}`);
            if (fs.existsSync(src)) fs.copyFileSync(src, path.join(outDir, `${dir}/${slot}.${ext}`));
          }
        }
      }
    }

    // Vues thématiques (sommaire seul)
    for (const view of config.views) {
      if (wanted && !wanted.includes(view.id)) continue;
      const [from, to] = rangeOf(view.range, today, view.maxDays);
      const list = inPeriod(from, to, view.filter);
      if (!list.length) {
        console.log(`[slides] ${campus}/${view.id} : aucun événement, slide non générée`);
        continue;
      }
      const pages = paginate(list, config.maxPerSlide);
      for (const [i, events] of pages.entries()) {
        await write(
          `${campus}/${view.id}${pages.length > 1 ? `-${i + 1}` : ''}`,
          (t) => listView.render({ view, campus, events, from, to, page: i + 1, pages: pages.length, T: t, config }),
          { campus, type: 'liste', view: view.id, count: events.length }
        );
      }
    }

    // 2. Annonces permanentes (Brown Bag…) : toujours la prochaine séance non terminée
    if (!wanted || wanted.includes('announcements')) {
      for (const rec of config.recurring.filter((r) => r.permanent && r.campus === campus)) {
        const next = all.find((e) => e.source === 'recurring' && e.recurringId === rec.id && e.end > now);
        if (!next) continue;
        const view = { brownbag: brownbagView }[rec.template];
        await write(`${campus}/${rec.id}`, (t) => view.render({ event: next, T: t, config }), {
          campus,
          type: 'annonce',
          id: next.id,
          start: next.start.toISOString().slice(0, 16)
        });
      }
    }

    // Offres permanentes (Textile lab, Fabrication…)
    if (!wanted || wanted.includes('announcements')) {
      for (const a of (config.announcements || []).filter((a) => a.campus === campus)) {
        const view = { lab: labView }[a.template];
        await write(`${campus}/${a.id}`, (t) => view.render({ announcement: a, T: t, config }), { campus, type: 'annonce', id: a.id });
      }
    }

    // 3. Toutes les slides d'événement à venir, couleur par catégorie (pour les collègues, hors séquences)
    if (wanted && !wanted.includes('events')) continue;
    const upcoming = all.filter(
      (e) => e.source === 'eventbrite' && e.campus === campus && e.end > today && e.start < addDays(today, days)
    );
    for (const e of upcoming) {
      const stamp = `${e.start.toISOString().slice(0, 10)}-${e.start.toISOString().slice(11, 16).replace(':', '')}`;
      const rel = `${campus}/events/${stamp}-${slug(e.title)}-${e.id}`;
      const image = await remoteDataUri(e.image, cacheDir);
      if (e.image && !image) report.add({ code: 'image', event: e });
      await write(rel, (t) => eventView.render({ event: e, image, T: t, config }), {
        event: e,
        campus,
        type: 'evenement',
        id: e.id,
        lang: e.lang,
        start: e.start.toISOString().slice(0, 16)
      });
    }
  }

  index.hash = hash.digest('hex');
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 2));
  const problems = reporting.write(report, outDir, { date: index.date });
  fs.writeFileSync(path.join(outDir, 'index.html'), gallery(index));
  console.log(`[slides] ${index.slides.length} slides, ${problems.length} problème(s) → ${path.relative(process.cwd(), outDir) || outDir}`);
}

// Planche de contrôle : toutes les slides, groupées par dossier (séquence)
function gallery(index) {
  const groups = new Map();
  for (const sl of index.slides) {
    const g = path.dirname(sl.svg);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(sl);
  }
  const sections = [...groups]
    .map(
      ([g, slides]) =>
        `<h2>${esc(g)}</h2><main>${slides
          .map((sl) => `<figure><a href="${esc(sl.svg)}"><img loading="lazy" src="${esc(sl.png || sl.svg)}" alt=""></a><figcaption>${esc(sl.png || sl.svg)}</figcaption></figure>`)
          .join('\n')}</main>`
    )
    .join('\n');
  return `<!doctype html><meta charset="utf-8"><title>Slides makers' lab – ${index.date}</title>
<style>body{font:14px Inter,system-ui,sans-serif;background:#f1f1f1;margin:24px}h1,h2{font-weight:600}h2{margin-top:36px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:24px}
figure{margin:0}img{width:100%;aspect-ratio:16/9;background:#fff;box-shadow:0 1px 4px #0002}figcaption{color:#666;margin-top:6px}</style>
<h1>Slides makers' lab – ${index.date}</h1>${sections}`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
