-- AlterTable
ALTER TABLE "SourceHealthSnapshot" ADD COLUMN     "duplicateCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "invalidCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "missingCount" INTEGER NOT NULL DEFAULT 0;
