import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; sourceId: string }> }
) {
  try {
    const { id, sourceId } = await params

    // 1. Fetch Source Details
    const source = await prisma.source.findFirst({
      where: { id: sourceId, projectId: id }
    })

    if (!source) {
      return NextResponse.json({ error: "Source not found" }, { status: 404 })
    }

    // 2. Fetch Latest Source Snapshot
    const latestSnapshot = await prisma.sourceHealthSnapshot.findFirst({
      where: { sourceId },
      orderBy: { createdAt: "desc" }
    })

    // 3. Fetch Historical Snapshots (ascending order for charts)
    const historySnapshots = await prisma.sourceHealthSnapshot.findMany({
      where: { sourceId },
      orderBy: { createdAt: "asc" }
    })

    // 4. Fetch All KPIs in Project to map mappings and find which ones use this source
    const kpis = await prisma.kPI.findMany({
      where: { projectId: id }
    })

    // Map required fields to check KPI impact
    const KPI_DICT: Record<string, string[]> = {
      "customer satisfaction": ["satisfaction_rating", "customer_feedback"],
      "gross margin": ["total_amount", "cost"],
      "customer churn": ["active_flag", "customer_id"],
      "order fulfillment": ["created_at", "fulfilled_at"],
      "recurring revenue": ["monthly_recurring_revenue", "created_at"],
      "nps score": ["nps_score", "created_at"]
    }

    const matchedColumns = (latestSnapshot?.columns as any[]) || []
    const colNames = new Set(matchedColumns.map(c => c.name.toLowerCase()))

    // Filter KPIs that use columns from this source
    const mappedKpis = kpis.filter(kpi => {
      const stmt = kpi.statement.toLowerCase()
      let reqFields: string[] = []
      for (const [phrase, fields] of Object.entries(KPI_DICT)) {
        if (stmt.includes(phrase)) {
          reqFields = fields
          break
        }
      }
      return reqFields.some(f => colNames.has(f.toLowerCase()))
    }).map(kpi => ({
      id: kpi.id,
      statement: kpi.statement,
      category: kpi.category
    }))

    // 5. Fetch Latest Project Readiness Run to find the unresolved issues for this source
    const latestRun = await prisma.readinessRun.findFirst({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      include: {
        kpiResults: {
          include: {
            issues: true
          }
        }
      }
    })

    // Filter issues related to this source
    const issues: any[] = []
    const recommendations: any[] = []

    if (latestRun) {
      for (const kpiRes of latestRun.kpiResults) {
        for (const issue of kpiRes.issues) {
          if (issue.table === source.name) {
            issues.push({
              id: issue.id,
              field: issue.field,
              type: issue.type,
              severity: issue.severity,
              count: issue.count,
              problem: issue.problem,
              recommendation: issue.recommendation,
              createdAt: issue.createdAt
            })

            // Compile recommendations list
            if (issue.recommendation && !recommendations.some(r => r.recommendation === issue.recommendation)) {
              recommendations.push({
                recommendation: issue.recommendation,
                field: issue.field,
                confidence: issue.confidence ?? 0.85
              })
            }
          }
        }
      }
    }

    // 6. Lineage Graph Mapping Node Tree
    const lineage = {
      sourceNode: {
        id: source.id,
        name: source.name,
        type: "source",
        category: source.category || "Transactional"
      },
      joinRelationships: await prisma.sourceRelationship.findMany({
        where: {
          OR: [
            { leftSourceId: sourceId },
            { rightSourceId: sourceId }
          ]
        }
      }),
      kpiNodes: mappedKpis
    }

    return NextResponse.json({
      source: {
        id: source.id,
        name: source.name,
        type: source.type,
        category: source.category || "Transactional",
        metadata: source.metadata,
        createdAt: source.createdAt,
        updatedAt: source.updatedAt
      },
      latestSnapshot: latestSnapshot ? {
        id: latestSnapshot.id,
        healthScore: latestSnapshot.healthScore,
        completeness: latestSnapshot.completeness,
        validity: latestSnapshot.validity,
        uniqueness: latestSnapshot.uniqueness,
        freshness: latestSnapshot.freshness,
        recordCount: latestSnapshot.recordCount,
        impactScore: latestSnapshot.impactScore,
        status: latestSnapshot.status,
        assessmentDurationMs: latestSnapshot.assessmentDurationMs,
        columns: latestSnapshot.columns,
        previewRows: latestSnapshot.previewRows,
        createdAt: latestSnapshot.createdAt
      } : null,
      historySnapshots: historySnapshots.map(s => ({
        id: s.id,
        healthScore: s.healthScore,
        createdAt: s.createdAt
      })),
      issues,
      recommendations,
      kpis: mappedKpis,
      lineage,
      category: source.category || "Transactional",
      lastAssessmentAt: latestSnapshot?.createdAt || null
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
