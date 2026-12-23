export type Theme = 'system' | 'light' | 'dark' | 'dim' | 'contrast';

export const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'dim', label: 'Dim' },
  { value: 'contrast', label: 'High contrast' },
];

/**
 * The colour tokens of one theme. theme.test.ts checks every pair the UI draws against WCAG 2.2
 * contrast minimums (4.5:1 for text, 3:1 for control edges and chart marks; 7:1 for text in the
 * high-contrast theme), so a new palette has to pass the same checks.
 */
export interface ThemeTokens {
  scheme: 'light' | 'dark';
  surface: string;
  raised: string;
  text: string;
  muted: string;
  /** Dividers and card edges: decoration, no contrast minimum. */
  line: string;
  /** Edges of inputs, selects and other controls: 3:1 against the surface. */
  field: string;
  accent: string;
  /** Background of primary buttons, under white text. */
  button: string;
  ring: string;
  /** The violet of the logo's segment past the threshold line: the mark and small brand accents only. */
  brand: string;
  shadow: string;
  green: string;
  greenBg: string;
  amber: string;
  amberBg: string;
  red: string;
  redBg: string;
  grey: string;
  greyBg: string;
  viz: [string, string, string, string];
}

/*
 * viz 1-4 colour the parts of a chart, in this fixed order. They are categorical slots 1-4 of the
 * dataviz reference palette (steps for light and dark surfaces), checked for colour-blind
 * separation on each theme's surface; the high-contrast set is stepped darker to clear 3:1.
 */
export const TOKENS: Record<Exclude<Theme, 'system'>, ThemeTokens> = {
  light: {
    scheme: 'light',
    surface: '#ffffff', raised: '#f4f3f7', text: '#16141f', muted: '#55536a', line: '#e3e1ea', field: '#858398',
    accent: '#4f2fe0', button: '#5b3cf0', ring: '#5b3cf0', brand: '#5b3cf0',
    shadow: '0 2px 6px rgb(22 20 31 / .12), 0 12px 32px rgb(22 20 31 / .16)',
    // Green and amber are a step darker than the chart marks so that they read as text on their chips.
    green: '#116329', greenBg: '#dafbe1', amber: '#7d4e00', amberBg: '#fff8c5',
    red: '#d1242f', redBg: '#ffebe9', grey: '#59636e', greyBg: '#eff2f5',
    viz: ['#257de0', '#f47230', '#00b894', '#f2a600'],
  },
  dark: {
    scheme: 'dark',
    surface: '#1a1924', raised: '#262532', text: '#f3f2f7', muted: '#a3a1b3', line: '#3b3949', field: '#6d6a80',
    accent: '#a99bff', button: '#5b3cf0', ring: '#a99bff', brand: '#8f7dff',
    shadow: '0 0 0 1px #3b3949, 0 12px 32px rgb(6 5 12 / .6)',
    green: '#3fb950', greenBg: 'rgb(46 160 67 / .16)', amber: '#d29922', amberBg: 'rgb(187 128 9 / .18)',
    red: '#ff7b72', redBg: 'rgb(248 81 73 / .16)', grey: '#9198a1', greyBg: 'rgb(110 118 129 / .2)',
    viz: ['#338ced', '#e76624', '#00a888', '#d28e05'],
  },
  // A softer dark for dim rooms: lower contrast between surface and text, never under 4.5:1.
  dim: {
    scheme: 'dark',
    surface: '#24232f', raised: '#2f2e3b', text: '#cbc9d6', muted: '#9b99ab', line: '#45435a', field: '#737088',
    accent: '#b0a5ff', button: '#5b3cf0', ring: '#b0a5ff', brand: '#9a8bff',
    shadow: '0 0 0 1px #45435a, 0 12px 32px rgb(20 19 28 / .6)',
    green: '#6bc46d', greenBg: 'rgb(70 149 74 / .18)', amber: '#daaa3f', amberBg: 'rgb(174 124 20 / .2)',
    red: '#ff938a', redBg: 'rgb(229 83 75 / .18)', grey: '#a0abb8', greyBg: 'rgb(99 110 123 / .22)',
    viz: ['#338ced', '#e76624', '#00a888', '#d28e05'],
  },
  // Every text colour is at least 7:1 on its background, and edges are drawn, not shaded.
  contrast: {
    scheme: 'light',
    surface: '#ffffff', raised: '#ebe9f1', text: '#0d0c14', muted: '#36344a', line: '#1d1b29', field: '#1d1b29',
    accent: '#3311b0', button: '#3d1fcc', ring: '#0d0c14', brand: '#3d1fcc',
    shadow: '0 0 0 2px #1d1b29, 0 8px 24px rgb(13 12 20 / .2)',
    green: '#055d20', greenBg: '#d2fedb', amber: '#6a3c00', amberBg: '#fcf7be',
    red: '#a0111f', redBg: '#fff0ee', grey: '#3b434c', greyBg: '#e7ecf0',
    viz: ['#1757ac', '#c2500f', '#00785c', '#8f5e00'],
  },
};

function css(t: ThemeTokens): string {
  return `
  color-scheme: ${t.scheme};
  --surface: ${t.surface}; --raised: ${t.raised}; --text: ${t.text}; --muted: ${t.muted}; --line: ${t.line}; --field: ${t.field};
  --accent: ${t.accent}; --button: ${t.button}; --ring: ${t.ring}; --brand: ${t.brand};
  --shadow: ${t.shadow};
  --green: ${t.green}; --green-bg: ${t.greenBg}; --amber: ${t.amber}; --amber-bg: ${t.amberBg};
  --red: ${t.red}; --red-bg: ${t.redBg}; --grey: ${t.grey}; --grey-bg: ${t.greyBg};
  --viz-1: ${t.viz[0]}; --viz-2: ${t.viz[1]}; --viz-3: ${t.viz[2]}; --viz-4: ${t.viz[3]};`;
}

/**
 * Colour tokens for every element with a data-theme attribute. "system" follows the operating
 * system's light or dark setting. Shared by the popup and the badge's shadow root.
 */
export const THEME_CSS = `
  [data-theme] {${css(TOKENS.light)} }
  @media (prefers-color-scheme: dark) { [data-theme="system"] {${css(TOKENS.dark)} } }
  [data-theme="dark"] {${css(TOKENS.dark)} }
  [data-theme="dim"] {${css(TOKENS.dim)} }
  [data-theme="contrast"] {${css(TOKENS.contrast)} }
`;
