-- CreateEnum
CREATE TYPE "CheckTrigger" AS ENUM ('SAVED', 'RULES_CHANGED', 'PROFILE_CHANGED');

-- CreateTable
CREATE TABLE "saved_jobs" (
    "id" UUID NOT NULL,
    "client_key_hash" CHAR(64) NOT NULL,
    "url" TEXT NOT NULL,
    "site" VARCHAR(32) NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "annual_salary_eur" DECIMAL(12,2) NOT NULL,
    "isco08_code" VARCHAR(4),
    "profile" JSONB NOT NULL,
    "rules_version" CHAR(64) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_job_checks" (
    "id" UUID NOT NULL,
    "saved_job_id" UUID NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "evaluated_on" DATE NOT NULL,
    "trigger" "CheckTrigger" NOT NULL,
    "rules_version" CHAR(64) NOT NULL,
    "summary" JSONB NOT NULL,

    CONSTRAINT "saved_job_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_alerts" (
    "id" UUID NOT NULL,
    "saved_job_id" UUID NOT NULL,
    "check_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),
    "changes" JSONB NOT NULL,

    CONSTRAINT "job_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_jobs_rules_version_idx" ON "saved_jobs"("rules_version");

-- CreateIndex
CREATE UNIQUE INDEX "saved_jobs_client_key_hash_url_key" ON "saved_jobs"("client_key_hash", "url");

-- CreateIndex
CREATE INDEX "saved_job_checks_saved_job_id_checked_at_idx" ON "saved_job_checks"("saved_job_id", "checked_at" DESC);

-- CreateIndex
CREATE INDEX "job_alerts_saved_job_id_created_at_idx" ON "job_alerts"("saved_job_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "saved_job_checks" ADD CONSTRAINT "saved_job_checks_saved_job_id_fkey" FOREIGN KEY ("saved_job_id") REFERENCES "saved_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_saved_job_id_fkey" FOREIGN KEY ("saved_job_id") REFERENCES "saved_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_check_id_fkey" FOREIGN KEY ("check_id") REFERENCES "saved_job_checks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
