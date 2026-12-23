/**
 * Icons in the Threshold style (docs/brand.md): filled shapes on a 16-unit grid, square ends,
 * no outlines. Each is decorative (aria-hidden); a control that shows only an icon gets an
 * aria-label, and a word stays wherever the icon alone could be read two ways.
 */
export const ICON_PATHS = {
  /** Save a job. */
  bookmark: 'M4 2h8v12l-4-3-4 3z',
  /** Saved. */
  check: 'M2 8.6 3.6 7l2.9 2.9L12.4 4 14 5.6l-7.5 7.5z',
  /** Opens elsewhere: sources and saved jobs. */
  external: 'M3 3h5v2H5v6h6V8h2v5H3zM9 2h5v5h-2V5.4L8.7 8.7 7.3 7.3 10.6 4H9z',
  /** The user's profile. */
  person: 'M6 2h4v5H6zM3 9h10v5H3z',
  /** Edit. */
  pencil: 'M10.4 2.2l3.4 3.4-7.6 7.6H2.8V9.8z',
  /** Alerts on rule changes. */
  bell: 'M4 6.5a4 4 0 0 1 8 0V10l1.5 2h-11L4 10zM6.5 13h3v1.5h-3z',
} as const;

export type IconName = keyof typeof ICON_PATHS;

/** An icon as static SVG markup, for the badge's DOM. */
export function iconSvg(name: IconName, size = 14): string {
  return `<svg class="icon" viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path d="${ICON_PATHS[name]}" fill="currentColor"/></svg>`;
}
