"use client";

import { useState, useEffect } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  Table, 
  AlertTriangle, 
  Search,
  Eye,
  Info,
  RefreshCw
} from "lucide-react";

export default function PreviewPage() {
  const { currentProjectId, refreshKey } = useProject();
  const [sources, setSources] = useState<any[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<{ headers: string[]; rows: any[] }>({ headers: [], rows: [] });
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightNulls, setHighlightNulls] = useState(true);

  // Load sources list for the selector
  useEffect(() => {
    if (!currentProjectId) return;
    setLoading(true);
    fetch(`/api/projects/${currentProjectId}/sources`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setSources(data);
          if (data.length > 0) {
            setSelectedSourceId(data[0].id);
          } else {
            setSelectedSourceId("");
            setLoading(false);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load sources:", err);
        setLoading(false);
      });
  }, [currentProjectId]);

  const fetchPreview = async () => {
    if (!currentProjectId || !selectedSourceId) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${currentProjectId}/preview?sourceId=${selectedSourceId}`);
      if (!res.ok) {
        const errText = await res.json().catch(() => ({}));
        throw new Error(errText.error || "Failed to load database preview.");
      }
      const previewData = await res.json();
      setData(previewData);
    } catch (err: any) {
      console.error("Failed to load data preview:", err);
      setError(err.message || "Could not retrieve raw dataset rows.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSourceId) {
      fetchPreview();
    }
  }, [selectedSourceId, refreshKey]);

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center max-w-md mx-auto font-sans text-slate-800">
        <AlertTriangle className="w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-800">No Project Active</h2>
        <p className="text-sm text-slate-500 mt-2">
          Please select a project from the dropdown in the header to preview connected datasets.
        </p>
      </div>
    );
  }

  if (loading && sources.length > 0 && !data.headers.length) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center text-slate-400 select-none font-sans">
        <div className="animate-pulse text-xs flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
          Loading table preview sheet...
        </div>
      </div>
    );
  }

  // Filter rows based on search term (across all cell values)
  const filteredRows = data.rows.filter((row) => {
    if (!searchTerm) return true;
    return data.headers.some((header) => {
      const val = row[header];
      return val !== null && String(val).toLowerCase().includes(searchTerm.toLowerCase());
    });
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800">
      
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-left">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Eye className="w-6 h-6 text-blue-600" />
            Dataset Preview
          </h1>
          <p className="text-xs text-slate-450 mt-0.5">
            Raw rows inspection grid. Identifies missing records and structural schema alignments.
          </p>
        </div>
        
        <div className="flex items-center gap-3 self-start sm:self-auto">
          {sources.length > 0 && (
            <select
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="bg-white border border-slate-200/80 rounded-md px-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition cursor-pointer"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.type})</option>
              ))}
            </select>
          )}

          <button
            onClick={fetchPreview}
            disabled={!selectedSourceId}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200/80 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 rounded-md shadow-xs transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload Raw Data
          </button>
        </div>
      </div>

      {sources.length === 0 ? (
        <div className="bg-white border border-slate-200/60 rounded-xl p-16 text-center text-slate-450 shadow-sm">
          <Table className="w-12 h-12 mx-auto text-slate-300 mb-4" />
          <h3 className="text-sm font-semibold text-slate-800 font-sans">No Data Sources Connected</h3>
          <p className="text-xs text-slate-450 mt-2 max-w-md mx-auto leading-relaxed">
            There are no active data sources connected to this project. Head to the **Sources** configuration page to connect databases or import CSV files.
          </p>
        </div>
      ) : error ? (
        <div className="bg-white border border-slate-200/60 rounded-xl p-12 text-center text-slate-450 shadow-sm">
          <AlertTriangle className="w-10 h-10 mx-auto text-rose-500 mb-3" />
          <h3 className="text-sm font-semibold text-slate-800">Preview Unavailable</h3>
          <p className="text-xs text-rose-500 bg-rose-50/50 border border-rose-100 rounded-lg p-3 mt-2 max-w-md mx-auto font-mono">{error}</p>
        </div>
      ) : (
        <>
          {/* Filters and Search Row */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:max-w-xs text-left">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search cell values..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200/80 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-700 placeholder-slate-450 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition"
              />
            </div>

            <div className="flex items-center justify-between md:justify-end gap-6 w-full md:w-auto text-xs text-slate-500">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={highlightNulls}
                  onChange={(e) => setHighlightNulls(e.target.checked)}
                  className="w-3.5 h-3.5 bg-slate-50 border-slate-200/80 rounded text-blue-600 focus:ring-blue-500 focus:ring-offset-white"
                />
                <span>Highlight missing values (red)</span>
              </label>

              <span className="font-mono text-[10px] text-slate-400">
                Showing {filteredRows.length} of {data.rows.length} rows (limit: 50)
              </span>
            </div>
          </div>

          {/* Grid spreadsheet container */}
          <div className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden text-left">
            {data.headers.length === 0 ? (
              <div className="p-16 text-center text-slate-400 space-y-3">
                <Table className="w-10 h-10 mx-auto text-slate-350 mb-2" />
                <p className="text-xs">No columns to preview. Check if CSV file is empty.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4 border-r border-slate-100 w-12 text-center text-slate-400 bg-slate-50/80 select-none">#</th>
                      {data.headers.map((header) => (
                        <th key={header} className="py-3 px-4 border-r border-slate-100 font-semibold text-slate-600">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredRows.map((row, index) => (
                      <tr key={row.id || index} className="hover:bg-slate-50/30 transition">
                        <td className="py-2.5 px-4 border-r border-slate-100 text-center text-slate-450 font-bold bg-slate-50/40 select-none">
                          {index + 1}
                        </td>
                        {data.headers.map((header) => {
                          const val = row[header];
                          const isNull = val === null || val === undefined || val === "" || String(val).toLowerCase() === "nan";
                          return (
                            <td 
                              key={header} 
                              className={`py-2.5 px-4 border-r border-slate-100 ${
                                isNull && highlightNulls 
                                  ? "bg-rose-50 text-rose-600 font-semibold border-r border-slate-100" 
                                  : ""
                              }`}
                            >
                              {isNull ? "null" : String(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          
          <div className="p-4 bg-white border border-slate-200/60 rounded-xl flex items-start gap-2.5 text-xs text-slate-500 shadow-sm">
            <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Data preview provides direct observation of the raw dataset columns stored inside the project connector. This helps audit if pandas profiles align with the sheet values.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
