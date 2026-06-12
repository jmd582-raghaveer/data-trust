from fastapi import FastAPI, HTTPException
from app.models import (
    SchemaDiscoverRequest, SchemaDiscoverResponse,
    KPIAnalyzeRequest, KPIAnalyzeResponse,
    HealthProfileRequest, HealthProfileResponse,
    ReadinessCalculateRequest, ReadinessCalculateResponse
)
from app.core.connectors import load_data, load_multi_data
from app.core.schema import inspect_schema
from app.core.mapper import analyze_kpi
from app.core.profiler import profile_health
from app.core.readiness import evaluate_readiness

app = FastAPI(
    title="Data Readiness Platform Engine",
    description="Backend service assessing schema readiness, semantic KPI mapping, and data health scores.",
    version="1.0.0"
)

@app.post("/api/v1/schema/discover", response_model=SchemaDiscoverResponse)
def api_schema_discover(req: SchemaDiscoverRequest):
    try:
        fast = req.fast
        nrows = 5 if fast else None
        if req.sources:
            data_dict = load_multi_data(req.sources, nrows=nrows)
        else:
            data_dict = load_data(req.source_type, req.source_path, nrows=nrows)
        tables = inspect_schema(data_dict, fast=fast)
        return SchemaDiscoverResponse(tables=tables)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/v1/kpi/analyze", response_model=KPIAnalyzeResponse)
def api_kpi_analyze(req: KPIAnalyzeRequest):
    try:
        return analyze_kpi(req.kpi)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/v1/health/profile", response_model=HealthProfileResponse)
def api_health_profile(req: HealthProfileRequest):
    try:
        data_dict = load_data(req.source_type, req.source_path)
        health = profile_health(data_dict, req.fields)
        return health
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/v1/readiness/calculate", response_model=ReadinessCalculateResponse)
def api_readiness_calculate(req: ReadinessCalculateRequest):
    try:
        return evaluate_readiness(
            kpi_statement=req.kpi,
            source_type=req.source_type,
            source_path=req.source_path,
            sources=req.sources,
            relationships=req.relationships,
            required_fields=req.required_fields,
            mapping_confidence=req.mapping_confidence,
            mapping_type=req.mapping_type,
            mapping_reasoning=req.mapping_reasoning,
            mapped_sources=req.mapped_sources
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
