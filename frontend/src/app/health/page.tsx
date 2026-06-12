"use client";

import { useState, useEffect } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  ShieldCheck, 
  Search,
  SlidersHorizontal,
  Info,
  Clock,
  ChevronRight,
  Plus,
  Lightbulb,
  Database,
  TrendingUp,
  Grid,
  List,
  FileSpreadsheet
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function HealthPage() {
  const router = useRouter();
  const { currentProjectId, refreshKey } = useProject();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [latestRun, setLatestRun] = useState<any | null>(null);
  const [historyRuns, setHistoryRuns] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);

  // Navigation and view tabs state
  const [activeTab, setActiveTab] = useState("sources"); // "sources" or "issues"
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("All");

  useEffect(() => {
    const fetchHealthData = async () => {
      if (!currentProjectId) return;
      setLoading(true);
      setError("");

      try {
        // Fetch runs history
        const runsRes = await fetch(`/api/projects/${currentProjectId}/runs`);
        const runsData = await runsRes.json();
        if (!runsRes.ok) {
          throw new Error(runsData.error || "Failed to load runs history");
        }
        if (Array.isArray(runsData) && runsData.length > 0) {
          setLatestRun(runsData[0]);
          setHistoryRuns(runsData);
        } else {
          setLatestRun(null);
          setHistoryRuns([]);
        }

        // Fetch connected sources
        const sourcesRes = await fetch(`/api/projects/${currentProjectId}/sources`);
        const sourcesData = await sourcesRes.json();
        if (!sourcesRes.ok) {
          throw new Error(sourcesData.error || "Failed to load connected sources");
        }
        setSources(sourcesData);
      } catch (err: any) {
        console.error("Failed to load health diagnostics:", err);
        setError(err.message || "Could not retrieve data health status.");
      } finally {
        setLoading(false);
      }
    };

    fetchHealthData();
  }, [currentProjectId, refreshKey]);

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto font-sans text-slate-800">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the workspace dropdown in the header to view data health parameters.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center text-slate-400 select-none font-sans">
        <div className="animate-pulse text-xs">Compiling column health profiles...</div>
      </div>
    );
  }

  // Helper to gather unique issues from a run
  const getIssuesForRun = (run: any) => {
    if (!run || !run.kpiResults) return [];
    const tempMap: Record<string, any> = {};
    for (const kpiRes of run.kpiResults) {
      const kpiName = kpiRes.kpi?.statement || "MAPPED_KPI";
      for (const issue of kpiRes.issues) {
        const key = `${issue.field}-${issue.type}-${issue.severity}-${issue.problem}`;
        
        // Match source file
        let matchedSource = "unknown.csv";
        if (issue.table) {
          const matched = sources.find(s => s.name === issue.table);
          if (matched) {
            matchedSource = matched.name;
          } else {
            matchedSource = issue.table;
          }
        } else if (sources.length > 0) {
          const matched = sources.find(s => {
            const cleanName = s.name.toLowerCase().replace(/\.csv|\.xlsx|\.json/g, "");
            return issue.field.toLowerCase().includes(s.name.toLowerCase()) || 
                   issue.field.toLowerCase().includes(cleanName);
          });
          if (matched) matchedSource = matched.name;
        }

        if (!tempMap[key]) {
          tempMap[key] = {
            ...issue,
            source: matchedSource,
            kpis: [kpiName]
          };
        } else if (!tempMap[key].kpis.includes(kpiName)) {
          tempMap[key].kpis.push(kpiName);
        }
      }
    }
    return Object.values(tempMap);
  };

  const currentRunIssues = getIssuesForRun(latestRun);
  const previousRunIssues = historyRuns.length > 1 ? getIssuesForRun(historyRuns[1]) : [];

  const recommendationsList: any[] = [];
  currentRunIssues.forEach((issue: any) => {
    if (issue.recommendation && !recommendationsList.some(r => r.recommendation === issue.recommendation)) {
      recommendationsList.push({
        recommendation: issue.recommendation,
        field: issue.field,
        source: issue.source,
        confidence: issue.confidence !== undefined && issue.confidence !== null ? issue.confidence : 0.85
      });
    }
  });

  const allIssues = currentRunIssues;

  // Filter issues based on search and filters
  const filteredIssues = allIssues.filter((issue) => {
    const matchesSearch = issue.field.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          issue.problem.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          issue.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = severityFilter === "ALL" || issue.severity === severityFilter;
    const matchesSource = sourceFilter === "All" || issue.source === sourceFilter;
    return matchesSearch && matchesSeverity && matchesSource;
  });

  // Calculate current and previous metrics dynamically based on active sources filter
  const getMetricsFromSources = () => {
    let missing = 0;
    let invalid = 0;
    let duplicates = 0;
    let stale = 0;

    const filteredSources = sourceFilter === "All"
      ? sources
      : sources.filter(s => s.name === sourceFilter);

    filteredSources.forEach(s => {
      const stats = s.stats || { rowCount: 0, missingCount: 0, invalidCount: 0, duplicateCount: 0, healthScore: 100, freshnessScore: 100 };
      missing += stats.missingCount || 0;
      invalid += stats.invalidCount || 0;
      duplicates += stats.duplicateCount || 0;
      if (stats.freshnessScore < 80) {
        stale += 1;
      }
    });

    return { missing, invalid, duplicates, stale };
  };

  const getMetricsFromIssues = (issuesList: any[]) => {
    const missing = issuesList.filter(i => i.type === "MISSING_VALUES");
    const invalid = issuesList.filter(i => i.type === "INVALID_FORMAT" && !i.problem.toLowerCase().includes("duplicate"));
    const duplicates = issuesList.filter(i => i.type === "INVALID_FORMAT" && i.problem.toLowerCase().includes("duplicate"));
    const stale = issuesList.filter(i => i.type === "STALE_DATA");

    return {
      missing: missing.reduce((sum, i) => sum + (i.count || 0), 0),
      invalid: invalid.reduce((sum, i) => sum + (i.count || 0), 0),
      duplicates: duplicates.reduce((sum, i) => sum + (i.count || 0), 0),
      stale: stale.reduce((sum, i) => sum + (i.count || 0), 0)
    };
  };

  const currentMetrics = getMetricsFromSources();
  const activePreviousIssues = sourceFilter === "All"
    ? previousRunIssues
    : previousRunIssues.filter((i: any) => i.source === sourceFilter);
  const previousMetrics = getMetricsFromIssues(activePreviousIssues);

  const getOverallTrend = () => {
    if (!latestRun) {
      return { label: "N/A", style: "text-slate-400 bg-slate-50 border-slate-100", text: "No Assessment" };
    }
    const currentHealth = latestRun.dataHealth ?? 78;
    if (historyRuns.length <= 1) {
      return { label: "New", style: "text-slate-600 bg-slate-50 border-slate-100", text: "First Assessment" };
    }
    const prevHealth = historyRuns[1].dataHealth ?? 78;
    const diff = currentHealth - prevHealth;
    
    let label = currentHealth >= 80 ? "Good" : currentHealth >= 60 ? "Review" : "Poor";
    let style = currentHealth >= 80 
      ? "text-emerald-700 bg-emerald-50 border-emerald-100" 
      : currentHealth >= 60 
      ? "text-amber-700 bg-amber-50 border-amber-100" 
      : "text-rose-700 bg-rose-50 border-rose-100";

    let text = `${diff >= 0 ? "↑" : "↓"} ${Math.abs(diff).toFixed(0)}% vs last assessment`;
    return { label, style, text };
  };

  const overallTrend = getOverallTrend();

  const renderTrend = (currentVal: number, prevVal: number) => {
    if (historyRuns.length <= 1) {
      return <span className="text-slate-400">— vs last run</span>;
    }
    const diff = currentVal - prevVal;
    if (diff > 0) {
      return <span className="text-rose-600 font-semibold flex items-center gap-0.5">↑ {diff} <span className="text-slate-400 font-normal">vs last run</span></span>;
    } else if (diff < 0) {
      return <span className="text-emerald-600 font-semibold flex items-center gap-0.5">↓ {Math.abs(diff)} <span className="text-slate-400 font-normal">vs last run</span></span>;
    } else {
      return <span className="text-slate-500 font-semibold flex items-center gap-0.5">0 <span className="text-slate-400 font-normal">vs last run</span></span>;
    }
  };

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

  const getCheckTypeLabel = (type: string) => {
    switch (type) {
      case "MISSING_SCHEMA": return "Schema Presence Check";
      case "MISSING_VALUES": return "Null Value Completeness";
      case "INVALID_FORMAT": return "DataType Format Check";
      case "STALE_DATA": return "Freshness Staleness Threshold";
      default: return type;
    }
  };

  // Circular progress ring for overall score
  const CircularGauge = ({ val }: { val: number }) => {
    const radius = 24;
    const stroke = 4;
    const normalizedRadius = radius - stroke;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (val / 100) * circumference;

    const color = val >= 80 ? "#10B981" : val >= 60 ? "#F59E0B" : "#EF4444";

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
            stroke={color}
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
        <span className="absolute text-[10px] font-bold text-slate-800">{Math.round(val)}%</span>
      </div>
    );
  };

  // Sparkline Trend Generator
  const HealthSparkline = ({ health }: { health: number }) => {
    const width = 110;
    const height = 24;
    // Generate realistic wave based on health score
    let points = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * width;
      let y = height / 2;
      if (health >= 85) {
        y += Math.sin(i * 1.5) * 2; // Flat small waves
      } else if (health >= 60) {
        y += Math.sin(i * 1.2) * 5 + 3; // Deeper waves
      } else {
        y += (i / steps) * 8 + Math.sin(i * 1.5) * 3; // Downward red trend
      }
      points.push(`${x},${y}`);
    }

    const strokeColor = health >= 85 ? "#10B981" : health >= 60 ? "#F59E0B" : "#EF4444";

    return (
      <svg width={width} height={height} className="overflow-visible opacity-85">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points.join(" ")}
        />
      </svg>
    );
  };

  // Prepare Source Cards
  const sourceCards = sources.map((source) => {
    const stats = source.stats || { rowCount: 0, missingCount: 0, invalidCount: 0, duplicateCount: 0, healthScore: 100, freshnessScore: 100 };
    const healthScore = stats.healthScore ?? 100;

    let badge = "Healthy";
    let badgeColor = "text-emerald-700 bg-emerald-50/70 border-emerald-100";
    let iconBg = "bg-emerald-50 text-emerald-600 border border-emerald-100/50";
    if (healthScore < 60) {
      badge = "Poor";
      badgeColor = "text-rose-700 bg-rose-50/70 border-rose-100";
      iconBg = "bg-rose-50 text-rose-600 border border-rose-100/50";
    } else if (healthScore < 85) {
      badge = "Needs Review";
      badgeColor = "text-amber-700 bg-amber-50/70 border-amber-100";
      iconBg = "bg-amber-50 text-amber-600 border border-amber-100/50";
    }

    // Format row counts dynamically
    const formatRows = (num: number) => {
      if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M rows`;
      if (num >= 1000) return `${(num / 1000).toFixed(1)}K rows`;
      return `${num} rows`;
    };

    const rowCountText = formatRows(stats.rowCount);
    const updatedText = source.updatedAt ? `Updated ${new Date(source.updatedAt).toLocaleDateString()}` : "Updated recently";

    return {
      id: source.id,
      name: source.name,
      health: healthScore,
      badge,
      badgeColor,
      iconBg,
      metadata: `${rowCountText} • ${updatedText}`
    };
  });

  // Prepare overall health trend line path coordinates
  const sortedRuns = [...historyRuns].reverse();
  let trendPoints = "";
  if (sortedRuns.length > 1) {
    const plotWidth = 240;
    const plotHeight = 70;
    const padding = 5;
    const xCoords = sortedRuns.map((_, i) => padding + (i / (sortedRuns.length - 1)) * (plotWidth - padding * 2));
    const yCoords = sortedRuns.map(run => {
      const val = run.dataHealth ?? 78;
      return plotHeight - padding - (val / 100) * (plotHeight - padding * 2);
    });
    trendPoints = xCoords.map((x, i) => `${x},${yCoords[i]}`).join(" ");
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 p-1">
      
      {/* Page Title & Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-left">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Data Health</h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor the quality and health of all your data sources
          </p>
        </div>
        {latestRun && (
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono flex-shrink-0 self-start sm:self-auto">
            <Clock className="w-3.5 h-3.5 text-slate-350" />
            Last Profiled: {new Date(latestRun.createdAt).toLocaleDateString()} {new Date(latestRun.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
        )}
      </div>

      {latestRun ? (
        <>
          {/* Top Metrics Row (5 Cards) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            
            {/* Overall Data Health Score */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center gap-4 transition duration-200 hover:shadow-md text-left col-span-2 lg:col-span-1">
              <CircularGauge val={latestRun.dataHealth ?? 78} />
              <div>
                <span className="text-[10px] font-bold text-slate-455 uppercase tracking-wider block">Overall Data Health</span>
                <span className={`text-xs font-bold flex items-center gap-1.5 mt-1 w-fit px-1.5 py-0.25 border rounded-md ${overallTrend.style}`}>
                  {overallTrend.label}
                  <span className="text-[9px] font-medium opacity-80">{overallTrend.text}</span>
                </span>
              </div>
            </div>

            {/* Missing Values Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-amber-500 font-mono">
                  {currentMetrics.missing}
                </span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Missing Values</h3>
              </div>
              <div className="text-[10px] mt-1 font-semibold">
                {renderTrend(currentMetrics.missing, previousMetrics.missing)}
              </div>
            </div>

            {/* Invalid Formats Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-rose-500 font-mono">
                  {currentMetrics.invalid}
                </span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Invalid Formats</h3>
              </div>
              <div className="text-[10px] mt-1 font-semibold">
                {renderTrend(currentMetrics.invalid, previousMetrics.invalid)}
              </div>
            </div>

            {/* Duplicate Records Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-indigo-500 font-mono">
                  {currentMetrics.duplicates}
                </span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Duplicate Records</h3>
              </div>
              <div className="text-[10px] mt-1 font-semibold">
                {renderTrend(currentMetrics.duplicates, previousMetrics.duplicates)}
              </div>
            </div>

            {/* Stale Data Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm transition duration-200 hover:shadow-md text-left flex flex-col justify-between">
              <div>
                <span className="text-4xl font-extrabold text-amber-500 font-mono">
                  {currentMetrics.stale}
                </span>
                <h3 className="text-xs font-bold text-slate-800 mt-2">Stale Data</h3>
              </div>
              <div className="text-[10px] mt-1 font-semibold">
                {renderTrend(currentMetrics.stale, previousMetrics.stale)}
              </div>
            </div>

          </div>

          {/* Main Grid Section (2 Columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left Column (2/3 width) - Tabs & Sources Grid & Table */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Tab Navigation Row */}
              <div className="flex border-b border-slate-200 gap-6">
                <button
                  onClick={() => setActiveTab("sources")}
                  className={`py-3 px-1 text-xs font-bold border-b-2 -mb-[1.5px] cursor-pointer transition ${
                    activeTab === "sources"
                      ? "border-blue-600 text-blue-600 font-extrabold"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sources Overview
                </button>
                <button
                  onClick={() => setActiveTab("issues")}
                  className={`py-3 px-1 text-xs font-bold border-b-2 -mb-[1.5px] cursor-pointer transition ${
                    activeTab === "issues"
                      ? "border-blue-600 text-blue-600 font-extrabold"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Data Quality Issues ({allIssues.length})
                </button>
              </div>

              {/* SOURCES OVERVIEW TAB */}
              {activeTab === "sources" && (
                <div className="space-y-6">
                  
                  {/* Sources Cards section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-left">
                      <div>
                        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Source Health Overview</h2>
                        <p className="text-[11px] text-slate-450 mt-0.5 font-medium">Health score for all data sources in this project</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Source filter */}
                        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-650 cursor-pointer">
                          <select
                            value={sourceFilter}
                            onChange={(e) => setSourceFilter(e.target.value)}
                            className="bg-transparent focus:outline-none w-full cursor-pointer pr-4 font-semibold text-[11px]"
                          >
                            <option value="All">All Sources</option>
                            {sources.map(s => (
                              <option key={s.id} value={s.name}>{s.name}</option>
                            ))}
                          </select>
                        </div>
                        {/* Toggle Grid/List buttons */}
                        <div className="flex bg-slate-100 border border-slate-200/50 rounded-lg p-0.5">
                          <button
                            onClick={() => setViewMode("grid")}
                            className={`p-1 rounded cursor-pointer ${viewMode === "grid" ? "bg-white text-slate-800 shadow-3xs" : "text-slate-400"}`}
                          >
                            <Grid className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setViewMode("list")}
                            className={`p-1 rounded cursor-pointer ${viewMode === "list" ? "bg-white text-slate-800 shadow-3xs" : "text-slate-400"}`}
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Source Cards */}
                    {viewMode === "grid" ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                        {sourceCards
                          .filter(card => sourceFilter === "All" || card.name === sourceFilter)
                          .map((card) => (
                            <Link 
                              key={card.id}
                              href={`/health/${card.id}`}
                              className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 hover:shadow-md transition duration-200 flex flex-col justify-between cursor-pointer"
                            >
                              <div className="space-y-3.5">
                                <div className="flex items-start justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.iconBg}`}>
                                      <FileSpreadsheet className="w-4 h-4" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-800 truncate max-w-[100px]" title={card.name}>
                                      {card.name}
                                    </span>
                                  </div>
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold border ${card.badgeColor}`}>
                                    {card.badge}
                                  </span>
                                </div>

                                <div>
                                  <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">{card.health}%</div>
                                  <div className="text-[10px] text-slate-450 font-semibold mt-0.5">{card.metadata}</div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-50 flex justify-center">
                                <HealthSparkline health={card.health} />
                              </div>
                            </Link>
                          ))}

                        {/* Add Source Card */}
                        <Link 
                          href="/sources"
                          className="border border-dashed border-slate-250 hover:border-slate-350 rounded-xl p-5 flex flex-col items-center justify-center text-center space-y-2 cursor-pointer bg-slate-50/20 hover:bg-slate-50/50 transition duration-200 min-h-[160px]"
                        >
                          <Plus className="w-6 h-6 text-blue-600" />
                          <span className="text-xs font-bold text-blue-600">Add Source</span>
                        </Link>
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden text-left">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="py-2.5 px-5">Source File</th>
                              <th className="py-2.5 px-5">Health</th>
                              <th className="py-2.5 px-5">Status</th>
                              <th className="py-2.5 px-5">Properties</th>
                              <th className="py-2.5 px-5 text-center">Trend</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {sourceCards
                              .filter(card => sourceFilter === "All" || card.name === sourceFilter)
                              .map((card) => (
                                <tr 
                                  key={card.id} 
                                  className="hover:bg-slate-50/30 transition cursor-pointer"
                                  onClick={() => router.push(`/health/${card.id}`)}
                                >
                                  <td className="py-3 px-5 font-bold text-slate-800">{card.name}</td>
                                  <td className="py-3 px-5 font-bold font-mono">{card.health}%</td>
                                  <td className="py-3 px-5">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold border ${card.badgeColor}`}>
                                      {card.badge}
                                    </span>
                                  </td>
                                  <td className="py-3 px-5 text-slate-500 font-semibold">{card.metadata}</td>
                                  <td className="py-3 px-5 flex justify-center"><HealthSparkline health={card.health} /></td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Recent Data Quality Issues table */}
                  <div className="space-y-3">
                    <div className="text-left">
                      <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Recent Data Quality Issues</h2>
                    </div>

                    <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden">
                      {allIssues.length === 0 ? (
                        <div className="p-12 text-center text-slate-400 text-xs">No active anomalies found.</div>
                      ) : (
                        <div className="overflow-x-auto text-left">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                <th className="py-2.5 px-5">Issue</th>
                                <th className="py-2.5 px-5">Source</th>
                                <th className="py-2.5 px-5">Severity</th>
                                <th className="py-2.5 px-5 text-center">Records Affected</th>
                                <th className="py-2.5 px-5">Detected At</th>
                                <th className="py-2.5 px-5 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                              {allIssues.slice(0, 4).map((issue: any) => {
                                const severityStyle = getSeverityBadgeColor(issue.severity);
                                return (
                                  <tr key={issue.id} className="hover:bg-slate-50/20 transition">
                                    <td className="py-3 px-5 font-bold text-slate-800 truncate max-w-[180px]" title={issue.field}>
                                      {issue.type === "MISSING_SCHEMA" ? `Missing column: ${issue.field}` : issue.field}
                                    </td>
                                    <td className="py-3 px-5 font-semibold text-slate-600">{issue.source}</td>
                                    <td className="py-3 px-5">
                                      <span className={`inline-flex px-1.5 py-0.25 rounded border text-[8.5px] font-extrabold ${severityStyle}`}>
                                        {issue.severity}
                                      </span>
                                    </td>
                                    <td className="py-3 px-5 text-center font-mono font-medium">
                                      {issue.count > 0 ? issue.count.toLocaleString() : "—"}
                                    </td>
                                    <td className="py-3 px-5 text-slate-500 font-semibold font-mono">
                                      {new Date(latestRun.createdAt).toLocaleDateString()} {new Date(latestRun.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    </td>
                                    <td className="py-3 px-5 text-center">
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border bg-rose-50 text-rose-600 border-rose-100">
                                        Open
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          <div className="p-3 border-t border-slate-50 text-center bg-slate-50/30">
                            <Link href="/action" className="text-[11px] font-bold text-blue-600 hover:text-blue-700 transition">
                              View all issues →
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              )}

              {/* DETAILS DIAGNOSTICS TAB */}
              {activeTab === "issues" && (
                <div className="space-y-4">
                  {/* Controls */}
                  <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:max-w-xs text-left">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Filter by column, check, problem..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50/60 border border-slate-200/80 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-705 placeholder-slate-450 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition"
                      />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto">
                      <SlidersHorizontal className="w-4 h-4 text-slate-405" />
                      <div className="flex gap-1.5">
                        {["ALL", "HIGH", "MEDIUM", "LOW"].map((level) => (
                          <button
                            key={level}
                            onClick={() => setSeverityFilter(level)}
                            className={`px-3 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${
                              severityFilter === level
                                ? "bg-[#2563EB] text-white shadow-xs"
                                : "bg-slate-50 text-slate-550 border border-slate-200/50 hover:bg-slate-100"
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Diagnostic Table */}
                  <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden text-left">
                    {filteredIssues.length === 0 ? (
                      <div className="p-16 text-center text-slate-400 space-y-3">
                        <ShieldCheck className="w-12 h-12 mx-auto text-emerald-500 mb-2" />
                        <h3 className="text-sm font-bold text-slate-800">No anomalies found</h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                          Try adjusting filters or view the general summary.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="py-4 px-6">Column Field</th>
                              <th className="py-4 px-6">Check Type</th>
                              <th className="py-4 px-6">Severity</th>
                              <th className="py-4 px-6">Anomalous Rows</th>
                              <th className="py-4 px-6">Findings / Problem Observation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {filteredIssues.map((issue: any) => (
                              <tr key={issue.id} className="hover:bg-slate-50/30 transition">
                                <td className="py-4 px-6 font-mono text-slate-800 font-bold">
                                  {issue.field}
                                </td>
                                <td className="py-4 px-6 text-slate-655 font-medium">
                                  {getCheckTypeLabel(issue.type)}
                                </td>
                                <td className="py-4 px-6">
                                  <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-extrabold ${getSeverityBadgeColor(issue.severity)}`}>
                                    {issue.severity}
                                  </span>
                                </td>
                                <td className="py-4 px-6 font-mono text-slate-600">
                                  {issue.count > 0 ? issue.count.toLocaleString() : "—"}
                                </td>
                                <td className="py-4 px-6 text-slate-600 max-w-md">
                                  <div className="font-semibold text-slate-850 leading-relaxed">{issue.problem}</div>
                                  <div className="text-[9.5px] text-slate-400 mt-1 flex items-center gap-1.5 font-semibold">
                                    <Info className="w-3 h-3 text-slate-350" />
                                    <span>
                                      Affects {issue.kpis.length} mapped KPI statement{issue.kpis.length > 1 ? "s" : ""}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>

            {/* Right Column (1/3 width) - Widgets */}
            <div className="lg:col-span-1 space-y-6 text-left">
              
              {/* Widget 1: Top Data Quality Issues */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Top Data Quality Issues</h3>
                  <Link href="/action" className="text-[10px] font-bold text-blue-600 hover:text-blue-700">View all</Link>
                </div>
                
                <div className="space-y-3 text-xs">
                  {allIssues.length === 0 ? (
                    <div className="text-slate-400 italic">No quality anomalies.</div>
                  ) : (
                    allIssues.slice(0, 4).map((issue: any) => (
                      <div key={issue.id} className="flex justify-between items-center gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                            <Database className="w-3.5 h-3.5 text-slate-500" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 truncate max-w-[140px]" title={issue.field}>
                              {issue.type === "MISSING_SCHEMA" ? `Missing column: ${issue.field}` : issue.field}
                            </div>
                            <div className="text-[10px] text-slate-400 font-semibold">Found in {issue.source}</div>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[10px] text-rose-700 bg-rose-50 border border-rose-100 rounded px-1.5 py-0.25">
                          {issue.count > 0 ? issue.count.toLocaleString() : "1"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Widget 2: Health Score Trend */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Health Score Trend</h3>
                  <span className="text-[9px] font-bold text-slate-450 border border-slate-200 rounded px-2 py-0.5 flex items-center gap-1 bg-slate-50">
                    Last 30 days
                  </span>
                </div>

                <div className="flex flex-col justify-center items-center">
                  {sortedRuns.length > 1 ? (
                    <div className="relative">
                      <svg width="240" height="70" className="overflow-visible">
                        {/* Area shading */}
                        {trendPoints && (
                          <polyline
                            fill="url(#trendGrad)"
                            stroke="none"
                            points={`${trendPoints.split(" ")[0].split(",")[0]},70 ` + trendPoints + ` ${trendPoints.split(" ")[trendPoints.split(" ").length - 1].split(",")[0]},70`}
                          />
                        )}
                        {/* Line */}
                        <polyline
                          fill="none"
                          stroke="#8B5CF6"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={trendPoints}
                        />
                        {/* Definition for gradient */}
                        <defs>
                          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.2" />
                            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        {/* Dot on last value */}
                        {trendPoints && (
                          <circle
                            cx={trendPoints.split(" ")[trendPoints.split(" ").length - 1].split(",")[0]}
                            cy={trendPoints.split(" ")[trendPoints.split(" ").length - 1].split(",")[1]}
                            r="3.5"
                            fill="#8B5CF6"
                            stroke="white"
                            strokeWidth="1.5"
                          />
                        )}
                      </svg>
                      
                      <div className="flex justify-between text-[9px] font-mono text-slate-400 w-full mt-2 px-1">
                        <span>{new Date(sortedRuns[0].createdAt).toLocaleDateString([], {month: 'short', day: 'numeric'})}</span>
                        <span>{new Date(sortedRuns[sortedRuns.length - 1].createdAt).toLocaleDateString([], {month: 'short', day: 'numeric'})}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic py-6">Not enough data to map trends.</div>
                  )}
                </div>
              </div>

              {/* Widget 3: Recommendations */}
              <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-sans">Recommendations</h3>
                  <Link href="/action" className="text-[10px] font-bold text-blue-600 hover:text-blue-700">View all</Link>
                </div>

                <div className="space-y-3.5 text-xs">
                  {recommendationsList.length === 0 ? (
                    <div className="text-slate-400 italic">No recommendations mapped.</div>
                  ) : (
                    recommendationsList.slice(0, 3).map((rec, idx) => {
                      const cleanRec = rec.recommendation.replace(/Map or configure your database schema to contain the field column: '([^']+)'\./i, "Map column $1");
                      return (
                        <div key={idx} className="flex items-start gap-2.5">
                          <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <Lightbulb className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-slate-800 leading-normal truncate" title={cleanRec}>
                              {cleanRec}
                            </div>
                            <div className="text-[10px] text-slate-400 font-semibold">{rec.source}</div>
                          </div>
                          <span className="text-[10.5px] font-bold text-emerald-600 font-mono whitespace-nowrap self-start">
                            {Math.round(rec.confidence * 100)}%
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>

          </div>
        </>
      ) : (
        <div className="bg-white border border-slate-200/60 border-dashed rounded-xl p-16 text-center text-slate-450 shadow-sm animate-pulse">
          <Activity className="w-12 h-12 mx-auto text-slate-350 mb-4 animate-bounce" />
          <h3 className="text-sm font-semibold text-slate-800">Diagnostics Awaiting Assessment Run</h3>
          <p className="text-xs text-slate-450 mt-2 max-w-md mx-auto">
            You must run an initial data readiness assessment for this project to compile data health profiles. Trigger an assessment via the header button to proceed.
          </p>
        </div>
      )}
    </div>
  );
}
