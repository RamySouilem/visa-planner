/**
 * Runs a task after the page settles, but never later than maxWaitMs after the first change.
 * A plain debounce on LinkedIn can wait forever, because the feed and ads keep changing the DOM.
 */
export function settleThenRun(
  task: () => void,
  { quietMs = 300, maxWaitMs = 1_500 } = {},
  timers: Pick<typeof globalThis, 'setTimeout' | 'clearTimeout'> = globalThis,
): () => void {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  const run = () => {
    timers.clearTimeout(quiet);
    timers.clearTimeout(deadline);
    quiet = deadline = undefined;
    task();
  };

  return () => {
    timers.clearTimeout(quiet);
    quiet = timers.setTimeout(run, quietMs);
    deadline ??= timers.setTimeout(run, maxWaitMs);
  };
}

/** True when every mutation happened inside our own badge, which must not trigger a rescan. */
export function onlyInside(mutations: MutationRecord[], tagName: string): boolean {
  return mutations.every((m) => {
    const node = m.target instanceof Element ? m.target : m.target.parentElement;
    return node?.closest(tagName) != null;
  });
}
