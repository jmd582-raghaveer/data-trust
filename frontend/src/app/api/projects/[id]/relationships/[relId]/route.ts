import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; relId: string }> }
) {
  try {
    const { relId } = await params

    const deleted = await prisma.sourceRelationship.delete({
      where: { id: relId }
    })

    return NextResponse.json(deleted)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
