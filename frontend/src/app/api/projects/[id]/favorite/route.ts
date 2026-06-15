import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const project = await prisma.project.findUnique({
      where: { id }
    })

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
    }

    const updatedProject = await prisma.project.update({
      where: { id },
      data: {
        isFavorite: !project.isFavorite
      }
    })

    return NextResponse.json(updatedProject)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
