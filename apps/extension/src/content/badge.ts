import { FONT_FAMILY, MARK_SVG } from '../shared/brand';
import { CHART_CSS, salaryScale, segmentedBar } from '../shared/charts';
import { iconSvg } from '../shared/icons';
import { parseSalary } from '../shared/parse';
import { THEME_CSS, type Theme } from '../shared/theme';
import { LOADING_VIEW, type BadgeView, type SalaryUsedView, type SalaryView } from './view';

const STYLE = `
  :host { all: initial; }
  ${THEME_CSS}
  ${CHART_CSS}
  .wrap {
    position: fixed; right: 16px; bottom: var(--bottom, 16px); z-index: 2147483647;
    /* The badge comes first in the DOM, so Tab goes from it into the open panel; the panel is drawn above it. */
    display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 8px;
    font: 13px/1.45 ${FONT_FAMILY}; color: var(--text);
  }
  [data-tone="green"] { --tone: var(--green); --tone-bg: var(--green-bg); }
  [data-tone="amber"] { --tone: var(--amber); --tone-bg: var(--amber-bg); }
  [data-tone="red"] { --tone: var(--red); --tone-bg: var(--red-bg); }
  [data-tone="grey"] { --tone: var(--grey); --tone-bg: var(--grey-bg); }
  button, input { font: inherit; color: inherit; }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
  .sr-only {
    position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
    clip-path: inset(50%); white-space: nowrap; border: 0;
  }
  ::selection { background: color-mix(in srgb, var(--accent) 25%, transparent); }

  .badge {
    display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 14px 0 12px;
    border: 0; border-radius: 999px; background: var(--surface); box-shadow: var(--shadow);
    cursor: pointer; white-space: nowrap; transition: transform 150ms cubic-bezier(.16, 1, .3, 1);
  }
  .badge:hover { transform: translateY(-1px); }
  .badge:active { transform: none; }
  .mark { display: block; flex: none; color: var(--text); }
  .icon { display: inline-block; flex: none; vertical-align: -2px; }
  .with-icon { display: flex; align-items: center; gap: 6px; }
  .icon-button { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 6px; color: var(--muted); }
  .icon-button:hover { background: var(--raised); color: var(--text); }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--tone); flex: none; }
  .label { font-weight: 600; }
  .detail { color: var(--muted); font-variant-numeric: tabular-nums; }

  .panel {
    width: 380px; max-height: min(70vh, 600px); overflow: auto; overscroll-behavior: contain;
    background: var(--surface); border-radius: 12px; box-shadow: var(--shadow);
    transition: opacity 160ms cubic-bezier(.16, 1, .3, 1), translate 160ms cubic-bezier(.16, 1, .3, 1);
    scrollbar-width: thin; scrollbar-color: var(--line) transparent;
  }
  @starting-style { .panel { opacity: 0; translate: 0 6px; } }
  .panel[hidden] { display: none; }
  @media (prefers-reduced-motion: reduce) { .badge, .panel, .chevron, .panel > section { transition: none; } }

  /* Skeleton while the first check runs: the shape of the result, so it doesn't jump in. */
  .bone { height: 10px; border-radius: 4px; background: color-mix(in srgb, var(--muted) 18%, transparent); }
  .bone + .bone { margin-top: 8px; }
  .bone.tall { height: 18px; }
  .work { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 4px; }
  .work li { display: flex; align-items: center; gap: 8px; }
  .work .dot { --tone: var(--muted); }
  /* A recheck keeps the last result on screen, dimmed, until the new one arrives. */
  .panel > section { transition: opacity 120ms linear; }
  .panel[aria-busy="true"] > section:not(.keep) { opacity: .5; }
  @media (prefers-reduced-motion: no-preference) {
    .bone, .work .dot, [data-busy] .badge .dot { animation: pulse 1.2s ease-in-out infinite; }
    .work li:nth-child(2) .dot { animation-delay: .2s; }
    .work li:nth-child(3) .dot { animation-delay: .4s; }
  }
  @keyframes pulse { 50% { opacity: .4; } }

  .head { display: flex; align-items: flex-start; gap: 8px; padding: 14px 12px 12px 16px; }
  .head + section { border-top: 1px solid var(--line); }
  h2:focus { outline: none; }
  .title { flex: 1; min-width: 0; }
  .brand { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 12px; font-weight: 700; }
  .brand .mark { width: 14px; height: 14px; }
  h2 { margin: 0; font-size: 15px; line-height: 1.3; font-weight: 600; text-wrap: balance; }
  h3 { margin: 0 0 6px; font-size: 12px; font-weight: 600; color: var(--muted); }
  .close {
    display: grid; place-items: center; width: 28px; height: 28px; margin: -4px 0 0; padding: 0;
    border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer;
  }
  .close:hover { background: var(--raised); color: var(--text); }
  .chip {
    display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;
    color: var(--tone); background: var(--tone-bg); white-space: nowrap;
  }
  .heading { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }

  section { padding: 12px 16px; }
  section + section { border-top: 1px solid var(--line); }
  p { margin: 0; }
  .muted { color: var(--muted); }
  .small { font-size: 12px; }

  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0; }
  dt { font-size: 12px; color: var(--muted); }
  dd { margin: 0; }
  .value { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }

  .routes { list-style: none; margin: 0 -8px; padding: 0; }
  summary {
    display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px;
    list-style: none; cursor: pointer;
  }
  summary::-webkit-details-marker { display: none; }
  summary:hover { background: var(--raised); }
  .chevron { flex: none; color: var(--muted); transition: rotate 150ms cubic-bezier(.16, 1, .3, 1); }
  details[open] .chevron { rotate: 90deg; }
  .route-name { flex: 1; font-weight: 600; }
  .route-body { padding: 0 8px 8px 30px; }
  ul.reasons, ul.list { margin: 4px 0 0; padding-left: 16px; list-style: disc; }
  li + li { margin-top: 2px; }
  li::marker { color: var(--muted); }

  form { display: flex; gap: 8px; margin-top: 10px; }
  input {
    flex: 1; min-width: 0; height: 32px; padding: 0 10px; border: 1px solid var(--field); border-radius: 6px;
    background: var(--surface); font-variant-numeric: tabular-nums; caret-color: var(--accent);
  }
  input::placeholder { color: var(--muted); }
  input:focus-visible { outline-offset: 0; border-color: var(--ring); }
  .primary {
    height: 32px; padding: 0 14px; border: 0; border-radius: 6px; cursor: pointer;
    background: var(--button); color: #fff; font-weight: 600;
  }
  .primary:hover { filter: brightness(1.08); }

  a, .link { color: var(--accent); text-underline-offset: 2px; }
  .link { padding: 0; border: 0; background: none; cursor: pointer; font-weight: 600; }
  .link:hover { text-decoration: underline; }
  .profile { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .error { margin-bottom: 8px; }

  .gap { display: flex; gap: 8px; align-items: baseline; font-weight: 600; }
  .gap .dot { translate: 0 -1px; }
  .gap .progress { margin-left: auto; font-weight: 400; white-space: nowrap; }
  .sources { margin: 0 -8px; }
  .sources summary { padding: 4px 8px; font-size: 12px; font-weight: 600; color: var(--muted); }
  .sources .list { margin: 4px 8px 0; }
  .more { margin: 0 -8px; }
  .more summary { font-size: 12px; color: var(--muted); padding: 4px 8px; }
  .more .thresholds { margin: 0 8px; width: calc(100% - 16px); }
  .basis { margin-top: 4px; }
  .thresholds { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 4px; }
  .thresholds th, .thresholds td { padding: 3px 0; vertical-align: baseline; text-align: left; font-weight: 400; }
  .thresholds td { padding-left: 8px; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .thresholds .met { color: var(--green); font-weight: 600; }
  .thresholds .short { color: var(--muted); }
  .breakdown-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .breakdown-head h3 { margin: 0; }
  .category { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; font-size: 12px; }
  select {
    height: 32px; padding: 0 8px; border: 1px solid var(--field); border-radius: 6px;
    background: var(--surface); color: var(--text); font: inherit; font-size: 13px;
  }
  select:focus-visible { outline-offset: 0; border-color: var(--ring); }
  .save { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .save .primary { display: inline-flex; align-items: center; gap: 6px; }
  .saved-mark { color: var(--green); font-weight: 600; }
  .save .link, .save .primary { flex: none; white-space: nowrap; }
  .suggestion-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-top: 10px; }
  .suggestion-row .link { flex: none; white-space: nowrap; }
  .suggestion-row p { margin: 0; }
  .salary-used { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .salary-used .icon-button { flex: none; margin: -4px 0; }
  .salary-used .link.small { flex: none; white-space: nowrap; }
  .salary-text { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; }
  .salary-amount { font-weight: 600; font-variant-numeric: tabular-nums; }
  form.salary-edit { flex: 1; margin: 0; align-items: center; }
`;

