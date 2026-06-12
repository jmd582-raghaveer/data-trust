import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const source = await prisma.source.findUnique({
    where: { id: "174292a2-b06b-41cb-accf-7e97112ccc66" }
  })
  
  if (!source) {
    console.log("Source not found")
    return
  }
  
  console.log("=== Source ===")
  console.log("Name:", source.name)
  console.log("Type:", source.type)
  console.log("Metadata:", JSON.stringify(source.metadata))
  console.log("Connection ID:", source.connectionId)

  if (source.connectionId) {
    const conn = await prisma.sourceConnection.findUnique({
      where: { id: source.connectionId }
    })
    if (conn) {
      console.log("=== Connection ===")
      console.log("Name:", conn.name)
      console.log("Type:", conn.type)
      console.log("Metadata:", JSON.stringify(conn.metadata))
      console.log("Status:", conn.status)
    }
  }

  const snapshots = await prisma.sourceHealthSnapshot.findMany({
    where: { sourceId: source.id },
    orderBy: { createdAt: "desc" }
  })
  console.log("=== Snapshots ===")
  for (const s of snapshots) {
    console.log(`Snapshot ID: ${s.id}`)
    console.log(`HealthScore: ${s.healthScore}`)
    console.log(`Columns count:`, s.columns ? (s.columns as any[]).length : 0)
    console.log(`PreviewRows:`, JSON.stringify(s.previewRows))
  }
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect())
