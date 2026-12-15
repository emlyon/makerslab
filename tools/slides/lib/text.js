// Moteur typographique : mesure réelle des glyphes (opentype.js), retour à la ligne équilibré,
// réduction automatique de la taille, puis sortie en tracés vectoriels (SVG autonome)
// ou en <text> (SVG éditable dans Illustrator / Inkscape / Figma).
const fs = require('fs');
const opentype = require('opentype.js');
const { esc } = require('./svg');

function loadFont(candidates, name) {
  const file = candidates.find((f) => fs.existsSync(f));
  if (!file) {
    throw new Error(
      `Police « ${name} » introuvable. Lancez « npm run slides:fonts ». Cherché : ${candidates.join(', ')}`
    );
  }
  const buf = fs.readFileSync(file);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  font.__file = file;
  return font;
}

function loadFonts(config) {
  const fonts = {};
  for (const [key, list] of Object.entries(config.fonts)) fonts[key] = loadFont(list, key);
  return fonts;
}

// Familles et graisses déclarées en mode « texte éditable »
const TEXT_STYLE = {
  display: { family: 'display', weight: 400, style: 'normal' },
  displayItalic: { family: 'display', weight: 400, style: 'italic' },
  sans: { family: 'sans', weight: 400, style: 'normal' },
  sansItalic: { family: 'sans', weight: 400, style: 'italic' },
  sansSemiBold: { family: 'sans', weight: 600, style: 'normal' },
  sansBold: { family: 'sans', weight: 700, style: 'normal' }
};

const BOLD_OF = { sans: 'sansBold', sansSemiBold: 'sansBold', display: 'display', sansItalic: 'sansBold' };

