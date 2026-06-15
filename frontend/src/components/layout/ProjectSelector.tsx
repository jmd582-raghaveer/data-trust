"use client";

import { useState, useEffect } from "react";
import { 
  Folder, 
  ShoppingCart, 
  Landmark, 
  TrendingUp, 
  ChevronDown, 
  Plus, 
  Star, 
  Loader2,
  X,
  Sparkles,
  Info
} from "lucide-react";

interface ProjectSelectorProps {
  onSelectProject: (id: string) => void;
  currentProjectId?: string;
}

const TEMPLATE_PREVIEWS: Record<string, {
  label: string;
  sampleFile: string;
  expectedSources: number;
  expectedKPIs: number;
  kpis: string[];
}> = {
  BLANK: {
    label: "Blank Project",
    sampleFile: "None (Create custom connections)",
    expectedSources: 0,
    expectedKPIs: 0,
    kpis: []
  },
  ECOMMERCE: {
    label: "Ecommerce Audit",
    sampleFile: "ecommerce_readiness_audit_large.csv",
    expectedSources: 1,
    expectedKPIs: 5,
    kpis: ["Total Revenue", "Average Order Value", "Customer Satisfaction", "Return Rate", "Customer Churn"]
  },
  FINANCE: {
    label: "Finance Readiness",
    sampleFile: "finance_readiness_sample.csv",
    expectedSources: 1,
    expectedKPIs: 4,
    kpis: ["Gross Margin", "Revenue Growth", "Operating Expense Ratio", "Cash Flow Coverage"]
  },
  CUSTOMER_ANALYTICS: {
    label: "Customer Analytics",
    sampleFile: "customer_analytics_sample.csv",
    expectedSources: 1,
    expectedKPIs: 5,
    kpis: ["Customer Retention", "Customer Lifetime Value", "Churn Rate", "CSAT", "NPS"]
  }
};

export function getProjectIcon(template?: string) {
  switch (template) {
    case "ECOMMERCE": return ShoppingCart;
    case "FINANCE": return Landmark;
    case "CUSTOMER_ANALYTICS": return TrendingUp;
    default: return Folder;
  }
}

