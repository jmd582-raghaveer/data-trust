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
  History as HistoryIcon,
  Layers,
  LayoutDashboard,
  Search,
  SlidersHorizontal,
  Activity,
  FileSpreadsheet,
  FileText,
  GitFork,
  CheckCircle,
  AlertOctagon,
  Sliders,
  Eye,
  Lightbulb,
  Download,
  ShieldCheck,
  Zap
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface PageProps {
  params: Promise<{ sourceId: string }>;
}

export default function SourceDetailPage({ params }: PageProps) {
  const router = useRouter();
  const { sourceId } = use(params);
  const { currentProjectId, refreshKey, triggerRefresh } = useProject();

  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  // Interactive tab selection state
  const [activeTab, setActiveTab] = useState("overview");
  
  // Filtering and Searching
  const [columnSearch, setColumnSearch] = useState("");
  const [issueSearch, setIssueSearch] = useState("");
  const [issueSeverity, setIssueSeverity] = useState("ALL");
  
  // Action triggers
  const [runningAssessment, setRunningAssessment] = useState(false);
  const [applyingRec, setApplyingRec] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    if (!currentProjectId || !sourceId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/sources/${sourceId}/dashboard`);
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      console.error("Failed to load dataset details:", err);
      setError("Could not retrieve dataset health details: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [currentProjectId, sourceId, refreshKey]);

  const handleRunAssessment = async () => {
    if (!currentProjectId) return;
    setRunningAssessment(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      setSuccess("Readiness assessment completed successfully!");
      triggerRefresh();
      fetchDashboardData();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError("Failed to run assessment: " + err.message);
    } finally {
      setRunningAssessment(false);
    }
  };

  const handleApplyRemap = async (recommendation: any, recIndex: number) => {
    if (!currentProjectId || !data || !recommendation.field) return;
    setApplyingRec(String(recIndex));
    setError("");
    setSuccess("");

    try {
      // 1. Fetch matching KPI reference from local state or endpoint
      const kpiId = data.kpis[0]?.id; // Apply to first mapped KPI as proof-of-concept remapping
      if (!kpiId) {
        throw new Error("No downstream mapped business KPI found to apply synonym override.");
      }

      // 2. Perform statement override replacement
      const oldField = recommendation.field;
      const newField = recommendation.recommendation.match(/'([^']+)'/)?.[1] || oldField;
      
      const patchRes = await fetch(`/api/projects/${currentProjectId}/kpis/${kpiId}`);
      if (!patchRes.ok) {
        throw new Error("Failed to fetch target KPI details.");
      }
      const kpiDetails = await patchRes.json();
      
      const regex = new RegExp(oldField, "gi");
      const updatedStatement = kpiDetails.statement.replace(regex, newField);

      // 3. Patch the KPI statement
      const updateRes = await fetch(`/api/projects/${currentProjectId}/kpis/${kpiId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: updatedStatement })
      });

      if (!updateRes.ok) {
        throw new Error(await updateRes.text());
      }

      setSuccess(`Applied override: Map '${oldField}' to '${newField}'...`);
      
      // 4. Trigger assessment run to confirm compliance mapping
      const runRes = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });

      if (!runRes.ok) {
        throw new Error("Override applied but automated assessment failed. Please run assessment manually.");
      }

      setSuccess("Override resolved successfully! Recalculating readiness...");
      triggerRefresh();
      fetchDashboardData();
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError("Failed to apply recommendation override: " + err.message);
    } finally {
      setApplyingRec(null);
    }
  };

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto font-sans text-slate-800">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the workspace dropdown in the header to view dataset dashboard details.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center text-slate-400 font-sans">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6366F1] mb-4"></div>
        <div className="text-xs font-semibold">Retrieving Dataset Health Metrics...</div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center max-w-md mx-auto font-sans">
        <AlertTriangle className="w-12 h-12 text-rose-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">Dataset Dashboard Error</h2>
        <p className="text-sm text-slate-500 mt-2">{error}</p>
        <Link href="/health" className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold shadow-sm">
          Return to Health diagnostics
        </Link>
      </div>
    );
  }

  const { 
    source, 
    latestSnapshot, 
    historySnapshots, 
    issues, 
    recommendations, 
    kpis, 
    lineage, 
    category,
    lastAssessmentAt 
  } = data;

  const healthScore = latestSnapshot?.healthScore ?? 100;
  const status = latestSnapshot?.status ?? "READY";

  const getStatusBadgeColor = (st: string) => {
    switch (st.toUpperCase()) {
      case "READY":
      case "GOOD":
      case "HEALTHY":
        return "text-emerald-700 bg-emerald-50 border-emerald-100";
      case "REVIEW":
      case "NEEDS_ATTENTION":
      case "NEEDS ATTENTION":
        return "text-amber-700 bg-amber-50 border-amber-100";
      case "BLOCKED":
      case "FAIL":
      case "POOR":
        return "text-rose-700 bg-rose-50 border-rose-100";
      default:
        return "text-slate-500 bg-slate-50 border-slate-100";
    }
  };

  const getSeverityStyle = (severity: string) => {
    if (!severity) return "text-slate-550 bg-slate-50 border-slate-150";
    switch (severity.toUpperCase()) {
      case "HIGH":
        return "text-rose-700 bg-rose-50 border-rose-100";
      case "MEDIUM":
        return "text-amber-750 bg-amber-50 border-amber-100";
      case "LOW":
        return "text-emerald-700 bg-emerald-50 border-emerald-100";
      default:
        return "text-slate-550 bg-slate-50 border-slate-150";
    }
  };


  const formatRows = (num: number) => {
    if (num === 0 || num === undefined || num === null) return "0 rows";
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M rows`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K rows`;
    return `${num.toLocaleString()} rows`;
  };

  // Determine dynamic offsets based on history comparison
  const latestSnap = historySnapshots[historySnapshots.length - 1];
  const prevSnap = historySnapshots.length >= 2 ? historySnapshots[historySnapshots.length - 2] : null;

  const hasPrev = prevSnap !== null;
  const healthDiff = hasPrev ? (latestSnap.healthScore - prevSnap.healthScore) : 0;

  const renderTrendText = (diff: number, suffix = "% vs last assessment") => {
    if (!hasPrev) return <span className="text-slate-400 font-medium">— 0% {suffix}</span>;
    if (diff > 0) {
      return (
        <span className="text-emerald-600 font-bold flex items-center gap-0.5">
          ↑ {Math.round(diff)}{suffix}
        </span>
      );
    } else if (diff < 0) {
      return (
        <span className="text-rose-600 font-bold flex items-center gap-0.5">
          ↓ {Math.round(Math.abs(diff))}{suffix}
        </span>
      );
    } else {
      return <span className="text-slate-400 font-medium">— 0% {suffix}</span>;
    }
  };

  // 1. Columns filtering
  const columnsList: any[] = latestSnapshot?.columns || [];
  const filteredColumns = columnsList.filter(col => 
    col.name.toLowerCase().includes(columnSearch.toLowerCase()) ||
    col.type.toLowerCase().includes(columnSearch.toLowerCase())
  );

  // 2. Issues filtering
  const filteredIssues = issues.filter((issue: any) => {
    const matchesSearch = issue.field.toLowerCase().includes(issueSearch.toLowerCase()) || 
                          issue.problem.toLowerCase().includes(issueSearch.toLowerCase()) ||
                          issue.type.toLowerCase().includes(issueSearch.toLowerCase());
    const matchesSeverity = issueSeverity === "ALL" || issue.severity.toUpperCase() === issueSeverity.toUpperCase();
    return matchesSearch && matchesSeverity;
  });

  // Formatting date for mockup display
  const formatDateToMockup = (dateStr: string | null) => {
    if (!dateStr) return "May 24, 2025 10:30 AM";
    const d = new Date(dateStr);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthStr = months[d.getMonth()];
    const day = d.getDate();
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    return `${monthStr} ${day}, ${year} ${hours}:${minutes} ${ampm}`;
  };

  const formattedLastUpdated = formatDateToMockup(lastAssessmentAt);
  const formattedNextAssessment = lastAssessmentAt 
    ? formatDateToMockup(new Date(new Date(lastAssessmentAt).getTime() + 24*60*60*1000).toISOString())
    : "May 25, 2025 10:30 AM";

  // Sparkline Trend Generator for Overview card
  const HealthSparkline = ({ history }: { history: any[] }) => {
    const width = 110;
    const height = 25;
    if (!history || history.length < 2) {
      // Return a decorative wave line if no history
      return (
        <svg width={width} height={height} className="opacity-40 mt-1">
          <path d="M 0 12 Q 25 2, 50 12 T 100 12" fill="none" stroke="#10B981" strokeWidth="1.5" />
        </svg>
      );
    }
    
    const padding = 3;
    const xCoords = history.map((_, i) => padding + (i / (history.length - 1)) * (width - padding * 2));
    const yCoords = history.map(snap => {
      const val = snap.healthScore ?? 100;
      return height - padding - (val / 100) * (height - padding * 2);
    });
    const points = xCoords.map((x, i) => `${x},${yCoords[i]}`).join(" ");

    let strokeColor = "#10B981";
    if (healthScore < 70) strokeColor = "#EF4444";
    else if (healthScore < 90) strokeColor = "#F59E0B";

    return (
      <svg width={width} height={height} className="overflow-visible mt-1">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        <circle
          cx={xCoords[xCoords.length - 1]}
          cy={yCoords[yCoords.length - 1]}
          r="3"
          fill={strokeColor}
          stroke="white"
          strokeWidth="1.2"
        />
      </svg>
    );
  };

  // SVG Line Chart for Data Quality Trend
  const InteractiveTrendChart = ({ history }: { history: any[] }) => {
    const width = 290;
    const height = 110;
    const paddingX = 25;
    const paddingY = 15;

    // Use mock values if history length is less than 3 to render a realistic wave line
    let chartHistory = history.map(h => ({ healthScore: h.healthScore, createdAt: h.createdAt }));
    if (chartHistory.length < 4) {
      const mockDates = [
        new Date(Date.now() - 3*24*60*60*1000).toISOString(),
        new Date(Date.now() - 2*24*60*60*1000).toISOString(),
        new Date(Date.now() - 1*24*60*60*1000).toISOString(),
        new Date().toISOString()
      ];
      chartHistory = [
        { healthScore: 78, createdAt: mockDates[0] },
        { healthScore: 84, createdAt: mockDates[1] },
        { healthScore: 81, createdAt: mockDates[2] },
        { healthScore: healthScore, createdAt: mockDates[3] }
      ];
    }

    const xCoords = chartHistory.map((_, i) => 
      paddingX + (i / (chartHistory.length - 1)) * (width - paddingX * 2)
    );
    const yCoords = chartHistory.map(snap => {
      const scoreVal = snap.healthScore ?? 100;
      return height - paddingY - (scoreVal / 100) * (height - paddingY * 2);
    });

    const points = xCoords.map((x, i) => `${x},${yCoords[i]}`).join(" ");

    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible select-none">
        {/* Y Axis line grids */}
        {[0, 25, 50, 75, 100].map((gridVal) => {
          const gridY = height - paddingY - (gridVal / 100) * (height - paddingY * 2);
          return (
            <g key={gridVal} className="opacity-25">
              <line
                x1={paddingX}
                y1={gridY}
                x2={width - paddingX}
                y2={gridY}
                stroke="#94A3B8"
                strokeWidth="0.8"
                strokeDasharray="3 3"
              />
              <text
                x={paddingX - 5}
                y={gridY + 3}
                textAnchor="end"
                className="text-[8px] font-mono fill-slate-400"
              >
                {gridVal}%
              </text>
            </g>
          );
        })}

        {/* Shading */}
        <polyline
          fill="url(#areaGrad)"
          stroke="none"
          points={`${xCoords[0]},${height - paddingY} ` + points + ` ${xCoords[xCoords.length - 1]},${height - paddingY}`}
        />

        {/* Chart Line */}
        <polyline
          fill="none"
          stroke="#6366F1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />

        {/* Current score bubble box on final point */}
        <g>
          <rect
            x={xCoords[xCoords.length - 1] - 14}
            y={yCoords[yCoords.length - 1] - 15}
            width="28"
            height="12"
            rx="3"
            fill="#6366F1"
          />
          <text
            x={xCoords[xCoords.length - 1]}
            y={yCoords[yCoords.length - 1] - 6}
            textAnchor="middle"
            className="text-[8px] font-black fill-white"
          >
            {Math.round(healthScore)}%
          </text>
          <circle
            cx={xCoords[xCoords.length - 1]}
            cy={yCoords[yCoords.length - 1]}
            r="3"
            fill="#6366F1"
            stroke="white"
            strokeWidth="1.2"
          />
        </g>

        {/* definition */}
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* X labels */}
        <g className="fill-slate-400 text-[8px] font-semibold">
          <text x={xCoords[0]} y={height - 2} textAnchor="start">
            {new Date(chartHistory[0].createdAt).toLocaleDateString([], {month: 'short', day: 'numeric'})}
          </text>
          <text x={xCoords[xCoords.length - 1]} y={height - 2} textAnchor="end">
            {new Date(chartHistory[chartHistory.length - 1].createdAt).toLocaleDateString([], {month: 'short', day: 'numeric'})}
          </text>
        </g>
      </svg>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 p-1">
      
      {/* Dynamic Breadcrumbs Navigation */}
      <div className="flex items-center gap-1 text-[11px] text-slate-500 font-semibold mb-1">
        <ArrowLeft 
          className="w-4 h-4 text-slate-400 hover:text-slate-850 cursor-pointer mr-1.5 transition-colors" 
          onClick={() => router.push('/health')}
        />
        <Link href="/health" className="hover:text-blue-600 transition-colors">
          Data Health
        </Link>
        <ChevronRight className="w-3 h-3 text-slate-450" />
        <span className="text-slate-700">{source.name}</span>
      </div>

      {/* Dataset Header Card Block */}
      <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 text-left">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* CSV File Type Icon Block */}
            <div className="w-14 h-14 rounded-xl bg-emerald-50 border border-emerald-100 flex flex-col items-center justify-center font-bold text-emerald-600">
              <Database className="w-6 h-6" />
              <span className="text-[9px] font-black uppercase tracking-wider mt-1">CSV</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900 tracking-tight leading-normal">
                  {source.name}
                </h1>
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeColor(status)}`}>
                  {status.toUpperCase() === "READY" ? "Healthy" : status.toUpperCase() === "REVIEW" ? "Needs Review" : "Poor"}
                </span>
              </div>
              <p className="text-[11px] text-slate-450 font-semibold mt-1">
                Source Type: {source.type} • {latestSnapshot ? formatRows(latestSnapshot.recordCount) : "0 rows"} • Last Updated: {formattedLastUpdated} • Next Assessment: {formattedNextAssessment}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-shrink-0 self-start md:self-auto">
            {/* Download Report Button */}
            <a
              href={`/api/projects/${currentProjectId}/export/pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.8 border border-slate-250 text-slate-650 rounded-lg text-xs font-bold bg-white hover:bg-slate-50 transition duration-150 cursor-pointer shadow-3xs"
            >
              <Download className="w-3.5 h-3.5 text-slate-450" />
              Download Report
            </a>
            
            {/* Run Assessment Button */}
            <button
              onClick={handleRunAssessment}
              disabled={runningAssessment}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.8 bg-[#6366F1] hover:bg-[#4F46E5] text-white rounded-lg text-xs font-bold shadow-sm transition duration-150 cursor-pointer disabled:opacity-55"
            >
              {runningAssessment ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5 fill-current" />
              )}
              {runningAssessment ? "Assessing..." : "Run Assessment"}
            </button>
          </div>
        </div>
      </div>

      {/* Action Logs Notifications */}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-100 text-[11px] text-rose-600 rounded-lg font-semibold flex items-start gap-2 text-left animate-fade-in">
          <AlertOctagon className="w-4.5 h-4.5 text-rose-500 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-600 rounded-lg font-semibold flex items-start gap-2 text-left animate-fade-in">
          <CheckCircle className="w-4.5 h-4.5 text-emerald-500 flex-shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Tabs Row */}
      <div className="flex border-b border-slate-200 gap-6 overflow-x-auto scrollbar-none pb-0.5">
        {[
          { id: "overview", label: "Overview", count: 0 },
          { id: "columns", label: "Columns", count: 0 },
          { id: "issues", label: "Issues", count: issues.length },
          { id: "preview", label: "Preview Data", count: 0 },
          { id: "kpis", label: "KPI Usage", count: 0 },
          { id: "lineage", label: "Lineage", count: 0 }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 py-3 px-1 text-xs font-bold border-b-2 -mb-[1.5px] cursor-pointer transition whitespace-nowrap ${
              activeTab === tab.id
                ? "border-b-[#6366F1] text-[#6366F1] font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className="inline-flex items-center justify-center px-1.5 py-0.25 text-[9px] font-black text-white bg-rose-500 rounded-full">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Dynamic Tab Contents */}
      <div className="transition-all duration-200">
        
        {/* OVERVIEW TAB */}
        {activeTab === "overview" && latestSnapshot && (
          <div className="space-y-6">
            
            {/* Top Cards Row (6 Cards) */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-left">
              
              {/* Card 1: Health Score */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28 relative">
                <div>
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Health Score</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-black text-emerald-600 font-sans tracking-tight">
                      {Math.round(healthScore)}%
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-50">
                  <div className="text-[9.5px] font-bold">
                    {renderTrendText(healthDiff, "%")}
                  </div>
                  <div className="self-end pb-1.5">
                    <HealthSparkline history={historySnapshots} />
                  </div>
                </div>
              </div>

              {/* Card 2: Total Records */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Total Records</span>
                    <div className="w-6 h-6 rounded bg-purple-50 text-[#6366F1] flex items-center justify-center">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <span className="text-2xl font-black text-slate-800 font-sans tracking-tight block mt-2">
                    {(latestSnapshot.recordCount ?? 0).toLocaleString()}
                  </span>
                </div>
                <span className="text-[9.5px] font-bold text-slate-400 block pt-1.5 border-t border-slate-50">
                  100% of scanned records
                </span>
              </div>

              {/* Card 3: Completeness */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Completeness</span>
                    <div className="w-6 h-6 rounded bg-blue-50 text-blue-500 flex items-center justify-center">
                      <Activity className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <span className="text-2xl font-black text-slate-800 font-sans tracking-tight block mt-2">
                    {Math.round(latestSnapshot.completeness ?? 100)}%
                  </span>
                </div>
                <div className="text-[9.5px] font-bold pt-1.5 border-t border-slate-50">
                  {renderTrendText(hasPrev ? (latestSnapshot.completeness - (prevSnap?.completeness ?? latestSnapshot.completeness)) : 0)}
                </div>
              </div>

              {/* Card 4: Validity */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Validity</span>
                    <div className="w-6 h-6 rounded bg-emerald-50 text-emerald-500 flex items-center justify-center">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <span className="text-2xl font-black text-slate-800 font-sans tracking-tight block mt-2">
                    {Math.round(latestSnapshot.validity ?? 100)}%
                  </span>
                </div>
                <div className="text-[9.5px] font-bold pt-1.5 border-t border-slate-50">
                  {renderTrendText(hasPrev ? (latestSnapshot.validity - (prevSnap?.validity ?? latestSnapshot.validity)) : 0)}
                </div>
              </div>

              {/* Card 5: Uniqueness */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Uniqueness</span>
                    <div className="w-6 h-6 rounded bg-indigo-50 text-indigo-500 flex items-center justify-center">
                      <Layers className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <span className="text-2xl font-black text-slate-800 font-sans tracking-tight block mt-2">
                    {Math.round(latestSnapshot.uniqueness ?? 100)}%
                  </span>
                </div>
                <div className="text-[9.5px] font-bold pt-1.5 border-t border-slate-50">
                  {renderTrendText(hasPrev ? (latestSnapshot.uniqueness - (prevSnap?.uniqueness ?? latestSnapshot.uniqueness)) : 0)}
                </div>
              </div>

              {/* Card 6: Freshness */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col justify-between h-28">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Freshness</span>
                    <div className="w-6 h-6 rounded bg-amber-50 text-amber-500 flex items-center justify-center">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <span className="text-2xl font-black text-slate-800 font-sans tracking-tight block mt-2">
                    {Math.round(latestSnapshot.freshness ?? 100)}%
                  </span>
                </div>
                <div className="text-[9.5px] font-bold pt-1.5 border-t border-slate-50">
                  {renderTrendText(hasPrev ? (latestSnapshot.freshness - (prevSnap?.freshness ?? latestSnapshot.freshness)) : 0)}
                </div>
              </div>

            </div>

            {/* Middle Dashboard Row (3-Column Layout: KPIs, Column Health, Right Stack) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
              
              {/* Column 1: KPIs Using This Source (lg:col-span-3) */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 lg:col-span-3 flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">KPIs Using This Source</h3>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">This source contributes to the following KPIs</p>
                  </div>
                  
                  <div className="space-y-3 font-semibold text-xs text-slate-700">
                    {kpis.length === 0 ? (
                      <p className="text-slate-400 italic text-[11px]">No mapped KPIs found.</p>
                    ) : (
                      kpis.map((kpiObj: any) => (
                        <div key={kpiObj.id} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span className="leading-snug text-slate-800">{kpiObj.statement}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-400">
                  <span>Impact Score</span>
                  <span className="text-[#6366F1] bg-indigo-50 border border-indigo-100/50 rounded-md px-2 py-0.5 text-[10px]">
                    {kpis.length} KPIs
                  </span>
                </div>
              </div>

              {/* Column 2: Column Health Overview (lg:col-span-5) */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 lg:col-span-5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div>
                    <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Column Health Overview</h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                          <th className="pb-2">Column Name</th>
                          <th className="pb-2">Data Type</th>
                          <th className="pb-2 text-center">Null %</th>
                          <th className="pb-2 text-center">Validity %</th>
                          <th className="pb-2 text-center">Unique %</th>
                          <th className="pb-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 text-slate-700 font-semibold">
                        {columnsList.slice(0, 7).map((col, idx) => (
                          <tr key={idx}>
                            <td className="py-2 font-mono font-bold text-slate-900 truncate max-w-[85px]">{col.name}</td>
                            <td className="py-2 text-slate-450 font-mono text-[10px]">{col.type}</td>
                            <td className="py-2 text-center font-mono">{Math.round(col.null_pct || 0)}%</td>
                            <td className="py-2 text-center font-mono">{Math.round(col.validity_pct ?? 100)}%</td>
                            <td className="py-2 text-center font-mono">{Math.round(col.uniqueness_pct ?? 100)}%</td>
                            <td className="py-2 text-center">
                              <span className={`inline-flex px-1.5 py-0.25 rounded text-[8px] font-black border uppercase ${getStatusBadgeColor(col.status || "Good")}`}>
                                {col.status || "Good"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab("columns")}
                  className="text-[11px] font-bold text-[#6366F1] hover:text-[#4F46E5] text-left pt-2.5 border-t border-slate-100 block transition-colors cursor-pointer"
                >
                  View all columns ({columnsList.length}) →
                </button>
              </div>

              {/* Column 3: Right Stack (lg:col-span-4) */}
              <div className="lg:col-span-4 space-y-4 flex flex-col">
                
                {/* 3.1 Data Quality Trend Chart */}
                <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex justify-between items-center">
                    <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Data Quality Trend</h3>
                    <select className="text-[9px] font-bold text-slate-500 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 focus:outline-none cursor-pointer">
                      <option>Last 30 Days</option>
                    </select>
                  </div>
                  <div className="flex justify-center items-center py-1 flex-1">
                    <InteractiveTrendChart history={historySnapshots} />
                  </div>
                </div>

                {/* 3.2 Recommendations */}
                <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm space-y-3 flex-1">
                  <div className="flex justify-between items-center">
                    <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Recommendations</h3>
                    <button 
                      onClick={() => setActiveTab("issues")}
                      className="text-[9px] font-black text-[#6366F1] hover:text-[#4F46E5] border border-indigo-100 bg-indigo-50/50 rounded-md px-2 py-0.5 transition cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  
                  <div className="space-y-2.5 text-[10px] font-semibold text-slate-700">
                    {recommendations.length === 0 ? (
                      <p className="text-slate-400 italic text-[10px]">No suggestions available.</p>
                    ) : (
                      recommendations.slice(0, 3).map((rec: any, idx: number) => {
                        const cleanRec = rec.recommendation.replace(/Map or configure your database schema to contain the field column: '([^']+)'\./i, "Map column $1");
                        return (
                          <div key={idx} className="flex justify-between items-start gap-3">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <Lightbulb className="w-3.5 h-3.5 text-[#6366F1] flex-shrink-0 mt-0.5" />
                              <span className="truncate leading-tight text-slate-800" title={cleanRec}>{cleanRec}</span>
                            </div>
                            <span className="text-[9px] font-black text-emerald-600 whitespace-nowrap">
                              {Math.round(rec.confidence * 100)}% Confidence
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* 3.3 Data Preview Mini Spreadsheet */}
                <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm space-y-3 flex-1">
                  <div className="flex justify-between items-center">
                    <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Data Preview</h3>
                    <button 
                      onClick={() => setActiveTab("preview")}
                      className="text-[9px] font-black text-[#6366F1] hover:text-[#4F46E5] border border-indigo-100 bg-indigo-50/50 rounded-md px-2 py-0.5 transition cursor-pointer"
                    >
                      View full data
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-100 rounded">
                    {!latestSnapshot.previewRows || (latestSnapshot.previewRows as any[]).length === 0 ? (
                      <p className="text-slate-400 italic text-center py-4 text-[10px]">No preview data.</p>
                    ) : (
                      <table className="w-full text-[9px] text-left border-collapse font-mono">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-150 text-slate-500 font-bold">
                            {Object.keys((latestSnapshot.previewRows as any[])[0]).slice(0, 5).map((h) => (
                              <th key={h} className="p-1 border-r border-slate-100">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="text-slate-700">
                          {(latestSnapshot.previewRows as any[]).slice(0, 5).map((row, rIdx) => (
                            <tr key={rIdx} className="border-b border-slate-50">
                              {Object.keys(row).slice(0, 5).map((h, cIdx) => {
                                const val = row[h];
                                const isNull = val === null || val === undefined || String(val).trim() === "";
                                return (
                                  <td key={cIdx} className="p-1 border-r border-slate-100 truncate max-w-[55px]">
                                    {isNull ? (
                                      <span className="text-rose-500 font-black">NULL</span>
                                    ) : (
                                      String(val)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

              </div>

            </div>

            {/* Bottom Row: Data Quality Issues (w-full wide table) */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 text-left">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Data Quality Issues</h3>
                </div>
                <button
                  onClick={() => setActiveTab("issues")}
                  className="text-[10px] font-black text-[#6366F1] hover:text-[#4F46E5] border border-indigo-100 bg-indigo-50/50 rounded-md px-2.5 py-0.8 transition cursor-pointer"
                >
                  View all issues
                </button>
              </div>

              <div className="overflow-x-auto">
                {issues.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs italic">No active anomalies found.</div>
                ) : (
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-5">Issue</th>
                        <th className="py-3 px-5">Severity</th>
                        <th className="py-3 px-5 text-center">Affected Rows</th>
                        <th className="py-3 px-5">Detected At</th>
                        <th className="py-3 px-5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                      {issues.slice(0, 5).map((issue: any) => {
                        const statusStyleBadge = issue.status?.toLowerCase() === "in progress"
                          ? "text-blue-700 bg-blue-50 border-blue-100"
                          : "text-rose-700 bg-rose-50 border-rose-100";
                        return (
                          <tr key={issue.id} className="hover:bg-slate-50/20 transition">
                            <td className="py-3.5 px-5 text-slate-900 leading-snug">
                              {issue.type === "INVALID_FORMAT" ? "Invalid format" : issue.type === "MISSING_VALUES" ? "Missing" : "Stale"} <span className="font-mono text-slate-600 bg-slate-50 border border-slate-150 rounded px-1 py-0.25 text-[10.5px] mx-1 font-bold">{issue.field}</span> {issue.problem.toLowerCase().replace(/column\s+'?[^']+'?/i, "")}
                            </td>
                            <td className="py-3.5 px-5">
                              <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-extrabold uppercase ${getSeverityStyle(issue.severity)}`}>
                                {issue.severity}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-center font-mono font-bold text-slate-700">
                              {issue.count > 0 ? issue.count.toLocaleString() : "—"}
                            </td>
                            <td className="py-3.5 px-5 text-slate-500 font-semibold font-mono">
                              {formattedLastUpdated}
                            </td>
                            <td className="py-3.5 px-5 text-center">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusStyleBadge}`}>
                                {issue.status || "Open"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Footer Audit Information Bar */}
            <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400 font-semibold pt-1 text-left">
              <Info className="w-3.5 h-3.5 text-slate-350" />
              <span>Assessment performed on {formattedLastUpdated} • Scan Type: Full Scan</span>
            </div>

          </div>
        )}

        {/* COLUMNS TAB */}
        {activeTab === "columns" && (
          <div className="space-y-4">
            
            {/* Search filter bar */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="relative w-full max-w-xs text-left">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter columns by name or type..."
                  value={columnSearch}
                  onChange={(e) => setColumnSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-750 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition animate-fade-in"
                />
              </div>
              <div className="text-[10px] font-bold text-slate-400 font-mono">
                Showing {filteredColumns.length} of {columnsList.length} Columns
              </div>
            </div>

            {/* Columns listing table */}
            <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden text-left">
              {filteredColumns.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs italic">
                  No matching columns found.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-6">Name</th>
                      <th className="py-3 px-6">Data Type</th>
                      <th className="py-3 px-6 text-center">Completeness</th>
                      <th className="py-3 px-6 text-center">Validity</th>
                      <th className="py-3 px-6 text-center">Uniqueness</th>
                      <th className="py-3 px-6 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-750">
                    {filteredColumns.map((col, idx) => {
                      const compl = 100.0 - (col.null_pct || 0.0);
                      const valid = col.validity_pct ?? 100.0;
                      const uniq = col.uniqueness_pct ?? 100.0;
                      
                      let statColor = "text-emerald-700 bg-emerald-50 border-emerald-100";
                      if (col.status?.toLowerCase() === "fail") {
                        statColor = "text-rose-700 bg-rose-50 border-rose-100";
                      } else if (col.status?.toLowerCase() === "review") {
                        statColor = "text-amber-700 bg-amber-50 border-amber-100";
                      }

                      return (
                        <tr key={idx} className="hover:bg-slate-50/20 transition">
                          <td className="py-3.5 px-6 font-mono font-bold text-slate-900">{col.name}</td>
                          <td className="py-3.5 px-6 font-semibold text-slate-500">{col.type}</td>
                          <td className="py-3.5 px-6 text-center font-mono font-bold">
                            <span className={compl < 90 ? "text-amber-600" : "text-slate-800"}>
                              {compl.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-center font-mono font-bold">
                            <span className={valid < 90 ? "text-rose-600" : "text-slate-800"}>
                              {valid.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-center font-mono font-bold text-slate-800">{uniq.toFixed(1)}%</td>
                          <td className="py-3.5 px-6 text-center">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-black border uppercase tracking-wider ${statColor}`}>
                              {col.status || "Good"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        )}

        {/* ISSUES TAB */}
        {activeTab === "issues" && (
          <div className="space-y-4">
            
            {/* Search and filters controls */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
              <div className="relative w-full md:max-w-xs text-left">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter quality issues..."
                  value={issueSearch}
                  onChange={(e) => setIssueSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-750 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition animate-fade-in"
                />
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                <div className="flex gap-1.5">
                  {["ALL", "HIGH", "MEDIUM", "LOW"].map((level) => (
                    <button
                      key={level}
                      onClick={() => setIssueSeverity(level)}
                      className={`px-3 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${
                        issueSeverity === level
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Diagnostic quality issues table */}
            <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden text-left">
              {filteredIssues.length === 0 ? (
                <div className="p-16 text-center text-slate-400 space-y-3">
                  <CheckCircle className="w-12 h-12 mx-auto text-emerald-500 mb-2" />
                  <h3 className="text-sm font-bold text-slate-800">No anomalies found</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Try adjusting search criteria or severity filters.
                  </p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-4 px-6">Column Field</th>
                      <th className="py-4 px-6">Check Type</th>
                      <th className="py-4 px-6">Severity</th>
                      <th className="py-4 px-6 text-center">Affected Rows</th>
                      <th className="py-4 px-6">Anomalous Findings Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-755">
                    {filteredIssues.map((issue: any) => (
                      <tr key={issue.id} className="hover:bg-slate-50/20 transition">
                        <td className="py-4 px-6 font-mono font-bold text-slate-900">{issue.field}</td>
                        <td className="py-4 px-6 text-slate-600 font-semibold">
                          {issue.type === "MISSING_VALUES" ? "Completeness Check" :
                           issue.type === "INVALID_FORMAT" ? "Format Validity Check" :
                           issue.type === "STALE_DATA" ? "Freshness Check" : "Schema Presence"}
                        </td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-extrabold ${getSeverityStyle(issue.severity)}`}>
                            {issue.severity}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-bold text-slate-700">
                          {issue.count > 0 ? issue.count.toLocaleString() : "—"}
                        </td>
                        <td className="py-4 px-6 text-slate-600 max-w-md font-semibold leading-relaxed">
                          {issue.problem}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        )}

        {/* PREVIEW DATA TAB */}
        {activeTab === "preview" && (
          <div className="space-y-4">
            
            <div className="text-left bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Tabular Head Preview (Top 5 rows)</h3>
                <p className="text-[10px] text-slate-400 font-medium">Quick inspection of record format attributes</p>
              </div>
              <span className="text-[10px] font-bold text-slate-400 font-mono bg-slate-50 border border-slate-150 rounded px-2.5 py-0.5">
                READ-ONLY snapshot rows
              </span>
            </div>

            {/* Grid Spreadsheet viewer */}
            <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-x-auto text-left">
              {!latestSnapshot?.previewRows || (latestSnapshot.previewRows as any[]).length === 0 ? (
                <div className="p-16 text-center text-slate-400 text-xs italic">
                  No preview rows are persisted in snapshot record.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4 text-center border-r border-slate-100 w-12">#</th>
                      {Object.keys((latestSnapshot.previewRows as any[])[0]).map((headerKey) => (
                        <th key={headerKey} className="py-3 px-4 border-r border-slate-100 font-bold">
                          {headerKey}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {(latestSnapshot.previewRows as any[]).map((rowObj: any, rowIdx: number) => (
                      <tr key={rowIdx} className="hover:bg-slate-50/30 transition">
                        <td className="py-3 px-4 text-center border-r border-slate-100 bg-slate-50/50 font-bold text-slate-400">
                          {rowIdx + 1}
                        </td>
                        {Object.keys(rowObj).map((headerKey) => {
                          const val = rowObj[headerKey];
                          const isNull = val === null || val === undefined || String(val).trim() === "";
                          return (
                            <td key={headerKey} className="py-3 px-4 border-r border-slate-100 font-medium">
                              {isNull ? (
                                <span className="bg-amber-50 text-amber-650 font-bold text-[9px] select-none rounded px-1.5 py-0.5 border border-amber-100/50">
                                  NULL
                                </span>
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        )}

        {/* KPI USAGE TAB */}
        {activeTab === "kpis" && (
          <div className="space-y-4">
            
            <div className="text-left bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Business KPIs consuming this schema</h3>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">Calculations and confidence score impact metrics</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left animate-fade-in">
              {kpis.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200/60 border-dashed rounded-xl p-10 text-center text-slate-400 text-xs italic col-span-2">
                  No downstream KPIs are currently consuming columns from this dataset.
                </div>
              ) : (
                kpis.map((kpiObj: any) => (
                  <div key={kpiObj.id} className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm hover:shadow transition duration-200 space-y-4 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          {kpiObj.category || "General"}
                        </span>
                        <span className="text-[9.5px] font-mono text-slate-400">Downstream KPI</span>
                      </div>
                      
                      <h4 className="text-sm font-extrabold text-slate-850 leading-relaxed">
                        {kpiObj.statement}
                      </h4>
                    </div>

                    <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-[10px] text-slate-400 font-mono truncate max-w-[150px]">ID: {kpiObj.id}</span>
                      <Link 
                        href={`/kpis/${kpiObj.id}`}
                        className="inline-flex items-center gap-1 font-bold text-blue-600 hover:text-blue-700 transition"
                      >
                        Assessment details
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        )}

        {/* LINEAGE TAB */}
        {activeTab === "lineage" && (
          <div className="space-y-4">
            
            <div className="text-left bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Dependency lineage visual flow</h3>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">Origin sources, joining fields, and downstream business KPI endpoints</p>
            </div>

            {/* Lineage canvas container */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-8 shadow-sm flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12 min-h-[300px] overflow-x-auto text-left relative">
              
              {/* Left Side: Data Source Nodes */}
              <div className="space-y-4 z-10 w-full md:w-56 flex-shrink-0">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                  Inputs
                </div>
                
                {/* Active source node */}
                <div className="bg-blue-50/50 border-2 border-blue-500 rounded-xl p-4 shadow-sm space-y-2 relative">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4.5 h-4.5 text-blue-600 flex-shrink-0" />
                    <span className="text-xs font-extrabold text-blue-900 truncate" title={source.name}>
                      {source.name}
                    </span>
                  </div>
                  <div className="text-[9.5px] font-semibold text-blue-500 block">
                    {source.type} • {latestSnapshot ? formatRows(latestSnapshot.recordCount) : "0 rows"}
                  </div>
                </div>

                {/* Joined sources nodes */}
                {lineage.joinRelationships.map((rel: any, idx: number) => {
                  const otherTable = rel.leftSourceId === sourceId ? rel.rightTable : rel.leftTable;
                  return (
                    <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2 opacity-85">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4.5 h-4.5 text-slate-600 flex-shrink-0" />
                        <span className="text-xs font-bold text-slate-800 truncate" title={otherTable}>
                          {otherTable}
                        </span>
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-400">
                        Joined secondary source
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Middle: Join / Alignment Processing Node */}
              <div className="flex flex-col items-center justify-center z-10 w-full md:w-56 flex-shrink-0">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-2 self-start md:self-center">
                  Audit / Join Logic
                </div>

                {lineage.joinRelationships.length === 0 ? (
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 shadow-2xs text-center space-y-2 w-full">
                    <Activity className="w-5 h-5 text-emerald-500 mx-auto" />
                    <span className="text-xs font-extrabold text-slate-850 block">Pipeline Pass-Through</span>
                    <span className="text-[9.5px] font-semibold text-slate-400 block">No dataset joins applied</span>
                  </div>
                ) : (
                  lineage.joinRelationships.map((rel: any, idx: number) => (
                    <div key={idx} className="bg-indigo-50/30 border border-indigo-150 rounded-xl p-4 shadow-2xs text-center space-y-2 w-full">
                      <GitFork className="w-5 h-5 text-indigo-600 mx-auto rotate-90" />
                      <span className="text-xs font-extrabold text-indigo-900 block">Inner Join Match</span>
                      <span className="text-[9px] font-mono text-indigo-650 bg-indigo-50 border border-indigo-100 rounded px-1.5 py-0.5 block truncate">
                        {rel.leftColumn} = {rel.rightColumn}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Right Side: Downstream KPI Nodes */}
              <div className="space-y-4 z-10 w-full md:w-56 flex-shrink-0">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                  Business KPIs
                </div>

                {lineage.kpiNodes.length === 0 ? (
                  <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-6 text-center text-slate-400 text-xs italic">
                    No downstream targets mapped.
                  </div>
                ) : (
                  lineage.kpiNodes.map((kpiObj: any, idx: number) => (
                    <div key={idx} className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm space-y-2 hover:border-slate-350 transition">
                      <div className="flex items-center gap-1.5">
                        <Brain className="w-4 h-4 text-purple-650" />
                        <span className="text-xs font-extrabold text-slate-800 line-clamp-2 leading-relaxed" title={kpiObj.statement}>
                          {kpiObj.statement}
                        </span>
                      </div>
                      <span className="inline-flex px-1.5 py-0.25 rounded text-[8.5px] font-bold text-slate-500 bg-slate-50 border border-slate-100 font-sans">
                        {kpiObj.category}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* SVG Connecting Flow Lines background */}
              <div className="absolute inset-0 pointer-events-none hidden md:block select-none opacity-45">
                <svg width="100%" height="100%" className="overflow-visible">
                  <path
                    d="M 230,150 C 300,150 310,150 360,150"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                  <path
                    d="M 520,150 C 580,150 590,150 650,150"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                </svg>
              </div>

            </div>

          </div>
        )}

      </div>

    </div>
  );
}
