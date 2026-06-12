import { PrismaClient } from "@prisma/client"
const prisma = new PrismaClient()

async function main() {
  // Clean database
  await prisma.readinessResult.deleteMany()
  await prisma.kPIResult.deleteMany()
  await prisma.readinessRun.deleteMany()
  await prisma.kPI.deleteMany()
  await prisma.source.deleteMany()
  await prisma.project.deleteMany()
  await prisma.user.deleteMany()

  // Create User
  const user = await prisma.user.create({
    data: {
      email: "user@example.com"
    }
  })

  // Create Project
  const project = await prisma.project.create({
    data: {
      name: "Sample E-Commerce Audit",
      status: "ACTIVE",
      userId: user.id
    }
  })



  // Create KPIs
  const kpis = [
    { statement: "Reduce average order fulfillment time to under 24 hours.", category: "Operations" },
    { statement: "Keep monthly customer churn below 5%.", category: "Customer Experience" },
    { statement: "Maintain gross margin above 40%.", category: "Financial" },
    { statement: "Improve customer satisfaction score to 8 or higher.", category: "Customer Experience" },
    { statement: "Grow monthly recurring revenue.", category: "Financial" }
  ]

  for (const item of kpis) {
    await prisma.kPI.create({
      data: {
        statement: item.statement,
        category: item.category,
        projectId: project.id
      }
    })
  }

  console.log("Database seeded successfully with Project, Source, and 5 KPIs!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
