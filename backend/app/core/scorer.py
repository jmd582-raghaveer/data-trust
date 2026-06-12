from typing import List, Tuple, Optional
from app.models import DeductionDetail
from app.core.recommendation import generate_recommendation, generate_action_prompt

class ScoreExplanation:
    def __init__(self, base_score: float = 100.0):
        self.base_score = base_score
        self.deductions: List[DeductionDetail] = []

    def deduct(
        self, 
        category: str, 
        penalty: float, 
        description: str, 
        severity: str = "MEDIUM", 
        impacted_fields: List[str] = None,
        recommendation: Optional[str] = None,
        alternatives: List[str] = None,
        confidence: float = 0.0,
        recommendation_type: str = "INGESTION_REQUIRED",
        suggestion: Optional[str] = None
    ):
        if penalty > 0:
            # Avoid duplicate category additions if possible, or combine
            self.deductions.append(DeductionDetail(
                category=category,
                penalty=round(penalty, 2),
                description=description,
                severity=severity,
                impacted_fields=impacted_fields or [],
                recommendation=recommendation,
                alternatives=alternatives or [],
                confidence=confidence,
                recommendation_type=recommendation_type,
                suggestion=suggestion
            ))

    def get_final_score(self) -> float:
        score = self.base_score - sum(d.penalty for d in self.deductions)
        return round(max(0.0, min(100.0, score)), 2)

