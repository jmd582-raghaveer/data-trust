"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Target, 
  Activity, 
  Zap, 
  Eye, 
  Plug, 
  FileText, 
  Bell, 
  Settings, 
  ShieldCheck,
  ChevronDown
} from "lucide-react";

const NAV_ITEMS = [
  { name: "Overview", href: "/", icon: LayoutDashboard },
  { name: "KPI Readiness", href: "/kpis", icon: Target },
  { name: "Action Center", href: "/action", icon: Zap },
  { name: "Data Health", href: "/health", icon: Activity },
  { name: "Data Preview", href: "/preview", icon: Eye },
  { name: "Reports", href: "/reports", icon: FileText, isDisabled: true },
  { name: "Sources", href: "/sources", icon: Plug },
  { name: "Alerts", href: "/alerts", icon: Bell, isDisabled: true },
  { name: "Settings", href: "/settings", icon: Settings, isDisabled: true }
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#0B1225] border-r border-[#15203E] text-[#8D93A5] flex flex-col h-screen select-none justify-between">
      <div>
        {/* Brand logo */}
        <div className="flex items-center gap-2 px-6 py-5 border-b border-[#15203E]">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 flex items-center justify-center border border-[#2563EB]/25 text-[#3B82F6]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg text-white tracking-tight">DataTrust</span>
        </div>

        {/* Navigation items */}
        <nav className="py-6 px-4 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            
            if (item.isDisabled) {
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium cursor-not-allowed opacity-40 hover:bg-transparent"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-[#4A5568]" />
                    <span>{item.name}</span>
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition relative ${
                  isActive
                    ? "bg-[#131F3D] text-white border-l-4 border-[#2563EB]"
                    : "hover:bg-[#131F3D]/40 hover:text-zinc-200 border-l-4 border-transparent"
                }`}
              >
                <Icon className={`w-4.5 h-4.5 ${isActive ? "text-[#3B82F6]" : "text-[#4A5568]"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#15203E] space-y-4">
        {/* Current Plan Badge */}
        <div className="p-3 bg-[#111A35] border border-[#192750] rounded-lg">
          <span className="text-[10px] text-zinc-500 font-semibold block uppercase tracking-wider">Current Plan</span>
          <span className="text-xs font-bold text-violet-400 mt-1 block">Enterprise</span>
        </div>

        {/* Profile Card */}
        <div className="flex items-center justify-between p-2 rounded-lg hover:bg-[#131F3D]/50 transition cursor-pointer">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src="/avatar.png" 
              alt="Ananya Rao" 
              className="w-8 h-8 rounded-full border border-[#192750]"
            />
            <div className="flex flex-col text-left">
              <span className="text-xs font-bold text-white leading-tight">Ananya Rao</span>
              <span className="text-[10px] text-zinc-550">Data Analyst</span>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-zinc-500" />
        </div>
      </div>
    </aside>
  );
}

