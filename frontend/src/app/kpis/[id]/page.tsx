"use client";

import { useState, useEffect, use } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  ArrowLeft, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Info, 
  Calendar, 
  Sparkles, 
  Database, 
  TrendingUp, 
  Clock, 
  ArrowRight, 
  ChevronRight, 
  RefreshCw, 
  Play, 
  Check,
  Brain,
  History,
  Layers,
  LayoutDashboard,
  Trash2,
  Plus,
  Save,
  FileText,
  ThumbsUp
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function KpiDetailPage({ params }: PageProps) {
  const router = useRouter();
  const { id: kpiId } = use(params);
  const { currentProjectId, refreshKey, triggerRefresh } = useProject();

  const [kpi, setKpi] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  // Assessment Trigger state
  const [assessing, setAssessing] = useState(false);

  // Recommendations Applying state
  const [applyingRecId, setApplyingRecId] = useState<string | null>(null);

  // Mapping Review / Override states
  const [isOverriding, setIsOverriding] = useState(false);
  const [overrideColumns, setOverrideColumns] = useState<any[]>([]);
  const [feedbackText, setFeedbackText] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const fetchKpiDetails = async () => {
    if (!currentProjectId || !kpiId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/kpis/${kpiId}`);
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const data = await res.json();
      setKpi(data);
      if (data.mapping?.mappedColumns) {
        setOverrideColumns(data.mapping.mappedColumns);
      } else {
        setOverrideColumns([]);
      }
    } catch (err: any) {
      console.error("Failed to load KPI details:", err);
      setError("Could not retrieve KPI assessment details: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKpiDetails();
  }, [currentProjectId, kpiId, refreshKey]);

  // Trigger Assessment
  const handleRunAssessment = async () => {
    if (!currentProjectId) return;
    setAssessing(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      setSuccess("Assessment completed successfully!");
      triggerRefresh();
      fetchKpiDetails();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError("Failed to run assessment: " + err.message);
    } finally {
      setAssessing(false);
    }
  };

  // Apply Schema Recommendation (Synonym mapping)
  const handleApplyRecommendation = async (issue: any) => {
    if (!currentProjectId || !kpi || !issue.suggestion) return;
    setApplyingRecId(issue.id);
    setError("");
    setSuccess("");

    try {
      // 1. Replace the missing field inside the statement with the suggested field name
      const oldField = issue.field;
      const newField = issue.suggestion;
      const regex = new RegExp(oldField, "gi");
      const updatedStatement = kpi.statement.replace(regex, newField);

      // 2. PATCH the KPI with the new statement
      const patchRes = await fetch(`/api/projects/${currentProjectId}/kpis/${kpiId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: updatedStatement })
      });

      if (!patchRes.ok) {
        throw new Error(await patchRes.text());
      }

      // 3. Trigger assessment run to confirm compliance mapping
      setSuccess("Recommendation applied. Re-assessing data readiness...");
      const runRes = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });

      if (!runRes.ok) {
        throw new Error("Statement updated, but failed to automatically run assessment. Please trigger manual assessment.");
      }

      setSuccess("Remapping resolved! Score has been updated.");
      triggerRefresh();
      fetchKpiDetails();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError("Failed to apply recommendation: " + err.message);
    } finally {
      setApplyingRecId(null);
    }
  };

  // Submit user feedback review (Approve / Override)
  const handleReviewMapping = async (accepted: boolean, overridden: boolean) => {
    if (!currentProjectId || !kpi) return;
    setReviewing(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/kpis/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statement: kpi.statement,
          accepted,
          overridden,
          mappedColumns: overridden ? overrideColumns : undefined,
          feedback: feedbackText || undefined
        })
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setSuccess(overridden ? "Custom mapping override saved! Running assessment..." : "Mapping approved! Running assessment...");
      setIsOverriding(false);
      setFeedbackText("");

      // Trigger automatic assessment run
      const runRes = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });

      if (!runRes.ok) {
        throw new Error("Review saved, but failed to automatically run assessment. Please trigger manual assessment.");
      }

      setSuccess("Mapping reviewed and score updated!");
      triggerRefresh();
      fetchKpiDetails();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError("Failed to submit review: " + err.message);
    } finally {
      setReviewing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center text-slate-400 font-sans">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
        <div className="text-xs font-semibold">Loading KPI Details...</div>
      </div>
    );
  }

  if (error && !kpi) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center max-w-md mx-auto font-sans">
        <AlertTriangle className="w-12 h-12 text-rose-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">Error Loading KPI</h2>
        <p className="text-sm text-slate-500 mt-2">{error}</p>
        <Link href="/kpis" className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold shadow-sm">
          Return to Registry
        </Link>
      </div>
    );
  }

  // Extract latest run results
  const sortedResults = [...(kpi?.kpiResults || [])].sort(
    (a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const latestResult = sortedResults[0];

  const score = latestResult ? latestResult.score : null;
  const status = latestResult ? latestResult.status : "Draft";
  
  // Breakdown scores from latest result's ReadinessRun
  const schemaCoverage = latestResult?.run?.schemaCoverage ?? (status === "Draft" ? 0 : 100);
  const dataQuality = latestResult?.run?.dataHealth ?? (status === "Draft" ? 0 : 100);
  const freshness = latestResult?.run?.freshness ?? (status === "Draft" ? 0 : 100);
  
  // Calculate KPI mapping index based on the issues
  const hasSchemaIssues = latestResult?.issues?.some((i: any) => i.type === "MISSING_SCHEMA");
  const mappingIndex = hasSchemaIssues ? 50 : 100;

  const getStatusColor = (val: string) => {
    switch (val) {
      case "Ready":
        return "text-emerald-700 bg-emerald-50 border-emerald-100 dot-emerald-500";
      case "Review":
        return "text-amber-700 bg-amber-50 border-amber-100 dot-amber-500";
      case "Blocked":
        return "text-rose-700 bg-rose-50 border-rose-100 dot-rose-500";
      default:
        return "text-slate-500 bg-slate-50 border-slate-100 dot-slate-400";
    }
  };

  const statusStyle = getStatusColor(status);

  // Circular progress ring
  const CircularGauge = ({ val }: { val: number }) => {
    const radius = 55;
    const stroke = 8;
    const normalizedRadius = radius - stroke;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (val / 100) * circumference;

    let strokeColor = "#CBD5E1"; // Slate-300
    if (status === "Ready") strokeColor = "#10B981"; // Emerald-500
    if (status === "Review") strokeColor = "#F59E0B"; // Amber-500
    if (status === "Blocked") strokeColor = "#EF4444"; // Rose-500

    return (
      <div className="relative flex items-center justify-center" style={{ width: radius * 2, height: radius * 2 }}>
        <svg height={radius * 2} width={radius * 2} className="transform -rotate-90">
          <circle
            stroke="#F1F5F9"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          <circle
            stroke={strokeColor}
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={circumference + ' ' + circumference}
            style={{ strokeDashoffset }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
        </svg>
        <div className="absolute text-center">
          <span className="text-2xl font-black text-slate-800 tracking-tight">{Math.round(val)}%</span>
          <div className="text-[8px] text-slate-450 uppercase font-bold tracking-wider">Readiness</div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 p-1">
      
      {/* Subpage Header Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/50 pb-5">
        <div className="space-y-2 text-left">
          <Link 
            href="/kpis" 
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to KPI Readiness
          </Link>
          
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight max-w-2xl leading-normal">
              {kpi.statement}
            </h1>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusStyle.split(" ")[1]} ${statusStyle.split(" ")[0]} ${statusStyle.split(" ")[2]}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.split(" ")[3].replace("dot-", "bg-")}`}></span>
              {status === "Review" ? "In Review" : status}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              {kpi.category || "General"}
            </span>
          </div>

          <div className="text-[11px] text-slate-450 flex items-center gap-4">
            <span className="font-mono">KPI ID: {kpi.id}</span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Created on {new Date(kpi.createdAt).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 self-start md:self-auto">
          <button
            onClick={handleRunAssessment}
            disabled={assessing || applyingRecId !== null}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            {assessing ? <RefreshCw className="w-4.5 h-4.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {assessing ? "Assessing..." : "Run Assessment"}
          </button>
        </div>
      </div>

      {/* Notices */}
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-100 text-[11px] text-rose-600 rounded-lg font-semibold flex items-start gap-2 text-left">
          <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-600 rounded-lg font-semibold flex items-start gap-2 text-left">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200/80 gap-6">
        {[
          { id: "overview", label: "Overview", icon: LayoutDashboard },
          { id: "issues", label: `Anomalies (${latestResult?.issues?.length || 0})`, icon: AlertTriangle },
          { id: "mappings", label: "Schema Mappings", icon: Layers },
          { id: "history", label: "Assessments History", icon: History },
          { id: "recommendations", label: "AI Recommendations", icon: Sparkles }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 py-3 px-1 text-xs font-bold transition-all border-b-2 -mb-[1px] cursor-pointer ${
                activeTab === tab.id
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="transition-all duration-200">
        
        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left Column (2/3 width) - Gauges & Breakdown & Key Issues */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Score card & progress breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Readiness Score gauge */}
                <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm flex flex-col items-center justify-center text-center space-y-3 md:col-span-1">
                  {score !== null ? (
                    <CircularGauge val={score} />
                  ) : (
                    <div className="text-slate-400 text-xs font-bold py-8">Not Assessed Yet</div>
                  )}

                  <div className="text-left w-full border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 space-y-1">
                    <div className="flex justify-between">
                      <span>Compliance Checklist</span>
                      <span className="font-bold text-slate-700">
                        {latestResult ? (latestResult.issues.length === 0 ? "5 / 5 Pass" : `${5 - Math.min(latestResult.issues.length, 5)} / 5 Pass`) : "0 / 5"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Target points status</span>
                      <span className={`font-bold ${status === "Ready" ? "text-emerald-600" : status === "Review" ? "text-amber-600" : "text-rose-600"}`}>
                        {status === "Ready" ? "Fulfilled" : "Attention Needed"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Score Breakdown progress bars */}
                <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 md:col-span-2 text-left">
                  <h3 className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Score Breakdown</h3>
                  
                  <div className="space-y-3">
                    {/* Schema Coverage */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-650">Schema Coverage</span>
                        <span className="font-bold text-slate-800">{schemaCoverage.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-blue-500 transition-all duration-300"
                          style={{ width: `${schemaCoverage}%` }}
                        />
                      </div>
                    </div>

                    {/* Data Quality */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-650">Data Quality Profile</span>
                        <span className="font-bold text-slate-800">{dataQuality.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                          style={{ width: `${dataQuality}%` }}
                        />
                      </div>
                    </div>

                    {/* Freshness */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-650">Data Freshness</span>
                        <span className="font-bold text-slate-800">{freshness.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${freshness}%` }}
                        />
                      </div>
                    </div>

                    {/* KPI Mapping Index */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-650">KPI Mapping Index</span>
                        <span className="font-bold text-slate-800">{mappingIndex}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-purple-500 transition-all duration-300"
                          style={{ width: `${mappingIndex}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Key Issues list for this KPI */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 text-left">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Key Anomalies & Findings
                </h3>

                {!latestResult || latestResult.issues.length === 0 ? (
                  <div className="p-8 border border-dashed border-slate-200 rounded-xl text-center text-slate-450">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-700">All assessments verified</p>
                    <p className="text-[10px] text-slate-400 mt-1">No database structure or value anomalies detected for this KPI statement.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {latestResult.issues.map((issue: any) => (
                      <div 
                        key={issue.id}
                        className="p-3.5 bg-slate-50/50 border border-slate-200/80 rounded-lg flex items-start justify-between text-xs"
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-800 font-bold bg-white border border-slate-200 px-1.5 py-0.5 rounded shadow-2xs">
                              {issue.field}
                            </span>
                            <span className="text-slate-350">•</span>
                            <span className="text-[10px] font-mono font-bold text-slate-450 bg-slate-100 px-1.5 rounded">
                              {issue.type}
                            </span>
                          </div>
                          <p className="text-slate-650 leading-relaxed font-semibold">{issue.problem}</p>
                        </div>

                        <div className="flex items-center gap-3 flex-shrink-0 pl-4">
                          {issue.count > 0 && (
                            <span className="text-[10px] font-mono text-slate-450 font-bold bg-white px-2 py-0.5 border border-slate-250 rounded">
                              {issue.count.toLocaleString()} rows
                            </span>
                          )}
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded border ${
                            issue.severity === "HIGH" 
                              ? "bg-rose-50 text-rose-600 border-rose-100" 
                              : issue.severity === "MEDIUM" 
                              ? "bg-amber-50 text-amber-600 border-amber-100" 
                              : "bg-blue-50 text-blue-600 border-blue-100"
                          }`}>
                            {issue.severity}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Right Column (1/3 width) - Remediation & Recommendations */}
            <div className="lg:col-span-1 space-y-6">
              
              {/* AI Recommendations action card */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm text-left space-y-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  Remediation Actions
                </h3>

                {latestResult?.issues?.some((i: any) => i.type === "MISSING_SCHEMA" && i.recommendationType !== "INGESTION_REQUIRED") ? (
                  // Display map recommendation
                  (() => {
                    const schemaIssue = latestResult.issues.find((i: any) => i.type === "MISSING_SCHEMA" && i.recommendationType !== "INGESTION_REQUIRED");
                    return (
                      <div className="space-y-4">
                        <div className="p-3.5 bg-blue-50/50 border border-blue-100 rounded-lg space-y-2">
                          <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">Suggested Remap</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-500 line-through text-[11px] font-bold">{schemaIssue.field}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
                            <span className="font-mono text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded text-[11px] font-bold shadow-2xs">
                              {schemaIssue.suggestion}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-normal italic pt-1">
                            {schemaIssue.recommendation}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-450 uppercase tracking-wider">
                            <span>Confidence</span>
                            <span className="text-emerald-600 font-bold">{(schemaIssue.confidence * 100).toFixed(0)}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                              style={{ width: `${schemaIssue.confidence * 100}%` }}
                            />
                          </div>
                        </div>

                        <button
                          onClick={() => handleApplyRecommendation(schemaIssue)}
                          disabled={applyingRecId !== null}
                          className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          {applyingRecId === schemaIssue.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          {applyingRecId === schemaIssue.id ? "Applying..." : "Apply Synonym Mapping"}
                        </button>
                      </div>
                    );
                  })()
                ) : latestResult?.issues?.some((i: any) => i.type === "MISSING_SCHEMA") ? (
                  // Fallback ingest schema issue
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                      Required schema fields were not found in connected database tables, and no synonym columns were matched.
                    </p>
                    <div className="p-3 bg-amber-50 border border-amber-100 text-amber-800 rounded-lg text-[11px] leading-relaxed">
                      Please register a new data source containing the missing schema structures or re-ingest your CSV files.
                    </div>
                  </div>
                ) : (
                  // Safe state
                  <div className="space-y-3">
                    <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-lg flex items-center gap-2.5 text-emerald-800 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      <span className="font-semibold">All fields successfully mapped! No re-linking recommendations necessary.</span>
                    </div>
                    <p className="text-[11px] text-slate-450 leading-relaxed">
                      All properties in this KPI statement map directly to active columns in your schemas. High data readiness is achieved.
                    </p>
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* ANOMALIES / ISSUES TAB */}
        {activeTab === "issues" && (
          <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm text-left space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Assessed Anomalies Ledger</h2>
              <p className="text-[11px] text-slate-450 mt-0.5">
                List of warnings and critical blockers discovered during the data profiling phase.
              </p>
            </div>

            {!latestResult || latestResult.issues.length === 0 ? (
              <div className="p-12 border border-dashed border-slate-200 rounded-xl text-center text-slate-400">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">Perfect Profile</p>
                <p className="text-[10px] text-slate-400 mt-1">No schema, completeness, format validity, or freshness issues detected.</p>
              </div>
            ) : (
              <div className="overflow-hidden border border-slate-200/50 rounded-lg">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-4 w-[25%]">Field Column</th>
                      <th className="py-2.5 px-4 w-[20%]">Anomaly Type</th>
                      <th className="py-2.5 px-4 w-[15%] text-center">Severity</th>
                      <th className="py-2.5 px-4 w-[15%] text-center">Row Count</th>
                      <th className="py-2.5 px-4 w-[25%]">Resolution Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {latestResult.issues.map((issue: any) => (
                      <tr key={issue.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-mono font-bold text-slate-700">{issue.field}</td>
                        <td className="py-3 px-4 font-semibold text-slate-650">{issue.type}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-extrabold border ${
                            issue.severity === "HIGH" 
                              ? "bg-rose-50 text-rose-600 border-rose-100" 
                              : issue.severity === "MEDIUM" 
                              ? "bg-amber-50 text-amber-600 border-amber-100" 
                              : "bg-blue-50 text-blue-600 border-blue-100"
                          }`}>
                            {issue.severity}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-medium">
                          {issue.count > 0 ? issue.count.toLocaleString() : "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-sans leading-relaxed text-[11px]">
                          {issue.recommendation || "Verify source table values."}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SCHEMA MAPPINGS TAB */}
        {activeTab === "mappings" && (
          <div className="space-y-6 text-left">
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Database Schema Relationship Mappings</h2>
                  <p className="text-[11px] text-slate-450 mt-0.5">
                    Displays alignment between parameters defined in the KPI natural statement and target database structures.
                  </p>
                </div>
                
                {kpi.mapping && (
                  <div className="flex items-center gap-2">
                    {kpi.mapping.isUserApproved && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-lg shadow-sm">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Mapping
                      </span>
                    )}
                    {kpi.mapping.isUserOverridden && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold rounded-lg shadow-sm">
                        <Brain className="w-3.5 h-3.5" />
                        Custom Override
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Active Mapping details */}
                <div className="lg:col-span-2 space-y-4">
                  {kpi.mapping ? (
                    <div className="space-y-4">
                      {/* Mapping Metadata Summary Card */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50/60 border border-slate-150 rounded-xl p-4">
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Resolver Engine</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                              kpi.mapping.mappingType === "AI" 
                                ? "bg-purple-50 text-purple-700 border-purple-100" 
                                : kpi.mapping.mappingType === "RULE"
                                ? "bg-blue-50 text-blue-700 border-blue-100"
                                : kpi.mapping.mappingType === "CACHE"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                : "bg-amber-50 text-amber-700 border-amber-105"
                            }`}>
                              {kpi.mapping.mappingType === "AI" && <Sparkles className="w-3 h-3 text-purple-500" />}
                              {kpi.mapping.mappingType}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Confidence Score</span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <div className="w-20 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  kpi.mapping.confidence >= 0.8 ? "bg-emerald-500" : kpi.mapping.confidence >= 0.6 ? "bg-amber-500" : "bg-rose-500"
                                }`}
                                style={{ width: `${kpi.mapping.confidence * 100}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-700">{(kpi.mapping.confidence * 100).toFixed(0)}%</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Sources Used</span>
                          <span className="text-xs font-bold text-slate-700 block mt-0.5">
                            {kpi.mapping.sourceCount} Source{kpi.mapping.sourceCount !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>

                      {/* Explainable AI Reasoning */}
                      {kpi.mapping.reasoning && (
                        <div className="bg-blue-50/20 border border-blue-100 rounded-xl p-4 text-xs text-slate-650 leading-relaxed font-semibold">
                          <h4 className="text-[10px] font-bold text-blue-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <Brain className="w-3.5 h-3.5 text-blue-600" />
                            AI Mapping Reasoning
                          </h4>
                          {kpi.mapping.reasoning}
                        </div>
                      )}

                      {/* Mapped Columns list */}
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mapped Database Fields</h4>
                        
                        <div className="border border-slate-150 rounded-xl overflow-hidden">
                          <table className="w-full text-xs text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-150 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                                <th className="py-2.5 px-4">Source Table</th>
                                <th className="py-2.5 px-4">Column Header</th>
                                <th className="py-2.5 px-4">Datatype</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-150">
                              {kpi.mapping.mappedColumns && (kpi.mapping.mappedColumns as any[]).map((col, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/40">
                                  <td className="py-3 px-4 font-bold text-slate-700 flex items-center gap-2">
                                    <Database className="w-3.5 h-3.5 text-blue-500" />
                                    {col.source}
                                  </td>
                                  <td className="py-3 px-4 font-mono font-bold text-slate-800">{col.column}</td>
                                  <td className="py-3 px-4">
                                    <span className="px-1.5 py-0.25 bg-slate-100 text-slate-550 border border-slate-200 rounded font-mono text-[10px] font-bold">
                                      {col.dataType || "String"}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Approval controls */}
                      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                        {!kpi.mapping.isUserApproved && (
                          <button
                            onClick={() => handleReviewMapping(true, false)}
                            disabled={reviewing}
                            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer disabled:opacity-50"
                          >
                            <ThumbsUp className="w-4 h-4" />
                            {reviewing ? "Approving..." : "Approve Mapping"}
                          </button>
                        )}
                        
                        <button
                          onClick={() => {
                            setIsOverriding(true);
                            setOverrideColumns(kpi.mapping?.mappedColumns || []);
                          }}
                          disabled={reviewing}
                          className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:border-slate-350 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer disabled:opacity-50"
                        >
                          <Layers className="w-4 h-4 text-blue-600" />
                          Override & Customize Mapping
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-12 border border-dashed border-slate-200 rounded-xl text-center text-slate-450 space-y-3">
                      <Layers className="w-10 h-10 text-slate-350 mx-auto" />
                      <h4 className="text-xs font-bold text-slate-700">No Resolved Mapping Cache</h4>
                      <p className="text-[10px] text-slate-400 max-w-xs mx-auto">
                        This KPI has no resolved mapping details cached in the database. Run a data readiness assessment to resolve and cache mapping relationships.
                      </p>
                      <button
                        onClick={handleRunAssessment}
                        disabled={assessing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Assess Now
                      </button>
                    </div>
                  )}
                </div>

                {/* Right: Heuristic Rules summary / extra context */}
                <div className="lg:col-span-1 bg-slate-50/60 border border-slate-200/50 rounded-xl p-5 space-y-4">
                  <h4 className="text-[10px] font-bold text-slate-450 uppercase tracking-wider flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-blue-500" />
                    How KPI Mapping Works
                  </h4>
                  <div className="text-[11px] text-slate-500 space-y-3 leading-relaxed font-semibold">
                    <p>
                      The platform utilizes a multi-tiered resolving pipeline to link KPI statements:
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 pl-1">
                      <li><span className="font-bold text-slate-700">Project Cache</span>: MD5 checks verify statements against historical approvals.</li>
                      <li><span className="font-bold text-slate-700">Regex Rules</span>: Dictionary matches resolve core metric intents.</li>
                      <li><span className="font-bold text-slate-700">AI Engine</span>: LLMs map complex semantic fields directly to database schemas.</li>
                      <li><span className="font-bold text-slate-700">Fallback Heuristic</span>: Partial token matches act as smart default targets.</li>
                    </ol>
                    <p className="border-t border-slate-200 pt-2.5 text-[10px] font-medium text-slate-400">
                      If the resolved fields contain data quality warnings or are missing from the schema, you can write overrides to link columns manually.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Overriding Panel Drawer */}
            {isOverriding && (
              <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm space-y-5 animation-slide-up">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-purple-600" />
                    Customize Column Overrides
                  </h2>
                  <p className="text-[11px] text-slate-450 mt-0.5">
                    Link natural language concepts manually to target columns discovered in your project schemas.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column: Form to manage linked columns */}
                  <div className="space-y-4">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Configure Overridden Targets</span>
                    
                    <div className="space-y-2.5">
                      {overrideColumns.map((col, idx) => (
                        <div key={idx} className="p-3 border border-slate-150 rounded-xl flex items-center justify-between text-xs bg-slate-50/50">
                          <div className="flex items-center gap-2">
                            <Database className="w-4 h-4 text-blue-500" />
                            <span className="font-bold text-slate-700">{col.source}.{col.column}</span>
                            <span className="text-[9px] font-mono text-slate-400 bg-slate-100 border border-slate-200 px-1 py-0.25 rounded font-bold uppercase">{col.dataType || "String"}</span>
                          </div>
                          
                          <button
                            onClick={() => {
                              setOverrideColumns(prev => prev.filter((_, i) => i !== idx));
                            }}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {overrideColumns.length === 0 && (
                        <div className="p-6 border border-dashed border-slate-200 rounded-xl text-center text-slate-450 text-[11px] font-medium">
                          No columns currently linked. Select columns below to add a link.
                        </div>
                      )}
                    </div>

                    {/* Selector to add new columns */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 space-y-3">
                      <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider block">Add Column Link</span>
                      
                      <div className="flex gap-2">
                        <select
                          id="column-selector"
                          className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium cursor-pointer"
                        >
                          <option value="">Select a column...</option>
                          {kpi.availableColumns?.map((col: any, idx: number) => (
                            <option key={idx} value={JSON.stringify(col)}>
                              {col.source}.{col.column} ({col.dataType})
                            </option>
                          ))}
                        </select>
                        
                        <button
                          onClick={() => {
                            const selector = document.getElementById("column-selector") as HTMLSelectElement;
                            if (selector && selector.value) {
                              const col = JSON.parse(selector.value);
                              if (!overrideColumns.some(c => c.source === col.source && c.column === col.column)) {
                                setOverrideColumns(prev => [...prev, col]);
                              }
                              selector.value = "";
                            }
                          }}
                          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 shadow-sm hover:shadow"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Link
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Feedback text and actions */}
                  <div className="space-y-4 text-left">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Review Comments & Submission</span>
                    
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider">
                        Review Notes / Explanation
                      </label>
                      <textarea
                        rows={4}
                        placeholder="Provide details why this column override is applied (e.g. 'Synonym mapping for invoice_value instead of total_amount')."
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        className="w-full bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 resize-none font-medium"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleReviewMapping(false, true)}
                        disabled={reviewing || overrideColumns.length === 0}
                        className="flex items-center justify-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-750 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        {reviewing ? "Saving Override..." : "Save Custom Mapping"}
                      </button>

                      <button
                        onClick={() => {
                          setIsOverriding(false);
                          setFeedbackText("");
                        }}
                        disabled={reviewing}
                        className="px-4 py-2 bg-white border border-slate-200 hover:border-slate-350 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold cursor-pointer transition-all duration-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm text-left space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Assessments Audit History</h2>
              <p className="text-[11px] text-slate-450 mt-0.5">
                Audit trail tracking readiness compliance progression scores and flags for each run.
              </p>
            </div>

            {kpi?.kpiResults?.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">No historical runs recorded.</div>
            ) : (
              <div className="overflow-hidden border border-slate-200/50 rounded-lg">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-4">Timestamp Date</th>
                      <th className="py-2.5 px-4 text-center">Score</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                      <th className="py-2.5 px-4 text-center">Anomalies Detected</th>
                      <th className="py-2.5 px-4">Run Reference ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedResults.map((res: any) => {
                      const color = getStatusColor(res.status);
                      return (
                        <tr key={res.id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-mono font-medium">{new Date(res.createdAt).toLocaleString()}</td>
                          <td className="py-3 px-4 text-center font-bold text-slate-800 font-mono">{res.score.toFixed(0)}%</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${color.split(" ")[1]} ${color.split(" ")[0]} ${color.split(" ")[2]}`}>
                              {res.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-bold font-mono text-slate-600">{res.issues?.length || 0}</td>
                          <td className="py-3 px-4 text-slate-450 font-mono text-[10px]">{res.runId}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* RECOMMENDATIONS TAB */}
        {activeTab === "recommendations" && (
          <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm text-left space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">AI Remap Recommendations Detail</h2>
              <p className="text-[11px] text-slate-450 mt-0.5">
                Displays the matched synonym re-link proposals, alternative database columns, and matching model confidence parameters.
              </p>
            </div>

            {!latestResult || latestResult.issues.length === 0 ? (
              <div className="p-12 border border-dashed border-slate-200 rounded-xl text-center text-slate-400">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">All Aligned</p>
                <p className="text-[10px] text-slate-400 mt-1">No missing fields mapped. All targets resolve correctly.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {latestResult.issues.map((issue: any) => {
                  let alternativesList: string[] = [];
                  if (Array.isArray(issue.alternatives)) {
                    alternativesList = issue.alternatives;
                  } else if (issue.alternatives && typeof issue.alternatives === "object") {
                    alternativesList = (issue.alternatives as any).alternatives || [];
                  } else if (typeof issue.alternatives === "string") {
                    try {
                      alternativesList = JSON.parse(issue.alternatives);
                    } catch {
                      alternativesList = [];
                    }
                  }

                  return (
                    <div 
                      key={issue.id}
                      className="p-5 bg-slate-50/30 border border-slate-200/80 rounded-xl grid grid-cols-1 md:grid-cols-3 gap-6"
                    >
                      <div className="md:col-span-2 space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-800 font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                            {issue.field}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-450 bg-slate-100 px-1.5 rounded">
                            {issue.type}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Diagnostic findings</span>
                          <p className="text-slate-650 leading-relaxed font-semibold">{issue.problem}</p>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">AI Suggested Fix</span>
                          <p className="text-slate-800 leading-relaxed font-bold font-sans">
                            {issue.recommendation || "Verify dataset schema configurations."}
                          </p>
                        </div>

                        {alternativesList.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Discovered alternatives columns</span>
                            <div className="flex flex-wrap gap-1.5">
                              {alternativesList.map((alt: string) => (
                                <span 
                                  key={alt}
                                  className="font-mono text-[10px] font-bold px-2 py-0.5 bg-white border border-slate-250 text-slate-600 rounded shadow-3xs"
                                >
                                  {alt}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="bg-white border border-slate-250/70 p-5 rounded-lg flex flex-col justify-between space-y-4 md:col-span-1 shadow-3xs">
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            <span>Confidence metrics</span>
                            <span className="text-emerald-600 font-bold">{Math.round((issue.confidence || 0) * 100)}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${(issue.confidence || 0) * 100}%` }}
                            />
                          </div>
                        </div>

                        {issue.type === "MISSING_SCHEMA" && issue.suggestion && (
                          <button
                            onClick={() => handleApplyRecommendation(issue)}
                            disabled={applyingRecId !== null}
                            className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            {applyingRecId === issue.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            {applyingRecId === issue.id ? "Applying..." : "Apply Suggestion"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
