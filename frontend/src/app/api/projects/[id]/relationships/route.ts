import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const relationships = await prisma.sourceRelationship.findMany({
      where: { projectId: id },
      include: {
        leftSource: true,
        rightSource: true
      },
      orderBy: { createdAt: "desc" }
    })
    return NextResponse.json(relationships)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json()
    const { leftSourceId, leftTable, leftColumn, rightSourceId, rightTable, rightColumn } = body

    if (!leftSourceId || !leftTable || !leftColumn || !rightSourceId || !rightTable || !rightColumn) {
      return NextResponse.json({ error: "Missing required fields for relationship" }, { status: 400 })
    }

    const relationship = await prisma.sourceRelationship.create({
      data: {
        projectId: id,
        leftSourceId,
        leftTable,
        leftColumn,
        rightSourceId,
        rightTable,
        rightColumn
      },
      include: {
        leftSource: true,
        rightSource: true
      }
    })
    return NextResponse.json(relationship, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
