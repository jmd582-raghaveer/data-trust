-- CreateEnum
CREATE TYPE "MappingType" AS ENUM ('CACHE', 'RULE', 'AI', 'MOCK');

-- CreateEnum
CREATE TYPE "MappingStatus" AS ENUM ('VALID', 'STALE', 'INVALID');

-- CreateTable
CREATE TABLE "KPIMappingCache" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "statementHash" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "mappedColumns" JSONB NOT NULL,
    "availableColumns" JSONB,
    "confidence" DOUBLE PRECISION NOT NULL,
    "mappingType" "MappingType" NOT NULL,
    "mappingStatus" "MappingStatus" NOT NULL DEFAULT 'VALID',
    "reasoning" TEXT,
    "modelUsed" TEXT,
    "sourceCount" INTEGER NOT NULL DEFAULT 0,
    "isUserApproved" BOOLEAN NOT NULL DEFAULT false,
    "isUserOverridden" BOOLEAN NOT NULL DEFAULT false,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "schemaHash" TEXT,
    "expiresAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KPIMappingCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KPIMappingFeedback" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "statementHash" TEXT NOT NULL,
    "accepted" BOOLEAN NOT NULL,
    "overridden" BOOLEAN NOT NULL,
    "feedback" TEXT,
    "originalConfidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KPIMappingFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "KPIMappingCache_projectId_statementHash_key" ON "KPIMappingCache"("projectId", "statementHash");

-- AddForeignKey
ALTER TABLE "KPIMappingCache" ADD CONSTRAINT "KPIMappingCache_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIMappingFeedback" ADD CONSTRAINT "KPIMappingFeedback_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
