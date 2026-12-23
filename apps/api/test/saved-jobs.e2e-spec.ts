// Saved jobs against a real PostgreSQL (migrated and seeded) and Redis, as in CI.
// The worker's processor is called directly with a fixed date, so the test can step over
// 1 January 2027, when the seeded 2027 thresholds come into force.
import { randomBytes } from 'node:crypto';
import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SAVED_JOBS_QUEUE } from '../src/queue/queue.constants.js';
import { hashClientKey } from '../src/saved-jobs/client-key.js';
import { RulesVersionService } from '../src/saved-jobs/rules-version.js';
import { SavedJobsProcessor } from '../src/saved-jobs/saved-jobs.processor.js';
import { SavedJobsService } from '../src/saved-jobs/saved-jobs.service.js';

const newKey = () => randomBytes(32).toString('base64url');

const profile = {
  qualification: 'degree',
  degreeWithinLastThreeYears: false,
  experienceYearsInLastFive: 3,
  itExperienceYearsInLastSeven: 3,
  age: 30,
  hasChildren: false,
};

// A software developer (ISCO 2512, a shortage occupation) at 47,000 EUR: above the 2026 reduced
// Blue Card threshold (45,934.20) and below the 2027 one (48,108.60).
const job = {
  url: 'https://www.stepstone.de/stellenangebote--Backend-Developer-Berlin--12345-inline.html',
  site: 'stepstone',
  title: 'Backend Developer (m/w/d)',
  location: 'Berlin',
  annualSalaryEur: 47000,
  isco08Code: '2512',
  profile,
};

