// Conteneurs de la charte emlyon (v01 10/26, « Langage de forme → Construction des conteneurs », p. 19-22).
//
// Construction, telle que décrite par la charte :
//   1. Une grille de `rows` lignes × `cols` colonnes. Chaque cellule reçoit UNE figure régulière
//      (carré, pentagone, hexagone, heptagone, octogone, ennéagone, décagone… cercle),
//      inscrite dans un carré de côté `size` (la figure est étirée pour toucher les 4 bords).
//      Quand les colonnes (ou les lignes) sont plus serrées que `size`, les figures voisines
//      se chevauchent : ce sont les zones plus foncées des pages 19 et 21.
//   2. « Le carré, emprunté au logo emlyon, doit être présent dans chaque figure » :
//      une cellule de coin reçoit toujours le carré plein.
//   3. Étape 2 (p. 22) : union de toutes les figures ; l'intérieur est entièrement rempli,
//      seules subsistent les encoches du pourtour, entre deux figures voisines.
//
// Le module est autonome (aucune dépendance aux slides) : il sert aussi bien aux gabarits
// qu'à la planche de démonstration (tools/slides/containers-gallery.js) ou à d'autres projets.
//
//   const { buildContainer } = require('./containers');
//   const c = buildContainer({ x: 0, y: 0, width: 1000, height: 500, rows: 2, seed: 'atelier-3d' });
//   c.d               → tracé SVG (un seul contour, prêt pour fill ou clipPath)
//   c.safeArea(40)    → zone de texte : rectangle centré le plus large possible, entièrement à l'intérieur
//   c.figures         → les figures de l'étape 1 (pour illustrer la construction)
//   c.constructionSvg → schéma « étape 1 → étape 2 » façon charte

const polygonClipping = require('polygon-clipping');

// Métamorphose de la charte (p. 16) : du carré au cercle. 0 = cercle.
const METAMORPHOSIS = [4, 5, 6, 7, 8, 9, 10, 0];

// Orientation par défaut, d'après les planches : pointe en haut ou côté plat en haut
const ORIENTATION = { 3: 'point', 4: 'flat', 5: 'point', 6: 'flat', 7: 'point', 8: 'flat', 9: 'point', 10: 'flat', 12: 'flat' };

const CIRCLE_SEGMENTS = 120;

// Générateur pseudo-aléatoire déterministe : même graine → même conteneur
function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// Polygone régulier à n côtés (0 = cercle), étiré pour remplir exactement la boîte (bx, by, s, s)
function figurePolygon(sides, bx, by, sw, sh, orientation) {
  const n = sides === 0 ? CIRCLE_SEGMENTS : sides;
  const start = -Math.PI / 2 + (orientation === 'flat' ? Math.PI / n : 0);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = start + (i * 2 * Math.PI) / n;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ring = pts.map(([px, py]) => [bx + ((px - minX) / (maxX - minX)) * sw, by + ((py - minY) / (maxY - minY)) * sh]);
  ring.push(ring[0]);
  return ring;
}

const rectRing = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y]
];

// Coin du carré → ordre de lecture des cellules (le carré ouvre la métamorphose)
function readingOrder(rows, cols, corner) {
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ row: r, col: c });
  const flipC = /right/.test(corner);
  const flipR = /bottom/.test(corner);
  return cells
    .map(({ row, col }) => ({ row: flipR ? rows - 1 - row : row, col: flipC ? cols - 1 - col : col }))
    .map((cell, i) => ({ ...cell, order: i }));
}

/**
 * Choisit les figures de chaque cellule.
 * figures :
 *   'metamorphosis' (défaut) — progression carré → … → cercle dans l'ordre de lecture depuis le coin du carré
 *   'random'                 — figures tirées au sort (graine), deux voisines jamais identiques
 *   [[4, 5], [8, 0]]         — grille explicite (0 = cercle), lignes × colonnes
 */
function assignFigures({ rows, cols, figures, square, rand, palette }) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  if (Array.isArray(figures)) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid[r][c] = figures[r % figures.length][c % figures[r % figures.length].length];
    return grid;
  }
  const corner = square || 'top-left';
  const order = readingOrder(rows, cols, corner);
  const N = order.length;
  if (figures === 'random') {
    for (const { row, col } of order) {
      let s;
      let guard = 0;
      do {
        s = palette[Math.floor(rand() * palette.length)];
      } while (guard++ < 20 && ((row > 0 && grid[row - 1][col] === s) || (col > 0 && grid[row][col - 1] === s) || (col < cols - 1 && grid[row][col + 1] === s)));
      grid[row][col] = s;
    }
  } else {
    // métamorphose : les N cellules parcourent la séquence du carré au cercle
    const seq = palette;
    for (const { row, col, order: i } of order) {
      const t = N === 1 ? 0 : i / (N - 1);
      grid[row][col] = seq[Math.round(t * (seq.length - 1))];
    }
  }
  if (square !== false) {
    const r = /bottom/.test(corner) ? rows - 1 : 0;
    const c = /right/.test(corner) ? cols - 1 : 0;
    grid[r][c] = 4;
  }
  return grid;
}

