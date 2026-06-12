import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import { resolveKPIMapping } from "@/lib/ai-resolver"

const prisma = new PrismaClient()
const ENGINE_URL = process.env.NEXT_PUBLIC_ENGINE_URL || "http://127.0.0.1:8000"

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    // 1. Fetch Project Details, KPIs, Sources (with their connections) and Join Relationships
    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        kpis: true,
        sources: {
          where: {
            OR: [
              { connectionId: null },
              {
                connection: {
                  deletedAt: null
                }
              }
            ]
          },
          include: {
            connection: true
          }
        },
        relationships: true
      }
    })

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    if (project.kpis.length === 0) {
      return NextResponse.json({ error: "No KPIs defined for this project" }, { status: 400 })
    }

    if (project.sources.length === 0) {
      return NextResponse.json({ error: "No data sources configured for this project" }, { status: 400 })
    }

    const startTime = Date.now()

    // Map source and relationship configurations to payload lists
    const sourcesPayload = project.sources.map(s => {
      const meta = s.metadata as any
      const connMeta = s.connection?.metadata as any
      const pathValue = connMeta?.path || connMeta?.url || meta?.path || ""
      return {
        name: s.name,
        type: s.type,
        path: pathValue
      }
    })

    const relationshipsPayload = project.relationships.map(r => ({
      left_table: r.leftTable,
      left_column: r.leftColumn,
      right_table: r.rightTable,
      right_column: r.rightColumn
    }))

    // Discover schema columns for logging metadata context in Sprint 3 / V1.2 preparation
    let availableColumns: string[] = []
    let schemaTables: any[] = []
    try {
      const schemaRes = await fetch(`${ENGINE_URL}/api/v1/schema/discover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sources: sourcesPayload
        })
      })
      if (schemaRes.ok) {
        const schemaData = await schemaRes.json()
        if (schemaData.tables) {
          schemaTables = schemaData.tables
          for (const table of schemaData.tables as any[]) {
            if (table.columns) {
              for (const col of table.columns as any[]) {
                availableColumns.push(col.name)
              }
            }
          }
        }
      }
    } catch (err: any) {
      console.error("Failed to fetch source schema discover columns for context logging:", err.message)
    }

    // 2. Initialize ReadinessRun
    let run = await prisma.readinessRun.create({
      data: {
        score: 0.0,
        status: "Blocked",
        schemaCoverage: 0.0,
        dataHealth: 0.0,
        freshness: 0.0,
        projectId: id
      }
    })

    let sumScore = 0
    let sumSchemaCoverage = 0
    let sumDataHealth = 0
    let sumFreshness = 0
    let overallStatus = "Ready"

    // Group deductions from each KPI to calculate project average
    const aggregatedDeductions: Record<string, any> = {}

    // 3. Run audit engine for each KPI
    for (const kpi of project.kpis) {
      let score = 0.0
      let status = "Blocked"
      let schemaCoverage = 0.0
      let dataHealth = 0.0
      let freshness = 0.0
      let issues: any[] = []

      try {
        const mapping = await resolveKPIMapping(id, kpi.statement)
        const engineRes = await fetch(`${ENGINE_URL}/api/v1/readiness/calculate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kpi: kpi.statement,
            sources: sourcesPayload,
            relationships: relationshipsPayload,
            required_fields: mapping.mappedColumns.map(c => c.column),
            mapping_confidence: mapping.confidence,
            mapping_type: mapping.mappingType,
            mapping_reasoning: mapping.reasoning,
            mapped_sources: Array.from(new Set(mapping.mappedColumns.map(c => c.source)))
          }),
          cache: "no-store"
        })

        if (engineRes.ok) {
          const data = await engineRes.json()
          score = data.score
          status = data.status
          schemaCoverage = data.schema_coverage
          dataHealth = data.data_health
          freshness = data.freshness
          issues = data.issues || []

          // Capture score deductions
          if (data.deductions && Array.isArray(data.deductions)) {
            for (const dec of data.deductions) {
              const key = `${dec.category}-${dec.description}`
              if (!aggregatedDeductions[key]) {
                aggregatedDeductions[key] = {
                  category: dec.category,
                  severity: dec.severity,
                  description: dec.description,
                  penaltySum: dec.penalty,
                  impactedFields: new Set(dec.impacted_fields || []),
                  recommendation: dec.recommendation || null,
                  alternatives: dec.alternatives || [],
                  confidence: dec.confidence !== undefined ? dec.confidence : 0.0,
                  recommendationType: dec.recommendation_type || "INGESTION_REQUIRED",
                  suggestion: dec.suggestion || null
                }
              } else {
                aggregatedDeductions[key].penaltySum += dec.penalty
                if (dec.impacted_fields) {
                  dec.impacted_fields.forEach((f: string) => aggregatedDeductions[key].impactedFields.add(f))
                }
              }
            }
          }
        } else {
          const text = await engineRes.text()
          issues = [{
            field: "Engine Service",
            type: "MISSING_SCHEMA",
            severity: "HIGH",
            count: 0,
            problem: `Engine returned error: ${text}`
          }]
        }
      } catch (err: any) {
        issues = [{
          field: "Engine Connection",
          type: "MISSING_SCHEMA",
          severity: "HIGH",
          count: 0,
          problem: `Failed to connect to engine at ${ENGINE_URL}: ${err.message}`
        }]
      }

      // Create KPIResult
      const kpiResult = await prisma.kPIResult.create({
        data: {
          runId: run.id,
          kpiId: kpi.id,
          score,
          status
        }
      })

      // Create detailed ReadinessResults & audit log recommendation decisions
      for (const issue of issues) {
        await prisma.readinessResult.create({
          data: {
            kpiResultId: kpiResult.id,
            field: issue.field,
            table: issue.table || null,
            type: issue.type,
            severity: issue.severity,
            count: issue.count,
            problem: issue.problem,
            recommendation: issue.recommendation || null,
            alternatives: issue.alternatives || null,
            confidence: issue.confidence !== undefined ? issue.confidence : null,
            recommendationType: issue.recommendation_type || null
          }
        })

        if (issue.type === "MISSING_SCHEMA") {
          await prisma.recommendationLog.create({
            data: {
              projectId: id,
              missingField: issue.field,
              suggestion: issue.suggestion || "",
              alternatives: {
                missingField: issue.field,
                availableColumns: availableColumns
              },
              confidence: issue.confidence || 0.0,
              recommendationType: issue.recommendation_type || "INGESTION_REQUIRED"
            }
          })
        }
      }

      // Accumulate aggregates
      sumScore += score
      sumSchemaCoverage += schemaCoverage
      sumDataHealth += dataHealth
      sumFreshness += freshness

      // Overall Status progression logic
      if (status === "Blocked") {
        overallStatus = "Blocked"
      } else if (status === "Review" && overallStatus !== "Blocked") {
        overallStatus = "Review"
      }
    }

    const totalKpis = project.kpis.length
    const finalScore = parseFloat((sumScore / totalKpis).toFixed(2))
    const finalSchemaCoverage = parseFloat((sumSchemaCoverage / totalKpis).toFixed(2))
    
    // Calculate overall data health and freshness as the average of all sources' health/freshness scores
    let finalDataHealth = 100.0
    let finalFreshness = 100.0
    if (schemaTables && schemaTables.length > 0) {
      const totalHealth = schemaTables.reduce((sum: number, t: any) => sum + (t.health_score ?? 100.0), 0)
      finalDataHealth = parseFloat((totalHealth / schemaTables.length).toFixed(2))
      
      const totalFreshness = schemaTables.reduce((sum: number, t: any) => sum + (t.freshness_score ?? 100.0), 0)
      finalFreshness = parseFloat((totalFreshness / schemaTables.length).toFixed(2))
    } else {
      finalDataHealth = parseFloat((sumDataHealth / totalKpis).toFixed(2))
      finalFreshness = parseFloat((sumFreshness / totalKpis).toFixed(2))
    }

    // Form final project level deductions list by averaging and merging fields
    const finalDeductions = Object.values(aggregatedDeductions).map(d => ({
      category: d.category,
      severity: d.severity,
      description: d.description,
      penalty: parseFloat((d.penaltySum / totalKpis).toFixed(2)),
      impacted_fields: Array.from(d.impactedFields),
      recommendation: (d as any).recommendation,
      alternatives: (d as any).alternatives,
      confidence: (d as any).confidence,
      recommendation_type: (d as any).recommendationType,
      suggestion: (d as any).suggestion
    }))

    const assessmentDurationMs = Date.now() - startTime

    // Update ReadinessRun with final metrics
    run = await prisma.readinessRun.update({
      where: { id: run.id },
      data: {
        score: finalScore,
        status: overallStatus,
        schemaCoverage: finalSchemaCoverage,
        dataHealth: finalDataHealth,
        freshness: finalFreshness,
        deductions: finalDeductions as any,
        deductionCount: finalDeductions.length,
        assessmentDurationMs
      },
      include: {
        kpiResults: {
          include: {
            kpi: true,
            issues: true
          }
        }
      }
    })

    // Map required fields for each KPI based on a static dictionary to identify KPI impact
    const KPI_DICT: Record<string, string[]> = {
      "customer satisfaction": ["satisfaction_rating", "customer_feedback"],
      "gross margin": ["total_amount", "cost"],
      "customer churn": ["active_flag", "customer_id"],
      "order fulfillment": ["created_at", "fulfilled_at"],
      "recurring revenue": ["monthly_recurring_revenue", "created_at"],
      "nps score": ["nps_score", "created_at"],
      "total revenue": ["total_amount"],
      "revenue": ["total_amount"]
    }

    // Save SourceHealthSnapshot for each source
    for (const source of project.sources) {
      const matchedTable = schemaTables.find((t: any) => t.name === source.name)
      if (matchedTable) {
        // Calculate completeness, validity, uniqueness
        let completenessSum = 0
        let validitySum = 0
        let uniquenessSum = 0
        const colsCount = matchedTable.columns?.length || 0

        if (colsCount > 0) {
          matchedTable.columns.forEach((c: any) => {
            completenessSum += (100.0 - (c.null_pct || 0.0))
            validitySum += (c.validity_pct ?? 100.0)
            uniquenessSum += (c.uniqueness_pct ?? 100.0)
          })
        }

        const completeness = colsCount > 0 ? parseFloat((completenessSum / colsCount).toFixed(2)) : 100.0
        const validity = colsCount > 0 ? parseFloat((validitySum / colsCount).toFixed(2)) : 100.0
        const uniqueness = colsCount > 0 ? parseFloat((uniquenessSum / colsCount).toFixed(2)) : 100.0
        const freshness = matchedTable.freshness_score ?? 100.0
        const healthScore = matchedTable.health_score ?? 100.0

        // Calculate KPI impact score: how many KPIs use columns from this source
        let impactScore = 0
        const colNames = new Set(matchedTable.columns?.map((c: any) => c.name.toLowerCase()) || [])
        for (const kpi of project.kpis) {
          const stmt = kpi.statement.toLowerCase()
          let reqFields: string[] = []
          for (const [phrase, fields] of Object.entries(KPI_DICT)) {
            if (stmt.includes(phrase)) {
              reqFields = fields
              break
            }
          }
          if (reqFields.some(f => colNames.has(f.toLowerCase()))) {
            impactScore++
          }
        }

        // Determine Status
        let status = "READY"
        if (healthScore < 70) {
          status = "BLOCKED"
        } else if (healthScore < 90) {
          status = "REVIEW"
        }

        const tableDuration = Math.round(assessmentDurationMs / project.sources.length)

        await prisma.sourceHealthSnapshot.create({
          data: {
            sourceId: source.id,
            runId: run.id,
            healthScore,
            completeness,
            validity,
            uniqueness,
            freshness,
            recordCount: matchedTable.row_count || 0,
            missingCount: matchedTable.missing_count || 0,
            invalidCount: matchedTable.invalid_count || 0,
            duplicateCount: matchedTable.duplicate_count || 0,
            impactScore,
            status,
            assessmentDurationMs: tableDuration,
            columns: matchedTable.columns || [],
            previewRows: matchedTable.preview_rows || []
          }
        })
      }
    }

    return NextResponse.json(run)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
