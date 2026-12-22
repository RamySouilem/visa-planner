-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('LAW', 'NOTICE', 'STATISTIC', 'TAX_ALGORITHM', 'GUIDANCE');

-- CreateEnum
CREATE TYPE "ChangeStatus" AS ENUM ('OPEN', 'REVIEWED', 'APPLIED', 'IGNORED');

-- CreateEnum
CREATE TYPE "ThresholdPeriod" AS ENUM ('YEAR', 'MONTH');

-- CreateTable
CREATE TABLE "sources" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL,
    "language" VARCHAR(5) NOT NULL,
    "watched" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_snapshots" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "http_status" INTEGER NOT NULL,
    "content_hash" CHAR(64) NOT NULL,
    "extracted_text" TEXT NOT NULL,

    CONSTRAINT "source_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_changes" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "prev_snapshot_id" UUID NOT NULL,
    "new_snapshot_id" UUID NOT NULL,
    "detected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diff_summary" TEXT NOT NULL,
    "status" "ChangeStatus" NOT NULL DEFAULT 'OPEN',

    CONSTRAINT "source_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thresholds" (
    "id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "code" TEXT NOT NULL,
    "amount_eur" DECIMAL(12,2) NOT NULL,
    "period" "ThresholdPeriod" NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,
    "legal_basis" TEXT NOT NULL,
    "note" TEXT,
    "source_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thresholds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sources_key_key" ON "sources"("key");

-- CreateIndex
CREATE INDEX "source_snapshots_source_id_fetched_at_idx" ON "source_snapshots"("source_id", "fetched_at" DESC);

-- CreateIndex
CREATE INDEX "source_changes_status_idx" ON "source_changes"("status");

-- CreateIndex
CREATE INDEX "thresholds_country_code_idx" ON "thresholds"("country", "code");

-- CreateIndex
CREATE UNIQUE INDEX "thresholds_code_valid_from_key" ON "thresholds"("code", "valid_from");

-- AddForeignKey
ALTER TABLE "source_snapshots" ADD CONSTRAINT "source_snapshots_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_changes" ADD CONSTRAINT "source_changes_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_changes" ADD CONSTRAINT "source_changes_prev_snapshot_id_fkey" FOREIGN KEY ("prev_snapshot_id") REFERENCES "source_snapshots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_changes" ADD CONSTRAINT "source_changes_new_snapshot_id_fkey" FOREIGN KEY ("new_snapshot_id") REFERENCES "source_snapshots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thresholds" ADD CONSTRAINT "thresholds_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
