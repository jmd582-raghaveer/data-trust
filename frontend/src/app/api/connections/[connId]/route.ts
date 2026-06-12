import { NextResponse } from "next/server"
import { PrismaClient } from "@prisma/client"
import { encrypt } from "@/lib/encryption"

const prisma = new PrismaClient()

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ connId: string }> }
) {
  try {
    const { connId } = await params
    const body = await req.json()
    const {
      name,
      environment,
      metadata,
      credentials,
      syncFrequency,
      alertEnabled,
      tags,
      supportedOperations,
      status,
      connectionHealth,
      schemaDriftDetected,
      totalSyncs,
      totalFailures
    } = body

    // Build update payload
    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (environment !== undefined) updateData.environment = environment
    if (metadata !== undefined) updateData.metadata = metadata
    if (syncFrequency !== undefined) updateData.syncFrequency = syncFrequency
    if (alertEnabled !== undefined) updateData.alertEnabled = alertEnabled
    if (tags !== undefined) updateData.tags = tags
    if (supportedOperations !== undefined) updateData.supportedOperations = supportedOperations
    if (status !== undefined) updateData.status = status
    if (connectionHealth !== undefined) updateData.connectionHealth = connectionHealth
    if (schemaDriftDetected !== undefined) updateData.schemaDriftDetected = schemaDriftDetected
    if (totalSyncs !== undefined) updateData.totalSyncs = totalSyncs
    if (totalFailures !== undefined) updateData.totalFailures = totalFailures

    if (credentials) {
      updateData.credentialRef = encrypt(JSON.stringify(credentials))
    }

    const updated = await prisma.sourceConnection.update({
      where: { id: connId },
      data: updateData
    })

    return NextResponse.json(updated)
  } catch (error: any) {
    if (error.code === "P2002" || error.message?.includes("Unique constraint failed")) {
      return NextResponse.json({ error: "A connection with that name already exists in this project." }, { status: 400 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ connId: string }> }
) {
  try {
    const { connId } = await params

    // Hard delete all associated tables (Source) to update preview lists and data health immediately
    await prisma.source.deleteMany({
      where: { connectionId: connId }
    })

    // Soft delete connection by setting deletedAt timestamp
    const deleted = await prisma.sourceConnection.update({
      where: { id: connId },
      data: {
        deletedAt: new Date()
      }
    })

    return NextResponse.json({ success: true, message: "Connection soft-deleted successfully.", connection: deleted })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
