import React, { useState, useEffect, useCallback } from "react";
import {
  Server,
  Plug,
  Unplug,
  Wrench,
  ShieldCheck,
  AlertTriangle,
  Play,
  Clock,
  History,
  FileCode,
  Layers,
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RefreshCw,
  Plus,
  Terminal,
  ExternalLink,
} from "lucide-react";
import {
  api,
  MCPServerConfig,
  MCPTool,
  MCPResource,
  MCPPrompt,
  MCPToolExecutionResponse,
  MCPExecutionLog,
} from "@/lib/api";
import { toast } from "sonner";

export function MCPIntegrationCentre() {
  const [servers, setServers] = useState<MCPServerConfig[]>([]);
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [resources, setResources] = useState<MCPResource[]>([]);
  const [prompts, setPrompts] = useState<MCPPrompt[]>([]);
  const [logs, setLogs] = useState<MCPExecutionLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [selectedServerId, setSelectedServerId] = useState<string>("ALL");
  const [activeTab, setActiveTab] = useState<"tools" | "resources" | "prompts" | "history">("tools");
  const [searchQuery, setSearchQuery] = useState("");

  // Tool Execution Modal State
  const [executingTool, setExecutingTool] = useState<MCPTool | null>(null);
  const [toolArguments, setToolArguments] = useState<Record<string, any>>({});
  const [executionState, setExecutionState] = useState<
    "READY" | "RUNNING" | "COMPLETED" | "FAILED" | "REQUIRES_APPROVAL"
  >("READY");
  const [executionResult, setExecutionResult] = useState<MCPToolExecutionResponse | null>(null);
  const [userApproved, setUserApproved] = useState(false);

  // Add Server Modal
  const [showAddServerModal, setShowAddServerModal] = useState(false);
  const [newServerId, setNewServerId] = useState("");
  const [newServerName, setNewServerName] = useState("");
  const [newServerDesc, setNewServerDesc] = useState("");
  const [newServerType, setNewServerType] = useState("in_process");
  const [newServerCommand, setNewServerCommand] = useState("");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const serverList = await api.mcp.listServers();
      setServers(serverList);

      const toolList = await api.mcp.listTools();
      setTools(toolList);

      const logList = await api.mcp.getLogs(30);
      setLogs(logList);
    } catch (err: any) {
      toast.error(err.message || "Failed to load MCP integrations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConnect = async (serverId: string) => {
    try {
      toast.info(`Connecting to MCP server '${serverId}' and discovering capabilities...`);
      const updated = await api.mcp.connectServer(serverId);
      toast.success(`Server '${updated.name}' connected! Discovered ${updated.tools_count} tools.`);
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to connect to MCP server");
    }
  };

  const handleDisconnect = async (serverId: string) => {
    try {
      await api.mcp.disconnectServer(serverId);
      toast.info(`Server '${serverId}' disconnected.`);
      await fetchData();
    } catch (err: any) {
      toast.error("Failed to disconnect server");
    }
  };

  const openExecuteModal = (tool: MCPTool) => {
    setExecutingTool(tool);
    setExecutionState("READY");
    setExecutionResult(null);
    setUserApproved(false);

    // Initialize default arguments from input_schema
    const initialArgs: Record<string, any> = {};
    const props = tool.input_schema?.properties || {};
    Object.keys(props).forEach((key) => {
      const p = props[key];
      if (p.default !== undefined) {
        initialArgs[key] = p.default;
      } else if (p.type === "integer" || p.type === "number") {
        initialArgs[key] = key === "limit" ? 5 : 2;
      } else if (p.type === "boolean") {
        initialArgs[key] = false;
      } else {
        initialArgs[key] = key === "competency_code" ? "STAT-SAMPLING" : "";
      }
    });
    setToolArguments(initialArgs);
  };

  const handleExecuteTool = async (forceApproved = false) => {
    if (!executingTool) return;

    try {
      setExecutionState("RUNNING");
      const res = await api.mcp.executeTool(
        executingTool.server_id,
        executingTool.name,
        toolArguments,
        forceApproved || userApproved
      );

      setExecutionResult(res);

      if (res.status === "requires_approval") {
        setExecutionState("REQUIRES_APPROVAL");
        toast.warning(res.approval_message || "Action requires explicit confirmation");
      } else if (res.status === "failed") {
        setExecutionState("FAILED");
        toast.error(res.error || "Tool execution failed");
      } else {
        setExecutionState("COMPLETED");
        toast.success(`Tool '${executingTool.name}' executed in ${res.duration_ms}ms`);
      }

      // Refresh execution logs
      const logList = await api.mcp.getLogs(30);
      setLogs(logList);
    } catch (err: any) {
      setExecutionState("FAILED");
      setExecutionResult({
        execution_id: "err",
        tool_name: executingTool.name,
        server_id: executingTool.server_id,
        status: "failed",
        error: err.message || "Execution failed",
        duration_ms: 0,
        timestamp: new Date().toISOString(),
      });
      toast.error(err.message || "Failed to execute tool");
    }
  };

  const handleAddServer = async () => {
    if (!newServerId.trim() || !newServerName.trim()) {
      toast.error("Please provide Server ID and Name");
      return;
    }

    try {
      await api.mcp.registerServer({
        server_id: newServerId.toLowerCase().trim().replace(/\s+/g, "-"),
        name: newServerName.trim(),
        description: newServerDesc.trim() || "External MCP integration",
        server_type: newServerType,
        command: newServerCommand.trim() || undefined,
        allowed_roles: ["ADMIN", "TRAINER"],
      });
      toast.success("New MCP server registered successfully!");
      setShowAddServerModal(false);
      setNewServerId("");
      setNewServerName("");
      setNewServerDesc("");
      setNewServerCommand("");
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to register server");
    }
  };

  const filteredTools = tools.filter((t) => {
    if (selectedServerId !== "ALL" && t.server_id !== selectedServerId) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.server_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-purple-50 text-[#7c3aed] border border-purple-100">
            <Server size={22} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#123057]">Model Context Protocol (MCP) Integration Centre</h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                Protocol v2.3 Active
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Discover, configure, and safely invoke official civil service knowledge tools, catalog queries, and curriculum capabilities.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddServerModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-all cursor-pointer"
          >
            <Plus size={14} />
            <span>Add MCP Server</span>
          </button>
          <button
            type="button"
            onClick={fetchData}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            title="Refresh discovery"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Configured MCP Servers Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Configured MCP Servers ({servers.length})
          </h3>
          <span className="text-[11px] text-slate-500 font-medium">
            {servers.filter((s) => s.status === "connected").length} Connected · Actual Protocol Discovery
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {servers.map((s) => {
            const isConnected = s.status === "connected";
            const isConnecting = s.status === "connecting";
            const isError = s.status === "error";

            return (
              <div
                key={s.server_id}
                className={`p-5 rounded-2xl bg-white border transition-all shadow-xs flex flex-col justify-between space-y-4 ${
                  isConnected
                    ? "border-emerald-300 ring-1 ring-emerald-100"
                    : "border-[#dfe7f0] hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="p-2 rounded-xl bg-slate-50 text-slate-700 border border-slate-200">
                      <Server size={18} />
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        isConnected
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : isConnecting
                          ? "bg-amber-50 text-amber-700 border border-amber-200 animate-pulse"
                          : isError
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isConnected
                            ? "bg-emerald-500 animate-ping"
                            : isConnecting
                            ? "bg-amber-500"
                            : "bg-slate-400"
                        }`}
                      />
                      <span className="capitalize">{s.status}</span>
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-[#123057] mt-3">{s.name}</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                    {s.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100 text-[10px] text-slate-500">
                    <span className="font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                      {s.tools_count} Tools
                    </span>
                    <span>•</span>
                    <span>{s.resources_count} Resources</span>
                    <span>•</span>
                    <span>{s.prompts_count} Prompts</span>
                  </div>

                  {s.last_connected_at && (
                    <div className="text-[10px] text-slate-400 mt-1.5">
                      Last Connected: {new Date(s.last_connected_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  {isConnected ? (
                    <button
                      type="button"
                      onClick={() => handleDisconnect(s.server_id)}
                      className="w-full py-2 rounded-xl border border-red-200 bg-red-50/50 text-red-700 text-xs font-semibold hover:bg-red-100 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Unplug size={13} />
                      <span>Disconnect</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConnect(s.server_id)}
                      className="w-full py-2 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Plug size={13} />
                      <span>Connect & Discover</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs: Discovered Tools | Resources | Prompts | Execution History */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            {[
              { id: "tools", label: `Discovered Tools (${tools.length})`, icon: Wrench },
              { id: "history", label: `Execution History (${logs.length})`, icon: History },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === id
                    ? "bg-[#123057] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {activeTab === "tools" && (
            <div className="flex items-center gap-2">
              <select
                value={selectedServerId}
                onChange={(e) => setSelectedServerId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-medium focus:outline-hidden"
              >
                <option value="ALL">All MCP Servers</option>
                {servers.map((s) => (
                  <option key={s.server_id} value={s.server_id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools..."
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Tools Gallery */}
        {activeTab === "tools" && (
          <div className="space-y-3">
            {filteredTools.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No tools discovered matching the selected filter. Connect servers to discover tools.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTools.map((tool) => {
                  const paramCount = Object.keys(tool.input_schema?.properties || {}).length;

                  return (
                    <div
                      key={`${tool.server_id}-${tool.name}`}
                      className="p-4 rounded-xl border border-[#dfe7f0] hover:border-purple-300 transition-all bg-white shadow-2xs space-y-3 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                          <span className="font-mono text-purple-700 bg-purple-50 font-bold px-2 py-0.5 rounded">
                            {tool.server_name}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {tool.requires_approval && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
                                title="Requires explicit human approval"
                              >
                                <ShieldCheck size={10} />
                                <span>Approval Gate</span>
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-slate-100 text-slate-600">
                              {tool.allowed_roles.join(", ")}
                            </span>
                          </div>
                        </div>

                        <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Wrench size={13} className="text-[#123057]" />
                          <span>{tool.name}</span>
                        </h4>

                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {tool.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-400 font-mono text-[10px]">
                          Schema: {paramCount} parameter{paramCount !== 1 ? "s" : ""}
                        </span>

                        <button
                          type="button"
                          onClick={() => openExecuteModal(tool)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#123057] text-white hover:bg-[#1a447a] transition-all cursor-pointer shadow-2xs"
                        >
                          <Play size={12} />
                          <span>Invoke Tool</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Execution History Audit Log */}
        {activeTab === "history" && (
          <div className="space-y-3">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No tool executions logged yet. Invoked tools will be audited here.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden text-xs">
                {logs.map((log) => {
                  const isSuccess = log.status === "completed";
                  return (
                    <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{log.tool_name}</span>
                          <span className="text-[10px] font-mono text-slate-500">[{log.server_id}]</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              isSuccess
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {log.status.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate font-mono">
                          Args: {JSON.stringify(log.arguments)}
                        </div>
                      </div>

                      <div className="text-right shrink-0 text-[11px] text-slate-400">
                        <div className="font-mono text-slate-600 font-medium">{log.duration_ms} ms</div>
                        <div>{new Date(log.created_at).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tool Execution Modal */}
      {executingTool && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 animate-fadeIn">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#dfe7f0] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Wrench size={16} className="text-purple-600" />
                  <h3 className="text-sm font-bold text-[#123057]">
                    Execute Tool: {executingTool.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Server: <strong>{executingTool.server_name}</strong> · Role: {executingTool.allowed_roles.join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExecutingTool(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700">
                {executingTool.description}
              </div>

              {/* Dynamic Form generated from input_schema */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                  Input Parameters
                </h4>

                {Object.keys(executingTool.input_schema?.properties || {}).length === 0 ? (
                  <p className="text-slate-400 italic">This tool does not require input parameters.</p>
                ) : (
                  Object.keys(executingTool.input_schema.properties).map((propKey) => {
                    const prop = executingTool.input_schema.properties[propKey];
                    const isRequired = (executingTool.input_schema.required || []).includes(propKey);

                    return (
                      <div key={propKey} className="space-y-1">
                        <label className="font-semibold text-slate-700 flex items-center justify-between">
                          <span>
                            {propKey} {isRequired && <span className="text-red-500">*</span>}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            type: {prop.type || "string"}
                          </span>
                        </label>
                        {prop.description && (
                          <div className="text-[10px] text-slate-400">{prop.description}</div>
                        )}

                        {prop.type === "boolean" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(toolArguments[propKey])}
                            onChange={(e) =>
                              setToolArguments({ ...toolArguments, [propKey]: e.target.checked })
                            }
                            className="rounded-sm accent-[#123057]"
                          />
                        ) : prop.type === "integer" || prop.type === "number" ? (
                          <input
                            type="number"
                            value={toolArguments[propKey] ?? 0}
                            onChange={(e) =>
                              setToolArguments({ ...toolArguments, [propKey]: Number(e.target.value) })
                            }
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-[#123057]"
                          />
                        ) : (
                          <input
                            type="text"
                            value={toolArguments[propKey] || ""}
                            onChange={(e) =>
                              setToolArguments({ ...toolArguments, [propKey]: e.target.value })
                            }
                            placeholder={prop.title || propKey}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-[#123057]"
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Sensitive Action Approval Check */}
              {executingTool.requires_approval && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                  <div className="font-bold text-amber-900 flex items-center gap-1.5">
                    <ShieldCheck size={15} />
                    <span>Human Approval Gate Required</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    This action makes stateful changes. You must check the confirmation below to authorize execution.
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={userApproved}
                      onChange={(e) => setUserApproved(e.target.checked)}
                      className="rounded-sm accent-amber-600"
                    />
                    <span className="font-bold text-amber-900 text-xs">
                      I authorize execution of this tool on behalf of my civil service role
                    </span>
                  </label>
                </div>
              )}

              {/* Real-Time Execution Output Result Viewer */}
              {executionResult && (
                <div className="space-y-2 pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Terminal size={14} />
                      <span>Execution Result</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-500">{executionResult.duration_ms} ms</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          executionResult.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : executionResult.status === "requires_approval"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {executionResult.status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 text-emerald-400 font-mono text-[11px] leading-relaxed max-h-[250px] overflow-y-auto whitespace-pre-wrap select-text">
                    {executionResult.error ? (
                      <span className="text-red-400">Error: {executionResult.error}</span>
                    ) : typeof executionResult.result === "object" ? (
                      JSON.stringify(executionResult.result, null, 2)
                    ) : (
                      String(executionResult.result)
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                State: <strong>{executionState}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExecutingTool(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => handleExecuteTool(userApproved)}
                  disabled={executionState === "RUNNING"}
                  className="px-5 py-2 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs"
                >
                  {executionState === "RUNNING" ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Executing...</span>
                    </>
                  ) : (
                    <>
                      <Play size={13} />
                      <span>Run Tool</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add External MCP Server Modal */}
      {showAddServerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
                <Plus size={16} />
                <span>Register External MCP Server</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddServerModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Server ID (slug):</label>
                <input
                  type="text"
                  value={newServerId}
                  onChange={(e) => setNewServerId(e.target.value)}
                  placeholder="e.g. state-training-portal"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Display Name:</label>
                <input
                  type="text"
                  value={newServerName}
                  onChange={(e) => setNewServerName(e.target.value)}
                  placeholder="e.g. State Administrative Training Academy"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Description:</label>
                <textarea
                  value={newServerDesc}
                  onChange={(e) => setNewServerDesc(e.target.value)}
                  rows={2}
                  placeholder="Official integration providing regional capability data..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Server Type:</label>
                  <select
                    value={newServerType}
                    onChange={(e) => setNewServerType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="in_process">In-Process FastMCP</option>
                    <option value="stdio">Standard I/O Subprocess</option>
                    <option value="sse">HTTP / SSE Endpoint</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Command / URL:</label>
                  <input
                    type="text"
                    value={newServerCommand}
                    onChange={(e) => setNewServerCommand(e.target.value)}
                    placeholder="python -m my_mcp_server"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddServerModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddServer}
                className="px-4 py-2 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] cursor-pointer"
              >
                Register Server
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
