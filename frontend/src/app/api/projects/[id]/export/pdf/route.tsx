import { NextResponse } from "next/server"
import { getReportData, ReportData } from "@/lib/report-data"
import React from "react"
import { 
  Document, 
  Page, 
  Text, 
  View, 
  StyleSheet, 
  renderToStream 
} from "@react-pdf/renderer"

// Create styles for PDF document
const styles = StyleSheet.create({
  page: {
    padding: 50,
    backgroundColor: "#ffffff",
    fontFamily: "Helvetica",
    color: "#27272a",
    fontSize: 10,
    lineHeight: 1.5
  },
  headerBanner: {
    borderBottomWidth: 2,
    borderBottomColor: "#6366f1",
    paddingBottom: 15,
    marginBottom: 25
  },
  reportTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#18181b",
    letterSpacing: -0.5
  },
  reportSubtitle: {
    fontSize: 10,
    color: "#71717a",
    marginTop: 3,
    textTransform: "uppercase",
    letterSpacing: 1
  },
  metaGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    fontSize: 9,
    color: "#52525b",
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
    paddingBottom: 10
  },
  metaCol: {
    flex: 1
  },
  metaLabel: {
    fontWeight: "bold",
    color: "#18181b",
    marginBottom: 2
  },
  section: {
    marginBottom: 25
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#18181b",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    paddingBottom: 6,
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  // Score block widgets
  scoreGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 25
  },
  scoreCard: {
    flex: 1,
    padding: 15,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#f4f4f5",
    borderRadius: 6,
    alignItems: "center"
  },
  scoreLabel: {
    fontSize: 8,
    color: "#71717a",
    textTransform: "uppercase",
    fontWeight: "bold",
    letterSpacing: 0.5,
    marginBottom: 4
  },
  scoreValue: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#18181b"
  },
  statusBadge: {
    marginTop: 6,
    fontSize: 8,
    fontWeight: "bold",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    textTransform: "uppercase"
  },
  // Table templates
  table: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 4,
    overflow: "hidden"
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    padding: 8,
    alignItems: "center"
  },
  tableHeaderRow: {
    backgroundColor: "#fafafa",
    borderBottomWidth: 2,
    borderBottomColor: "#e4e4e7"
  },
  tableCellHeader: {
    fontWeight: "bold",
    color: "#18181b",
    fontSize: 9
  },
  tableCell: {
    fontSize: 9,
    color: "#3f3f46"
  },
  // Page number footer
  footer: {
    position: "absolute",
    bottom: 30,
    left: 50,
    right: 50,
    borderTopWidth: 1,
    borderTopColor: "#f4f4f5",
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: "#a1a1aa"
  }
})

// Define the PDF Document Component
interface PdfReportProps {
  data: ReportData
  generatedAt: string
}

