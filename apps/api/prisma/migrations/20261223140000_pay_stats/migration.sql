-- AlterTable
ALTER TABLE "regions" ADD COLUMN     "parent_slug" TEXT;

-- CreateTable
CREATE TABLE "pay_stats" (
    "id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "occupation" VARCHAR(5) NOT NULL,
    "median_eur" DECIMAL(10,2) NOT NULL,
    "lower_quartile_eur" DECIMAL(10,2),
    "upper_quartile_eur" DECIMAL(10,2),
    "reference_date" DATE NOT NULL,
    "valid_from" DATE NOT NULL,
    "note" TEXT,
    "source_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pay_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pay_stats_region_id_occupation_reference_date_key" ON "pay_stats"("region_id", "occupation", "reference_date");

-- AddForeignKey
ALTER TABLE "pay_stats" ADD CONSTRAINT "pay_stats_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pay_stats" ADD CONSTRAINT "pay_stats_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

