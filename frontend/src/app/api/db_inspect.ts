import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const projects = await prisma.project.findMany({
    include: {
      sources: {
        include: {
          connection: true
        }
      },
      kpis: true
    }
  })

  console.log("Projects details:")
  for (const p of projects) {
    console.log(`- Project: ${p.name} (ID: ${p.id})`)
    console.log(`  KPIs: ${p.kpis.map(k => k.statement).join(", ")}`)
    console.log(`  Sources:`)
    for (const s of p.sources) {
      console.log(`    - Source Name: ${s.name}`)
      console.log(`      Type: ${s.type}`)
      console.log(`      Connection Name: ${s.connection?.name || "None"}`)
      console.log(`      Connection Type: ${s.connection?.type || "None"}`)
      console.log(`      Connection Metadata:`, JSON.stringify(s.connection?.metadata))
    }
  }
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect())
