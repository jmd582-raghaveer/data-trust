import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const kpis = await prisma.kPI.findMany({
      where: { projectId: id },
      include: {
        kpiResults: {
          orderBy: { createdAt: "asc" },
          include: {
            run: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    })
    return NextResponse.json(kpis)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json()
    const { statement, category } = body

    if (!statement) {
      return NextResponse.json({ error: "Missing required field (statement)" }, { status: 400 })
    }

    const kpi = await prisma.kPI.create({
      data: {
        statement,
        category: category || "General",
        projectId: id
      }
    })
    return NextResponse.json(kpi, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
