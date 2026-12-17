import type { Kind } from './types';

/**
 * Reads width and depth (in cm) from text copied off a product page, e.g.
 * "Width: 140 cm Length: 209 cm", "140 x 60 cm", `55 1/8" x 78 3/4"`, "1400 x 600 mm".
 */
export function parseDims(text: string): { w: number; d: number } | null {
  const t = text.replace(/(\d),(\d)/g, '$1.$2');
  let f = 1;
  if (/\bmm\b/i.test(t)) f = 0.1;
  else if (!/\bcm\b/i.test(t) && /"|″|\binch|\bin\b/i.test(t)) f = 2.54;
  const num = '(\\d+(?:\\.\\d+)?(?:\\s+\\d+\\/\\d+)?|\\d+\\/\\d+)';
  const val = (s: string) =>
    s.trim().split(/\s+/).reduce((v, x) => {
      if (x.includes('/')) { const [a, b] = x.split('/'); return v + +a / +b; }
      return v + +x;
    }, 0) * f;
  const get = (label: string) => {
    const m = t.match(new RegExp(label + '\\s*[:\\-]?\\s*' + num, 'i'));
    return m ? val(m[1]) : 0;
  };
  let w = get('(?:width|\\bw)'), d = get('(?:depth|length|\\bd|\\bl)');
  if (!(w && d)) {
    const m = t.match(new RegExp(num + '\\s*(?:cm|mm|"|″|in)?\\s*[x×]\\s*' + num, 'i'));
    if (m) { w = val(m[1]); d = val(m[2]); }
  }
  return w && d ? { w: Math.round(w), d: Math.round(d) } : null;
}

const GUESSES: [RegExp, Kind][] = [
  [/nightstand|bedside/i, 'nightstand'], [/\bbed\b|bed frame/i, 'bed'], [/sofa|couch|settee/i, 'sofa'],
  [/armchair|lounge chair/i, 'armchair'], [/desk/i, 'desk'], [/wardrobe|closet/i, 'wardrobe'],
  [/bookcase|bookshelf|shelving|shelf/i, 'bookshelf'], [/drawers|dresser|sideboard/i, 'dresser'],
  [/\btv\b|media|television/i, 'tv'], [/coffee table/i, 'coffee'], [/dining|table/i, 'dining'],
  [/lamp/i, 'lamp'], [/plant/i, 'plant'],
];

export const guessKind = (text: string): Kind | null => GUESSES.find(([re]) => re.test(text))?.[1] ?? null;

/** First line with no digits, as a likely product name. */
export const guessName = (text: string) =>
  text.split('\n').map(s => s.trim()).find(s => s && !/\d/.test(s))?.slice(0, 40) ?? '';