/**
 * Construit un conteneur.
 * @param {object} o
 * @param {number} o.x, o.y, o.width, o.height  boîte englobante
 * @param {number} [o.rows=2]       nombre de lignes de figures
 * @param {number} [o.cols]         nombre de colonnes (défaut : le minimum pour couvrir la largeur,
 *                                  augmenté selon `overlap`)
 * @param {number} [o.size]         côté des figures (défaut : déduit de rows / cols)
 * @param {number} [o.overlap=0.15] chevauchement minimal entre figures voisines (0 = elles se touchent)
 * @param {string|Array} [o.figures='metamorphosis']  'metamorphosis' | 'random' | grille explicite
 * @param {string|false} [o.square='top-left']  coin du carré du logo (top-left, top-right, bottom-left, bottom-right)
 * @param {string} [o.orientation='charter']   'charter' (pointe/plat selon la charte) | 'random'
 * @param {number[]} [o.palette]    figures autorisées (défaut : métamorphose 4…10 + cercle)
 * @param {string} [o.seed]         graine du tirage (même graine → même conteneur)
 */
function buildContainer(o) {
  const { x = 0, y = 0, width: W, height: H } = o;
  const rand = rng(o.seed ?? 'emlyon');
  const overlap = o.overlap ?? 0.15;
  let rows = o.rows ?? 2;
  let size = o.size ?? H / rows;
  // colonnes : assez pour que les figures se touchent au moins (pas = taille × (1 - overlap))
  let cols = o.cols ?? Math.max(1, Math.ceil((W - size) / (size * (1 - overlap)) + 1 - 1e-9));
  if (o.cols && !o.size) size = Math.max(H / rows, W / cols);
  if (size > Math.min(W, H)) size = Math.min(W, H);
  const colPitch = cols > 1 ? (W - size) / (cols - 1) : 0;
  const rowPitch = rows > 1 ? (H - size) / (rows - 1) : 0;
  if (colPitch > size + 1e-6 || rowPitch > size + 1e-6) {
    throw new Error(`Conteneur ${W}×${H} : grille ${cols}×${rows} trop lâche (figures de ${size.toFixed(0)} px non jointives)`);
  }

  const palette = o.palette || (o.figures === 'random' ? [5, 6, 7, 8, 9, 10, 0, 0] : METAMORPHOSIS);
  const grid = assignFigures({ rows, cols, figures: o.figures || 'metamorphosis', square: o.square, rand, palette });

  const figures = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sides = grid[r][c];
      const bx = x + c * colPitch;
      const by = y + r * rowPitch;
      const orientation =
        sides === 4 ? 'flat' : o.orientation === 'random' ? (rand() < 0.5 ? 'flat' : 'point') : ORIENTATION[sides] || 'point';
      const ring = sides === 4 ? rectRing(bx, by, size, size) : figurePolygon(sides, bx, by, size, size, orientation);
      figures.push({ row: r, col: c, sides, orientation, x: bx, y: by, size, ring });
    }
  }

  // Étape 2 : union + remplissage du cœur (entre les centres des figures du bord).
  // Coordonnées arrondies au 1/100 px : l'union de polygon-clipping est sensible aux quasi-égalités flottantes.
  const snap = (ring) => ring.map(([px, py]) => [Math.round(px * 100) / 100, Math.round(py * 100) / 100]);
  const half = size / 2;
  const coreW = Math.max(W - size, 0);
  const coreH = Math.max(H - size, size * 0.5);
  const core = rectRing(x + half, y + (H - coreH) / 2, coreW, coreH);
  const union = polygonClipping.union(...figures.map((f) => [snap(f.ring)]), [snap(core)]);
  // on ne garde que les contours extérieurs : l'intérieur est plein
  const rings = union.map((poly) => poly[0]);

  const d = rings.map(ringToPath).join('');
  const container = {
    x,
    y,
    width: W,
    height: H,
    grid: { rows, cols, size, colPitch, rowPitch, figures: grid },
    figures,
    rings,
    d,
    contains: (px, py) => rings.some((ring) => pointInRing(px, py, ring)),
    safeArea: (padding = 0, opts = {}) => safeArea(rings, { x, y, width: W, height: H }, size, padding, opts.minHeight),
    constructionSvg: (opts) => constructionSvg({ x, y, width: W, height: H, figures, d, grid: { rows, cols, size, colPitch, rowPitch } }, opts)
  };
  return container;
}

