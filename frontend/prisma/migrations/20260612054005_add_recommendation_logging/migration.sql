-- AlterTable
ALTER TABLE "ReadinessResult" ADD COLUMN     "alternatives" JSONB,
ADD COLUMN     "confidence" DOUBLE PRECISION,
ADD COLUMN     "recommendation" TEXT,
ADD COLUMN     "recommendationType" TEXT;

-- CreateTable
CREATE TABLE "RecommendationLog" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "missingField" TEXT NOT NULL,
    "suggestion" TEXT NOT NULL,
    "alternatives" JSONB,
    "confidence" DOUBLE PRECISION NOT NULL,
    "recommendationType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecommendationLog_pkey" PRIMARY KEY ("id")
);
