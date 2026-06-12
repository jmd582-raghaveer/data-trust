# Product Blueprint: Data Readiness Platform

This blueprint outlines the vision, architecture, and core workflows of the **Data Readiness Platform**, combining **Schema Discovery**, **Natural-Language KPI Mapping**, and **Data Health Auditing** into a single cohesive product.

---

## 💎 The Core Value Proposition

Traditional tools operate in silos:
* **Data Quality (DQ) tools** report technical metrics (e.g., *"15% missing values in column X"*), but lack business context. Business leaders don't know if this actually hurts operations.
* **KPI dashboards** assume the data is correct if the schema matches, ignoring underlying quality issues.

### The Unified Differentiator
By merging these layers, the platform answers the ultimate trust question:
> **"Can I measure this KPI, and can I trust the measurement?"**
> * **Yes**, the schema supports it.
> * **However**, you only have **82% confidence** because `orders.total_amount` has 18% missing values.

---

## 🔄 The Recommended Workflow

```mermaid
graph TD
    A[1. Connect Source] --> B[2. Discover Schema]
    B --> C[3. Define KPIs]
    C --> D[4. Map Business Concepts to Fields]
    D --> E[5. Assess Data Health of Mapped Fields]
    E --> F[6. Calculate KPI Readiness Score]
    F --> G[7. Generate Action Plan]
    G --> H[8. Export Unified Report]
```

1. **Connect Source:** Connect databases, warehouses (Snowflake, Databricks), cloud storage (S3), or raw files (CSV).
2. **Discover Schema:** Automatically inspect tables, column names, data types, and primary keys.
3. **Define KPIs:** Business users input goals in plain language (e.g., *"Improve customer satisfaction score to 8 or higher"*).
4. **Map Business Concepts to Fields:** The mapping engine maps high-level concepts (e.g., *"customer satisfaction score"*) to discoverable schema fields (e.g., `customers.satisfaction_rating`).
5. **Assess Data Health of Mapped Fields:** Focus scanning resources strictly on the mapped fields, checking for data quality dimensions (Completeness, Validity, Uniqueness) and Freshness.
6. **Calculate KPI Readiness Score:** Combine schema coverage, data quality, and freshness metrics into a single weighted score.
7. **Generate Action Plan:** Rank issues based on their business impact and the count of KPIs affected.
8. **Export Unified Report:** Generate executive-ready dashboards showing readiness progress.

---

## 📐 KPI Readiness Score & Confidence Model

To make the readiness assessment clear and explainable, the platform computes a **KPI Readiness Score (0-100%)** based on three key dimensions:

### 1. The Scoring Formula

$$\text{KPI Readiness Score} = (40\% \times \text{Schema Coverage}) + (40\% \times \text{Data Quality}) + (20\% \times \text{Data Freshness})$$

* **Schema Coverage (40%):** Does the source database have the tables and fields required to compute the KPI?
  * *100%* = All fields mapped.
  * *50%* = Only 1 of 2 required fields mapped.
  * *0%* = No fields mapped.
* **Data Quality (40%):** Out of the mapped fields, what percentage of the records are valid, complete (non-null), and unique (where applicable)?
* **Data Freshness (20%):** When was the data last modified or appended?
  * *100%* = Data updated within the target interval (e.g., < 24 hours).
  * *Decays over time* = If a table hasn't been updated for 90 days, the freshness weight drops to 0%, capping the max readiness score at 80% even with perfect quality.

---

### 2. Confidence Level Verdicts

Rather than binary statuses, the score maps directly to actionable business readiness categories:

| Readiness Score | Status | Business Meaning |
| :--- | :--- | :--- |
| **90% – 100%** | 🟢 **Ready** | Fully measurable. The schema is complete, data quality is high, and data is fresh. |
| **70% – 89%** | 🟡 **Review** | Measurable, but contains warnings (e.g., stale data, or moderate rate of missing values/format anomalies). |
| **Below 70%** | 🔴 **Blocked** | Unmeasurable. Critical fields are completely missing, or data quality is too poor to draw conclusions. |

---

## 🎯 Smart Features & Prioritization

### KPI Impact Ranking
Action plans are ordered by **Business Impact**. If a single column is missing or broken, the system calculates how many KPIs are affected:

```text
Issue: Missing "customer_feedback" & "satisfaction_rating"
Impacts:
  - KPI: "Improve customer satisfaction score to 8 or higher"
  - KPI: "Increase Net Promoter Score (NPS)"
  - KPI: "Reduce monthly customer churn"
Business Impact Score: HIGH (3 KPIs blocked)
```

Instead of fixing random quality issues, engineers are presented with a checklist sorted by **business value returned**.

---

## 📁 Application Navigation Architecture

The interface navigation is optimized for executive comprehension and developer utility:

| Tab Name | Target Audience | Key Functionality & Value |
| :--- | :--- | :--- |
| 📊 **Dashboard** | Everyone | Executive-friendly summary of KPI readiness, overall data health score, and high-impact action items. |
| 🎯 **KPI Assessment** | Business Analysts / PMs | Natural-language KPI editor, concept mapper, and direct confidence score reviews. |
| 🏥 **Data Health** | Data Engineers / Analysts | Deep-dive dashboards into quality errors (Nulls, Duplicates, Formats) and Freshness/Staleness reports. |
| 🔍 **Data Preview** | Data Engineers | Interactive tabular data browser with color-coded highlighting of invalid rows. |
| 🔌 **Sources** | Data Engineers | Unified connector center for databases, cloud storage, streaming APIs, and flat files. |
