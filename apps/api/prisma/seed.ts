import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { contributionRates, sources, thresholds } from './seed-data.js';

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

  console.log(
    `Seeded ${sources.length} sources, ${thresholds.length} thresholds and ${contributionRates.length} contribution rates`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
