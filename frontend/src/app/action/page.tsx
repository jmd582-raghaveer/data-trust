"use client";

import { useState, useEffect, Fragment } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  Zap, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight, 
  Sparkles,
  Info,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  ArrowRight,
  Brain,
  RefreshCw,
  Check,
  Database,
  XCircle
} from "lucide-react";
import Link from "next/link";

export default function ActionCenterPage() {
  const { currentProjectId, refreshKey, triggerRefresh } = useProject();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [latestRun, setLatestRun] = useState<any | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Expanded issue row state
  const [expandedIssueKey, setExpandedIssueKey] = useState<string | null>(null);

  // Interaction States
  const [applyingIssueKey, setApplyingIssueKey] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  const fetchActionData = async () => {
    if (!currentProjectId) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/runs`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load runs");
      }
      if (Array.isArray(data) && data.length > 0) {
        setLatestRun(data[0]);
      } else {
        setLatestRun(null);
      }
    } catch (err: any) {
      console.error("Failed to load Action Center data:", err);
      setError(err.message || "Could not retrieve action plan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActionData();
  }, [currentProjectId, refreshKey]);

  // Handle applying remap recommendations
  const handleApplyRemap = async (issue: any, kpiStatement: string, issueKey: string) => {
    if (!currentProjectId || !issue.suggestion) return;
    setApplyingIssueKey(issueKey);
    setError("");
    setSuccess("");

    try {
      // 1. Fetch KPI ID by matching statement
      const kpisRes = await fetch(`/api/projects/${currentProjectId}/kpis`);
      const kpis = await kpisRes.json();
      const matchingKpi = kpis.find((k: any) => k.statement === kpiStatement);

      if (!matchingKpi) {
        throw new Error("Could not find matching KPI database reference.");
      }

      // 2. Perform statement string replacement
      const oldField = issue.field;
      const newField = issue.suggestion;
      const regex = new RegExp(oldField, "gi");
      const updatedStatement = matchingKpi.statement.replace(regex, newField);

      // 3. Patch the KPI statement
      const patchRes = await fetch(`/api/projects/${currentProjectId}/kpis/${matchingKpi.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: updatedStatement })
      });

      if (!patchRes.ok) {
        throw new Error(await patchRes.text());
      }

      // 4. Trigger assessment run
      setSuccess(`Synonym mapped: updating '${oldField}' to '${newField}'...`);
      const runRes = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });

      if (!runRes.ok) {
        throw new Error("Statement updated, but failed to trigger run verification. Please assess manually.");
      }

      setSuccess("Override resolved successfully! Recalculating scores...");
      triggerRefresh();
      fetchActionData();
      setExpandedIssueKey(null);
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError("Failed to apply fix: " + err.message);
    } finally {
      setApplyingIssueKey(null);
    }
  };

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto font-sans text-slate-800">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the dropdown in the header to access the Action Center.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center text-slate-400 select-none font-sans">
        <div className="animate-pulse text-xs">Prioritizing data assurance actions...</div>
      </div>
    );
  }

  // Compile issues list and calculate impact score (number of KPIs affected)
  const prioritizedIssues: any[] = [];
  
  if (latestRun?.kpiResults) {
    const tempMap: Record<string, { 
      field: string; 
      type: string; 
      severity: string; 
      problem: string; 
      count: number; 
      kpis: Set<string>;
      recommendation: string | null;
      alternatives: string[];
      confidence: number;
      recommendationType: string;
      suggestion: string | null;
    }> = {};

    for (const kpiRes of latestRun.kpiResults) {
      const kpiName = kpiRes.kpi?.statement || "MAPPED_KPI";
      for (const issue of kpiRes.issues) {
        const key = `${issue.field}-${issue.type}-${issue.severity}-${issue.problem}`;
        if (!tempMap[key]) {
          // Parse alternatives list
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

          tempMap[key] = {
            field: issue.field,
            type: issue.type,
            severity: issue.severity,
            problem: issue.problem,
            count: issue.count,
            kpis: new Set([kpiName]),
            recommendation: issue.recommendation || null,
            alternatives: alternativesList,
            confidence: issue.confidence !== undefined && issue.confidence !== null ? issue.confidence : 0.0,
            recommendationType: issue.recommendationType || "INGESTION_REQUIRED",
            suggestion: issue.suggestion || (issue.recommendationType === "INGESTION_REQUIRED" ? null : (issue.recommendation?.match(/'([^']+)'/)?.[1] || null))
          };
        } else {
          tempMap[key].kpis.add(kpiName);
        }
      }
    }

    // Convert sets to arrays and sort by impact score (descending) and severity
    Object.entries(tempMap).forEach(([key, item]) => {
      prioritizedIssues.push({
        key,
        field: item.field,
        type: item.type,
        severity: item.severity,
        problem: item.problem,
        count: item.count,
        affectedKpis: Array.from(item.kpis),
        impactScore: item.kpis.size,
        recommendation: item.recommendation,
        alternatives: item.alternatives,
        confidence: item.confidence,
        recommendationType: item.recommendationType,
        suggestion: item.suggestion,
        // Mock issue status values for display
        status: "Open"
      });
    });

    prioritizedIssues.sort((a, b) => {
      if (b.impactScore !== a.impactScore) {
        return b.impactScore - a.impactScore;
      }
      const severityOrder: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
    });
  }

  // Calculate Summary metrics
  const totalCount = prioritizedIssues.length;
  const highCount = prioritizedIssues.filter(i => i.severity === "HIGH").length;
  const mediumCount = prioritizedIssues.filter(i => i.severity === "MEDIUM").length;
  const lowCount = prioritizedIssues.filter(i => i.severity === "LOW").length;

  // Filter issues
  const filteredIssues = prioritizedIssues.filter(issue => {
    const matchesSearch = 
      issue.field.toLowerCase().includes(searchQuery.toLowerCase()) || 
      issue.problem.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPriority = priorityFilter === "ALL" || issue.severity === priorityFilter;
    const matchesStatus = statusFilter === "ALL" || issue.status === statusFilter;
    return matchesSearch && matchesPriority && matchesStatus;
  });

  const getSeverityBadgeColor = (severity: string) => {
    switch (severity) {
      case "HIGH":
        return "text-rose-600 bg-rose-50 border-rose-100";
      case "MEDIUM":
        return "text-amber-600 bg-amber-50 border-amber-100";
      case "LOW":
        return "text-emerald-600 bg-emerald-50 border-emerald-100";
      default:
        return "text-slate-400 bg-slate-50 border-slate-100";
    }
  };

  const getStatusBadgeColor = (statusVal: string) => {
    switch (statusVal) {
      case "Open":
        return "text-emerald-600 bg-emerald-50 border-emerald-100";
      case "In Progress":
        return "text-blue-600 bg-blue-50 border-blue-100";
      case "Resolved":
        return "text-slate-500 bg-slate-50 border-slate-100";
      default:
        return "text-slate-400 bg-slate-50 border-slate-100";
    }
  };

  const getFormattedIssueName = (issue: any) => {
    // Formatting matching exact visual mockup requirements
    if (issue.type === "MISSING_SCHEMA") {
      return `Missing column: ${issue.field}`;
    }
    if (issue.type === "MISSING_VALUES") {
      return `High null values in ${issue.field}`;
    }
    if (issue.type === "STALE_DATA") {
      return `Stale data in ${issue.field.split(".")[0] || "source"} table`;
    }
    if (issue.type === "INVALID_FORMAT") {
      return `Duplicate values in ${issue.field}`;
    }
    return issue.problem;
  };

  const getFormattedRecommendation = (issue: any) => {
    if (issue.type === "MISSING_SCHEMA") {
      return issue.suggestion ? `Use ${issue.suggestion}` : "Schema ingestion required";
    }
    if (issue.type === "MISSING_VALUES") {
      return "Review & Cleanse";
    }
    if (issue.type === "STALE_DATA") {
      return "Update data source";
    }
    if (issue.type === "INVALID_FORMAT") {
      return "Remove duplicates";
    }
    return issue.recommendation || "Verify source table values";
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 p-1">
      
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-left">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Zap className="w-6 h-6 text-blue-600 fill-current" />
            ACTION CENTER
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Prioritized issues and recommended actions
          </p>
        </div>
        {latestRun && (
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono flex-shrink-0 self-start sm:self-auto">
            <Clock className="w-3.5 h-3.5 text-slate-350" />
            Diagnostics: {new Date(latestRun.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
        )}
      </div>

      {latestRun ? (
        <div className="space-y-6">
          
          {/* Summary counters section matching the mockup cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* High Priority Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-rose-600 font-sans">{highCount}</span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">High Priority</h3>
              </div>
              <p className="text-[10px] text-slate-450 mt-1 font-medium">Needs immediate attention</p>
            </div>

            {/* Medium Priority Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-amber-500 font-sans">{mediumCount}</span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Medium Priority</h3>
              </div>
              <p className="text-[10px] text-slate-450 mt-1 font-medium">Should be addressed</p>
            </div>

            {/* Low Priority Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-emerald-500 font-sans">{lowCount}</span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Low Priority</h3>
              </div>
              <p className="text-[10px] text-slate-450 mt-1 font-medium">Nice to improve</p>
            </div>

            {/* Total Issues Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-slate-900 font-sans">{totalCount}</span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Total Issues</h3>
              </div>
              <p className="text-[10px] text-slate-450 mt-1 font-medium">Across all KPIs</p>
            </div>

          </div>

          {/* Search & Filters row */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search issues by name or field..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 hover:border-slate-300 rounded-lg text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80 w-1/2 sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-slate-450" />
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="bg-transparent text-xs text-slate-650 focus:outline-none w-full font-semibold cursor-pointer"
                >
                  <option value="ALL">All Priority</option>
                  <option value="HIGH">High Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="LOW">Low Priority</option>
                </select>
              </div>

              <div className="flex items-center gap-1 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80 w-1/2 sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-slate-450" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-xs text-slate-650 focus:outline-none w-full font-semibold cursor-pointer"
                >
                  <option value="ALL">All Status</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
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

          {/* Issues table matching the visual mockup exactly */}
          <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden">
            {filteredIssues.length === 0 ? (
              <div className="p-16 text-center text-slate-400">
                <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-3" />
                <p className="text-sm font-semibold text-slate-700">No anomalies matching active criteria</p>
                <p className="text-xs text-slate-400 mt-1">Great! All database structures satisfy mapping rules.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-5 w-[10%]">Priority</th>
                      <th className="py-3 px-5 w-[30%]">Issue</th>
                      <th className="py-3 px-5 w-[20%]">KPI</th>
                      <th className="py-3 px-5 w-[12%]">Impact</th>
                      <th className="py-3 px-5 w-[18%]">Recommendation</th>
                      <th className="py-3 px-5 w-[10%] text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredIssues.map((item) => {
                      const isExpanded = expandedIssueKey === item.key;
                      const severityStyle = getSeverityBadgeColor(item.severity);
                      const statusStyle = getStatusBadgeColor(item.status);

                      return (
                        <Fragment key={item.key}>
                          <tr 
                            onClick={() => setExpandedIssueKey(isExpanded ? null : item.key)}
                            className="hover:bg-slate-50/30 transition-colors duration-150 cursor-pointer group"
                          >
                            {/* Priority Badge */}
                            <td className="py-3.5 px-5 align-middle">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-extrabold border ${severityStyle}`}>
                                {item.severity}
                              </span>
                            </td>

                            {/* Issue Details */}
                            <td className="py-3.5 px-5 align-middle text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                              {getFormattedIssueName(item)}
                            </td>

                            {/* Mapped KPI Statement */}
                            <td className="py-3.5 px-5 align-middle text-xs font-medium text-slate-650 truncate max-w-[200px]">
                              {item.affectedKpis[0]}
                              {item.affectedKpis.length > 1 && (
                                <span className="text-[10px] text-slate-400 ml-1 font-semibold">
                                  +{item.affectedKpis.length - 1} others
                                </span>
                              )}
                            </td>

                            {/* KPI Impact */}
                            <td className="py-3.5 px-5 align-middle text-xs font-semibold text-slate-600">
                              {item.type === "MISSING_SCHEMA" 
                                ? `Blocks ${item.affectedKpis.length} KPI${item.affectedKpis.length > 1 ? "s" : ""}`
                                : item.severity === "HIGH" ? "High" : item.severity === "MEDIUM" ? "Medium" : "Low"
                              }
                            </td>

                            {/* Recommendation Fix */}
                            <td className="py-3.5 px-5 align-middle text-xs font-semibold text-slate-600 italic">
                              {getFormattedRecommendation(item)}
                            </td>

                            {/* Status Pill */}
                            <td className="py-3.5 px-5 align-middle text-center">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold border ${statusStyle}`}>
                                {item.status}
                              </span>
                            </td>
                          </tr>

                          {/* Expandable Remediation Panel */}
                          {isExpanded && (
                            <tr key={`${item.key}-expanded`} className="bg-slate-50/20">
                              <td colSpan={6} className="p-0">
                                <div className="p-6 border-t border-slate-100 bg-slate-50/10 text-left space-y-4">
                                  <div className="flex flex-col md:flex-row gap-6">
                                    
                                    {/* Left Details */}
                                    <div className="flex-1 space-y-3.5 text-xs">
                                      <div>
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                          Problem description
                                        </span>
                                        <p className="text-slate-650 leading-relaxed font-semibold">
                                          {item.problem}
                                        </p>
                                      </div>

                                      <div>
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                                          Blocked KPIs Checklist ({item.affectedKpis.length})
                                        </span>
                                        <div className="flex flex-col gap-1.5">
                                          {item.affectedKpis.map((kpiText: string) => (
                                            <div key={kpiText} className="flex items-center gap-1.5 text-slate-700">
                                              <ChevronRight className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                              <span className="font-semibold text-slate-750 truncate max-w-xl">{kpiText}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Right AI Recommendation Card */}
                                    <div className="bg-slate-50 border border-slate-200/50 p-5 rounded-xl md:max-w-xs w-full flex-shrink-0 space-y-4">
                                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                        <Info className="w-3.5 h-3.5 text-blue-500" />
                                        Remediation Action Plan
                                      </h4>

                                      {item.type === "MISSING_SCHEMA" ? (
                                        <>
                                          <div className="space-y-1 text-xs">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">⚠ Missing Column</span>
                                            <span className="font-mono text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded text-[10.5px] font-bold block w-fit shadow-2xs">
                                              {item.field}
                                            </span>
                                          </div>

                                          <div className="space-y-1 text-xs">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Suggested Fix</span>
                                            <p className="text-slate-850 font-bold leading-normal text-[11px]">
                                              {item.recommendationType === "INGESTION_REQUIRED" 
                                                ? "Ingest mapping data source" 
                                                : `Use ${item.recommendation?.match(/'([^']+)'/)?.[1] || "alternative"} match`}
                                            </p>
                                            <p className="text-[10.5px] text-slate-500 leading-normal font-medium italic">
                                              {item.recommendation}
                                            </p>
                                          </div>

                                          {item.alternatives && item.alternatives.length > 0 && (
                                            <div className="space-y-1.5 text-xs">
                                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Alternatives</span>
                                              <div className="flex flex-wrap gap-1.5">
                                                {item.alternatives.map((alt: string) => (
                                                  <span 
                                                    key={alt} 
                                                    className="font-mono text-[9px] font-bold px-1.5 py-0.5 bg-white border border-slate-250 text-slate-650 rounded shadow-3xs"
                                                  >
                                                    {alt}
                                                  </span>
                                                ))}
                                              </div>
                                            </div>
                                          )}

                                          <div className="space-y-1 text-xs">
                                            <div className="flex items-center justify-between text-[9px] font-bold text-slate-450 uppercase tracking-wider">
                                              <span>Match Confidence</span>
                                              <span className={`font-bold ${item.confidence >= 0.8 ? "text-emerald-600" : item.confidence >= 0.5 ? "text-amber-600" : "text-slate-500"}`}>
                                                {Math.round(item.confidence * 100)}%
                                              </span>
                                            </div>
                                            <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                              <div 
                                                className={`h-full rounded-full transition-all duration-500 ${
                                                  item.confidence >= 0.8 
                                                    ? "bg-gradient-to-r from-emerald-500 to-teal-400" 
                                                    : item.confidence >= 0.5 
                                                    ? "bg-gradient-to-r from-amber-500 to-orange-400" 
                                                    : "bg-slate-350"
                                                }`}
                                                style={{ width: `${item.confidence * 100}%` }}
                                              />
                                            </div>
                                          </div>

                                          {item.suggestion && (
                                            <button
                                              onClick={() => handleApplyRemap(item, item.affectedKpis[0], item.key)}
                                              disabled={applyingIssueKey !== null}
                                              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5"
                                            >
                                              {applyingIssueKey === item.key ? (
                                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                              ) : (
                                                <Check className="w-3.5 h-3.5" />
                                              )}
                                              {applyingIssueKey === item.key ? "Applying..." : "Apply Synonym Mapping"}
                                            </button>
                                          )}
                                        </>
                                      ) : (
                                        <div className="space-y-2 text-xs">
                                          <p className="text-slate-650 leading-relaxed font-semibold">
                                            {item.recommendation || "Verify source table credentials or datatypes."}
                                          </p>
                                          {item.count > 0 && (
                                            <div className="text-[10px] font-mono text-slate-450 border-t border-slate-200/60 pt-2 font-semibold">
                                              Anomalous Row Count: {item.count.toLocaleString()}
                                            </div>
                                          )}
                                        </div>
                                      )}

                                    </div>

                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/60 border-dashed rounded-xl p-16 text-center text-slate-450 shadow-sm animate-pulse">
          <Zap className="w-12 h-12 mx-auto text-slate-350 mb-4 animate-bounce" />
          <h3 className="text-sm font-semibold text-slate-800">Action Plan Awaiting Assessment Run</h3>
          <p className="text-xs text-slate-450 mt-2 max-w-md mx-auto">
            You must run an initial data readiness assessment to calculate priority fix scores and recommendations. Trigger an assessment via the header button to proceed.
          </p>
        </div>
      )}
    </div>
  );
}
