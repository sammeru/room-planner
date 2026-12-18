import type { Material } from './catalog';

export type ThemeMode = 'system' | 'light' | 'dark';
export type FloorPattern = 'planks' | 'tile' | 'checker' | 'none';

export interface Settings {
  theme: ThemeMode;
  scheme: string;
  font: string;
  floor: string;
  palette: string;
  labels: boolean;
  sizes: boolean;
  grid: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light', scheme: 'berry', font: 'bookish', floor: 'oak', palette: 'pastel', labels: true, sizes: false, grid: false,
};

export interface Scheme { id: string; name: string; band: string; acc: string }
/** Header colour and accent. Accents are light enough for dark text on them. */
export const SCHEMES: Scheme[] = [
  { id: 'berry', name: 'Berry', band: '#5c1a33', acc: '#ffb4a2' },
  { id: 'harbour', name: 'Harbour', band: '#1d3b53', acc: '#ff6b4a' },
  { id: 'terracotta', name: 'Terracotta', band: '#7a2e1f', acc: '#f2b134' },
  { id: 'forest', name: 'Forest', band: '#1f3d2b', acc: '#e8a87c' },
  { id: 'plum', name: 'Plum', band: '#3d1f4a', acc: '#f28fad' },
  { id: 'ink', name: 'Ink & lemon', band: '#151515', acc: '#f5e04b' },
  { id: 'ocean', name: 'Deep sea', band: '#0b4f6c', acc: '#ffd166' },
  { id: 'slate', name: 'Slate', band: '#2f3640', acc: '#4cc9f0' },
  { id: 'olive', name: 'Olive grove', band: '#3b3d1f', acc: '#d9b8ff' },
  { id: 'rust', name: 'Desert', band: '#6b3a1e', acc: '#9ad1d4' },
];

export interface FontPair { id: string; name: string; head: string; body: string; q: string }
const gf = (...fams: string[]) => fams.map(f => `family=${f}`).join('&');
export const FONTS: FontPair[] = [
  { id: 'bookish', name: 'Bookish', head: 'Libre Baskerville', body: 'Source Serif 4', q: gf('Libre+Baskerville:wght@700', 'Source+Serif+4:wght@400;600') },
  { id: 'manrope', name: 'Clean', head: 'Manrope', body: 'Manrope', q: gf('Manrope:wght@400;600;800') },
  { id: 'inter', name: 'Modern', head: 'Inter', body: 'Inter', q: gf('Inter:wght@400;600;800') },
  { id: 'editorial', name: 'Editorial', head: 'Fraunces', body: 'Inter', q: gf('Fraunces:wght@600;800', 'Inter:wght@400;600') },
  { id: 'classic', name: 'Classic', head: 'Playfair Display', body: 'Source Sans 3', q: gf('Playfair+Display:wght@600;800', 'Source+Sans+3:wght@400;600') },
  { id: 'geometric', name: 'Geometric', head: 'Outfit', body: 'DM Sans', q: gf('Outfit:wght@600;800', 'DM+Sans:wght@400;600') },
  { id: 'technical', name: 'Technical', head: 'Space Grotesk', body: 'IBM Plex Sans', q: gf('Space+Grotesk:wght@600;700', 'IBM+Plex+Sans:wght@400;600') },
  { id: 'friendly', name: 'Friendly', head: 'Nunito', body: 'Nunito', q: gf('Nunito:wght@400;600;800') },
  { id: 'soft', name: 'Rounded', head: 'Quicksand', body: 'Quicksand', q: gf('Quicksand:wght@400;600;700') },
  { id: 'retro', name: 'Retro', head: 'Righteous', body: 'Work Sans', q: gf('Righteous', 'Work+Sans:wght@400;600') },
  { id: 'blueprint', name: 'Blueprint', head: 'JetBrains Mono', body: 'JetBrains Mono', q: gf('JetBrains+Mono:wght@400;600;800') },
  { id: 'readable', name: 'Easy reading', head: 'Lexend', body: 'Atkinson Hyperlegible', q: gf('Lexend:wght@600;800', 'Atkinson+Hyperlegible:wght@400;700') },
];

export interface Floor { id: string; name: string; light: [string, string]; dark: [string, string]; pattern: FloorPattern }
/** [base, line] colours for each theme. */
export const FLOORS: Floor[] = [
  { id: 'oak', name: 'Light oak', light: ['#efe1c8', '#e0cdab'], dark: ['#4a4034', '#57493a'], pattern: 'planks' },
  { id: 'walnut', name: 'Walnut', light: ['#b88a63', '#a3764f'], dark: ['#3d2c20', '#4a3628'], pattern: 'planks' },
  { id: 'birch', name: 'Pale birch', light: ['#f6eddc', '#eadcc1'], dark: ['#47423a', '#524c43'], pattern: 'planks' },
  { id: 'ash', name: 'Grey-washed', light: ['#dcd8d0', '#ccc7bd'], dark: ['#3a3937', '#454441'], pattern: 'planks' },
  { id: 'tile', name: 'Stone tile', light: ['#e6e4df', '#d2cfc8'], dark: ['#33353a', '#3f4248'], pattern: 'tile' },
  { id: 'checker', name: 'Checkerboard', light: ['#f1ede6', '#d9d3c7'], dark: ['#2c2d31', '#3a3b40'], pattern: 'checker' },
  { id: 'concrete', name: 'Polished concrete', light: ['#d5d6d6', '#d5d6d6'], dark: ['#38393b', '#38393b'], pattern: 'none' },
  { id: 'carpet', name: 'Oatmeal carpet', light: ['#e3dccf', '#e3dccf'], dark: ['#403c36', '#403c36'], pattern: 'none' },
  { id: 'terracotta', name: 'Terracotta tile', light: ['#e2b597', '#d29f80'], dark: ['#4d3326', '#5a3d2e'], pattern: 'tile' },
];

