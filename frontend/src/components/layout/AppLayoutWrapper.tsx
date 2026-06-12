"use client";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { useProject } from "@/context/ProjectContext";

export default function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
  const { currentProjectId, setCurrentProjectId } = useProject();

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <Sidebar />
      <div className="flex flex-col flex-1 h-full overflow-hidden">
        <Topbar
          onSelectProject={setCurrentProjectId}
          currentProjectId={currentProjectId}
        />
        <main className="flex-1 overflow-y-auto bg-[#F8F9FC] p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
