"use client";

import { useState } from "react";
import ProjectSelector from "./ProjectSelector";
import { useProject } from "@/context/ProjectContext";
import { Play, Loader2, CheckCircle2, AlertCircle, Search, Bell, Zap } from "lucide-react";

interface TopbarProps {
  onSelectProject: (id: string) => void;
  currentProjectId?: string;
}

export default function Topbar({ onSelectProject, currentProjectId }: TopbarProps) {
  const { triggerRefresh } = useProject();
  const [isRunning, setIsRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const runAssessment = async () => {
    if (!currentProjectId) return;
    setIsRunning(true);
    setError(null);
    setSuccess(false);
    
    const steps = [
      "Connecting to data source...",
      "Discovering schema columns...",
      "Profiling data health parameters...",
      "Calculating semantic KPI scores...",
      "Writing run history to database..."
    ];

    let currentStep = 0;
    setStatusMessage(steps[0]);

    const interval = setInterval(() => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        setStatusMessage(steps[currentStep]);
      }
    }, 450);

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/run`, {
        method: "POST",
      });

      clearInterval(interval);

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Assessment failed to complete.");
      }

      setStatusMessage("Assessment complete!");
      setSuccess(true);
      triggerRefresh();
      
      // Keep success message open for a bit
      setTimeout(() => {
        setIsRunning(false);
        setSuccess(false);
      }, 1000);
    } catch (err: any) {
      clearInterval(interval);
      setError(err.message || "An unexpected error occurred.");
    }
  };

  return (
    <>
      <header className="h-16 border-b border-slate-100 bg-white px-8 flex items-center justify-between z-30 select-none">
        <div>
          <ProjectSelector
            onSelectProject={onSelectProject}
            currentProjectId={currentProjectId}
          />
        </div>

        <div className="flex items-center gap-6">
          {/* Search Bar */}
          <div className="relative hidden md:block">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-slate-400" />
            </span>
            <input
              type="text"
              placeholder="Search KPI, issues, sources..."
              className="pl-9 pr-4 py-1.5 w-64 bg-slate-50/60 border border-slate-200/80 rounded-md text-xs text-slate-700 placeholder-slate-400 focus:outline-none transition"
              disabled
            />
          </div>

          {/* Notifications Bell */}
          <div className="relative cursor-pointer text-slate-450 hover:text-slate-600 transition">
            <Bell className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[8px] font-bold text-white">
              3
            </span>
          </div>

          {currentProjectId && (
            <button
              onClick={runAssessment}
              disabled={isRunning}
              className="flex items-center gap-2 px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-100 disabled:text-slate-400 text-xs font-semibold text-white rounded-md transition shadow-sm cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              Run Assessment
            </button>
          )}
        </div>
      </header>

      {/* Loading Modal / Overlay */}
      {isRunning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm select-none">
          <div className="bg-zinc-950 border border-zinc-900 rounded-lg p-8 max-w-sm w-full text-center space-y-6 shadow-2xl">
            {error ? (
              <>
                <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-500">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">Assessment Failed</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{error}</p>
                </div>
                <button
                  onClick={() => setIsRunning(false)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-xs font-semibold text-zinc-300 rounded-md transition w-full"
                >
                  Close Window
                </button>
              </>
            ) : success ? (
              <>
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-500">
                  <CheckCircle2 className="w-6 h-6 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-white">Success</h3>
                  <p className="text-xs text-zinc-400 font-mono">Database state updated</p>
                </div>
              </>
            ) : (
              <>
                <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                  <Loader2 className="w-8 h-8 text-violet-500 animate-spin absolute" />
                  <span className="w-2 h-2 rounded-full bg-violet-400 animate-ping" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">DataTrust Profiler</h3>
                  <p className="text-xs text-zinc-400 font-mono animate-pulse">{statusMessage}</p>
                </div>
                <div className="h-1 bg-zinc-900 rounded-full overflow-hidden">
                  <div className="h-full bg-violet-600 animate-[loading_2s_infinite_linear] w-1/3 rounded-full" />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

