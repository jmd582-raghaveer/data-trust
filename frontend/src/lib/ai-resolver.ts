import { PrismaClient, MappingType, MappingStatus } from "@prisma/client";
import crypto from "crypto";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
export const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const ENGINE_URL = process.env.NEXT_PUBLIC_ENGINE_URL || "http://127.0.0.1:8000";

export interface AvailableColumn {
  source: string;
  column: string;
  dataType: string;
}

export interface MappedColumn {
  source: string;
  column: string;
  dataType: string;
}

export interface KPIMappingResult {
  mappedColumns: MappedColumn[];
  confidence: number;
  mappingType: MappingType;
  mappingStatus: MappingStatus;
  reasoning: string;
  modelUsed: string;
  sourceCount: number;
}

// Global rule-based mapping dictionary matching KPI phrase -> required columns & mapping criteria
const RULE_DICTIONARY: Record<string, {
  metric: string;
  requiredFields: string[];
  reasoning: string;
}> = {
  "customer satisfaction": {
    metric: "customer_satisfaction_score",
    requiredFields: ["satisfaction_rating", "customer_feedback"],
    reasoning: "Matched rule 'customer satisfaction' requiring satisfaction rating and customer feedback fields."
  },
  "gross margin": {
    metric: "gross_margin",
    requiredFields: ["total_amount", "cost"],
    reasoning: "Matched rule 'gross margin' requiring revenue amount and cost fields."
  },
  "customer churn": {
    metric: "monthly_customer_churn_rate",
    requiredFields: ["active_flag", "customer_id"],
    reasoning: "Matched rule 'customer churn' requiring active flag and customer ID fields."
  },
  "order fulfillment": {
    metric: "average_order_fulfillment_time",
    requiredFields: ["created_at", "fulfilled_at"],
    reasoning: "Matched rule 'order fulfillment' requiring created and fulfilled timestamps."
  },
  "recurring revenue": {
    metric: "monthly_recurring_revenue_growth",
    requiredFields: ["monthly_recurring_revenue", "created_at"],
    reasoning: "Matched rule 'recurring revenue' requiring MRR and creation date fields."
  },
  "nps score": {
    metric: "nps_score",
    requiredFields: ["nps_score", "created_at"],
    reasoning: "Matched rule 'nps score' requiring NPS score and creation date fields."
  },
  "total revenue": {
    metric: "total_revenue",
    requiredFields: ["total_amount"],
    reasoning: "Matched rule 'total revenue' requiring revenue total_amount field."
  },
  "revenue": {
    metric: "total_revenue",
    requiredFields: ["total_amount"],
    reasoning: "Matched rule 'revenue' requiring revenue total_amount field."
  }
};

/**
 * Retrieve project schemas and return available columns
 */
