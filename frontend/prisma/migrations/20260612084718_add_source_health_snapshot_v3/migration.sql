-- AlterTable
ALTER TABLE "Source" ADD COLUMN     "category" TEXT;

-- CreateTable
CREATE TABLE "SourceHealthSnapshot" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "healthScore" DOUBLE PRECISION NOT NULL,
    "completeness" DOUBLE PRECISION NOT NULL,
    "validity" DOUBLE PRECISION NOT NULL,
    "uniqueness" DOUBLE PRECISION NOT NULL,
    "freshness" DOUBLE PRECISION NOT NULL,
    "recordCount" INTEGER NOT NULL,
    "impactScore" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "assessmentDurationMs" INTEGER,
    "columns" JSONB,
    "previewRows" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SourceHealthSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SourceHealthSnapshot_runId_sourceId_key" ON "SourceHealthSnapshot"("runId", "sourceId");

-- AddForeignKey
ALTER TABLE "SourceHealthSnapshot" ADD CONSTRAINT "SourceHealthSnapshot_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceHealthSnapshot" ADD CONSTRAINT "SourceHealthSnapshot_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReadinessRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
