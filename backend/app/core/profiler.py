import pandas as pd
import numpy as np
from datetime import datetime, timezone
import re
from typing import List, Dict, Any
from app.models import HealthProfileResponse

# Simple regex for email validation
EMAIL_REGEX = re.compile(r"[^@]+@[^@]+\.[^@]+")

def check_validity(series: pd.Series, col_name: str) -> float:
    """
    Evaluates validity based on column names and semantic patterns.
    Returns percentage of valid records (0 to 100).
    """
    total = len(series)
    if total == 0:
        return 100.0
        
    non_null_series = series.dropna()
    if len(non_null_series) == 0:
        return 100.0  # Nulls are caught by completeness, don't double penalize validity
        
    col_lower = col_name.lower()
    valid_count = 0
    
    if "email" in col_lower:
        # Validate email formats
        valid_count = non_null_series.astype(str).apply(lambda x: bool(EMAIL_REGEX.match(x))).sum()
    elif "rating" in col_lower or "score" in col_lower:
        # Assume rating/score should be numeric and within standard bounds (e.g., 0 to 10 or 1 to 5)
        try:
            numeric_series = pd.to_numeric(non_null_series)
            # Accept ratings between 0 and 100, but flag values that are negative or huge
            valid_count = ((numeric_series >= 0) & (numeric_series <= 100)).sum()
        except Exception:
            valid_count = 0
    elif "amount" in col_lower or "cost" in col_lower or "price" in col_lower or "salary" in col_lower:
        # Money/amount should be positive numbers
        try:
            numeric_series = pd.to_numeric(non_null_series)
            valid_count = (numeric_series >= 0).sum()
        except Exception:
            valid_count = 0
    else:
        # Default fallback: if datatype is object, verify it is convertable to string without issues
        valid_count = len(non_null_series)
        
    # Validity rate of non-null series
    valid_ratio = valid_count / len(non_null_series)
    return float(valid_ratio * 100.0)

def check_freshness(df: pd.DataFrame, datetime_cols: List[str]) -> float:
    """
    Calculates freshness score (0 to 100) based on the latest record timestamp.
    Freshness decays linearly to 0% after 90 days.
    """
    if not datetime_cols:
        return 100.0  # Default to 100 if no temporal fields exist to check
        
    latest_times = []
    current_time = datetime.now(timezone.utc)
    
    for col in datetime_cols:
        if col in df.columns:
            try:
                # Convert to datetime (utc)
                series_dt = pd.to_datetime(df[col], utc=True)
                max_dt = series_dt.max()
                if not pd.isna(max_dt):
                    latest_times.append(max_dt)
            except Exception:
                pass
                
    if not latest_times:
        return 100.0
        
    max_overall_dt = max(latest_times)
    # Calculate difference in days
    delta = current_time - max_overall_dt
    days_old = max(0.0, delta.total_seconds() / (24 * 3600))
    
    # 90-day decay formula
    freshness = max(0.0, 100.0 - (days_old * (100.0 / 90.0)))
    return float(freshness)

def profile_health(data_dict: Dict[str, pd.DataFrame], target_fields: List[str]) -> HealthProfileResponse:
    """
    Calculates data health dimensions for the fields mapped to a KPI.
    target_fields is a list of dot-notated fields (e.g. ["orders.total_amount", "orders.created_at"]).
    """
    total_records = 0
    completeness_weighted_sum = 0.0
    validity_weighted_sum = 0.0
    uniqueness_weighted_sum = 0.0
    
    datetime_cols_by_table = {}
    matched_any_fields = False
    
    # Track fields processed to calculate average
    field_count = len(target_fields)
    if field_count == 0:
        return HealthProfileResponse(completeness=100.0, validity=100.0, uniqueness=100.0, freshness=100.0)
        
    for target in target_fields:
        # Check if the format is table.column
        if "." in target:
            table_name, col_name = target.split(".", 1)
        else:
            # Fallback: assume column exists in whatever table is loaded
            table_name = list(data_dict.keys())[0] if data_dict else ""
            col_name = target
            
        df = data_dict.get(table_name)
        if df is None or col_name not in df.columns:
            # Field is missing entirely
            continue
            
        matched_any_fields = True
        series = df[col_name]
        total_rows = len(series)
        
        # 1. Completeness
        null_count = series.isnull().sum()
        completeness = ((total_rows - null_count) / total_rows) * 100.0 if total_rows > 0 else 100.0
        completeness_weighted_sum += completeness
        
        # 2. Validity
        validity = check_validity(series, col_name)
        validity_weighted_sum += validity
        
        # 3. Uniqueness (only penalize duplicate primary/foreign keys or fields ending with id/email)
        col_lower = col_name.lower()
        if col_lower == "id" or col_lower.endswith("_id") or col_lower == "email":
            duplicates = series.duplicated().sum()
            uniqueness = ((total_rows - duplicates) / total_rows) * 100.0 if total_rows > 0 else 100.0
        else:
            uniqueness = 100.0
        uniqueness_weighted_sum += uniqueness
        
        # Track datetime fields for freshness checks later
        if pd.api.types.is_datetime64_any_dtype(series.dtype) or "date" in col_lower or "time" in col_lower or col_lower.endswith("_at") or "timestamp" in col_lower:
            datetime_cols_by_table.setdefault(table_name, []).append(col_name)
            
    if not matched_any_fields:
        # If none of the fields exist, health is 0%
        return HealthProfileResponse(completeness=0.0, validity=0.0, uniqueness=0.0, freshness=0.0)
        
    avg_completeness = completeness_weighted_sum / field_count
    avg_validity = validity_weighted_sum / field_count
    avg_uniqueness = uniqueness_weighted_sum / field_count
    
    # Calculate Freshness (overall across all touched tables)
    freshness_scores = []
    for table_name, df in data_dict.items():
        # Find all temporal/date columns in the table schema
        dt_cols = []
        for col in df.columns:
            col_lower = col.lower()
            if pd.api.types.is_datetime64_any_dtype(df[col].dtype) or "date" in col_lower or "time" in col_lower or col_lower.endswith("_at") or "timestamp" in col_lower:
                dt_cols.append(col)
        freshness_scores.append(check_freshness(df, dt_cols))
        
    avg_freshness = np.mean(freshness_scores) if freshness_scores else 100.0
    
    return HealthProfileResponse(
        completeness=round(avg_completeness, 2),
        validity=round(avg_validity, 2),
        uniqueness=round(avg_uniqueness, 2),
        freshness=round(float(avg_freshness), 2)
    )
