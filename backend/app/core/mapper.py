from typing import List, Tuple
from app.models import KPIAnalyzeResponse

KPI_DICTIONARY = {
    "customer satisfaction": ("customer_satisfaction_score", ["satisfaction_rating", "customer_feedback"]),
    "gross margin": ("gross_margin", ["total_amount", "cost"]),
    "customer churn": ("monthly_customer_churn_rate", ["active_flag", "customer_id"]),
    "order fulfillment": ("average_order_fulfillment_time", ["created_at", "fulfilled_at"]),
    "recurring revenue": ("monthly_recurring_revenue_growth", ["monthly_recurring_revenue", "created_at"]),
    "nps score": ("nps_score", ["nps_score", "created_at"]),
    "total revenue": ("total_revenue", ["total_amount"]),
    "revenue": ("total_revenue", ["total_amount"])
}

def analyze_kpi(kpi_statement: str) -> KPIAnalyzeResponse:
    """
    Parses a KPI statement and extracts required fields using a static dictionary search.
    If no match is found, returns default empty fields.
    """
    kpi_lower = kpi_statement.lower()
    
    for phrase, (metric_name, fields) in KPI_DICTIONARY.items():
        if phrase in kpi_lower:
            return KPIAnalyzeResponse(
                metric=metric_name,
                required_fields=fields,
                confidence=0.95
            )
            
    # Default fallback when no pattern is matched
    return KPIAnalyzeResponse(
        metric="unknown_metric",
        required_fields=[],
        confidence=0.0
    )
