-- DropForeignKey
ALTER TABLE "KPIResult" DROP CONSTRAINT "KPIResult_kpiId_fkey";

-- DropForeignKey
ALTER TABLE "KPIResult" DROP CONSTRAINT "KPIResult_runId_fkey";

-- DropForeignKey
ALTER TABLE "ReadinessResult" DROP CONSTRAINT "ReadinessResult_kpiResultId_fkey";

-- AddForeignKey
ALTER TABLE "KPIResult" ADD CONSTRAINT "KPIResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReadinessRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIResult" ADD CONSTRAINT "KPIResult_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "KPI"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadinessResult" ADD CONSTRAINT "ReadinessResult_kpiResultId_fkey" FOREIGN KEY ("kpiResultId") REFERENCES "KPIResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;
