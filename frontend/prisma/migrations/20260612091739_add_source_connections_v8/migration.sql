-- CreateEnum
CREATE TYPE "Environment" AS ENUM ('DEV', 'QA', 'PROD');

-- CreateEnum
CREATE TYPE "ConnectionHealth" AS ENUM ('CONNECTED', 'WARNING', 'FAILED');

-- CreateEnum
CREATE TYPE "SyncFrequency" AS ENUM ('MANUAL', 'HOURLY', 'DAILY', 'WEEKLY');

-- AlterTable
ALTER TABLE "Source" ADD COLUMN     "connectionId" TEXT;

-- CreateTable
CREATE TABLE "SourceConnection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "environment" "Environment",
    "credentialRef" TEXT,
    "metadata" JSONB NOT NULL,
    "status" TEXT NOT NULL,
    "connectionHealth" "ConnectionHealth" NOT NULL DEFAULT 'CONNECTED',
    "syncFrequency" "SyncFrequency" NOT NULL DEFAULT 'MANUAL',
    "alertEnabled" BOOLEAN NOT NULL DEFAULT true,
    "totalSyncs" INTEGER NOT NULL DEFAULT 0,
    "totalFailures" INTEGER NOT NULL DEFAULT 0,
    "schemaDriftDetected" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[],
    "lastTested" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "lastSuccessfulSync" TIMESTAMP(3),
    "supportedOperations" JSONB,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceSchemaCache" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "schemaJson" JSONB NOT NULL,
    "schemaHash" TEXT NOT NULL,
    "tableCount" INTEGER,
    "columnCount" INTEGER,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SourceSchemaCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectionAuditLog" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConnectionAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SourceConnection_projectId_name_key" ON "SourceConnection"("projectId", "name");

-- AddForeignKey
ALTER TABLE "Source" ADD CONSTRAINT "Source_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SourceConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceConnection" ADD CONSTRAINT "SourceConnection_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceSchemaCache" ADD CONSTRAINT "SourceSchemaCache_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SourceConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectionAuditLog" ADD CONSTRAINT "ConnectionAuditLog_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SourceConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
