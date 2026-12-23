/**
 * Small charts built from plain DOM, for the badge's shadow root and the extension pages. They
 * use the theme tokens from theme.ts (--viz-1..4, --green, --muted, --surface), so they follow
 * all five themes. Every number a chart shows is also written out as text next to it, and every
 * label goes through textContent.
 */

export const CHART_CSS = `
  .scale { position: relative; height: 52px; margin: 4px 0 2px; }
  .scale-track {
    position: absolute; left: 0; right: 0; top: 24px; height: 4px; border-radius: 2px;
    background: color-mix(in srgb, var(--line) 50%, var(--surface));
  }
  .scale-tick {
    position: absolute; top: 16px; width: 2px; height: 20px; margin-left: -1px; border-radius: 1px;
    background: var(--muted);
  }
  .scale-tick[data-met] { background: var(--green); }
  .scale-dot {
    position: absolute; top: 19px; width: 10px; height: 10px; margin-left: -7px; border-radius: 50%;
    background: var(--text); border: 2px solid var(--surface);
  }
  .scale-value, .scale-label {
    position: absolute; translate: -50% 0; white-space: nowrap; font-variant-numeric: tabular-nums;
  }
  .scale-value { top: 0; font-size: 12px; font-weight: 600; }
  .scale-label { top: 38px; font-size: 11px; color: var(--muted); }

  .bar { display: flex; gap: 2px; height: 8px; margin: 8px 0 10px; border-radius: 999px; overflow: hidden; }
  .bar-part { min-width: 2px; }
  .bar-part[data-slot="1"], .swatch[data-slot="1"] { background: var(--viz-1); }
  .bar-part[data-slot="2"], .swatch[data-slot="2"] { background: var(--viz-2); }
  .bar-part[data-slot="3"], .swatch[data-slot="3"] { background: var(--viz-3); }
  .bar-part[data-slot="4"], .swatch[data-slot="4"] { background: var(--viz-4); }
  .legend { width: 100%; border-collapse: collapse; font-size: 12px; }
  .legend td { padding: 2px 0; vertical-align: middle; }
  .legend td + td { padding-left: 8px; }
  .legend td:first-child { width: 10px; }
  .legend .amount { font-variant-numeric: tabular-nums; text-align: right; font-weight: 600; }
  .legend .share { font-variant-numeric: tabular-nums; text-align: right; color: var(--muted); min-width: 3.5ch; }
  .swatch { width: 10px; height: 10px; border-radius: 3px; }
  @media (forced-colors: active) {
    .scale-tick, .scale-dot, .scale-track, .bar-part, .swatch { forced-color-adjust: none; }
  }
`;

export interface ScaleMark {
  label: string;
  amountEur: number;
  met: boolean;
}

/** "€50.7k", "€102k": short enough to sit under a tick. */
export function shortEuro(amountEur: number): string {
  const k = amountEur / 1000;
  return `€${k >= 100 ? Math.round(k) : (Math.round(k * 10) / 10).toLocaleString('en-GB')}k`;
}

/** Where a value sits on the scale, in percent, plus the scale's ends. Exported for tests. */
export function scaleRange(values: number[]): { min: number; max: number; at: (v: number) => number } {
  const step = 5000;
  const lo = Math.max(0, Math.floor((Math.min(...values) * 0.9) / step) * step);
  const hi = Math.ceil((Math.max(...values) * 1.06) / step) * step;
  const span = Math.max(hi - lo, step);
  return { min: lo, max: lo + span, at: (v) => ((v - lo) / span) * 100 };
}

/** Labels closer than this (in percent of the width) would overlap, so the later one is dropped. */
const MIN_LABEL_GAP = 16;
/** Ticks closer than this (in percent of the width) look like one, so they are drawn as one. */
const MERGE_GAP = 3;
const clampLabel = (pct: number) => Math.min(94, Math.max(6, pct));

/** "€45.6–45.9k" for a group of nearby thresholds, "€50.7k" for one. */
function groupLabel(amounts: number[]): string {
  const lo = shortEuro(Math.min(...amounts));
  const hi = shortEuro(Math.max(...amounts));
  return lo === hi ? lo : `${lo.slice(0, -1)}–${hi.slice(1)}`;
}

/**
 * Thresholds that sit almost on top of each other, merged into one tick each, in order. Exported
 * for tests.
 */
