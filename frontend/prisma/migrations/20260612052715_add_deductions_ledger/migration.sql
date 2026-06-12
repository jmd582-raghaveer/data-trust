-- AlterTable
ALTER TABLE "ReadinessRun" ADD COLUMN     "assessmentDurationMs" INTEGER,
ADD COLUMN     "deductionCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "deductions" JSONB,
ADD COLUMN     "engineVersion" TEXT NOT NULL DEFAULT '1.0';