function createTypesetter(fonts, { mode = 'paths', families = {}, onWarning = null } = {}) {
  const warn = (w) => onWarning && onWarning(w);
  const metrics = (key) => {
    const f = fonts[key];
    const upm = f.unitsPerEm;
    const os2 = f.tables.os2 || {};
    return {
      cap: (os2.sCapHeight || f.ascender * 0.7) / upm,
      asc: f.ascender / upm,
      desc: -f.descender / upm
    };
  };

  // Retire les caractères absents de la police (emojis…) et soigne la typo.
  function clean(text, key) {
    const f = fonts[key];
    return String(text)
      .replace(/'/g, '’')
      .replace(/\s+-\s+/g, ' – ')
      .replace(/ /g, ' ')
      .replace(/[​-‍️]/g, '')
      .split(/(?:)/u)
      .filter((ch) => ch === '\n' || ch === ' ' || f.charToGlyphIndex(ch) > 0)
      .join('')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }

  // Caractères que la police ne sait pas dessiner (emojis…) : ils seront retirés à l'affichage
  function missing(text, key) {
    const f = fonts[key];
    const chars = String(text)
      .replace(/[\u200B-\u200D\uFE0F]/g, '')
      .split(/(?:)/u)
      .filter((ch) => !/\s/.test(ch) && f.charToGlyphIndex(ch) === 0 && f.charToGlyphIndex(ch.replace(/'/g, '’')) === 0);
    return [...new Set(chars)];
  }

  // Chiffres alignés (lnum) : Playfair a des chiffres elzéviriens par défaut, peu lisibles pour les horaires.
  const lnum = {};
  for (const [key, f] of Object.entries(fonts)) {
    lnum[key] = new Map();
    try {
      for (const s of f.substitution.getSingle('lnum', 'latn', 'dflt') || []) lnum[key].set(s.sub, s.by);
    } catch (_) {
      /* police sans GSUB lnum */
    }
  }

  // Placement des glyphes d'un mot : ligatures, chiffres alignés, crénage, interlettrage.
  const layoutCache = new Map();
  function layout(str, key) {
    const ck = key + '\u0000' + str;
    if (layoutCache.has(ck)) return layoutCache.get(ck);
    const f = fonts[key];
    const glyphs = f.stringToGlyphs(str, { features: { liga: true } }).map((g) => {
      const by = lnum[key].get(g.index);
      return by != null ? f.glyphs.get(by) : g;
    });
    const out = [];
    let x = 0;
    glyphs.forEach((g, i) => {
      if (i) x += f.getKerningValue(glyphs[i - 1], g);
      out.push({ g, x, i });
      x += g.advanceWidth || 0;
    });
    const res = { glyphs: out, units: x, n: glyphs.length, upm: f.unitsPerEm };
    layoutCache.set(ck, res);
    return res;
  }

  function width(str, key, size, ls = 0) {
    if (!str) return 0;
    const l = layout(str, key);
    return (l.units / l.upm) * size + Math.max(0, l.n - 1) * ls * size;
  }

  function wordPath(str, key, x, y, size, ls) {
    const l = layout(str, key);
    const scale = size / l.upm;
    let d = '';
    for (const { g, x: gx, i } of l.glyphs) d += g.getPath(x + gx * scale + i * ls * size, y, size).toPathData(1);
    return d;
  }

  // "Texte **gras** normal" → mots portant chacun leur police
  function tokenize(text, baseKey, boldKey, upper) {
    const tokens = [];
    const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
    let prevEndsSpace = true;
    for (const part of parts) {
      if (!part) continue;
      const bold = /^\*\*.*\*\*$/.test(part);
      const key = bold ? boldKey : baseKey;
      let t = clean(bold ? part.slice(2, -2) : part, key);
      if (upper) t = t.toLocaleUpperCase('fr');
      // conserver les espaces de bord pour savoir si le mot est collé au précédent
      const leadingSpace = /^\s/.test(part) || prevEndsSpace;
      prevEndsSpace = /\s$/.test(part);
      t.split(/(\n)/).forEach((seg, i) => {
        if (seg === '\n') return tokens.push({ br: true });
        seg.split(' ').forEach((w, j) => {
          if (!w) return;
          const glued = tokens.length && !tokens[tokens.length - 1].br && j === 0 && i === 0 && !leadingSpace;
          tokens.push({ word: w, key, glued });
        });
      });
    }
    return tokens;
  }

  function wrap(tokens, size, ls, maxWidth) {
    const lines = [];
    let line = [];
    let lineW = 0;
    for (const t of tokens) {
      if (t.br) {
        lines.push(line);
        line = [];
        lineW = 0;
        continue;
      }
      const w = width(t.word, t.key, size, ls);
      const space = line.length && !t.glued ? width(' ', t.key, size, ls) + ls * size : 0;
      if (line.length && lineW + space + w > maxWidth && !t.glued) {
        lines.push(line);
        line = [t];
        lineW = w;
      } else {
        line.push(t);
        lineW += space + w;
      }
    }
    if (line.length) lines.push(line);
    return lines;
  }

  const lineWidth = (line, size, ls) =>
    line.reduce(
      (acc, t, i) => acc + (i && !t.glued ? width(' ', t.key, size, ls) + ls * size : 0) + width(t.word, t.key, size, ls),
      0
    );

  // Même nombre de lignes, mais largeur minimale : évite une ligne finale orpheline.
  function balance(tokens, size, ls, maxWidth, count) {
    if (count < 2 || tokens.some((t) => t.br)) return wrap(tokens, size, ls, maxWidth);
    let lo = maxWidth * 0.4;
    let hi = maxWidth;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (wrap(tokens, size, ls, mid).length > count) lo = mid;
      else hi = mid;
    }
    return wrap(tokens, size, ls, hi);
  }

  /**
   * Bloc de texte dans une boîte.
   * opts: text, font, boldFont, size, minSize, x, y, maxWidth, maxHeight, maxLines,
   *       lineHeight (multiple de la taille), letterSpacing (em), uppercase,
   *       align left|center|right, valign top|middle|bottom, fill, balance, opacity, blend
   */
  function block(opts) {
    const key = opts.font || 'sans';
    const boldKey = opts.boldFont || BOLD_OF[key] || key;
    const ls = opts.letterSpacing || 0;
    const lh = opts.lineHeight || 1.15;
    const maxLines = opts.maxLines || 99;
    const maxW = opts.maxWidth || 1e6;
    const maxH = opts.maxHeight || 1e6;
    const tokens = tokenize(opts.text || '', key, boldKey, opts.uppercase);
    if (!tokens.length) return { svg: '', width: 0, height: 0, lines: 0, size: opts.size };
    const m = metrics(key);

    let size = opts.size;
    const minSize = opts.minSize || size;
    let lines;
    let fits = false;
    while (true) {
      lines = wrap(tokens, size, ls, maxW);
      const h = m.cap * size + (lines.length - 1) * lh * size;
      const tooWide = lines.some((l) => lineWidth(l, size, ls) > maxW + 0.5);
      if (lines.length <= maxLines && h <= maxH && !tooWide) {
        fits = true;
        break;
      }
      if (size <= minSize) break;
      size = Math.max(minSize, size * 0.95);
    }
    if (opts.balance !== false && fits) lines = balance(tokens, size, ls, maxW, lines.length);
    if (!fits && opts.id) warn({ code: 'texte-tronque', field: opts.id, text: String(opts.text) });
    if (!fits && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      const last = lines[maxLines - 1];
      last[last.length - 1] = { ...last[last.length - 1], word: last[last.length - 1].word + '…' };
      while (last.length > 1 && lineWidth(last, size, ls) > maxW) {
        last.pop();
        last[last.length - 1] = { ...last[last.length - 1], word: last[last.length - 1].word.replace(/[,.;:]?$/, '…') };
      }
    }

    const widths = lines.map((l) => lineWidth(l, size, ls));
    const height = m.cap * size + (lines.length - 1) * lh * size;
    let top = opts.y;
    if (opts.valign === 'middle') top = opts.y + (maxH - height) / 2;
    if (opts.valign === 'bottom') top = opts.y + maxH - height;

    const align = opts.align || 'left';
    const placed = lines.map((line, i) => {
      const w = widths[i];
      let x = opts.x;
      if (align === 'center') x = opts.x + (maxW - w) / 2;
      if (align === 'right') x = opts.x + maxW - w;
      return { line, x, y: top + m.cap * size + i * lh * size };
    });

    const svg = mode === 'text' ? renderText(placed, size, ls, opts) : renderPaths(placed, size, ls, opts);
    return {
      svg,
      size,
      lines: lines.length,
      width: Math.max(...widths),
      height,
      top,
      bottom: top + height,
      lastBaseline: placed[placed.length - 1].y
    };
  }

  function attrs(opts) {
    let a = ` fill="${opts.fill || '#000'}"`;
    if (opts.opacity != null) a += ` opacity="${opts.opacity}"`;
    if (opts.blend) a += ` style="mix-blend-mode:${opts.blend}"`;
    if (opts.id) a += ` id="${opts.id}"`;
    return a;
  }

  function renderPaths(placed, size, ls, opts) {
    let d = '';
    for (const { line, x, y } of placed) {
      let cx = x;
      line.forEach((t, i) => {
        if (i && !t.glued) cx += width(' ', t.key, size, ls) + ls * size;
        d += wordPath(t.word, t.key, cx, y, size, ls);
        cx += width(t.word, t.key, size, ls);
      });
    }
    const label = esc(placed.map((p) => p.line.map((t) => t.word).join(' ')).join(' '));
    return `<path${attrs(opts)} d="${d}"><title>${label}</title></path>`;
  }

  function renderText(placed, size, ls, opts) {
    const baseKey = placed[0].line[0].key;
    const st = TEXT_STYLE[baseKey];
    const fam = families[st.family] || 'serif';
    let out = `<text${attrs(opts)} font-family="${esc(fam)}" font-size="${round(size)}" font-weight="${st.weight}" font-style="${st.style}"${
      ls ? ` letter-spacing="${round(ls * size)}"` : ''
    } xml:space="preserve">`;
    for (const { line, x, y } of placed) {
      out += `<tspan x="${round(x)}" y="${round(y)}">`;
      line.forEach((t, i) => {
        const sp = i && !t.glued ? ' ' : '';
        if (t.key !== baseKey) {
          const s = TEXT_STYLE[t.key];
          out += `${sp}<tspan font-weight="${s.weight}" font-style="${s.style}">${esc(t.word)}</tspan>`;
        } else out += sp + esc(t.word);
      });
      out += '</tspan>';
    }
    return out + '</text>';
  }

  return { block, width: (s, k, size, ls) => width(clean(s, k), k, size, ls || 0), metrics, clean, missing };
}

const round = (n) => Math.round(n * 10) / 10;

module.exports = { loadFonts, createTypesetter };
