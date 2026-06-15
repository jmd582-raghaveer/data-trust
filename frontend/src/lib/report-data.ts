import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export interface ReportData {
  project: {
    id: string
    name: string
    description?: string | null
    industry?: string | null
    environment?: string | null
    status: string
    template?: string | null
    targetReadiness?: number | null
    isFavorite?: boolean | null
    lastViewedAt?: Date | null
    sources: any[]
  }
  latestRun: {
    id: string
    score: number
    status: string
    schemaCoverage: number | null
    dataHealth: number | null
    freshness: number | null
    deductions: any[]
    deductionCount: number
    assessmentDurationMs: number | null
    engineVersion: string
    createdAt: Date
    kpiResults: any[]
  } | null
  kpis: any[]
}

export async function getReportData(projectId: string): Promise<ReportData> {
  // 1. Fetch project profile and connected sources
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      sources: true
    }
  })

  if (!project) {
    throw new Error("Project not found")
  }

  // 2. Fetch latest readiness assessment run along with KPI results and anomalies
  const latestRun = await prisma.readinessRun.findFirst({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      kpiResults: {
        include: {
          kpi: true,
          issues: true
        }
      }
    }
  })

  // 3. Fetch all KPIs defined for the project
  const kpis = await prisma.kPI.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" }
  })

  return {
    project,
    latestRun: latestRun ? {
      ...latestRun,
      deductions: (latestRun.deductions as any[]) || []
    } : null,
    kpis
  }
}
