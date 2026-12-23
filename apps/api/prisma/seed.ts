import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { contributionRates, payStats, regions, rentStats, sources, thresholds } from './seed-data.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const idByKey = new Map<string, string>();

  for (const { key, ...data } of sources) {
    const row = await prisma.source.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
    idByKey.set(key, row.id);
  }

  for (const { sourceKey, validFrom, validTo, ...data } of thresholds) {
    const sourceId = idByKey.get(sourceKey);
    if (!sourceId) {
      throw new Error(`Threshold ${data.code} references unknown source ${sourceKey}`);
    }
    const values = {
      ...data,
      sourceId,
      validTo: validTo ? new Date(validTo) : null,
    };
    await prisma.threshold.upsert({
      where: { code_validFrom: { code: data.code, validFrom: new Date(validFrom) } },
      create: { ...values, validFrom: new Date(validFrom) },
      update: values,
    });
  }

  for (const { sourceKey, validFrom, validTo, ...data } of contributionRates) {
    const sourceId = idByKey.get(sourceKey);
    if (!sourceId) {
      throw new Error(`Rate ${data.code} references unknown source ${sourceKey}`);
    }
    const values = { ...data, sourceId, validTo: validTo ? new Date(validTo) : null };
    await prisma.contributionRate.upsert({
      where: { code_validFrom: { code: data.code, validFrom: new Date(validFrom) } },
      create: { ...values, validFrom: new Date(validFrom) },
      update: values,
    });
  }

  const regionIdBySlug = new Map<string, string>();
  for (const { slug, parentSlug = null, ...rest } of regions) {
    const data = { ...rest, parentSlug };
    const row = await prisma.region.upsert({ where: { slug }, create: { slug, ...data }, update: data });
    regionIdBySlug.set(slug, row.id);
  }

  for (const { regionSlug, sourceKey, referenceDate, validFrom, ...data } of rentStats) {
    const regionId = regionIdBySlug.get(regionSlug);
    const sourceId = idByKey.get(sourceKey);
    if (!regionId || !sourceId) {
      throw new Error(`Rent figure for ${regionSlug} references an unknown region or source`);
    }
    const values = { ...data, regionId, sourceId, validFrom: new Date(validFrom) };
    await prisma.rentStat.upsert({
      where: { regionId_referenceDate: { regionId, referenceDate: new Date(referenceDate) } },
      create: { ...values, referenceDate: new Date(referenceDate) },
      update: values,
    });
  }

  for (const { regionSlug, sourceKey, referenceDate, validFrom, occupation, ...data } of payStats) {
    const regionId = regionIdBySlug.get(regionSlug);
    const sourceId = idByKey.get(sourceKey);
    if (!regionId || !sourceId) {
      throw new Error(`Pay figure for ${regionSlug} references an unknown region or source`);
    }
    const values = { ...data, occupation, regionId, sourceId, validFrom: new Date(validFrom) };
    await prisma.payStat.upsert({
      where: { regionId_occupation_referenceDate: { regionId, occupation, referenceDate: new Date(referenceDate) } },
      create: { ...values, referenceDate: new Date(referenceDate) },
      update: values,
    });
  }

  console.log(
    `Seeded ${sources.length} sources, ${thresholds.length} thresholds, ${contributionRates.length} contribution rates, ${rentStats.length} rent figures and ${payStats.length} pay figures`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
