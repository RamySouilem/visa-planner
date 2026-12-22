-- CreateEnum
CREATE TYPE "RegionKind" AS ENUM ('COUNTRY', 'STATE', 'CITY');

-- CreateTable
CREATE TABLE "regions" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "kind" "RegionKind" NOT NULL,
    "country" CHAR(2) NOT NULL,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rent_stats" (
    "id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "eur_per_m2" DECIMAL(6,2) NOT NULL,
    "reference_date" DATE NOT NULL,
    "valid_from" DATE NOT NULL,
    "note" TEXT,
    "source_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rent_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "regions_slug_key" ON "regions"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "rent_stats_region_id_reference_date_key" ON "rent_stats"("region_id", "reference_date");

-- AddForeignKey
ALTER TABLE "rent_stats" ADD CONSTRAINT "rent_stats_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rent_stats" ADD CONSTRAINT "rent_stats_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
