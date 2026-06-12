import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const runs = await prisma.readinessRun.findMany({
      where: { projectId: id },
      include: {
        kpiResults: {
          include: {
            kpi: true,
            issues: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    })
    return NextResponse.json(runs)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
