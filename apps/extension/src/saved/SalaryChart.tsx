import { useState } from 'react';
import type { SavedJobsResponse } from '../shared/saved';
import { bestOf, euro, salaryAxis, shortEuro, STATUS, thresholdLines } from './format';

/**
 * One row per saved job: its salary as a dot, coloured by the best route's status, against the
 * Blue Card thresholds in force (solid) and the next published ones (dashed). It answers "which
 * of my jobs clear the line, and which will after the next change?" The job list below holds
 * the same numbers as text, so nothing here is read from colour or position alone.
 */
export function SalaryChart({ data }: { data: SavedJobsResponse }) {
  const [hover, setHover] = useState<string | null>(null);
  const thresholds = [...data.thresholds.inForce, ...data.thresholds.upcoming].map((t) => t.amountCents / 100);
  const axis = salaryAxis([...data.jobs.map((j) => j.annualSalaryEur), ...thresholds]);
  const lines = thresholdLines(data.thresholds, axis.at);
  const labelRows = Math.max(1, ...lines.map((l) => l.labelRow + 1));
  const statuses = [...new Set(data.jobs.map((j) => bestOf(j).code))];

  return (
    <figure className="chart">
      <figcaption>
        <h2>Salaries against the Blue Card thresholds</h2>
        <p className="muted small">
          Each dot is a saved job, coloured by its best route. A dashed line is a threshold that comes into force later; jobs left of it will lose
          that route unless the salary rises.
        </p>
      </figcaption>
      <ul className="legend" aria-label="Legend">
        {(['ELIGIBLE', 'LIKELY', 'UNKNOWN', 'NOT_ELIGIBLE'] as const)
          .filter((s) => statuses.includes(s))
          .map((s) => (
            <li key={s}>
              <span className="legend-dot" data-tone={STATUS[s].tone} aria-hidden="true" />
              {STATUS[s].label}
            </li>
          ))}
        <li>
          <span className="legend-line" aria-hidden="true" />
          In force now
        </li>
        {data.thresholds.upcoming.length > 0 && (
          <li>
            <span className="legend-line" data-upcoming="" aria-hidden="true" />
            Coming into force
          </li>
        )}
      </ul>

      {/* The plot draws threshold names only as positioned text; screen readers get them as a list. */}
      <ul className="sr-only" aria-label="Thresholds">
        {lines.map((l) => (
          <li key={l.key}>{l.title}</li>
        ))}
      </ul>
      <div className="plot" style={{ ['--label-rows' as string]: labelRows }}>
        <div className="plot-labels" aria-hidden="true">
          {lines.map((l) => (
            <span key={l.key} className="threshold-label" data-upcoming={l.upcoming ? '' : undefined} style={{ left: `${axis.at(l.amountEur)}%`, top: `${l.labelRow * 18}px` }}>
              {l.label}
            </span>
          ))}
        </div>
        <div className="plot-body">
          <div className="overlay">
            {lines.map((l) => (
              <div key={l.key} className="threshold" data-upcoming={l.upcoming ? '' : undefined} style={{ left: `${axis.at(l.amountEur)}%` }} title={l.title} />
            ))}
          </div>
          {data.jobs.map((job) => {
            const best = bestOf(job);
            const text = `${job.title}: ${euro.format(job.annualSalaryEur)} a year, ${best.name} ${best.status.toLowerCase()}`;
            return (
              <div key={job.id} className="plot-row">
                <span className="row-label" title={job.title}>
                  {job.title}
                </span>
                <div className="row-track">
                  <button
                    type="button"
                    className="dot"
                    data-tone={best.tone}
                    style={{ left: `${axis.at(job.annualSalaryEur)}%` }}
                    aria-label={text}
                    onMouseEnter={() => setHover(job.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(job.id)}
                    onBlur={() => setHover(null)}
                    onClick={() => document.getElementById(`job-${job.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  />
                  {hover === job.id && (
                    <div className="tooltip" role="tooltip" style={{ left: `${axis.at(job.annualSalaryEur)}%` }}>
                      <strong>{euro.format(job.annualSalaryEur)}</strong> a year
                      <br />
                      {best.name}: {best.status.toLowerCase()}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="axis" aria-hidden="true">
          {axis.ticks.map((t) => (
            <span key={t} style={{ left: `${axis.at(t)}%` }}>
              {shortEuro(t)}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
