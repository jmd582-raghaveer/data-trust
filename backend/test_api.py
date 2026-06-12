import urllib.request
import json
import os

BASE_URL = "http://127.0.0.1:8000"
TEST_CSV = os.path.abspath("test_data.csv")

def make_post(endpoint: str, payload: dict):
    url = f"{BASE_URL}{endpoint}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(req) as response:
            res_data = response.read().decode("utf-8")
            print(f"--- SUCCESS: {endpoint} ---")
            print(json.dumps(json.loads(res_data), indent=2))
    except Exception as e:
        print(f"--- FAILED: {endpoint} ---")
        print(str(e))

if __name__ == "__main__":
    print(f"Using test CSV: {TEST_CSV}")
    
    # 1. Discover Schema
    make_post("/api/v1/schema/discover", {
        "source_type": "csv",
        "source_path": TEST_CSV
    })
    
    # 2. KPI Analyze
    make_post("/api/v1/kpi/analyze", {
        "kpi": "Maintain gross margin above 40%"
    })
    
    # 3. Health Profile
    make_post("/api/v1/health/profile", {
        "source_type": "csv",
        "source_path": TEST_CSV,
        "fields": ["test_data.total_amount", "test_data.created_at"]
    })
    
    # 4. Readiness Calculate
    make_post("/api/v1/readiness/calculate", {
        "kpi": "Maintain gross margin above 40%",
        "source_type": "csv",
        "source_path": TEST_CSV
    })
