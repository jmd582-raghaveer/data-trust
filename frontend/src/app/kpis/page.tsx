"use client";

import { useState, useEffect } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  Plus, 
  Target, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Search, 
  Filter, 
  ArrowRight,
  TrendingUp,
  Brain,
  Layers,
  Activity,
  Calendar,
  Sparkles,
  RefreshCw,
  Trash2,
  AlertCircle,
  Database
} from "lucide-react";
import Link from "next/link";

export default function KPIsPage() {
  const { currentProjectId, refreshKey } = useProject();
  const [kpis, setKPIs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Creation Sidebar State
  const [newStatement, setNewStatement] = useState("");
  const [newCategory, setNewCategory] = useState("General");
  const [analyzing, setAnalyzing] = useState(false);
  const [mappingPreview, setMappingPreview] = useState<any | null>(null);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const categories = ["General", "Financial", "Customer Experience", "Operations", "Marketing", "Compliance"];

  const fetchData = async () => {
    if (!currentProjectId) return;
    setLoading(true);
    setError("");
    try {
      const kpisRes = await fetch(`/api/projects/${currentProjectId}/kpis`);
      const kpisData = await kpisRes.json();
      if (Array.isArray(kpisData)) {
        setKPIs(kpisData);
      }
    } catch (err: any) {
      console.error("Failed to load KPI page data:", err);
      setError("Failed to fetch KPIs and assessment history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentProjectId, refreshKey]);

  // Analyze Statement with engine
  const handleAnalyzeMapping = async () => {
    if (!newStatement.trim()) return;
    setAnalyzing(true);
    setError("");
    setMappingPreview(null);
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/kpis/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: newStatement.trim() })
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const data = await res.json();
      setMappingPreview(data);
    } catch (err: any) {
      setError("AI mapping failed: " + (err.message || "Unknown error"));
    } finally {
      setAnalyzing(false);
    }
  };

  // Submit and Create KPI
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProjectId || !newStatement.trim()) return;
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/kpis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          statement: newStatement.trim(),
          category: newCategory
        })
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setNewStatement("");
      setNewCategory("General");
      setMappingPreview(null);
      setSuccess("KPI statement registered successfully!");
      fetchData();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to create KPI statement.");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete KPI
  const handleDeleteKpi = async (kpiId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this KPI? All historical results will be lost.")) return;
    
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/kpis/${kpiId}`, {
        method: "DELETE"
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      fetchData();
    } catch (err: any) {
      setError("Failed to delete KPI: " + err.message);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Ready":
        return {
          text: "text-emerald-700",
          bg: "bg-emerald-50/70",
          border: "border-emerald-100",
          dot: "bg-emerald-500"
        };
      case "Review":
        return {
          text: "text-amber-700",
          bg: "bg-amber-50/70",
          border: "border-amber-100",
          dot: "bg-amber-500"
        };
      case "Blocked":
        return {
          text: "text-rose-700",
          bg: "bg-rose-50/70",
          border: "border-rose-100",
          dot: "bg-rose-500"
        };
      default:
        return {
          text: "text-slate-500",
          bg: "bg-slate-50/70",
          border: "border-slate-100",
          dot: "bg-slate-400"
        };
    }
  };

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the workspace dropdown in the header to view or define KPIs.
        </p>
      </div>
    );
  }

  // Pre-process items
  const kpiItems = kpis.map((kpi) => {
    // Sort kpiResults by createdAt to find the latest
    const sortedResults = [...(kpi.kpiResults || [])].sort(
      (a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const latestResult = sortedResults[0];
    
    // Get historical scores ordered chronologically (asc)
    const historyScores = (kpi.kpiResults || []).map((r: any) => r.score);

    return {
      id: kpi.id,
      statement: kpi.statement,
      category: kpi.category || "General",
      createdAt: kpi.createdAt,
      score: latestResult ? latestResult.score : null,
      status: latestResult ? latestResult.status : "Draft",
      lastAssessed: latestResult ? latestResult.createdAt : null,
      history: historyScores.length > 0 ? historyScores : [0]
    };
  });

  // Calculate Metrics from processed items
  const totalCount = kpiItems.length;
  const readyCount = kpiItems.filter(item => item.status === "Ready").length;
  const reviewCount = kpiItems.filter(item => item.status === "Review").length;
  const blockedCount = kpiItems.filter(item => item.status === "Blocked").length;

  // Filter KPI items
  const filteredKpis = kpiItems.filter((item) => {
    const matchesSearch = item.statement.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
    const matchesStatus = statusFilter === "All" || item.status === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Sparkline Component
  const Sparkline = ({ history, status }: { history: number[]; status: string }) => {
    const points = history.length > 1 ? history : [history[0], history[0]];
    const width = 80;
    const height = 24;
    const padding = 2;
    const max = 100;
    const min = 0;
    
    const coords = points.map((val, idx) => {
      const x = padding + (idx / (points.length - 1)) * (width - padding * 2);
      const y = height - padding - ((val - min) / (max - min)) * (height - padding * 2);
      return `${x},${y}`;
    }).join(" ");

    let strokeColor = "#94A3B8"; // Slate-400
    if (status === "Ready") strokeColor = "#10B981"; // Emerald-500
    if (status === "Review") strokeColor = "#F59E0B"; // Amber-500
    if (status === "Blocked") strokeColor = "#EF4444"; // Rose-500

    return (
      <svg width={width} height={height} className="overflow-visible">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords}
        />
      </svg>
    );
  };

  // Circular CSS Gauge Component
  const CircularProgress = ({ score, status }: { score: number; status: string }) => {
    const radius = 16;
    const stroke = 3;
    const normalizedRadius = radius - stroke;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    let strokeColor = "#94A3B8"; // Slate-400
    if (status === "Ready") strokeColor = "#10B981";
    if (status === "Review") strokeColor = "#F59E0B";
    if (status === "Blocked") strokeColor = "#EF4444";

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
        <span className="absolute text-[9px] font-bold text-slate-800">{Math.round(score)}%</span>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 p-1">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Target className="w-6 h-6 text-blue-600" />
            KPI Registry & Ingestion
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Define clean KPI parameters. The platform automatically assesses schema coverage, profiles data validity metrics, and maps business requirements to data targets.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-350 text-slate-650 rounded-lg text-xs font-semibold shadow-sm hover:shadow transition-all duration-200 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Registry
        </button>
      </div>

      {/* Overview Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center gap-4 transition duration-200 hover:shadow-md">
          <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-450 font-bold">Total KPIs</div>
            <div className="text-xl font-bold text-slate-900">{totalCount}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center gap-4 transition duration-200 hover:shadow-md">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-450 font-bold">Ready</div>
            <div className="text-xl font-bold text-slate-900">{readyCount}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center gap-4 transition duration-200 hover:shadow-md">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-450 font-bold">In Review</div>
            <div className="text-xl font-bold text-slate-900">{reviewCount}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex items-center gap-4 transition duration-200 hover:shadow-md">
          <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-450 font-bold">Blocked</div>
            <div className="text-xl font-bold text-slate-900">{blockedCount}</div>
          </div>
        </div>
      </div>

      {/* Main Grid: Left is Table with Search/Filters, Right is Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Table + Search/Filter Panel */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Search and Filter Row */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search KPI statements..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 hover:border-slate-300 rounded-lg text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80 w-1/2 sm:w-auto">
                <Layers className="w-3.5 h-3.5 text-slate-450" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-transparent text-xs text-slate-650 focus:outline-none w-full font-semibold cursor-pointer"
                >
                  <option value="All">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80 w-1/2 sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-slate-450" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-xs text-slate-650 focus:outline-none w-full font-semibold cursor-pointer"
                >
                  <option value="All">All Statuses</option>
                  <option value="Ready">Ready</option>
                  <option value="Review">In Review</option>
                  <option value="Blocked">Blocked</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-16 text-center text-slate-400">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <div className="text-xs font-semibold">Loading KPI Registry...</div>
              </div>
            ) : filteredKpis.length === 0 ? (
              <div className="p-16 text-center text-slate-400">
                <Target className="w-12 h-12 mx-auto text-slate-350 mb-3" />
                <p className="text-sm font-semibold text-slate-700">No KPIs found matching your criteria</p>
                <p className="text-xs text-slate-400 mt-1">Try resetting your filters or define a new KPI in the sidebar.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4 w-[50%]">KPI Statement</th>
                      <th className="py-3 px-4 w-[15%]">Category</th>
                      <th className="py-3 px-4 w-[12%] text-center">Status</th>
                      <th className="py-3 px-4 w-[12%] text-center">Readiness</th>
                      <th className="py-3 px-4 w-[8%] text-center">Trend</th>
                      <th className="py-3 px-4 w-[3%]"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredKpis.map((item) => {
                      const status = getStatusStyle(item.status);
                      return (
                        <tr 
                          key={item.id} 
                          className="hover:bg-slate-50/40 transition-colors duration-150 cursor-pointer group"
                        >
                          {/* Statement Description */}
                          <td className="py-4 px-4 align-top">
                            <Link href={`/kpis/${item.id}`} className="block text-left">
                              <span className="text-xs font-bold text-slate-800 line-clamp-2 leading-relaxed group-hover:text-blue-600 transition-colors">
                                {item.statement}
                              </span>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className="text-[9px] text-slate-400 font-mono">
                                  ID: {item.id.slice(0, 8)}
                                </span>
                                <span className="text-[9px] text-slate-300">•</span>
                                <span className="text-[9px] text-slate-450 font-medium flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  Added {new Date(item.createdAt).toISOString().split("T")[0]}
                                </span>
                                {item.lastAssessed && (
                                  <>
                                    <span className="text-[9px] text-slate-300">•</span>
                                    <span className="text-[9px] text-slate-400 font-mono">
                                      Assessed {new Date(item.lastAssessed).toISOString().split("T")[0]}
                                    </span>
                                  </>
                                )}
                              </div>
                            </Link>
                          </td>

                          {/* Category Badge */}
                          <td className="py-4 px-4 align-middle">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-650 border border-slate-200/50">
                              {item.category}
                            </span>
                          </td>

                          {/* Status Badge */}
                          <td className="py-4 px-4 align-middle text-center">
                            <div className="inline-flex items-center justify-center">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${status.bg} ${status.text} ${status.border}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`}></span>
                                {item.status === "Review" ? "In Review" : item.status}
                              </span>
                            </div>
                          </td>

                          {/* Readiness Score Dial */}
                          <td className="py-4 px-4 align-middle text-center">
                            <div className="flex justify-center">
                              {item.score !== null ? (
                                <CircularProgress score={item.score} status={item.status} />
                              ) : (
                                <span className="text-slate-400 text-xs font-semibold">—</span>
                              )}
                            </div>
                          </td>

                          {/* Sparkline Trend */}
                          <td className="py-4 px-4 align-middle text-center">
                            <div className="flex justify-center">
                              {item.score !== null ? (
                                <Sparkline history={item.history} status={item.status} />
                              ) : (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-4 px-4 align-middle text-center">
                            <button
                              onClick={(e) => handleDeleteKpi(item.id, e)}
                              className="text-slate-400 hover:text-rose-600 p-1.5 rounded-md hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-all duration-200"
                              title="Delete KPI"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Create KPI Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-500" />
                Create New KPI
              </h2>
              <p className="text-[11px] text-slate-450 mt-0.5">
                Register statement and categorize your metric parameters to assess compliance.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              <div>
                <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-1.5">
                  KPI Statement
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="e.g. Keep monthly customer churn rate below 5% by monitoring active user profiles."
                  value={newStatement}
                  onChange={(e) => setNewStatement(e.target.value)}
                  className="w-full bg-slate-50/60 hover:bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 resize-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-1.5">
                  Category
                </label>
                <div className="relative">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-slate-50/60 hover:bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 cursor-pointer appearance-none font-medium"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-450">
                    <Filter className="w-3 h-3" />
                  </div>
                </div>
              </div>

              {/* Action Button Row */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAnalyzeMapping}
                  disabled={analyzing || !newStatement.trim()}
                  className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:shadow-xs disabled:opacity-50 transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Brain className="w-3.5 h-3.5 text-purple-600" />
                  {analyzing ? "Analyzing..." : "Analyze Mapping"}
                </button>

                <button
                  type="submit"
                  disabled={submitting || !newStatement.trim()}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow disabled:opacity-50 transition-all duration-200 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {submitting ? "Registering..." : "Register KPI"}
                </button>
              </div>
            </form>

            {/* Error and Success notices */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-[11px] text-rose-600 rounded-lg font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-600 rounded-lg font-semibold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {/* AI Mapping Preview */}
            {mappingPreview && (
              <div className="border-t border-slate-100 pt-4 space-y-3 animation-fade-in text-left">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-bold text-slate-450 uppercase tracking-wider flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-purple-500" />
                    Semantic Mapping Resolution
                  </h3>
                  <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-50 border border-slate-100 px-1.5 py-0.25 rounded">
                    Confidence: {(mappingPreview.confidence * 100).toFixed(0)}%
                  </span>
                </div>

                <div className="bg-slate-50/50 border border-slate-100 rounded-lg p-3 space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Resolver Engine</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border mt-0.5 ${
                        mappingPreview.mappingType === "AI" 
                          ? "bg-purple-50 text-purple-700 border-purple-100" 
                          : mappingPreview.mappingType === "RULE"
                          ? "bg-blue-50 text-blue-700 border-blue-100"
                          : mappingPreview.mappingType === "CACHE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                          : "bg-amber-50 text-amber-700 border-amber-100"
                      }`}>
                        {mappingPreview.mappingType || "MOCK"}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Source Count</span>
                      <span className="text-xs font-bold text-slate-700 mt-0.5 block">
                        {mappingPreview.sourceCount || 0}
                      </span>
                    </div>
                  </div>

                  {mappingPreview.reasoning && (
                    <div className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-100 pt-2 font-medium">
                      <span className="font-bold text-slate-700 block mb-0.5">Reasoning:</span>
                      {mappingPreview.reasoning}
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-2">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Resolved Fields</span>
                    {mappingPreview.mappedColumns && mappingPreview.mappedColumns.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {mappingPreview.mappedColumns.map((col: any, idx: number) => (
                          <span 
                            key={idx} 
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border bg-blue-50 text-blue-700 border-blue-100/80 font-mono"
                          >
                            <Database className="w-2.5 h-2.5 text-blue-500" />
                            {col.source}.{col.column}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-450 italic mt-1.5">
                        No fields automatically matched.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