const PdfReport: React.FC<PdfReportProps> = ({ data, generatedAt }) => {
  const { project, latestRun, kpis } = data

  if (!latestRun) return null

  // Group and sort issues for action list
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
        return `Provide file columns matching standard concept header: '${issue.field}'`
      case "MISSING_VALUES":
        return `Populate empty records for dataset column: '${issue.field}'`
      case "INVALID_FORMAT":
        return `Cast datatype fields or sanitize inputs in column: '${issue.field}'`
      case "STALE_DATA":
        return `Update database pipeline files for source: '${issue.field}'`
      default:
        return "Review diagnostics checklist log"
    }
  }

  const getStatusColor = (st: string) => {
    switch (st) {
      case "Ready": return { bg: "#ecfdf5", text: "#059669" }
      case "Review": return { bg: "#fffbeb", text: "#d97706" }
      case "Blocked": return { bg: "#fef2f2", text: "#dc2626" }
      default: return { bg: "#f4f4f5", text: "#71717a" }
    }
  }

  const activeColor = getStatusColor(latestRun.status)

  return (
    <Document>
      {/* PAGE 1: EXECUTIVE OVERVIEW */}
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBanner}>
          <Text style={styles.reportTitle}>DATATRUST DATA ASSURANCE REPORT</Text>
          <Text style={styles.reportSubtitle}>Executive Ingestion Readiness Audit</Text>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>PROJECT NAME</Text>
            <Text>{project.name}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>DATA SOURCE</Text>
            <Text style={{ maxWidth: 140 }}>{project.sources[0]?.name || "N/A"}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>AUDIT ENGINE</Text>
            <Text>V{latestRun.engineVersion}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>GENERATED AT</Text>
            <Text>{generatedAt}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Readiness Snapshot</Text>
          
          <View style={styles.scoreGrid}>
            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Readiness Score</Text>
              <Text style={styles.scoreValue}>{latestRun.score.toFixed(1)}%</Text>
              <View style={[styles.statusBadge, { backgroundColor: activeColor.bg }]}>
                <Text style={{ color: activeColor.text, fontSize: 8 }}>{latestRun.status}</Text>
              </View>
            </View>

            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Schema Coverage</Text>
              <Text style={styles.scoreValue}>{(latestRun.schemaCoverage || 0).toFixed(1)}%</Text>
              <Text style={{ color: "#71717a", fontSize: 8, marginTop: 6 }}>Column presence</Text>
            </View>

            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Data Health</Text>
              <Text style={styles.scoreValue}>{(latestRun.dataHealth || 0).toFixed(1)}%</Text>
              <Text style={{ color: "#71717a", fontSize: 8, marginTop: 6 }}>Row null & format checks</Text>
            </View>

            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Staleness Freshness</Text>
              <Text style={styles.scoreValue}>{(latestRun.freshness || 0).toFixed(1)}%</Text>
              <Text style={{ color: "#71717a", fontSize: 8, marginTop: 6 }}>File update latency</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Executive Summary Findings</Text>
          <Text style={{ fontSize: 9, color: "#3f3f46", lineHeight: 1.6 }}>
            This audit report outlines schema mapping alignments and validation tests executed by the DataTrust Engine. 
            The active project evaluated {kpis.length} defined business KPI statement(s) against the data sources schema. 
            Overall system readiness status is classified as "{latestRun.status.toUpperCase()}". 
            {latestRun.status === "Blocked" && " Direct pipeline changes are required on the schema to unblock execution mappings."}
            {latestRun.status === "Review" && " Mappings are complete, but database columns contain data completeness, formatting anomalies, or staleness warning flags."}
            {latestRun.status === "Ready" && " The dataset complies with database constraints and is ready for production analytical integrations."}
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>DataTrust Audit Report — Confidential</Text>
          <Text>Page 1 of 4</Text>
        </View>
      </Page>

      {/* PAGE 2: DEDUCTIONS LEDGER */}
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBanner}>
          <Text style={styles.reportTitle}>SCORE DEDUCTIONS LEDGER</Text>
          <Text style={styles.reportSubtitle}>Explainable Confidence Penalty Details</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Calculated score deductions</Text>
          
          {latestRun.deductions.length === 0 ? (
            <View style={{ padding: 15, backgroundColor: "#ecfdf5", border: "1px solid #10b981", borderRadius: 4 }}>
              <Text style={{ color: "#059669", fontWeight: "bold" }}>No deductions active. Score is 100% compliance!</Text>
            </View>
          ) : (
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeaderRow]}>
                <View style={{ flex: 1.5 }}><Text style={styles.tableCellHeader}>Deduction Category</Text></View>
                <View style={{ flex: 1 }}><Text style={styles.tableCellHeader}>Penalty</Text></View>
                <View style={{ flex: 2.5 }}><Text style={styles.tableCellHeader}>Description / Cause</Text></View>
                <View style={{ flex: 2 }}><Text style={styles.tableCellHeader}>Impacted Fields</Text></View>
              </View>

              {latestRun.deductions.map((d: any) => (
                <View key={d.category} style={styles.tableRow}>
                  <View style={{ flex: 1.5 }}><Text style={[styles.tableCell, { fontWeight: "bold" }]}>{d.category.replace("_", " ")}</Text></View>
                  <View style={{ flex: 1 }}><Text style={[styles.tableCell, { color: "#dc2626", fontWeight: "bold" }]}>-{d.penalty.toFixed(2)} pts</Text></View>
                  <View style={{ flex: 2.5 }}><Text style={styles.tableCell}>{d.description}</Text></View>
                  <View style={{ flex: 2 }}>
                    <Text style={[styles.tableCell, { fontSize: 8, fontFamily: "Helvetica-Oblique" }]}>
                      {Array.isArray(d.impacted_fields) && d.impacted_fields.length > 0 ? d.impacted_fields.join(", ") : "—"}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Improvements Simulator</Text>
          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHeaderRow]}>
              <View style={{ flex: 2 }}><Text style={styles.tableCellHeader}>Remediation Fix Action</Text></View>
              <View style={{ flex: 1 }}><Text style={styles.tableCellHeader}>Current Score</Text></View>
              <View style={{ flex: 1 }}><Text style={styles.tableCellHeader}>Projected Score</Text></View>
            </View>
            
            {latestRun.deductions.map((d: any) => {
              const projected = Math.min(100.0, latestRun.score + d.penalty)
              return (
                <View key={d.category} style={styles.tableRow}>
                  <View style={{ flex: 2 }}><Text style={styles.tableCell}>Resolve: {d.category.replace("_", " ").toLowerCase()}</Text></View>
                  <View style={{ flex: 1 }}><Text style={styles.tableCell}>{latestRun.score.toFixed(1)}%</Text></View>
                  <View style={{ flex: 1 }}><Text style={[styles.tableCell, { color: "#059669", fontWeight: "bold" }]}>→ {projected.toFixed(1)}%</Text></View>
                </View>
              )
            })}
          </View>
        </View>

        <View style={styles.footer}>
          <Text>DataTrust Audit Report — Confidential</Text>
          <Text>Page 2 of 4</Text>
        </View>
      </Page>

      {/* PAGE 3: KPI RESULTS BREAKDOWN */}
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBanner}>
          <Text style={styles.reportTitle}>KPI ASSESSMENT REGISTRY</Text>
          <Text style={styles.reportSubtitle}>Individual Mappings Score Card</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Evaluated Business KPIs</Text>
          
          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHeaderRow]}>
              <View style={{ flex: 4 }}><Text style={styles.tableCellHeader}>KPI Ingestion Definition Statement</Text></View>
              <View style={{ flex: 1.2 }}><Text style={styles.tableCellHeader}>Evaluation Status</Text></View>
              <View style={{ flex: 1 }}><Text style={styles.tableCellHeader}>Score</Text></View>
            </View>

            {latestRun.kpiResults.map((r: any) => {
              const badge = getStatusColor(r.status)
              return (
                <View key={r.id} style={styles.tableRow}>
                  <View style={{ flex: 4 }}><Text style={styles.tableCell}>{r.kpi?.statement || "N/A"}</Text></View>
                  <View style={{ flex: 1.2 }}>
                    <Text style={{ color: badge.text, fontWeight: "bold", fontSize: 8, textTransform: "uppercase" }}>
                      {r.status}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}><Text style={[styles.tableCell, { fontWeight: "bold" }]}>{r.score.toFixed(1)}%</Text></View>
                </View>
              )
            })}
          </View>
        </View>

        <View style={styles.footer}>
          <Text>DataTrust Audit Report — Confidential</Text>
          <Text>Page 3 of 4</Text>
        </View>
      </Page>

      {/* PAGE 4: PRIORITIZED ANOMALIES & SOLUTIONS */}
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBanner}>
          <Text style={styles.reportTitle}>RESOLUTIONS PLAN & ACTION CENTER</Text>
          <Text style={styles.reportSubtitle}>Prioritized Data Assurance Gaps Checklist</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Anomalies Prioritization Checklist</Text>
          
          {aggregatedIssues.length === 0 ? (
            <View style={{ padding: 15, backgroundColor: "#ecfdf5", border: "1px solid #10b981", borderRadius: 4 }}>
              <Text style={{ color: "#059669", fontWeight: "bold" }}>No data quality or schema anomalies found in dataset.</Text>
            </View>
          ) : (
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeaderRow]}>
                <View style={{ flex: 1.5 }}><Text style={styles.tableCellHeader}>Impacted Field</Text></View>
                <View style={{ flex: 1 }}><Text style={styles.tableCellHeader}>Severity</Text></View>
                <View style={{ flex: 1.2 }}><Text style={styles.tableCellHeader}>Blocked KPIs</Text></View>
                <View style={{ flex: 3.5 }}><Text style={styles.tableCellHeader}>Remediation Action Suggestion</Text></View>
              </View>

              {aggregatedIssues.map((issue: any) => (
                <View key={`${issue.field}-${issue.type}`} style={styles.tableRow}>
                  <View style={{ flex: 1.5 }}><Text style={[styles.tableCell, { fontWeight: "bold", fontFamily: "Helvetica-Oblique" }]}>{issue.field}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: issue.severity === "HIGH" ? "#dc2626" : "#d97706", fontWeight: "bold", fontSize: 8 }}>
                      {issue.severity}
                    </Text>
                  </View>
                  <View style={{ flex: 1.2 }}><Text style={styles.tableCell}>{issue.impactScore} KPI(s)</Text></View>
                  <View style={{ flex: 3.5 }}>
                    <Text style={[styles.tableCell, { fontWeight: "bold", marginBottom: 2 }]}>{issue.problem}</Text>
                    <Text style={{ fontSize: 8, color: "#71717a" }}>Fix: {getRecommendation(issue)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <Text>DataTrust Audit Report — Confidential</Text>
          <Text>Page 4 of 4</Text>
        </View>
      </Page>
    </Document>
  )
}

// Next.js Route GET Handler
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const reportData = await getReportData(id)

    if (!reportData.latestRun) {
      return NextResponse.json({ error: "No assessment runs found for this project." }, { status: 400 })
    }

    const generatedAt = new Date().toLocaleString()
    
    // Render the React-PDF document to stream
    const pdfStream = await renderToStream(
      <PdfReport data={reportData} generatedAt={generatedAt} />
    )

    const fileName = `datatrust-report-${reportData.project.name.toLowerCase().replace(/\s+/g, "-")}.pdf`

    return new NextResponse(pdfStream as any, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`
      }
    })
  } catch (error: any) {
    console.error("PDF generation failed:", error)
    return NextResponse.json({ error: error.message || "Failed to stream PDF report." }, { status: 500 })
  }
}
