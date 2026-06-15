import { NextResponse } from "next/server"
import { getReportData } from "@/lib/report-data"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    // Update lastViewedAt
    await prisma.project.update({
      where: { id },
      data: { lastViewedAt: new Date() }
    })

    const { project, latestRun, kpis } = await getReportData(id)

    // Gather resources counts
    const connectionsCount = await prisma.sourceConnection.count({
      where: { projectId: id, deletedAt: null }
    })

    const sourcesCount = await prisma.source.count({
      where: {
        projectId: id,
        OR: [
          { connectionId: null },
          { connection: { deletedAt: null } }
        ]
      }
    })

    const kpisCount = kpis.length
    const runsCount = await prisma.readinessRun.count({
      where: { projectId: id }
    })

    // Calculate dynamic health status
    let projectHealth = "NOT_STARTED"
    if (runsCount > 0 && latestRun) {
      const target = project.targetReadiness || 90
      if (latestRun.score >= target) {
        projectHealth = "HEALTHY"
      } else if (latestRun.score >= 70) {
        projectHealth = "WARNING"
      } else {
        projectHealth = "CRITICAL"
      }
    }

    const onboardingCompleted = connectionsCount > 0 && sourcesCount > 0 && kpisCount > 0 && runsCount > 0

    if (!latestRun) {
      return NextResponse.json({
        name: project.name,
        description: project.description,
        industry: project.industry,
        environment: project.environment,
        template: project.template,
        targetReadiness: project.targetReadiness,
        isFavorite: project.isFavorite,
        lastViewedAt: project.lastViewedAt,
        connectionsCount,
        sourcesCount,
        kpisCount,
        runsCount,
        projectHealth,
        onboardingCompleted,
        score: 0.0,
        status: "Draft",
        coverage: 0.0,
        health: 0.0,
        freshness: 0.0,
        deductions: [],
        deductionCount: 0,
        assessmentDurationMs: null,
        kpis: {
          ready: 0,
          review: 0,
          blocked: kpis.length
        },
        topIssues: []
      })
    }

    // Count states among individual KPI results in the latest run
    const ready = latestRun.kpiResults.filter(r => r.status === "Ready").length
    const review = latestRun.kpiResults.filter(r => r.status === "Review").length
    const blocked = latestRun.kpiResults.filter(r => r.status === "Blocked").length

    // Group issues by field name to compute KPI impact score
    const issuesByField: Record<string, { field: string; impactScore: number }> = {}
    for (const kpiRes of latestRun.kpiResults) {
      for (const issue of kpiRes.issues) {
        if (!issuesByField[issue.field]) {
          issuesByField[issue.field] = { field: issue.field, impactScore: 0 }
        }
        issuesByField[issue.field].impactScore += 1
      }
    }

    const topIssues = Object.values(issuesByField)
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 5)

    return NextResponse.json({
      name: project.name,
      description: project.description,
      industry: project.industry,
      environment: project.environment,
      template: project.template,
      targetReadiness: project.targetReadiness,
      isFavorite: project.isFavorite,
      lastViewedAt: project.lastViewedAt,
      connectionsCount,
      sourcesCount,
      kpisCount,
      runsCount,
      projectHealth,
      onboardingCompleted,
      score: latestRun.score,
      status: latestRun.status,
      coverage: latestRun.schemaCoverage || 0.0,
      health: latestRun.dataHealth || 0.0,
      freshness: latestRun.freshness || 0.0,
      deductions: latestRun.deductions || [],
      deductionCount: latestRun.deductionCount || 0,
      assessmentDurationMs: latestRun.assessmentDurationMs || null,
      kpis: {
        ready,
        review,
        blocked
      },
      topIssues
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
