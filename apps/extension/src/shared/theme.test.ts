import { TOKENS, type ThemeTokens } from './theme';

type Rgba = [number, number, number, number];

/** Parses "#rrggbb" and "rgb(r g b / a)", the two forms the tokens use. */
function parse(color: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(color);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])];
  throw new Error(`Unknown colour ${color}`);
}

/** A translucent colour painted over an opaque one. */
function over(top: string, bottom: string | Rgba): Rgba {
  const [r, g, b, a] = parse(top);
  const [R, G, B] = typeof bottom === 'string' ? parse(bottom) : bottom;
  return [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.2 contrast ratio. */
export function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every foreground/background pair the extension draws, with its minimum. */
function pairs(t: ThemeTokens, textMin: number): [string, Rgba, Rgba, number][] {
  const on = (fg: string, bg: string) => [over(fg, over(bg, t.surface)), over(bg, t.surface)] as const;
  const list: [string, Rgba, Rgba, number][] = [];
  const text = (name: string, fg: string, bg: string) => list.push([name, ...on(fg, bg), textMin]);
  const edge = (name: string, fg: string, bg: string) => list.push([name, ...on(fg, bg), 3]);
  for (const [name, fg] of Object.entries({ text: t.text, muted: t.muted, accent: t.accent })) {
    text(`${name} on surface`, fg, t.surface);
    text(`${name} on raised`, fg, t.raised);
  }
  for (const tone of ['green', 'amber', 'red', 'grey'] as const) {
    text(`${tone} on surface`, t[tone], t.surface);
    text(`${tone} chip`, t[tone], t[`${tone}Bg`]);
  }
  text('text on amber note', t.text, t.amberBg);
  text('link on amber note', t.accent, t.amberBg);
  text('white on button', '#ffffff', t.button);
  edge('field edge', t.field, t.surface);
  edge('focus ring', t.ring, t.surface);
  // The logo's violet segment is a graphic, so it needs 3:1 to stand out from the panel.
  edge('brand mark', t.brand, t.surface);
  // Every chart names its parts in text beside it, so chart colours need 3:1 only where the theme
  // promises it: high contrast, where each part must also stand out on its own.
  if (textMin > 4.5) t.viz.forEach((v, i) => edge(`chart colour ${i + 1}`, v, t.surface));
  return list;
}

describe.each(Object.entries(TOKENS))('%s theme', (name, tokens) => {
  // The high-contrast theme promises 7:1 (WCAG AAA) for text; the others 4.5:1 (AA).
  const textMin = name === 'contrast' ? 7 : 4.5;
  it.each(pairs(tokens, textMin).map(([label, fg, bg, min]) => [label, min, contrast(fg, bg)] as const))(
    '%s reaches %s:1',
    (_label, min, ratio) => {
      expect(ratio).toBeGreaterThanOrEqual(min);
    },
  );
});
