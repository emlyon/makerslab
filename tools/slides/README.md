# Slides d'affichage dynamique du makers' lab

Génère, à partir des événements Eventbrite (`data/events.json`) et des événements récurrents
(Brown Bag Meeting), des slides 1920×1080 à la charte emlyon (v01 10/26) :

- **SVG autonomes** : texte converti en tracés, images et QR codes embarqués en base64 ;
- **PNG** (rendu par resvg, sans dépendre des polices installées) ;
- en option, **SVG éditables** (`--editable`) : vrai texte, polices déclarées, à retoucher dans Illustrator, Inkscape ou Figma.

## Utilisation

```bash
npm run fetch:events          # récupère data/events.json (identifiants Eventbrite dans .env)
npm run slides                # génère build/slides/ pour la semaine en cours
npm run slides -- --date=2026-12-07 --campus=lyon --editable --out=/chemin/vers/OneDrive/…
```

Options : `--events=` fichier d'événements, `--out=` dossier de sortie, `--date=AAAA-MM-JJ` (jour de référence),
`--campus=lyon,paris`, `--views=today,week,next-week,ai-workshops,announcements,events`, `--days=14` (horizon des slides par événement),
`--no-png`, `--editable`.

Ouvrir `build/slides/index.html` pour voir toutes les slides d'un coup d'œil.

## Ce qui est produit

Code couleur : rose = aujourd'hui, bleu = cette semaine, pistache = semaine prochaine, pêche = Brown Bag,
lilas = ateliers permanents, fond neutre du makers' lab (#000063 à 10 %) = vues thématiques.

URLs stables pour NovoDS : chaque séquence a sa couleur (rose, bleu, pistache) et son badge, repris sur ses slides
(« TODAY · 1/2 »). Un emplacement sans événement ne produit pas de fichier : NovoDS ne trouve rien et passe
(réglage `emptySlot: 'summary'` dans config.js pour y copier le sommaire à la place). Une séquence sans événement à venir
n'est pas générée du tout, sommaire compris : les annonces permanentes occupent l'écran
(réglage `emptySummary: 'next'` pour afficher « Pas d'atelier » et le prochain rendez-vous).


| Fichier | Contenu |
|---|---|
| `<campus>/today/summary`, `today/1` … `8` | séquence « Aujourd'hui » : sommaire (heure en grand), puis une slide par événement |
| `<campus>/week/summary`, `week/1` … `8` | « Cette semaine » : agenda en colonnes, puis les événements des jours suivants |
| `<campus>/next-week/summary`, `next-week/1` … `8` | « La semaine prochaine » : liste, puis les événements |
| `<campus>/textile-lab`, `fab-lab` | ateliers permanents (gabarit « lab », lilas) : photo, machines FR/EN, QR d'inscription ; à compléter dans `announcements` de config.js |
| `<campus>/ai-workshops` | exemple de vue thématique (sommaire seul) |
| `<campus>/brown-bag` | annonce permanente : toujours la prochaine séance ; bascule sur la suivante dès que la précédente est terminée |
| `<campus>/events/…` | toutes les slides d'événement à venir (couleur par catégorie), pour les collègues |
| `index.json`, `index.html` | liste et planche de contrôle |

Une vue sans événement ne produit pas de slide.

## Personnaliser

Tout est dans [`config.js`](config.js) :

- **vues multiples** (`views`) : plage (`today`, `week`, `next-week`, `upcoming`), filtre, couleur, titre FR/EN ;
- **catégories** (`categories`) : mots-clés → étiquette et couleur pastel ;
- **événements récurrents** (`recurring`) : règle « n-ième jour de semaine du mois », textes ;
- **exclusions** (`exclude`), couleurs de la charte, logo de signature (10 ans).

Les gabarits sont dans `views/` (`list.js`, `event.js`, `brownbag.js`). Briques réutilisables dans `lib/` :
moteur de texte (`text.js` : mesure réelle, retour à la ligne équilibré, réduction automatique, chiffres alignés),
conteneurs de la charte (`shapes.js`), QR code en hexagone et logos (`layout.js`).

## Polices

Voir [`fonts/README.md`](fonts/README.md) : Playfair Display (titres) et Inter (texte), toutes deux sous licence OFL.
Déposer GT Super Display dans `fonts/gt-super/` (non versionné) pour l'utiliser à la place de Playfair.

## Conteneurs (charte p. 19-22)

`lib/containers.js` construit les formes de la charte, indépendamment des slides :

1. une grille `rows × cols` ; chaque cellule reçoit une figure régulière (carré → pentagone → … → cercle),
   inscrite dans un carré de côté `size` ; les colonnes sont resserrées pour que les figures se chevauchent ;
2. le carré du logo emlyon occupe toujours un coin (`square`) ;
3. l'union des figures (bibliothèque `polygon-clipping`) donne un contour unique, intérieur plein.

```js
const { buildContainer } = require('./lib/containers');
const c = buildContainer({ x: 0, y: 0, width: 1000, height: 600, rows: 3, figures: 'random', seed: 'forum' });
c.d;              // tracé SVG (fill ou clipPath)
c.safeArea(30);   // rectangle de texte entièrement dans la forme
c.constructionSvg({ step: 1 }); // schéma de construction
```

Options : `figures` (`'metamorphosis'`, `'random'` ou grille explicite `[[4,5],[8,0]]`, 0 = cercle),
`overlap` (0.15 par défaut), `square` (coin ou `false`), `orientation` (`'charter'` ou `'random'`), `seed`.

- `npm run conteneurs` : planche de démonstration dans `build/conteneurs/index.html` (constructions de la charte + variantes, SVG téléchargeables) ;
- `npm run conteneurs -- --width=1200 --height=800 --rows=3 --seed=10ans --color=#E2001A --out=forme.svg` : un conteneur seul, à ouvrir dans Illustrator.

## Problèmes signalés

Chaque génération écrit `report.md` / `report.json` : événements en double (fusionnés en une slide, on garde le premier créé),
caractères que la police ne contient pas (emojis, retirés de la slide), titres trop longs coupés avec « … »,
images indisponibles, lieu sans Lyon ni Paris.

Dans le workflow quotidien (`Pages Data Refresh`), `tools/slides/notify.js` tient à jour une issue
« Affichage dynamique : problèmes à corriger dans Eventbrite » : créée au premier problème, commentée quand il en apparaît
de nouveaux, fermée automatiquement quand tout est corrigé. L'application GitHub de Slack relaie les issues ;
pour voir aussi les commentaires : `/github subscribe emlyon/makerslab comments` dans le canal.

## Quand les slides sont-elles mises à jour ?

Le workflow `Pages Data Refresh` tourne toutes les 3 heures (à h17 UTC). GitHub ne garantit pas l'heure des tâches
planifiées : elles partent souvent avec plusieurs heures de retard, d'où plusieurs créneaux par jour. Les slides sont
calculées pour la date et l'heure de Paris au moment de l'exécution ; `index.json` contient une empreinte de leur
contenu et le site n'est redéployé que si elle change (ou si les données du site changent). En pratique :
une mise à jour peu après minuit pour la nouvelle journée, et dès qu'un événement est ajouté ou modifié dans Eventbrite.
Un événement du jour garde sa slide jusqu'au soir ; le Brown Bag passe à la séance suivante dès la fin de la précédente.