const CHEVRON_ICON = `<svg class="chevron" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CLOSE_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | null, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** Whether the ad on screen is in the user's saved jobs. */
export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string };

export interface BadgeHandle {
  host: HTMLElement;
  update(view: BadgeView): void;
  /** Dims the result on screen while a recheck runs; the next update clears it. */
  setBusy(): void;
  setSave(state: SaveState): void;
  setTheme(theme: Theme): void;
  remove(): void;
}

/**
 * Renders the badge and its panel in a shadow root, so the job site's CSS cannot restyle it and
 * ours cannot leak into the page. All text goes through textContent.
 */
export interface BadgeActions {
  /** The user entered a salary; null goes back to the ad's own figure. */
  onSalary(annualEur: number | null): void;
  /** The user corrected the job category: an ISCO-08 code, or null for "none of these". */
  onCategory(isco08Code: string | null): void;
  onOpenSettings(): void;
  onSave(): void;
  onOpenSaved(): void;
}

export interface BadgeOptions {
  /** Distance from the bottom of the window, to stay clear of a site's own bottom bar. */
  bottomPx?: number;
}

/** Marks a control so focus can return to its replacement after a re-render. */
const FOCUS_KEY = 'focusKey';
function focusKey<T extends HTMLElement>(node: T, key: string): T {
  node.dataset[FOCUS_KEY] = key;
  return node;
}

export function mountBadge(actions: BadgeActions, doc: Document = document, options: BadgeOptions = {}): BadgeHandle {
  const host = doc.createElement('visa-planner-badge');
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = STYLE;
  const wrap = el('div', null, 'wrap');
  wrap.dataset.theme = 'system';
  if (options.bottomPx !== undefined) wrap.style.setProperty('--bottom', `${options.bottomPx}px`);
  const panel = el('div', null, 'panel');
  panel.id = 'panel';
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-labelledby', 'panel-title');
  const button = el('button', null, 'badge');
  button.type = 'button';
  button.setAttribute('aria-controls', 'panel');
  button.setAttribute('aria-expanded', 'false');
  // Results arrive after the page has loaded; a screen reader hears each one once, politely.
  const status = el('div', null, 'sr-only');
  status.setAttribute('role', 'status');
  let announced = '';
  const announce = (text: string) => {
    if (text === announced) return;
    announced = text;
    status.textContent = text;
  };

  const toggle = (open: boolean) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => toggle(button.getAttribute('aria-expanded') !== 'true'));
  wrap.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      toggle(false);
      button.focus();
    }
  });

  // A control that went away while a check runs (the category picker, say) gets focus back when
  // the result brings it back, as long as the user has not moved on from the panel title.
  let parkedKey: string | undefined;
  /**
   * Replaces part of the panel without dropping keyboard focus: the control that had focus is
   * focused again in the new content, or the panel title if that control is gone.
   */
  const keepFocus = (container: HTMLElement, render: () => void) => {
    const active = root.activeElement;
    const had = active instanceof HTMLElement && container.contains(active) ? active : null;
    const key = had?.dataset[FOCUS_KEY] ?? (had?.id === 'panel-title' ? parkedKey : undefined);
    // Sections the user opened stay open.
    const open = new Set(Array.from(container.querySelectorAll<HTMLDetailsElement>('details[open][data-key]'), (d) => d.dataset.key));
    render();
    for (const details of container.querySelectorAll<HTMLDetailsElement>('details[data-key]')) {
      if (open.has(details.dataset.key)) details.open = true;
    }
    if (!had) return;
    const same = Array.from(container.querySelectorAll<HTMLElement>('[data-focus-key]')).find((node) => key && node.dataset[FOCUS_KEY] === key);
    parkedKey = same ? undefined : key;
    (same ?? panel.querySelector<HTMLElement>('#panel-title'))?.focus();
  };

  // The save section outlives panel re-renders, so its state survives a recheck.
  const saveSection = el('section');
  let saveState: SaveState = { kind: 'idle' };
  const setSave = (state: SaveState) => {
    saveState = state;
    keepFocus(saveSection, () => saveSection.replaceChildren(...renderSave(saveState, actions)));
    if (state.kind === 'saved') announce('Job saved');
    else if (state.kind === 'error') announce(state.message);
  };
  setSave(saveState);

  const setBusy = () => {
    wrap.dataset.busy = '';
    panel.setAttribute('aria-busy', 'true');
  };

  const update = (view: BadgeView) => {
    delete wrap.dataset.busy;
    panel.removeAttribute('aria-busy');
    wrap.dataset.tone = view.tone;
    const dot = el('span', null, 'dot');
    const mark = el('span');
    mark.innerHTML = MARK_SVG; // static markup from brand.ts, no page or API text
    button.replaceChildren(...mark.childNodes, dot, el('span', view.label, 'label'));
    if (view.detail) button.append(el('span', view.detail, 'detail'));
    keepFocus(panel, () =>
      panel.replaceChildren(...renderPanel(view, actions, () => {
        toggle(false);
        button.focus();
      }, saveSection, announce)),
    );
    if (view !== LOADING_VIEW) announce(`Visa Planner: ${view.label}${view.detail ? `, ${view.detail}` : ''}`);
  };

  wrap.append(button, panel, status);
  root.append(style, wrap);
  doc.body.append(host);
  update(LOADING_VIEW);
  return { host, update, setBusy, setSave, setTheme: (theme) => (wrap.dataset.theme = theme), remove: () => host.remove() };
}

function renderPanel(
  view: BadgeView,
  actions: BadgeActions,
  onClose: () => void,
  saveSection: HTMLElement,
  announce: (text: string) => void,
): Node[] {
  const header = el('div', null, 'head');
  const title = el('div', null, 'title');
  const heading = el('div', null, 'heading');
  const h2 = el('h2', view.headline);
  h2.id = 'panel-title';
  // Focus lands here when the control that had it disappears in a re-render.
  h2.tabIndex = -1;
  heading.append(h2);
  // The header stays short: the route and its status. Reasons and the law are in "Routes checked".
  if (view.best) heading.append(el('span', view.best.status, 'chip'));
  const brand = el('div', null, 'brand');
  brand.innerHTML = MARK_SVG; // static markup from brand.ts, no page or API text
  brand.append(el('span', 'Visa Planner'));
  title.append(brand, heading);
  const close = focusKey(el('button', null, 'close'), 'close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close Visa Planner');
  close.innerHTML = CLOSE_ICON; // static markup, no page or API text
  close.addEventListener('click', onClose);
  header.append(title, close);
  const nodes: Node[] = [header];

  if (view.loading) nodes.push(loadingSection(view.loading));
  if (view.message) nodes.push(section(el('p', view.message)));
  if (view.error) nodes.push(section(el('p', view.error, 'error'), settingsButton('Settings', actions)));

  if (view.needsSalary) nodes.push(renderSalaryForm(view, actions, announce));

  const used = view.salaryUsed ? salaryUsedRow(view.salaryUsed, actions) : null;
  if (view.salary) nodes.push(salarySection(view.salary, used));
  else if (used) nodes.push(section(used));

  if (view.figures.length > 0) {
    const list = el('dl');
    for (const figure of view.figures) {
      const item = el('div');
      const dd = el('dd');
      dd.append(el('div', figure.value, 'value'), el('div', figure.detail, 'muted small'));
      item.append(el('dt', figure.label), dd);
      list.append(item);
    }
    nodes.push(section(list));
  }

  if (view.breakdown) {
    const head = el('div', null, 'breakdown-head');
    head.append(el('h3', view.breakdown.label), el('span', view.breakdown.total, 'muted small'));
    const children: Node[] = [head, segmentedBar(view.breakdown.parts, view.breakdown.label)];
    if (view.breakdown.note) children.push(el('p', view.breakdown.note, 'muted small'));
    nodes.push(section(...children));
  }

  const routes = view.best ? [view.best, ...view.routes] : view.routes;
  if (routes.length > 0) {
    const list = el('ul', null, 'routes');
    for (const route of routes) {
      const details = el('details');
      details.dataset.key = `route:${route.name}`;
      const summary = focusKey(el('summary'), `route:${route.name}`);
      const chip = el('span', route.status, 'chip');
      chip.dataset.tone = route.tone;
      summary.innerHTML = CHEVRON_ICON; // static markup, no page or API text
      summary.append(el('span', route.name, 'route-name'), chip);
      const body = el('div', null, 'route-body');
      if (route.reasons.length > 0) body.append(textList(route.reasons, 'reasons'));
      body.append(el('div', route.legalBasis, 'muted small basis'));
      details.append(summary, body);
      const item = el('li');
      item.append(details);
      list.append(item);
    }
    nodes.push(section(el('h3', 'Routes'), list));
  }

  if (view.saveable) nodes.push(saveSection);

  if (view.notes.length > 0 || view.category) {
    const children: Node[] = [el('h3', 'From the ad')];
    if (view.notes.length > 0) children.push(textList(view.notes, 'list small'));
    if (view.category) children.push(categoryPicker(view.category, actions));
    nodes.push(section(...children));
  }

  const safeSources = view.sources.filter((s) => s.url.startsWith('https://'));
  if (safeSources.length > 0) {
    const list = el('ul', null, 'list small');
    for (const source of safeSources) {
      const link = el('a', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      // Opens in a new tab: said by the icon, and to screen readers by the hidden word.
      link.insertAdjacentHTML('beforeend', ' ' + iconSvg('external', 12)); // static markup from icons.ts
      link.append(el('span', ' (new tab)', 'sr-only'));
      const item = el('li');
      item.append(link);
      list.append(item);
    }
    // Folded: every figure is cited, but few readers open the citations.
    const details = el('details', null, 'sources');
    details.dataset.key = 'sources';
    const summary = focusKey(el('summary'), 'sources');
    summary.innerHTML = CHEVRON_ICON; // static markup, no page or API text
    summary.append(el('span', `Sources (${safeSources.length})`));
    details.append(summary, list);
    nodes.push(section(details));
  }

  if (view.profile) {
    const row = el('div', null, 'profile');
    const text = el('p', null, 'small with-icon');
    text.innerHTML = iconSvg('person'); // static markup from icons.ts
    text.append(el('span', `Checked for: ${view.profile}`));
    const edit = settingsButton('', actions);
    edit.classList.add('icon-button');
    edit.innerHTML = iconSvg('pencil'); // static markup from icons.ts
    edit.setAttribute('aria-label', 'Edit your profile in Settings');
    edit.title = 'Edit profile';
    row.append(text, edit);
    nodes.push(section(row));
  }

  if (view.disclaimer) nodes.push(section(el('p', view.disclaimer, 'muted small')));
  return nodes;
}

/**
 * The salary the check used, with where it came from and a pencil to correct it. The pencil
 * swaps the line for a field holding the figure; Check rechecks, Escape or the cross puts the
 * line back.
 */
function salaryUsedRow(used: SalaryUsedView, actions: BadgeActions): HTMLElement {
  const row = el('div', null, 'salary-used');
  const show = (focus: boolean) => {
    const text = el('p', null, 'salary-text');
    text.append(el('span', used.amount, 'salary-amount'));
    if (used.source) {
      const source = el('span', used.source, 'muted small');
      if (used.range) {
        source.title = used.range;
        source.append(el('span', ` (${used.range})`, 'sr-only'));
      }
      text.append(source);
    }
    const controls: Node[] = [];
    if (used.ad) {
      const ad = used.ad;
      const back = focusKey(el('button', `Ad: ${ad.amount}`, 'link small'), 'salary-ad');
      back.type = 'button';
      back.setAttribute('aria-label', `Use the ad's salary, ${ad.amount}`);
      back.addEventListener('click', () => actions.onSalary(null));
      controls.push(back);
    }
    const edit = focusKey(el('button', null, 'link icon-button'), 'salary-edit');
    edit.type = 'button';
    edit.innerHTML = iconSvg('pencil'); // static markup from icons.ts
    edit.setAttribute('aria-label', 'Edit salary');
    edit.title = 'Edit salary';
    edit.addEventListener('click', () => editing());
    controls.push(edit);
    row.replaceChildren(text, ...controls);
    if (focus) edit.focus();
  };
  const editing = () => {
    const form = el('form', null, 'salary-edit');
    form.setAttribute('aria-label', 'Edit salary');
    const input = focusKey(el('input'), 'salary-edit');
    acceptSalaryText(input);
    input.value = String(used.annualEur);
    input.setAttribute('aria-label', 'Annual gross salary in euros');
    const submit = focusKey(el('button', 'Check', 'primary'), 'salary-edit');
    submit.type = 'submit';
    const cancel = el('button', null, 'link icon-button');
    cancel.type = 'button';
    cancel.innerHTML = CLOSE_ICON; // static markup, no page or API text
    cancel.setAttribute('aria-label', 'Cancel');
    cancel.title = 'Cancel';
    cancel.addEventListener('click', () => show(true));
    form.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // Escape leaves the field, not the whole panel.
      event.stopPropagation();
      show(true);
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = readSalary(input);
      if (value === null) return;
      if (value === used.annualEur) return show(true);
      // Shown at once as the figure in use; the result catches up when the recheck answers.
      used = { annualEur: value, amount: `${euro.format(value)} / yr`, source: 'Yours', range: null, ad: null };
      show(true);
      actions.onSalary(value);
    });
    form.append(input, submit, cancel);
    row.replaceChildren(form);
    input.focus();
    input.select();
  };
  show(false);
  return row;
}

