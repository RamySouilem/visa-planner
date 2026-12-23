// Runs against a real PostgreSQL with migrations applied and the seed loaded
// (see the api-e2e job in .github/workflows/ci.yml).
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule, RATE_LIMIT_PER_MINUTE } from '../src/app.module.js';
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

  it('sends security headers and rate limit headers', async () => {
    const res = await request(app.getHttpServer()).get('/v1/sources').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-ratelimit-limit']).toBe(String(RATE_LIMIT_PER_MINUTE));
  });

  it('GET /health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /health/ready checks the database', async () => {
    const res = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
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

    it('uses the 2027 thresholds from 1 January 2027', async () => {
      // 52,000 EUR clears the 2026 standard threshold (50,700) but not the 2027 one (53,100).
      const body = { annualSalaryEur: 52000, qualification: 'degree', isco08Code: '2512', age: 31 };
      const route = (res: request.Response) =>
        res.body.routes.find((r: { route: string }) => r.route === 'DE_BLUE_CARD');

      const dec = await post({ ...body, on: '2026-12-31' }).expect(200);
      const jan = await post({ ...body, on: '2027-01-01' }).expect(200);
      expect(route(dec).thresholds[0]).toMatchObject({ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5070000 });
      expect(route(jan).thresholds).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5310000 })]),
      );
    });

    it('says how far the salary is from the next threshold', async () => {
      const res = await post({ annualSalaryEur: 48300, qualification: 'degree', isco08Code: '2411', on: '2026-06-01' }).expect(200);
      expect(res.body.salary.next).toMatchObject({ code: 'DE_BLUE_CARD_STANDARD', amountCents: 5070000, gapCents: 240000, met: false });
      expect(res.body.salary.milestones.map((m: { code: string }) => m.code)).toEqual(['DE_BESCHV_6_EXPERIENCE', 'DE_BLUE_CARD_STANDARD']);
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

    it('labels 2027 net pay as an estimate on the 2026 tax rules, with the 2027 ceilings', async () => {
      const res = await post({ annualSalaryEur: 90000, on: '2027-01-15' }).expect(200);
      expect(res.body).toMatchObject({ taxRulesYear: 2026, provisional: true, evaluatedOn: '2027-01-15' });
      expect(res.body.provisionalNote).toMatch(/^Estimate on 2026 income tax/);
      const ceiling = res.body.sources.find((s: { code: string }) => s.code === 'DE_HEALTH_CEILING');
      expect(ceiling.value).toBe('76500.00 EUR');
    });

    it('is not provisional for 2026 wages', async () => {
      const res = await post({ annualSalaryEur: 65000, on: '2026-06-01' }).expect(200);
      expect(res.body).toMatchObject({ taxRulesYear: 2026, provisional: false, provisionalNote: null });
    });

    it('returns 422 outside 2026 and 2027', async () => {
      await post({ annualSalaryEur: 65000, on: '2028-01-15' }).expect(422);
      await post({ annualSalaryEur: 65000, on: '2025-12-31' }).expect(422);
    });

    it('rejects an invalid body', async () => {
      await post({ annualSalaryEur: 'lots' }).expect(400);
    });
  });

  describe('GET /v1/rent', () => {
    const get = (location?: string) =>
      request(app.getHttpServer()).get('/v1/rent').query(location === undefined ? {} : { location });

    it('returns the newest asking rent for Munich with estimates and source', async () => {
      const res = await get('München, Bayern, Deutschland').expect(200);
      expect(res.body).toMatchObject({
        matched: true,
        region: { slug: 'munich' },
        eurPerM2: '23.70',
        measure: 'ASKING',
        referenceDate: '2026-09-30',
        source: { key: 'de-greix-rents-2026q3' },
      });
      expect(res.body.estimates).toEqual([
        { rooms: 1, sizeM2: 40, monthlyColdRentEur: '948.00' },
        { rooms: 2, sizeM2: 60, monthlyColdRentEur: '1422.00' },
      ]);
    });

    it('uses the asking rent for Berlin, not the census of existing tenancies', async () => {
      const res = await get('Berlin, Germany').expect(200);
      expect(res.body).toMatchObject({ region: { slug: 'berlin' }, eurPerM2: '15.80', measure: 'ASKING' });
    });

    it('falls back to the national asking rent for an unknown city', async () => {
      const res = await get('Frankfurt (Oder)').expect(200);
      expect(res.body).toMatchObject({
        matched: false,
        region: { slug: 'germany' },
        eurPerM2: '11.11',
        measure: 'ASKING',
        source: { key: 'de-bbsr-wohnungsmieten-2025' },
      });
    });

    it('requires a location', async () => {
      await get().expect(400);
    });

    it('does not match a state that has no rent figure', async () => {
      const res = await get('Bayern').expect(200);
      expect(res.body).toMatchObject({ matched: false, region: { slug: 'germany' } });
    });
  });

  describe('GET /v1/pay/typical', () => {
    const get = (query: Record<string, string>) => request(app.getHttpServer()).get('/v1/pay/typical').query(query);

    it('suggests the German IT median for a remote software job', async () => {
      const res = await get({ location: 'Germany (Remote)', isco08: '2512' }).expect(200);
      expect(res.body).toMatchObject({
        region: { slug: 'germany' },
        occupation: { kldb: '43' },
        method: 'NATIONAL_OCCUPATION',
        estimate: false,
        monthlyMedianEur: '6114.00',
        annualEur: 73_400,
        referenceDate: '2025-12-31',
        validFrom: '2026-10-01',
        source: { key: 'de-ba-entgeltstatistik-2025' },
      });
    });

    it('scales it to a city and labels the estimate', async () => {
      const res = await get({ location: 'Munich, Bavaria, Germany', isco08: '2512' }).expect(200);
      expect(res.body).toMatchObject({ region: { slug: 'munich' }, method: 'SCALED_OCCUPATION', estimate: true, annualEur: 97_400 });
    });

    it('uses the state for a city without its own figure', async () => {
      const res = await get({ location: 'Heidelberg' }).expect(200);
      expect(res.body).toMatchObject({ region: { slug: 'baden-wuerttemberg' }, method: 'REGION_ALL', monthlyMedianEur: '4546.00' });
    });

    it('rejects a malformed occupation code', async () => {
      await get({ isco08: '25' }).expect(400);
    });
  });
});