describe('Saved jobs (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let queue: Queue;
  let processor: SavedJobsProcessor;
  const added: { name: string; data: unknown; opts?: { jobId?: string } }[] = [];
  const key = newKey();
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
    queue = app.get(getQueueToken(SAVED_JOBS_QUEUE));
    // The processor with a queue that records what the tick would add.
    const recorder = { addBulk: async (jobs: typeof added) => void added.push(...jobs) } as unknown as Queue;
    processor = new SavedJobsProcessor(app.get(SavedJobsService), app.get(RulesVersionService), recorder);
  });

  afterAll(async () => {
    await prisma.savedJob.deleteMany({ where: { clientKeyHash: hashClientKey(key) } });
    for (const waiting of await queue.getJobs(['waiting', 'delayed'])) {
      if (waiting.id?.startsWith('profile-')) await waiting.remove();
    }
    await app.close();
  });

  it('requires a well-formed client key', async () => {
    await http().get('/v1/saved-jobs').expect(401);
    await http().get('/v1/saved-jobs').set('x-client-key', 'short').expect(401);
  });

  it('rejects an ad URL that is not https', async () => {
    await http().post('/v1/saved-jobs').set('x-client-key', key).send({ ...job, url: 'http://example.com/job' }).expect(400);
  });

  let savedId: string;

  it('saves a job and checks it at once', async () => {
    const res = await http().post('/v1/saved-jobs').set('x-client-key', key).send(job).expect(201);
    savedId = res.body.id;
    expect(res.body).toMatchObject({ title: job.title, annualSalaryEur: 47000, unreadAlerts: 0 });
    expect(res.body.latest.trigger).toBe('SAVED');
    expect(res.body.latest.summary.best).toEqual({ route: 'DE_BLUE_CARD', status: 'ELIGIBLE' });
    expect(res.body.latest.summary.monthlyNetCents).toBeGreaterThan(0);
  });

  it('lists the job for its own key only, with the chart thresholds', async () => {
    const mine = await http().get('/v1/saved-jobs').set('x-client-key', key).expect(200);
    expect(mine.body.jobs.map((j: { id: string }) => j.id)).toEqual([savedId]);
    const codes = mine.body.thresholds.inForce.map((t: { code: string }) => t.code).sort();
    expect(codes).toEqual(['DE_BLUE_CARD_REDUCED', 'DE_BLUE_CARD_STANDARD']);

    const byUrl = await http().get('/v1/saved-jobs').query({ url: job.url }).set('x-client-key', key).expect(200);
    expect(byUrl.body.jobs).toHaveLength(1);

    const other = await http().get('/v1/saved-jobs').set('x-client-key', newKey()).expect(200);
    expect(other.body.jobs).toEqual([]);
    await http().get(`/v1/saved-jobs/${savedId}`).set('x-client-key', newKey()).expect(404);
  });

  it('queues no recheck while the rules are the same', async () => {
    added.length = 0;
    const today = new Date().toISOString().slice(0, 10);
    await processor.tick({ on: today });
    expect(added.filter((j) => (j.data as { savedJobId: string }).savedJobId === savedId)).toEqual([]);
  });

  it('rechecks on 1 January 2027 and raises an alert for the lost Blue Card', async () => {
    added.length = 0;
    await processor.tick({ on: '2027-01-01' });
    const mine = added.filter((j) => (j.data as { savedJobId: string }).savedJobId === savedId);
    expect(mine).toEqual([
      expect.objectContaining({ name: 'recheck', data: { savedJobId: savedId, trigger: 'RULES_CHANGED', on: '2027-01-01' } }),
    ]);

    const outcome = await processor.recheck({ savedJobId: savedId, trigger: 'RULES_CHANGED', on: '2027-01-01' });
    expect(outcome?.alertId).toBeTruthy();
    expect(outcome?.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'ROUTE_STATUS', code: 'DE_BLUE_CARD', before: 'ELIGIBLE', after: 'NOT_ELIGIBLE' }),
        expect.objectContaining({ kind: 'THRESHOLD', code: 'DE_BLUE_CARD_REDUCED', before: 4_593_420, after: 4_810_860 }),
      ]),
    );

    // The job is now on the 2027 rules, so the next tick on that date adds nothing.
    added.length = 0;
    await processor.tick({ on: '2027-01-01' });
    expect(added.filter((j) => (j.data as { savedJobId: string }).savedJobId === savedId)).toEqual([]);
  });

  it('serves the alert until it is marked read', async () => {
    const unread = await http().get('/v1/alerts').query({ unread: 'true' }).set('x-client-key', key).expect(200);
    expect(unread.body).toHaveLength(1);
    expect(unread.body[0].job).toEqual({ id: savedId, title: job.title, url: job.url });

    const listed = await http().get(`/v1/saved-jobs/${savedId}`).set('x-client-key', key).expect(200);
    expect(listed.body.unreadAlerts).toBe(1);
    expect(listed.body.history.map((c: { trigger: string }) => c.trigger)).toEqual(['SAVED', 'RULES_CHANGED']);

    await http().post('/v1/alerts/read').set('x-client-key', key).send({}).expect(200, { updated: 1 });
    const after = await http().get('/v1/alerts').query({ unread: 'true' }).set('x-client-key', key).expect(200);
    expect(after.body).toEqual([]);
  });

  it('flags a job whose official source changed and is waiting for review', async () => {
    const latest = (await http().get(`/v1/saved-jobs/${savedId}`).set('x-client-key', key).expect(200)).body;
    const url = latest.latest.summary.thresholds[0].sourceUrl as string;
    const source = await prisma.source.findFirstOrThrow({ where: { url } });
    const snapshot = (text: string) =>
      prisma.sourceSnapshot.create({ data: { sourceId: source.id, httpStatus: 200, contentHash: '0'.repeat(64), extractedText: text } });
    const [prev, next] = [await snapshot('before'), await snapshot('after')];
    const change = await prisma.sourceChange.create({
      data: { sourceId: source.id, prevSnapshotId: prev.id, newSnapshotId: next.id, diffSummary: '+ 1 new number' },
    });
    try {
      const res = await http().get(`/v1/saved-jobs/${savedId}`).set('x-client-key', key).expect(200);
      expect(res.body.sourcesUnderReview).toEqual([expect.objectContaining({ url, title: source.title })]);
    } finally {
      await prisma.sourceChange.delete({ where: { id: change.id } });
      await prisma.sourceSnapshot.deleteMany({ where: { id: { in: [prev.id, next.id] } } });
    }
  });

  it('stores a new profile and queues a recheck for every saved job', async () => {
    const res = await http()
      .put('/v1/saved-jobs/profile')
      .set('x-client-key', key)
      .send({ profile: { ...profile, age: 46 } })
      .expect(202);
    expect(res.body).toEqual({ queued: 1 });
    const waiting = await queue.getJobs(['waiting', 'delayed', 'active']);
    expect(waiting.some((j) => j.data.savedJobId === savedId && j.data.trigger === 'PROFILE_CHANGED')).toBe(true);
  });

  it('removes a job', async () => {
    await http().delete(`/v1/saved-jobs/${savedId}`).set('x-client-key', key).expect(204);
    await http().get(`/v1/saved-jobs/${savedId}`).set('x-client-key', key).expect(404);
  });
});
