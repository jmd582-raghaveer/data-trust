import { NextResponse } from "next/server"
import { getReportData } from "@/lib/report-data"
import ExcelJS from "exceljs"

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { project, latestRun, kpis } = await getReportData(id)

    if (!latestRun) {
      return NextResponse.json({ error: "No assessment runs found for this project." }, { status: 400 })
    }

    const workbook = new ExcelJS.Workbook()
    workbook.creator = "DataTrust Platform"
    workbook.created = new Date()

    // ==========================================
    // SHEET 1: EXECUTIVE SUMMARY
    // ==========================================
    const sheet1 = workbook.addWorksheet("Executive Summary")
    
    // Title banner
    sheet1.addRow([])
    sheet1.addRow(["DATATRUST DATA ASSURANCE REPORT"])
    sheet1.addRow(["Executive Readiness Audit Summary"])
    sheet1.addRow([])

    // Project profile metadata
    sheet1.addRow(["Project Name:", project.name])
    sheet1.addRow(["Source File/Database:", project.sources[0]?.metadata?.path || project.sources[0]?.name || "N/A"])
    sheet1.addRow(["Assessment Date:", new Date(latestRun.createdAt).toLocaleString()])
    sheet1.addRow(["Engine Version:", latestRun.engineVersion])
    sheet1.addRow(["Generated At:", new Date().toLocaleString()])
    sheet1.addRow(["Audit Duration:", latestRun.assessmentDurationMs ? `${(latestRun.assessmentDurationMs / 1000).toFixed(2)}s` : "N/A"])
    sheet1.addRow([])

    // Score Summary
    sheet1.addRow(["Readiness Score:", `${latestRun.score.toFixed(2)}%`])
    sheet1.addRow(["Evaluation Status:", latestRun.status])
    sheet1.addRow(["Schema Coverage:", `${(latestRun.schemaCoverage || 0).toFixed(2)}%`])
    sheet1.addRow(["Data Health Index:", `${(latestRun.dataHealth || 0).toFixed(2)}%`])
    sheet1.addRow(["Data Freshness:", `${(latestRun.freshness || 0).toFixed(2)}%`])
    sheet1.addRow([])

    // KPI Counts
    const readyKpisCount = latestRun.kpiResults.filter(r => r.status === "Ready").length
    const reviewKpisCount = latestRun.kpiResults.filter(r => r.status === "Review").length
    const blockedKpisCount = latestRun.kpiResults.filter(r => r.status === "Blocked").length
    sheet1.addRow(["Ready KPIs:", readyKpisCount])
    sheet1.addRow(["Review Warnings:", reviewKpisCount])
    sheet1.addRow(["Blocked Mappings:", blockedKpisCount])

    // Styling sheet 1
    sheet1.getColumn(1).width = 25
    sheet1.getColumn(2).width = 50
    
    // Bold left columns
    sheet1.eachRow((row, rowNumber) => {
      if (rowNumber > 4) {
        row.getCell(1).font = { bold: true }
      }
    })
    sheet1.getCell("A2").font = { size: 16, bold: true, color: { argb: "FF4F46E5" } }
    sheet1.getCell("A3").font = { size: 12, italic: true }

    // ==========================================
    // SHEET 2: KPI RESULTS
    // ==========================================
    const sheet2 = workbook.addWorksheet("KPI Results")
    sheet2.addRow(["KPI Results Registry"])
    sheet2.addRow([])
    sheet2.addRow(["KPI Statement", "Evaluation Score", "Status", "Mapped required fields"])

    for (const res of latestRun.kpiResults) {
      // Find required fields from registry definition
      const fields = res.issues?.map((i: any) => i.field) || []
      const uniqueFields = Array.from(new Set(fields)).join(", ")
      sheet2.addRow([
        res.kpi?.statement || "N/A",
        `${res.score.toFixed(1)}%`,
        res.status,
        uniqueFields || "Complies with schema mapping"
      ])
    }

    sheet2.getColumn(1).width = 60
    sheet2.getColumn(2).width = 18
    sheet2.getColumn(3).width = 15
    sheet2.getColumn(4).width = 40
    
    // Style table headers
    const row2 = sheet2.getRow(3)
    row2.font = { bold: true }
    for (let i = 1; i <= 4; i++) {
      row2.getCell(i).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE4E4E7" }
      }
    }

    // ==========================================
    // SHEET 3: DEDUCTIONS LEDGER
    // ==========================================
    const sheet3 = workbook.addWorksheet("Deductions Ledger")
    sheet3.addRow(["Deductions Ledger Log"])
    sheet3.addRow([])
    sheet3.addRow(["Deduction Category", "Penalty Points", "Description", "Severity Level", "Impacted Fields"])

    for (const dec of latestRun.deductions) {
      sheet3.addRow([
        dec.category.replace("_", " "),
        dec.penalty,
        dec.description,
        dec.severity || "MEDIUM",
        Array.isArray(dec.impacted_fields) ? dec.impacted_fields.join(", ") : ""
      ])
    }

    sheet3.getColumn(1).width = 25
    sheet3.getColumn(2).width = 18
    sheet3.getColumn(3).width = 50
    sheet3.getColumn(4).width = 15
    sheet3.getColumn(5).width = 30
    
    const row3 = sheet3.getRow(3)
    row3.font = { bold: true }
    for (let i = 1; i <= 5; i++) {
      row3.getCell(i).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE4E4E7" }
      }
    }

    // ==========================================
    // SHEET 4: PRIORITIZED ISSUES & RESOLUTIONS
    // ==========================================
    const sheet4 = workbook.addWorksheet("Prioritized Issues")
    sheet4.addRow(["Prioritized Gaps & Action Center Instructions"])
    sheet4.addRow([])
    sheet4.addRow(["Field Column", "Anomalous Rows Count", "Severity", "Audit Problem Description", "Impact Score", "Recommendation Action"])

    // Aggregate issues
    const issuesMap: Record<string, any> = {}
    for (const kpiRes of latestRun.kpiResults) {
      for (const issue of kpiRes.issues) {
        const key = `${issue.field}-${issue.type}-${issue.severity}-${issue.problem}`
        if (!issuesMap[key]) {
          issuesMap[key] = {
            ...issue,
            impactScore: 1
          }
        } else {
          issuesMap[key].impactScore += 1
        }
      }
    }

    const aggregatedIssues = Object.values(issuesMap).sort((a, b) => b.impactScore - a.impactScore)

    const getRecommendation = (issue: any) => {
      switch (issue.type) {
        case "MISSING_SCHEMA":
          return `Map source column: '${issue.field}'`
        case "MISSING_VALUES":
          return `Address null gaps in '${issue.field}'`
        case "INVALID_FORMAT":
          return `Casting types on '${issue.field}'`
        case "STALE_DATA":
          return `Re-load newer file for source '${issue.field}'`
        default:
          return "Verify details in diagnostics logs"
      }
    }

    for (const issue of aggregatedIssues) {
      sheet4.addRow([
        issue.field,
        issue.count > 0 ? issue.count : "—",
        issue.severity,
        issue.problem,
        issue.impactScore,
        getRecommendation(issue)
      ])
    }

    sheet4.getColumn(1).width = 25
    sheet4.getColumn(2).width = 22
    sheet4.getColumn(3).width = 12
    sheet4.getColumn(4).width = 50
    sheet4.getColumn(5).width = 15
    sheet4.getColumn(6).width = 40

    const row4 = sheet4.getRow(3)
    row4.font = { bold: true }
    for (let i = 1; i <= 6; i++) {
      row4.getCell(i).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE4E4E7" }
      }
    }

    // Write file binary buffer
    const buffer = await workbook.xlsx.writeBuffer()
    const fileName = `datatrust-report-${project.name.toLowerCase().replace(/\s+/g, "-")}.xlsx`

    return new NextResponse(buffer as any, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`
      }
    })
  } catch (error: any) {
    console.error("Excel generation failed:", error)
    return NextResponse.json({ error: error.message || "Failed to compile Excel file." }, { status: 500 })
  }
}