function salarySection(salary: SalaryView, used: HTMLElement | null): HTMLElement {
  const gap = el('p', null, 'gap');
  gap.dataset.tone = salary.tone;
  gap.append(el('span', null, 'dot'), el('span', salary.summary));
  if (salary.progress) gap.append(el('span', ', ', 'sr-only'), el('span', salary.progress, 'muted small progress'));
  // The scale shows each amount once; the names and gaps fold away under it.
  const table = el('table', null, 'thresholds');
  for (const row of salary.rows) {
    const tr = el('tr');
    const name = el('th', row.label);
    name.scope = 'row';
    tr.append(name, el('td', row.amount), el('td', row.status, row.met ? 'met' : 'short'));
    table.append(tr);
  }
  const more = el('details', null, 'more');
  more.dataset.key = 'thresholds';
  const summary = focusKey(el('summary'), 'thresholds');
  summary.innerHTML = CHEVRON_ICON; // static markup, no page or API text
  summary.append(el('span', `Thresholds (${salary.rows.length})`));
  more.append(summary, table);
  return section(...(used ? [used] : []), gap, salaryScale(salary.salaryEur, salary.marks), more);
}

function categoryPicker(category: NonNullable<BadgeView['category']>, actions: BadgeActions): HTMLElement {
  const wrap = el('label', null, 'category');
  const select = focusKey(el('select'), 'category');
  for (const option of category.options) {
    const node = el('option', option.label);
    node.value = option.value;
    node.selected = option.value === category.selected;
    select.append(node);
  }
  select.addEventListener('change', () => actions.onCategory(select.value === '' ? null : select.value));
  wrap.append(el('span', category.corrected ? 'Job category, your pick' : 'Job category', 'muted'), select);
  return wrap;
}

