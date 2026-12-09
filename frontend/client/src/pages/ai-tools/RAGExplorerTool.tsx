import React, { useState } from "react";
import {
  Search,
  Sparkles,
  BookOpen,
  Layers,
  Copy,
  Check,
  Filter,
  FileText,
  Clock,
  Compass,
  ArrowRight,
} from "lucide-react";
import { api, RAGExploreResponse, RAGPassage } from "@/lib/api";
import { toast } from "sonner";

export function RAGExplorerTool() {
  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState(5);
  const [searchMode, setSearchMode] = useState<"hybrid" | "keyword" | "vector">("hybrid");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RAGExploreResponse | null>(null);
  const [copiedContext, setCopiedContext] = useState(false);
  const [showContextPreview, setShowContextPreview] = useState(false);

  const sampleQueries = [
    "Sampling techniques for large-scale socio-economic surveys",
    "Compilation of Consumer Price Index and base year revision",
    "Principles of National Accounts Statistics and Gross Value Added",
    "Statistical anomaly detection in administrative records",
  ];

  const handleSearch = async (queryText?: string) => {
    const q = (queryText || query).trim();
    if (!q) {
      toast.error("Please enter a curriculum concept or search query");
      return;
    }

    try {
      setLoading(true);
      const res = await api.rag.explore({
        query: q,
        top_k: topK,
        search_mode: searchMode,
      });
      setResult(res);
      toast.success(`Retrieved ${res.passages.length} grounded passages (${res.retrieval_ms}ms)`);
    } catch (err: any) {
      toast.error(err.message || "RAG exploration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyContext = () => {
    if (!result?.llm_context_preview) return;
    navigator.clipboard.writeText(result.llm_context_preview);
    setCopiedContext(true);
    toast.success("LLM context prompt copied to clipboard");
    setTimeout(() => setCopiedContext(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-purple-50 text-purple-700 border border-purple-100">
            <Compass size={22} />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#123057]">RAG Knowledge Explorer</h2>
            <p className="text-xs text-slate-500">
              Query verified curriculum manuals and textbooks. Inspect Reciprocal Rank Fusion (RRF) scores, source document page references, and preview the exact context injected into the LLM.
            </p>
          </div>
        </div>

        {/* Search Bar & Mode Controls */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Enter statistical concept, survey methodology, or policy query..."
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-hidden focus:border-[#123057] transition-all"
              />
            </div>

            <button
              type="button"
              onClick={() => handleSearch()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#123057] text-white text-xs font-semibold hover:bg-[#1a447a] transition-all shadow-xs disabled:opacity-50 cursor-pointer shrink-0"
            >
              {loading ? <Sparkles size={14} className="animate-spin" /> : <Search size={14} />}
              <span>{loading ? "Retrieving..." : "Explore RAG"}</span>
            </button>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Suggested:</span>
              {sampleQueries.map((sq, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setQuery(sq);
                    handleSearch(sq);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all cursor-pointer"
                >
                  {sq.slice(0, 32)}...
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Mode:</span>
                <select
                  value={searchMode}
                  onChange={(e: any) => setSearchMode(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 text-[11px] font-medium focus:outline-hidden"
                >
                  <option value="hybrid">Hybrid RRF (Keyword + Vector)</option>
                  <option value="keyword">Keyword Text Match</option>
                  <option value="vector">Dense Cosine Vector</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Top K:</span>
                <select
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 text-[11px] font-medium focus:outline-hidden"
                >
                  <option value={3}>3 Passages</option>
                  <option value={5}>5 Passages</option>
                  <option value={10}>10 Passages</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Results Section */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
          {/* Retrieved Passages Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs">
                <h3 className="font-bold text-[#123057]">Retrieved Source Passages</h3>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px]">
                  {result.passages.length} Hits
                </span>
                <span className="text-slate-400">•</span>
                <span className="text-slate-500 font-mono text-[11px]">{result.retrieval_ms} ms</span>
              </div>

              <button
                type="button"
                onClick={() => setShowContextPreview(!showContextPreview)}
                className="text-xs font-semibold text-purple-700 hover:text-purple-900 cursor-pointer"
              >
                {showContextPreview ? "Hide LLM Context" : "Preview LLM Context Prompt →"}
              </button>
            </div>

            {result.passages.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs bg-white rounded-2xl border border-slate-200">
                No verified passages matched your query. Try broadening search terms or switching to Keyword search mode.
              </div>
            ) : (
              result.passages.map((p, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-[#dfe7f0] hover:border-purple-300 transition-all shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 font-bold text-[10px] shrink-0">
                        Rank #{idx + 1}
                      </span>
                      <span className="font-bold text-slate-800 truncate" title={p.material_title}>
                        {p.material_title}
                      </span>
                      {p.page_number && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium shrink-0">
                          Page {p.page_number}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[10px]">
                        {p.match_type}
                      </span>
                      <span className="font-mono text-slate-600 font-bold text-[10px]">
                        Score: {p.score.toFixed(4)}
                      </span>
                    </div>
                  </div>

                  {p.section && (
                    <div className="text-[11px] font-semibold text-slate-500">
                      Section: {p.section}
                    </div>
                  )}

                  <div className="text-xs text-slate-700 leading-relaxed font-sans select-text whitespace-pre-wrap">
                    {p.text}
                  </div>

                  <div className="text-[10px] text-slate-400 font-mono pt-1">
                    Chunk ID: {p.chunk_id} • ~{p.token_count || 120} tokens
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Context Preview Sidebar */}
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#123057] flex items-center gap-1.5">
                  <FileText size={16} />
                  <span>LLM Prompt Preview</span>
                </h3>
                <button
                  type="button"
                  onClick={handleCopyContext}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  {copiedContext ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  <span>{copiedContext ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                This exact augmented curriculum payload is injected into the LLM system prompt for grounded capability advisory.
              </p>

              <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[10px] leading-relaxed max-h-[380px] overflow-y-auto whitespace-pre-wrap select-text">
                {result.llm_context_preview}
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles size={13} />
                  <span>Strict Grounding Enforced</span>
                </div>
                <p className="text-[10px] leading-relaxed">
                  Hallucinations are blocked. Answers must derive exclusively from the retrieved passages above with verifiable citations.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
