-- CreateEnum
CREATE TYPE "RentMeasure" AS ENUM ('ASKING', 'EXISTING');

-- AlterTable
ALTER TABLE "rent_stats" ADD COLUMN     "measure" "RentMeasure" NOT NULL DEFAULT 'EXISTING';
