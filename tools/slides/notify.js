#!/usr/bin/env node
// Tient à jour une issue GitHub « Affichage dynamique : problèmes à corriger » à partir de report.json.
// L'application GitHub de Slack publie les issues du dépôt : l'équipe est prévenue sans secret supplémentaire.
//   - problèmes et pas d'issue ouverte  → crée l'issue (notification Slack) ;
//   - nouveaux problèmes                → met l'issue à jour et commente la liste des nouveautés ;
//   - plus aucun problème               → commente et ferme l'issue.
// Usage (GitHub Actions) : node tools/slides/notify.js <dossier des slides>
// Variables : GITHUB_TOKEN (permission issues: write), GITHUB_REPOSITORY, GITHUB_SERVER_URL, GITHUB_RUN_ID.
const fs = require('fs');
const path = require('path');

const TITLE = 'Affichage dynamique : problèmes à corriger dans Eventbrite';
const MARKER = '<!-- slides-report -->';

async function gh(method, route, body) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    body: body && JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${route} : HTTP ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function main() {
  const dir = path.resolve(process.argv[2] || 'build/slides');
  const { problems } = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));
  const md = fs.readFileSync(path.join(dir, 'report.md'), 'utf8');
  const run = process.env.GITHUB_RUN_ID
    ? `\n_Dernière vérification : [exécution ${process.env.GITHUB_RUN_ID}](${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID})._\n`
    : '';

  const open = await gh('GET', '/issues?state=open&per_page=100');
  const issue = open.find((i) => !i.pull_request && (i.body || '').includes(MARKER));
  const keys = problems.map((p) => p.key);
  const known = issue ? [...(issue.body || '').matchAll(/<!-- key:(.+?) -->/g)].map((m) => m[1]) : [];
  const body = `${md}${run}\n${keys.map((k) => `<!-- key:${k} -->`).join('\n')}\n`;

  if (!problems.length) {
    if (issue) {
      await gh('POST', `/issues/${issue.number}/comments`, { body: 'Plus aucun problème détecté : issue fermée automatiquement.' });
      await gh('PATCH', `/issues/${issue.number}`, { state: 'closed', state_reason: 'completed' });
      console.log(`[notify] issue #${issue.number} fermée`);
    } else console.log('[notify] aucun problème');
    return;
  }
  if (!issue) {
    const created = await gh('POST', '/issues', { title: TITLE, body });
    console.log(`[notify] issue #${created.number} créée`);
    return;
  }
  const fresh = problems.filter((p) => !known.includes(p.key));
  await gh('PATCH', `/issues/${issue.number}`, { body });
  if (fresh.length) {
    await gh('POST', `/issues/${issue.number}/comments`, {
      body: `${fresh.length} nouveau(x) problème(s) :\n${fresh.map((p) => `- ${p.message}`).join('\n')}`
    });
  }
  console.log(`[notify] issue #${issue.number} mise à jour (${fresh.length} nouveau(x))`);
}

main().catch((e) => {
  // Le signalement ne doit jamais bloquer la publication du site
  console.error(`::warning::Signalement des problèmes impossible : ${e.message}`);
});
