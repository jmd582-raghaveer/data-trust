import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;

    // Fetch all cache entries for the project
    const caches = await prisma.kPIMappingCache.findMany({
      where: { projectId },
      orderBy: { lastUsedAt: "desc" }
    });

    const totalCaches = caches.length;
    let totalHitCount = 0;
    let sumConfidence = 0.0;
    
    const typeDistribution: Record<string, number> = {
      CACHE: 0,
      RULE: 0,
      AI: 0,
      MOCK: 0
    };

    const statusDistribution: Record<string, number> = {
      VALID: 0,
      STALE: 0,
      INVALID: 0
    };

    caches.forEach(c => {
      totalHitCount += c.hitCount;
      sumConfidence += c.confidence;
      if (c.mappingType in typeDistribution) {
        typeDistribution[c.mappingType]++;
      }
      if (c.mappingStatus in statusDistribution) {
        statusDistribution[c.mappingStatus]++;
      }
    });

    const averageConfidence = totalCaches > 0 ? parseFloat((sumConfidence / totalCaches).toFixed(4)) : 0.0;

    return NextResponse.json({
      projectId,
      totalCaches,
      totalHitCount,
      averageConfidence,
      typeDistribution,
      statusDistribution,
      mappings: caches
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
