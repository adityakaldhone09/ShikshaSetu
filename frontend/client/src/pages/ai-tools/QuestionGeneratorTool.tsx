import React, { useState, useEffect } from "react";
import {
  Sparkles,
  BookOpen,
  Sliders,
  CheckCircle2,
  XCircle,
  Edit3,
  Save,
  Check,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Plus,
} from "lucide-react";
import { api, LearningMaterialResponse } from "@/lib/api";
import { toast } from "sonner";

interface GeneratedQuestionItem {
  id?: string;
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  bloom_level: string;
  difficulty: string;
  competency_code: string;
  source_chunks?: string[];
  is_duplicate?: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

interface QuestionGeneratorToolProps {
  initialMaterialId?: string;
  onNavigateToQuizStudio?: () => void;
}

export function QuestionGeneratorTool({ initialMaterialId, onNavigateToQuizStudio }: QuestionGeneratorToolProps) {
  const [materials, setMaterials] = useState<LearningMaterialResponse[]>([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(initialMaterialId || "");
  const [competencyCode, setCompetencyCode] = useState("STAT-SAMPLING");
  const [bloomLevel, setBloomLevel] = useState("Apply");
  const [difficulty, setDifficulty] = useState("medium");
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestionItem[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Competencies catalog
  const competencies = [
    { code: "STAT-SAMPLING", name: "Sampling Techniques & Survey Design" },
    { code: "STAT-SURVEY", name: "Survey Instrument Design & Data Collection" },
    { code: "STAT-NATACC", name: "National Accounts & Macroeconomic Aggregates" },
    { code: "STAT-PRICE", name: "Price Indices Compilation & Base Revisions" },
    { code: "TECH-AIML", name: "Artificial Intelligence for Public Governance" },
    { code: "GOV-ETHICS", name: "Civil Service Code of Conduct & Integrity" },
  ];

  const bloomLevels = [
    { level: "Remember", desc: "Recall terms, formulas, standards" },
    { level: "Understand", desc: "Explain concepts and principles" },
    { level: "Apply", desc: "Solve real survey or statistical problems" },
    { level: "Analyze", desc: "Examine data patterns and survey errors" },
    { level: "Evaluate", desc: "Assess methodology quality and rigor" },
    { level: "Create", desc: "Design survey instruments and frameworks" },
  ];

  useEffect(() => {
    async function loadMaterials() {
      try {
        const mats = await api.documentIntelligence.listMaterials();
        setMaterials(mats);
        if (!selectedMaterialId && mats.length > 0) {
          setSelectedMaterialId(mats[0].id);
        }
      } catch (err: any) {
        toast.error("Failed to load materials");
      }
    }
    loadMaterials();
  }, [selectedMaterialId]);

  const handleGenerate = async () => {
    if (!selectedMaterialId) {
      toast.error("Please select a learning material");
      return;
    }

    try {
      setGenerating(true);
      // Execute generate request via trainer API
      const res = await api.trainer.generateQuestions(selectedMaterialId, {
        competency_code: competencyCode,
        question_count: questionCount,
        difficulty,
        bloom_level: bloomLevel,
      });

      const mapped: GeneratedQuestionItem[] = (res || []).map((q: any) => ({
        id: q.id || q._id,
        question: q.question,
        options: q.options || [],
        correct_answer: q.correct_answer,
        explanation: q.explanation || "",
        bloom_level: q.bloom_level || bloomLevel,
        difficulty: q.difficulty || difficulty,
        competency_code: q.competency_code || competencyCode,
        source_chunks: q.source_chunks || [],
        status: (q.status as any) || "PENDING",
      }));

      setGeneratedQuestions(mapped);
      toast.success(`Generated ${mapped.length} Bloom-grounded questions. Deduplication check verified.`);
    } catch (err: any) {
      toast.error(err.message || "Question generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleApprove = async (index: number) => {
    const q = generatedQuestions[index];
    try {
      if (q.id) {
        await api.trainer.approveQuestion(q.id);
      }
      const updated = [...generatedQuestions];
      updated[index].status = "APPROVED";
      setGeneratedQuestions(updated);
      toast.success("Question approved for Quiz Studio!");
    } catch (err: any) {
      toast.error("Failed to approve question");
    }
  };

  const handleReject = async (index: number) => {
    const q = generatedQuestions[index];
    try {
      if (q.id) {
        await api.trainer.rejectQuestion(q.id);
      }
      const updated = [...generatedQuestions];
      updated[index].status = "REJECTED";
      setGeneratedQuestions(updated);
      toast.info("Question rejected");
    } catch (err: any) {
      toast.error("Failed to reject question");
    }
  };

  const handleUpdateQuestion = (index: number, newQuestion: string, newAnswer: string, newExpl: string) => {
    const updated = [...generatedQuestions];
    updated[index].question = newQuestion;
    updated[index].correct_answer = newAnswer;
    updated[index].explanation = newExpl;
    setGeneratedQuestions(updated);
    setEditingId(null);
    toast.success("Question updated locally");
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-orange-50 text-orange-700 border border-orange-100">
            <Sparkles size={22} />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#123057]">AI Question Generator</h2>
            <p className="text-xs text-slate-500">
              Generate Bloom-grounded MCQs strictly verified against uploaded training materials. Includes automatic duplicate detection, cognitive level tagging, and faculty review studio.
            </p>
          </div>
        </div>
      </div>

      {/* Generation Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Configuration Panel */}
        <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
            <Sliders size={16} />
            <span>Generation Parameters</span>
          </h3>

          {/* Select Material */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Source Learning Material:</label>
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-[#123057]"
            >
              <option value="">-- Select Material --</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.original_filename} ({m.chunk_count} chunks)
                </option>
              ))}
            </select>
          </div>

          {/* Target Competency */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Target Competency:</label>
            <select
              value={competencyCode}
              onChange={(e) => setCompetencyCode(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-[#123057]"
            >
              {competencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bloom's Level */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Bloom's Taxonomy Level:</label>
            <div className="grid grid-cols-2 gap-2">
              {bloomLevels.map((b) => (
                <button
                  key={b.level}
                  type="button"
                  onClick={() => setBloomLevel(b.level)}
                  className={`p-2 rounded-xl text-left text-xs transition-all border cursor-pointer ${
                    bloomLevel === b.level
                      ? "bg-orange-50 text-orange-900 border-orange-300 font-bold"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="font-semibold">{b.level}</div>
                  <div className="text-[10px] text-slate-500 truncate">{b.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty & Count */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Difficulty:</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden"
              >
                <option value="easy">Easy (Foundational)</option>
                <option value="medium">Medium (Standard)</option>
                <option value="hard">Hard (Advanced)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Question Count: ({questionCount})</label>
              <input
                type="range"
                min={1}
                max={15}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full accent-[#123057] mt-2.5"
              />
            </div>
          </div>

          {/* Deduplication & Guardrails Notice */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>Deduplication & Grounding Engine Active</span>
            </div>
            <p className="text-[10px] leading-relaxed">
              Filters questions with cosine similarity &gt; 0.75 against the existing question bank. Validates 4 distinct options and source chunk citations.
            </p>
          </div>

          {/* Generate Button */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || !selectedMaterialId}
            className="w-full py-3 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] transition-all shadow-xs disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {generating ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>Formulating Grounded MCQs...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} />
                <span>Generate Grounded MCQs</span>
              </>
            )}
          </button>
        </div>

        {/* Generated Questions Review Studio */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#123057]">Question Review Studio</h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                  {generatedQuestions.length} Questions
                </span>
              </div>

              {onNavigateToQuizStudio && (
                <button
                  type="button"
                  onClick={onNavigateToQuizStudio}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  Open Quiz Builder →
                </button>
              )}
            </div>

            {generating ? (
              <div className="py-20 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
                <RefreshCw size={28} className="animate-spin text-orange-600" />
                <div className="font-semibold text-slate-700">Synthesizing document-grounded MCQs...</div>
                <div className="text-[11px] text-slate-400">
                  Grounding against RAG passages · Validating cognitive alignment · Deduplicating
                </div>
              </div>
            ) : generatedQuestions.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                <Sparkles size={28} className="mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">No questions generated yet</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Select a learning material on the left and click "Generate Grounded MCQs".
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {generatedQuestions.map((q, idx) => {
                  const isApproved = q.status === "APPROVED";
                  const isRejected = q.status === "REJECTED";
                  const isPending = q.status === "PENDING";

                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border transition-all ${
                        isApproved
                          ? "bg-emerald-50/40 border-emerald-300"
                          : isRejected
                          ? "bg-slate-50 border-slate-200 opacity-60"
                          : "bg-white border-[#dfe7f0] hover:border-slate-300 shadow-2xs"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] pb-2 border-b border-slate-100 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">Q{idx + 1}.</span>
                          <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 font-bold text-[10px]">
                            {q.bloom_level}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium text-[10px]">
                            {q.competency_code}
                          </span>
                          <span className="capitalize text-slate-500 font-medium text-[10px]">
                            {q.difficulty}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isApproved
                                ? "bg-emerald-100 text-emerald-800"
                                : isRejected
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {q.status}
                          </span>
                        </div>
                      </div>

                      {/* Question Stem */}
                      <p className="text-xs font-semibold text-slate-800 leading-relaxed mb-3">
                        {q.question}
                      </p>

                      {/* Options */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = opt === q.correct_answer;
                          return (
                            <div
                              key={oIdx}
                              className={`p-2.5 rounded-xl text-xs flex items-center justify-between border ${
                                isCorrect
                                  ? "bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold"
                                  : "bg-slate-50 text-slate-700 border-slate-200"
                              }`}
                            >
                              <span>{opt}</span>
                              {isCorrect && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-600 text-white font-bold">
                                  Correct
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Rationale */}
                      {q.explanation && (
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-600 mb-3">
                          <span className="font-bold text-slate-700">Rationale: </span>
                          {q.explanation}
                        </div>
                      )}

                      {/* Action Buttons: Approve, Reject */}
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        {isPending && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprove(idx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all cursor-pointer shadow-2xs"
                            >
                              <CheckCircle2 size={13} />
                              <span>Approve for Quiz</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(idx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 hover:text-red-700 hover:bg-red-50 transition-all cursor-pointer"
                            >
                              <XCircle size={13} />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {isApproved && (
                          <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                            <Check size={14} />
                            <span>Staged for Quiz Studio</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
