import pandas as pd
import os
from typing import Dict, List, Optional
from datetime import datetime, timezone

def load_csv(path: str, nrows: Optional[int] = None) -> pd.DataFrame:
    """Loads a CSV file into a Pandas DataFrame."""
    is_url = path.startswith("http://") or path.startswith("https://")
    if not is_url and not os.path.exists(path):
        raise FileNotFoundError(f"CSV file not found at {path}")
    return pd.read_csv(path, nrows=nrows)

def load_excel(path: str, nrows: Optional[int] = None) -> pd.DataFrame:
    """Loads an Excel file into a Pandas DataFrame."""
    is_url = path.startswith("http://") or path.startswith("https://")
    if not is_url and not os.path.exists(path):
        raise FileNotFoundError(f"Excel file not found at {path}")
    return pd.read_excel(path, nrows=nrows)

def load_json(path: str, nrows: Optional[int] = None) -> pd.DataFrame:
    """Loads a JSON file into a Pandas DataFrame."""
    is_url = path.startswith("http://") or path.startswith("https://")
    if not is_url and not os.path.exists(path):
        raise FileNotFoundError(f"JSON file not found at {path}")
    df = pd.read_json(path)
    if nrows is not None:
        df = df.head(nrows)
    return df

def load_data(source_type: str, source_path: str, nrows: Optional[int] = None) -> Dict[str, pd.DataFrame]:
    """
    Orchestrates loading based on source type.
    For standard file sources (CSV/Excel), it returns a dict mapping a default table name to its DataFrame.
    For relational schemas or multi-sheet files, it returns a dict of multiple tables.
    """
    source_type_lower = source_type.lower()
    
    if source_type_lower == "csv":
        # Guess table name from filename
        table_name = os.path.splitext(os.path.basename(source_path))[0]
        return {table_name: load_csv(source_path, nrows=nrows)}
        
    elif source_type_lower in ["xlsx", "xls", "excel"]:
        table_name = os.path.splitext(os.path.basename(source_path))[0]
        return {table_name: load_excel(source_path, nrows=nrows)}
        
    elif source_type_lower == "json":
        table_name = os.path.splitext(os.path.basename(source_path))[0]
        return {table_name: load_json(source_path, nrows=nrows)}
        
    else:
        raise ValueError(f"Unsupported source type: {source_type}")

def load_multi_data(sources: List, nrows: Optional[int] = None) -> Dict[str, pd.DataFrame]:
    """
    Loads all datasets from the given list of sources and merges them into a single table dict.
    Supports CSV files, Excel files, and generates mock data for database adapters (CRM, Snowflake, etc.)
    if no physical file is present.
    """
    data_dict = {}
    for source in sources:
        # source can be Pydantic model SourceConfig or raw dict
        name = getattr(source, "name", "") or source.get("name", "")
        source_type = getattr(source, "type", "") or source.get("type", "")
        path = getattr(source, "path", "") or source.get("path", "")
        
        if not name:
            continue
            
        source_type_lower = source_type.lower()
        is_url = path and (path.startswith("http://") or path.startswith("https://"))
        
        # 1. Attempt to load if it's a physical file on disk or a remote URL
        if path and (is_url or os.path.exists(path)):
            try:
                if source_type_lower == "csv" or path.endswith(".csv") or (is_url and ".csv" in path.lower()):
                    data_dict[name] = load_csv(path, nrows=nrows)
                    continue
                elif source_type_lower in ["xlsx", "xls", "excel"] or path.endswith((".xlsx", ".xls")) or (is_url and (".xlsx" in path.lower() or ".xls" in path.lower())):
                    data_dict[name] = load_excel(path, nrows=nrows)
                    continue
                elif source_type_lower == "json" or path.endswith(".json") or (is_url and ".json" in path.lower()):
                    data_dict[name] = load_json(path, nrows=nrows)
                    continue
            except Exception as e:
                print(f"Error loading source file '{name}' at '{path}': {e}")
        
        # 2. Mock generation for database adapters or missing file paths
        # Match schemas based on source name keywords (CRM, Snowflake, billing, user, customer, orders)
        name_lower = name.lower()
        now_iso = datetime.now(timezone.utc).isoformat()
        
        if "user" in name_lower or "customer" in name_lower or "crm" in name_lower:
            data_dict[name] = pd.DataFrame({
                "id": [1, 2, 3, 4, 5],
                "name": ["Alice", "Bob", "Charlie", "David", "Eve"],
                "email": ["alice@example.com", "bob@example.com", "charlie@example.com", "david@example.com", "eve@example.com"],
                "satisfaction_rating": [9.0, 8.5, 7.0, 5.0, 9.5],
                "created_at": [now_iso] * 5
            })
        elif "order" in name_lower or "sale" in name_lower or "purchase" in name_lower:
            data_dict[name] = pd.DataFrame({
                "order_id": [101, 102, 103, 104, 105],
                "customer_id": [1, 2, 3, 4, 5],
                "total_amount": [150.0, 250.0, 80.0, 450.0, 120.0],
                "cost": [80.0, 130.0, 45.0, 260.0, 70.0],
                "created_at": [now_iso] * 5
            })
        elif "bill" in name_lower or "invoice" in name_lower:
            data_dict[name] = pd.DataFrame({
                "billing_id": [201, 202, 203, 204, 205],
                "customer_id": [1, 2, 3, 4, 5],
                "amount": [150.0, 250.0, 80.0, 450.0, 120.0],
                "payment_status": ["PAID", "PAID", "UNPAID", "PAID", "PAID"],
                "created_at": [now_iso] * 5
            })
        else:
            # Generic fallback table
            data_dict[name] = pd.DataFrame({
                "id": [1, 2, 3, 4, 5],
                "value": [10.0, 20.0, 30.0, 40.0, 50.0],
                "created_at": [now_iso] * 5
            })
            
    return data_dict
