import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import { encrypt } from "@/lib/encryption"

const prisma = new PrismaClient()

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const projectId = searchParams.get("projectId")

    if (!projectId) {
      return NextResponse.json({ error: "Missing projectId parameter" }, { status: 400 })
    }

    const connections = await prisma.sourceConnection.findMany({
      where: {
        projectId,
        deletedAt: null
      },
      include: {
        sources: {
          select: {
            id: true,
            name: true,
            type: true
          }
        },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          take: 5
        }
      },
      orderBy: { createdAt: "desc" }
    })

    return NextResponse.json(connections)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  let connectionName = ""
  try {
    const body = await req.json()
    const {
      projectId,
      name,
      type,
      environment,
      metadata = {},
      credentials = null,
      syncFrequency = "MANUAL",
      alertEnabled = true,
      tags = [],
      supportedOperations = {}
    } = body

    connectionName = name || ""

    if (!projectId || !name || !type) {
      return NextResponse.json({ error: "Missing required fields (projectId, name, type)" }, { status: 400 })
    }

    // Encrypt sensitive credentials and save to credentialRef
    let credentialRef: string | null = null
    if (credentials) {
      credentialRef = encrypt(JSON.stringify(credentials))
    }

    const connection = await prisma.sourceConnection.create({
      data: {
        projectId,
        name,
        type,
        environment,
        credentialRef,
        metadata,
        syncFrequency,
        alertEnabled,
        tags,
        status: "CONNECTED", // default to active status upon creation
        supportedOperations
      }
    })

    // Create a connection test audit log entry
    await prisma.connectionAuditLog.create({
      data: {
        connectionId: connection.id,
        action: "CONNECTION_TEST",
        status: "SUCCESS",
        message: `Connection created and registered successfully in ${environment || 'default'} environment.`
      }
    })

    return NextResponse.json(connection, { status: 201 })
  } catch (error: any) {
    if (error.code === "P2002" || error.message?.includes("Unique constraint failed")) {
      return NextResponse.json({ error: `A connection with the name "${connectionName}" already exists in this project.` }, { status: 400 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
