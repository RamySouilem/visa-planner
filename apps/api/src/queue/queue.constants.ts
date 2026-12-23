/** The queue that rechecks saved jobs. One Redis, one queue, two job names. */
export const SAVED_JOBS_QUEUE = 'saved-jobs';

/** Hourly: compare the rules in force with each saved job's last check and fan out rechecks. */
export const RULES_TICK_JOB = 'rules-tick';
/** Re-evaluate one saved job and raise an alert when a rules change altered its result. */
export const RECHECK_JOB = 'recheck';

/** How often the rules are compared. New rows and rows coming into force show up within this. */
export const RULES_TICK_EVERY_MS = 60 * 60 * 1000;

export interface RecheckJobData {
  savedJobId: string;
  trigger: 'RULES_CHANGED' | 'PROFILE_CHANGED';
  /** Evaluate on this date (YYYY-MM-DD) instead of today. Used by tests and the tick command. */
  on?: string;
}

export interface RulesTickJobData {
  on?: string;
}
