import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { toIsoDate } from '../common/dates.js';
import { EligibilityService } from '../eligibility/eligibility.service.js';
import type { CheckTrigger, Prisma } from '../generated/prisma/client.js';
import { NetPayService } from '../netpay/net-pay.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RECHECK_JOB, type RecheckJobData, SAVED_JOBS_QUEUE } from '../queue/queue.constants.js';
import { RulesVersionService } from './rules-version.js';
import type { JobProfileDto, SaveJobDto } from './saved-jobs.dto.js';
import { type CheckSummary, compareSummaries, type ResultChange, summarize } from './summary.js';

/** Enough for a job search; keeps one browser from filling the database. */
export const MAX_SAVED_JOBS = 200;
/** Checks returned per job for the history timeline, newest last. */
const HISTORY_LENGTH = 20;
/** Thresholds drawn on the saved-jobs chart. */
const CHART_CODES = ['DE_BLUE_CARD_STANDARD', 'DE_BLUE_CARD_REDUCED'];
/** How long a request waits for Redis before answering 503 instead of hanging. */
const QUEUE_TIMEOUT_MS = 5_000;

export interface SavedJobInputs {
  annualSalaryEur: number;
  isco08Code: string | null;
  profile: JobProfileDto;
}

export interface CheckView {
  checkedAt: string;
  trigger: CheckTrigger;
  summary: CheckSummary;
}

export interface SavedJobView {
  id: string;
  url: string;
  site: string;
  title: string;
  location: string | null;
  annualSalaryEur: number;
  isco08Code: string | null;
  profile: JobProfileDto;
  savedAt: string;
  latest: CheckView;
  /** Up to 20 checks, oldest first. */
  history: CheckView[];
  unreadAlerts: number;
  /** Official pages behind this result that the watcher saw change and a person has not reviewed. */
  sourcesUnderReview: { title: string; url: string; detectedAt: string }[];
}

export interface ChartThreshold {
  code: string;
  amountCents: number;
  validFrom: string;
  validTo: string | null;
  legalBasis: string;
  sourceUrl: string;
}

export interface SavedJobsResponse {
  evaluatedOn: string;
  jobs: SavedJobView[];
  /** The Blue Card thresholds in force today and the next ones already published. */
  thresholds: { inForce: ChartThreshold[]; upcoming: ChartThreshold[] };
}

export interface AlertView {
  id: string;
  createdAt: string;
  readAt: string | null;
  changes: ResultChange[];
  job: { id: string; title: string; url: string };
}

export interface RecheckOutcome {
  checkId: string;
  changes: ResultChange[];
  alertId: string | null;
}

type JobWithChecks = Prisma.SavedJobGetPayload<{ include: { checks: true } }>;

