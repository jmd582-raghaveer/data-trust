from __future__ import annotations
from pydantic import BaseModel
from typing import List, Optional, Dict, Any

# --- Schema Discovery ---
class SchemaDiscoverRequest(BaseModel):
    source_type: Optional[str] = None
    source_path: Optional[str] = None
    sources: Optional[List[SourceConfig]] = []
    fast: Optional[bool] = False

class ColumnSchema(BaseModel):
    name: str
    type: str
    null_pct: float = 0.0
    validity_pct: float = 100.0
    uniqueness_pct: float = 100.0
    status: str = "Good"

class TableSchema(BaseModel):
    name: str
    row_count: int = 0
    missing_count: int = 0
    invalid_count: int = 0
    duplicate_count: int = 0
    health_score: float = 100.0
    freshness_score: float = 100.0
    preview_rows: List[Dict[str, Any]] = []
    columns: List[ColumnSchema]

class SchemaDiscoverResponse(BaseModel):
    tables: List[TableSchema]

# --- KPI Analysis ---
class KPIAnalyzeRequest(BaseModel):
    kpi: str

class KPIAnalyzeResponse(BaseModel):
    metric: str
    required_fields: List[str]
    confidence: float

# --- Data Health Profiling ---
class HealthProfileRequest(BaseModel):
    source_type: str
    source_path: str
    fields: List[str]

class HealthProfileResponse(BaseModel):
    completeness: float
    validity: float
    uniqueness: float
    freshness: float

# --- KPI Readiness Calculate ---
class IssueDetail(BaseModel):
    field: str
    type: str  # "MISSING_SCHEMA", "MISSING_VALUES", "INVALID_FORMAT", "STALE_DATA"
    severity: str  # "HIGH", "MEDIUM", "LOW"
    count: int  # Number of affected rows (0 for schema issues)
    problem: str
    table: Optional[str] = None
    affected_kpis: Optional[List[str]] = None
    impact_score: Optional[int] = 0
    recommendation: Optional[str] = None
    alternatives: List[str] = []
    confidence: float = 0.0
    recommendation_type: str = "INGESTION_REQUIRED"
    suggestion: Optional[str] = None

class DeductionDetail(BaseModel):
    category: str  # "MISSING_SCHEMA", "DATA_QUALITY", "STALE_DATA"
    penalty: float
    description: str
    severity: str = "MEDIUM"
    impacted_fields: List[str] = []
    recommendation: Optional[str] = None
    alternatives: List[str] = []
    confidence: float = 0.0
    recommendation_type: str = "INGESTION_REQUIRED"
    suggestion: Optional[str] = None


class SourceConfig(BaseModel):
    name: str
    type: str  # "CSV", "POSTGRESQL", "SNOWFLAKE", etc.
    path: str  # Connection URL or file path

class RelationshipConfig(BaseModel):
    left_table: str
    left_column: str
    right_table: str
    right_column: str

class ReadinessCalculateRequest(BaseModel):
    kpi: str
    source_type: Optional[str] = None
    source_path: Optional[str] = None
    sources: Optional[List[SourceConfig]] = []
    relationships: Optional[List[RelationshipConfig]] = []
    required_fields: Optional[List[str]] = None
    mapping_confidence: Optional[float] = None
    mapping_type: Optional[str] = None
    mapping_reasoning: Optional[str] = None
    mapped_sources: Optional[List[str]] = None

class ReadinessCalculateResponse(BaseModel):
    run_id: str
    score: float
    status: str  # "Ready", "Review", "Blocked"
    schema_coverage: float = 0.0
    data_health: float = 0.0
    freshness: float = 0.0
    issues: List[IssueDetail]
    deductions: List[DeductionDetail] = []
