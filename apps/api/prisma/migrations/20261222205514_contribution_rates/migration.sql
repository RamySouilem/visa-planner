-- CreateTable
CREATE TABLE "contribution_rates" (
    "id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "code" TEXT NOT NULL,
    "rate_percent" DECIMAL(6,3) NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,
    "legal_basis" TEXT NOT NULL,
    "note" TEXT,
    "source_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contribution_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contribution_rates_country_code_idx" ON "contribution_rates"("country", "code");

-- CreateIndex
CREATE UNIQUE INDEX "contribution_rates_code_valid_from_key" ON "contribution_rates"("code", "valid_from");

-- AddForeignKey
ALTER TABLE "contribution_rates" ADD CONSTRAINT "contribution_rates_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
