import difflib
from typing import List, Dict, Tuple, Optional

# Static Synonym Dictionary
SYNONYM_MAP = {
    "cost": ["product_cost", "cost_price", "purchase_price", "unit_cost"],
    "customer_feedback": ["feedback_text", "comments", "customer_comments", "survey_response", "reviews"],
    "satisfaction_rating": ["rating", "score", "satisfaction_score", "csat", "customer_rating"],
    "total_amount": ["amount", "total", "sales_total", "price"],
    "created_at": ["date", "timestamp", "datetime", "created_time", "order_date"],
}

def synonym_match(missing_col: str, available_cols: List[str]) -> Optional[str]:
    """Finds the first synonym match from the available columns."""
    missing_lower = missing_col.lower()
    syns = SYNONYM_MAP.get(missing_lower, [])
    for col in available_cols:
        col_lower = col.lower()
        if col_lower in syns:
            return col
    return None

def similarity_match(missing_col: str, available_cols: List[str], cutoff: float = 0.6) -> Optional[Tuple[str, float]]:
    """Calculates Levenshtein-approximate match using difflib."""
    missing_lower = missing_col.lower()
    available_lower = [c.lower() for c in available_cols]
    
    matches = difflib.get_close_matches(missing_lower, available_lower, n=1, cutoff=cutoff)
    if matches:
        match_lower = matches[0]
        # Reconstruct original casing
        matched_col = available_cols[available_lower.index(match_lower)]
        # Compute exact ratio
        ratio = difflib.SequenceMatcher(None, missing_lower, match_lower).ratio()
        return matched_col, ratio
    return None

def generate_recommendation(
    missing_col: str, 
    available_cols: List[str]
) -> Tuple[Optional[str], List[str], float, str]:
    """
    Evaluates recommendation priorities:
    1. Exact Match
    2. Synonym Match
    3. Similarity Match
    4. Ingestion Required
    Returns: Suggestion, List of Alternatives, Confidence score, Recommendation Type
    """
    missing_lower = missing_col.lower()
    available_lower = [c.lower() for c in available_cols]
    
    # 1. Exact Match (case insensitive)
    if missing_lower in available_lower:
        idx = available_lower.index(missing_lower)
        matched_col = available_cols[idx]
        return matched_col, [matched_col], 1.0, "EXACT_MATCH"

    # 2. Synonym Match
    syn_col = synonym_match(missing_col, available_cols)
    if syn_col:
        # Collect other potential synonyms as alternatives
        syns = SYNONYM_MAP.get(missing_lower, [])
        alts = [c for c in available_cols if c.lower() in syns]
        return syn_col, alts, 0.90, "SYNONYM"

    # 3. Similarity Match
    sim_res = similarity_match(missing_col, available_cols)
    if sim_res:
        sim_col, ratio = sim_res
        # Collect any other close matches above a lower threshold as alternatives
        all_close = difflib.get_close_matches(missing_lower, available_lower, n=3, cutoff=0.5)
        alts = [available_cols[available_lower.index(c)] for c in all_close]
        return sim_col, alts, round(ratio, 2), "SIMILARITY"

    # 4. Ingestion Required
    return None, [], 0.0, "INGESTION_REQUIRED"

def generate_action_prompt(missing_col: str, suggestion: Optional[str], rec_type: str) -> str:
    """Generates user-friendly resolution descriptions."""
    if rec_type == "EXACT_MATCH":
        return f"Exact column '{missing_col}' is present but schema requires case mapping update."
    elif rec_type == "SYNONYM":
        return f"Use synonym column '{suggestion}' as a substitute for '{missing_col}'."
    elif rec_type == "SIMILARITY":
        return f"Use approximate match column '{suggestion}' as a substitute for '{missing_col}'."
    else:
        return f"Column '{missing_col}' is missing. Upload a dataset version containing this field."