/**
 * The salary field for an ad without one. With a suggestion, the field shows it as a placeholder;
 * Tab in the empty field fills it in once (the next Tab moves on as usual), and a button accepts
 * it and checks. Nothing is checked until the user submits or presses the button.
 */
function renderSalaryForm(view: BadgeView, actions: BadgeActions, announce: (text: string) => void): HTMLElement {
  const suggestion = view.salarySuggestion;
  const form = el('form');
  const input = el('input');
  acceptSalaryText(input);
  input.placeholder = suggestion ? `${suggestion.amount} typical` : 'e.g. 60000';
  input.setAttribute('aria-label', 'Annual gross salary in euros');
  const submit = el('button', 'Check', 'primary');
  submit.type = 'submit';
  form.append(input, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = readSalary(input);
    if (value !== null) actions.onSalary(value);
  });
  const node = section(el('p', 'Gross salary a year, in euros'), form);
  if (!suggestion) return node;

  // One short line: what the figure is, how to use it, and the source. The full basis is the tooltip.
  const hint = el('p', `${suggestion.label}. Tab fills it. `, 'muted small');
  hint.id = 'salary-suggestion';
  hint.title = suggestion.basis;
  input.setAttribute('aria-describedby', hint.id);
  if (suggestion.source) {
    const link = el('a', 'Source');
    link.href = suggestion.source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    hint.append(link);
  }

  const fill = () => {
    input.value = String(suggestion.annualEur);
    announce(`Filled in ${suggestion.amount}. Not checked yet.`);
  };
  let filledByTab = false;
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    if (filledByTab || input.value !== '') return;
    event.preventDefault();
    filledByTab = true;
    fill();
  });
  const use = el('button', `Use ${suggestion.amount}`, 'link');
  use.type = 'button';
  use.addEventListener('click', () => {
    fill();
    actions.onSalary(suggestion.annualEur);
  });
  const row = el('div', null, 'suggestion-row');
  row.append(hint, use);
  node.append(row);
  return node;
}

