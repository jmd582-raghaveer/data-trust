"use client";

import { useState, useEffect } from "react";
import { FolderKanban, ChevronDown } from "lucide-react";

interface ProjectSelectorProps {
  onSelectProject: (id: string) => void;
  currentProjectId?: string;
}

export default function ProjectSelector({ onSelectProject, currentProjectId }: ProjectSelectorProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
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
  }, [onSelectProject, currentProjectId]);

  const currentProject = projects.find((p) => p.id === currentProjectId);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200/80 text-sm text-slate-700 rounded-md hover:bg-slate-50 transition shadow-sm cursor-pointer"
      >
        <FolderKanban className="w-4 h-4 text-blue-500" />
        <span className="truncate max-w-[150px] font-medium text-slate-800">
          {currentProject ? currentProject.name : "Select Project..."}
        </span>
        <div className="flex items-center gap-1 ml-2 bg-emerald-500/10 text-emerald-600 px-1.5 py-0.5 rounded-full text-[9px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Active
        </div>
        <ChevronDown className="w-4 h-4 ml-1 text-slate-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-md shadow-lg z-50 py-1">
            <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              Projects
            </div>
            {projects.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400">No projects found</div>
            ) : (
              projects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => {
                    onSelectProject(project.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition flex flex-col gap-0.5 ${
                    project.id === currentProjectId ? "text-blue-600 bg-blue-50/50" : "text-slate-600"
                  }`}
                >
                  <span className="font-semibold">{project.name}</span>
                  <span className="text-[10px] text-slate-400">Status: {project.status}</span>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
