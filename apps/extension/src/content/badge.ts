import type { BadgeTone, BadgeView } from './view';

const COLORS: Record<BadgeTone, string> = { green: '#1a7f37', amber: '#9a6700', red: '#cf222e', grey: '#57606a' };

const STYLE = `
  :host { all: initial; }
  .wrap { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; font: 13px/1.4 system-ui, sans-serif; color: #1f2328; }
  .badge { display: flex; gap: 8px; align-items: center; border: 0; border-radius: 999px; padding: 8px 14px; color: #fff; cursor: pointer; font: inherit; font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
  .panel { position: absolute; right: 0; bottom: 48px; width: 360px; max-height: 70vh; overflow: auto; background: #fff; border: 1px solid #d0d7de; border-radius: 8px; padding: 12px 14px; box-shadow: 0 8px 24px rgba(0,0,0,.2); }
  .panel[hidden] { display: none; }
  h2 { font-size: 14px; margin: 0 0 8px; }
  h3 { font-size: 13px; margin: 12px 0 4px; }
  ul { margin: 4px 0; padding-left: 18px; }
  .route { margin: 6px 0; }
  .status { font-weight: 600; }
  .small { color: #57606a; font-size: 12px; }
  a { color: #0969da; }
  form { display: flex; gap: 6px; margin: 8px 0; }
  input { flex: 1; padding: 4px 6px; font: inherit; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export interface BadgeHandle {
  host: HTMLElement;
  update(view: BadgeView): void;
  remove(): void;
}

/**
 * Renders the badge and its detail panel in a closed-off shadow root, so the job site's CSS
 * cannot restyle it and ours cannot leak into the page. All text goes through textContent.
 */
export function mountBadge(onSalary: (annualEur: number) => void, doc: Document = document): BadgeHandle {
  const host = doc.createElement('visa-planner-badge');
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = STYLE;
  const wrap = el('div', undefined, 'wrap');
  const panel = el('div', undefined, 'panel');
  panel.hidden = true;
  const button = el('button', 'Visa Planner: checking…', 'badge');
  button.type = 'button';
  button.style.background = COLORS.grey;
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
  wrap.append(panel, button);
  root.append(style, wrap);
  doc.body.append(host);

  return {
    host,
    remove: () => host.remove(),
    update(view) {
      button.style.background = COLORS[view.tone];
      button.textContent = view.netPerMonth ? `${view.headline} · ${view.netPerMonth}` : view.headline;
      panel.replaceChildren(...renderPanel(view, onSalary));
    },
  };
}

function renderPanel(view: BadgeView, onSalary: (annualEur: number) => void): Node[] {
  const nodes: Node[] = [el('h2', view.headline)];
  if (view.netPerMonth) nodes.push(el('p', `${view.netPerMonth} (tax class I, statutory health insurance, no church tax)`));
  if (view.rentLine) nodes.push(el('p', view.rentLine));

  if (view.needsSalary) {
    const form = el('form');
    const input = el('input');
    input.type = 'number';
    input.min = '1';
    input.placeholder = 'Annual gross salary in €';
    input.setAttribute('aria-label', 'Annual gross salary in euros');
    const submit = el('button', 'Check');
    submit.type = 'submit';
    form.append(input, submit);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = Number(input.value);
      if (Number.isFinite(value) && value > 0) onSalary(value);
    });
    nodes.push(el('p', 'This ad has no salary. Enter one to check the visa routes and net pay.'), form);
  }

  if (view.routes.length > 0) {
    nodes.push(el('h3', 'Routes'));
    for (const route of view.routes) {
      const block = el('div', undefined, 'route');
      const title = el('div');
      title.append(el('span', `${route.name}: `), el('span', route.status.replace('_', ' ').toLowerCase(), 'status'));
      block.append(title, el('div', route.legalBasis, 'small'));
      if (route.reasons.length > 0) {
        const list = el('ul');
        for (const reason of route.reasons) list.append(el('li', reason));
        block.append(list);
      }
      nodes.push(block);
    }
  }

  if (view.notes.length > 0) {
    const list = el('ul', undefined, 'small');
    for (const note of view.notes) list.append(el('li', note));
    nodes.push(el('h3', 'How we read this ad'), list);
  }

  const safeSources = view.sources.filter((s) => s.url.startsWith('https://'));
  if (safeSources.length > 0) {
    const list = el('ul', undefined, 'small');
    for (const source of safeSources) {
      const link = el('a', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const item = el('li');
      item.append(link);
      list.append(item);
    }
    nodes.push(el('h3', 'Official sources'), list);
  }

  if (view.disclaimer) nodes.push(el('p', view.disclaimer, 'small'));
  return nodes;
}
