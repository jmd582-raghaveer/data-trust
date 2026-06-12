import { NextResponse } from "next/server";
import { PrismaClient, MappingType, MappingStatus } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const body = await req.json();

    const {
      statement,
      accepted,
      overridden,
      mappedColumns,
      feedback
    } = body;

    if (!statement) {
      return NextResponse.json({ error: "Missing statement in request body" }, { status: 400 });
    }

    const normalizedStatement = statement.trim().toLowerCase();
    const statementHash = crypto.createHash("md5").update(normalizedStatement).digest("hex");

    // Retrieve existing cache entry if any to record originalConfidence
    const existingCache = await prisma.kPIMappingCache.findUnique({
      where: {
        projectId_statementHash: {
          projectId,
          statementHash
        }
      }
    });

    const originalConfidence = existingCache ? existingCache.confidence : null;

    // Determine values for cache update
    const confidenceVal = 1.0; // User-validated mappings have absolute confidence
    const finalMappedColumns = overridden && mappedColumns ? mappedColumns : (existingCache?.mappedColumns || []);

    // 1. Upsert KPI Mapping Cache entry
    const cacheEntry = await prisma.kPIMappingCache.upsert({
      where: {
        projectId_statementHash: {
          projectId,
          statementHash
        }
      },
      update: {
        mappedColumns: finalMappedColumns,
        confidence: confidenceVal,
        isUserApproved: accepted,
        isUserOverridden: overridden,
        mappingStatus: MappingStatus.VALID,
        mappingType: MappingType.CACHE, // Mark as manually verified CACHE mapping
        lastUsedAt: new Date()
      },
      create: {
        projectId,
        statementHash,
        statement,
        mappedColumns: finalMappedColumns,
        confidence: confidenceVal,
        isUserApproved: accepted,
        isUserOverridden: overridden,
        mappingStatus: MappingStatus.VALID,
        mappingType: MappingType.CACHE,
        sourceCount: overridden && mappedColumns ? new Set(mappedColumns.map((m: any) => m.source)).size : 0
      }
    });

    // 2. Create Mapping Feedback Log row
    const feedbackRow = await prisma.kPIMappingFeedback.create({
      data: {
        projectId,
        statementHash,
        accepted: !!accepted,
        overridden: !!overridden,
        feedback: feedback || null,
        originalConfidence
      }
    });

    return NextResponse.json({
      success: true,
      cache: cacheEntry,
      feedback: feedbackRow
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
