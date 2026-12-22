// @vitest-environment jsdom
import { onlyInside, settleThenRun } from './schedule';

describe('settleThenRun', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs once the page has been quiet', () => {
    const task = vi.fn();
    const changed = settleThenRun(task, { quietMs: 300, maxWaitMs: 1_500 });
    changed();
    vi.advanceTimersByTime(200);
    changed();
    vi.advanceTimersByTime(299);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('runs by the deadline even while the page keeps changing', () => {
    const task = vi.fn();
    const changed = settleThenRun(task, { quietMs: 300, maxWaitMs: 1_500 });
    for (let t = 0; t < 1_500; t += 100) {
      changed();
      vi.advanceTimersByTime(100);
    }
    expect(task).toHaveBeenCalledTimes(1);
  });
});

describe('onlyInside', () => {
  it('ignores changes inside the badge and reacts to the page', () => {
    const badge = document.createElement('visa-planner-badge');
    const inner = document.createElement('span');
    badge.append(inner);
    const page = document.createElement('div');
    document.body.append(badge, page);
    const record = (target: Node) => ({ target }) as MutationRecord;

    expect(onlyInside([record(badge), record(inner)], 'visa-planner-badge')).toBe(true);
    expect(onlyInside([record(inner), record(page)], 'visa-planner-badge')).toBe(false);
  });
});