function renderSave(state: SaveState, actions: BadgeActions): Node[] {
  const row = el('div', null, 'save');
  if (state.kind === 'saved') {
    const mark = el('p', null, 'saved-mark with-icon');
    mark.innerHTML = iconSvg('check'); // static markup from icons.ts
    mark.append(el('span', 'Saved, alerts on'));
    const open = focusKey(el('button', 'Saved jobs', 'link'), 'save');
    open.type = 'button';
    open.addEventListener('click', () => actions.onOpenSaved());
    row.append(mark, open);
    return [row];
  }
  const text = el('p', null, `small with-icon${state.kind === 'error' ? ' error' : ''}`);
  text.innerHTML = iconSvg('bell'); // static markup from icons.ts
  text.append(el('span', state.kind === 'error' ? state.message : 'Get an alert if a rule change affects this job'));
  const save = focusKey(el('button', null, 'primary with-icon'), 'save');
  save.innerHTML = iconSvg('bookmark'); // static markup from icons.ts
  save.append(state.kind === 'error' ? 'Try again' : 'Save');
  save.type = 'button';
  save.addEventListener('click', () => actions.onSave());
  row.append(text, save);
  return [row];
}

const euro = new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** A text field, so "60k", "60.000" and "€60,000" are all accepted; see parseSalary. */
function acceptSalaryText(input: HTMLInputElement) {
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.addEventListener('input', () => {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
  });
}

