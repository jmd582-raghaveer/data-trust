import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "desc" }
    })
    return NextResponse.json(projects)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { name } = body
    let userId = body.userId

    if (!name) {
      return NextResponse.json({ error: "Missing project name" }, { status: 400 })
    }

    if (!userId) {
      // Default to first user for easy testing/integration
      const user = await prisma.user.findFirst()
      if (!user) {
        return NextResponse.json({ error: "No user found in database. Seed the database first." }, { status: 400 })
      }
      userId = user.id
    }

    const project = await prisma.project.create({
      data: {
        name,
        userId,
        status: "ACTIVE"
      }
    })
    return NextResponse.json(project, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
