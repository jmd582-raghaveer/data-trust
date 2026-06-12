import pandas as pd
from typing import Dict, List
from app.models import TableSchema, ColumnSchema

def map_dtype(dtype) -> str:
    """Maps Pandas dtypes to standard schema types."""
    dtype_str = str(dtype).lower()
    if "int" in dtype_str:
        return "integer"
    elif "float" in dtype_str or "decimal" in dtype_str:
        return "float"
    elif "bool" in dtype_str:
        return "boolean"
    elif "date" in dtype_str or "time" in dtype_str:
        return "datetime"
    else:
        return "string"

def inspect_schema(data_dict: Dict[str, pd.DataFrame], fast: bool = False) -> List[TableSchema]:
    """
    Given a dictionary of table_name -> DataFrame, returns a list of TableSchema objects.
    """
    from app.core.profiler import check_validity, check_freshness
    import numpy as np

    tables = []
    for table_name, df in data_dict.items():
        columns = []
        
        row_count = len(df)
        missing_count = int(df.isnull().sum().sum()) if not fast else 0
        
        invalid_count = 0
        duplicate_count = 0
        
        completeness_sum = 0.0
        validity_sum = 0.0
        uniqueness_sum = 0.0
        
        for col_name in df.columns:
            series = df[col_name]
            total_rows = len(series)
            
            # Completeness
            null_c = int(series.isnull().sum())
            null_pct = round((null_c / total_rows) * 100.0, 2) if total_rows > 0 else 0.0
            col_comp = ((total_rows - null_c) / total_rows) * 100.0 if total_rows > 0 else 100.0
            completeness_sum += col_comp
            
            # Validity
            if fast:
                valid_pct = 100.0
            else:
                valid_pct = round(check_validity(series, col_name), 2)
            validity_sum += valid_pct
            
            if not fast:
                non_null_series = series.dropna()
                if len(non_null_series) > 0:
                    col_invalid = int(round((1.0 - (valid_pct / 100.0)) * len(non_null_series)))
                    invalid_count += col_invalid
                
            # Uniqueness / Duplicates
            col_lower = col_name.lower()
            if not fast and (col_lower == "id" or col_lower.endswith("_id") or col_lower == "email"):
                duplicates = int(series.duplicated().sum())
                duplicate_count += duplicates
                col_uniq = ((total_rows - duplicates) / total_rows) * 100.0 if total_rows > 0 else 100.0
            else:
                col_uniq = 100.0
            uniqueness_sum += col_uniq
            uniqueness_pct = round(col_uniq, 2)
            
            # Column status
            status = "Good"
            if null_pct > 10.0 or valid_pct < 90.0 or (col_lower in ["id", "email"] and uniqueness_pct < 95.0):
                status = "Needs Attention"
                
            mapped_type = map_dtype(series.dtype)
            columns.append(ColumnSchema(
                name=col_name,
                type=mapped_type,
                null_pct=null_pct,
                validity_pct=valid_pct,
                uniqueness_pct=uniqueness_pct,
                status=status
            ))
            
        # Freshness Check (Table Level)
        if fast:
            freshness_score = 100.0
        else:
            dt_cols = []
            for col_name in df.columns:
                col_lower = col_name.lower()
                if pd.api.types.is_datetime64_any_dtype(df[col_name].dtype) or "date" in col_lower or "time" in col_lower or col_lower.endswith("_at") or "timestamp" in col_lower:
                    dt_cols.append(col_name)
            freshness_score = check_freshness(df, dt_cols)
        
        num_cols = len(df.columns)
        if num_cols > 0:
            health_score = (completeness_sum / num_cols + validity_sum / num_cols + uniqueness_sum / num_cols) / 3.0
        else:
            health_score = 100.0
            
        # Extract preview rows (top 5) and convert to JSON serializable structures
        preview_rows = df.head(5).replace({np.nan: None}).to_dict(orient="records")
            
        tables.append(TableSchema(
            name=table_name,
            row_count=row_count,
            missing_count=missing_count,
            invalid_count=invalid_count,
            duplicate_count=duplicate_count,
            health_score=round(health_score, 2),
            freshness_score=round(freshness_score, 2),
            preview_rows=preview_rows,
            columns=columns
        ))
    return tables