@Injectable()
export class SavedJobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility: EligibilityService,
    private readonly netPay: NetPayService,
    private readonly rules: RulesVersionService,
    @InjectQueue(SAVED_JOBS_QUEUE) private readonly queue: Queue<RecheckJobData>,
  ) {}

  /** Runs the same rules as POST /v1/eligibility and /v1/net-pay and keeps what matters. */
  async evaluate(inputs: SavedJobInputs, on: Date): Promise<CheckSummary> {
    const { profile } = inputs;
    const [eligibility, netPay] = await Promise.all([
      this.eligibility.evaluate(
        {
          annualSalaryEur: inputs.annualSalaryEur,
          qualification: profile.qualification,
          ...(inputs.isco08Code ? { isco08Code: inputs.isco08Code } : {}),
          degreeWithinLastThreeYears: profile.degreeWithinLastThreeYears,
          experienceYearsInLastFive: profile.experienceYearsInLastFive,
          itExperienceYearsInLastSeven: profile.itExperienceYearsInLastSeven,
          age: profile.age,
        },
        on,
      ),
      // Net pay covers two tax years; outside them the result still has its routes.
      this.netPay
        .calculate({ annualSalaryEur: inputs.annualSalaryEur, hasChildren: profile.hasChildren, age: profile.age }, on)
        .catch((error: unknown) => {
          if (error instanceof UnprocessableEntityException) return null;
          throw error;
        }),
    ]);
    return summarize(toIsoDate(on), eligibility.routes, netPay);
  }

  /** Saves a job (or updates it when the URL is saved again) and stores its first check. */
  async save(clientKeyHash: string, dto: SaveJobDto, on: Date): Promise<SavedJobView> {
    const existing = await this.prisma.savedJob.findUnique({
      where: { clientKeyHash_url: { clientKeyHash, url: dto.url } },
    });
    if (!existing) {
      const count = await this.prisma.savedJob.count({ where: { clientKeyHash } });
      if (count >= MAX_SAVED_JOBS) {
        throw new ConflictException(`You can save up to ${MAX_SAVED_JOBS} jobs; remove one first`);
      }
    }

    const inputs: SavedJobInputs = { annualSalaryEur: dto.annualSalaryEur, isco08Code: dto.isco08Code ?? null, profile: dto.profile };
    const [summary, version] = await Promise.all([this.evaluate(inputs, on), this.rules.current(on)]);
    const data = {
      site: dto.site,
      title: dto.title,
      location: dto.location ?? null,
      annualSalaryEur: dto.annualSalaryEur,
      isco08Code: inputs.isco08Code,
      profile: toJson(dto.profile),
      rulesVersion: version,
    };
    const job = await this.prisma.savedJob.upsert({
      where: { clientKeyHash_url: { clientKeyHash, url: dto.url } },
      create: { clientKeyHash, url: dto.url, ...data },
      update: data,
    });
    await this.prisma.savedJobCheck.create({
      data: { savedJobId: job.id, evaluatedOn: on, trigger: 'SAVED', rulesVersion: version, summary: toJson(summary) },
    });
    return this.getOne(clientKeyHash, job.id);
  }

  async list(clientKeyHash: string, on: Date, url?: string): Promise<SavedJobsResponse> {
    const jobs = await this.prisma.savedJob.findMany({
      where: { clientKeyHash, ...(url ? { url } : {}) },
      include: { checks: { orderBy: { checkedAt: 'desc' }, take: HISTORY_LENGTH } },
      orderBy: { createdAt: 'desc' },
    });
    const [views, thresholds] = await Promise.all([this.toViews(jobs), this.chartThresholds(on)]);
    return { evaluatedOn: toIsoDate(on), jobs: views, thresholds };
  }

  async getOne(clientKeyHash: string, id: string): Promise<SavedJobView> {
    const job = await this.prisma.savedJob.findFirst({
      where: { id, clientKeyHash },
      include: { checks: { orderBy: { checkedAt: 'desc' }, take: HISTORY_LENGTH } },
    });
    if (!job) throw new NotFoundException('Saved job not found');
    const [view] = await this.toViews([job]);
    return view!;
  }

  async remove(clientKeyHash: string, id: string): Promise<void> {
    const { count } = await this.prisma.savedJob.deleteMany({ where: { id, clientKeyHash } });
    if (count === 0) throw new NotFoundException('Saved job not found');
  }

  /**
   * Stores the new profile on every saved job and queues a recheck for each, so the saved-jobs
   * page shows results for the person's current background. No alert: they made the change.
   */
  async updateProfile(clientKeyHash: string, profile: JobProfileDto): Promise<{ queued: number }> {
    const jobs = await this.prisma.savedJob.findMany({ where: { clientKeyHash }, select: { id: true } });
    if (jobs.length === 0) return { queued: 0 };
    await this.prisma.savedJob.updateMany({ where: { clientKeyHash }, data: { profile: toJson(profile) } });
    const stamp = Date.now();
    const add = this.queue.addBulk(
      jobs.map(({ id }) => ({
        name: RECHECK_JOB,
        data: { savedJobId: id, trigger: 'PROFILE_CHANGED' as const },
        opts: { jobId: `profile-${id}-${stamp}` },
      })),
    );
    try {
      await withTimeout(add, QUEUE_TIMEOUT_MS);
    } catch {
      throw new ServiceUnavailableException('The recheck queue is unreachable. The new profile is saved; save Settings again later to recheck your jobs with it');
    }
    return { queued: jobs.length };
  }

  /**
   * Re-evaluates one saved job with the rules in force on `on`, stores the check, and raises an
   * alert when a rules change altered the result. Called by the queue worker.
   */
  async recheck(savedJobId: string, trigger: 'RULES_CHANGED' | 'PROFILE_CHANGED', on: Date): Promise<RecheckOutcome | null> {
    const job = await this.prisma.savedJob.findUnique({
      where: { id: savedJobId },
      include: { checks: { orderBy: { checkedAt: 'desc' }, take: 1 } },
    });
    if (!job) return null; // removed since the recheck was queued

    const inputs: SavedJobInputs = {
      annualSalaryEur: Number(job.annualSalaryEur),
      isco08Code: job.isco08Code,
      profile: job.profile as unknown as JobProfileDto,
    };
    const [summary, version] = await Promise.all([this.evaluate(inputs, on), this.rules.current(on)]);
    const previous = job.checks[0]?.summary as unknown as CheckSummary | undefined;
    const changes = previous ? compareSummaries(previous, summary) : [];

    return this.prisma.$transaction(async (tx) => {
      const check = await tx.savedJobCheck.create({
        data: { savedJobId, evaluatedOn: on, trigger, rulesVersion: version, summary: toJson(summary) },
      });
      await tx.savedJob.update({ where: { id: savedJobId }, data: { rulesVersion: version } });
      let alertId: string | null = null;
      if (trigger === 'RULES_CHANGED' && changes.length > 0) {
        const alert = await tx.jobAlert.create({ data: { savedJobId, checkId: check.id, changes: toJson(changes) } });
        alertId = alert.id;
      }
      return { checkId: check.id, changes, alertId };
    });
  }

  /** Saved jobs whose last check used other rules than `version`, in pages of `take`. */
  async findStale(version: string, take = 500, cursor?: string): Promise<string[]> {
    const rows = await this.prisma.savedJob.findMany({
      where: { rulesVersion: { not: version } },
      select: { id: true },
      orderBy: { id: 'asc' },
      take,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    return rows.map((r) => r.id);
  }

  async alerts(clientKeyHash: string, unreadOnly: boolean): Promise<AlertView[]> {
    const rows = await this.prisma.jobAlert.findMany({
      where: { savedJob: { clientKeyHash }, ...(unreadOnly ? { readAt: null } : {}) },
      include: { savedJob: { select: { id: true, title: true, url: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((a) => ({
      id: a.id,
      createdAt: a.createdAt.toISOString(),
      readAt: a.readAt?.toISOString() ?? null,
      changes: a.changes as unknown as ResultChange[],
      job: a.savedJob,
    }));
  }

  async markRead(clientKeyHash: string, ids: string[] | undefined): Promise<{ updated: number }> {
    const { count } = await this.prisma.jobAlert.updateMany({
      where: { savedJob: { clientKeyHash }, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    return { updated: count };
  }

  private async toViews(jobs: JobWithChecks[]): Promise<SavedJobView[]> {
    if (jobs.length === 0) return [];
    const ids = jobs.map((j) => j.id);
    const urls = new Set(jobs.flatMap((j) => (j.checks[0]?.summary as unknown as CheckSummary | undefined)?.thresholds.map((t) => t.sourceUrl) ?? []));
    const [unread, openChanges] = await Promise.all([
      this.prisma.jobAlert.groupBy({ by: ['savedJobId'], where: { savedJobId: { in: ids }, readAt: null }, _count: true }),
      this.prisma.sourceChange.findMany({
        where: { status: 'OPEN', source: { url: { in: [...urls] } } },
        include: { source: { select: { url: true, title: true } } },
        orderBy: { detectedAt: 'desc' },
      }),
    ]);
    const unreadBy = new Map(unread.map((u) => [u.savedJobId, u._count]));

    return jobs.map((job) => {
      const checks = [...job.checks].reverse().map(
        (c): CheckView => ({ checkedAt: c.checkedAt.toISOString(), trigger: c.trigger, summary: c.summary as unknown as CheckSummary }),
      );
      const latest = checks.at(-1)!;
      const used = new Set(latest.summary.thresholds.map((t) => t.sourceUrl));
      const underReview = new Map<string, SavedJobView['sourcesUnderReview'][number]>();
      for (const change of openChanges) {
        if (used.has(change.source.url) && !underReview.has(change.source.url)) {
          underReview.set(change.source.url, { title: change.source.title, url: change.source.url, detectedAt: change.detectedAt.toISOString() });
        }
      }
      return {
        id: job.id,
        url: job.url,
        site: job.site,
        title: job.title,
        location: job.location,
        annualSalaryEur: Number(job.annualSalaryEur),
        isco08Code: job.isco08Code,
        profile: job.profile as unknown as JobProfileDto,
        savedAt: job.createdAt.toISOString(),
        latest,
        history: checks,
        unreadAlerts: unreadBy.get(job.id) ?? 0,
        sourcesUnderReview: [...underReview.values()],
      };
    });
  }

  private async chartThresholds(on: Date): Promise<SavedJobsResponse['thresholds']> {
    const rows = await this.prisma.threshold.findMany({
      where: { country: 'DE', code: { in: CHART_CODES }, OR: [{ validTo: null }, { validTo: { gt: on } }] },
      include: { source: { select: { url: true } } },
      orderBy: { validFrom: 'asc' },
    });
    const view = (r: (typeof rows)[number]): ChartThreshold => ({
      code: r.code,
      amountCents: Math.round(Number(r.amountEur) * 100),
      validFrom: toIsoDate(r.validFrom),
      validTo: r.validTo ? toIsoDate(r.validTo) : null,
      legalBasis: r.legalBasis,
      sourceUrl: r.source.url,
    });
    const inForce = rows.filter((r) => r.validFrom <= on).map(view);
    // Only the next published value per threshold, not every future year.
    const upcoming = CHART_CODES.flatMap((code) => rows.filter((r) => r.code === code && r.validFrom > on).slice(0, 1)).map(view);
    return { inForce, upcoming };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  promise.catch(() => undefined); // a late failure after the timeout is not unhandled
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
