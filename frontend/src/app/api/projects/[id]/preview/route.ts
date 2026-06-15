import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import fs from "fs"
import path from "path"
import { decrypt } from "@/lib/encryption"

const prisma = new PrismaClient()

// Simple mock data generator based on columns (for demo mode / failures fallback)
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
    const connType = source.connection?.type?.toUpperCase() || source.type?.toUpperCase()
    const isFileSource = connType === "CSV" || connType === "EXCEL" || connType === "LOCAL_FILE" || connType === "JSON"
    
    const connMetadata = source.connection?.metadata as any
    const isDemo = connMetadata?.mode === "DEMO" || connMetadata?.isDemo === true

    // 1. Attempt to fetch preview rows from the latest SourceHealthSnapshot in the database first
    // BUT only if we are in demo mode or it is NOT a local file source (for live local files, bypass cache)
    if (!isFileSource || isDemo) {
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
    }

    // 2. If it is a database source (e.g., PostgreSQL), dynamically query live data or fallback to schema mock generation
    const isDbSource = connType !== "CSV" && connType !== "EXCEL" && connType !== "LOCAL_FILE" && connType !== "JSON"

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

    // 3. Live local file read for CSV/Excel/JSON data files
    const connMeta = source.connection?.metadata as any
    let filePath = connMeta?.path || connMeta?.url || metadata?.path || ""

    if (!filePath) {
      return NextResponse.json({ error: "No preview rows cached and no configured file path" }, { status: 400 })
    }

    const isUrl = filePath.startsWith("http://") || filePath.startsWith("https://")

    // EXCEL WORKBOOKS
    if (filePath.endsWith(".xlsx") || filePath.endsWith(".xls") || connType === "EXCEL") {
      try {
        let arrayBuffer: ArrayBuffer
        if (isUrl) {
          const res = await fetch(filePath)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          arrayBuffer = await res.arrayBuffer()
        } else {
          if (!path.isAbsolute(filePath)) {
            filePath = path.resolve(process.cwd(), "..", filePath)
          }
          if (!fs.existsSync(filePath)) {
            const baseName = path.basename(filePath)
            const alternatePath = path.resolve(process.cwd(), "..", "backend", baseName)
            if (fs.existsSync(alternatePath)) {
              filePath = alternatePath
            } else {
              throw new Error(`File not found: ${filePath}`)
            }
          }
          const buf = fs.readFileSync(filePath)
          arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
        }

        const ExcelJS = require("exceljs")
        const workbook = new ExcelJS.Workbook()
        await workbook.xlsx.load(Buffer.from(arrayBuffer))
        const worksheet = workbook.worksheets[0]
        if (!worksheet) {
          return NextResponse.json({ headers: [], rows: [] })
        }

        const headers: string[] = []
        worksheet.getRow(1).eachCell({ includeEmpty: false }, (cell: any, colNumber: number) => {
          headers.push(cell.value?.toString() || `column_${colNumber}`)
        })

        const rows: any[] = []
        for (let r = 2; r <= Math.min(worksheet.rowCount, 51); r++) {
          const row = worksheet.getRow(r)
          const rowObj: Record<string, any> = { id: `row-${r - 2}` }
          headers.forEach((header, index) => {
            const cell = row.getCell(index + 1)
            rowObj[header] = cell.value !== undefined ? cell.value?.toString() : null
          })
          rows.push(rowObj)
        }

        return NextResponse.json({ headers, rows })
      } catch (err: any) {
        return NextResponse.json({ error: `Failed to read Excel workbook: ${err.message}` }, { status: 400 })
      }
    }

    // JSON FILES
    if (filePath.endsWith(".json") || connType === "JSON") {
      try {
        let fileContent = ""
        if (isUrl) {
          const res = await fetch(filePath)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          fileContent = await res.text()
        } else {
          if (!path.isAbsolute(filePath)) {
            filePath = path.resolve(process.cwd(), "..", filePath)
          }
          if (!fs.existsSync(filePath)) {
            const baseName = path.basename(filePath)
            const alternatePath = path.resolve(process.cwd(), "..", "backend", baseName)
            if (fs.existsSync(alternatePath)) {
              filePath = alternatePath
            } else {
              throw new Error(`File not found: ${filePath}`)
            }
          }
          fileContent = fs.readFileSync(filePath, "utf-8")
        }

        const parsed = JSON.parse(fileContent)
        const rowsArray = Array.isArray(parsed) ? parsed : [parsed]
        const headers = rowsArray.length > 0 ? Object.keys(rowsArray[0]) : []
        const rows = rowsArray.slice(0, 50).map((row, idx) => ({
          id: row.id || `row-${idx}`,
          ...row
        }))
        return NextResponse.json({ headers, rows })
      } catch (err: any) {
        return NextResponse.json({ error: `Failed to read JSON file: ${err.message}` }, { status: 400 })
      }
    }

    // CSV FILES
    try {
      let fileContent = ""
      if (isUrl) {
        const res = await fetch(filePath)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        fileContent = await res.text()
      } else {
        if (!path.isAbsolute(filePath)) {
          filePath = path.resolve(process.cwd(), "..", filePath)
        }
        if (!fs.existsSync(filePath)) {
          const baseName = path.basename(filePath)
          const alternatePath = path.resolve(process.cwd(), "..", "backend", baseName)
          if (fs.existsSync(alternatePath)) {
            filePath = alternatePath
          } else {
            throw new Error(`File not found: ${filePath}`)
          }
        }
        fileContent = fs.readFileSync(filePath, "utf-8")
      }

      const lines = fileContent.split(/\r?\n/).filter(line => line.trim().length > 0)
      if (lines.length === 0) {
        return NextResponse.json({ headers: [], rows: [] })
      }

      // Helper function to parse CSV lines with quoted fields
      const parseCSVLine = (text: string): string[] => {
        const result: string[] = []
        let current = ""
        let inQuotes = false
        for (let i = 0; i < text.length; i++) {
          const char = text[i]
          if (char === '"') {
            inQuotes = !inQuotes
          } else if (char === ',' && !inQuotes) {
            result.push(current.trim())
            current = ""
          } else {
            current += char
          }
        }
        result.push(current.trim())
        return result
      }

      const headers = parseCSVLine(lines[0])
      const rows = lines.slice(1, 51).map((line, rowIndex) => {
        const values = parseCSVLine(line)
        const rowObj: Record<string, any> = { id: `row-${rowIndex}` }
        headers.forEach((header, index) => {
          rowObj[header] = values[index] !== undefined ? values[index] : null
        })
        return rowObj
      })

      return NextResponse.json({ headers, rows })
    } catch (err: any) {
      return NextResponse.json({ error: `Failed to read CSV file: ${err.message}` }, { status: 400 })
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