export interface Palette { id: string; name: string; mat: Record<Material, string> }
/** Fills for furniture. All light enough for dark labels. */
export const PALETTES: Palette[] = [
  { id: 'pastel', name: 'Pastel', mat: { fabric: '#c8d5f4', wood: '#e8d3ae', metal: '#cfd0d8', light: '#f6e39a', green: '#a9d39f', neutral: '#dcdcdc', soft: '#f3c9c4', white: '#f4f6f8', felt: '#9fcfb0' } },
  { id: 'natural', name: 'Natural', mat: { fabric: '#dccfb9', wood: '#c9a079', metal: '#bdb6aa', light: '#f2dc9b', green: '#9cbf8a', neutral: '#d8d2c8', soft: '#e7d6c3', white: '#f3efe8', felt: '#86b392' } },
  { id: 'scandi', name: 'Scandi', mat: { fabric: '#d5d8dc', wood: '#ecdcc0', metal: '#c4c7cc', light: '#fbefc4', green: '#b5d1a6', neutral: '#e8e8e8', soft: '#efe9e1', white: '#ffffff', felt: '#a6c9b5' } },
  { id: 'mono', name: 'Monochrome', mat: { fabric: '#cfcfcf', wood: '#bdbdbd', metal: '#a9a9a9', light: '#ededed', green: '#c4c4c4', neutral: '#e0e0e0', soft: '#ececec', white: '#fafafa', felt: '#b5b5b5' } },
  { id: 'bold', name: 'Bold', mat: { fabric: '#8db3ff', wood: '#f5b26b', metal: '#b3b7d4', light: '#ffd84d', green: '#7fcc83', neutral: '#e3b8ff', soft: '#ffa8bd', white: '#f4f6f8', felt: '#4fbf89' } },
  { id: 'retro', name: '70s', mat: { fabric: '#eab069', wood: '#c48a56', metal: '#a5c4b6', light: '#f4d35e', green: '#94b67f', neutral: '#dcc8a3', soft: '#ea8f78', white: '#f2e8cf', felt: '#6aa583' } },
  { id: 'coastal', name: 'Coastal', mat: { fabric: '#bfe0ea', wood: '#e9dcc6', metal: '#c9d3da', light: '#fff1b8', green: '#a7d2b0', neutral: '#e1e7ea', soft: '#cde8e4', white: '#fbfdfe', felt: '#8ec6c5' } },
  { id: 'jewel', name: 'Jewel tones', mat: { fabric: '#a9b8f0', wood: '#d9a77e', metal: '#c3b4d6', light: '#f7d774', green: '#8fcfaa', neutral: '#e5c3d6', soft: '#f0a6b8', white: '#f5f3f7', felt: '#6fbf9e' } },
];

const find = <T extends { id: string }>(list: T[], id: string) => list.find(x => x.id === id) ?? list[0];
export const schemeOf = (s: Settings) => find(SCHEMES, s.scheme);
export const fontOf = (s: Settings) => find(FONTS, s.font);
export const floorOf = (s: Settings) => find(FLOORS, s.floor);
export const paletteOf = (s: Settings) => find(PALETTES, s.palette);

// v2: the house style became Berry + Bookish in light mode; older saved choices are dropped.
const KEY = 'room-planner-settings-v2';
export function loadSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULT_SETTINGS; }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}

const fontHref = (q: string) => `https://fonts.googleapis.com/css2?${q}&display=swap`;
function ensureLink(id: string, href: string) {
  let el = document.getElementById(id) as HTMLLinkElement | null;
  if (!el) { el = document.createElement('link'); el.id = id; el.rel = 'stylesheet'; document.head.appendChild(el); }
  if (el.href !== href) el.href = href;
}

/** Loads every font pairing, for previews in the settings panel. */
export const loadAllFonts = () => ensureLink('font-all', fontHref(FONTS.map(f => f.q).join('&')));

// A host page (such as an artifact viewer) may set its own theme; keep it for "system".
const hostTheme = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;

export function applySettings(s: Settings) {
  const root = document.documentElement, st = root.style;
  if (s.theme === 'system') { if (hostTheme) root.setAttribute('data-theme', hostTheme); else root.removeAttribute('data-theme'); }
  else root.setAttribute('data-theme', s.theme);
  const sc = schemeOf(s), fo = fontOf(s), fl = floorOf(s);
  st.setProperty('--band', sc.band);
  st.setProperty('--acc', sc.acc);
  st.setProperty('--font-head', `'${fo.head}', system-ui, sans-serif`);
  st.setProperty('--font-body', `'${fo.body}', system-ui, sans-serif`);
  st.setProperty('--floor', `light-dark(${fl.light[0]}, ${fl.dark[0]})`);
  st.setProperty('--plank', `light-dark(${fl.light[1]}, ${fl.dark[1]})`);
  ensureLink('font-current', fontHref(fo.q));
}
