import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import fs from "fs"
import path from "path"
import { decrypt } from "@/lib/encryption"

const prisma = new PrismaClient()

// Simple mock data generator based on columns
function generateMockPreview(columns: any[], count: number = 50) {
  const mockRows: any[] = []
  for (let i = 0; i < count; i++) {
    const row: Record<string, any> = {}
    columns.forEach(col => {
      const name = col.name.toLowerCase()
      if (name.includes("id")) {
        row[col.name] = `db87e74${i}-d670-4bc7-be31-314d3f57297${i}`
      } else if (name.includes("email")) {
        row[col.name] = `customer_${i + 1}@example.com`
      } else if (name.includes("amount") || name.includes("price") || name.includes("cost") || name.includes("rating")) {
        row[col.name] = parseFloat((Math.random() * 100 + 10).toFixed(2))
      } else if (name.includes("status")) {
        row[col.name] = i % 2 === 0 ? "SUCCESS" : "PENDING"
      } else if (name.includes("date") || name.includes("at")) {
        row[col.name] = new Date(Date.now() - i * 86400000).toISOString()
      } else if (name.includes("name")) {
        row[col.name] = i === 0 ? "Acme Corp" : i === 1 ? "Beta Group" : `Customer ${i}`
      } else if (col.type?.toLowerCase() === "boolean") {
        row[col.name] = Math.random() > 0.3
      } else {
        row[col.name] = `val_${col.name}_${i + 1}`
      }
    })
    mockRows.push(row)
  }
  return mockRows
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const { searchParams } = new URL(req.url)
    const sourceId = searchParams.get("sourceId")

    let source
    if (sourceId && sourceId !== "undefined") {
      source = await prisma.source.findUnique({
        where: { id: sourceId },
        include: { connection: true }
      })
    } else {
      source = await prisma.source.findFirst({
        where: {
          projectId: id,
          OR: [
            { connectionId: null },
            {
              connection: {
                deletedAt: null
              }
            }
          ]
        },
        include: { connection: true }
      })
    }

    if (!source) {
      return NextResponse.json({ error: "No matching data source found for this project" }, { status: 404 })
    }

    const metadata = source.metadata as any
    
    // 1. Attempt to fetch preview rows from the latest SourceHealthSnapshot in the database first
    const snapshot = await prisma.sourceHealthSnapshot.findFirst({
      where: { sourceId: source.id },
      orderBy: { createdAt: "desc" }
    })

    if (snapshot && snapshot.previewRows && Array.isArray(snapshot.previewRows) && (snapshot.previewRows as any[]).length > 0) {
      const previewRows = snapshot.previewRows as any[]
      const cols = snapshot.columns as any[]
      const headers = Array.isArray(cols) ? cols.map(c => c.name) : Object.keys(previewRows[0])
      
      const rows = previewRows.map((row, idx) => ({
        id: row.id || `row-${idx}`,
        ...row
      }))

      return NextResponse.json({ headers, rows })
    }

    // 2. If it is a database source (e.g., PostgreSQL), dynamically query live data or fallback to schema mock generation
    const isDbSource = source.type !== "CSV" && source.type !== "EXCEL"

    if (isDbSource) {
      const cols = metadata?.schema || []
      const headers = Array.isArray(cols) ? cols.map((c: any) => c.name) : []

      if (source.connectionId) {
        const conn = await prisma.sourceConnection.findUnique({
          where: { id: source.connectionId }
        })

        if (conn) {
          const connMetadata = conn.metadata as any
          const isDemo = connMetadata.mode === "DEMO" || connMetadata.isDemo === true

          if (!isDemo && source.type.toUpperCase() === "POSTGRESQL") {
            const { host, port, database, username } = connMetadata
            let password = ""
            if (conn.credentialRef) {
              try {
                const dec = decrypt(conn.credentialRef)
                const creds = JSON.parse(dec)
                password = creds.password || ""
              } catch (e) {}
            }

            const connectionString = `postgresql://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}:${port}/${database}?connect_timeout=5`
            const dbClient = new PrismaClient({
              datasources: { db: { url: connectionString } }
            })

            try {
              // Query up to 50 rows
              const previewRows = await dbClient.$queryRawUnsafe(`SELECT * FROM public."${source.name}" LIMIT 50`)
              const rows = (previewRows as any[]).map((row, idx) => ({
                id: row.id || `row-${idx}`,
                ...row
              }))
              
              const finalHeaders = headers.length > 0 ? headers : (rows.length > 0 ? Object.keys(rows[0]).filter(k => k !== "id") : [])

              return NextResponse.json({ headers: finalHeaders, rows })
            } catch (dbErr: any) {
              console.error(`Failed live preview query for database source ${source.name}:`, dbErr.message)
            } finally {
              await dbClient.$disconnect()
            }
          }
        }
      }

      // Generate mock rows up to 50 using metadata schema columns
      const mockRows = generateMockPreview(cols, 50)
      const rows = mockRows.map((row, idx) => ({
        id: row.id || `row-${idx}`,
        ...row
      }))
      return NextResponse.json({ headers, rows })
    }

    // 3. Fall back to local file read for CSV/Excel data files if no snapshot exists
    const connMeta = source.connection?.metadata as any
    let filePath = connMeta?.path || connMeta?.url || metadata?.path || ""

    if (!filePath) {
      return NextResponse.json({ error: "No preview rows cached and no configured file path" }, { status: 400 })
    }

    let fileContent = ""
    const isUrl = filePath.startsWith("http://") || filePath.startsWith("https://")

    if (isUrl) {
      const res = await fetch(filePath)
      if (!res.ok) {
        return NextResponse.json({ error: `Failed to fetch remote file (HTTP Status: ${res.status})` }, { status: 400 })
      }
      fileContent = await res.text()
    } else {
      // Resolve relative path if needed
      if (!path.isAbsolute(filePath)) {
        filePath = path.resolve(process.cwd(), "..", filePath)
      }

      // Validate file existence
      if (!fs.existsSync(filePath)) {
        // Fallback: If local file path was moved, check in parent folder directly
        const baseName = path.basename(filePath)
        const alternatePath = path.resolve(process.cwd(), "..", "backend", baseName)
        if (fs.existsSync(alternatePath)) {
          filePath = alternatePath
        } else {
          return NextResponse.json({ 
            error: `Source file not found at path: ${filePath}. Please update file location in Sources.` 
          }, { status: 404 })
        }
      }
      fileContent = fs.readFileSync(filePath, "utf-8")
    }

    const lines = fileContent.split(/\r?\n/).filter(line => line.trim().length > 0)

    if (lines.length === 0) {
      return NextResponse.json({ headers: [], rows: [] })
    }

    // Parse header line
    const headers = lines[0].split(",").map(h => h.trim())

    // Parse up to 50 data lines
    const rows = lines.slice(1, 51).map((line, rowIndex) => {
      const values = line.split(",").map(v => v.trim())
      const rowObj: Record<string, any> = { id: `row-${rowIndex}` }
      headers.forEach((header, index) => {
        rowObj[header] = values[index] !== undefined ? values[index] : null
      })
      return rowObj
    })

    return NextResponse.json({ headers, rows })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
