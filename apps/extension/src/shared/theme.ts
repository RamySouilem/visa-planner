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
    surface: '#ffffff', raised: '#f6f8fa', text: '#1f2328', muted: '#59636e', line: '#d1d9e0', field: '#818b98',
    accent: '#0969da', button: '#0969da', ring: '#0969da',
    shadow: '0 2px 6px rgb(31 35 40 / .12), 0 12px 32px rgb(31 35 40 / .16)',
    // Green and amber are a step darker than the chart marks so that they read as text on their chips.
    green: '#116329', greenBg: '#dafbe1', amber: '#7d4e00', amberBg: '#fff8c5',
    red: '#d1242f', redBg: '#ffebe9', grey: '#59636e', greyBg: '#eff2f5',
    viz: ['#257de0', '#f47230', '#00b894', '#f2a600'],
  },
  dark: {
    scheme: 'dark',
    surface: '#151b23', raised: '#212830', text: '#f0f6fc', muted: '#9198a1', line: '#3d444d', field: '#656c76',
    accent: '#58a6ff', button: '#1f6feb', ring: '#58a6ff',
    shadow: '0 0 0 1px #3d444d, 0 12px 32px rgb(1 4 9 / .6)',
    green: '#3fb950', greenBg: 'rgb(46 160 67 / .16)', amber: '#d29922', amberBg: 'rgb(187 128 9 / .18)',
    red: '#ff7b72', redBg: 'rgb(248 81 73 / .16)', grey: '#9198a1', greyBg: 'rgb(110 118 129 / .2)',
    viz: ['#338ced', '#e76624', '#00a888', '#d28e05'],
  },
  // A softer dark for dim rooms: lower contrast between surface and text, never under 4.5:1.
  dim: {
    scheme: 'dark',
    surface: '#22272e', raised: '#2d333b', text: '#c5d1de', muted: '#909dab', line: '#444c56', field: '#6e7681',
    accent: '#6cb6ff', button: '#316dca', ring: '#6cb6ff',
    shadow: '0 0 0 1px #444c56, 0 12px 32px rgb(28 33 40 / .6)',
    green: '#6bc46d', greenBg: 'rgb(70 149 74 / .18)', amber: '#daaa3f', amberBg: 'rgb(174 124 20 / .2)',
    red: '#ff938a', redBg: 'rgb(229 83 75 / .18)', grey: '#a0abb8', greyBg: 'rgb(99 110 123 / .22)',
    viz: ['#338ced', '#e76624', '#00a888', '#d28e05'],
  },
  // Every text colour is at least 7:1 on its background, and edges are drawn, not shaded.
  contrast: {
    scheme: 'light',
    surface: '#ffffff', raised: '#e7ecf0', text: '#0e1116', muted: '#3b434c', line: '#20252c', field: '#20252c',
    accent: '#023b95', button: '#0349b4', ring: '#0e1116',
    shadow: '0 0 0 2px #20252c, 0 8px 24px rgb(14 17 22 / .2)',
    green: '#055d20', greenBg: '#d2fedb', amber: '#6a3c00', amberBg: '#fcf7be',
    red: '#a0111f', redBg: '#fff0ee', grey: '#3b434c', greyBg: '#e7ecf0',
    viz: ['#1757ac', '#c2500f', '#00785c', '#8f5e00'],
  },
};

function css(t: ThemeTokens): string {
  return `
  color-scheme: ${t.scheme};
  --surface: ${t.surface}; --raised: ${t.raised}; --text: ${t.text}; --muted: ${t.muted}; --line: ${t.line}; --field: ${t.field};
  --accent: ${t.accent}; --button: ${t.button}; --ring: ${t.ring};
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
