// Runs against a real PostgreSQL with migrations applied and the seed loaded
// (see the api-e2e job in .github/workflows/ci.yml).
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

describe('API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /v1/sources lists the seeded official sources', async () => {
    const res = await request(app.getHttpServer()).get('/v1/sources').expect(200);
    const keys = res.body.map((s: { key: string }) => s.key);
    expect(keys).toEqual(expect.arrayContaining(['de-bmi-blue-card-2026', 'de-aufenthg-18g']));
  });

  it('GET /v1/thresholds returns the 2026 Blue Card threshold with its source', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/thresholds')
      .query({ country: 'DE', code: 'DE_BLUE_CARD_STANDARD', on: '2026-06-01' })
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      code: 'DE_BLUE_CARD_STANDARD',
      amountEur: '50700.00',
      validFrom: '2026-01-01',
      validTo: '2027-01-01',
      legalBasis: '§ 18g Abs. 1 Satz 1 AufenthG',
      source: { key: 'de-bmi-blue-card-2026' },
    });
  });

  it('GET /v1/thresholds returns nothing for a date before the seeded values', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/thresholds')
      .query({ country: 'DE', on: '2025-12-31' })
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('GET /v1/thresholds rejects a malformed date', async () => {
    await request(app.getHttpServer()).get('/v1/thresholds').query({ on: '31.12.2026' }).expect(400);
  });

  describe('POST /v1/eligibility', () => {
    const post = (body: object) => request(app.getHttpServer()).post('/v1/eligibility').send(body);

    it('evaluates a senior developer above the standard Blue Card threshold', async () => {
      const res = await post({
        annualSalaryEur: 65000,
        qualification: 'degree',
        isco08Code: '2512',
        age: 31,
        experienceYearsInLastFive: 5,
        on: '2026-06-01',
      }).expect(200);

      expect(res.body.evaluatedOn).toBe('2026-06-01');
      const blueCard = res.body.routes.find((r: { route: string }) => r.route === 'DE_BLUE_CARD');
      expect(blueCard).toMatchObject({ status: 'ELIGIBLE', requiresAgencyApproval: false });
      expect(blueCard.thresholds[0]).toMatchObject({ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5070000 });
    });

    it('returns 422 when no sourced thresholds exist for the date', async () => {
      await post({ annualSalaryEur: 65000, qualification: 'degree', on: '2025-06-01' }).expect(422);
    });

    it.each([
      [{ qualification: 'degree' }],
      [{ annualSalaryEur: -1, qualification: 'degree' }],
      [{ annualSalaryEur: 50000, qualification: 'phd' }],
      [{ annualSalaryEur: 50000, qualification: 'degree', isco08Code: 'dev' }],
      [{ annualSalaryEur: 50000, qualification: 'degree', unexpected: true }],
    ])('rejects invalid body %j', async (body) => {
      await post(body).expect(400);
    });
  });

  describe('POST /v1/net-pay', () => {
    const post = (body: object) => request(app.getHttpServer()).post('/v1/net-pay').send(body);

    it('returns the 2026 net pay with its sources', async () => {
      const res = await post({ annualSalaryEur: 65000, on: '2026-06-01' }).expect(200);
      expect(res.body.monthlyNetCents).toBe(334088);
      expect(res.body.tax.incomeTaxCents).toBe(1077200);
      const codes = res.body.sources.map((s: { code: string }) => s.code);
      expect(codes).toEqual(expect.arrayContaining(['DE_PENSION', 'DE_HEALTH_CEILING', 'DE_INCOME_TAX_TARIFF_2026']));
    });

    it('returns 422 outside 2026', async () => {
      await post({ annualSalaryEur: 65000, on: '2027-01-15' }).expect(422);
    });

    it('rejects an invalid body', async () => {
      await post({ annualSalaryEur: 'lots' }).expect(400);
    });
  });
});
