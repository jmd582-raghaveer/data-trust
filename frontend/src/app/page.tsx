"use client";

import { useState, useEffect } from "react";
import { useProject } from "@/context/ProjectContext";
import Link from "next/link";
import { 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Clock, 
  Sparkles, 
  ArrowRight, 
  Download, 
  ChevronDown, 
  FileSpreadsheet, 
  FileText,
  Search,
  Bell,
  Database,
  ShieldCheck,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Zap,
  Info,
  ShoppingCart,
  Landmark,
  BarChart3,
  Folder,
  Plus,
  Play,
  Lock,
  Loader2
} from "lucide-react";

export default function DashboardPage() {
  const { currentProjectId, refreshKey, triggerRefresh } = useProject();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [historyRuns, setHistoryRuns] = useState<any[]>([]);
  const [sourcesCount, setSourcesCount] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [kpiCarouselIndex, setKpiCarouselIndex] = useState(0);

  // Walkthrough & Empty-state states
  const [skipOnboarding, setSkipOnboarding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importStep, setImportStep] = useState("");
  const [runningAssessment, setRunningAssessment] = useState(false);
  const [assessmentStep, setAssessmentStep] = useState("");

  // Sync skip override status on mount or project switch
  useEffect(() => {
    if (typeof window !== "undefined" && currentProjectId) {
      const skipped = localStorage.getItem(`skipOnboarding_${currentProjectId}`);
      setSkipOnboarding(skipped === "true");
    }
  }, [currentProjectId]);

  useEffect(() => {
    const fetchDashboard = async () => {
      if (!currentProjectId) return;
      setLoading(true);
      setError("");

      try {
        // Fetch dashboard statistics
        const dashRes = await fetch(`/api/projects/${currentProjectId}/dashboard`);
        const dash = await dashRes.json();
        if (!dashRes.ok) {
          throw new Error(dash.error || "Failed to load dashboard statistics.");
        }
        setDashboardData(dash);

        // Fetch historical assessment runs
        const historyRes = await fetch(`/api/projects/${currentProjectId}/runs`);
        const history = await historyRes.json();
        if (!historyRes.ok) {
          throw new Error(history.error || "Failed to load historical runs.");
        }
        if (Array.isArray(history)) {
          setHistoryRuns(history);
        }

        // Fetch data sources count
        const sourcesRes = await fetch(`/api/projects/${currentProjectId}/sources`);
        const sources = await sourcesRes.json();
        if (!sourcesRes.ok) {
          throw new Error(sources.error || "Failed to load data sources count.");
        }
        setSourcesCount(Array.isArray(sources) ? sources.length : 0);
      } catch (err: any) {
        console.error("Failed to load dashboard data:", err);
        setError(err.message || "Error loading metrics dashboard.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [currentProjectId, refreshKey]);

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the workspace dropdown in the header to view metrics.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center text-slate-400 select-none">
        <div className="animate-pulse text-xs">Assembling metrics dashboards...</div>
      </div>
    );
  }

  if (error || !dashboardData || dashboardData.error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto">
        <XCircle className="w-12 h-12 text-rose-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">Dashboard Error</h2>
        <p className="text-sm text-rose-550 mt-2">{error || dashboardData?.error || "Could not retrieve metrics summary."}</p>
      </div>
    );
  }

  // Get Template Icon helper
  const getTemplateIcon = (templateName: string) => {
    switch (templateName) {
      case "ECOMMERCE":
        return <ShoppingCart className="w-5 h-5 text-blue-500" />;
      case "FINANCE":
        return <Landmark className="w-5 h-5 text-emerald-500" />;
      case "CUSTOMER_ANALYTICS":
        return <BarChart3 className="w-5 h-5 text-violet-500" />;
      default:
        return <Folder className="w-5 h-5 text-slate-500" />;
    }
  };

  // Skip and Explore Handler
  const handleSkipOnboarding = async () => {
    try {
      await fetch(`/api/projects/${currentProjectId}/skip-onboarding`, {
        method: "POST"
      });
      localStorage.setItem(`skipOnboarding_${currentProjectId}`, "true");
      setSkipOnboarding(true);
    } catch (err) {
      console.error("Failed to skip onboarding", err);
    }
  };

  // Import Sample Dataset Handler
  const handleImportSample = async () => {
    setImporting(true);
    setError("");
    const steps = [
      "Establishing CSV connection...",
      "Creating sample source structures...",
      "Caching table schemas...",
      "Registering template KPI statements...",
      "Running AI semantic mappings...",
      "Calculating data readiness scores...",
      "Saving results history..."
    ];
    let currentStep = 0;
    setImportStep(steps[0]);
    const interval = setInterval(() => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        setImportStep(steps[currentStep]);
      }
    }, 850);

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/import-sample`, {
        method: "POST"
      });
      clearInterval(interval);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to import sample dataset.");
      }
      setImportStep("Import complete! Refreshing workspace...");
      setTimeout(() => {
        setImporting(false);
        triggerRefresh();
      }, 800);
    } catch (err: any) {
      clearInterval(interval);
      setImporting(false);
      setError(err.message || "An unexpected error occurred during import.");
    }
  };

  // Run Assessment Handler
  const handleRunAssessment = async () => {
    setRunningAssessment(true);
    setError("");
    const steps = [
      "Contacting FastAPI compute engine...",
      "Validating schema connections...",
      "Inspecting row statistics...",
      "Mapping semantic synonym KPIs...",
      "Running data diagnostics tests...",
      "Caching scoring results..."
    ];
    let currentStep = 0;
    setAssessmentStep(steps[0]);
    const interval = setInterval(() => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        setAssessmentStep(steps[currentStep]);
      }
    }, 500);

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST"
      });
      clearInterval(interval);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to execute assessment.");
      }
      setAssessmentStep("Assessment complete!");
      setTimeout(() => {
        setRunningAssessment(false);
        triggerRefresh();
      }, 800);
    } catch (err: any) {
      clearInterval(interval);
      setRunningAssessment(false);
      setError(err.message || "An unexpected error occurred during assessment.");
    }
  };

  // Check if onboarding needs to be shown
  const showOnboarding = (!skipOnboarding) && (
    dashboardData.connectionsCount === 0 ||
    dashboardData.sourcesCount === 0 ||
    dashboardData.kpisCount === 0 ||
    dashboardData.runsCount === 0
  );

  // Setup Step List config
  const stepsList = [
    { label: "Create Project", completed: true, desc: "Project workspace metadata configured." },
    { label: "Connect Source", completed: dashboardData.connectionsCount > 0, desc: "Setup database connections or local CSV uploads." },
    { label: "Register Sources", completed: dashboardData.sourcesCount > 0, desc: "Scan connection tables and link sources to workspace." },
    { label: "Configure KPIs", completed: dashboardData.kpisCount > 0, desc: "Configure baseline KPIs to map to your data schema." },
    { label: "Run Assessment", completed: dashboardData.runsCount > 0, desc: "Profile dataset values and generate readiness scores." }
  ];

  const activeStepIndex = stepsList.findIndex(step => !step.completed);
  const completedStepsCount = stepsList.filter(s => s.completed).length;
  const progressPercent = (completedStepsCount / stepsList.length) * 100;

  // Onboarding Wizard Layout
  if (showOnboarding) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-8 select-none font-sans text-slate-800">
        {/* Import overlay */}
        {importing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-white border border-slate-100 rounded-xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl">
              <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin absolute" />
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Importing Sample Dataset</h3>
                <p className="text-xs text-slate-500 font-mono animate-pulse">{importStep}</p>
              </div>
              <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 animate-[loading_2s_infinite_linear] w-1/3 rounded-full" />
              </div>
            </div>
          </div>
        )}

        {/* Assessment overlay */}
        {runningAssessment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-white border border-slate-100 rounded-xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl">
              <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin absolute" />
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Running DataTrust Profiler</h3>
                <p className="text-xs text-slate-500 font-mono animate-pulse">{assessmentStep}</p>
              </div>
              <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 animate-[loading_2s_infinite_linear] w-1/3 rounded-full" />
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Welcome, progress bar, checklist */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-slate-50 border border-slate-200/60 rounded-lg">
                {getTemplateIcon(dashboardData.template)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                    Welcome to {dashboardData.name}
                  </h1>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-100 tracking-wider">
                    {dashboardData.environment}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {dashboardData.description || "Let's complete the onboarding steps to configure your data quality trust framework."}
                </p>
              </div>
            </div>

            {/* Progress Panel */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-500">Onboarding Checklist</span>
                <span className="font-bold text-slate-700">{progressPercent.toFixed(0)}% Completed</span>
              </div>
              
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
              </div>

              {/* Target score status */}
              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span className="flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Target Readiness Score: <strong className="text-slate-800">{dashboardData.targetReadiness || 90}%</strong>
                </span>
                <span className="text-slate-400">Industry: <strong className="text-slate-700 font-semibold">{dashboardData.industry || "OTHER"}</strong></span>
              </div>
            </div>

            {/* Step List Container */}
            <div className="space-y-3">
              {stepsList.map((step, idx) => {
                const isActive = idx === activeStepIndex;
                const isCompleted = step.completed;

                return (
                  <div 
                    key={step.label}
                    className={`border rounded-xl p-4 transition duration-200 flex items-start gap-4 ${
                      isCompleted 
                        ? "bg-slate-50/50 border-emerald-100" 
                        : isActive 
                        ? "bg-white border-blue-500 shadow-sm ring-1 ring-blue-500/20" 
                        : "bg-slate-50/20 border-slate-200/50 opacity-60"
                    }`}
                  >
                    <div className="flex-shrink-0 pt-0.5">
                      {isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 fill-emerald-50" />
                      ) : isActive ? (
                        <div className="w-5 h-5 rounded-full border-2 border-blue-500 flex items-center justify-center">
                          <div className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
                        </div>
                      ) : (
                        <Lock className="w-5 h-5 text-slate-350" />
                      )}
                    </div>

                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <h3 className={`text-sm font-bold ${
                          isCompleted ? "text-slate-500 line-through" : "text-slate-800"
                        }`}>
                          {step.label}
                        </h3>
                        {isActive && (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.25 rounded bg-blue-50 text-blue-700 border border-blue-100 tracking-wider">
                            Active Step
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{step.desc}</p>
                      
                      {/* Interactive inline links for the active step */}
                      {isActive && (
                        <div className="pt-2">
                          {step.label === "Connect Source" && (
                            <Link 
                              href="/sources" 
                              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                            >
                              Go to Connections <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                          {step.label === "Register Sources" && (
                            <Link 
                              href="/sources" 
                              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                            >
                              Register Source tables <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                          {step.label === "Configure KPIs" && (
                            <Link 
                              href="/kpis" 
                              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                            >
                              Define KPI statements <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                          {step.label === "Run Assessment" && (
                            <button 
                              onClick={handleRunAssessment}
                              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                            >
                              Trigger Scorer Engine <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-4">
              <Link 
                href="/sources" 
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white rounded-lg transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Connect Source
              </Link>

              {dashboardData.template !== "BLANK" && (
                <button 
                  onClick={handleImportSample}
                  className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 rounded-lg transition shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-blue-500" />
                  Import Sample Dataset
                </button>
              )}

              <button 
                onClick={handleSkipOnboarding}
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Skip & Explore
              </button>
            </div>
          </div>

          {/* Right Column: Visual illustration mockup */}
          <div className="lg:col-span-5 bg-white border border-slate-200/60 rounded-2xl p-6 shadow-sm space-y-4 lg:sticky lg:top-6">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-800">Preview DataTrust Canvas</h2>
              <p className="text-[11px] text-slate-400">Complete setup or import data to light up your operational dashboard.</p>
            </div>

            {/* SVG Illustration */}
            <div className="bg-slate-50 rounded-xl p-2 border border-slate-100 flex items-center justify-center">
              <svg viewBox="0 0 500 350" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-md rounded-lg">
                {/* Window frame */}
                <rect width="500" height="350" rx="12" fill="#0B1225"/>
                <rect x="0.5" y="0.5" width="499" height="349" rx="11.5" stroke="#1E293B" stroke-opacity="0.5"/>
                {/* Window Controls */}
                <circle cx="20" cy="20" r="4.5" fill="#EF4444"/>
                <circle cx="34" cy="20" r="4.5" fill="#F59E0B"/>
                <circle cx="48" cy="20" r="4.5" fill="#10B981"/>
                {/* Sidebar line */}
                <line x1="75" y1="35" x2="75" y2="350" stroke="#1E293B"/>
                <rect x="15" y="45" width="45" height="6" rx="3" fill="#334155"/>
                <rect x="15" y="65" width="35" height="6" rx="3" fill="#1E293B"/>
                <rect x="15" y="85" width="40" height="6" rx="3" fill="#1E293B"/>
                {/* Header inside window */}
                <rect x="90" y="15" width="120" height="10" rx="3" fill="#1E293B"/>
                <rect x="90" y="30" width="80" height="6" rx="2" fill="#334155"/>
                {/* Metrics Cards Grid */}
                <rect x="90" y="55" width="120" height="70" rx="8" fill="#0F172A" stroke="#1E293B"/>
                <circle cx="150" cy="90" r="22" stroke="#1E293B" stroke-width="4" fill="none"/>
                <circle cx="150" cy="90" r="22" stroke="#3B82F6" stroke-width="4" stroke-dasharray="138" stroke-dashoffset="35" fill="none" stroke-linecap="round"/>
                
                <rect x="225" y="55" width="120" height="70" rx="8" fill="#0F172A" stroke="#1E293B"/>
                <rect x="240" y="70" width="40" height="6" rx="2" fill="#1E293B"/>
                <rect x="240" y="85" width="50" height="12" rx="3" fill="#F59E0B" fill-opacity="0.8"/>
                
                <rect x="360" y="55" width="120" height="70" rx="8" fill="#0F172A" stroke="#1E293B"/>
                <rect x="375" y="70" width="40" height="6" rx="2" fill="#1E293B"/>
                <rect x="375" y="85" width="50" height="12" rx="3" fill="#10B981" fill-opacity="0.8"/>
                {/* Graphs area */}
                <rect x="90" y="140" width="255" height="125" rx="8" fill="#0F172A" stroke="#1E293B"/>
                <rect x="105" y="155" width="80" height="8" rx="2" fill="#1E293B"/>
                {/* Graph line */}
                <path d="M105 240 Q130 180, 160 210 T220 170 T280 220 T330 160" fill="none" stroke="#3B82F6" stroke-width="2.5" stroke-linecap="round"/>
                
                {/* Right column action items */}
                <rect x="360" y="140" width="120" height="125" rx="8" fill="#0F172A" stroke="#1E293B"/>
                <rect x="375" y="155" width="60" height="8" rx="2" fill="#1E293B"/>
                <rect x="375" y="175" width="90" height="20" rx="4" fill="#1E293B"/>
                <rect x="375" y="205" width="90" height="20" rx="4" fill="#1E293B"/>
                <rect x="375" y="235" width="90" height="20" rx="4" fill="#1E293B"/>
                
                {/* Bottom status bar */}
                <rect x="90" y="280" width="390" height="55" rx="8" fill="#1E293B" fill-opacity="0.3"/>
                <rect x="105" y="292" width="180" height="8" rx="3" fill="#334155"/>
                <rect x="105" y="306" width="120" height="6" rx="2" fill="#1E293B"/>
                <circle cx="455" cy="307" r="8" fill="#10B981"/>
              </svg>
            </div>

            <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl space-y-2">
              <h3 className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Quick Tip
              </h3>
              <p className="text-[11px] text-blue-700 leading-relaxed">
                To experience the full capability of DataTrust instantly, select <strong>Import Sample Dataset</strong>. This will automatically seed structured CSV connections, auto-discover column tables, build AI KPI schema mappings, and run a full diagnostic profile in seconds.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal Dashboard Variables & Calculations
  const { 
    score = 0, 
    status = "Draft", 
    coverage = 0, 
    health = 0, 
    freshness = 0, 
    kpis = { ready: 0, review: 0, blocked: 0 }, 
    topIssues = [], 
    deductions = [], 
    deductionCount = 0, 
    assessmentDurationMs = null 
  } = dashboardData || {};

  // Check if skipped onboarding but still empty
  const isEmptyState = skipOnboarding && (
    dashboardData.connectionsCount === 0 ||
    dashboardData.sourcesCount === 0 ||
    dashboardData.kpisCount === 0 ||
    dashboardData.runsCount === 0
  );

  // Overrides for skipped empty state
  const displayScoreVal = isEmptyState ? 0 : score;
  const displayScoreText = isEmptyState ? "--" : `${score.toFixed(0)}%`;
  const displayStatus = isEmptyState ? "Not Audited" : status;
  
  const displayCoverageText = isEmptyState ? "--" : `${coverage.toFixed(0)}%`;
  const displayHealthText = isEmptyState ? "--" : `${health.toFixed(0)}%`;
  const displayFreshnessText = isEmptyState ? "--" : `${freshness.toFixed(0)}%`;

  const displayKpisReady = isEmptyState ? 0 : kpis?.ready;
  const displayKpisBlocked = isEmptyState ? 0 : kpis?.blocked;
  const displaySourcesCount = sourcesCount;
  const displayOpenIssues = isEmptyState ? 0 : (historyRuns[0]?.kpiResults?.reduce((acc: number, r: any) => acc + (r.issues?.length || 0), 0) || 0);

  // Compile active recommendations list from the latest run
  const activeRecommendations: any[] = [];
  let openIssuesCount = 0;
  
  if (!isEmptyState && historyRuns && historyRuns.length > 0) {
    const latestRun = historyRuns[0];
    if (latestRun.kpiResults) {
      for (const kpiRes of latestRun.kpiResults) {
        const kpiName = kpiRes.kpi?.statement || "MAPPED_KPI";
        if (kpiRes.issues) {
          openIssuesCount += kpiRes.issues.length;
          for (const issue of kpiRes.issues) {
            if (!activeRecommendations.some(r => r.field === issue.field && r.type === issue.type)) {
              activeRecommendations.push({
                field: issue.field,
                type: issue.type,
                severity: issue.severity,
                problem: issue.problem,
                recommendation: issue.recommendation,
                recommendationType: issue.recommendationType,
                suggestion: issue.recommendationType === "INGESTION_REQUIRED" ? "Update data source" : (issue.recommendation?.match(/'([^']+)'/)?.[1] || "feedback_text"),
                affectedKpi: kpiName
              });
            }
          }
        }
      }
    }
  }

  // Calculate score difference vs previous run
  let scoreDiffText = "";
  let isPositiveDiff = true;
  if (!isEmptyState && historyRuns.length > 1) {
    const diff = historyRuns[0].score - historyRuns[1].score;
    if (diff !== 0) {
      scoreDiffText = `${diff > 0 ? "↑" : "↓"} ${Math.abs(diff).toFixed(1)}% vs last run`;
      isPositiveDiff = diff > 0;
    } else {
      scoreDiffText = "0.0% vs last run";
      isPositiveDiff = true;
    }
  } else {
    scoreDiffText = "First run score";
    isPositiveDiff = true;
  }

  // Actionable messages calculation
  let progressMessage = "";
  let scoreGoalPercent = 100;
  if (isEmptyState) {
    progressMessage = "Configure resources and trigger your first assessment run.";
    scoreGoalPercent = 100;
  } else if (status === "Blocked") {
    progressMessage = `${Math.round(70 - score)}% required to reach REVIEW status`;
    scoreGoalPercent = 70;
  } else if (status === "Review") {
    progressMessage = `${Math.round(90 - score)}% required to reach READY status`;
    scoreGoalPercent = 90;
  } else {
    progressMessage = "Your database complies with all production ready baselines!";
    scoreGoalPercent = 100;
  }

  // Draw circular progress variables
  const radius = 55;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayScoreVal / 100) * circumference;

  // Prepare Trend Chart Coordinates
  const sortedRuns = [...historyRuns].reverse(); // oldest to newest
  const plotWidth = 500;
  const plotHeight = 150;
  const padding = 25;

  let points = "";
  let areaPoints = "";
  if (!isEmptyState && sortedRuns.length > 1) {
    const minScore = 0;
    const maxScore = 100;
    const scoreRange = maxScore - minScore;

    const xCoords = sortedRuns.map((_, i) => padding + (i / (sortedRuns.length - 1)) * (plotWidth - padding * 2));
    const yCoords = sortedRuns.map(run => {
      const normalized = (run.score - minScore) / scoreRange;
      return plotHeight - padding - normalized * (plotHeight - padding * 2);
    });

    points = xCoords.map((x, i) => `${x},${yCoords[i]}`).join(" ");
    areaPoints = `${xCoords[0]},${plotHeight - padding} ` + points + ` ${xCoords[xCoords.length - 1]},${plotHeight - padding}`;
  }

  // KPI results list for bottom carousel
  const kpiResultsList = (!isEmptyState && historyRuns[0]?.kpiResults) || [];
  const handlePrevCarousel = () => {
    if (kpiCarouselIndex > 0) {
      setKpiCarouselIndex(kpiCarouselIndex - 1);
    }
  };
  const handleNextCarousel = () => {
    if (kpiCarouselIndex < kpiResultsList.length - 4) {
      setKpiCarouselIndex(kpiCarouselIndex + 1);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800">
      {/* Run assessment overlay */}
      {runningAssessment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-100 rounded-xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin absolute" />
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">Running DataTrust Profiler</h3>
              <p className="text-xs text-slate-500 font-mono animate-pulse">{assessmentStep}</p>
            </div>
            <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-blue-600 animate-[loading_2s_infinite_linear] w-1/3 rounded-full" />
            </div>
          </div>
        </div>
      )}

      {/* Header and Download Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Assurance Dashboard</h1>
          <p className="text-xs text-slate-450 mt-0.5">Real-time health audits, semantic completeness, and validation status indicators.</p>
        </div>
        
        <div className="flex items-center gap-3.5 flex-shrink-0 self-start sm:self-auto">
          {!isEmptyState && sortedRuns.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
              <Clock className="w-3.5 h-3.5 text-slate-350" />
              Last assessment: {new Date(sortedRuns[sortedRuns.length - 1].createdAt).toISOString().split("T")[0]} {new Date(sortedRuns[sortedRuns.length - 1].createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
            </div>
          )}

          {/* Export Dropdown Menu */}
          <div className="relative">
            <button
              onClick={() => setExportOpen(!exportOpen)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-700 rounded-md transition shadow-sm cursor-pointer"
              disabled={isEmptyState}
            >
              <Download className="w-3.5 h-3.5 text-blue-500" />
              Export Report
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {exportOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-48 bg-white border border-slate-200 rounded-md shadow-lg z-50 py-1">
                  <div className="px-3 py-1 text-[9px] font-semibold text-slate-400 uppercase tracking-widest border-b border-slate-100 mb-1">
                    Format options
                  </div>
                  <a
                    href={`/api/projects/${currentProjectId}/export/pdf`}
                    onClick={() => setExportOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-500" />
                    Download PDF Report
                  </a>
                  <a
                    href={`/api/projects/${currentProjectId}/export/excel`}
                    onClick={() => setExportOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 border-t border-slate-100 transition pt-2"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                    Download Excel Workbook
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Row 1: score dial gauge card and grid of 4 indicators */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* DATA READINESS SCORE card */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Data Readiness Score</h3>
            <Info className="w-4 h-4 text-slate-300 cursor-pointer" />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-6">
            <div className="relative flex items-center justify-center w-32 h-32 flex-shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  className="stroke-slate-100 fill-transparent"
                  strokeWidth="8"
                />
                {!isEmptyState && (
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    className={`fill-transparent transition-all duration-1000 ease-out ${
                      status === "Ready" 
                        ? "stroke-emerald-500" 
                        : status === "Review" 
                        ? "stroke-amber-500" 
                        : "stroke-rose-500"
                    }`}
                    strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-slate-900 tracking-tight">{displayScoreText}</span>
                <span className={`text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full mt-1.5 border ${
                  isEmptyState 
                    ? "bg-slate-50 text-slate-500 border-slate-200"
                    : status === "Ready" 
                    ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                    : status === "Review" 
                    ? "bg-amber-50 text-amber-600 border-amber-100" 
                    : "bg-rose-50 text-rose-600 border-rose-100"
                }`}>
                  {displayStatus}
                </span>
              </div>
            </div>

            <div className="space-y-3 flex-1 text-left w-full">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">{progressMessage}</span>
                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      isEmptyState
                        ? "bg-slate-350"
                        : status === "Ready" 
                        ? "bg-emerald-500" 
                        : status === "Review" 
                        ? "bg-amber-500" 
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${isEmptyState ? 0 : (score / scoreGoalPercent) * 100}%` }}
                  />
                </div>
              </div>

              {!isEmptyState && (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className={`font-bold flex items-center ${isPositiveDiff ? "text-emerald-600" : "text-rose-600"}`}>
                    {scoreDiffText}
                  </span>
                </div>
              )}

              {!isEmptyState && deductions && deductions.length > 0 && (
                <div className="text-[10px] text-rose-500 font-semibold bg-rose-50/50 border border-rose-100/50 px-2 py-1.5 rounded-md">
                  Projected penalty risk: {deductionCount} deduction{deductionCount > 1 ? "s" : ""} active.
                </div>
              )}

              {isEmptyState && (
                <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 border border-slate-100 px-2 py-1.5 rounded-md">
                  No evaluation snapshot exists. Add resources to activate the engine.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Cards indicator Grid */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
          {/* Card 1: KPIs Ready */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">KPIs Ready</span>
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-left">
              <h4 className="text-3xl font-black text-slate-900 tracking-tight">{displayKpisReady}</h4>
              <p className="text-[11px] text-[#8D93A5] font-semibold mt-1">
                {isEmptyState ? "0" : Math.round(((kpis?.ready || 0) / (kpis?.ready + kpis?.review + kpis?.blocked || 1)) * 100)}% of total
              </p>
            </div>
          </div>

          {/* Card 2: KPIs Blocked */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">KPIs Blocked</span>
              <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                <XCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-left">
              <h4 className="text-3xl font-black text-slate-900 tracking-tight">{displayKpisBlocked}</h4>
              <p className="text-[11px] text-[#8D93A5] font-semibold mt-1">
                {isEmptyState ? "0" : Math.round(((kpis?.blocked || 0) / (kpis?.ready + kpis?.review + kpis?.blocked || 1)) * 100)}% of total
              </p>
            </div>
          </div>

          {/* Card 3: Data Sources */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">Data Sources</span>
              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-left">
              <h4 className="text-3xl font-black text-slate-900 tracking-tight">{displaySourcesCount}</h4>
              <p className="text-[11px] text-[#8D93A5] font-semibold mt-1">Connected channels</p>
            </div>
          </div>

          {/* Card 4: Open Issues */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">Open Issues</span>
              <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-left">
              <h4 className="text-3xl font-black text-slate-900 tracking-tight">{displayOpenIssues}</h4>
              <p className="text-[11px] text-[#8D93A5] font-semibold mt-1">Gaps across metric models</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conditional Row 2 & Row 3 Layout */}
      {isEmptyState ? (
        /* Actionable Empty State Cards when onboarding is skipped but no resources exist */
        <div className="space-y-6 pt-4">
          <div className="p-4 bg-slate-50 border border-slate-200/60 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <Info className="w-4 h-4 text-slate-400" />
              Onboarding walkthrough is currently skipped. Define required metadata structures below to initiate scoring.
            </div>
            <button 
              onClick={() => {
                localStorage.removeItem(`skipOnboarding_${currentProjectId}`);
                setSkipOnboarding(false);
              }}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Resume Walkthrough Checklist
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Connect Source */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-350 transition duration-200">
              <div className="space-y-2 text-left">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Connect a Data Source</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Establish a connection to your databases or upload static local CSV files to start profiling schema coverages and analyzing values.
                </p>
              </div>
              <Link 
                href="/sources" 
                className="flex items-center justify-center gap-1.5 w-full py-2 bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Source
              </Link>
            </div>

            {/* Card 2: Create KPI */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-350 transition duration-200">
              <div className="space-y-2 text-left">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Configure Metric KPIs</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Define key metrics expressions, target readiness scores, and validation categories to compare against your ingested schemas.
                </p>
              </div>
              <Link 
                href="/kpis" 
                className="flex items-center justify-center gap-1.5 w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add KPI
              </Link>
            </div>

            {/* Card 3: Run Assessment */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-350 transition duration-200">
              <div className="space-y-2 text-left">
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Zap className="w-5 h-5 fill-current" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Run Engine Assessment</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Analyze active connection structures, execute schema checks, run synonym resolution algorithms, and compute the total score.
                </p>
              </div>
              <button 
                onClick={handleRunAssessment}
                className="flex items-center justify-center gap-1.5 w-full py-2 bg-amber-500 hover:bg-amber-650 text-xs font-bold text-white rounded-lg transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Run Now
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Render populated dashboard widgets if data has been run */
        <>
          {/* Row 2: Trend History Chart, Dimension Breakdown, and Action Center */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Trend history line chart */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[320px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Score Trend</h3>
                <span className="text-[10px] text-slate-400 bg-slate-50 px-2 py-0.5 border border-slate-100 rounded-md font-semibold">Last 30 days</span>
              </div>

              <div className="flex-1 flex items-center justify-center my-4 relative">
                {sortedRuns.length < 2 ? (
                  <div className="text-center py-6 text-slate-400 text-xs">
                    <TrendingUp className="w-8 h-8 mx-auto text-slate-250 mb-1" />
                    Awaiting multiple runs to plot timeline.
                  </div>
                ) : (
                  <div className="w-full h-full relative">
                    <svg className="w-full h-36" viewBox={`0 0 ${plotWidth} ${plotHeight}`} preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      
                      {/* Grid lines */}
                      <line x1={padding} y1={padding} x2={plotWidth - padding} y2={padding} stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3,3" />
                      <line x1={padding} y1={plotHeight / 2} x2={plotWidth - padding} y2={plotHeight / 2} stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3,3" />
                      <line x1={padding} y1={plotHeight - padding} x2={plotWidth - padding} y2={plotHeight - padding} stroke="#E2E8F0" strokeWidth="1" />

                      {/* Gradient area */}
                      <polygon points={areaPoints} fill="url(#chartGradient)" />

                      {/* Line */}
                      <polyline
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="2"
                        points={points}
                      />

                      {/* Node circles */}
                      {sortedRuns.map((run, i) => {
                        const x = padding + (i / (sortedRuns.length - 1)) * (plotWidth - padding * 2);
                        const y = plotHeight - padding - ((run.score) / 100) * (plotHeight - padding * 2);
                        return (
                          <circle
                            key={run.id}
                            cx={x}
                            cy={y}
                            r="3"
                            className="fill-white stroke-blue-500 cursor-pointer"
                            strokeWidth="1.5"
                          >
                            <title>{`Score: ${run.score.toFixed(1)}%`}</title>
                          </circle>
                        );
                      })}
                    </svg>
                  </div>
                )}
              </div>
              <div className="flex justify-between text-[9px] font-semibold text-slate-400 px-1 pt-2 border-t border-slate-100">
                <span>{sortedRuns.length > 0 ? new Date(sortedRuns[0].createdAt).toISOString().split("T")[0] : ""}</span>
                <span>{sortedRuns.length > 0 ? new Date(sortedRuns[sortedRuns.length - 1].createdAt).toISOString().split("T")[0] : ""}</span>
              </div>
            </div>

            {/* Dimension Breakdown Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[320px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Dimension Breakdown</h3>
                <Link href="/kpis" className="text-[10px] text-blue-500 font-semibold hover:underline">View details</Link>
              </div>

              <div className="space-y-4 py-3 text-left">
                {/* Schema Coverage */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Schema Coverage</span>
                    <span className="font-bold">{displayCoverageText}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${coverage}%` }} />
                  </div>
                </div>

                {/* Data Quality */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Data Quality</span>
                    <span className="font-bold">{displayHealthText}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${health}%` }} />
                  </div>
                </div>

                {/* Freshness */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Freshness</span>
                    <span className="font-bold">{displayFreshnessText}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${freshness}%` }} />
                  </div>
                </div>

                {/* KPI Mapping */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>KPI Mapping</span>
                    <span className="font-bold">{displayCoverageText}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${score}%` }} />
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 font-medium">
                Dimensions aggregate baseline audit rules
              </div>
            </div>

            {/* Action Center Widget */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[320px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Action Center</h3>
                <Link href="/action" className="text-[10px] text-blue-500 font-semibold hover:underline">View all</Link>
              </div>

              <div className="flex-1 space-y-3.5 my-3.5 text-left font-sans">
                {activeRecommendations.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-center text-slate-400 text-xs">
                    No active gaps detected. Database schema complies with all KPI requirements.
                  </div>
                ) : (
                  activeRecommendations.slice(0, 3).map((item, index) => (
                    <Link 
                      key={`${item.field}-${item.type}-${index}`} 
                      href="/action" 
                      className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-lg hover:border-slate-200 hover:bg-slate-50/80 transition"
                    >
                      <div className="space-y-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[8.5px] font-extrabold px-1.5 py-0.25 rounded border ${
                            item.severity === "HIGH" 
                              ? "bg-rose-50 text-rose-600 border-rose-100/50" 
                              : "bg-amber-50 text-amber-600 border-amber-100/50"
                          }`}>
                            {item.severity} PRIORITY
                          </span>
                        </div>
                        <h4 className="text-[11.5px] font-bold text-slate-800 leading-tight">
                          {item.type === "MISSING_SCHEMA" ? `Missing column: ${item.field}` : `${item.type.replace('_', ' ')} in ${item.field}`}
                        </h4>
                        <p className="text-[10px] text-slate-450 truncate max-w-[160px]">Blocks {item.affectedKpi}</p>
                      </div>
                      <div className="text-right flex-shrink-0 flex items-center gap-1">
                        <div className="text-[10px] text-right pr-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Suggested Fix</span>
                          <span className="font-semibold text-rose-500 text-[10.5px]">{item.suggestion}</span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-350" />
                      </div>
                    </Link>
                  ))
                )}
              </div>

              {/* AI recommendations link box */}
              <div className="p-3 bg-violet-50/40 border border-violet-100 rounded-lg flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-500" />
                  <div className="text-left leading-tight">
                    <span className="font-bold text-violet-800 block text-[10.5px]">AI Recommendation</span>
                    <span className="text-[9.5px] text-violet-500 font-medium">Mapped synonyms suggestions</span>
                  </div>
                </div>
                <Link 
                  href="/action" 
                  className="px-2.5 py-1 bg-white hover:bg-violet-50 border border-violet-200/80 text-[10px] font-bold text-violet-700 rounded-md transition shadow-xs"
                >
                  Review Suggestions
                </Link>
              </div>
            </div>
          </div>

          {/* Row 3: KPI Readiness Overview Carousel & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* KPI READINESS OVERVIEW carousel card */}
            <div className="lg:col-span-2 bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[300px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">KPI Readiness Overview</h3>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={handlePrevCarousel}
                    disabled={kpiCarouselIndex === 0}
                    className="w-7 h-7 bg-slate-50 border border-slate-200/50 hover:bg-slate-100 rounded-full flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-600" />
                  </button>
                  <button 
                    onClick={handleNextCarousel}
                    disabled={kpiCarouselIndex >= kpiResultsList.length - 4}
                    className="w-7 h-7 bg-slate-50 border border-slate-200/50 hover:bg-slate-100 rounded-full flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 py-4">
                {kpiResultsList.length === 0 ? (
                  <div className="col-span-4 text-center py-12 text-slate-400 text-xs">
                    No KPI runs history defined. Run assessment first.
                  </div>
                ) : (
                  kpiResultsList.slice(kpiCarouselIndex, kpiCarouselIndex + 4).map((kpiRes: any) => {
                    const titleText = kpiRes.kpi?.statement?.replace("Maintain ", "")?.replace("Monitor ", "")?.replace("Evaluate ", "")?.replace("Growth ", "Growth") || "Metric";
                    const kpiCircumference = 2 * Math.PI * 25;
                    const kpiOffset = kpiCircumference - (kpiRes.score / 100) * kpiCircumference;
                    
                    return (
                      <div 
                        key={kpiRes.id} 
                        className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl text-left flex flex-col justify-between min-h-[180px] shadow-xs"
                      >
                        <div>
                          <div className="flex justify-between items-start gap-1">
                            <span className="text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight font-sans">
                              {titleText}
                            </span>
                            <span className={`text-[8px] font-extrabold uppercase px-1.5 border rounded-full flex-shrink-0 ${
                              kpiRes.status === "Ready" 
                                ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                                : kpiRes.status === "Review" 
                                ? "bg-amber-50 text-amber-600 border-amber-100" 
                                : "bg-rose-50 text-rose-600 border-rose-100"
                            }`}>
                              {kpiRes.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3.5 my-3">
                          <div className="relative flex items-center justify-center w-12 h-12 flex-shrink-0">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle cx="24" cy="24" r="20" className="stroke-slate-100 fill-transparent" strokeWidth="4" />
                              <circle 
                                cx="24" 
                                cy="24" 
                                r="20" 
                                className={`fill-transparent transition-all duration-700 ${
                                  kpiRes.status === "Ready" ? "stroke-emerald-500" : kpiRes.status === "Review" ? "stroke-amber-500" : "stroke-rose-500"
                                }`} 
                                strokeWidth="4" 
                                strokeDasharray={kpiCircumference} 
                                strokeDashoffset={kpiOffset}
                                strokeLinecap="round"
                              />
                            </svg>
                            <span className="absolute text-[10.5px] font-extrabold text-slate-850">{kpiRes.score.toFixed(0)}%</span>
                          </div>
                          <span className="text-[9.5px] font-semibold text-slate-450 leading-tight">
                            {kpiRes.status === "Ready" ? "All required fields mapped" : kpiRes.status === "Review" ? "Some quality issues" : "Missing critical fields"}
                          </span>
                        </div>

                        {/* Sparkline mini graphic simulation */}
                        <div className="w-full h-6 pt-1 border-t border-slate-100">
                          <svg className="w-full h-full" viewBox="0 0 100 20">
                            <path 
                              d={kpiRes.status === "Ready" ? "M0 15 L20 12 L40 16 L60 8 L80 14 L100 5" : kpiRes.status === "Review" ? "M0 12 L20 15 L40 8 L60 14 L80 11 L100 13" : "M0 15 L20 18 L40 17 L60 19 L80 12 L100 18"}
                              fill="none" 
                              stroke={kpiRes.status === "Ready" ? "#10b981" : kpiRes.status === "Review" ? "#f59e0b" : "#f43f5e"} 
                              strokeWidth="1.5" 
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Recent Activity Card */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[300px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Recent Activity</h3>
                <span className="text-[9.5px] text-slate-400 font-semibold cursor-pointer hover:underline">View all</span>
              </div>

              <div className="flex-1 space-y-4 my-4 text-left">
                {historyRuns.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-center text-slate-400 text-xs">
                    No activity logged.
                  </div>
                ) : (
                  historyRuns.slice(0, 4).map((run: any, idx: number) => {
                    const dateObj = new Date(run.createdAt);
                    const timeText = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    
                    return (
                      <div key={run.id} className="flex gap-3 text-xs leading-normal">
                        <div className="flex flex-col items-center flex-shrink-0">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                            run.status === "Ready" ? "bg-emerald-50 text-emerald-600" : run.status === "Review" ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
                          }`}>
                            {run.status === "Ready" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                          </div>
                          {idx < 3 && <div className="w-0.5 bg-slate-100 h-8 mt-1.5" />}
                        </div>
                        
                        <div className="flex-1">
                          <span className="font-semibold text-slate-800 block">Assessment completed</span>
                          <span className="text-[10px] text-slate-450 mt-0.5 block">Project audit score resolved: <span className="font-bold text-slate-700">{run.score.toFixed(1)}% ({run.status})</span></span>
                        </div>
                        
                        <span className="text-[10px] text-slate-400 font-mono flex-shrink-0 pt-0.5">{timeText}</span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

          </div>
        </>
      )}
    </div>
  );
}
