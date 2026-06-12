import uuid
import os
from typing import Dict, List
import pandas as pd
from app.models import ReadinessCalculateResponse, IssueDetail
from app.core.connectors import load_data, load_multi_data
from app.core.schema import inspect_schema
from app.core.mapper import analyze_kpi, KPI_DICTIONARY
from app.core.profiler import profile_health, check_validity, check_freshness
from app.core.scorer import calculate_readiness
from app.core.recommendation import generate_recommendation, generate_action_prompt


def get_affected_kpis(col_name: str) -> List[str]:
    """Finds which metrics (KPIs) require this column name in the registry."""
    affected = []
    for phrase, (metric_name, fields) in KPI_DICTIONARY.items():
        if col_name in fields:
            affected.append(metric_name)
    return affected

def evaluate_readiness(
    kpi_statement: str, 
    source_type: str = None, 
    source_path: str = None,
    sources: List = None,
    relationships: List = None,
    required_fields: List[str] = None,
    mapping_confidence: float = None,
    mapping_type: str = None,
    mapping_reasoning: str = None,
    mapped_sources: List[str] = None
) -> ReadinessCalculateResponse:
    """
    Orchestrates the entire KPI Readiness evaluation pipeline:
    1. Loads source data.
    2. Inspects schema.
    3. Analyzes KPI to extract required columns.
    4. Maps KPI concepts to discovered tables/columns.
    5. Evaluates data health metrics (Completeness, Validity, Uniqueness, Freshness).
    6. Computes weighted readiness score and confidence levels.
    7. Generates detailed issue types (count, severity, KPI impact).
    """
    run_id = f"run_{uuid.uuid4().hex[:8]}"

    # Normalize backward compatibility
    if not sources and source_type and source_path:
        table_name = os.path.splitext(os.path.basename(source_path))[0]
        sources = [{"name": table_name, "type": source_type, "path": source_path}]

    try:
        # 1. Load Data
        data_dict = load_multi_data(sources or [])
    except Exception as e:
        return ReadinessCalculateResponse(
            run_id=run_id,
            score=0.0,
            status="Blocked",
            issues=[IssueDetail(
                field="Source Data",
                type="MISSING_SCHEMA",
                severity="HIGH",
                count=0,
                problem=f"Failed to load data source: {str(e)}",
                affected_kpis=[],
                impact_score=0
            )]
        )

    # 2. Schema Discovery
    table_schemas = inspect_schema(data_dict)
    
    # Create a quick map of column_name -> table_name from discovered schema
    col_to_table = {}
    discovered_fields_flat = []
    for schema in table_schemas:
        for col in schema.columns:
            col_to_table[col.name] = schema.name
            discovered_fields_flat.append(col.name)

    # 3. KPI Mapping
    if required_fields is None:
        kpi_analysis = analyze_kpi(kpi_statement)
        required_fields = kpi_analysis.required_fields
    
    if not required_fields:
        return ReadinessCalculateResponse(
            run_id=run_id,
            score=0.0,
            status="Blocked",
            issues=[IssueDetail(
                field="KPI Parser",
                type="MISSING_SCHEMA",
                severity="HIGH",
                count=0,
                problem="Failed to extract required fields for this KPI statement",
                affected_kpis=[],
                impact_score=0
            )]
        )

    # Determine which required fields are in which tables
    # First check if there is a single table that satisfies all required fields
    single_table_match = None
    for schema in table_schemas:
        schema_cols = {col.name for col in schema.columns}
        if all(field in schema_cols for field in required_fields):
            single_table_match = schema.name
            break

    field_to_table = {}
    required_tables = set()

    if single_table_match:
        for field in required_fields:
            field_to_table[field] = single_table_match
            required_tables.add(single_table_match)
    else:
        for field in required_fields:
            for schema in table_schemas:
                if any(col.name == field for col in schema.columns):
                    field_to_table[field] = schema.name
                    required_tables.add(schema.name)
                    break

    # 4. Resolve join path and join DataFrames if fields are in multiple tables
    join_failed = False
    join_fail_reason = ""
    
    if len(required_tables) > 1:
        # We need to perform merges
        required_tables_list = list(required_tables)
        first_table = required_tables_list[0]
        
        if first_table in data_dict:
            joined_df = data_dict[first_table].copy()
            joined_tables = [first_table]
            remaining_tables = required_tables_list[1:]
            
            while remaining_tables and not join_failed:
                progress = False
                for r_table in list(remaining_tables):
                    # Find relationship
                    rel_found = None
                    for rel in (relationships or []):
                        l_t = getattr(rel, "left_table", "") or rel.get("left_table", "")
                        r_t = getattr(rel, "right_table", "") or rel.get("right_table", "")
                        l_c = getattr(rel, "left_column", "") or rel.get("left_column", "")
                        r_c = getattr(rel, "right_column", "") or rel.get("right_column", "")
                        
                        if l_t in joined_tables and r_t == r_table:
                            rel_found = (l_t, l_c, r_table, r_c)
                            break
                        elif r_t in joined_tables and l_t == r_table:
                            rel_found = (r_t, r_c, r_table, l_c)
                            break
                    
                    if rel_found:
                        j_t, j_c, target_t, target_c = rel_found
                        if target_t in data_dict and j_c in joined_df.columns and target_c in data_dict[target_t].columns:
                            try:
                                joined_df = pd.merge(joined_df, data_dict[target_t], left_on=j_c, right_on=target_c, how="inner")
                                joined_tables.append(target_t)
                                remaining_tables.remove(target_t)
                                progress = True
                                break
                            except Exception as ex:
                                join_failed = True
                                join_fail_reason = f"Error executing join between '{j_t}' and '{target_t}': {str(ex)}"
                                break
                
                if not progress and not join_failed:
                    join_failed = True
                    join_fail_reason = f"No join relationship path found to connect required tables: {', '.join(remaining_tables)} with {', '.join(joined_tables)}"
                    break
            
            if not join_failed:
                data_dict["_joined_workspace"] = joined_df
                # Point col_to_table to _joined_workspace for these columns
                for col in joined_df.columns:
                    col_to_table[col] = "_joined_workspace"

    if join_failed:
        return ReadinessCalculateResponse(
            run_id=run_id,
            score=0.0,
            status="Blocked",
            issues=[IssueDetail(
                field="Join Planner",
                type="MISSING_SCHEMA",
                severity="HIGH",
                count=0,
                problem=join_fail_reason,
                affected_kpis=[],
                impact_score=0
            )]
        )

    # 4. Resolve exact mapped paths (e.g. "customers.satisfaction_rating")
    resolved_paths = []
    unmapped_fields = []
    
    for field in required_fields:
        if field in col_to_table:
            resolved_paths.append(f"{col_to_table[field]}.{field}")
        else:
            unmapped_fields.append(field)

    # Calculate schema coverage (0 to 100)
    schema_coverage = (len(resolved_paths) / len(required_fields)) * 100.0

    # 5. Data Health profiling on resolved mapped fields
    if len(resolved_paths) > 0:
        health = profile_health(data_dict, resolved_paths)
        completeness = health.completeness
        validity = health.validity
        uniqueness = health.uniqueness
        freshness = health.freshness
    else:
        completeness = 0.0
        validity = 0.0
        uniqueness = 0.0
        freshness = 0.0

    # 6. Apply scoring formula
    score, status, deductions = calculate_readiness(
        schema_coverage=schema_coverage,
        completeness=completeness,
        validity=validity,
        uniqueness=uniqueness,
        freshness=freshness,
        required_fields=required_fields,
        discovered_fields=discovered_fields_flat
    )

    # 7. Detailed Issue Generation
    issues = []
    
    # Missing fields (schema issues)
    for field in required_fields:
        if field not in discovered_fields_flat:
            affected = get_affected_kpis(field)
            suggestion, alts, conf, rec_type = generate_recommendation(field, discovered_fields_flat)
            rec_prompt = generate_action_prompt(field, suggestion, rec_type)
            
            # Try to identify which table/source this missing field should belong to
            matched_table = None
            if suggestion and suggestion in col_to_table:
                matched_table = col_to_table[suggestion]
            
            if not matched_table:
                for path in resolved_paths:
                    if "." in path:
                        t, c = path.split(".", 1)
                        if t != "_joined_workspace":
                            matched_table = t
                            break
            
            if not matched_table and table_schemas:
                matched_table = table_schemas[0].name
                
            issues.append(IssueDetail(
                field=field,
                type="MISSING_SCHEMA",
                severity="HIGH",
                count=0,
                problem=f"Required field '{field}' not found in schema",
                table=matched_table,
                affected_kpis=affected,
                impact_score=len(affected),
                recommendation=rec_prompt,
                alternatives=alts,
                confidence=conf,
                recommendation_type=rec_type,
                suggestion=suggestion
            ))

    # Health & Freshness issues
    if len(resolved_paths) > 0:
        for path in resolved_paths:
            table_name, col_name = path.split(".", 1)
            df = data_dict.get(table_name)
            if df is None or col_name not in df.columns:
                continue
            
            series = df[col_name]
            total_rows = len(series)
            affected = get_affected_kpis(col_name)

            # Completeness Issues
            null_count = int(series.isnull().sum())
            if null_count > 0:
                comp_pct = ((total_rows - null_count) / total_rows) * 100.0
                severity = "HIGH" if comp_pct < 70.0 else "MEDIUM"
                issues.append(IssueDetail(
                    field=path,
                    type="MISSING_VALUES",
                    severity=severity,
                    count=null_count,
                    problem=f"{null_count} null values found in '{col_name}' (completeness: {comp_pct:.1f}%)",
                    table=table_name,
                    affected_kpis=affected,
                    impact_score=len(affected),
                    recommendation=f"Validate the upstream source for null value gaps in '{col_name}'. Address data collection errors or fill the missing values to restore completeness.",
                    alternatives=[],
                    confidence=0.0,
                    recommendation_type="INGESTION_REQUIRED"
                ))

            # Validity Issues
            non_null_series = series.dropna()
            if len(non_null_series) > 0:
                valid_pct = check_validity(series, col_name)
                invalid_count = int(round((1.0 - (valid_pct / 100.0)) * len(non_null_series)))
                if invalid_count > 0:
                    severity = "HIGH" if valid_pct < 70.0 else "MEDIUM"
                    issues.append(IssueDetail(
                        field=path,
                        type="INVALID_FORMAT",
                        severity=severity,
                        count=invalid_count,
                        problem=f"{invalid_count} invalid values/formats found in '{col_name}' (validity: {valid_pct:.1f}%)",
                        table=table_name,
                        affected_kpis=affected,
                        impact_score=len(affected),
                        recommendation=f"Sanitize datatype formats in the database for column '{col_name}'. Run data casting routines to align values to the expected profile requirements.",
                        alternatives=[],
                        confidence=0.0,
                        recommendation_type="INGESTION_REQUIRED"
                    ))

            # Uniqueness Issues
            col_lower = col_name.lower()
            if col_lower == "id" or col_lower.endswith("_id") or col_lower == "email":
                duplicates_count = int(series.duplicated().sum())
                if duplicates_count > 0:
                    issues.append(IssueDetail(
                        field=path,
                        type="INVALID_FORMAT",
                        severity="MEDIUM",
                        count=duplicates_count,
                        problem=f"{duplicates_count} duplicate values found in identifier field '{col_name}'",
                        table=table_name,
                        affected_kpis=affected,
                        impact_score=len(affected),
                        recommendation=f"Identify duplicate records in the identifier field '{col_name}' and apply deduplication logic to enforce primary key uniqueness.",
                        alternatives=[],
                        confidence=0.0,
                        recommendation_type="INGESTION_REQUIRED"
                    ))

        # Freshness Check (Table Level)
        for table_name, df in data_dict.items():
            dt_cols = []
            for col in df.columns:
                col_lower = col.lower()
                if pd.api.types.is_datetime64_any_dtype(df[col].dtype) or "date" in col_lower or "time" in col_lower or col_lower.endswith("_at") or "timestamp" in col_lower:
                    dt_cols.append(col)
            if dt_cols:
                table_freshness = check_freshness(df, dt_cols)
                if table_freshness < 80.0:
                    # Find which required fields in the current KPI belong to this table
                    table_fields = [f for f in required_fields if f in df.columns]
                    table_affected = set()
                    for f in table_fields:
                        for kpi in get_affected_kpis(f):
                            table_affected.add(kpi)
                    table_affected_list = list(table_affected)
                    
                    issues.append(IssueDetail(
                        field=table_name,
                        type="STALE_DATA",
                        severity="MEDIUM",
                        count=0,
                        problem=f"Table '{table_name}' has stale data (freshness score: {table_freshness:.1f}%)",
                        table=table_name,
                        affected_kpis=table_affected_list,
                        impact_score=len(table_affected_list),
                        recommendation=f"Trigger an update execution on the data source pipeline or ingest a new database snapshot for table '{table_name}' to satisfy freshness constraints.",
                        alternatives=[],
                        confidence=0.0,
                        recommendation_type="INGESTION_REQUIRED"
                    ))

    data_health = round((completeness + validity + uniqueness) / 3.0, 2)

    return ReadinessCalculateResponse(
        run_id=run_id,
        score=score,
        status=status,
        schema_coverage=round(schema_coverage, 2),
        data_health=data_health,
        freshness=round(freshness, 2),
        issues=issues,
        deductions=deductions
    )