function ringToPath(ring) {
  const r = (n) => Math.round(n * 100) / 100;
  const pts = ring.slice(0, -1);
  return 'M' + pts.map((p) => `${r(p[0])} ${r(p[1])}`).join('L') + 'Z';
}

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Zone de texte : rectangle centré entièrement dans le conteneur, le plus LARGE possible pour une
// hauteur donnée (défaut : hauteur du cœur, entre les centres des figures du haut et du bas), moins `padding`.
function safeArea(rings, box, size, padding, minHeight) {
  const inside = (px, py) => rings.some((ring) => pointInRing(px, py, ring));
  const fits = (ix, iy) => {
    const x0 = box.x + ix;
    const x1 = box.x + box.width - ix;
    const y0 = box.y + iy;
    const y1 = box.y + box.height - iy;
    if (x1 <= x0 || y1 <= y0) return true;
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const tx = x0 + ((x1 - x0) * i) / n;
      const ty = y0 + ((y1 - y0) * i) / n;
      if (!inside(tx, y0) || !inside(tx, y1) || !inside(x0, ty) || !inside(x1, ty)) return false;
    }
    return true;
  };
  const h = Math.min(box.height, minHeight ?? Math.max(box.height - size, box.height * 0.5));
  const iy = (box.height - h) / 2;
  let lo = 0;
  let hi = box.width / 2;
  for (let it = 0; it < 20; it++) {
    const mid = (lo + hi) / 2;
    if (fits(mid, iy)) hi = mid;
    else lo = mid;
  }
  const ix = hi + padding;
  const iyp = iy + padding;
  return {
    x: box.x + ix,
    y: box.y + iyp,
    width: Math.max(0, box.width - 2 * ix),
    height: Math.max(0, box.height - 2 * iyp)
  };
}

// Schéma pédagogique comme dans la charte : grille, figures translucides (étape 1), contour final (étape 2)
function constructionSvg(c, { fill = '#C3BCDE', grid = '#00E5FF', step = 'both' } = {}) {
  const r = (n) => Math.round(n * 100) / 100;
  let s = '';
  if (step !== 2) {
    s += `<g opacity="0.75">`;
    for (const f of c.figures) s += `<path d="${ringToPath(f.ring)}" fill="${fill}" fill-opacity="0.75" style="mix-blend-mode:multiply"/>`;
    s += `</g>`;
  }
  if (step !== 1) s += `<path d="${c.d}" fill="${step === 2 ? fill : 'none'}" stroke="${step === 2 ? 'none' : '#E2001A'}" stroke-width="3"/>`;
  // grille : bord des figures (traits fins) et pas des colonnes / lignes (cyan)
  const { rows, cols, size, colPitch, rowPitch } = c.grid;
  for (let i = 0; i < cols; i++) {
    const gx = c.x + i * colPitch;
    s += `<line x1="${r(gx)}" y1="${c.y}" x2="${r(gx)}" y2="${c.y + c.height}" stroke="${grid}" stroke-width="1.5"/>`;
    s += `<line x1="${r(gx + size)}" y1="${c.y}" x2="${r(gx + size)}" y2="${c.y + c.height}" stroke="${grid}" stroke-width="1.5"/>`;
  }
  for (let j = 0; j < rows; j++) {
    const gy = c.y + j * rowPitch;
    s += `<line x1="${c.x}" y1="${r(gy)}" x2="${c.x + c.width}" y2="${r(gy)}" stroke="${grid}" stroke-width="1.5"/>`;
    s += `<line x1="${c.x}" y1="${r(gy + size)}" x2="${c.x + c.width}" y2="${r(gy + size)}" stroke="${grid}" stroke-width="1.5"/>`;
  }
  s += `<rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" fill="none" stroke="#999" stroke-width="1"/>`;
  return s;
}

// Hexagone régulier pointe en haut (cadre du QR code des visuels de la comm)
function hexagon(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    pts.push(`${Math.round((cx + Math.cos(a) * r) * 100) / 100} ${Math.round((cy + Math.sin(a) * r) * 100) / 100}`);
  }
  return 'M' + pts.join('L') + 'Z';
}

module.exports = { buildContainer, hexagon, METAMORPHOSIS };
