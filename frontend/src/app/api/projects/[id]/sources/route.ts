import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const sources = await prisma.source.findMany({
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
      include: {
        connection: true
      },
      orderBy: { createdAt: "desc" }
    })

    const enrichedSources = await Promise.all(sources.map(async (s) => {
      // Find the latest snapshot for this source
      const snap = await prisma.sourceHealthSnapshot.findFirst({
        where: { sourceId: s.id },
        orderBy: { createdAt: "desc" }
      })

      if (snap) {
        return {
          ...s,
          stats: {
            rowCount: snap.recordCount,
            missingCount: snap.missingCount,
            invalidCount: snap.invalidCount,
            duplicateCount: snap.duplicateCount,
            healthScore: snap.healthScore,
            freshnessScore: snap.freshness
          }
        }
      }

      // Fallback: check if we have a schema discovery cache for estimated row count
      let estimatedRowCount = 0
      if (s.connectionId) {
        const latestCache = await prisma.sourceSchemaCache.findFirst({
          where: { connectionId: s.connectionId, isLatest: true }
        })
        if (latestCache) {
          const schemaJson = latestCache.schemaJson as any
          const tables = schemaJson.tables || []
          const matchedTable = tables.find((t: any) => t.name === s.name)
          if (matchedTable) {
            estimatedRowCount = matchedTable.rowCount || 0
          }
        }
      }

      return {
        ...s,
        stats: {
          rowCount: estimatedRowCount,
          missingCount: 0,
          invalidCount: 0,
          duplicateCount: 0,
          healthScore: 100.0,
          freshnessScore: 100.0
        }
      }
    }))

    return NextResponse.json(enrichedSources)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json()
    const { name, type, metadata } = body

    if (!name || !type || !metadata) {
      return NextResponse.json({ error: "Missing required fields (name, type, metadata)" }, { status: 400 })
    }

    const source = await prisma.source.create({
      data: {
        name,
        type,
        metadata,
        projectId: id
      }
    })
    return NextResponse.json(source, { status: 201 })
  } catch (error: any) {
    if (error.code === "P2002" || error.message?.includes("Unique constraint failed")) {
      return NextResponse.json({ error: "A source with the name '" + name + "' already exists in this project." }, { status: 400 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