def calculate_readiness(
    schema_coverage: float,
    completeness: float,
    validity: float,
    uniqueness: float,
    freshness: float,
    required_fields: List[str],
    discovered_fields: List[str]
) -> Tuple[float, str, List[DeductionDetail]]:
    """
    Applies the weighted readiness scoring formula:
      Score = (40% * Schema Coverage) + (40% * Data Quality) + (20% * Freshness)
    
    Data Quality is the average of completeness, validity, and uniqueness.
    Returns Score, Status, and lists of detailed explainable Deductions.
    """
    # 1. Schema Coverage (0 to 100)
    if not required_fields:
        schema_coverage_calc = 100.0
    else:
        matched_fields = set(required_fields).intersection(set(discovered_fields))
        schema_coverage_calc = (len(matched_fields) / len(required_fields)) * 100.0
        
    if schema_coverage is not None:
        schema_coverage_calc = schema_coverage

    # 2. Data Quality (0 to 100), adjusted by schema coverage
    raw_data_quality = (completeness + validity + uniqueness) / 3.0
    data_quality = raw_data_quality * (schema_coverage_calc / 100.0)

    # 3. Base raw calculations
    raw_score = (0.40 * schema_coverage_calc) + (0.40 * data_quality) + (0.20 * freshness)
    raw_score = round(raw_score, 2)

    # 4. Status determination & score capping rules
    status = "Ready"
    cap_penalty = 0.0
    cap_reason = ""
    cap_category = ""

    if schema_coverage_calc < 100.0:
        status = "Blocked"
        if raw_score > 69.0:
            cap_penalty = raw_score - 69.0
            cap_reason = f"Verification blocked due to missing columns (Capped from {raw_score}% to 69%)"
            cap_category = "MISSING_SCHEMA"
            score = 69.0
        else:
            score = raw_score
    elif raw_score >= 90.0:
        # Downgrade to Review if quality or freshness is below baseline thresholds
        if completeness < 90.0 or validity < 90.0 or uniqueness < 90.0 or freshness < 80.0:
            status = "Review"
            if raw_score > 89.0:
                cap_penalty = raw_score - 89.0
                cap_reason = f"Readiness downgraded to Review due to health/freshness breach (Capped from {raw_score}% to 89%)"
                cap_category = "DATA_QUALITY" if (completeness < 90.0 or validity < 90.0 or uniqueness < 90.0) else "STALE_DATA"
                score = 89.0
            else:
                score = raw_score
        else:
            status = "Ready"
            score = raw_score
    elif raw_score >= 70.0:
        status = "Review"
        if completeness < 50.0 or validity < 50.0:
            status = "Blocked"
            if raw_score > 69.0:
                cap_penalty = raw_score - 69.0
                cap_reason = f"Verification blocked due to critical health breach (Capped from {raw_score}% to 69%)"
                cap_category = "DATA_QUALITY"
                score = 69.0
            else:
                score = raw_score
        else:
            score = raw_score
    else:
        status = "Blocked"
        score = raw_score

    # 5. Assemble centralized explainable deductions ledger
    explanation = ScoreExplanation()
    
    # A. Schema Coverage Deduction (Max 40.0 pts)
    schema_deficit = 40.0 - (0.40 * schema_coverage_calc)
    if schema_coverage_calc < 100.0:
        missing_fields = [f for f in required_fields if f not in discovered_fields]
        total_schema_penalty = schema_deficit + (cap_penalty if cap_category == "MISSING_SCHEMA" else 0.0)
        if missing_fields:
            first_missing = missing_fields[0]
            suggestion, alts, conf, rec_type = generate_recommendation(first_missing, discovered_fields)
            rec_prompt = generate_action_prompt(first_missing, suggestion, rec_type)
        else:
            suggestion = None
            rec_prompt = None
            alts = []
            conf = 0.0
            rec_type = "INGESTION_REQUIRED"

        explanation.deduct(
            category="MISSING_SCHEMA",
            penalty=total_schema_penalty,
            description="Missing required columns from dataset" if not cap_reason else cap_reason,
            severity="HIGH",
            impacted_fields=missing_fields,
            recommendation=rec_prompt,
            alternatives=alts,
            confidence=conf,
            recommendation_type=rec_type,
            suggestion=suggestion
        )

    # B. Data Quality Deduction (Max 40.0 pts)
    quality_deficit = 40.0 - (0.40 * data_quality)
    if quality_deficit > 0.0 or (cap_penalty > 0.0 and cap_category == "DATA_QUALITY"):
        total_quality_penalty = quality_deficit + (cap_penalty if cap_category == "DATA_QUALITY" else 0.0)
        discovered_required = [f for f in required_fields if f in discovered_fields]
        explanation.deduct(
            category="DATA_QUALITY",
            penalty=total_quality_penalty,
            description="Dataset completeness, format validity, or key uniqueness checks failed" if not cap_reason else cap_reason,
            severity="HIGH" if status == "Blocked" else "MEDIUM",
            impacted_fields=discovered_required,
            recommendation="Validate data completeness, formatting, and key uniqueness constraints upstream and ingest clean records.",
            alternatives=[],
            confidence=0.0,
            recommendation_type="INGESTION_REQUIRED"
        )

    # C. Freshness Deduction (Max 20.0 pts)
    freshness_deficit = 20.0 - (0.20 * freshness)
    if freshness_deficit > 0.0 or (cap_penalty > 0.0 and cap_category == "STALE_DATA"):
        total_freshness_penalty = freshness_deficit + (cap_penalty if cap_category == "STALE_DATA" else 0.0)
        explanation.deduct(
            category="STALE_DATA",
            penalty=total_freshness_penalty,
            description="Stale data: dataset update latency exceeds freshness threshold" if not cap_reason else cap_reason,
            severity="MEDIUM" if freshness < 80.0 else "LOW",
            recommendation="Trigger dataset update pipeline execution or ingest new database snapshot to refresh data latency.",
            alternatives=[],
            confidence=0.0,
            recommendation_type="INGESTION_REQUIRED"
        )

    # Reconcile rounding to match scores precisely
    final_score = explanation.get_final_score()
    if abs(final_score - score) > 0.01 and explanation.deductions:
        explanation.deductions[0].penalty = round(explanation.deductions[0].penalty + (score - final_score), 2)
        final_score = explanation.get_final_score()

    return final_score, status, explanation.deductions
