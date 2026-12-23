export type Theme = 'system' | 'light' | 'dark' | 'dim' | 'contrast';

export const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'dim', label: 'Dim' },
  { value: 'contrast', label: 'High contrast' },
];

const LIGHT = `
  color-scheme: light;
  --surface: #fff; --raised: #f6f8fa; --text: #1f2328; --muted: #59636e; --line: #d1d9e0;
  --accent: #0969da; --button: #0969da; --ring: #0969da;
  --shadow: 0 2px 6px rgb(31 35 40 / .12), 0 12px 32px rgb(31 35 40 / .16);
  --green: #1a7f37; --green-bg: #dafbe1; --amber: #9a6700; --amber-bg: #fff8c5;
  --red: #d1242f; --red-bg: #ffebe9; --grey: #59636e; --grey-bg: #eff2f5;
  --viz-1: #257de0; --viz-2: #f47230; --viz-3: #00b894; --viz-4: #f2a600;`;

const DARK = `
  color-scheme: dark;
  --surface: #151b23; --raised: #212830; --text: #f0f6fc; --muted: #9198a1; --line: #3d444d;
  --accent: #4493f8; --button: #1f6feb; --ring: #4493f8;
  --shadow: 0 0 0 1px #3d444d, 0 12px 32px rgb(1 4 9 / .6);
  --green: #3fb950; --green-bg: rgb(46 160 67 / .16); --amber: #d29922; --amber-bg: rgb(187 128 9 / .18);
  --red: #f85149; --red-bg: rgb(248 81 73 / .16); --grey: #9198a1; --grey-bg: rgb(110 118 129 / .2);
  --viz-1: #338ced; --viz-2: #e76624; --viz-3: #00a888; --viz-4: #d28e05;`;

// A softer dark for dim rooms: lower contrast between surface and text, never under 4.5:1.
const DIM = `
  color-scheme: dark;
  --surface: #22272e; --raised: #2d333b; --text: #c5d1de; --muted: #909dab; --line: #444c56;
  --accent: #6cb6ff; --button: #316dca; --ring: #6cb6ff;
  --shadow: 0 0 0 1px #444c56, 0 12px 32px rgb(28 33 40 / .6);
  --green: #6bc46d; --green-bg: rgb(70 149 74 / .18); --amber: #daaa3f; --amber-bg: rgb(174 124 20 / .2);
  --red: #f47067; --red-bg: rgb(229 83 75 / .18); --grey: #909dab; --grey-bg: rgb(99 110 123 / .22);
  --viz-1: #338ced; --viz-2: #e76624; --viz-3: #00a888; --viz-4: #d28e05;`;

// Every text colour is at least 7:1 on its background, and edges are drawn, not shaded.
const CONTRAST = `
  color-scheme: light;
  --surface: #fff; --raised: #e7ecf0; --text: #0e1116; --muted: #3b434c; --line: #20252c;
  --accent: #0349b4; --button: #0349b4; --ring: #0e1116;
  --shadow: 0 0 0 2px #20252c, 0 8px 24px rgb(14 17 22 / .2);
  --green: #055d20; --green-bg: #d2fedb; --amber: #6a3c00; --amber-bg: #fcf7be;
  --red: #a0111f; --red-bg: #fff0ee; --grey: #3b434c; --grey-bg: #e7ecf0;
  --viz-1: #1757ac; --viz-2: #c2500f; --viz-3: #00785c; --viz-4: #8f5e00;`;

/*
 * --viz-1..4 colour the parts of a chart, in this fixed order. They are categorical slots 1-4 of
 * the dataviz reference palette (steps for light and dark surfaces), checked for colour-blind
 * separation on each theme's surface; the high-contrast set is stepped darker to clear 3:1.
 */

/**
 * Colour tokens for every element with a data-theme attribute. "system" follows the operating
 * system's light or dark setting. Shared by the popup and the badge's shadow root.
 */
export const THEME_CSS = `
  [data-theme] {${LIGHT} }
  @media (prefers-color-scheme: dark) { [data-theme="system"] {${DARK} } }
  [data-theme="dark"] {${DARK} }
  [data-theme="dim"] {${DIM} }
  [data-theme="contrast"] {${CONTRAST} }
`;
