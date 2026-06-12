import os
import pytest
import pandas as pd
from datetime import datetime, timezone, timedelta
from app.core.readiness import evaluate_readiness

def create_mock_csv(tmp_path, filename: str, data: dict) -> str:
    file_path = tmp_path / filename
    df = pd.DataFrame(data)
    df.to_csv(file_path, index=False)
    return str(file_path)

def test_kpi_readiness_ready(tmp_path):
    """
    Scenario 1: Ready (Score = 100%)
    - Required fields exist.
    - 100% completeness, valid values, and fresh timestamps.
    """
    now = datetime.now(timezone.utc).isoformat()
    data = {
        "total_amount": [100.0, 150.0, 200.0, 250.0, 300.0],
        "cost": [60.0, 90.0, 120.0, 150.0, 180.0],
        "created_at": [now] * 5
    }
    csv_path = create_mock_csv(tmp_path, "orders_ready.csv", data)
    
    res = evaluate_readiness(
        kpi_statement="Maintain gross margin above 40%",
        source_type="csv",
        source_path=csv_path
    )
    
    assert res.status == "Ready"
    assert res.score == 100.0
    assert len(res.issues) == 0
    # Expected: no deductions for a healthy dataset
    assert len(res.deductions) == 0

def test_kpi_readiness_blocked(tmp_path):
    """
    Scenario 2: Blocked (Score < 70%)
    - Required field 'cost' is missing completely.
    """
    now = datetime.now(timezone.utc).isoformat()
    data = {
        "total_amount": [100.0, 150.0, 200.0, 250.0, 300.0],
        "created_at": [now] * 5
    }
    csv_path = create_mock_csv(tmp_path, "orders_blocked.csv", data)
    
    res = evaluate_readiness(
        kpi_statement="Maintain gross margin above 40%",
        source_type="csv",
        source_path=csv_path
    )
    
    assert res.status == "Blocked"
    assert res.score < 70.0
    # Should flag that 'cost' is missing
    assert any(issue.field == "cost" and "not found" in issue.problem for issue in res.issues)
    # Expected: missing schema deduction
    assert len(res.deductions) > 0
    assert any(d.category == "MISSING_SCHEMA" for d in res.deductions)

def test_kpi_readiness_review_nulls(tmp_path):
    """
    Scenario 3a: Review (70% <= Score < 89%) due to high null rates (~40% completeness).
    """
    now = datetime.now(timezone.utc).isoformat()
    data = {
        "total_amount": [100.0, 150.0, None, None, 300.0],  # 40% nulls
        "cost": [60.0, 90.0, 120.0, 150.0, 180.0],
        "created_at": [now] * 5
    }
    csv_path = create_mock_csv(tmp_path, "orders_review_nulls.csv", data)
    
    res = evaluate_readiness(
        kpi_statement="Maintain gross margin above 40%",
        source_type="csv",
        source_path=csv_path
    )
    
    assert res.status == "Review"
    assert 70.0 <= res.score < 90.0
    assert any("completeness" in issue.problem.lower() for issue in res.issues)
    # Expected: data quality deduction
    assert len(res.deductions) > 0
    assert any(d.category == "DATA_QUALITY" for d in res.deductions)

def test_kpi_readiness_review_stale(tmp_path):
    """
    Scenario 3b: Review (70% <= Score < 89%) due to stale data (>90 days old).
    """
    # 95 days ago
    stale_date = (datetime.now(timezone.utc) - timedelta(days=95)).isoformat()
    data = {
        "total_amount": [100.0, 150.0, 200.0, 250.0, 300.0],
        "cost": [60.0, 90.0, 120.0, 150.0, 180.0],
        "created_at": [stale_date] * 5
    }
    csv_path = create_mock_csv(tmp_path, "orders_stale.csv", data)
    
    res = evaluate_readiness(
        kpi_statement="Maintain gross margin above 40%",
        source_type="csv",
        source_path=csv_path
    )
    
    assert res.status == "Review"
    assert 70.0 <= res.score < 90.0
    assert any("stale" in issue.problem.lower() for issue in res.issues)
    # Expected: staleness data deduction
    assert len(res.deductions) > 0
    assert any(d.category == "STALE_DATA" for d in res.deductions)


