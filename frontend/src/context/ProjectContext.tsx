"use client";

import { createContext, useContext, useState, ReactNode } from "react";

interface ProjectContextType {
  currentProjectId: string | undefined;
  setCurrentProjectId: (id: string) => void;
  refreshKey: number;
  triggerRefresh: () => void;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [currentProjectId, setCurrentProjectId] = useState<string | undefined>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("currentProjectId") || undefined;
    }
    return undefined;
  });

  const selectProject = (id: string) => {
    setCurrentProjectId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem("currentProjectId", id);
    }
  };

  const triggerRefresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <ProjectContext.Provider
      value={{
        currentProjectId,
        setCurrentProjectId: selectProject,
        refreshKey,
        triggerRefresh,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
}

