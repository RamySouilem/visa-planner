/**
 * The Visa Planner mark: a pay bar running through an upright threshold line. The segment past
 * the line is the brand violet (--brand); the rest is drawn in the text colour, so the mark
 * follows every theme. Drawn on a 100-unit grid; the full guidelines are in docs/brand.md.
 */
export const MARK_PARTS = {
  before: { x: 4, y: 32, width: 30, height: 36 },
  line: { x: 42, y: 6, width: 14, height: 88 },
  past: { x: 64, y: 32, width: 32, height: 36 },
} as const;

const rect = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

/** The mark as static SVG markup, decorative: the name always sits beside it in text. */
export const MARK_SVG =
  `<svg class="mark" viewBox="0 0 100 100" width="16" height="16" aria-hidden="true" focusable="false">` +
  rect(MARK_PARTS.before, 'currentColor') +
  rect(MARK_PARTS.line, 'currentColor') +
  rect(MARK_PARTS.past, 'var(--brand)') +
  `</svg>`;

/** Atkinson Hyperlegible Next, bundled (OFL 1.1, public/fonts/OFL.txt), with system fallbacks. */
export const FONT_FAMILY = `"Atkinson Hyperlegible Next", system-ui, -apple-system, "Segoe UI", sans-serif`;

/** The @font-face rule for the bundled font, at the given URL. */
export function fontFace(url: string): string {
  return `@font-face { font-family: "Atkinson Hyperlegible Next"; src: url("${url}") format("woff2"); font-weight: 200 800; font-style: normal; font-display: swap; }`;
}