def test_recommendation_scenarios(tmp_path):
    """
    Test 1: customer_feedback with available feedback_text, comments. Expect feedback_text (SYNONYM).
    Test 2: total_amount with available total_amt. Expect total_amt (SIMILARITY).
    Test 3: nps_score with available id, email, created_at. Expect INGESTION_REQUIRED.
    """
    now = datetime.now(timezone.utc).isoformat()
    
    # Test 1 Setup (customer_feedback required, available: feedback_text, comments)
    # The KPI "customer satisfaction" requires ["satisfaction_rating", "customer_feedback"]
    data1 = {
        "satisfaction_rating": [4.5, 3.8],
        "feedback_text": ["excellent", "satisfactory"],
        "comments": ["good comment", "average comment"],
        "created_at": [now] * 2
    }
    csv1 = create_mock_csv(tmp_path, "test_feedback.csv", data1)
    
    res1 = evaluate_readiness(
        kpi_statement="Improve customer satisfaction score",
        source_type="csv",
        source_path=csv1
    )
    issue_feedback = next((i for i in res1.issues if i.field == "customer_feedback"), None)
    assert issue_feedback is not None
    assert issue_feedback.recommendation_type == "SYNONYM"
    assert issue_feedback.suggestion == "feedback_text"
    assert "feedback_text" in issue_feedback.alternatives
    assert issue_feedback.confidence == 0.90
    
    # Test 2 Setup (total_amount required, available: total_amt)
    # The KPI "gross margin" requires ["total_amount", "cost"]
    data2 = {
        "total_amt": [100.0, 200.0],
        "cost": [60.0, 110.0],
        "created_at": [now] * 2
    }
    csv2 = create_mock_csv(tmp_path, "test_amount.csv", data2)
    
    res2 = evaluate_readiness(
        kpi_statement="Maintain gross margin above 40%",
        source_type="csv",
        source_path=csv2
    )
    issue_amount = next((i for i in res2.issues if i.field == "total_amount"), None)
    assert issue_amount is not None
    assert issue_amount.recommendation_type == "SIMILARITY"
    assert issue_amount.suggestion == "total_amt"
    assert "total_amt" in issue_amount.alternatives
    assert issue_amount.confidence > 0.60
    
    # Test 3 Setup (nps_score required, available: id, email, created_at)
    # The KPI "nps score" requires ["nps_score", "created_at"]
    data3 = {
        "id": [1, 2],
        "email": ["user1@test.com", "user2@test.com"],
        "created_at": [now] * 2
    }
    csv3 = create_mock_csv(tmp_path, "test_nps.csv", data3)
    
    res3 = evaluate_readiness(
        kpi_statement="Evaluate nps score trends",
        source_type="csv",
        source_path=csv3
    )
    issue_nps = next((i for i in res3.issues if i.field == "nps_score"), None)
    assert issue_nps is not None
    assert issue_nps.recommendation_type == "INGESTION_REQUIRED"
    assert issue_nps.suggestion is None
    assert len(issue_nps.alternatives) == 0
    assert issue_nps.confidence == 0.0


def test_kpi_readiness_multi_source(tmp_path):
    """
    Test 4: Verify Multi-Source joining pipeline (CRM + orders.csv).
    - Left Table: crm_users (id, name, satisfaction_rating).
    - Right Table: orders (order_id, customer_id, customer_feedback, total_amount, cost, created_at).
    - Join: crm_users.id = orders.customer_id.
    - KPI statement maps to customer_feedback, satisfaction_rating (spans both tables).
    """
    now = datetime.now(timezone.utc).isoformat()
    
    crm_data = {
        "id": [1, 2, 3],
        "name": ["Alice", "Bob", "Charlie"],
        "satisfaction_rating": [9.0, 8.5, 9.5]
    }
    orders_data = {
        "order_id": [101, 102, 103],
        "customer_id": [1, 2, 3],
        "customer_feedback": ["good", "ok", "excellent"],
        "total_amount": [100.0, 150.0, 200.0],
        "cost": [60.0, 90.0, 120.0],
        "created_at": [now] * 3
    }
    
    crm_path = create_mock_csv(tmp_path, "crm_users.csv", crm_data)
    orders_path = create_mock_csv(tmp_path, "orders.csv", orders_data)
    
    sources = [
        {"name": "crm_users", "type": "csv", "path": crm_path},
        {"name": "orders", "type": "csv", "path": orders_path}
    ]
    relationships = [
        {
            "left_table": "crm_users",
            "left_column": "id",
            "right_table": "orders",
            "right_column": "customer_id"
        }
    ]
    
    res = evaluate_readiness(
        kpi_statement="Improve customer satisfaction score",
        sources=sources,
        relationships=relationships
    )
    
    assert res.status == "Ready"
    assert res.score == 100.0
    assert len(res.issues) == 0
    assert len(res.deductions) == 0