export async function getAvailableColumns(projectId: string): Promise<AvailableColumn[]> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      sources: {
        where: {
          OR: [
            { connectionId: null },
            {
              connection: {
                deletedAt: null
              }
            }
          ]
        },
        include: {
          connection: true
        }
      }
    }
  });

  if (!project) return [];

  const sourcesPayload = project.sources.map(s => {
    const meta = s.metadata as any;
    const connMeta = s.connection?.metadata as any;
    const pathValue = connMeta?.path || connMeta?.url || meta?.path || "";
    return {
      name: s.name,
      type: s.type,
      path: pathValue
    };
  });

  const cols: AvailableColumn[] = [];
  try {
    const schemaRes = await fetch(`${ENGINE_URL}/api/v1/schema/discover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sources: sourcesPayload })
    });
    if (schemaRes.ok) {
      const schemaData = await schemaRes.json();
      if (schemaData.tables) {
        for (const table of schemaData.tables) {
          if (table.columns) {
            for (const col of table.columns) {
              cols.push({
                source: table.name,
                column: col.name,
                dataType: col.type
              });
            }
          }
        }
      }
    }
  } catch (err: any) {
    console.error("Error discovering schema in resolver:", err.message);
  }
  return cols;
}

/**
 * Smart keyword similarity resolver for the Mock Fallback pipeline
 */
function resolveMockHeuristics(statement: string, availableColumns: AvailableColumn[]): KPIMappingResult {
  const statementLower = statement.toLowerCase();
  
  // Heuristic categories for finding matches
  const mappings: MappedColumn[] = [];
  let confidence = 0.5;
  let reasonParts: string[] = [];

  const addMapping = (col: AvailableColumn, reason: string) => {
    if (!mappings.some(m => m.source === col.source && m.column === col.column)) {
      mappings.push({ source: col.source, column: col.column, dataType: col.dataType });
      reasonParts.push(reason);
    }
  };

  // 1. Customer Satisfaction / Rating
  if (statementLower.includes("satisfaction") || statementLower.includes("csat") || statementLower.includes("rating") || statementLower.includes("feedback")) {
    const matchedCols = availableColumns.filter(c => 
      c.column.toLowerCase().includes("satisfaction") || 
      c.column.toLowerCase().includes("rating") || 
      c.column.toLowerCase().includes("feedback") ||
      c.column.toLowerCase().includes("score")
    );
    matchedCols.forEach(c => addMapping(c, `Matched '${c.column}' on satisfaction/feedback keywords`));
    confidence = Math.max(confidence, 0.85);
  }

  // 2. Revenue / Finance
  if (statementLower.includes("revenue") || statementLower.includes("margin") || statementLower.includes("amount") || statementLower.includes("cost") || statementLower.includes("sales") || statementLower.includes("mrr")) {
    const matchedCols = availableColumns.filter(c => 
      c.column.toLowerCase().includes("amount") || 
      c.column.toLowerCase().includes("cost") || 
      c.column.toLowerCase().includes("revenue") || 
      c.column.toLowerCase().includes("sales") || 
      c.column.toLowerCase().includes("mrr") || 
      c.column.toLowerCase().includes("price") || 
      c.column.toLowerCase().includes("value")
    );
    matchedCols.forEach(c => addMapping(c, `Matched '${c.column}' on financial metrics`));
    confidence = Math.max(confidence, 0.8);
  }

  // 3. Churn / Active status
  if (statementLower.includes("churn") || statementLower.includes("retention") || statementLower.includes("active")) {
    const matchedCols = availableColumns.filter(c => 
      c.column.toLowerCase().includes("active") || 
      c.column.toLowerCase().includes("churn") || 
      c.column.toLowerCase().includes("status") ||
      c.column.toLowerCase().includes("flag")
    );
    matchedCols.forEach(c => addMapping(c, `Matched '${c.column}' on user activity/churn status`));
    confidence = Math.max(confidence, 0.85);
  }

  // 4. Order fulfillment & timestamps
  if (statementLower.includes("fulfillment") || statementLower.includes("duration") || statementLower.includes("time") || statementLower.includes("date")) {
    const matchedCols = availableColumns.filter(c => 
      c.column.toLowerCase().includes("date") || 
      c.column.toLowerCase().includes("time") || 
      c.column.toLowerCase().includes("created") ||
      c.column.toLowerCase().includes("fulfilled") ||
      c.column.toLowerCase().includes("timestamp")
    );
    matchedCols.forEach(c => addMapping(c, `Matched '${c.column}' on date/timestamp columns`));
    confidence = Math.max(confidence, 0.75);
  }

  // If nothing matched above, search for any partial string overlaps
  if (mappings.length === 0) {
    const tokens = statementLower.split(/\s+/).filter(t => t.length > 2);
    for (const col of availableColumns) {
      const colNameLower = col.column.toLowerCase();
      for (const token of tokens) {
        if (colNameLower.includes(token)) {
          addMapping(col, `Matched column '${col.column}' containing term '${token}'`);
          confidence = Math.max(confidence, 0.6);
        }
      }
    }
  }

  // If still empty, fall back to any available columns
  if (mappings.length === 0 && availableColumns.length > 0) {
    // Just map the first column as a fallback
    addMapping(availableColumns[0], `Fall back to default column '${availableColumns[0].column}'`);
    confidence = 0.3;
  }

  const uniqueSources = new Set(mappings.map(m => m.source));

  return {
    mappedColumns: mappings,
    confidence: mappings.length > 0 ? confidence : 0.0,
    mappingType: MappingType.MOCK,
    mappingStatus: MappingStatus.VALID,
    reasoning: reasonParts.length > 0 
      ? `Mock LLM Fallback mapping: ${reasonParts.join("; ")}.` 
      : "No suitable schema matches found. Defaulting to first schema column fallback.",
    modelUsed: "mock-llm-fallback",
    sourceCount: uniqueSources.size
  };
}

/**
 * Resolves KPI mapping using the hybrid cached-first pipeline
 */
export async function resolveKPIMapping(projectId: string, statement: string): Promise<KPIMappingResult> {
  const normalizedStatement = statement.trim().toLowerCase();
  const statementHash = crypto.createHash("md5").update(normalizedStatement).digest("hex");

  // 1. Fetch available columns & compute schema hash
  const availableColumns = await getAvailableColumns(projectId);
  const sortedColsString = availableColumns
    .map(c => `${c.source}.${c.column}:${c.dataType}`)
    .sort()
    .join(",");
  const schemaHash = crypto.createHash("md5").update(sortedColsString).digest("hex");

  // 2. Cache Query
  const cached = await prisma.kPIMappingCache.findUnique({
    where: {
      projectId_statementHash: {
        projectId,
        statementHash
      }
    }
  });

  if (cached) {
    // Check for schema drift or invalid status
    const isSchemaStale = cached.schemaHash !== schemaHash;
    const isExpired = cached.expiresAt && new Date() > cached.expiresAt;
    
    if (!isSchemaStale && !isExpired && cached.mappingStatus === MappingStatus.VALID) {
      // Valid cache hit: update stats and return
      await prisma.kPIMappingCache.update({
        where: { id: cached.id },
        data: {
          hitCount: { increment: 1 },
          lastUsedAt: new Date()
        }
      });

      return {
        mappedColumns: cached.mappedColumns as unknown as MappedColumn[],
        confidence: cached.confidence,
        mappingType: cached.mappingType,
        mappingStatus: cached.mappingStatus,
        reasoning: cached.reasoning || "Cache Hit",
        modelUsed: cached.modelUsed || "cache-retrieved",
        sourceCount: cached.sourceCount
      };
    } else {
      // Mark as stale in DB
      await prisma.kPIMappingCache.update({
        where: { id: cached.id },
        data: {
          mappingStatus: MappingStatus.STALE
        }
      });
    }
  }

  // 3. Rule-Based Dictionary Resolver
  for (const [phrase, rule] of Object.entries(RULE_DICTIONARY)) {
    if (normalizedStatement.includes(phrase)) {
      // Attempt to find these required fields in the actual schema
      const matchedColumns: MappedColumn[] = [];
      
      for (const reqField of rule.requiredFields) {
        // Try exact match or close match in available columns
        const colMatch = availableColumns.find(c => {
          const cName = c.column.toLowerCase();
          return cName === reqField || cName.replace(/_/g, "").includes(reqField.replace(/_/g, ""));
        });
        if (colMatch) {
          matchedColumns.push({
            source: colMatch.source,
            column: colMatch.column,
            dataType: colMatch.dataType
          });
        }
      }

      if (matchedColumns.length > 0) {
        const uniqueSources = new Set(matchedColumns.map(m => m.source));
        const result: KPIMappingResult = {
          mappedColumns: matchedColumns,
          confidence: 0.95,
          mappingType: MappingType.RULE,
          mappingStatus: MappingStatus.VALID,
          reasoning: rule.reasoning,
          modelUsed: "rule-based-regex-dictionary",
          sourceCount: uniqueSources.size
        };

        // Cache the rule match
        await prisma.kPIMappingCache.upsert({
          where: {
            projectId_statementHash: { projectId, statementHash }
          },
          update: {
            mappedColumns: result.mappedColumns as any,
            availableColumns: availableColumns as any,
            confidence: result.confidence,
            mappingType: result.mappingType,
            mappingStatus: MappingStatus.VALID,
            reasoning: result.reasoning,
            modelUsed: result.modelUsed,
            sourceCount: result.sourceCount,
            schemaHash,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days expiry
          },
          create: {
            projectId,
            statementHash,
            statement,
            mappedColumns: result.mappedColumns as any,
            availableColumns: availableColumns as any,
            confidence: result.confidence,
            mappingType: result.mappingType,
            mappingStatus: MappingStatus.VALID,
            reasoning: result.reasoning,
            modelUsed: result.modelUsed,
            sourceCount: result.sourceCount,
            schemaHash,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days expiry
          }
        });

        return result;
      }
    }
  }

  // 4. Structured LLM Invocation (Gemini API)
  const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (geminiApiKey && availableColumns.length > 0) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`;
      
      const prompt = `
      You are an expert data engineer.
      Your task is to map the natural language KPI statement to the most appropriate columns from the available source tables in the project database schema.
      
      KPI Statement: "${statement}"
      
      Available Database Schema (JSON):
      ${JSON.stringify(availableColumns, null, 2)}
      
      Instructions:
      1. Analyze the KPI statement to identify which metrics and fields are required.
      2. Select the best matching column(s) from the available schema.
      3. Provide a confidence score between 0.0 and 1.0.
      4. Provide a clear, detailed, natural language explanation/reasoning of why you matched these columns.
      
      Return ONLY a JSON object matching this schema:
      {
        "mappedColumns": [
          {
            "source": "table_name",
            "column": "column_name",
            "dataType": "data_type"
          }
        ],
        "confidence": 0.95,
        "reasoning": "Explanation of matching logic"
      }
      `;

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            responseMimeType: "application/json"
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
          const parsed = JSON.parse(textResponse);
          
          // Verify that mapped columns actually exist in availableColumns
          const verifiedColumns: MappedColumn[] = [];
          if (Array.isArray(parsed.mappedColumns)) {
            for (const col of parsed.mappedColumns) {
              const matched = availableColumns.find(ac => 
                ac.source.toLowerCase() === col.source.toLowerCase() && 
                ac.column.toLowerCase() === col.column.toLowerCase()
              );
              if (matched) {
                verifiedColumns.push({
                  source: matched.source,
                  column: matched.column,
                  dataType: matched.dataType
                });
              }
            }
          }

          if (verifiedColumns.length > 0) {
            const uniqueSources = new Set(verifiedColumns.map(m => m.source));
            const result: KPIMappingResult = {
              mappedColumns: verifiedColumns,
              confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.9,
              mappingType: MappingType.AI,
              mappingStatus: MappingStatus.VALID,
              reasoning: parsed.reasoning || "Matched using Gemini AI",
              modelUsed: "gemini-2.5-flash",
              sourceCount: uniqueSources.size
            };

            // Save to cache
            await prisma.kPIMappingCache.upsert({
              where: {
                projectId_statementHash: { projectId, statementHash }
              },
              update: {
                mappedColumns: result.mappedColumns as any,
                availableColumns: availableColumns as any,
                confidence: result.confidence,
                mappingType: result.mappingType,
                mappingStatus: MappingStatus.VALID,
                reasoning: result.reasoning,
                modelUsed: result.modelUsed,
                sourceCount: result.sourceCount,
                schemaHash,
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
              },
              create: {
                projectId,
                statementHash,
                statement,
                mappedColumns: result.mappedColumns as any,
                availableColumns: availableColumns as any,
                confidence: result.confidence,
                mappingType: result.mappingType,
                mappingStatus: MappingStatus.VALID,
                reasoning: result.reasoning,
                modelUsed: result.modelUsed,
                sourceCount: result.sourceCount,
                schemaHash,
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
              }
            });

            return result;
          }
        }
      }
    } catch (err: any) {
      console.error("Gemini API invocation failed:", err.message);
    }
  }

  // 5. Mock Fallback (Smart Keyword Heuristic Resolver)
  const mockResult = resolveMockHeuristics(statement, availableColumns);

  // Cache the Mock resolver output
  await prisma.kPIMappingCache.upsert({
    where: {
      projectId_statementHash: { projectId, statementHash }
    },
    update: {
      mappedColumns: mockResult.mappedColumns as any,
      availableColumns: availableColumns as any,
      confidence: mockResult.confidence,
      mappingType: mockResult.mappingType,
      mappingStatus: MappingStatus.VALID,
      reasoning: mockResult.reasoning,
      modelUsed: mockResult.modelUsed,
      sourceCount: mockResult.sourceCount,
      schemaHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    },
    create: {
      projectId,
      statementHash,
      statement,
      mappedColumns: mockResult.mappedColumns as any,
      availableColumns: availableColumns as any,
      confidence: mockResult.confidence,
      mappingType: mockResult.mappingType,
      mappingStatus: MappingStatus.VALID,
      reasoning: mockResult.reasoning,
      modelUsed: mockResult.modelUsed,
      sourceCount: mockResult.sourceCount,
      schemaHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  });

  return mockResult;
}
