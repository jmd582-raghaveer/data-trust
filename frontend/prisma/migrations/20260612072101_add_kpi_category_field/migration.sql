-- DropForeignKey
ALTER TABLE "KPI" DROP CONSTRAINT "KPI_projectId_fkey";

-- AlterTable
ALTER TABLE "KPI" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'General';

-- AddForeignKey
ALTER TABLE "KPI" ADD CONSTRAINT "KPI_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
