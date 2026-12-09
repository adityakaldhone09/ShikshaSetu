import React, { useState } from "react";
import {
  Bot,
  FileText,
  Compass,
  FileQuestion,
  PenTool,
  Target,
  BookOpen,
  BarChart2,
  Server,
  Sparkles,
  ArrowRight,
  Search,
  Filter,
  CheckCircle2,
  Shield,
  Layers,
  ChevronLeft,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/i18n";

// Tools Subcomponents
import { DocumentIntelligenceTool } from "./DocumentIntelligenceTool";
import { RAGExplorerTool } from "./RAGExplorerTool";
import { QuestionGeneratorTool } from "./QuestionGeneratorTool";
import { QuizBuilderTool } from "./QuizBuilderTool";
import { CompetencyAnalyzerTool } from "./CompetencyAnalyzerTool";
import { RecommendationAssistantTool } from "./RecommendationAssistantTool";
import { LearningAnalyticsTool } from "./LearningAnalyticsTool";
import { MCPIntegrationCentre } from "./MCPIntegrationCentre";

export type ToolId =
  | "document-intelligence"
  | "rag-explorer"
  | "question-generator"
  | "quiz-builder"
  | "competency-analyzer"
  | "recommendation-assistant"
  | "learning-analytics"
  | "mcp-integrations";

interface ToolDefinition {
  id: ToolId;
  title: string;
  category: "core" | "mcp";
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentColor: string;
  accentBg: string;
  allowedRoles: string[];
  statusText: string;
  badge?: string;
}

export function AIToolsWorkspace() {
  const { user } = useAuth();
  const { isHindi } = useTranslation();
  const rawRole = (user?.access_role || user?.application_role || "OFFICIAL").toUpperCase();
  const userRole = rawRole === "EMPLOYEE" ? "OFFICIAL" : rawRole;

  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "core" | "mcp">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMaterialIdForGen, setActiveMaterialIdForGen] = useState<string | undefined>();

  const tools: ToolDefinition[] = [
    {
      id: "document-intelligence",
      title: isHindi ? "दस्तावेज़ इंटेलिजेंस" : "Document Intelligence",
      category: "core",
      description: "Upload and extract learning materials (PDF, DOCX, PPTX), inspect semantic chunks, and review pipeline indexing status.",
      icon: FileText,
      accentColor: "text-blue-700",
      accentBg: "bg-blue-50 border-blue-200",
      allowedRoles: ["TRAINER", "ADMIN"],
      statusText: "Ready",
      badge: "Core Tool",
    },
    {
      id: "rag-explorer",
      title: isHindi ? "आरएजी एक्सप्लोरर" : "RAG Knowledge Explorer",
      category: "core",
      description: "Search across indexed curriculum manuals. Inspect Reciprocal Rank Fusion (RRF) scores, document/page citations, and prompt context.",
      icon: Compass,
      accentColor: "text-purple-700",
      accentBg: "bg-purple-50 border-purple-200",
      allowedRoles: ["OFFICIAL", "TRAINER", "ADMIN"],
      statusText: "Active",
      badge: "Hybrid RRF",
    },
    {
      id: "question-generator",
      title: isHindi ? "एआई प्रश्न निर्माता" : "AI Question Generator",
      category: "core",
      description: "Synthesize Bloom-grounded MCQs from curriculum materials with automatic duplicate detection and cognitive progression alignment.",
      icon: FileQuestion,
      accentColor: "text-orange-700",
      accentBg: "bg-orange-50 border-orange-200",
      allowedRoles: ["TRAINER", "ADMIN"],
      statusText: "Ready",
      badge: "Bloom's Guardrails",
    },
    {
      id: "quiz-builder",
      title: isHindi ? "प्रश्नोत्तरी स्टूडियो" : "Quiz Builder & Studio",
      category: "core",
      description: "Assemble approved questions by competency, configure passing thresholds, preview learner view, and publish assessments.",
      icon: PenTool,
      accentColor: "text-teal-700",
      accentBg: "bg-teal-50 border-teal-200",
      allowedRoles: ["TRAINER", "ADMIN"],
      statusText: "Ready",
      badge: "Assessment Studio",
    },
    {
      id: "competency-analyzer",
      title: isHindi ? "क्षमता विश्लेषक" : "Competency Analyzer",
      category: "core",
      description: "Deterministic comparison of current proficiency versus statutory role requirements with Two-Tier Evidence Ledger tracking.",
      icon: Target,
      accentColor: "text-emerald-700",
      accentBg: "bg-emerald-50 border-emerald-200",
      allowedRoles: ["OFFICIAL", "TRAINER", "ADMIN"],
      statusText: "Active",
      badge: "Two-Tier Ledger",
    },
    {
      id: "recommendation-assistant",
      title: isHindi ? "अनुशंसा सहायक" : "Recommendation Assistant",
      category: "core",
      description: "Discover iGOT Karmayogi courses and NSSTA programmes with transparent 5-factor scoring explanations (gap, role, demand, level, mode).",
      icon: BookOpen,
      accentColor: "text-sky-700",
      accentBg: "bg-sky-50 border-sky-200",
      allowedRoles: ["OFFICIAL", "TRAINER", "ADMIN"],
      statusText: "Active",
      badge: "5-Factor Engine",
    },
    {
      id: "learning-analytics",
      title: isHindi ? "अधिगम विश्लेषण" : "Learning Analytics",
      category: "core",
      description: "Track competency improvement trajectories, assessment pass rates, quiz performance, and verified evidence accumulation.",
      icon: BarChart2,
      accentColor: "text-indigo-700",
      accentBg: "bg-indigo-50 border-indigo-200",
      allowedRoles: ["OFFICIAL", "TRAINER", "ADMIN"],
      statusText: "Active",
      badge: "Longitudinal",
    },
    {
      id: "mcp-integrations",
      title: isHindi ? "एमसीपी एकीकरण केंद्र" : "MCP Integration Centre",
      category: "mcp",
      description: "Discover, connect, and safely invoke tools across official MCP servers (ShikshaSetu Core, iGOT Hub, NSSTA Calendar) via Model Context Protocol.",
      icon: Server,
      accentColor: "text-purple-700",
      accentBg: "bg-purple-50 border-purple-200",
      allowedRoles: ["OFFICIAL", "TRAINER", "ADMIN"],
      statusText: "Connected (3 Servers)",
      badge: "MCP v2.3 Protocol",
    },
  ];

  // Filter tools by role and category
  const visibleTools = tools.filter((tool) => {
    // 1. Role permission
    const hasRole =
      userRole === "ADMIN" ||
      tool.allowedRoles.includes(userRole) ||
      (userRole === "TRAINER" && tool.allowedRoles.includes("TRAINER")) ||
      (userRole === "OFFICIAL" && tool.allowedRoles.includes("OFFICIAL"));

    if (!hasRole) return false;

    // 2. Category filter
    if (categoryFilter !== "ALL" && tool.category !== categoryFilter) return false;

    // 3. Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        (tool.badge && tool.badge.toLowerCase().includes(q))
      );
    }

    return true;
  });

  const renderActiveTool = () => {
    switch (activeTool) {
      case "document-intelligence":
        return (
          <DocumentIntelligenceTool
            onSelectForQuestionGen={(matId) => {
              setActiveMaterialIdForGen(matId);
              setActiveTool("question-generator");
            }}
          />
        );
      case "rag-explorer":
        return <RAGExplorerTool />;
      case "question-generator":
        return (
          <QuestionGeneratorTool
            initialMaterialId={activeMaterialIdForGen}
            onNavigateToQuizStudio={() => setActiveTool("quiz-builder")}
          />
        );
      case "quiz-builder":
        return <QuizBuilderTool />;
      case "competency-analyzer":
        return <CompetencyAnalyzerTool />;
      case "recommendation-assistant":
        return <RecommendationAssistantTool />;
      case "learning-analytics":
        return <LearningAnalyticsTool />;
      case "mcp-integrations":
        return <MCPIntegrationCentre />;
      default:
        return null;
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-9 py-6 space-y-6 animate-fadeIn">
      {/* If a tool is active, display the active tool view with back breadcrumb */}
      {activeTool ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setActiveTool(null);
              setActiveMaterialIdForGen(undefined);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123057] hover:text-blue-700 transition-all cursor-pointer group"
          >
            <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to AI Tools Workspace</span>
          </button>

          {renderActiveTool()}
        </div>
      ) : (
        /* Workspace Catalog View */
        <div className="space-y-6">
          {/* Header Card */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#123057] to-[#1c4b82] text-white shadow-md relative overflow-hidden">
            <div className="relative z-10 max-w-3xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-white/10 backdrop-blur-xs text-white">
                  <Bot size={18} />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-blue-200">
                  SHIKSHASETU AI WORKSPACE & MCP INTEGRATIONS
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Intelligent Capability Workspace
              </h1>

              <p className="text-xs text-blue-100 leading-relaxed max-w-2xl">
                Unified government intelligence suite combining verified curriculum RAG, Bloom-aware question generation, 5-factor learning recommendations, and extensible Model Context Protocol (MCP) integrations.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs font-semibold text-white border border-white/20">
                  <Shield size={12} className="text-emerald-300" />
                  <span>Role: {userRole}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs font-semibold text-white border border-white/20">
                  <CheckCircle2 size={12} className="text-emerald-300" />
                  <span>{visibleTools.length} Authorized Tools Available</span>
                </span>
              </div>
            </div>

            {/* Decorative element */}
            <div className="absolute right-0 top-0 bottom-0 w-80 bg-gradient-to-l from-white/5 to-transparent pointer-events-none" />
          </div>

          {/* Catalog Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#dfe7f0] shadow-2xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCategoryFilter("ALL")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === "ALL"
                    ? "bg-[#123057] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Tools ({tools.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter("core")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === "core"
                    ? "bg-[#123057] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Core ShikshaSetu Tools (7)
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter("mcp")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === "mcp"
                    ? "bg-[#123057] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                MCP Integrations
              </button>
            </div>

            <div className="relative sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools & features..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:border-[#123057]"
              />
            </div>
          </div>

          {/* Tool Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleTools.map((tool) => {
              const Icon = tool.icon;

              return (
                <div
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className="p-5 rounded-2xl bg-white border border-[#dfe7f0] hover:border-slate-300 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <span className={`p-2.5 rounded-xl ${tool.accentBg} ${tool.accentColor} border shadow-2xs group-hover:scale-105 transition-transform`}>
                        <Icon size={20} />
                      </span>

                      {tool.badge && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {tool.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[#123057] group-hover:text-blue-700 transition-colors">
                      {tool.title}
                    </h3>

                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed line-clamp-3">
                      {tool.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>{tool.statusText}</span>
                    </span>

                    <span className="font-bold text-[#123057] group-hover:text-blue-700 inline-flex items-center gap-1 text-xs">
                      <span>Launch Tool</span>
                      <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default AIToolsWorkspace;