export function groupMarks(marks: ScaleMark[], at: (v: number) => number): ScaleMark[][] {
  const groups: ScaleMark[][] = [];
  for (const mark of [...marks].sort((a, b) => a.amountEur - b.amountEur)) {
    const last = groups.at(-1);
    if (last && at(mark.amountEur) - at(last[0]!.amountEur) < MERGE_GAP) last.push(mark);
    else groups.push([mark]);
  }
  return groups;
}

/**
 * A number line with the salary as a dot and each threshold as a tick (green when met).
 * Thresholds a few hundred euros apart share one tick and a range label; tick labels that would
 * still collide are left out. The caller lists every threshold as text below it.
 */
export function salaryScale(salaryEur: number, marks: ScaleMark[], doc: Document = document): HTMLElement {
  const { at } = scaleRange([salaryEur, ...marks.map((m) => m.amountEur)]);
  const root = doc.createElement('div');
  root.className = 'scale';
  root.setAttribute('role', 'img');
  root.setAttribute(
    'aria-label',
    `Salary ${shortEuro(salaryEur)} against ${marks.map((m) => `${m.label} ${shortEuro(m.amountEur)}${m.met ? ', met' : ', not met'}`).join('; ')}`,
  );
  const node = (className: string, pct: number, text?: string) => {
    const child = doc.createElement('div');
    child.className = className;
    child.style.setProperty('left', `${pct}%`);
    if (text) child.textContent = text;
    root.append(child);
    return child;
  };

  node('scale-track', 0);
  const labelled: number[] = [];
  for (const group of groupMarks(marks, at)) {
    const pct = at(group[0]!.amountEur);
    const tick = node('scale-tick', pct);
    tick.title = group.map((m) => `${m.label}: ${shortEuro(m.amountEur)}`).join('\n');
    // Green only when every threshold in the group is met.
    if (group.every((m) => m.met)) tick.dataset.met = '';
    if (labelled.every((other) => Math.abs(other - pct) >= MIN_LABEL_GAP)) {
      labelled.push(pct);
      node('scale-label', clampLabel(pct), groupLabel(group.map((m) => m.amountEur)));
    }
  }
  const pct = at(salaryEur);
  node('scale-dot', pct).title = `This job: ${shortEuro(salaryEur)}`;
  node('scale-value', clampLabel(pct), shortEuro(salaryEur));
  return root;
}

export interface BarPart {
  label: string;
  /** Any unit; shares are computed from the sum. */
  value: number;
  /** Text for the amount column, e.g. "€1,020". */
  amount: string;
}

/**
 * One whole split into up to four parts: a thin segmented bar and a legend that names each
 * part with its amount and share, so no part is identified by colour alone.
 */
export function segmentedBar(parts: BarPart[], label: string, doc: Document = document): HTMLElement {
  const shown = parts.filter((p) => p.value > 0).slice(0, 4);
  const total = shown.reduce((sum, p) => sum + p.value, 0);
  const share = (p: BarPart) => `${Math.round((p.value / total) * 100)}%`;
  const root = doc.createElement('div');

  const bar = doc.createElement('div');
  bar.className = 'bar';
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${label}: ${shown.map((p) => `${p.label} ${p.amount} (${share(p)})`).join(', ')}`);
  const legend = doc.createElement('table');
  legend.className = 'legend';
  const cell = (text: string | null, className?: string) => {
    const td = doc.createElement('td');
    if (text) td.textContent = text;
    if (className) td.className = className;
    return td;
  };

  shown.forEach((part, i) => {
    const slot = String(i + 1);
    const segment = doc.createElement('div');
    segment.className = 'bar-part';
    segment.dataset.slot = slot;
    segment.style.setProperty('flex', `${part.value} 1 0`);
    segment.title = `${part.label}: ${part.amount} (${share(part)})`;
    bar.append(segment);

    const swatch = doc.createElement('div');
    swatch.className = 'swatch';
    swatch.dataset.slot = slot;
    swatch.setAttribute('aria-hidden', 'true');
    const first = cell(null);
    first.append(swatch);
    const row = doc.createElement('tr');
    row.append(first, cell(part.label), cell(part.amount, 'amount'), cell(share(part), 'share'));
    legend.append(row);
  });

  root.append(bar, legend);
  return root;
}
