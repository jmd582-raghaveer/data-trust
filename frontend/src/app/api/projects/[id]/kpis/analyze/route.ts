import { NextResponse } from "next/server"
import { resolveKPIMapping } from "@/lib/ai-resolver"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params
    const body = await req.json()
    const { statement } = body

    if (!statement) {
      return NextResponse.json({ error: "Missing required field (statement)" }, { status: 400 })
    }

    const mapping = await resolveKPIMapping(projectId, statement)

    return NextResponse.json({
      metric: statement.slice(0, 30),
      required_fields: mapping.mappedColumns.map(c => c.column),
      confidence: mapping.confidence,
      mappingType: mapping.mappingType,
      mappingStatus: mapping.mappingStatus,
      reasoning: mapping.reasoning,
      modelUsed: mapping.modelUsed,
      mappedColumns: mapping.mappedColumns,
      sourceCount: mapping.sourceCount
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
