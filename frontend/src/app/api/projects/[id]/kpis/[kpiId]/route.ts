import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import crypto from "crypto"
import { getAvailableColumns } from "@/lib/ai-resolver"

const prisma = new PrismaClient()

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; kpiId: string }> }
) {
  try {
    const { id, kpiId } = await params
    const kpi = await prisma.kPI.findFirst({
      where: {
        id: kpiId,
        projectId: id,
      },
      include: {
        kpiResults: {
          orderBy: { createdAt: "desc" },
          include: {
            run: true,
            issues: true,
          },
        },
      },
    })

    if (!kpi) {
      return NextResponse.json({ error: "KPI not found" }, { status: 404 })
    }

    const normalized = kpi.statement.trim().toLowerCase()
    const statementHash = crypto.createHash("md5").update(normalized).digest("hex")

    const mappingCache = await prisma.kPIMappingCache.findUnique({
      where: {
        projectId_statementHash: {
          projectId: id,
          statementHash
        }
      }
    })

    const availableColumns = await getAvailableColumns(id)

    return NextResponse.json({
      ...kpi,
      mapping: mappingCache,
      availableColumns
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; kpiId: string }> }
) {
  try {
    const { id, kpiId } = await params
    const body = await req.json()
    const { statement, category } = body

    // Verify it exists and belongs to the project
    const existing = await prisma.kPI.findFirst({
      where: { id: kpiId, projectId: id }
    })

    if (!existing) {
      return NextResponse.json({ error: "KPI not found" }, { status: 404 })
    }

    const updatedKpi = await prisma.kPI.update({
      where: { id: kpiId },
      data: {
        ...(statement !== undefined && { statement }),
        ...(category !== undefined && { category }),
      },
    })

    return NextResponse.json(updatedKpi)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; kpiId: string }> }
) {
  try {
    const { id, kpiId } = await params

    const existing = await prisma.kPI.findFirst({
      where: { id: kpiId, projectId: id }
    })

    if (!existing) {
      return NextResponse.json({ error: "KPI not found" }, { status: 404 })
    }

    await prisma.kPI.delete({
      where: { id: kpiId }
    })

    return NextResponse.json({ message: "KPI deleted successfully" })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
