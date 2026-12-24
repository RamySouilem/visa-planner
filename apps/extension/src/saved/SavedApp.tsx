import { useCallback, useEffect, useRef, useState } from 'react';
import { Logo } from '../shared/Logo';
import { loadProfile } from '../shared/profile';
import { clientKey, type JobAlert, SavedJobsApi, type SavedJob, type SavedJobsResponse } from '../shared/saved';
import { bestOf, euro, formatDate, ROUTE_NAMES, STATUS, TRIGGERS } from './format';
import { SalaryChart } from './SalaryChart';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; data: SavedJobsResponse; alerts: JobAlert[] };

const safeUrl = (url: string) => (url.startsWith('https://') ? url : undefined);

export function SavedApp() {
  const [api, setApi] = useState<SavedJobsApi | null>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  // What just happened, for screen readers; the focus moves to the page title when the control
  // that was used disappears (a removed job, the alerts once read).
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    void Promise.all([loadProfile(), clientKey()]).then(([profile, key]) => {
      document.documentElement.dataset.theme = profile.theme;
      setApi(new SavedJobsApi(profile.apiBaseUrl, key));
    });
  }, []);

  const reload = useCallback(async () => {
    if (!api) return;
    try {
      const [data, alerts] = await Promise.all([api.list(), api.alerts(true)]);
      setState({ kind: 'ready', data, alerts });
    } catch (error) {
      setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  }, [api]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Optimistic: the list changes at once and the API catches up. If it refuses, the list is
  // reloaded as the API has it and the notice says what did not happen.
  const optimistic = async (change: (s: Extract<State, { kind: 'ready' }>) => State, call: () => Promise<unknown>, done: string, failed: string) => {
    if (!api || state.kind !== 'ready') return;
    setState(change(state));
    title.current?.focus();
    setNotice(done);
    try {
      await call();
    } catch (error) {
      setNotice(`${failed}: ${error instanceof Error ? error.message : String(error)}`);
      await reload();
    }
  };

  const markRead = () =>
    optimistic(
      (s) => ({ ...s, alerts: [], data: { ...s.data, jobs: s.data.jobs.map((j) => ({ ...j, unreadAlerts: 0 })) } }),
      async () => {
        await api?.markRead();
        // Tells the service worker to refresh the count on the toolbar icon.
        await chrome.storage.local.set({ alertsReadAt: Date.now() });
      },
      'All changes marked as read',
      'Not marked as read',
    );

  const remove = (job: SavedJob) =>
    optimistic(
      (s) => ({ ...s, alerts: s.alerts.filter((a) => a.job.id !== job.id), data: { ...s.data, jobs: s.data.jobs.filter((j) => j.id !== job.id) } }),
      () => api!.remove(job.id),
      `Removed ${job.title} from saved jobs`,
      `${job.title} not removed`,
    );

  return (
    <main>
      <header className="page-header">
        <div>
          <p className="brand-line">
            <Logo />
          </p>
          <h1 ref={title} tabIndex={-1}>
            Saved jobs
          </h1>
          <p className="muted">
            Rechecked when a rule changes; you get an alert if a result does.
            {state.kind === 'ready' && ` Rules as of ${formatDate(state.data.evaluatedOn)}.`}
          </p>
        </div>
        <button type="button" className="link" onClick={() => void chrome.runtime.openOptionsPage()}>
          Settings
        </button>
      </header>

      <p className="sr-only" role="status">
        {notice}
      </p>
      {state.kind === 'loading' && <Skeleton />}
      {state.kind === 'error' && (
        <section className="card">
          <p className="error" role="alert">
            {state.message}
          </p>
          <p className="muted small">
            Saved jobs live in the API. Is it running at the address in Settings?
          </p>
        </section>
      )}

      {state.kind === 'ready' && (
        <>
          {state.alerts.length > 0 && <Alerts alerts={state.alerts} onRead={markRead} />}
          {state.data.jobs.length === 0 ? (
            <section className="card empty">
              <h2>No saved jobs yet</h2>
              <p className="muted">On a job ad, open the badge and press Save.</p>
            </section>
          ) : (
            <>
              <SalaryChart data={state.data} />
              <ul className="jobs">
                {state.data.jobs.map((job) => (
                  <JobCard key={job.id} job={job} onRemove={() => void remove(job)} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  );
}

/** Placeholder cards in the shape of saved jobs, while the list loads. */
function Skeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Loading saved jobs
      </span>
      <ul className="jobs" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="card job skeleton">
            <span className="bone tall" style={{ width: '45%' }} />
            <span className="bone" style={{ width: '30%' }} />
            <span className="bone-row">
              <span className="bone" />
              <span className="bone" />
              <span className="bone" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Alerts({ alerts, onRead }: { alerts: JobAlert[]; onRead: () => Promise<void> }) {
  return (
    <section className="card alerts" aria-labelledby="alerts-title">
      <div className="row">
        <h2 id="alerts-title">
          {alerts.length} {alerts.length === 1 ? 'result changed' : 'results changed'}
        </h2>
        <button type="button" className="secondary" onClick={() => void onRead()}>
          Mark all read
        </button>
      </div>
      <ul>
        {alerts.map((alert) => (
          <li key={alert.id}>
            <a href={`#job-${alert.job.id}`}>{alert.job.title}</a> <span className="muted small">{formatDate(alert.createdAt)}</span>
            <ul className="changes">
              {alert.changes.map((c, i) => (
                <li key={i}>{c.message}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function JobCard({ job, onRemove }: { job: SavedJob; onRemove: () => void }) {
  const best = bestOf(job);
  const summary = job.latest.summary;
  return (
    <li className="card job" id={`job-${job.id}`}>
      <div className="row">
        <div className="job-title">
          <h3>
            <a href={safeUrl(job.url)} target="_blank" rel="noopener noreferrer">
              {job.title}
            </a>
          </h3>
          <p className="muted small">
            {[job.location, job.site === 'linkedin' ? 'LinkedIn' : 'StepStone', `saved ${formatDate(job.savedAt)}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {job.unreadAlerts > 0 && <span className="chip" data-tone="amber">Changed</span>}
      </div>

      <dl className="figures">
        <div>
          <dt>Best route</dt>
          <dd>
            <span className="value">{best.name}</span> <span className="chip" data-tone={best.tone}>{best.status}</span>
          </dd>
        </div>
        <div>
          <dt>Salary</dt>
          <dd className="value">{euro.format(job.annualSalaryEur)} / year</dd>
        </div>
        <div>
          <dt>{summary.netPayProvisional ? 'Net pay (estimate)' : 'Net pay'}</dt>
          <dd className="value">{summary.monthlyNetCents === null ? '–' : `${euro.format(Math.round(summary.monthlyNetCents / 100))} / month`}</dd>
        </div>
      </dl>

      {job.sourcesUnderReview.length > 0 && (
        <p className="review small">
          An official page behind this result changed and is being reviewed:{' '}
          {job.sourcesUnderReview.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ', '}
              <a href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
            </span>
          ))}
          . The result will update once the new figure is added.
        </p>
      )}

      <details>
        <summary>
          All routes and history<span className="sr-only"> for {job.title}</span>
        </summary>
        <ul className="route-list">
          {summary.routes.map((r) => (
            <li key={r.route}>
              <span>{ROUTE_NAMES[r.route] ?? r.route}</span>
              <span className="chip" data-tone={STATUS[r.status].tone}>
                {STATUS[r.status].label}
              </span>
            </li>
          ))}
        </ul>
        <History job={job} />
        <button type="button" className="link danger" onClick={onRemove}>
          Remove from saved jobs<span className="sr-only">: {job.title}</span>
        </button>
      </details>
    </li>
  );
}

/**
 * The job's checks as a timeline, oldest first: one marker per check in the colour of its best
 * route's status, with the date, what triggered it and the result written next to it.
 */
function History({ job }: { job: SavedJob }) {
  return (
    <ol className="timeline" aria-label="Check history">
      {job.history.map((check, i) => {
        const b = check.summary.best;
        const status = b ? STATUS[b.status] : STATUS.NOT_ELIGIBLE;
        const prev = job.history[i - 1]?.summary.best;
        const changed = i > 0 && (prev?.route !== b?.route || prev?.status !== b?.status);
        return (
          <li key={check.checkedAt} data-changed={changed ? '' : undefined}>
            <span className="marker" data-tone={status.tone} aria-hidden="true" />
            <span className="when">
              {formatDate(check.checkedAt)} · {TRIGGERS[check.trigger]}
              {check.summary.evaluatedOn !== check.checkedAt.slice(0, 10) && ` (rules in force on ${formatDate(check.summary.evaluatedOn)})`}
            </span>
            <span>
              {b ? `${ROUTE_NAMES[b.route] ?? b.route}: ${status.label.toLowerCase()}` : 'No visa route'}
              {check.summary.monthlyNetCents !== null && <span className="muted"> · {euro.format(Math.round(check.summary.monthlyNetCents / 100))} net / month</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