/** The salary typed, or null after telling the user, in the browser's own bubble, what works. */
function readSalary(input: HTMLInputElement): number | null {
  const value = parseSalary(input.value);
  if (value !== null) return value;
  input.setCustomValidity('Try 60000, 60.000 or 60k');
  input.setAttribute('aria-invalid', 'true');
  input.reportValidity?.();
  return null;
}

/** Placeholder bars in the shape of the result, and the lookups running behind them. */
function loadingSection(work: string[]): HTMLElement {
  const bones = el('div');
  bones.setAttribute('aria-hidden', 'true');
  for (const width of ['tall:60%', '100%', '85%', '40%']) {
    const [cls, w] = width.includes(':') ? width.split(':') as [string, string] : ['', width];
    const bone = el('div', null, `bone ${cls}`.trim());
    bone.style.width = w;
    bones.append(bone);
  }
  const nodes: Node[] = [bones];
  if (work.length > 0) {
    const list = el('ul', null, 'work small muted');
    list.setAttribute('aria-label', 'Looking up');
    for (const item of work) {
      const li = el('li');
      li.append(el('span', null, 'dot'), el('span', item));
      list.append(li);
    }
    nodes.push(list);
  }
  return section(...nodes);
}

function settingsButton(text: string, actions: BadgeActions): HTMLButtonElement {
  const button = focusKey(el('button', text, 'link'), `settings:${text}`);
  button.type = 'button';
  button.addEventListener('click', () => actions.onOpenSettings());
  return button;
}

function section(...children: Node[]): HTMLElement {
  const node = el('section');
  node.append(...children);
  return node;
}

function textList(items: string[], className: string): HTMLUListElement {
  const list = el('ul', null, className);
  for (const item of items) list.append(el('li', item));
  return list;
}
