import { MARK_PARTS } from './brand';

/** The mark beside the name, for the Settings and Saved jobs page headers. */
export function Logo({ children }: { children?: React.ReactNode }) {
  return (
    <span className="logo">
      <svg className="mark" viewBox="0 0 100 100" width="18" height="18" aria-hidden="true" focusable="false">
        <rect {...MARK_PARTS.before} fill="currentColor" />
        <rect {...MARK_PARTS.line} fill="currentColor" />
        <rect {...MARK_PARTS.past} fill="var(--brand)" />
      </svg>
      {children ?? 'Visa Planner'}
    </span>
  );
}
