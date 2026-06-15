export type ProjectHealth = "NOT_STARTED" | "HEALTHY" | "WARNING" | "CRITICAL";

export interface TemplateKPIConfig {
  statement: string;
  category: string;
}

export interface TemplateConfig {
  label: string;
  iconName: string; // "shopping-cart" | "bank" | "chart-bar" | "folder"
  sampleFile: string;
  expectedSourcesCount: number;
  expectedKPIsCount: number;
  kpis: TemplateKPIConfig[];
}

export const PROJECT_TEMPLATES: Record<string, TemplateConfig> = {
  ECOMMERCE: {
    label: "Ecommerce Audit",
    iconName: "shopping-cart",
    sampleFile: "ecommerce_readiness_audit_large.csv",
    expectedSourcesCount: 1,
    expectedKPIsCount: 5,
    kpis: [
      { statement: "Total Revenue", category: "Financial" },
      { statement: "Average Order Value", category: "Financial" },
      { statement: "Customer Satisfaction", category: "Customer Experience" },
      { statement: "Return Rate", category: "Operations" },
      { statement: "Customer Churn", category: "Customer Experience" }
    ]
  },
  FINANCE: {
    label: "Finance Readiness",
    iconName: "bank",
    sampleFile: "finance_readiness_sample.csv",
    expectedSourcesCount: 1,
    expectedKPIsCount: 4,
    kpis: [
      { statement: "Gross Margin", category: "Financial" },
      { statement: "Revenue Growth", category: "Financial" },
      { statement: "Operating Expense Ratio", category: "Financial" },
      { statement: "Cash Flow Coverage", category: "Financial" }
    ]
  },
  CUSTOMER_ANALYTICS: {
    label: "Customer Analytics",
    iconName: "chart-bar",
    sampleFile: "customer_analytics_sample.csv",
    expectedSourcesCount: 1,
    expectedKPIsCount: 5,
    kpis: [
      { statement: "Customer Retention", category: "Customer Experience" },
      { statement: "Customer Lifetime Value", category: "Customer Experience" },
      { statement: "Churn Rate", category: "Customer Experience" },
      { statement: "CSAT", category: "Customer Experience" },
      { statement: "NPS", category: "Customer Experience" }
    ]
  },
  BLANK: {
    label: "Blank Project",
    iconName: "folder",
    sampleFile: "",
    expectedSourcesCount: 0,
    expectedKPIsCount: 0,
    kpis: []
  }
};
