#!/usr/bin/env node
// Les slides générées diffèrent-elles de celles en ligne ? (comparaison des empreintes de index.json)
// Écrit changed=true|false dans $GITHUB_OUTPUT. En cas de doute (site injoignable…), on considère que oui.
//   node tools/slides/changed.js <dossier des slides>
const fs = require('fs');
const path = require('path');

async function main() {
  const dir = path.resolve(process.argv[2] || 'build/slides');
  const local = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).hash;
  const cname = path.resolve(__dirname, '../../CNAME');
  const domain = fs.existsSync(cname) ? fs.readFileSync(cname, 'utf8').trim() : '';
  let live = null;
  if (domain) {
    try {
      const res = await fetch(`https://${domain}/slides/index.json`, { cache: 'no-store' });
      if (res.ok) live = (await res.json()).hash || null;
    } catch (e) {
      console.log(`[slides] slides en ligne illisibles (${e.message})`);
    }
  }
  const changed = !local || local !== live;
  console.log(`[slides] empreinte ${local?.slice(0, 12)} / en ligne ${live ? live.slice(0, 12) : 'aucune'} → ${changed ? 'à publier' : 'inchangées'}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}

main().catch((e) => {
  console.error(e);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'changed=true\n');
});
