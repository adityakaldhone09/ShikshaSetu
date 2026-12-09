import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Search,
  ExternalLink,
  HelpCircle,
  Sparkles,
  Award,
  Layers,
  Clock,
  CheckCircle2,
  Filter,
  BarChart2,
  Info,
} from "lucide-react";
import { api, RecommendationResponse, LearningRecommendation, RecommendationExplanationDetail } from "@/lib/api";
import { toast } from "sonner";

export function RecommendationAssistantTool() {
  const [recommendations, setRecommendations] = useState<LearningRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterQuery, setFilterQuery] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<string>("ALL");
  const [selectedExplanation, setSelectedExplanation] = useState<RecommendationExplanationDetail | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    async function loadRecs() {
      try {
        setLoading(true);
        const res = await api.recommendations.me();
        setRecommendations(res.recommendations || []);
      } catch (err: any) {
        toast.error("Failed to load recommendations");
      } finally {
        setLoading(false);
      }
    }
    loadRecs();
  }, []);

  const handleExplain = async (rec: LearningRecommendation) => {
    try {
      setExplaining(true);
      setModalOpen(true);
      const res = await api.explainRecommendation(rec.resource.resource_id, rec.competency_code);
      setSelectedExplanation(res);
    } catch (err: any) {
      // Fallback to local explanation
      setSelectedExplanation({
        resource_id: rec.resource.resource_id,
        title: rec.resource.title,
        provider: rec.provider,
        competency_code: rec.competency_code,
        competency_name: rec.competency_name,
        overall_match_score: rec.score,
        summary: rec.explanation?.summary || `Recommended for role competence in ${rec.competency_name}`,
        why_recommended: rec.explanation?.why_recommended || "Addresses active competency gap.",
        gap_size: rec.gap,
        current_level: rec.current_level,
        required_level: rec.required_level,
        priority: "HIGH",
        score_breakdown: (rec.explanation?.score_breakdown || []).map((sb) => ({
          name: sb.name,
          weight: sb.weight,
          score: sb.score,
          value: sb.value,
          description: `Weighted contribution: ${(sb.value * 100).toFixed(1)}%`,
        })),
      });
    } finally {
      setExplaining(false);
    }
  };

  const filteredRecs = recommendations.filter((r) => {
    if (selectedProvider !== "ALL" && r.provider.toUpperCase() !== selectedProvider) {
      return false;
    }
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    return (
      r.resource.title.toLowerCase().includes(q) ||
      r.competency_name.toLowerCase().includes(q) ||
      r.competency_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
            <BookOpen size={22} />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#123057]">Recommendation Assistant</h2>
            <p className="text-xs text-slate-500">
              Personalized capability interventions matching verified iGOT Karmayogi courses and NSSTA training programmes with transparent 5-factor scoring explanations.
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search by course title, competency code, or provider..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:border-[#123057]"
            />
          </div>

          <div className="flex items-center gap-2">
            {["ALL", "IGOT", "NSSTA"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedProvider(p)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  selectedProvider === p
                    ? "bg-[#123057] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {p === "ALL" ? "All Providers" : p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recommendations Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs">
          Calculating 5-factor capability recommendations...
        </div>
      ) : filteredRecs.length === 0 ? (
        <div className="p-8 text-center text-slate-400 text-xs bg-white rounded-2xl border border-slate-200">
          No courses matched your current filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRecs.map((rec, idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-white border border-[#dfe7f0] hover:border-blue-300 transition-all shadow-xs flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
                  <span className="px-2 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {rec.provider}
                  </span>
                  <span className="font-mono text-slate-500 font-semibold text-[10px]">
                    Match Score: {(rec.score * 100).toFixed(0)}%
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-800 leading-snug">
                  {rec.resource.title}
                </h3>

                <div className="flex flex-wrap items-center gap-2 mt-2 text-[10px] text-slate-500">
                  <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                    {rec.competency_name}
                  </span>
                  <span>•</span>
                  <span>Gap Size: -{rec.gap.toFixed(1)}</span>
                  <span>•</span>
                  <span>Rank #{rec.rank}</span>
                </div>

                {rec.why_recommended && (
                  <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                    {rec.why_recommended}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleExplain(rec)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  <Info size={13} />
                  <span>Explain Recommendation</span>
                </button>

                {rec.resource.source?.source_url ? (
                  <a
                    href={rec.resource.source.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#123057] text-white hover:bg-[#1a447a] transition-all cursor-pointer"
                  >
                    <span>View Course</span>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600">
                    In iGOT Catalog
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5-Factor Scoring Breakdown Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 animate-fadeIn">
            <div className="p-5 border-b border-[#dfe7f0] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
                  <BarChart2 size={16} className="text-blue-600" />
                  <span>5-Factor Recommendation Analysis</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Auditable explanation of why this course was recommended.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {explaining ? (
                <div className="py-12 text-center text-slate-400">Loading scoring breakdown...</div>
              ) : selectedExplanation ? (
                <>
                  <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1">
                    <div className="text-[10px] uppercase font-bold text-blue-700">Recommended Resource</div>
                    <div className="font-bold text-slate-800 text-sm">{selectedExplanation.title}</div>
                    <div className="text-[11px] text-slate-600">
                      Provider: <strong>{selectedExplanation.provider}</strong> · Addresses: <strong>{selectedExplanation.competency_name}</strong>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-bold text-slate-800">Why was this recommended?</div>
                    <p className="text-slate-600 leading-relaxed">
                      {selectedExplanation.why_recommended}
                    </p>
                  </div>

                  {/* 5-Factor Score Breakdown */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="font-bold text-slate-800 flex items-center justify-between">
                      <span>Objective Scoring Dimensions</span>
                      <span className="text-blue-700">
                        Match Score: {(selectedExplanation.overall_match_score * 100).toFixed(0)}%
                      </span>
                    </div>

                    <div className="space-y-2">
                      {(selectedExplanation.score_breakdown || []).map((factor, fIdx) => (
                        <div key={fIdx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-semibold text-slate-700">{factor.name}</span>
                            <span className="font-mono text-slate-500 font-bold">
                              Weight: {(factor.weight * 100).toFixed(0)}% · Score: {(factor.score * 100).toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#123057]"
                              style={{ width: `${Math.min(100, factor.score * 100)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-slate-500">{factor.description}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-300 cursor-pointer"
              >
                Close Explanation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
