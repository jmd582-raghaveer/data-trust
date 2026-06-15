import { NextResponse } from "next/server"
import { PrismaClient, Industry, ProjectEnvironment, ProjectTemplate } from "@prisma/client"
import { PROJECT_TEMPLATES } from "@/lib/templates-config"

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
    const { name, description, industry, environment, template, targetReadiness, isFavorite } = body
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
        description,
        industry: industry as Industry || null,
        environment: environment as ProjectEnvironment || ProjectEnvironment.DEV,
        template: template as ProjectTemplate || ProjectTemplate.BLANK,
        targetReadiness: typeof targetReadiness === "number" ? targetReadiness : 90,
        isFavorite: !!isFavorite,
        userId,
        status: "ACTIVE"
      }
    })

    // Seed baseline KPIs based on the template
    const templateName = (template as string) || "BLANK"
    const templateConfig = PROJECT_TEMPLATES[templateName]
    if (templateConfig && templateConfig.kpis.length > 0) {
      await prisma.kPI.createMany({
        data: templateConfig.kpis.map(k => ({
          statement: k.statement,
          category: k.category,
          projectId: project.id
        }))
      })
    }

    return NextResponse.json(project, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
