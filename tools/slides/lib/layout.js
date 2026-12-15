// Éléments communs des slides : logos, QR code en hexagone, fond.
const path = require('path');
const { inlineSvg, qr, round } = require('./svg');
const { hexagon } = require('./containers');

const LOGOS = path.join(__dirname, '..', 'assets', 'logos');

// Carré emlyon collé en haut à gauche (comme sur les visuels de la comm)
function emlyonLogo(size = 170, x = 0, y = 0) {
  return inlineSvg(path.join(LOGOS, 'emlyon.svg'), { x, y, width: size, height: size, id: 'logo-emlyon' });
}

function signatureLogo(config, { x, y, height }) {
  return inlineSvg(path.join(LOGOS, config.signatureLogo), { x, y, height, id: 'logo-makerslab' });
}

// QR code dans un hexagone blanc, décalé sur un hexagone rouge (visuels « nouvelle charte »)
function qrHexagon(url, { cx, cy, r, colors, caption, T, captionColor }) {
  const side = r * 1.02; // côté du QR inscrit dans l'hexagone
  let s = `<g id="qr">`;
  s += `<path fill="${colors.red}" d="${hexagon(cx + r * 0.16, cy - r * 0.1, r)}"/>`;
  s += `<path fill="#fff" d="${hexagon(cx, cy, r)}"/>`;
  s += qr(url, { x: round(cx - side / 2), y: round(cy - side / 2), size: side, background: null, color: '#000' });
  if (caption) {
    s += T.block({
      text: caption,
      font: 'sansSemiBold',
      size: Math.max(20, r * 0.17),
      x: cx - r * 1.4,
      y: cy + r + r * 0.14,
      maxWidth: r * 2.8,
      align: 'center',
      fill: captionColor || colors.red
    }).svg;
  }
  return s + '</g>';
}

// Badge de séquence (« AUJOURD'HUI · 2/3 ») : même place et même forme sur toutes les slides d'une séquence
function badge(T, config, { text, x = 240, y = 52, size = 34 }) {
  const C = config.colors;
  const pad = size * 0.75;
  const label = T.block({ text, font: 'sansSemiBold', size, uppercase: true, letterSpacing: 0.08, x: x + pad, y: y + pad, maxWidth: 760, maxLines: 1, fill: '#fff' });
  const w = label.width + pad * 2;
  const h = label.height + pad * 2;
  return `<g id="badge"><rect x="${x}" y="${y}" width="${round(w)}" height="${round(h)}" fill="${C.red}"/>${label.svg}</g>`;
}

function background(config, fill) {
  return `<rect id="fond" width="${config.width}" height="${config.height}" fill="${fill}"/>`;
}

module.exports = { emlyonLogo, signatureLogo, qrHexagon, background, badge };
