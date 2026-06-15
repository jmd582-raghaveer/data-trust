import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import { PROJECT_TEMPLATES } from "@/lib/templates-config"
import crypto from "crypto"

const prisma = new PrismaClient()

const schemas: Record<string, any> = {
  ECOMMERCE: {
    tables: [{
      name: "ecommerce_readiness_audit_large",
      columns: [
        { name: "order_id", type: "string" },
        { name: "customer_id", type: "string" },
        { name: "product_id", type: "string" },
        { name: "product_category", type: "string" },
        { name: "quantity", type: "integer" },
        { name: "unit_price", type: "float" },
        { name: "total_amount", type: "float" },
        { name: "payment_method", type: "string" },
        { name: "country", type: "string" },
        { name: "order_status", type: "string" },
        { name: "customer_rating", type: "integer" },
        { name: "feedback_text", type: "string" },
        { name: "is_returned", type: "boolean" },
        { name: "order_date", type: "string" },
        { name: "last_updated", type: "string" }
      ]
    }]
  },
  FINANCE: {
    tables: [{
      name: "finance_readiness_sample",
      columns: [
        { name: "transaction_id", type: "string" },
        { name: "customer_id", type: "string" },
        { name: "amount", type: "float" },
        { name: "cost", type: "float" },
        { name: "operating_expense", type: "float" },
        { name: "cash_flow", type: "float" },
        { name: "created_at", type: "string" },
        { name: "last_updated", type: "string" }
      ]
    }]
  },
  CUSTOMER_ANALYTICS: {
    tables: [{
      name: "customer_analytics_sample",
      columns: [
        { name: "customer_id", type: "string" },
        { name: "retention_flag", type: "boolean" },
        { name: "customer_lifetime_value", type: "float" },
        { name: "is_churned", type: "boolean" },
        { name: "satisfaction_rating", type: "float" },
        { name: "nps_score", type: "integer" },
        { name: "created_at", type: "string" },
        { name: "last_updated", type: "string" }
      ]
    }]
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const project = await prisma.project.findUnique({
      where: { id }
    })

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    const templateName = project.template || "BLANK"
    const templateConfig = PROJECT_TEMPLATES[templateName]

    if (templateName === "BLANK" || !templateConfig || !templateConfig.sampleFile) {
      return NextResponse.json({ error: "Project has no template sample files configured." }, { status: 400 })
    }

    // 1. Idempotency Check for Connection
    let conn = await prisma.sourceConnection.findFirst({
      where: {
        projectId: id,
        name: "Sample Dataset Connection"
      }
    })

    if (!conn) {
      conn = await prisma.sourceConnection.create({
        data: {
          name: "Sample Dataset Connection",
          type: "CSV",
          projectId: id,
          environment: "DEV",
          status: "CONNECTED",
          connectionHealth: "CONNECTED",
          metadata: {
            path: `uploads/${templateConfig.sampleFile}`,
            mode: "DEMO"
          },
          tags: ["Demo", "Transactional"]
        }
      })
    }

    // 2. Schema cache initialization
    let cache = await prisma.sourceSchemaCache.findFirst({
      where: { connectionId: conn.id, isLatest: true }
    })

    const templateSchema = schemas[templateName] || { tables: [] }
    if (!cache && templateSchema.tables.length > 0) {
      const sortedCols = templateSchema.tables[0].columns
        .map((c: any) => `${templateSchema.tables[0].name}.${c.name}:${c.type}`)
        .sort()
        .join(",")
      const schemaHash = crypto.createHash("md5").update(sortedCols).digest("hex")

      cache = await prisma.sourceSchemaCache.create({
        data: {
          connectionId: conn.id,
          schemaJson: templateSchema,
          schemaHash,
          tableCount: templateSchema.tables.length,
          columnCount: templateSchema.tables[0].columns.length,
          isLatest: true
        }
      })
    }

    // 3. Source record initialization
    const tableName = templateConfig.sampleFile.replace(".csv", "")
    let source = await prisma.source.findFirst({
      where: { projectId: id, name: tableName }
    })

    if (!source) {
      source = await prisma.source.create({
        data: {
          name: tableName,
          type: "CSV",
          category: templateName === "FINANCE" ? "Financial" : templateName === "CUSTOMER_ANALYTICS" ? "Customer" : "Transactional",
          metadata: {
            path: tableName,
            schema: templateSchema.tables[0]?.columns || []
          },
          projectId: id,
          connectionId: conn.id
        }
      })
    }

    // 4. Programmatically run assessment by invoking local run route
    const port = process.env.PORT || "3000"
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || `http://localhost:${port}`
    
    try {
      const runRes = await fetch(`${appUrl}/api/projects/${id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      })

      if (!runRes.ok) {
        console.error("Internal assessment run fetch failed:", await runRes.text())
      }
    } catch (runErr: any) {
      console.error("Failed triggering local run endpoint:", runErr.message)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
