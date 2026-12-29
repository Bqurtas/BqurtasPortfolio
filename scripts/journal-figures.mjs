/* The drawings of the journal's articles: fine lines, like the plates of an old handbook. A drawing
   carries no words, only numbers, and the list under it says what they mean in the reader's language;
   so one drawing serves seven languages. The page's own ink draws them (currentColor) and its paper
   fills them (.f-paper, .f-n in css/polish.css); real colours stand only where a colour is the subject.
   The site's security policy allows no style attributes: everything here is a presentation attribute. */
import { GLYPHS } from './journal-glyphs.mjs';

const EASTERN = '٠١٢٣٤٥٦٧٨٩';
const digits = (value, rtl) => (rtl ? String(value).replace(/\d/g, (digit) => EASTERN[digit]) : String(value));
const f = (value) => String(Math.round(value * 10) / 10);

/* ---- strokes and shapes ---- */
const path = (d, extra = '') => `<path d="${d}"${extra}/>`;
const lines = (list, extra) => path(list.map(([a, b, c, d]) => (Math.abs(b - d) < .05 ? `M${f(a)} ${f(b)}H${f(c)}` : Math.abs(a - c) < .05 ? `M${f(a)} ${f(b)}V${f(d)}` : `M${f(a)} ${f(b)}L${f(c)} ${f(d)}`)).join(''), extra);
const line = (a, b, c, d, extra) => lines([[a, b, c, d]], extra);
const shape = (points, extra, open) => path(`M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}${open ? '' : 'Z'}`, extra);
const rect = (x, y, w, h, extra = '', r = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${r ? ` rx="${r}"` : ''}${extra}/>`;
const circle = (x, y, r, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"${extra}/>`;
const group = (extra, ...inner) => `<g${extra}>${inner.flat().join('')}</g>`;
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const round = (x, y, r, from = 0, to = 360, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (from + (to - from) * i / n) * Math.PI / 180;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
});
const HAIR = ' stroke-width=".55"', THIN = ' stroke-width=".8"', BOLD = ' stroke-width="2"';
const DASH = ' stroke-dasharray="5 4"', DOTS = ' stroke-dasharray=".1 3.6"';
const INK = ' fill="currentColor" stroke="none"', PAPER = ' class="f-paper"';

/* Straight strokes over a shape, as an engraver shades. */
const hatch = (points, angle, gap, shift = 0) => {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), out = [];
  const turned = points.map(([x, y]) => [x * c + y * s, y * c - x * s]), heights = turned.map(([, y]) => y);
  for (let y = Math.ceil((Math.min(...heights) - shift) / gap) * gap + shift; y < Math.max(...heights); y += gap) {
    const cuts = [];
    turned.forEach(([x1, y1], i) => {
      const [x2, y2] = turned[(i + 1) % turned.length];
      if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
    });
    cuts.sort((m, n) => m - n);
    for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > .8) out.push([cuts[i] * c - y * s, cuts[i] * s + y * c, cuts[i + 1] * c - y * s, cuts[i + 1] * s + y * c]);
  }
  return out;
};
const shade = (points, angle, gap, extra = HAIR, shift) => lines(hatch(points, angle, gap, shift), extra);

/* Letters: at = 0 begins at x, .5 is centred on it, 1 ends there. */
const letter = (name, x, base, size, extra = INK, at = .5, part = 'd') => {
  const glyph = GLYPHS[name], k = size / 1000;
  return `<path transform="translate(${f(x - glyph.w * k * at)} ${f(base)}) scale(${+k.toFixed(4)})" d="${glyph[part]}"${extra}/>`;
};
const outline = (size, width = 1) => ` stroke-width="${+(width * 1000 / size).toFixed(1)}"`;
const wide = (name, size) => GLYPHS[name].w * size / 1000;

/* A smooth line through its points. */
const smooth = (points) => points.reduce((d, [x, y], i) => {
  if (!i) return `M${f(x)} ${f(y)}`;
  const p0 = points[i - 2] || points[i - 1], p1 = points[i - 1], p3 = points[i + 1] || [x, y];
  return `${d}C${f(p1[0] + (x - p0[0]) / 6)} ${f(p1[1] + (y - p0[1]) / 6)} ${f(x - (p3[0] - p1[0]) / 6)} ${f(y - (p3[1] - p1[1]) / 6)} ${f(x)} ${f(y)}`;
}, '');

/* A landscape that several drawings share: hills under an open sky, inside a frame. */
const ridge = (x, y, w, h, heights) => heights.map((value, i) => [x + w * i / (heights.length - 1), y + h * (1 - value)]);
const FAR = [.34, .4, .47, .43, .52, .63, .56, .49, .55, .5, .42, .46, .4, .36];
const NEAR = [.2, .24, .3, .27, .22, .19, .23, .29, .33, .3, .25, .22, .24, .2];
const hills = (x, y, w, h, gap = 4.5) => {
  const far = ridge(x, y, w, h, FAR), near = ridge(x, y, w, h, NEAR);
  return [
    shade([...far, ...[...near].reverse()], 62, gap, HAIR), shape(far, THIN, true),
    shade([...near, [x + w, y + h], [x, y + h]], -28, gap * .8, HAIR), shape(near, '', true)
  ].join('');
};
/* A standing person, from the front, h high with the feet on y. */
const person = (x, y, h, extra = '', filled = true) => {
  const k = h / 100, at = (px, py) => `${f(x + px * k)} ${f(y - (100 - py) * k)}`;
  const body = `M${at(-3.4, 19)}C${at(-8, 21)} ${at(-13, 22)} ${at(-14.5, 28)}L${at(-16, 58)}L${at(-11.5, 59)}L${at(-10.4, 38)}L${at(-9.4, 100)}H${f(x - 1.4 * k)}L${at(0, 62)}L${at(1.4, 100)}H${f(x + 9.4 * k)}L${at(10.4, 38)}L${at(11.5, 59)}L${at(16, 58)}L${at(14.5, 28)}C${at(13, 22)} ${at(8, 21)} ${at(3.4, 19)}Z`;
  const head = `<ellipse cx="${f(x)}" cy="${f(y - 90 * k)}" rx="${f(6 * k)}" ry="${f(7.8 * k)}"${extra}${filled ? PAPER : ''}/>`;
  return path(body, extra + (filled ? PAPER : '')) + head
    + (filled ? lines([[x, y - 78 * k, x, y - 40 * k], [x - 4 * k, y - 79 * k, x, y - 64 * k], [x + 4 * k, y - 79 * k, x, y - 64 * k]], HAIR) : '');
};
const eye = (x, y, w) => {
  const h = w * .46;
  return path(`M${f(x - w / 2)} ${f(y)}Q${f(x)} ${f(y - h * 1.25)} ${f(x + w / 2)} ${f(y)}Q${f(x)} ${f(y + h * 1.25)} ${f(x - w / 2)} ${f(y)}Z`, PAPER)
    + circle(x, y, w * .2) + circle(x, y, w * .085, INK)
    + lines(Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return [x + w * .11 * Math.cos(a), y + w * .11 * Math.sin(a), x + w * .185 * Math.cos(a), y + w * .185 * Math.sin(a)]; }), HAIR);
};