export default function ProjectSelector({ onSelectProject, currentProjectId }: ProjectSelectorProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [industry, setIndustry] = useState("OTHER");
  const [environment, setEnvironment] = useState("DEV");
  const [template, setTemplate] = useState("BLANK");
  const [targetReadiness, setTargetReadiness] = useState(90);
  const [isFavorite, setIsFavorite] = useState(false);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const loadProjects = () => {
    fetch("/api/projects")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setProjects(data);
          // Auto-select first project if none is active
          if (data.length > 0 && !currentProjectId) {
            onSelectProject(data[0].id);
          }
        }
      })
      .catch((err) => console.error("Failed to load projects:", err));
  };

  useEffect(() => {
    loadProjects();
  }, [currentProjectId]);

  const currentProject = projects.find((p) => p.id === currentProjectId);

  // Split projects logically
  const favoriteProjects = projects.filter((p) => p.isFavorite);
  const recentProjects = projects
    .filter((p) => !p.isFavorite)
    .sort((a, b) => new Date(b.lastViewedAt || 0).getTime() - new Date(a.lastViewedAt || 0).getTime())
    .slice(0, 3);
  
  // All other projects (alphabetical)
  const favoriteIds = new Set(favoriteProjects.map((p) => p.id));
  const recentIds = new Set(recentProjects.map((p) => p.id));
  const otherProjects = projects
    .filter((p) => !favoriteIds.has(p.id) && !recentIds.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  const formatViewedTime = (dateStr?: string) => {
    if (!dateStr) return "Never viewed";
    const delta = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(delta / 60000);
    if (mins < 1) return "Viewed just now";
    if (mins < 60) return `Viewed ${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Viewed ${hours}h ago`;
    return `Viewed ${new Date(dateStr).toISOString().split("T")[0]}`;
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setSubmitError("Project name is required.");
      return;
    }
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          industry,
          environment,
          template,
          targetReadiness,
          isFavorite
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create project");
      }

      const newProj = await res.json();
      setIsModalOpen(false);
      setName("");
      setDescription("");
      setIndustry("OTHER");
      setEnvironment("DEV");
      setTemplate("BLANK");
      setTargetReadiness(90);
      setIsFavorite(false);
      
      // Reload projects and select the new one
      loadProjects();
      onSelectProject(newProj.id);
    } catch (err: any) {
      setSubmitError(err.message || "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleFavorite = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/projects/${id}/favorite`, { method: "POST" });
      if (res.ok) {
        loadProjects();
      }
    } catch (err) {
      console.error("Failed to toggle favorite:", err);
    }
  };

  const SelectedIcon = getProjectIcon(currentProject?.template);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 px-3.5 py-2 bg-white border border-slate-200/80 text-sm text-slate-700 rounded-md hover:bg-slate-50 transition shadow-sm cursor-pointer select-none"
      >
        <SelectedIcon className="w-4 h-4 text-blue-500 fill-blue-50/10" />
        <span className="truncate max-w-[150px] font-semibold text-slate-800">
          {currentProject ? currentProject.name : "Select Project..."}
        </span>
        {currentProject && (
          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100/30">
            {currentProject.environment}
          </span>
        )}
        <ChevronDown className="w-4 h-4 ml-1 text-slate-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 mt-2 w-72 bg-white border border-slate-200/80 rounded-lg shadow-xl z-50 py-1.5 select-none animate-[slideDown_0.15s_ease-out]">
            
            {/* Header */}
            <div className="px-3.5 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 flex items-center justify-between pb-1.5 mb-1">
              <span>Switch Project</span>
              <Folder className="w-3.5 h-3.5 text-slate-350" />
            </div>

            <div className="max-h-[300px] overflow-y-auto">
              {/* FAVORITES */}
              {favoriteProjects.length > 0 && (
                <div className="mb-2">
                  <div className="px-3.5 py-1 text-[9px] font-extrabold text-amber-500 uppercase tracking-wider flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-400 stroke-amber-500" />
                    Favorites
                  </div>
                  {favoriteProjects.map((p) => {
                    const Icon = getProjectIcon(p.template);
                    return (
                      <div
                        key={p.id}
                        onClick={() => { onSelectProject(p.id); setIsOpen(false); }}
                        className={`w-full text-left px-3.5 py-2 text-xs hover:bg-slate-50 transition flex items-center justify-between cursor-pointer ${
                          p.id === currentProjectId ? "bg-blue-50/50 text-blue-600 font-semibold" : "text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                          <span className="truncate">{p.name}</span>
                        </div>
                        <button onClick={(e) => toggleFavorite(e, p.id)} className="text-amber-400 hover:text-slate-400 p-0.5">
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* RECENTS */}
              {recentProjects.length > 0 && (
                <div className="mb-2">
                  <div className="px-3.5 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    Recent Projects
                  </div>
                  {recentProjects.map((p) => {
                    const Icon = getProjectIcon(p.template);
                    return (
                      <div
                        key={p.id}
                        onClick={() => { onSelectProject(p.id); setIsOpen(false); }}
                        className={`w-full text-left px-3.5 py-2 text-xs hover:bg-slate-50 transition flex items-center justify-between cursor-pointer ${
                          p.id === currentProjectId ? "bg-blue-50/50 text-blue-600 font-semibold" : "text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <div className="flex flex-col truncate">
                            <span className="truncate">{p.name}</span>
                            <span className="text-[9px] text-slate-400">{formatViewedTime(p.lastViewedAt)}</span>
                          </div>
                        </div>
                        <button onClick={(e) => toggleFavorite(e, p.id)} className="text-slate-300 hover:text-amber-400 p-0.5">
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ALL PROJECTS */}
              {otherProjects.length > 0 && (
                <div className="mb-1">
                  <div className="px-3.5 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    All Projects
                  </div>
                  {otherProjects.map((p) => {
                    const Icon = getProjectIcon(p.template);
                    return (
                      <div
                        key={p.id}
                        onClick={() => { onSelectProject(p.id); setIsOpen(false); }}
                        className={`w-full text-left px-3.5 py-2 text-xs hover:bg-slate-50 transition flex items-center justify-between cursor-pointer ${
                          p.id === currentProjectId ? "bg-blue-50/50 text-blue-600 font-semibold" : "text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{p.name}</span>
                        </div>
                        <button onClick={(e) => toggleFavorite(e, p.id)} className="text-slate-300 hover:text-amber-400 p-0.5">
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom button */}
            <div className="border-t border-slate-100 mt-1.5 pt-1.5 px-2">
              <button
                onClick={() => { setIsOpen(false); setIsModalOpen(true); }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 hover:text-blue-700 font-bold text-xs rounded-md transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create New Project
              </button>
            </div>

          </div>
        </>
      )}

      {/* CREATE PROJECT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm select-none">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full mx-4 shadow-2xl flex flex-col overflow-hidden animate-[slideUp_0.2s_ease-out]">
            
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-500" />
                <h2 className="text-sm font-bold text-slate-800">Create New Project</h2>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 transition p-1 hover:bg-slate-100 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="flex flex-col md:flex-row flex-1 overflow-y-auto">
              {/* Form Inputs (Left) */}
              <div className="flex-1 p-6 space-y-4 border-r border-slate-100">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Project Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. E-Commerce Readiness Audit"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-md text-xs focus:outline-none focus:border-blue-500 transition text-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Description</label>
                  <textarea
                    placeholder="Audit customer, revenue and operational readiness..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-md text-xs focus:outline-none focus:border-blue-500 transition text-slate-800 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Industry</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200/80 rounded-md text-xs focus:outline-none focus:border-blue-500 transition text-slate-700 font-semibold"
                    >
                      <option value="ECOMMERCE">Ecommerce</option>
                      <option value="FINANCE">Finance</option>
                      <option value="TECHNOLOGY">Technology</option>
                      <option value="HEALTHCARE">Healthcare</option>
                      <option value="RETAIL">Retail</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Environment</label>
                    <div className="flex gap-1 bg-slate-50 border border-slate-200/85 p-0.75 rounded-md h-8.5">
                      {["DEV", "QA", "PROD"].map((env) => (
                        <button
                          key={env}
                          type="button"
                          onClick={() => setEnvironment(env)}
                          className={`flex-1 text-[10px] font-bold rounded transition cursor-pointer ${
                            environment === env 
                              ? "bg-white text-slate-800 shadow-xs border border-slate-200/50" 
                              : "text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          {env}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                    <span>Target Readiness Score</span>
                    <span className="font-mono text-xs font-black text-blue-600">{targetReadiness}%</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min="50"
                      max="98"
                      value={targetReadiness}
                      onChange={(e) => setTargetReadiness(Number(e.target.value))}
                      className="flex-1 accent-blue-500 h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                </div>

                {/* Templates Selector */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Project Template</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "BLANK", title: "Blank Project", desc: "No default data/KPIs" },
                      { id: "ECOMMERCE", title: "Ecommerce Audit", desc: "Seeded sales & operational metrics" },
                      { id: "FINANCE", title: "Finance Readiness", desc: "Gross margins & cash flows" },
                      { id: "CUSTOMER_ANALYTICS", title: "Customer Analytics", desc: "CSAT, churn & retention tracking" }
                    ].map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplate(tpl.id)}
                        className={`p-3 text-left border rounded-lg transition flex flex-col gap-0.5 cursor-pointer ${
                          template === tpl.id 
                            ? "border-blue-500 bg-blue-50/20 shadow-xs" 
                            : "border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/40"
                        }`}
                      >
                        <span className="text-[11px] font-bold text-slate-800">{tpl.title}</span>
                        <span className="text-[9.5px] text-slate-400 line-clamp-1 leading-normal">{tpl.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Template Preview (Right) */}
              <div className="w-full md:w-64 bg-slate-50/50 p-6 flex flex-col justify-between text-left">
                <div>
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-1.5 mb-3">
                    Template Configuration
                  </h3>
                  
                  {template ? (
                    <div className="space-y-4">
                      <div>
                        <span className="text-xs font-black text-slate-800 tracking-tight block">
                          {TEMPLATE_PREVIEWS[template].label}
                        </span>
                        <span className="text-[10px] text-slate-450 mt-1 block">
                          Expected Sources: <span className="font-bold text-slate-700">{TEMPLATE_PREVIEWS[template].expectedSources}</span>
                        </span>
                        <span className="text-[10px] text-slate-450 block">
                          Expected KPIs: <span className="font-bold text-slate-700">{TEMPLATE_PREVIEWS[template].expectedKPIs}</span>
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[9.5px] font-bold text-slate-400 block">Seeded Baseline KPIs</span>
                        {TEMPLATE_PREVIEWS[template].kpis.length === 0 ? (
                          <span className="text-[10px] text-slate-400 italic">No template KPIs will be pre-seeded.</span>
                        ) : (
                          <ul className="space-y-1">
                            {TEMPLATE_PREVIEWS[template].kpis.map((kpi, idx) => (
                              <li key={idx} className="text-[10px] text-slate-650 flex items-start gap-1">
                                <span className="text-blue-500 text-[11px] select-none leading-none">•</span>
                                <span>{kpi}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="p-2.5 bg-white border border-slate-100 rounded-md">
                        <div className="flex items-center gap-1.5 text-[9px] font-extrabold text-blue-600 uppercase mb-1">
                          <Info className="w-3 h-3 flex-shrink-0" />
                          Demo Dataset
                        </div>
                        <span className="text-[9.5px] font-mono text-slate-500 break-all leading-relaxed">
                          {TEMPLATE_PREVIEWS[template].sampleFile}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 text-xs text-center py-12">
                      Select a project template to preview seeded parameters.
                    </div>
                  )}
                </div>

                <div className="pt-6 mt-4 border-t border-slate-100/60 space-y-3.5">
                  {submitError && (
                    <div className="text-[10px] text-rose-500 font-semibold bg-rose-50 border border-rose-100 p-2 rounded">
                      {submitError}
                    </div>
                  )}
                  
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 py-2 bg-slate-100 hover:bg-slate-200/80 border border-slate-200/50 text-slate-700 font-bold text-xs rounded-md transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-md transition flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-blue-400"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        "Create Project"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
}
