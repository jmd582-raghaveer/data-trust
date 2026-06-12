import { NextResponse } from "next/server"
import { getReportData } from "@/lib/report-data"

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { latestRun, kpis } = await getReportData(id)

    if (!latestRun) {
      return NextResponse.json({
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
