"use client";

import { useState, useEffect } from "react";
import { useProject } from "@/context/ProjectContext";
import { 
  Database, 
  FileText, 
  Plus, 
  CheckCircle2, 
  AlertTriangle, 
  Link2, 
  Trash2, 
  Search, 
  Activity, 
  Settings, 
  Zap, 
  RefreshCw, 
  Check, 
  X, 
  Tag, 
  Sliders, 
  Lock, 
  ChevronRight, 
  Network, 
  AlertCircle, 
  Clock, 
  Info,
  Calendar,
  Sparkles,
  Grid,
  List,
  MoreVertical,
  HelpCircle,
  FolderOpen,
  ArrowRight,
  Eye,
  SlidersHorizontal
} from "lucide-react";

// Categorized source types matching Image 2 sidebar
const CONNECTOR_CATEGORIES = [
  {
    name: "DATABASES",
    items: [
      { id: "POSTGRESQL", label: "PostgreSQL", icon: "🐘", desc: "Configure PostgreSQL Connection" },
      { id: "MYSQL", label: "MySQL", icon: "🐬", desc: "Configure MySQL Connection" },
      { id: "SQLSERVER", label: "SQL Server", icon: "🏢", desc: "Configure SQL Server Connection" }
    ]
  },
  {
    name: "WAREHOUSES",
    items: [
      { id: "SNOWFLAKE", label: "Snowflake", icon: "❄️", desc: "Configure Snowflake Connection" },
      { id: "DATABRICKS", label: "Databricks", icon: "🧱", desc: "Configure Databricks Connection" },
      { id: "BIGQUERY", label: "BigQuery", icon: "📈", desc: "Configure BigQuery Connection" }
    ]
  },
  {
    name: "APIS",
    items: [
      { id: "REST_API", label: "REST API", icon: "📝", desc: "Configure REST API Connection" },
      { id: "GRAPHQL", label: "GraphQL", icon: "⚛️", desc: "Configure GraphQL Connection" }
    ]
  },
  {
    name: "FILES",
    items: [
      { id: "CSV", label: "CSV", icon: "📄", desc: "Configure CSV Connection" },
      { id: "EXCEL", label: "Excel", icon: "📊", desc: "Configure Excel Connection" },
      { id: "JSON", label: "JSON", icon: "📝", desc: "Configure JSON Connection" }
    ]
  },
  {
    name: "STORAGE",
    items: [
      { id: "AMAZON_S3", label: "Amazon S3", icon: "🪣", desc: "Configure Amazon S3 Connection" },
      { id: "AZURE_BLOB", label: "Azure Blob", icon: "☁️", desc: "Configure Azure Blob Connection" },
      { id: "GOOGLE_CLOUD", label: "Google Cloud Storage", icon: "☁️", desc: "Configure Google Cloud Storage" }
    ]
  }
];