/* ---- the drawings: each gets { rtl, tag, side } and gives [height, markup] ---- */
const LOCUS = [[.1741, .005], [.1733, .0048], [.1714, .0051], [.1689, .0069], [.1644, .0109], [.1566, .0177], [.144, .0297], [.1241, .0578], [.1096, .0868], [.0913, .1327], [.0687, .2007], [.0454, .295], [.0235, .4127], [.0082, .5384], [.0039, .6548], [.0139, .7502], [.0389, .812], [.0743, .8338], [.1142, .8262], [.1547, .8059], [.2296, .7543], [.3016, .6923], [.3731, .6245], [.4441, .5547], [.5125, .4866], [.5752, .4242], [.627, .3725], [.6658, .334], [.6915, .3083], [.719, .2809], [.7347, .2653]];
/* What coated offset paper can show, measured from the FOGRA39 profile (relative colorimetric, to D65). */
const FOGRA39 = [[.157, .22], [.171, .186], [.185, .163], [.204, .14], [.448, .231], [.472, .241], [.53, .276], [.609, .327], [.443, .499], [.395, .514], [.34, .525], [.265, .535], [.224, .533], [.19, .392], [.171, .302]];
/* The nearest screen colour of a chromaticity, as light as it can be. */
const screen = (x, y) => {
  const X = x / y, Z = (1 - x - y) / y;
  let rgb = [3.2406 * X - 1.5372 - .4986 * Z, -.9689 * X + 1.8758 + .0415 * Z, .0557 * X - .204 + 1.057 * Z];
  const low = Math.min(0, ...rgb);
  rgb = rgb.map((value) => value - low);
  const high = Math.max(...rgb);
  return '#' + rgb.map((value) => { const v = value / high; return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join('');
};
const within = (points, x, y) => points.reduce((inside, [x1, y1], i) => {
  const [x2, y2] = points[(i + 1) % points.length];
  return (y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1 ? !inside : inside;
}, false);

/* The invented sign of the seven tests: a ring with a gap, and a disc that stands in the gap. */
const arc = (x, y, r, from, to) => {
  const at = (deg) => `${f(x + r * Math.cos(deg * Math.PI / 180))} ${f(y + r * Math.sin(deg * Math.PI / 180))}`;
  return `M${at(from)}A${f(r)} ${f(r)} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
};
const RING = [-22, 292];
const sign = (x, y, r, extra = ' stroke="currentColor"', dot = INK, width = .36) =>
  path(arc(x, y, r, ...RING), `${extra} fill="none" stroke-linecap="butt" stroke-width="${f(r * width)}"`) + circle(x + r * Math.cos(-45 * Math.PI / 180), y + r * Math.sin(-45 * Math.PI / 180), r * .2, dot);

/* Hours of the light in Erbil on the 15th of each month of 2027 (NOAA's equations, UTC+3):
   the golden hour begins, sunrise, it ends; it begins again, sunset, it ends. */
const SUN = [
  [6.95, 7.23, 7.88, 16.57, 17.2, 17.5], [6.6, 6.87, 7.47, 17.15, 17.75, 18.02], [6, 6.27, 6.82, 17.62, 18.18, 18.45], [5.25, 5.52, 6.1, 18.05, 18.62, 18.9],
  [4.68, 4.97, 5.58, 18.43, 19.05, 19.33], [4.47, 4.77, 5.4, 18.75, 19.38, 19.68], [4.67, 4.97, 5.58, 18.73, 19.37, 19.67], [5.08, 5.37, 5.95, 18.33, 18.92, 19.18],
  [5.5, 5.77, 6.33, 17.63, 18.2, 18.47], [5.92, 6.17, 6.75, 16.9, 17.48, 17.75], [6.38, 6.67, 7.3, 16.32, 16.93, 17.22], [6.83, 7.12, 7.78, 16.18, 16.83, 17.13]
];

const FIGURES = {
  'kurdish-marks': ({ tag, side }) => {
    const s = 150, base = 186, names = ['ee', 'll', 'rr'], gap = 22;
    const total = names.reduce((sum, name) => sum + wide(name, s), 0) + gap * 2, row = (size, y, draw) => {
      let x = 280 - total * size / s / 2;
      return names.map((name) => { const w = wide(name, size), out = draw(name, x + w / 2, y, size); x += w + gap * size / s; return out; }).join('');
    };
    const top = base - 1.015 * s - 5, low = base + .518 * s + 5, t = 118, b = 400;
    return [446, [
      shade(box(24, top, 512, base - .79 * s - top), 90, 7, HAIR), shade(box(24, base + .27 * s, 512, low - base - .27 * s), 90, 7, HAIR),
      row(s, base, (name, x, y, size) => letter(name, x, y, size, PAPER + outline(size, 5)) + letter(name, x, y, size, outline(size, 1.1) + PAPER) + letter(name, x, y, size, PAPER + ' stroke="none"', .5, 'm') + letter(name, x, y, size, INK, .5, 'm')),
      lines([[24, top, 536, top], [24, low, 536, low]], THIN), line(24, base, 536, base, THIN + DASH),
      tag(side(40), top + 15, 2), tag(side(520), low - 16, 1),
      `<clipPath id="f-marks">${rect(0, b - .84 * t, 560, .84 * t + .33 * t)}</clipPath><clipPath id="f-cut">${rect(0, b - 1.2 * t, 560, .36 * t)}${rect(0, b + .33 * t, 560, .3 * t)}</clipPath>`,
      group(' clip-path="url(#f-cut)"', row(t, b, (name, x, y, size) => letter(name, x, y, size, outline(size, .7) + ` stroke-dasharray="${f(3000 / size)} ${f(2600 / size)}"`) + letter(name, x, y, size, outline(size, .7) + ` stroke-dasharray="${f(3000 / size)} ${f(2600 / size)}"`, .5, 'm'))),
      group(' clip-path="url(#f-marks)"', row(t, b, (name, x, y, size) => letter(name, x, y, size) + letter(name, x, y, size, INK, .5, 'm'))),
      lines([[24, b - .84 * t, 536, b - .84 * t], [24, b + .33 * t, 536, b + .33 * t]], BOLD), tag(side(40), b - .25 * t, 3)
    ].join('')];
  },

  'two-scripts': ({ tag }) => {
    const s = 54, grown = s * 1.2, x0 = 48, one = 106, two = 236, xh = .54 * s;
    const kurdish = (size, base) => letter('naskh', 548, base, size, INK, 1);
    const measure = (x, base, height) => lines([[x, base, x, base - height], [x - 4, base, x + 4, base], [x - 4, base - height, x + 4, base - height]], '');
    return [286, [
      [one, two].map((y) => line(26, y, 552, y, THIN) + line(26, y - xh, 552, y - xh, HAIR + DASH)).join(''),
      letter('latin', x0, one, s, INK, 0), kurdish(s, one), letter('latin', x0, two, s, INK, 0), kurdish(grown, two),
      line(548 - wide('naskh', s) - 12, one - .415 * s, 552, one - .415 * s, HAIR), line(548 - wide('naskh', grown) - 8, two - .415 * grown, 552, two - .415 * grown, HAIR),
      measure(548 - wide('naskh', s) - 12, one, .415 * s), measure(548 - wide('naskh', grown) - 8, two, .415 * grown),
      line(20, one, 26, one, THIN), tag(14, one + 3, 1), tag(14, one - xh - 10, 2), line(548 - wide('naskh', grown) - 8, two + 6, 548 - wide('naskh', grown) - 8, two + 16, THIN), tag(548 - wide('naskh', grown) - 8, two + 28, 3)
    ].join('')];
  },

  numerals: ({ tag, side, rtl }) => [316, ['a', 'p', 'l'].map((set, row) => {
    const base = 86 + row * 100;
    return line(24, base + 22, 536, base + 22, row < 2 ? HAIR : ' stroke="none"') + line(side(100), base, side(536), base, HAIR + DASH) + tag(side(44), base - 34, row + 1)
      + [4, 5, 6].map((digit, i) => letter(set + digit, side(190 + i * 134), base, 104)).join('');
  }).join('')],

  gamut: ({ tag }) => {
    const k = 440, at = ([x, y]) => [46 + x * k, 384 - y * k], cells = [], step = .034;
    const edge = [...LOCUS, ...Array.from({ length: 14 }, (_, i) => [.1741 + (i + 1) * .0374, .005 + (i + 1) * .01736])];
    for (let x = 0; x < .74; x += step) for (let y = 0; y < .84; y += step) {
      const cx = x + step / 2, cy = y + step / 2;
      if (edge.some(([a, b]) => Math.hypot(a - cx, b - cy) < step * 1.6) || within(LOCUS, cx, cy)) cells.push(rect(...at([x, y + step]), step * k + .4, step * k + .4, ` fill="${screen(Math.max(cx, .006), Math.max(cy, .012))}"`));
    }
    const locus = LOCUS.map(at), srgb = [[.64, .33], [.3, .6], [.15, .06]].map(at), print = FOGRA39.map(at), neon = at([.3, .6]);
    const lead = (from, to) => line(...from, ...to, THIN) + circle(...from, 2, INK);
    return [404, [
      `<clipPath id="f-locus">${shape(locus)}</clipPath>`,
      group(' stroke="none" clip-path="url(#f-locus)"', cells), shape(locus, ' stroke-width="1.4"'),
      shape(srgb, ' stroke="#101010" stroke-width="1.6"'), shape(print, ' stroke="#101010" stroke-width="1.3" stroke-dasharray="4 3" fill="#fff" fill-opacity=".34"'),
      circle(...neon, 7, ' fill="#00FF00" stroke="#101010" stroke-width="1.6"'),
      lead(at([.52, .479]), [468, 96]), lead(at([.575, .388]), [468, 176]), lead(at([.5, .32]), [468, 256]), line(neon[0] + 8, neon[1] - 3, 468, 30, THIN),
      tag(482, 30, 4), tag(482, 96, 1), tag(482, 176, 2), tag(482, 256, 3)
    ].join('')];
  },

  contrast: ({ tag, rtl, side }) => {
    const word = rtl ? 'word' : 'latin', size = rtl ? 42 : 47;
    const cells = [['#FFFFFF', '#FFD400'], ['#FFFFFF', '#949494'], ['#FFFFFF', '#767676'], ['#111111', '#FFD400']];
    return [288, cells.map(([ground, ink], i) => {
      const x = (i % 2 === 0) !== rtl ? 6 : 286, y = i < 2 ? 6 : 148;
      return rect(x, y, 268, 134, ` fill="${ground}" stroke="currentColor" stroke-opacity=".3" stroke-width=".8"`, 3) + letter(word, x + 134, y + (rtl ? 82 : 84), size, ` fill="${ink}" stroke="none"`) + tag(rtl ? x + 268 - 20 : x + 20, y + 20, i + 1);
    }).join('')];
  },

  bleed: ({ tag }) => {
    /* the sheet, and its corner through a glass */
    const x = 44, y = 92, w = 134, h = 190, b = 7, cx = 392, cy = 188, R = 158, k = 7.6, corner = [cx + 40, cy - 40];
    const T = ([px, py]) => [corner[0] + (px - (x + w)) * k, corner[1] + (py - y) * k];
    const sheet = box(x - b, y - b, w + 2 * b, h + 2 * b);
    const marks = (left, top, right, bottom, gap, len) => [[left, top - gap, left, top - gap - len], [right, top - gap, right, top - gap - len], [left, bottom + gap, left, bottom + gap + len], [right, bottom + gap, right, bottom + gap + len], [left - gap, top, left - gap - len, top], [left - gap, bottom, left - gap - len, bottom], [right + gap, top, right + gap + len, top], [right + gap, bottom, right + gap + len, bottom]];
    const small = [x + w - 40 / k, y + 40 / k], far = Math.hypot(cx - small[0], cy - small[1]), r = R / k, tilt = Math.atan2(cy - small[1], cx - small[0]), open = Math.acos((R - r) / far);
    const touch = (sgn) => { const a = tilt + sgn * (Math.PI - open); return [small[0] + r * Math.cos(a), small[1] + r * Math.sin(a), cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
    const safe = 11.5, [sx, sy] = T([x + w - safe, y + safe]), [bx, by] = T([x + w + b, y - b]);
    return [372, [
      `<clipPath id="f-glass">${circle(cx, cy, R)}</clipPath>`,
      shade(box(x - b, y - b, w + 2 * b, h * .62), 0, 4.4, HAIR), `<clipPath id="f-sheet">${shape(sheet)}</clipPath>`,
      group(' clip-path="url(#f-sheet)"', circle(x + 44, y + 58, 20, PAPER), circle(x + 44, y + 58, 20), rect(x - b, y + h * .42, w + 2 * b, h, PAPER + ' stroke="none"'), hills(x - b, y + h * .28, w + 2 * b, h * .75, 4)),
      rect(x, y, w, h, ' stroke-width="1.4"'), rect(x + safe, y + safe, w - 2 * safe, h - 2 * safe, THIN + DASH), lines(marks(x, y, x + w, y + h, b + 4, 15), ''),
      circle(small[0], small[1], r, BOLD), lines([touch(1), touch(-1)], HAIR), circle(cx, cy, R, PAPER),
      group(' clip-path="url(#f-glass)"',
        shade(box(cx - R, by, bx - cx + R, cy + R - by), 0, 9, HAIR), shade([[cx - R, by], [bx, by], [bx, cy + R], [corner[0], cy + R], corner, [cx - R, corner[1]]], 45, 6, THIN),
        lines([[cx - R, corner[1], corner[0], corner[1]], [corner[0], corner[1], corner[0], cy + R]], ' stroke-width="2.4"'), lines([[cx - R, by, bx, by], [bx, by, bx, cy + R]], THIN),
        rect(cx - R - 9, sy, sx - cx + R + 9, cy + R - sy, PAPER + ' stroke="none"'), lines([[cx - R, sy, sx, sy], [sx, sy, sx, cy + R]], DASH),
        lines(Array.from({ length: 6 }, (_, i) => [cx - R, sy + 18 + i * 15, sx - (i < 2 ? 46 : 14), sy + 18 + i * 15]), ' stroke-width="4" stroke-opacity=".8" stroke-linecap="butt"'),
        lines([[corner[0], by - 12, corner[0], cy - R], [bx + 12, corner[1], cx + R, corner[1]]], ' stroke-width="2.4"')),
      circle(cx, cy, R, BOLD), tag((corner[0] + bx) / 2, cy + 40, 1), tag(corner[0], cy + 92, 2), tag(sx - 21, sy + 23, 3), tag(corner[0] - 22, by - 22, 4)
    ].join('')];
  },

  blacks: ({ tag }) => {
    const K = '#1D1D1B', inks = ['#009EE0', '#E2007A', '#FFDD00', K], sets = [[0, 0, 0, 100], [60, 40, 40, 100], [100, 100, 100, 100], [60, 40, 40, 100]], ground = ['#2D2C2B', '#0B0B0C', '#000000'];
    return [292, [
      rect(.5, .5, 559, 291, ' fill="#fff" stroke="currentColor" stroke-opacity=".25" stroke-width=".8"', 4),
      group(` color="${K}" stroke="${K}"`, sets.map((set, i) => {
        const x = 18 + i * 135;
        return (i < 3 ? rect(x, 18, 119, 119, ` fill="${ground[i]}" stroke="none"`, 1) : rect(x, 18, 119, 119, HAIR, 1) + group(' class="f-ink"',
          letter('k', x + 56, 116, 112, ` fill="${inks[2]}" stroke="none"`), letter('k', x + 66, 120, 112, ` fill="${inks[1]}" stroke="none"`), letter('k', x + 60, 112, 112, ` fill="${inks[0]}" stroke="none"`), letter('k', x + 61, 117, 112, ` fill="${K}" stroke="none"`)))
          + set.map((amount, n) => rect(x + 6 + n * 29, 156, 20, 110, HAIR) + (amount ? rect(x + 6 + n * 29, 266 - amount * 1.1, 20, amount * 1.1, ` fill="${inks[n]}" stroke="none"`) : '')).join('')
          + line(x, 266, x + 119, 266, '');
      })), sets.map((_, i) => tag(18 + i * 135 + 17, 35, i + 1)).join('')
    ].join('')];
  },

  distance: ({ tag }) => {
    const ex = 34, axis = 118, half = .162, stops = [106, 182, 304, 480], ground = 226;
    return [262, [
      line(ex + 8, axis, 548, axis - half * (548 - ex), THIN), line(ex + 8, axis, 548, axis + half * (548 - ex), THIN), line(ex + 26, axis, 548, axis, HAIR + DASH),
      line(14, ground, 548, ground, ''), shade(box(14, ground, 534, 6), 45, 6, HAIR),
      stops.map((x, i) => {
        const h = half * (x - ex) * 2;
        return lines([[x, axis + h / 2, x, ground]], i > 1 ? ' stroke-width="1.6"' : '') + rect(x - h * .5, axis - h / 2, h, h, PAPER) + letter('k', x, axis + h * .37, h * .74 / .842) + tag(x, ground + 20, i + 1);
      }).join(''), eye(ex, axis, 46), path(`M${ex - 22} ${axis - 16}Q${ex} ${axis - 29} ${ex + 22} ${axis - 15}`, '')
    ].join('')];
  },

  'book-wrap': ({ tag }) => {
    const w = 116, h = 164, s = 18, x = 22;
    const front = (px, py, word, size) => rect(px, py, w, h, PAPER) + shade(box(px, py, w, h), 0, 4, HAIR) + rect(px + 12, py + 38, w - 24, 42, PAPER) + letter(word, px + w / 2, py + (word === 'word' ? 66 : 64), size) + rect(px + 5, py + 5, w - 10, h - 10, THIN);
    const back = (px, py) => rect(px, py, w, h, PAPER) + lines([.82, .9, .74, .86, .5].map((part, i) => [px + 14, py + 26 + i * 10, px + 14 + (w - 28) * part, py + 26 + i * 10]), THIN)
      + lines(Array.from({ length: 13 }, (_, i) => [px + w - 44 + i * 2.4, py + h - 34, px + w - 44 + i * 2.4, py + h - 14]), ' stroke-width="1.1"');
    const spine = (px, py) => rect(px, py, s, h, PAPER) + shade(box(px, py, s, h), 90, 2.6, THIN);
    const wrap = (y, kurdish) => {
      const parts = kurdish ? [1, 3] : [3, 1], word = kurdish ? 'word' : 'latin', size = kurdish ? 17 : 18.5, bx = 410, d = 20;
      const side = kurdish ? [[bx + w, y], [bx + w + d, y - 9], [bx + w + d, y + h - 9], [bx + w, y + h]] : [[bx, y], [bx - d, y - 9], [bx - d, y + h - 9], [bx, y + h]];
      const lid = kurdish ? [[bx, y], [bx + d, y - 9], [bx + w + d, y - 9], [bx + w, y]] : [[bx, y], [bx - d, y - 9], [bx + w - d, y - 9], [bx + w, y]];
      return [
        kurdish ? front(x, y, word, size) + spine(x + w, y) + back(x + w + s, y) : back(x, y) + spine(x + w, y) + front(x + w + s, y, word, size),
        tag(x + w / 2 - (kurdish ? 0 : 24), y + h - 34, parts[0]), tag(x + w + s / 2, y + h / 2 + 10, 2), tag(x + w + s + w / 2 - (kurdish ? 24 : 0), y + h - 34, parts[1]),
        line(x + 2 * w + s + 18, y + h / 2, 368, y + h / 2, THIN), path(`M361 ${y + h / 2 - 5}L369 ${y + h / 2}L361 ${y + h / 2 + 5}`, THIN),
        shape(lid, PAPER), lines([[lid[0][0], lid[0][1], lid[1][0], lid[1][1]]], HAIR), shade(lid, 0, 2.4, HAIR), shape(side, PAPER), shade(side, 90, 2.6, THIN), front(bx, y, word, size),
        tag(bx + w / 2, y + h - 34, 1), tag((side[0][0] + side[1][0]) / 2, y + h / 2 + 6, 2)
      ].join('');
    };
    return [396, wrap(18, true) + wrap(216, false)];
  },

  stepped: ({ tag }) => {
    const n = 15, c = 15.4, mid = 7, inked = (i, j) => { const d = Math.abs(i - mid) + Math.abs(j - mid); return (d <= 7 && d >= 4) || d <= 1; };
    const x = 22, y = 34, size = n * c, X = 560 - 22 - size, runs = [];
    for (let j = 0; j < n; j += 1) for (let i = 0, from = 0; i < n; i += 1) if (i === n - 1 || inked(i + 1, j) !== inked(i, j)) { runs.push([j, from, i + 1, inked(i, j)]); from = i + 1; }
    const weft = (dark, rows, extra) => lines(runs.filter((run) => run[3] === dark).flatMap(([j, from, to]) => rows.map((part) => [x + from * c + (from ? 2 : 0), y + (j + part) * c, x + to * c - (to < n ? 2 : 0), y + (j + part) * c])), extra);
    const slits = runs.filter(([, , to]) => to < n).map(([j, , to]) => [x + to * c, y + j * c + 1, x + to * c, y + (j + 1) * c - 1]);
    const grid = Array.from({ length: n + 1 }, (_, i) => [[X + i * c, y, X + i * c, y + size], [X, y + i * c, X + size, y + i * c]]).flat();
    const sx = x + 11 * c, sy = y + 7.5 * c;
    return [298, [
      lines(Array.from({ length: n * 2 }, (_, i) => [x + (i + .5) * c / 2, y - 14, x + (i + .5) * c / 2, y + size + 14]), HAIR),
      weft(true, [.12, .3, .5, .7, .88], ' stroke-width="2.1" stroke-linecap="butt"'), weft(false, [.2, .5, .8], HAIR), lines(slits, ' stroke-width=".9"'),
      path(runs.filter((run) => run[3]).map(([j, from, to]) => `M${f(X + from * c)} ${f(y + j * c)}h${f((to - from) * c)}v${f(c)}h${f((from - to) * c)}z`).join(''), INK), lines(grid, HAIR),
      circle(sx, sy, 9, ' stroke-width="1.6"'), line(sx + 9, sy, 280, sy, THIN),
      tag(x + size / 2 + 2, 14, 1), tag(12, y + size - c / 2, 2), tag(280, sy, 3), tag(X + size / 2, 284, 4)
    ].join('')];
  },

  'logo-tests': ({ tag, rtl }) => {
    const c = 130, gap = 13.3, r = 36, place = (i) => [((rtl ? 3 - i % 4 : i % 4)) * (c + gap) + c / 2, (i < 4 ? 0 : c + 14) + c / 2 + 1];
    const px = 7.2, cover = (cx, cy) => { let sum = 0; for (let a = 0; a < 4; a += 1) for (let b = 0; b < 4; b += 1) {
      const x = cx + (a + .5) / 4 - 8.5, y = cy + (b + .5) / 4 - 8.5, d = Math.hypot(x, y), deg = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
      if ((Math.abs(d - 5) < .9 && !(deg > 292 && deg < 338)) || Math.hypot(x - 5 * Math.SQRT1_2, y + 5 * Math.SQRT1_2) < 1) sum += 1; } return sum / 16; };
    const draw = [
      (x, y) => shade([...round(x, y, r * 1.18, -22, 292), ...round(x, y, r * .82, 292, -22)], 45, 2.6, THIN) + path(`${arc(x, y, r * 1.18, ...RING)}`, '') + path(arc(x, y, r * .82, ...RING), '')
        + lines([[-22], [292]].map(([deg]) => [x + r * .82 * Math.cos(deg * Math.PI / 180), y + r * .82 * Math.sin(deg * Math.PI / 180), x + r * 1.18 * Math.cos(deg * Math.PI / 180), y + r * 1.18 * Math.sin(deg * Math.PI / 180)]), '') + circle(x + r * Math.SQRT1_2, y - r * Math.SQRT1_2, r * .2, INK),
      (x, y) => sign(x, y, r),
      (x, y) => rect(x - c / 2, y - c / 2, c, c, INK) + sign(x, y, r, ' class="f-line-paper"', PAPER + ' stroke="none"'),
      (x, y) => { const by = [[], [], [], []]; for (let i = 0; i < 17; i += 1) for (let j = 0; j < 17; j += 1) { const part = cover(i, j); if (part > .08) by[Math.min(3, Math.floor(part * 4))].push(`M${f(x + (i - 8.5) * px * .92)} ${f(y + (j - 8.5) * px * .92)}h${f(px * .92)}v${f(px * .92)}h${f(-px * .92)}z`); }
        return by.map((cells, i) => (cells.length ? path(cells.join(''), `${INK} fill-opacity="${[.25, .5, .75, 1][i]}"`) : '')).join(''); },
      (x, y) => `<filter id="f-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5.5"/></filter>` + group(' filter="url(#f-blur)"', sign(x, y, r)),
      (x, y) => [[-27, -19, 'rotate(0)'], [29, -19, 'rotate(90)'], [-27, 34, 'rotate(180)'], [29, 34, 'scale(-1 1)']].map(([dx, dy, turn]) => `<g transform="translate(${f(x + (rtl ? -dx : dx))} ${f(y + dy)}) ${turn}">${sign(0, 0, 16.5)}</g>`).join(''),
      (x, y) => rect(x - 52, y - 52, 104, 104, HAIR + DASH) + circle(x, y, 52, '') + shade(round(x, y, 52), 45, 5, HAIR) + circle(x, y, r * 1.36, PAPER + ' stroke="none"') + sign(x, y, r * .92),
      (x, y) => lines(Array.from({ length: 66 }, (_, i) => { const a = (RING[0] + (RING[1] - RING[0]) * i / 65) * Math.PI / 180, lean = .07; return [x + r * .8 * Math.cos(a - lean), y + r * .8 * Math.sin(a - lean), x + r * 1.2 * Math.cos(a + lean), y + r * 1.2 * Math.sin(a + lean)]; }), ' stroke-width="1.5"')
        + lines(hatch(round(x + r * Math.SQRT1_2, y - r * Math.SQRT1_2, r * .22, 0, 360, 24), 60, 2.4), ' stroke-width="1.5"') + rect(x - 54, y - 54, 108, 108, HAIR + ' stroke-dasharray="2 3"')
    ];
    return [277, draw.map((one, i) => { const [x, y] = place(i); return rect(x - c / 2, y - c / 2, c, c, HAIR) + one(x, y) + (i ? tag(x + (rtl ? 1 : -1) * (c / 2 - 17), y - c / 2 + 17, i) : ''); }).join('')];
  },

  'time-axis': ({ tag }) => {
    const values = [.26, .4, .35, .62, .9], base = 206, top = 34, w = 212, chart = (x, dir) => {
      const at = (i) => [x + dir * (30 + i * 41), base - values[i] * (base - top - 8)], points = values.map((_, i) => at(i));
      return [
        shade([[points[0][0], base], ...points, [points[4][0], base]], 90, 5, HAIR), shape(points, ' stroke-width="1.8"', true), points.map(([px, py]) => circle(px, py, 4, PAPER)).join(''),
        lines([[x, top, x, base], [x, base, x + dir * w, base]], ' stroke-width="1.4"'), path(`M${f(x + dir * (w - 7))} ${base - 5}L${f(x + dir * w)} ${base}L${f(x + dir * (w - 7))} ${base + 5}`, ' stroke-width="1.4"'),
        lines([.25, .5, .75, 1].map((part) => [x, base - part * (base - top - 8), x + dir * 7, base - part * (base - top - 8)]), THIN), lines(points.map(([px]) => [px, base, px, base + 6]), THIN),
        tag(points[0][0], base + 24, 1), tag(points[4][0], base + 24, 2), tag(x, top - 18, 3)
      ].join('');
    };
    return [248, chart(34, 1) + chart(526, -1) + line(280, 24, 280, 226, HAIR + DOTS)];
  },

  'sun-year': ({ tag, rtl, side, num }) => {
    const x0 = 46, x1 = 546, y0 = 322, hour = (h) => y0 - (h - 4) * 18.4, months = [SUN[11], ...SUN, SUN[0]];
    const curve = (n) => months.map((row, i) => [side(x0 + (i - .5) * (x1 - x0) / 12), hour(row[n])]);
    const area = (a, b, extra) => { const second = smooth([...curve(b)].reverse()); return path(`${smooth(curve(a))}L${second.slice(1)}Z`, extra); };
    const left = Math.min(side(x0), side(x1)), w = x1 - x0, top = hour(20.4), GOLD = ' fill="#E3A23A" stroke="none"';
    return [362, [
      `<clipPath id="f-year">${rect(left, top, w, y0 - top)}</clipPath>`, group(' clip-path="url(#f-year)"',
        shade(box(left, top, w, y0 - top), 0, 3.6, THIN), area(0, 5, PAPER + ' stroke="none"'), area(0, 2, GOLD), area(3, 5, GOLD),
        [1, 4].map((n) => path(smooth(curve(n)), ' stroke-width="1.6"')).join('')),
      rect(left, top, w, y0 - top, ''), lines([6, 9, 12, 15, 18].map((h) => [side(x0), hour(h), side(x0 - 6), hour(h)]), THIN), line(side(x0), hour(12), side(x1), hour(12), HAIR + DASH),
      [6, 12, 18].map((h) => num(side(24), hour(h), h)).join(''), Array.from({ length: 12 }, (_, i) => num(side(x0 + (i + .5) * w / 12), y0 + 19, i + 1)).join(''),
      tag(side(x0 + 5.5 * w / 12), hour(5.15), 1), tag(side(x0 + 8.5 * w / 12), hour(9.6), 2), tag(side(x0 + 5.5 * w / 12), hour(19.15), 3), tag(side(x0 + .9 * w / 12), hour(19.5), 4)
    ].join('')];
  },

  joined: ({ tag }) => {
    const s = 80, one = 120, two = 260, names = ['k', 'w', 'r', 'd', 's', 't', 'a', 'n'], lift = [0, 0, 0, 0, 12, 26, 42, 60], total = names.reduce((sum, name) => sum + wide(name, s), 0);
    let x = 294 + total / 2;
    const spots = names.map((name) => { x -= wide(name, s); return x + wide(name, s) / 2; });
    const cross = (px) => lines([[px - 4, one + 26, px + 4, one + 34], [px + 4, one + 26, px - 4, one + 34]], ' stroke-width="1.6"');
    const between = (i) => (spots[i] - wide(names[i], s) / 2);
    return [308, [
      line(50, one, 540, one, HAIR + DASH),
      group(' class="f-loose"', names.map((name, i) => group(' class="f-one"', letter(name, spots[i], one - lift[i], s, i < 4 ? INK : outline(s, 1.1) + PAPER)))),
      cross(between(0)), cross(between(4)), cross(between(5)), tag(24, one - 26, 1),
      `<clipPath id="f-mask">${rect(50, 166, 490, two + 24 - 166)}</clipPath>`,
      group(' clip-path="url(#f-mask)"', group(' class="f-whole"', letter('word', 295, two, s))),
      lines([[50, two + 24, 540, two + 24]], ' stroke-width="1.6"'), shade(box(50, two + 24, 490, 14), 45, 5, HAIR),
      lines([[72, two + 14, 72, two - 40]], THIN), path(`M67 ${two - 33}L72 ${two - 41}L77 ${two - 33}`, THIN), tag(24, two - 14, 2)
    ].join('')];
  },

  frames: ({ tag, side }) => [250, [24, 25, 30, 60].map((n, row) => {
    const y = 14 + row * 60, w = 478, h = 38, step = w / n, x = Math.min(side(66), side(66 + w)), jump = (t) => y + h - 6 - (h - 12) * Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t * .55);
    const spots = Array.from({ length: n }, (_, i) => circle(side(66 + (i + .5) * step), jump((i + .5) / n), n === 60 ? 1.9 : 2.4));
    return path(Array.from({ length: n }, (_, i) => `M${f(x + i * step + 1)} ${y}h${f(step - 2)}v${h}h${f(2 - step)}z`).join(''), n === 60 ? HAIR : THIN) + group(INK, spots) + tag(side(32), y + h / 2, row + 1);
  }).join('')],

  loudness: ({ tag }) => {
    const x = 62, right = 508, level = (value) => 24 + value * -8.9, bars = [];
    for (let i = 0; i * 4.4 + x + 14 < right - 6; i += 1) {
      const t = i / 100, wave = .5 + .5 * Math.sin(t * 9.2 + 1), beat = Math.abs(Math.sin(i * .83)) * .55 + Math.abs(Math.sin(i * 2.17 + .6)) * .45;
      const value = Math.min(-1.4, -24 + 16 * wave + 12 * beat * (.55 + .45 * wave)), px = x + 14 + i * 4.4;
      bars.push([px, level(-30), px, level(value)]);
    }
    const ticks = Array.from({ length: 31 }, (_, i) => [x, level(-i), x + (i % 10 ? i % 5 ? 5 : 8 : 12), level(-i)]);
    const number = (value) => `<text class="f-t" x="${x - 9}" y="${f(level(value))}" text-anchor="end" dy=".35em">${value ? `−${-value}` : 0}</text>`;
    return [312, [
      lines(bars, ' stroke-width="1.5" stroke-opacity=".62"'), lines([[x, level(0), x, level(-30)], [x, level(-30), right, level(-30)]], ' stroke-width="1.4"'), lines(ticks, THIN), [0, -10, -20, -30].map(number).join(''),
      line(x, level(-1), right, level(-1), ' stroke-width="1.6" stroke-dasharray="7 4"'), line(x, level(-14), right, level(-14), ' stroke-width="2.4"'), line(x, level(-23), right, level(-23), ' stroke-width="1.6" stroke-dasharray="1 4"'),
      tag(right + 18, level(-1), 1), tag(right + 18, level(-14), 2), tag(right + 18, level(-23), 3)
    ].join('')];
  },

  steps: ({ tag, rtl }) => {
    const w = 264, h = 168, spots = [[6, 6], [290, 6], [6, 190], [290, 190]], place = (i) => spots[rtl ? [1, 0, 3, 2][i] : i];
    const view = (x, y, i) => rect(x, y, w, h, '') + `<clipPath id="f-step${i}">${rect(x, y, w, h)}</clipPath>` + group(` clip-path="url(#f-step${i})"`,
      i === 0 ? shade(box(x, y, w, h * .58), 0, 5, HAIR) : '', rect(x, y + h * .56, w, h * .44, PAPER + ' stroke="none"'), circle(x + w * .87, y + h * .27, 14, i ? THIN : PAPER + THIN), hills(x, y + h * .2, w, h * .8, 4.6));
    const word = (x, y) => letter('word', x + w * .43, y + 72, 32);
    return [364, [0, 1, 2, 3].map((i) => {
      const [x, y] = place(i);
      return view(x, y, i)
        + (i === 1 ? rect(x + 20, y + 32, w * .62, 56, ' stroke-width="1.4"' + DASH) + lines([[x + 20, y + 32, x + 20 + w * .62, y + 88], [x + 20 + w * .62, y + 32, x + 20, y + 88]], HAIR) : '')
        + (i > 1 ? word(x, y) : '')
        + (i === 3 ? `<clipPath id="f-lens">${circle(x + 96, y + 62, 33)}</clipPath>` + line(x + 73, y + 86, x + 46, y + 116, ' stroke-width="6"') + circle(x + 96, y + 62, 33, PAPER) + group(' clip-path="url(#f-lens)"', letter('word', x + w * .43 + 17, y + 81, 64)) + circle(x + 96, y + 62, 33, BOLD) : '')
        + tag(rtl ? x + w - 18 : x + 18, y + 18, i + 1);
    }).join('')];
  },

  provenance: ({ tag, rtl }) => {
    const w = 112, h = 96, y = 20, gap = 26, place = (i) => 17 + (rtl ? 3 - i : i) * (w + gap), icon = [
      (x, m) => rect(x - 25, m - 15, 50, 34, PAPER, 5) + path(`M${f(x - 12)} ${f(m - 15)}l5 -8h14l5 8`, PAPER) + circle(x, m + 2, 11) + circle(x, m + 2, 6.5, THIN) + circle(x, m + 2, 2, INK) + shade(box(x - 25, m - 9, 11, 28), 90, 2.6, HAIR),
      (x, m) => rect(x - 25, m - 22, 40, 44, PAPER) + lines([[x - 18, m - 12, x + 8, m - 12], [x - 18, m - 4, x + 4, m - 4], [x - 18, m + 4, x - 2, m + 4], [x - 18, m + 12, x - 8, m + 12]], THIN) + path(`M${f(x + 25)} ${f(m - 14)}l6 6l-24 24l-9 3l3 -9z`, PAPER) + line(x + 21, m - 10, x + 27, m - 4, THIN),
      (x, m) => rect(x - 23, m - 25, 46, 50, PAPER) + rect(x - 17, m - 9, 20, 17, THIN) + shade(box(x - 17, m - 9, 20, 17), 45, 3, HAIR) + lines([[x - 17, m - 17, x + 17, m - 17]], ' stroke-width="3" stroke-linecap="butt"') + lines([[x + 7, m - 8, x + 17, m - 8], [x + 7, m - 2, x + 17, m - 2], [x + 7, m + 4, x + 17, m + 4], [x - 17, m + 13, x + 17, m + 13], [x - 17, m + 19, x + 8, m + 19]], THIN),
      (x, m) => eye(x, m, 58)
    ];
    const ring = (x) => rect(x, y, w, h, PAPER, 34) + rect(x + 7, y + 7, w - 14, h - 14, THIN, 28) + lines(hatch([...round(x + 34, y + 34, 34, 180, 270, 10), ...round(x + 34, y + 34, 27, 270, 180, 10)], 30, 3.2), HAIR) + lines(hatch([...round(x + w - 34, y + h - 34, 34, 0, 90, 10), ...round(x + w - 34, y + h - 34, 27, 90, 0, 10)], 30, 2.2), HAIR);
    const tie = (x) => rect(x - 15, y + h / 2 - 9, gap + 30, 18, PAPER, 9) + rect(x - 9.5, y + h / 2 - 3.5, gap + 19, 7, PAPER + THIN, 3.5);
    return [166, [
      [0, 1, 2, 3].map((i) => ring(place(i))).join(''), [0, 1, 2].map((i) => tie(17 + i * (w + gap) + w)).join(''),
      [0, 1, 2, 3].map((i) => group('', icon[i](place(i) + w / 2, y + h / 2)) + tag(place(i) + w / 2, y + h + 26, i + 1)).join('')
    ].join('')];
  },

  'window-plan': ({ tag }) => {
    const x = 62, y = 16, w = 440, h = 344, t = 13, wy = 74, wh = 128, px = 262, py = 156;
    const walls = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, wy + wh], [x + t, wy + wh], [x + t, y + h - t], [x + w - t, y + h - t], [x + w - t, y + t], [x + t, y + t], [x + t, wy], [x, wy]];
    const rays = Array.from({ length: 13 }, (_, i) => { const ry = wy + 6 + i * (wh - 12) / 12; return [x + t + 4, ry, px + 34 + (i % 2) * 34, ry + 26]; });
    const body = `<g transform="translate(${px} ${py}) rotate(38)"><path d="M-46 0C-46 -17 -26 -21 0 -21S46 -17 46 0S26 17 0 17S-46 17 -46 0Z"${PAPER}/>${shade(round(0, 0, 1).map(([a, b]) => [a * 45, b * 18 - 1]).filter(([a]) => a > 2), 90, 3.4, HAIR)}<ellipse cx="0" cy="4" rx="17" ry="21"${PAPER}/><path d="M-4 24.500L0 31L4 24.500"${PAPER}/>${shade(round(0, 4, 1).map(([a, b]) => [a * 16, 4 + (b - 4) * 20]).filter(([a]) => a > 1), 90, 3, HAIR)}</g>`;
    const cy = 316, view = (dx) => [px + 14, cy - 20, px + 14 + dx, 60];
    return [376, [
      shade(walls, 45, 5, HAIR), shape(walls, ' stroke-width="1.4"'), rect(x, wy, t, wh, PAPER), lines([[x + t / 2, wy, x + t / 2, wy + wh], [x, wy + wh / 2, x + t, wy + wh / 2]], ''),
      lines(rays, HAIR), lines(rays.filter((_, i) => i % 2).map(([a, b, , d]) => [a, b, a + 70, b + (d - b) * .35]), THIN), lines([view(-104), view(76)], HAIR + DASH), body,
      path('M396 74C403 108 389 146 397 178S390 232 398 262', ' stroke-width="2.4"'), path('M402 74C409 108 395 146 403 178S396 232 404 262', HAIR),
      lines([[386, 130, 318, 142], [386, 158, 322, 160], [386, 186, 318, 176]], THIN + DASH), path('M325 137L317 142L326 145M330 155L321 160L330 165M326 173L317 176L325 181', THIN),
      `<g transform="translate(${px + 14} ${cy})">${rect(-24, -8, 48, 25, PAPER, 4)}${rect(-10, -22, 20, 14, PAPER)}${shade(box(-24, -8, 13, 25), 90, 2.8, HAIR)}${circle(15, 4, 4, THIN)}</g>`,
      line(38, 138, x, 138, THIN), tag(26, 138, 1), tag(px - 4, 92, 2), tag(430, 168, 3), tag(px + 62, cy + 4, 4)
    ].join('')];
  },

  'handshake-plan': ({ tag }) => {
    const c = 280, wall = 22, people = 176, main = 330, flag = (x) => circle(x, 74, 3, INK) + path(`M${x - 17} 74c4 -13 9 -13 11 -3s7 9 9 -1s7 -10 10 0s5 8 8 3`, '') + path(`M${x - 15} 80c4 -10 8 -9 10 -1s7 8 9 0s6 -8 9 0s4 6 7 2`, HAIR);
    const body = (x, turn) => `<g transform="translate(${x} ${people}) rotate(${turn})"><path d="M-34 0C-34 -13 -19 -16 0 -16S34 -13 34 0S19 13 0 13S-34 13 -34 0Z"${PAPER}/>${shade(round(0, 0, 1).map(([a, b]) => [a * 33, b * 13 - 1]).filter(([a]) => (turn < 0 ? a < 0 : a > 0)), 90, 3, HAIR)}<ellipse cx="0" cy="2" rx="12" ry="15"${PAPER}/><path d="M-3 16.500L0 21L3 16.500"${PAPER}/></g>`;
    const camera = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${rect(-19, -6, 38, 20, PAPER, 3)}${rect(-8, -18, 16, 12, PAPER)}${shade(box(-19, -6, 10, 20), 90, 2.6, HAIR)}</g>`;
    return [366, [
      shade(box(20, wall - 12, 520, 12), 45, 5, HAIR), line(20, wall, 540, wall, ' stroke-width="1.6"'), [112, 162, 212, 348, 398, 448].map(flag).join(''),
      line(c, 40, c, main - 24, HAIR + ' stroke-dasharray="12 4 2 4"'), lines([[c, main - 20, 86, 92], [c, main - 20, 474, 92]], THIN + DASH), lines([[471, 244, 262, 128], [464, 252, 250, 226]], THIN + DASH),
      path(`M${c - 33} ${people + 10}C${c - 22} ${people + 24} ${c - 10} ${people + 24} ${c} ${people + 20}S${c + 22} ${people + 24} ${c + 33} ${people + 10}`, ' stroke-width="5"'), path(`M${c - 33} ${people + 10}C${c - 22} ${people + 24} ${c - 10} ${people + 24} ${c} ${people + 20}S${c + 22} ${people + 24} ${c + 33} ${people + 10}`, ' class="f-line-paper" stroke-width="2.6"'),
      body(c - 52, -34), body(c + 52, 34), circle(c, people + 20, 17, THIN), camera(c, main, 0), camera(486, 262, -61),
      tag(68, 74, 1), tag(c - 108, people + 4, 2), tag(c + 40, main + 4, 3), tag(524, 268, 4)
    ].join('')];
  },

  allowed: ({ tag, rtl }) => {
    const w = 174, h = 142, y = 5, place = (i) => 5 + (rtl ? 2 - i : i) * (w + 14), group3 = [[.3, 82], [.53, 88], [.76, 80]];
    const scene = (x, i) => {
      const people = group3.map(([part, height], n) => (i === 2 && n === 2 ? person(x + w * part, y + h - 8, height, THIN + ' stroke-dasharray="2 3"', false) : person(x + w * part, y + h - 8, height)));
      const sky = i === 1 ? [[x, 4.4, .5], [x + w / 2, 11, .5]].map(([sx, gap, part]) => shade(box(sx, y, w * part, h * .55), 0, gap, HAIR)).join('') : shade(box(x, y, w, h * .55), 0, 4.4, HAIR);
      const land = i === 1 ? `<clipPath id="f-dark">${rect(x, y, w / 2, h)}</clipPath><clipPath id="f-light">${rect(x + w / 2, y, w / 2, h)}</clipPath>` + group(' clip-path="url(#f-dark)"', hills(x, y + h * .1, w, h * .9, 3.4)) + group(' clip-path="url(#f-light)"', hills(x, y + h * .1, w, h * .9, 9)) : hills(x, y + h * .1, w, h * .9, 4.6);
      return `<clipPath id="f-scene${i}">${rect(x, y, w, h)}</clipPath>` + group(` clip-path="url(#f-scene${i})"`, sky, rect(x, y + h * .52, w, h * .48, PAPER + ' stroke="none"'), land, people);
    };
    return [186, [0, 1, 2].map((i) => {
      const x = place(i), cx = x + w * .17, cy = y + h * .16, cw = w * .72, ch = h * .8;
      return (i === 0 ? scene(x, 0) + path(`M${f(x)} ${y}h${w}v${h}h${-w}zM${f(cx)} ${f(cy)}v${f(ch)}h${f(cw)}v${f(-ch)}z`, PAPER + ' fill-opacity=".74" fill-rule="evenodd" stroke="none"') + rect(cx, cy, cw, ch, ' stroke-width="1.4"')
          + path(`M${f(cx - 3)} ${f(cy + 12)}V${f(cy - 3)}H${f(cx + 12)}M${f(cx + cw - 12)} ${f(cy - 3)}H${f(cx + cw + 3)}V${f(cy + 12)}M${f(cx + cw + 3)} ${f(cy + ch - 12)}V${f(cy + ch + 3)}H${f(cx + cw - 12)}M${f(cx + 12)} ${f(cy + ch + 3)}H${f(cx - 3)}V${f(cy + ch - 12)}`, ' stroke-width="3" stroke-linecap="butt"')
        : scene(x, i) + (i === 1 ? line(x + w / 2, y, x + w / 2, y + h, ' stroke-width="1.6"') + circle(x + w / 2, y + 14, 6, PAPER) : lines([[x, y, x + w, y + h], [x + w, y, x, y + h]], ' stroke-width="2.6"')))
        + rect(x, y, w, h, i === 0 ? THIN : '') + tag(x + w / 2, y + h + 24, i + 1);
    }).join('')];
  }
};

/* The first Kurdish newspaper: its 31 issues in order, by the place named on them (sources: the article). */
export const ISSUES = [['Cairo', '1898', 5], ['Geneva', '1898–1899', 14], ['Cairo', '1899–1900', 4], ['London', '1900', 1], ['Folkestone', '1900–1901', 5], ['Geneva', '1902', 2]];
FIGURES.issues = ({ tag, rtl }) => {
  const total = ISSUES.reduce((sum, [, , count]) => sum + count, 0) || 1, perRow = 8, w = 40, h = 54, gapX = 22, gapY = 40;
  let n = 0;
  const out = ISSUES.map(([, , count], place) => Array.from({ length: count }, (_, i) => {
    const col = n % perRow, row = Math.floor(n / perRow), x = 34 + (rtl ? perRow - 1 - col : col) * (w + gapX), y = 16 + row * (h + gapY);
    n += 1;
    return rect(x, y, w, h, PAPER + (i ? THIN : ' stroke-width="1.6"')) + line(x + 6, y + 10, x + w - 6, y + 10, ' stroke-width="3" stroke-linecap="butt"') + lines([0, 1, 2, 3, 4].flatMap((k) => [[x + 6, y + 19 + k * 6, x + w / 2 - 2, y + 19 + k * 6], [x + w / 2 + 2, y + 19 + k * 6, x + w - 6, y + 19 + k * 6]]), HAIR)
      + (place % 2 ? shade(box(x, y, w, h), 45, 5, HAIR) : '') + (i ? '' : tag(x + (rtl ? w : 0), y, place + 1));
  }).join('')).join('');
  return [Math.ceil(total / perRow) * (h + gapY) - 16, out];
};

export const NAMES = Object.keys(FIGURES);

export function figure(name, lang) {
  if (!FIGURES[name]) throw new Error(`no drawing is called ${name}`);
  const rtl = lang === 'ku' || lang === 'ar';
  const side = (x) => (rtl ? 560 - x : x);
  const text = (x, y, value, cls) => `<text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="middle" dy=".36em">${digits(value, rtl)}</text>`;
  const tag = (x, y, value) => `<g class="f-n">${circle(x, y, 13)}${text(x, y, value, 'f-d')}</g>`;
  const [height, markup] = FIGURES[name]({ rtl, side, tag, num: (x, y, value) => text(x, y, value, 'f-t') });
  return `<svg class="f" viewBox="0 0 560 ${Math.ceil(height)}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${markup}</svg>`;
}