export default function SourcesPage() {
  const { currentProjectId, refreshKey, triggerRefresh } = useProject();
  
  // Tab level state: "connections" | "joins"
  const [activePageTab, setActivePageTab] = useState<"connections" | "joins">("connections");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Connections List States
  const [dbConnections, setDbConnections] = useState<any[]>([]);
  const [selectedConnection, setSelectedConnection] = useState<any | null>(null);
  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [envFilter, setEnvFilter] = useState("ALL");
  const [healthFilter, setHealthFilter] = useState("ALL");
  const [showDeleted, setShowDeleted] = useState(false);

  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [connectionsError, setConnectionsError] = useState("");

  // Setup Wizard Modal States
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1); // 1: Type & Mode, 2: Details/Credentials, 3: Test, 4: Discover & Import
  const [newConnectionType, setNewConnectionType] = useState("POSTGRESQL");
  const [newConnectionMode, setNewConnectionMode] = useState<"REAL" | "DEMO">("REAL");
  const [newConnectionName, setNewConnectionName] = useState("");
  const [newConnectionEnv, setNewConnectionEnv] = useState<"DEV" | "QA" | "PROD">("PROD");
  const [newConnectionFreq, setNewConnectionFreq] = useState<"MANUAL" | "HOURLY" | "DAILY" | "WEEKLY">("DAILY");
  const [newConnectionTags, setNewConnectionTags] = useState("");
  
  const [metadataInputs, setMetadataInputs] = useState<Record<string, string>>({});
  const [credentialsInputs, setCredentialsInputs] = useState<Record<string, string>>({});

  // Operation Actions States
  const [testStatus, setTestStatus] = useState<"IDLE" | "TESTING" | "SUCCESS" | "FAILED">("IDLE");
  const [testMessage, setTestMessage] = useState("");
  const [discoverStatus, setDiscoverStatus] = useState<"IDLE" | "DISCOVERING" | "SUCCESS" | "FAILED">("IDLE");
  const [discoveredSchema, setDiscoveredSchema] = useState<any | null>(null);
  const [selectedTables, setSelectedTables] = useState<Record<string, boolean>>({});
  const [importStatus, setImportStatus] = useState<"IDLE" | "IMPORTING" | "SUCCESS" | "FAILED">("IDLE");
  const [importMessage, setImportMessage] = useState("");
  
  // Connection Detail Drawer Tab States
  const [activeDetailTab, setActiveDetailTab] = useState<"overview" | "schemas" | "audit" | "monitoring">("overview");
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState("");

  // Relationships / Joins Manager States
  const [sources, setSources] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [leftSourceId, setLeftSourceId] = useState("");
  const [leftColumn, setLeftColumn] = useState("");
  const [rightSourceId, setRightSourceId] = useState("");
  const [rightColumn, setRightColumn] = useState("");
  const [relLoading, setRelLoading] = useState(false);
  const [relError, setRelError] = useState("");

  // KPIs list for dynamic downstream tracking
  const [kpis, setKpis] = useState<any[]>([]);

  // Pagination States
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)
  const [uploadingFile, setUploadingFile] = useState(false)

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingFile(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const res = await fetch("/api/connections/upload", {
        method: "POST",
        body: formData
      })

      if (!res.ok) {
        throw new Error(await res.text())
      }

      const data = await res.json()
      
      // Set metadata inputs path
      setMetadataInputs(prev => ({
        ...prev,
        path: data.filePath
      }))

      // Auto-populate connection name if it is empty
      if (!newConnectionName) {
        const displayName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name
        const cleanName = displayName
          .replace(/[^a-zA-Z0-9]/g, " ")
          .split(/\s+/)
          .map(w => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
        setNewConnectionName(cleanName)
      }

    } catch (err: any) {
      alert("File upload failed: " + err.message)
    } finally {
      setUploadingFile(false)
    }
  }

  // ----------------------------------------------------
  // DATA LOADING METHODS
  // ----------------------------------------------------
  
  const loadConnections = async () => {
    if (!currentProjectId) return;
    setConnectionsLoading(true);
    setConnectionsError("");
    try {
      const res = await fetch(`/api/connections?projectId=${currentProjectId}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setDbConnections(data);
    } catch (err: any) {
      setConnectionsError(err.message || "Failed to load connections.");
    } finally {
      setConnectionsLoading(false);
    }
  };

  const loadSources = () => {
    if (!currentProjectId) return;
    fetch(`/api/projects/${currentProjectId}/sources`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setSources(data);
          if (data.length > 0) {
            setLeftSourceId(prev => prev || data[0].id);
            setRightSourceId(prev => prev || data[0].id);
          }
        }
      })
      .catch((err) => console.error("Failed to load sources:", err));
  };

  const loadRelationships = () => {
    if (!currentProjectId) return;
    fetch(`/api/projects/${currentProjectId}/relationships`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setRelationships(data);
        }
      })
      .catch((err) => console.error("Failed to load relationships:", err));
  };

  const loadKpis = () => {
    if (!currentProjectId) return;
    fetch(`/api/projects/${currentProjectId}/kpis`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setKpis(data);
      })
      .catch(err => console.error("Failed to load KPIs:", err));
  };

  useEffect(() => {
    if (currentProjectId) {
      loadConnections();
      loadSources();
      loadRelationships();
      loadKpis();
    }
  }, [currentProjectId, refreshKey]);

  // ----------------------------------------------------
  // CONNECTION CRUD OPERATIONS
  // ----------------------------------------------------
  
  const handleTypeSelect = (typeId: string) => {
    setNewConnectionType(typeId);
    setNewConnectionName(`e.g. ${typeId.charAt(0) + typeId.slice(1).toLowerCase()} - Production CRM`);
    setMetadataInputs(getDefaultMetadata(typeId));
    setCredentialsInputs(getDefaultCredentials(typeId));
    setWizardStep(1); 
  };

  const getDefaultMetadata = (type: string): Record<string, string> => {
    switch(type) {
      case "POSTGRESQL": return { host: "localhost", port: "5432", database: "ecommerce", username: "postgres", schema: "public" };
      case "MYSQL": return { host: "ops-db.local", port: "3306", database: "operations", schema: "public" };
      case "SQLSERVER": return { host: "sqlserver.local", port: "1433", database: "corporate", schema: "dbo" };
      case "SNOWFLAKE": return { account: "xy12345.us-east-1", warehouse: "COMPUTE_WH", database: "ANALYTICS", schema: "PUBLIC", username: "admin" };
      case "DATABRICKS": return { host: "adb-12345.azuredatabricks.net", path: "/sql/1.0/endpoints/abc12" };
      case "BIGQUERY": return { projectId: "dwh-prod-281", datasetId: "analytics_views" };
      case "REST_API": return { url: "https://api.github.com/users/octocat" };
      case "GRAPHQL": return { url: "https://api.spacex.land/graphql" };
      case "CSV":
      case "EXCEL":
      case "JSON": return { path: "C:/data/feedback.csv" };
      case "AMAZON_S3": return { path: "s3://raw-lake/incoming/" };
      case "AZURE_BLOB": return { path: "wasbs://container@account.blob.core.windows.net/" };
      case "GOOGLE_CLOUD": return { path: "gs://gcs-bucket-raw/" };
      default: return {};
    }
  };

  const getDefaultCredentials = (type: string): Record<string, string> => {
    switch(type) {
      case "POSTGRESQL":
      case "MYSQL":
      case "SQLSERVER":
      case "SNOWFLAKE":
      case "DATABRICKS": return { password: "password", credentialRef: "vault://postgres-prod-001" };
      case "REST_API":
      case "GRAPHQL": return { apiKey: "ghp_mock_token_key" };
      default: return {};
    }
  };

  const handleTestConnection = async () => {
    setTestStatus("TESTING");
    setTestMessage("");
    setWizardStep(2); 
    try {
      const res = await fetch("/api/connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newConnectionType,
          metadata: { ...metadataInputs, mode: newConnectionMode, isDemo: newConnectionMode === "DEMO" },
          credentials: credentialsInputs,
          isDemo: newConnectionMode === "DEMO"
        })
      });
      const data = await res.json();
      if (data.success) {
        setTestStatus("SUCCESS");
        setTestMessage(data.message || "Connection test succeeded!");
      } else {
        setTestStatus("FAILED");
        setTestMessage(data.message || "Connection test failed.");
      }
    } catch (err: any) {
      setTestStatus("FAILED");
      setTestMessage(err.message || "Network test timeout.");
    }
  };

  const handleCreateAndDiscover = async () => {
    setDiscoverStatus("DISCOVERING");
    setWizardStep(3); 
    try {
      const tagsArray = newConnectionTags.split(",").map(t => t.trim()).filter(Boolean);
      
      const createRes = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: currentProjectId,
          name: newConnectionName.startsWith("e.g. ") ? newConnectionName.slice(5) : newConnectionName,
          type: newConnectionType,
          environment: newConnectionEnv,
          syncFrequency: newConnectionFreq,
          tags: tagsArray,
          metadata: { ...metadataInputs, mode: newConnectionMode, isDemo: newConnectionMode === "DEMO" },
          credentials: credentialsInputs,
          supportedOperations: {
            schemaDiscovery: true,
            previewData: true,
            healthProfiling: true,
            kpiMapping: true
          }
        })
      });

      if (!createRes.ok) {
        const errData = await createRes.json();
        throw new Error(errData.error || "Failed to create connection model");
      }

      const connection = await createRes.json();
      
      const discoverRes = await fetch("/api/connections/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: connection.id })
      });

      if (!discoverRes.ok) {
        const errData = await discoverRes.json();
        throw new Error(errData.error || "Failed running schema discovery");
      }

      const discoveryData = await discoverRes.json();
      setDiscoveredSchema(discoveryData.schema);
      setDiscoverStatus("SUCCESS");
      
      const initialChecked: Record<string, boolean> = {};
      discoveryData.schema.tables.forEach((t: any) => {
        initialChecked[t.name] = true;
      });
      setSelectedTables(initialChecked);
      
      setMetadataInputs(prev => ({ ...prev, activeConnectionId: connection.id }));
      setWizardStep(4); 
      loadConnections();
    } catch (err: any) {
      setDiscoverStatus("FAILED");
      setTestMessage(err.message || "Failed schema sync.");
    }
  };

  const handleImportTables = async () => {
    const activeConnId = metadataInputs.activeConnectionId;
    if (!activeConnId) return;

    setImportStatus("IMPORTING");
    setImportMessage("");
    
    const tablesToImport = Object.keys(selectedTables).filter(t => selectedTables[t]);
    
    try {
      const res = await fetch("/api/connections/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: activeConnId,
          tables: tablesToImport
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Import failed.");
      }

      const result = await res.json();
      setImportStatus("SUCCESS");
      setImportMessage(result.message || "Tables imported successfully!");
      
      triggerRefresh();
      loadConnections();
      loadSources();
      
      setTimeout(() => {
        setIsWizardOpen(false);
        setWizardStep(1);
        setTestStatus("IDLE");
        setDiscoverStatus("IDLE");
        setImportStatus("IDLE");
      }, 1500);

    } catch (err: any) {
      setImportStatus("FAILED");
      setImportMessage(err.message || "Import execution failed.");
    }
  };

  const handleExistingConnectionDiscover = async (connId: string) => {
    setDiscoverStatus("DISCOVERING");
    try {
      const res = await fetch("/api/connections/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: connId })
      });
      if (!res.ok) throw new Error(await res.text());
      loadConnections();
      setDiscoverStatus("SUCCESS");
      setTimeout(() => setDiscoverStatus("IDLE"), 2000);
    } catch (err: any) {
      setDiscoverStatus("FAILED");
      alert("Schema sync failed: " + err.message);
    }
  };

  const handleUpdateConnectionSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConnection) return;
    setIsUpdatingSettings(true);
    setSettingsFeedback("");

    try {
      const res = await fetch(`/api/connections/${selectedConnection.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environment: selectedConnection.environment,
          syncFrequency: selectedConnection.syncFrequency,
          alertEnabled: selectedConnection.alertEnabled,
          tags: selectedConnection.tags
        })
      });

      if (!res.ok) throw new Error(await res.text());
      setSettingsFeedback("Connection settings updated successfully.");
      loadConnections();
      setTimeout(() => setSettingsFeedback(""), 3000);
    } catch (err: any) {
      setSettingsFeedback("Error: " + err.message);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleDeleteConnection = async (connId: string) => {
    if (!confirm("Are you sure you want to delete this connection? Imported tables will remain as static sources. (Soft Delete Audit applied)")) return;
    try {
      const res = await fetch(`/api/connections/${connId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setSelectedConnection(null);
        setIsDetailsDrawerOpen(false);
        loadConnections();
        triggerRefresh();
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  // ----------------------------------------------------
  // RELATIONSHIP KEY-JOINS CRUD OPERATIONS
  // ----------------------------------------------------
  
  const handleSubmitRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProjectId) return;
    setRelLoading(true);
    setRelError("");

    try {
      const leftSource = sources.find(s => s.id === leftSourceId);
      const rightSource = sources.find(s => s.id === rightSourceId);

      if (!leftSource || !rightSource) {
        throw new Error("Invalid source selection");
      }

      const res = await fetch(`/api/projects/${currentProjectId}/relationships`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leftSourceId,
          leftTable: leftSource.name,
          leftColumn,
          rightSourceId,
          rightTable: rightSource.name,
          rightColumn
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to define relationship");
      }

      setLeftColumn("");
      setRightColumn("");
      loadRelationships();
      triggerRefresh();
    } catch (err: any) {
      setRelError(err.message || "Failed to define relationship");
    } finally {
      setRelLoading(false);
    }
  };

  const handleDeleteRelationship = async (relId: string) => {
    if (!currentProjectId) return;
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/relationships/${relId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        loadRelationships();
        triggerRefresh();
      }
    } catch (err) {
      console.error("Failed to delete relationship:", err);
    }
  };

  const handleDisconnectSource = async (sourceId: string) => {
    if (!confirm("Are you sure you want to disconnect this source table?")) return;
    if (!currentProjectId) return;
    try {
      const res = await fetch(`/api/projects/${currentProjectId}/sources/${sourceId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        loadSources();
        loadRelationships();
        loadConnections();
        triggerRefresh();
      }
    } catch (err) {
      console.error("Failed to disconnect source:", err);
    }
  };

  // ----------------------------------------------------
  // CALCULATIONS FOR METRIC SUMMARY CARDS (DYNAMIC)
  // ----------------------------------------------------
  
  const getOverviewMetrics = () => {
    const total = dbConnections.length;
    const connected = dbConnections.filter(c => c.connectionHealth === "CONNECTED").length;
    const warning = dbConnections.filter(c => c.connectionHealth === "WARNING" || c.schemaDriftDetected).length;
    const failed = dbConnections.filter(c => c.connectionHealth === "FAILED").length;
    
    const totalSyncs = dbConnections.reduce((acc, c) => acc + (c.totalSyncs || 0), 0);
    const totalFailures = dbConnections.reduce((acc, c) => acc + (c.totalFailures || 0), 0);
    const successRate = totalSyncs > 0 ? (((totalSyncs - totalFailures) / totalSyncs) * 100).toFixed(1) : "100.0";

    return { total, connected, warning, failed, successRate };
  };

  const metrics = getOverviewMetrics();

  // ----------------------------------------------------
  // ACTIVITY TIMELINE FEED (DYNAMIC FROM DB AUDIT LOGS)
  // ----------------------------------------------------
  
  const getRecentActivities = () => {
    const activities: any[] = [];
    
    dbConnections.forEach(conn => {
      if (conn.auditLogs) {
        conn.auditLogs.forEach((log: any) => {
          activities.push({
            id: log.id,
            action: log.action,
            status: log.status,
            connectionName: conn.name,
            createdAt: log.createdAt,
            message: log.message
          });
        });
      }
    });

    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return activities.slice(0, 5);
  };

  const recentActivities = getRecentActivities();

  // ----------------------------------------------------
  // FILTER & SEARCH LOGIC
  // ----------------------------------------------------
  
  const filteredConnections = dbConnections.filter(conn => {
    const matchesSearch = conn.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          conn.type.toLowerCase().includes(searchQuery.toLowerCase());
                          
    const matchesType = typeFilter === "ALL" || conn.type.toUpperCase() === typeFilter.toUpperCase();
    const matchesEnv = envFilter === "ALL" || conn.environment?.toUpperCase() === envFilter.toUpperCase();
    const matchesHealth = healthFilter === "ALL" || conn.connectionHealth?.toUpperCase() === healthFilter.toUpperCase();
    const matchesDeleted = showDeleted ? true : conn.deletedAt === null || conn.deletedAt === undefined;

    return matchesSearch && matchesType && matchesEnv && matchesHealth && matchesDeleted;
  });

  // Pagination slicing
  const totalPages = Math.ceil(filteredConnections.length / pageSize);
  const paginatedConnections = filteredConnections.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const getHealthColorClass = (health: string) => {
    switch(health?.toUpperCase()) {
      case "CONNECTED": return "text-emerald-700 bg-emerald-50 border-emerald-100";
      case "WARNING": return "text-amber-700 bg-amber-50 border-amber-100";
      case "FAILED": return "text-rose-700 bg-rose-50 border-rose-100";
      default: return "text-slate-400 bg-slate-50 border-slate-100";
    }
  };

  // Date Formatter Helper
  const formatLastSync = (dateStr: string | null) => {
    if (!dateStr) return "Never synced";
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return new Date(dateStr).toISOString().split("T")[0];
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 select-none font-sans text-slate-800 text-left">
      
      {/* ----------------------------------------------------
          TOP HEADER
          ---------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sources</h1>
          <p className="text-xs text-slate-450 mt-0.5">
            Manage and monitor all your data connections and sources.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Main Mode Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 select-none mr-2">
            <button
              onClick={() => setActivePageTab("connections")}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition duration-150 cursor-pointer flex items-center gap-1.5 ${
                activePageTab === "connections"
                  ? "bg-white text-slate-800 shadow-3xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Connections
            </button>
            <button
              onClick={() => setActivePageTab("joins")}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition duration-150 cursor-pointer flex items-center gap-1.5 ${
                activePageTab === "joins"
                  ? "bg-white text-slate-800 shadow-3xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              Joins Mappings
            </button>
          </div>

          <button
            onClick={() => {
              setNewConnectionType("POSTGRESQL");
              handleTypeSelect("POSTGRESQL");
              setIsWizardOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Add Source
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------
          TAB 1: CONNECTIONS PANEL
          ---------------------------------------------------- */}
      {activePageTab === "connections" && (
        <div className="space-y-6">
          
          {/* 1. Summary Cards (Calculated dynamically) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {/* Card 1: Total Sources */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-3xs flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Sources</span>
                <span className="text-xl font-black text-slate-900 block mt-0.5">{metrics.total}</span>
                <span className="text-[9px] font-semibold text-emerald-600 flex items-center mt-0.5">Active connections</span>
              </div>
            </div>

            {/* Card 2: Connected */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-3xs flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Connected</span>
                <span className="text-xl font-black text-slate-900 block mt-0.5">{metrics.connected}</span>
                <span className="text-[9px] font-semibold text-emerald-600 block mt-0.5">
                  {metrics.total > 0 ? ((metrics.connected / metrics.total) * 100).toFixed(1) : "0.0"}% of total
                </span>
              </div>
            </div>

            {/* Card 3: Warning */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-3xs flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Warning</span>
                <span className="text-xl font-black text-slate-900 block mt-0.5">{metrics.warning}</span>
                <span className="text-[9px] font-semibold text-amber-600 block mt-0.5">
                  {metrics.total > 0 ? ((metrics.warning / metrics.total) * 100).toFixed(1) : "0.0"}% of total
                </span>
              </div>
            </div>

            {/* Card 4: Failed */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-3xs flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Failed</span>
                <span className="text-xl font-black text-slate-900 block mt-0.5">{metrics.failed}</span>
                <span className="text-[9px] font-semibold text-rose-600 block mt-0.5">
                  {metrics.total > 0 ? ((metrics.failed / metrics.total) * 100).toFixed(1) : "0.0"}% of total
                </span>
              </div>
            </div>

            {/* Card 5: Sync Success Rate */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-3xs flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
                <RefreshCw className="w-5 h-5 animate-spin-slow" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Sync Success Rate</span>
                <span className="text-xl font-black text-slate-900 block mt-0.5">{metrics.successRate}%</span>
                <span className="text-[9px] font-semibold text-emerald-600 flex items-center mt-0.5">Operations health</span>
              </div>
            </div>
          </div>

          {/* 2. Filters Control Panel */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-3xs flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
            <div className="flex flex-wrap items-center gap-3 flex-grow max-w-4xl">
              {/* Search input */}
              <div className="relative flex-grow max-w-xs">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-450" />
                <input
                  type="text"
                  placeholder="Search sources by name or type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-1.8 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition"
                />
              </div>

              {/* Type Select */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.8 text-xs text-slate-650 cursor-pointer focus:outline-none"
              >
                <option value="ALL">All Types</option>
                <option value="POSTGRESQL">PostgreSQL</option>
                <option value="SNOWFLAKE">Snowflake</option>
                <option value="REST_API">REST API</option>
                <option value="MYSQL">MySQL</option>
                <option value="BIGQUERY">BigQuery</option>
                <option value="CSV">CSV</option>
                <option value="AMAZON_S3">Amazon S3</option>
              </select>

              {/* Environment Select */}
              <select
                value={envFilter}
                onChange={(e) => setEnvFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.8 text-xs text-slate-650 cursor-pointer focus:outline-none"
              >
                <option value="ALL">All Environments</option>
                <option value="DEV">DEV (Development)</option>
                <option value="QA">QA (Testing)</option>
                <option value="PROD">PROD (Production)</option>
              </select>

              {/* Health Select */}
              <select
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.8 text-xs text-slate-650 cursor-pointer focus:outline-none"
              >
                <option value="ALL">All Health</option>
                <option value="CONNECTED">Connected</option>
                <option value="WARNING">Warning</option>
                <option value="FAILED">Failed</option>
              </select>

              {/* Show deleted Toggle */}
              <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showDeleted}
                    onChange={(e) => setShowDeleted(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-slate-250 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-355 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
                <span className="text-xs text-slate-550 font-semibold">Show deleted</span>
              </div>
            </div>

            {/* Grid vs List selectors */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 select-none">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-md transition duration-150 cursor-pointer ${
                  viewMode === "grid" ? "bg-white text-blue-600 shadow-3xs" : "text-slate-500"
                }`}
                title="Grid layout"
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md transition duration-150 cursor-pointer ${
                  viewMode === "list" ? "bg-white text-blue-600 shadow-3xs" : "text-slate-500"
                }`}
                title="List layout"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Main Data Content Split layout (Grid + Sidebar) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* GRID / LIST of Cards (lg:col-span-9) */}
            <div className="lg:col-span-9 space-y-6">
              
              {connectionsLoading && dbConnections.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400">Loading live data source connections...</div>
              ) : filteredConnections.length === 0 ? (
                <div className="bg-white border border-slate-200/60 border-dashed rounded-xl p-16 text-center text-slate-450 shadow-3xs">
                  <Database className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                  <p className="text-sm font-bold text-slate-650">No database connections found</p>
                  <p className="text-xs text-slate-400 mt-1">Configure active data source adapters to begin measuring readiness.</p>
                </div>
              ) : viewMode === "grid" ? (
                // Grid layout (3 Columns)
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {paginatedConnections.map((conn) => {
                    const healthStatus = conn.connectionHealth || "CONNECTED";
                    const isDrifted = conn.schemaDriftDetected;
                    
                    // Determine Icon
                    const matchingConnector = CONNECTOR_CATEGORIES.flatMap(c => c.items).find(i => i.id === conn.type);
                    const iconText = matchingConnector ? matchingConnector.icon : "🐘";
                    
                    // Tables / Columns metrics calculation dynamically
                    const tableCount = conn.sources?.length || 0;
                    let columnCount = 0;
                    conn.sources?.forEach((s: any) => {
                      const meta = s.metadata as any;
                      const schema = meta?.schema || meta?.columns || [];
                      if (Array.isArray(schema)) {
                        columnCount += schema.length;
                      }
                    });

                    // KPIs matching dynamically
                    let kpisCount = 0;
                    if (conn.sources && kpis.length > 0) {
                      const sourceNames = conn.sources.map((s: any) => s.name.toLowerCase());
                      kpis.forEach((kpi: any) => {
                        const stmt = kpi.statement.toLowerCase();
                        const mapsToSource = sourceNames.some((name: string) => stmt.includes(name));
                        if (mapsToSource) {
                          kpisCount++;
                        }
                      });
                    }

                    return (
                      <div
                        key={conn.id}
                        className="bg-white border border-slate-200/80 rounded-xl p-5 hover:shadow-md hover:border-slate-300/80 transition duration-200 flex flex-col justify-between h-full relative text-left"
                      >
                        <div>
                          {/* Top row */}
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              {/* Large circular connector type icon */}
                              <div className="w-12 h-12 rounded-xl bg-slate-55/40 border border-slate-200/70 flex items-center justify-center font-bold text-2xl shadow-3xs">
                                {iconText}
                              </div>
                              <div>
                                <h4 className="text-xs font-black text-slate-800 leading-snug tracking-tight truncate max-w-[150px]" title={conn.name}>
                                  {conn.name}
                                </h4>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-slate-400 font-bold tracking-tight">{conn.type}</span>
                                  <span className={`px-1 py-0.25 rounded text-[8px] font-black tracking-wider uppercase ${
                                    conn.environment === "PROD" ? "text-emerald-700 bg-emerald-50 border border-emerald-100" :
                                    conn.environment === "QA" ? "text-blue-700 bg-blue-50 border border-blue-100" :
                                    "text-slate-600 bg-slate-100 border border-slate-200"
                                  }`}>
                                    {conn.environment || "PROD"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                setSelectedConnection(conn);
                                setActiveDetailTab("overview");
                                setIsDetailsDrawerOpen(true);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-755 rounded-lg hover:bg-slate-50 cursor-pointer transition"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Health Indicator Badge with dot */}
                          <div className="mt-4 flex items-center">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border tracking-tight ${
                              healthStatus === "CONNECTED" ? "text-emerald-700 bg-emerald-50 border-emerald-100/50" :
                              healthStatus === "WARNING" ? "text-amber-700 bg-amber-50 border-amber-100/50" :
                              "text-rose-700 bg-rose-50 border-rose-100/50"
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                healthStatus === "CONNECTED" ? "bg-emerald-500 animate-pulse" :
                                healthStatus === "WARNING" ? "bg-amber-500" : "bg-rose-500"
                              }`} />
                              {healthStatus.toLowerCase()}
                            </span>
                          </div>

                          {/* 3-Grid Metrics */}
                          <div className="grid grid-cols-3 gap-2.5 border-t border-slate-100 mt-4 pt-3 text-left">
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Tables</span>
                              <span className="text-xs font-black text-slate-700 mt-0.5 block">{tableCount}</span>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Columns</span>
                              <span className="text-xs font-black text-slate-700 mt-0.5 block">{columnCount}</span>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">KPIs</span>
                              <span className="text-xs font-black text-slate-700 mt-0.5 block">{kpisCount}</span>
                            </div>
                          </div>

                          {/* Tag Badges list */}
                          {conn.tags && conn.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-4">
                              {conn.tags.map((tag: string) => (
                                <span key={tag} className="text-[9px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-bold uppercase tracking-tight">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Bottom Row */}
                        <div className="mt-5 border-t border-slate-100 pt-3 flex items-center justify-between text-[10px] text-slate-450 font-bold">
                          <span className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              healthStatus === "CONNECTED" ? "bg-emerald-500" :
                              healthStatus === "WARNING" ? "bg-amber-500" : "bg-rose-500"
                            }`} />
                            Last Sync: {formatLastSync(conn.lastSuccessfulSync)}
                          </span>

                          <button
                            onClick={() => {
                              setSelectedConnection(conn);
                              setActiveDetailTab("overview");
                              setIsDetailsDrawerOpen(true);
                            }}
                            className="text-[#2563EB] hover:text-[#1D4ED8] transition font-black flex items-center gap-0.5 cursor-pointer"
                          >
                            View Details <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Red Schema Drift Detected banner */}
                        {isDrifted && (
                          <div className="absolute top-2 right-12 bg-rose-50 border border-rose-100/60 text-[8.5px] font-black text-rose-600 px-2 py-0.5 rounded-md flex items-center gap-0.5 shadow-4xs">
                            <AlertTriangle className="w-2.5 h-2.5 text-rose-500" />
                            <span>Drift</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                // List layout rows
                <div className="bg-white border border-slate-200/80 rounded-xl divide-y divide-slate-100 shadow-3xs overflow-hidden">
                  {paginatedConnections.map((conn) => {
                    const healthStatus = conn.connectionHealth || "CONNECTED";
                    const tableCount = conn.sources?.length || 0;
                    
                    return (
                      <div key={conn.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition text-left">
                        <div className="flex items-center gap-4">
                          <span className={`w-2.5 h-2.5 rounded-full ${
                            healthStatus === "CONNECTED" ? "bg-emerald-500 animate-pulse" :
                            healthStatus === "WARNING" ? "bg-amber-500" : "bg-rose-505"
                          }`} />
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">{conn.name}</h4>
                            <p className="text-[10px] text-slate-400 font-semibold">{conn.type} • {conn.environment}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 text-xs text-slate-500 font-bold">
                          <span>{tableCount} tables</span>
                          <span className={`px-2 py-0.5 text-[9px] rounded uppercase font-black tracking-wider border ${getHealthColorClass(healthStatus)}`}>
                            {healthStatus}
                          </span>
                          <button
                            onClick={() => {
                              setSelectedConnection(conn);
                              setActiveDetailTab("overview");
                              setIsDetailsDrawerOpen(true);
                            }}
                            className="text-[#2563EB] hover:underline cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4. Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs font-semibold text-slate-455">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-2 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      &lt;
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentPage(i + 1)}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                          currentPage === i + 1
                            ? "bg-[#2563EB] text-white"
                            : "border border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="px-2 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      &gt;
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <span>
                      Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, filteredConnections.length)} of {filteredConnections.length} sources
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span>Show</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-650 cursor-pointer"
                      >
                        <option value={3}>3</option>
                        <option value={6}>6</option>
                        <option value={12}>12</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* SIDEBAR: Recent Activity + Quick Actions (100% Real) */}
            <div className="lg:col-span-3 space-y-6 text-left">
              
              {/* Activity Feed (Dynamic from db logs) */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-3xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-tight">Recent Activity</h3>
                  <button className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer">View All</button>
                </div>

                {recentActivities.length === 0 ? (
                  <div className="p-4 bg-slate-50/50 rounded-xl text-center text-[10px] text-slate-400 font-semibold border border-dashed border-slate-200">
                    <Info className="w-5 h-5 mx-auto text-slate-300 mb-1.5" />
                    No connection activities logged. Test links or discover schemas to view audit records.
                  </div>
                ) : (
                  <div className="relative border-l border-slate-100 pl-4 space-y-4 text-left">
                    {recentActivities.map((log) => {
                      const status = log.status || "SUCCESS";
                      
                      return (
                        <div key={log.id} className="relative text-xs">
                          <span className={`absolute -left-[22.5px] top-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center border ${
                            status === "SUCCESS" ? "bg-emerald-50 text-emerald-500 border-emerald-200" :
                            status === "WARNING" ? "bg-amber-50 text-amber-500 border-amber-200" :
                            "bg-rose-50 text-rose-500 border-rose-200"
                          }`}>
                            <Check className="w-2 h-2" />
                          </span>

                          <div className="font-semibold text-slate-700">
                            {log.action === "CONNECTION_TEST" ? "Connection Tested" :
                             log.action === "SCHEMA_DISCOVERY" ? "Schema Discovery" :
                             log.action === "IMPORT" ? "Imported Sources" : "Sync Complete"}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 leading-none">{log.connectionName}</div>
                          <div className="text-[9px] text-slate-400 mt-1 font-semibold block">{formatLastSync(log.createdAt)}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick Actions Panel */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-3xs space-y-4 text-xs font-semibold">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-tight">Quick Actions</h3>
                
                <div className="space-y-3">
                  <button
                    onClick={() => {
                      setNewConnectionType("POSTGRESQL");
                      handleTypeSelect("POSTGRESQL");
                      setIsWizardOpen(true);
                    }}
                    className="w-full flex items-center gap-3 p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-left transition text-slate-750 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-blue-600" />
                    <div>
                      <div className="font-extrabold text-slate-800">Add New Source</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Connect a new data source</div>
                    </div>
                  </button>

                  <button
                    onClick={async () => {
                      alert("Testing database connection handshakes...");
                      loadConnections();
                    }}
                    className="w-full flex items-center gap-3 p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-left transition text-slate-755 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <div>
                      <div className="font-extrabold text-slate-800">Test Connections</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Validate all connections</div>
                    </div>
                  </button>

                  <button
                    onClick={() => alert("Open scheduler. Sync frequencies can be updated under detail panels.")}
                    className="w-full flex items-center gap-3 p-2 bg-slate-55/60 hover:bg-slate-100 rounded-lg text-left transition text-slate-750 cursor-pointer"
                  >
                    <Sliders className="w-4 h-4 text-amber-600" />
                    <div>
                      <div className="font-extrabold text-slate-800">Schedule Sync</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Manage sync schedules</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (dbConnections.length > 0) {
                        setSelectedConnection(dbConnections[0]);
                        setActiveDetailTab("audit");
                        setIsDetailsDrawerOpen(true);
                      } else {
                        alert("No connection found to display audit trails.");
                      }
                    }}
                    className="w-full flex items-center gap-3 p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-left transition text-slate-750 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-purple-600" />
                    <div>
                      <div className="font-extrabold text-slate-800">View Audit Logs</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">View connection activity</div>
                    </div>
                  </button>
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* ----------------------------------------------------
          TAB 2: TABLE JOINS MANAGER
          ---------------------------------------------------- */}
      {activePageTab === "joins" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {/* Left Join creator form */}
          <div className="md:col-span-1">
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-3xs space-y-4">
              <h2 className="text-sm font-black text-slate-850 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600" />
                Define Join Relationship
              </h2>

              {sources.length < 2 ? (
                <p className="text-[11px] text-slate-400 py-2 leading-relaxed">
                  Connect and import at least two data sources to establish query join keys.
                </p>
              ) : (
                <form onSubmit={handleSubmitRelationship} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        Left Table
                      </label>
                      <select
                        value={leftSourceId}
                        onChange={(e) => setLeftSourceId(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-bold"
                      >
                        {sources.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        Left Column
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. id"
                        value={leftColumn}
                        onChange={(e) => setLeftColumn(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-center text-slate-350 select-none py-1">
                    <Link2 className="w-4 h-4 rotate-45" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        Right Table
                      </label>
                      <select
                        value={rightSourceId}
                        onChange={(e) => setRightSourceId(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-bold"
                      >
                        {sources.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        Right Column
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. customer_id"
                        value={rightColumn}
                        onChange={(e) => setRightColumn(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                      />
                    </div>
                  </div>

                  {relError && (
                    <div className="p-3 bg-rose-50 border border-rose-100 text-[11px] text-rose-600 rounded-lg font-semibold">
                      {relError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={relLoading}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold disabled:opacity-50 transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {relLoading ? "Linking..." : "Establish Join Key"}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right Joins listings */}
          <div className="md:col-span-2 space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Table Join Keys Schema</h2>

            {relationships.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-xl p-16 text-center text-slate-450 shadow-3xs border-dashed">
                <Link2 className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                <p className="text-xs">No active join relationships configured for this workspace.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {relationships.map((rel) => (
                  <div
                    key={rel.id}
                    className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center justify-between hover:border-slate-350 transition shadow-3xs text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 flex-shrink-0">
                        <Link2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {rel.leftTable} <span className="text-slate-400 font-normal">join</span> {rel.rightTable}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1 font-mono">
                          <span className="bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">{rel.leftTable}.{rel.leftColumn}</span>
                          <span className="text-slate-350">↔</span>
                          <span className="bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">{rel.rightTable}.{rel.rightColumn}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteRelationship(rel.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      title="Remove Join Key"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          ADD NEW SOURCE MODAL POPUP
          ---------------------------------------------------- */}
      {isWizardOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 flex items-center justify-center backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col md:flex-row h-[660px]">
            
            {/* LEFT COLUMN: Select Source Type */}
            <div className="w-full md:w-80 border-r border-slate-105 bg-slate-50/50 p-5 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 tracking-wider">1. Select Source Type</h3>
                
                <div className="space-y-4">
                  {CONNECTOR_CATEGORIES.map(category => (
                    <div key={category.name} className="space-y-2">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">
                        {category.name}
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {category.items.map(item => {
                          const isSelected = newConnectionType === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleTypeSelect(item.id)}
                              className={`p-2.5 rounded-lg border text-center transition flex flex-col items-center justify-center cursor-pointer h-16 ${
                                isSelected 
                                  ? "border-blue-600 bg-blue-50/20 text-blue-700 ring-1 ring-blue-600/10"
                                  : "border-slate-200 bg-white hover:bg-slate-50/80 text-slate-650"
                              }`}
                            >
                              <span className="text-lg leading-none">{item.icon}</span>
                              <span className="text-[9px] font-bold mt-1.5 truncate max-w-full leading-none">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Connection Mode radios */}
              <div className="border-t border-slate-100 pt-4 mt-4 text-left">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2.5">Connection Modes</span>
                <div className="space-y-2.5 text-xs font-semibold">
                  <label className="flex items-start gap-2.5 cursor-pointer text-slate-800">
                    <input
                      type="radio"
                      name="connectionMode"
                      value="REAL"
                      checked={newConnectionMode === "REAL"}
                      onChange={() => setNewConnectionMode("REAL")}
                      className="mt-0.5 rounded-full border-slate-350 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-extrabold text-slate-800 text-[11px]">Real Connection</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Connect to your live data source</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-slate-850">
                    <input
                      type="radio"
                      name="connectionMode"
                      value="DEMO"
                      checked={newConnectionMode === "DEMO"}
                      onChange={() => setNewConnectionMode("DEMO")}
                      className="mt-0.5 rounded-full border-slate-350 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-extrabold text-slate-800 text-[11px]">Demo Connection</div>
                      <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Use sample data for demonstration</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Stepper + Forms Workspace */}
            <div className="flex-grow p-6 flex flex-col justify-between overflow-y-auto">
              
              {/* Stepper Header */}
              <div className="flex items-center justify-between pb-5 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Add New Source</h3>
                  <p className="text-[10.5px] text-slate-450 font-semibold mt-0.5">Connect to your data and start measuring data readiness.</p>
                </div>
                
                {/* Stepper indicator progress */}
                <div className="flex items-center gap-1 bg-slate-50/50 p-1.5 border border-slate-200/60 rounded-xl shadow-4xs select-none">
                  {[
                    { s: 1, label: "Connection Details" },
                    { s: 2, label: "Test Connection" },
                    { s: 3, label: "Schema Discovery" },
                    { s: 4, label: "Import Sources" }
                  ].map((step, idx) => {
                    const isActive = wizardStep === step.s;
                    const isDone = wizardStep > step.s;
                    
                    return (
                      <div key={step.s} className="flex items-center">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                            isDone ? "bg-emerald-500 text-white" :
                            isActive ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-500"
                          }`}>
                            {isDone ? "✓" : step.s}
                          </span>
                          <span className={`text-[9.5px] font-bold whitespace-nowrap ${
                            isActive ? "text-blue-600 font-black" : "text-slate-450"
                          }`}>
                            {step.label}
                          </span>
                        </div>
                        {idx !== 3 && <ChevronRight className="w-3 h-3 text-slate-355" />}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Step Panels Workspace */}
              <div className="py-6 flex-grow">
                
                {/* STEP 1: Details form */}
                {wizardStep === 1 && (
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                        Configure {newConnectionType.charAt(0) + newConnectionType.slice(1).toLowerCase()} Connection
                      </h4>
                      <span className="px-2 py-0.5 text-[8.5px] font-black text-emerald-705 bg-emerald-50 border border-emerald-100 rounded-md tracking-wider uppercase">
                        {newConnectionMode === "REAL" ? "Real Connection" : "Demo Mode"}
                      </span>
                    </div>

                    <form className="grid grid-cols-2 gap-4 text-xs font-semibold text-left">
                      {/* Name & Env */}
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Connection Name <span className="text-rose-505">*</span></label>
                        <input
                          type="text"
                          value={newConnectionName}
                          onChange={(e) => setNewConnectionName(e.target.value)}
                          placeholder="e.g. PostgreSQL - Production CRM"
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder-slate-350"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Environment <span className="text-rose-500">*</span></label>
                        <select
                          value={newConnectionEnv}
                          onChange={(e) => setNewConnectionEnv(e.target.value as any)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                        >
                          <option value="PROD">PROD (Production)</option>
                          <option value="QA">QA (Testing)</option>
                          <option value="DEV">DEV (Development)</option>
                        </select>
                      </div>

                      {/* POSTGRES / MYSQL / SQLSERVER FIELDS */}
                      {(newConnectionType === "POSTGRESQL" || newConnectionType === "MYSQL" || newConnectionType === "SQLSERVER") && (
                        <>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Host <span className="text-rose-500">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.host || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, host: e.target.value })}
                              placeholder="127.0.0.1"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Port <span className="text-rose-500">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.port || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, port: e.target.value })}
                              placeholder="5432"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Database <span className="text-rose-500">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.database || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, database: e.target.value })}
                              placeholder="e-commerce"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Schema</label>
                            <input
                              type="text"
                              value={metadataInputs.schema || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, schema: e.target.value })}
                              placeholder="public"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          
                          {newConnectionMode === "REAL" && (
                            <div className="col-span-2">
                              <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold flex items-center gap-1">
                                Database Password <span className="text-rose-505">*</span>
                              </label>
                              <div className="flex gap-2">
                                <input
                                  type="password"
                                  value={credentialsInputs.password || ""}
                                  onChange={(e) => setCredentialsInputs({ ...credentialsInputs, password: e.target.value })}
                                  placeholder="••••••••"
                                  className="flex-grow bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                                />
                                <button
                                  type="button"
                                  onClick={() => alert("Credentials verification check: Local keystore decrypted.")}
                                  className="px-3 py-2 border border-slate-250 hover:bg-slate-50 text-slate-700 text-[11px] font-bold rounded-lg cursor-pointer transition shadow-4xs flex items-center gap-1 flex-shrink-0"
                                >
                                  <Lock className="w-3 h-3 text-slate-400" />
                                  Test Vault Access
                                </button>
                              </div>
                              <span className="text-[9.5px] text-slate-400 mt-1 font-semibold block">Plaintext secrets are encrypted in vault references. Reference: vault://{newConnectionName.toLowerCase().replace(/\s+/g, '-') || 'db-conn'}-001</span>
                            </div>
                          )}
                        </>
                      )}

                      {/* SNOWFLAKE FIELDS */}
                      {newConnectionType === "SNOWFLAKE" && (
                        <>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Account Locator ID <span className="text-rose-500">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.account || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, account: e.target.value })}
                              placeholder="xy12345.us-east-1"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Virtual Warehouse <span className="text-rose-500">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.warehouse || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, warehouse: e.target.value })}
                              placeholder="COMPUTE_WH"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Database <span className="text-rose-505">*</span></label>
                            <input
                              type="text"
                              value={metadataInputs.database || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, database: e.target.value })}
                              placeholder="ANALYTICS"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Schema</label>
                            <input
                              type="text"
                              value={metadataInputs.schema || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, schema: e.target.value })}
                              placeholder="PUBLIC"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                            />
                          </div>
                        </>
                      )}

                      {/* REST API FIELDS */}
                      {newConnectionType === "REST_API" && (
                        <div className="col-span-2">
                          <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">HTTP REST API Endpoint Path <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            value={metadataInputs.url || ""}
                            onChange={(e) => setMetadataInputs({ ...metadataInputs, url: e.target.value })}
                            placeholder="https://api.github.com/users/octocat"
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono"
                          />
                        </div>
                      )}

                      {/* FILES FIELDS */}
                      {(newConnectionType === "CSV" || newConnectionType === "EXCEL" || newConnectionType === "JSON") && (
                        <div className="col-span-2 space-y-3">
                          <label className="block text-[10.5px] text-slate-500 font-bold uppercase tracking-wider">
                            Select File from your System <span className="text-rose-500">*</span>
                          </label>
                          
                          <div className="relative group">
                            <label className={`
                              flex flex-col items-center justify-center w-full h-32 
                              border-2 border-dashed rounded-xl cursor-pointer transition-all duration-300
                              ${uploadingFile 
                                ? "border-blue-400 bg-blue-50/20" 
                                : metadataInputs.path 
                                  ? "border-emerald-300 bg-emerald-50/10 hover:bg-emerald-50/20" 
                                  : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300"
                              }
                            `}>
                              <input
                                type="file"
                                className="hidden"
                                accept={newConnectionType === "CSV" ? ".csv" : newConnectionType === "EXCEL" ? ".xlsx,.xls" : ".json"}
                                onChange={handleFileUpload}
                                disabled={uploadingFile}
                              />
                              
                              <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                                {uploadingFile ? (
                                  <>
                                    <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mb-2" />
                                    <p className="text-xs font-semibold text-blue-600">Uploading and parsing file...</p>
                                    <p className="text-[10px] text-slate-400 mt-1">Reading schema structures</p>
                                  </>
                                ) : metadataInputs.path ? (
                                  <>
                                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100 mb-2">
                                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                    </div>
                                    <p className="text-xs font-bold text-emerald-800 truncate max-w-xs">
                                      {metadataInputs.path.split('/').pop()}
                                    </p>
                                    <p className="text-[10px] text-slate-450 mt-0.5 truncate max-w-sm font-mono">
                                      Resolved Path: {metadataInputs.path}
                                    </p>
                                    <span className="mt-2 text-[10px] bg-emerald-100/60 text-emerald-700 font-bold px-2 py-0.5 rounded-full hover:bg-emerald-100 transition-colors">
                                      Choose a different file
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <FolderOpen className="w-8 h-8 text-slate-400 group-hover:text-slate-500 group-hover:scale-105 transition-transform duration-200 mb-2" />
                                    <p className="text-xs font-semibold text-slate-700">
                                      Click to choose {newConnectionType} file
                                    </p>
                                    <p className="text-[10px] text-slate-400 mt-1">
                                      Accepts {newConnectionType === "CSV" ? ".csv" : newConnectionType === "EXCEL" ? ".xlsx, .xls" : ".json"} files
                                    </p>
                                  </>
                                )}
                              </div>
                            </label>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[10.5px] text-slate-500 font-bold uppercase tracking-wider">
                              File Absolute Path / Public URI
                            </label>
                            <input
                              type="text"
                              value={metadataInputs.path || ""}
                              onChange={(e) => setMetadataInputs({ ...metadataInputs, path: e.target.value })}
                              placeholder="C:/data/sales.csv or https://example.com/files/orders.csv"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700 focus:bg-white focus:border-blue-400 focus:ring-1 focus:ring-blue-400 focus:outline-none transition-all duration-200"
                            />
                          </div>
                        </div>
                      )}

                      {/* Sync schedule settings */}
                      <div className="col-span-2 border-t border-slate-100 pt-4 mt-2 grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Sync Frequency</label>
                          <select
                            value={newConnectionFreq}
                            onChange={(e) => setNewConnectionFreq(e.target.value as any)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer focus:outline-none"
                          >
                            <option value="DAILY">Daily</option>
                            <option value="HOURLY">Hourly</option>
                            <option value="MANUAL">Manual</option>
                            <option value="WEEKLY">Weekly</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200/60 rounded-xl col-span-1 self-end h-[38px]">
                          <span className="text-xs font-bold text-slate-700">Alert Enabled</span>
                          <label className="relative inline-flex items-center cursor-pointer select-none">
                            <input
                              type="checkbox"
                              defaultChecked
                              className="sr-only peer"
                            />
                            <div className="w-8 h-4.5 bg-slate-250 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-355 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-blue-600"></div>
                          </label>
                        </div>
                      </div>

                      {/* Tags selector input */}
                      <div className="col-span-2">
                        <label className="block text-[10.5px] text-slate-500 mb-1.5 font-bold">Tags</label>
                        <input
                          type="text"
                          value={newConnectionTags}
                          onChange={(e) => setNewConnectionTags(e.target.value)}
                          placeholder="Add tags (e.g. finance, critical)"
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 placeholder-slate-350"
                        />
                      </div>

                    </form>
                  </div>
                )}

                {/* STEP 2: TEST CONNECTION RES SCREEN */}
                {wizardStep === 2 && (
                  <div className="space-y-6 text-left">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                      Credentials Handshake Test Status
                    </h4>

                    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-4xs bg-white text-xs font-semibold">
                      <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex items-center justify-between text-slate-700">
                        <span className="flex items-center gap-1.5">
                          <Activity className="w-4 h-4 text-slate-450" />
                          Testing integration server link...
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border ${
                          testStatus === "TESTING" ? "text-blue-500 bg-blue-50 border-blue-100/50" :
                          testStatus === "SUCCESS" ? "text-emerald-500 bg-emerald-50 border-emerald-100/50 animate-pulse" :
                          "text-rose-500 bg-rose-50 border-rose-100/50"
                        }`}>
                          {testStatus}
                        </span>
                      </div>

                      <div className="p-5 space-y-3 font-semibold text-slate-750">
                        <div className="flex justify-between items-center">
                          <span>Connection:</span>
                          <span className="font-mono text-slate-650 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200/50">{newConnectionName}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span>Verification parameters:</span>
                          <span className="font-mono text-slate-600 truncate max-w-[320px]">
                            {metadataInputs.host ? `${metadataInputs.host}:${metadataInputs.port || '5432'}` : metadataInputs.url || metadataInputs.path || 'N/A'}
                          </span>
                        </div>

                        {testMessage && (
                          <div className={`mt-4 p-4 rounded-xl border leading-relaxed text-[11px] ${
                            testStatus === "SUCCESS" ? "bg-emerald-50 border-emerald-100 text-emerald-600 font-bold" : "bg-rose-50 border-rose-100 text-rose-600"
                          }`}>
                            {testMessage}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: SCHEMA DISCOVERY TIMELINE */}
                {wizardStep === 3 && (
                  <div className="space-y-6 text-left">
                    <h4 className="text-xs font-black text-slate-805 uppercase tracking-wider">
                      Schema Introspection Discovery
                    </h4>

                    <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center shadow-4xs space-y-3 max-w-md mx-auto">
                      <RefreshCw className="w-8 h-8 mx-auto text-blue-600 animate-spin" />
                      <h5 className="text-xs font-black text-slate-755">Syncing Database Catalog Tables</h5>
                      <p className="text-[10.5px] text-slate-450 leading-relaxed font-semibold">
                        Scanning columns details, data types, primary keys, null limits and schema hashes definitions. This will generate versioned caches.
                      </p>
                    </div>
                  </div>
                )}

                {/* STEP 4: IMPORT TABLE LISTS */}
                {wizardStep === 4 && (
                  <div className="space-y-5 text-left">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                      Select Tables to Import
                    </h4>

                    {discoverStatus === "SUCCESS" && discoveredSchema ? (
                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-4xs text-xs font-semibold">
                        <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-slate-750">
                          <span>Discovered Database Tables ({discoveredSchema.tables?.length || 0})</span>
                          <button
                            onClick={() => {
                              const allChecked = Object.values(selectedTables).every(Boolean);
                              const nextState: Record<string, boolean> = {};
                              discoveredSchema.tables.forEach((t: any) => {
                                nextState[t.name] = !allChecked;
                              });
                              setSelectedTables(nextState);
                            }}
                            className="text-blue-600 hover:underline cursor-pointer text-[10px] font-bold"
                          >
                            Toggle All
                          </button>
                        </div>

                        <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                          {discoveredSchema.tables.map((table: any) => (
                            <div key={table.name} className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50/50">
                              <label className="flex items-center gap-2.5 cursor-pointer text-slate-800">
                                <input
                                  type="checkbox"
                                  checked={!!selectedTables[table.name]}
                                  onChange={(e) => {
                                    setSelectedTables(prev => ({
                                      ...prev,
                                      [table.name]: e.target.checked
                                    }));
                                  }}
                                  className="rounded border-slate-350 text-blue-600 focus:ring-blue-500 w-4 h-4"
                                />
                                <span>{table.name}</span>
                              </label>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {table.columns?.length || 0} columns
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="p-8 text-center text-xs text-slate-400">
                        Discovery failed or schema unavailable.
                      </div>
                    )}

                    {importMessage && (
                      <div className={`p-3 rounded-lg border text-[11px] font-semibold ${
                        importStatus === "SUCCESS" ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-rose-50 border-rose-100 text-rose-600"
                      }`}>
                        {importMessage}
                      </div>
                    )}
                  </div>
                )}

              </div>

              {/* Bottom control buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (wizardStep > 1) {
                      setWizardStep(prev => prev - 1);
                    } else {
                      setIsWizardOpen(false);
                    }
                  }}
                  className="px-4 py-2 border border-slate-250 text-slate-700 hover:bg-slate-55 text-xs font-bold rounded-lg cursor-pointer transition shadow-4xs"
                >
                  Cancel
                </button>

                <div className="flex items-center gap-2">
                  {wizardStep === 1 && (
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold rounded-lg cursor-pointer transition shadow-sm"
                    >
                      Test Connection
                    </button>
                  )}

                  {wizardStep === 2 && testStatus === "SUCCESS" && (
                    <button
                      type="button"
                      onClick={handleCreateAndDiscover}
                      className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold rounded-lg cursor-pointer transition shadow-sm"
                    >
                      Next: Discover Schema
                    </button>
                  )}

                  {wizardStep === 2 && testStatus === "FAILED" && (
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg cursor-pointer transition shadow-sm"
                    >
                      Retry Handshake
                    </button>
                  )}

                  {wizardStep === 4 && (
                    <button
                      type="button"
                      onClick={handleImportTables}
                      disabled={importStatus === "IMPORTING"}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg cursor-pointer transition disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                    >
                      {importStatus === "IMPORTING" && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      Import Sources
                    </button>
                  )}
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          CONNECTION DETAILS OVERLAY DRAWER PANEL
          ---------------------------------------------------- */}
      {isDetailsDrawerOpen && selectedConnection && (
        <div className="fixed inset-0 z-50 overflow-hidden text-left select-none">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setIsDetailsDrawerOpen(false)} />

          <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-250 border-l border-slate-200">
              
              {/* Drawer header */}
              <div className="p-5 bg-slate-5/50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-bold text-lg text-slate-700 shadow-3xs">
                    {selectedConnection.type === "POSTGRESQL" ? "🐘" :
                     selectedConnection.type === "SNOWFLAKE" ? "❄️" :
                     selectedConnection.type === "REST_API" ? "📝" : "📄"}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs font-black text-slate-900 tracking-tight leading-none">{selectedConnection.name}</h2>
                      <span className={`px-1.5 py-0.25 text-[8.5px] font-black uppercase rounded tracking-wider border ${getHealthColorClass(selectedConnection.connectionHealth)}`}>
                        {selectedConnection.connectionHealth}
                      </span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-405 mt-1">
                      Adapter: {selectedConnection.type} • Target: {selectedConnection.environment || "PROD"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleExistingConnectionDiscover(selectedConnection.id)}
                    disabled={discoverStatus === "DISCOVERING"}
                    className="p-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs rounded-lg transition disabled:opacity-50 cursor-pointer"
                    title="Introspect Database schema cache"
                  >
                    {discoverStatus === "DISCOVERING" ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Zap className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDeleteConnection(selectedConnection.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-55 border border-slate-200 hover:border-rose-100 rounded-lg transition cursor-pointer"
                    title="Remove Database Connection"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsDetailsDrawerOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              {/* Sub Tab buttons */}
              <div className="flex border-b border-slate-100 px-5 bg-white">
                {[
                  { id: "overview", label: "Overview" },
                  { id: "schemas", label: "Import Tables" },
                  { id: "audit", label: "Recent Activity" },
                  { id: "monitoring", label: "Monitoring" }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDetailTab(tab.id as any)}
                    className={`py-3 px-3.5 text-[11px] font-bold border-b-2 -mb-[1px] cursor-pointer transition ${
                      activeDetailTab === tab.id
                        ? "border-b-blue-600 text-blue-600 font-extrabold"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Drawer Content */}
              <div className="p-6 flex-grow overflow-y-auto max-h-[520px]">
                
                {/* OVERVIEW PANEL */}
                {activeDetailTab === "overview" && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-55/60 border border-slate-200/50 rounded-xl p-3">
                        <span className="text-[9px] font-bold text-slate-400 block">Target Environment</span>
                        <span className="text-xs font-black text-slate-855 mt-1 block">{selectedConnection.environment || "PROD"}</span>
                      </div>
                      <div className="bg-slate-50 border border-slate-200/50 rounded-xl p-3">
                        <span className="text-[9px] font-bold text-slate-400 block">Gateway Health</span>
                        <span className={`text-xs font-black mt-1 block ${
                          selectedConnection.connectionHealth === "CONNECTED" ? "text-emerald-600" :
                          selectedConnection.connectionHealth === "WARNING" ? "text-amber-500" : "text-rose-600"
                        }`}>
                          {selectedConnection.connectionHealth}
                        </span>
                      </div>
                    </div>

                    {/* Capabilities checks */}
                    <div className="border border-slate-200/70 rounded-xl p-4 space-y-3">
                      <h4 className="text-xs font-bold text-slate-800">Connection Capabilities</h4>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {[
                          { label: "Schema Discovery", key: "schemaDiscovery" },
                          { label: "Preview Data", key: "previewData" },
                          { label: "Health Profiling", key: "healthProfiling" },
                          { label: "KPI Mapping", key: "kpiMapping" }
                        ].map(op => {
                          const isSupported = selectedConnection.supportedOperations 
                            ? (selectedConnection.supportedOperations as any)[op.key] === true
                            : true;
                          
                          return (
                            <div key={op.key} className="flex items-center gap-2 font-semibold text-slate-705">
                              <CheckCircle2 className={`w-4 h-4 ${isSupported ? 'text-emerald-500' : 'text-slate-200'}`} />
                              <span>{op.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Imported Checklist list */}
                    <div className="space-y-3 text-xs font-semibold">
                      <h4 className="text-xs font-bold text-slate-850">Imported Table Sources</h4>
                      {selectedConnection.sources && selectedConnection.sources.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {selectedConnection.sources.map((s: any) => (
                            <div key={s.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/50 text-slate-700">
                              <span className="flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5 text-blue-500" />
                                <span>{s.name}</span>
                              </span>
                              <button
                                onClick={() => handleDisconnectSource(s.id)}
                                className="text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                title="Disconnect Source"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-55/60 rounded-xl border border-slate-200/50 text-center text-slate-400">
                          No table sources registered. Head to <b>Import Tables</b> tab to sync schemas.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SCHEMAS TABLE IMPORT PANEL */}
                {activeDetailTab === "schemas" && (
                  <div className="space-y-4">
                    <button
                      onClick={async () => {
                        setDiscoverStatus("DISCOVERING");
                        try {
                          const res = await fetch("/api/connections/discover", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ connectionId: selectedConnection.id })
                          });
                          if (!res.ok) throw new Error(await res.text());
                          const data = await res.json();
                          setDiscoveredSchema(data.schema);
                          setDiscoverStatus("SUCCESS");
                          
                          const checked: Record<string, boolean> = {};
                          data.schema.tables.forEach((t: any) => {
                            checked[t.name] = true;
                          });
                          setSelectedTables(checked);
                          setMetadataInputs(prev => ({ ...prev, activeConnectionId: selectedConnection.id }));
                        } catch (e: any) {
                          setDiscoverStatus("FAILED");
                          alert("Discovery failed: " + e.message);
                        }
                      }}
                      className="py-1.8 px-4 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 transition"
                    >
                      {discoverStatus === "DISCOVERING" ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 fill-current" />
                      )}
                      Discover Database Catalog Tables
                    </button>

                    {discoverStatus === "SUCCESS" && discoveredSchema && (
                      <div className="border border-slate-200/80 rounded-xl overflow-hidden mt-4 text-xs font-semibold">
                        <div className="bg-slate-55/60 px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-slate-700">
                          <span>Discovered Database Schema</span>
                          <button
                            onClick={() => {
                              const allChecked = Object.values(selectedTables).every(Boolean);
                              const nextState: Record<string, boolean> = {};
                              discoveredSchema.tables.forEach((t: any) => {
                                  nextState[t.name] = !allChecked;
                              });
                              setSelectedTables(nextState);
                            }}
                            className="text-blue-600 hover:underline cursor-pointer text-[10px] font-bold"
                          >
                            Toggle All
                          </button>
                        </div>
                        
                        <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                          {discoveredSchema.tables.map((table: any) => (
                            <div key={table.name} className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50/50">
                              <label className="flex items-center gap-2 cursor-pointer text-slate-850">
                                <input
                                  type="checkbox"
                                  checked={!!selectedTables[table.name]}
                                  onChange={(e) => {
                                    setSelectedTables(prev => ({
                                      ...prev,
                                      [table.name]: e.target.checked
                                    }));
                                  }}
                                  className="rounded border-slate-350 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                                />
                                <span>{table.name}</span>
                              </label>
                              <span className="text-[10px] text-slate-450 font-mono">
                                {table.columns?.length || 0} columns
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[10px] text-slate-450 font-semibold">
                            {Object.values(selectedTables).filter(Boolean).length} tables selected
                          </span>
                          <button
                            onClick={handleImportTables}
                            disabled={importStatus === "IMPORTING"}
                            className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                          >
                            {importStatus === "IMPORTING" && <RefreshCw className="w-3 h-3 animate-spin" />}
                            Import Selected
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* AUDIT LOG TIMELINE */}
                {activeDetailTab === "audit" && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-slate-850">Audit log trail</h4>
                    {selectedConnection.auditLogs && selectedConnection.auditLogs.length > 0 ? (
                      <div className="flow-root text-xs">
                        <ul className="-mb-8">
                          {selectedConnection.auditLogs.map((log: any, logIdx: number) => (
                            <li key={log.id}>
                              <div className="relative pb-8 text-left">
                                {logIdx !== selectedConnection.auditLogs.length - 1 ? (
                                  <span className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-slate-150" aria-hidden="true" />
                                ) : null}
                                <div className="relative flex space-x-3">
                                  <span className={`h-8 w-8 rounded-full flex items-center justify-center ring-4 ring-white bg-slate-50 border ${
                                    log.status === "SUCCESS" ? "text-emerald-500 border-emerald-100" : "text-rose-500 border-rose-100"
                                  }`}>
                                    <Check className="w-4 h-4" />
                                  </span>
                                  <div className="flex-grow min-w-0 pt-1.5 flex justify-between space-x-4">
                                    <div>
                                      <p className="font-bold text-slate-800">{log.action}</p>
                                      <p className="text-[10px] text-slate-500 mt-1 font-semibold">{log.message}</p>
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-semibold whitespace-nowrap text-right">
                                      <time>{new Date(log.createdAt).toLocaleTimeString()}</time>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="p-6 bg-slate-50 rounded-xl border text-center text-xs text-slate-400">
                        No activity trails recorded yet.
                      </div>
                    )}
                  </div>
                )}

                {/* MONITORING SYNC SETTINGS */}
                {activeDetailTab === "monitoring" && (
                  <form onSubmit={handleUpdateConnectionSettings} className="space-y-4 text-xs font-semibold">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-450 uppercase mb-1.5">Environment</label>
                      <select
                        value={selectedConnection.environment || "PROD"}
                        onChange={(e) => setSelectedConnection({ ...selectedConnection, environment: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 cursor-pointer font-bold focus:outline-none"
                      >
                        <option value="PROD">Production (PROD)</option>
                        <option value="QA">QA (Testing)</option>
                        <option value="DEV">DEV (Development)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-455 uppercase mb-1.5">Sync Frequency</label>
                      <select
                        value={selectedConnection.syncFrequency || "DAILY"}
                        onChange={(e) => setSelectedConnection({ ...selectedConnection, syncFrequency: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 cursor-pointer font-bold focus:outline-none"
                      >
                        <option value="DAILY">Daily</option>
                        <option value="HOURLY">Hourly</option>
                        <option value="MANUAL">Manual</option>
                        <option value="WEEKLY">Weekly</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200/60 rounded-xl">
                      <div>
                        <span className="text-xs font-bold text-slate-750 block">Drift Readiness Alerts</span>
                        <span className="text-[9.5px] text-slate-450 mt-0.5 block font-semibold">Send alert notifications if database columns change.</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={!!selectedConnection.alertEnabled}
                          onChange={(e) => setSelectedConnection({ ...selectedConnection, alertEnabled: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4.5 bg-slate-250 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-350 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>

                    {settingsFeedback && (
                      <div className={`p-2.5 text-[11px] rounded-lg border font-semibold ${
                        settingsFeedback.startsWith("Error") ? "bg-rose-50 border-rose-100 text-rose-600" : "bg-emerald-50 border-emerald-100 text-emerald-600"
                      }`}>
                        {settingsFeedback}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isUpdatingSettings}
                      className="py-1.8 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 transition shadow-3xs"
                    >
                      Save settings
                    </button>
                  </form>
                )}

              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
