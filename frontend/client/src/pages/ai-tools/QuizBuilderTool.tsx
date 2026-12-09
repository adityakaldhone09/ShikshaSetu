import React, { useState, useEffect } from "react";
import {
  PenTool,
  CheckSquare,
  Award,
  Layers,
  Clock,
  Send,
  Eye,
  CheckCircle2,
  Users,
  AlertCircle,
  Plus,
} from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

export function QuizBuilderTool() {
  const [approvedQuestions, setApprovedQuestions] = useState<any[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [quizTitle, setQuizTitle] = useState("National Sample Survey Methodology Assessment");
  const [quizDescription, setQuizDescription] = useState("Official capability assessment evaluating sampling design and field protocols.");
  const [competencyCode, setCompetencyCode] = useState("STAT-SAMPLING");
  const [difficulty, setDifficulty] = useState("medium");
  const [timeLimit, setTimeLimit] = useState(25);
  const [passingScore, setPassingScore] = useState(70);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [publishedQuizzes, setPublishedQuizzes] = useState<any[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        // Load approved questions
        const questions = await api.trainer.getQuestions({ status: "APPROVED" });
        setApprovedQuestions(questions || []);
        if (questions && questions.length > 0) {
          // Pre-select first 4 questions
          setSelectedQuestionIds(questions.slice(0, 4).map((q: any) => q.id || q._id));
        }

        // Load existing published quizzes
        const quizzes = await api.trainer.getQuizzes();
        setPublishedQuizzes(quizzes || []);
      } catch (err: any) {
        toast.error("Failed to load questions or quizzes");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleToggleQuestion = (id: string) => {
    if (selectedQuestionIds.includes(id)) {
      setSelectedQuestionIds(selectedQuestionIds.filter((qid) => qid !== id));
    } else {
      setSelectedQuestionIds([...selectedQuestionIds, id]);
    }
  };

  const handleCreateQuiz = async () => {
    if (!quizTitle.trim()) {
      toast.error("Please enter a quiz title");
      return;
    }
    if (selectedQuestionIds.length === 0) {
      toast.error("Please select at least 1 approved question for the quiz");
      return;
    }

    try {
      setSaving(true);
      const res = await api.trainer.createQuiz({
        title: quizTitle,
        description: quizDescription,
        competency_code: competencyCode,
        question_ids: selectedQuestionIds,
        time_limit_minutes: timeLimit,
        passing_score_percentage: passingScore,
        difficulty,
      });

      toast.success("Quiz successfully created and published to learners!");
      setPublishedQuizzes([res, ...publishedQuizzes]);
      setPreviewMode(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to create quiz");
    } finally {
      setSaving(false);
    }
  };

  const selectedQuestions = approvedQuestions.filter((q) =>
    selectedQuestionIds.includes(q.id || q._id)
  );

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
              <PenTool size={22} />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#123057]">Quiz Builder & Assessment Studio</h2>
              <p className="text-xs text-slate-500">
                Assemble approved questions into standardized capability assessments, configure passing criteria, and preview the learner test experience.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shrink-0"
          >
            <Eye size={14} />
            <span>{previewMode ? "Edit Configuration" : "Preview Learner View"}</span>
          </button>
        </div>
      </div>

      {previewMode ? (
        /* Preview Mode: As Learner Sees It */
        <div className="p-6 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-6 animate-fadeIn">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#123057] text-white">
                PREVIEW MODE
              </span>
              <h3 className="text-base font-bold text-[#123057] mt-1">{quizTitle}</h3>
              <p className="text-xs text-slate-500">{quizDescription}</p>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-1">
                <Clock size={14} className="text-slate-400" />
                <span>{timeLimit} Mins</span>
              </div>
              <span>•</span>
              <div className="flex items-center gap-1">
                <Award size={14} className="text-slate-400" />
                <span>Pass: {passingScore}%</span>
              </div>
              <span>•</span>
              <span className="font-semibold">{selectedQuestions.length} Items</span>
            </div>
          </div>

          <div className="space-y-4">
            {selectedQuestions.map((q, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#123057]">Question {idx + 1} of {selectedQuestions.length}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">
                    {q.bloom_level || "Apply"} · 1 Mark
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800">{q.question}</p>
                <div className="space-y-1.5">
                  {(q.options || []).map((opt: string, oIdx: number) => (
                    <div
                      key={oIdx}
                      className="p-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-2.5"
                    >
                      <span className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[10px] text-slate-400 font-semibold">
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Back to Editor
            </button>
            <button
              type="button"
              onClick={handleCreateQuiz}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] cursor-pointer"
            >
              {saving ? "Publishing..." : "Publish Quiz to Learners"}
            </button>
          </div>
        </div>
      ) : (
        /* Configuration & Question Selection */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Quiz Parameters */}
          <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#123057]">Assessment Setup</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Quiz Title:</label>
              <input
                type="text"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#123057]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Description:</label>
              <textarea
                value={quizDescription}
                onChange={(e) => setQuizDescription(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#123057]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Primary Competency:</label>
              <select
                value={competencyCode}
                onChange={(e) => setCompetencyCode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden"
              >
                <option value="STAT-SAMPLING">STAT-SAMPLING · Sampling Techniques</option>
                <option value="STAT-SURVEY">STAT-SURVEY · Survey Design</option>
                <option value="STAT-NATACC">STAT-NATACC · National Accounts</option>
                <option value="STAT-PRICE">STAT-PRICE · Price Statistics</option>
                <option value="TECH-AIML">TECH-AIML · Artificial Intelligence</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Time Limit (mins):</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Passing Score (%):</label>
                <input
                  type="number"
                  min={40}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs">
              <div className="font-bold flex items-center gap-1.5">
                <CheckSquare size={14} />
                <span>Selected Questions: {selectedQuestionIds.length}</span>
              </div>
              <p className="text-[11px] text-blue-700 mt-1">
                Select approved questions on the right to package into this capability assessment.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCreateQuiz}
              disabled={saving || selectedQuestionIds.length === 0}
              className="w-full py-3 rounded-xl bg-[#123057] text-white text-xs font-bold hover:bg-[#1a447a] transition-all shadow-xs disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send size={14} />
              <span>{saving ? "Publishing Quiz..." : "Create & Publish Assessment"}</span>
            </button>
          </div>

          {/* Right: Select Approved Questions */}
          <div className="lg:col-span-2 space-y-4">
            <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
                  <span>Approved Question Bank</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                    {approvedQuestions.length} available
                  </span>
                </h3>
                <span className="text-xs font-semibold text-slate-500">
                  {selectedQuestionIds.length} included in quiz
                </span>
              </div>

              {loading ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading approved questions...
                </div>
              ) : approvedQuestions.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                  <CheckSquare size={28} className="mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-700">No approved questions yet</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Use the AI Question Generator to generate and approve questions first.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {approvedQuestions.map((q) => {
                    const qId = q.id || q._id;
                    const isSelected = selectedQuestionIds.includes(qId);

                    return (
                      <div
                        key={qId}
                        onClick={() => handleToggleQuestion(qId)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-blue-50/50 border-blue-400 shadow-xs"
                            : "bg-white border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleQuestion(qId)}
                              className="mt-0.5 rounded-sm accent-[#123057]"
                            />
                            <div>
                              <p className="text-xs font-semibold text-slate-800 leading-snug">
                                {q.question}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500">
                                <span className="font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                                  {q.bloom_level || "Apply"}
                                </span>
                                <span>•</span>
                                <span className="font-medium text-slate-600">{q.competency_code}</span>
                                <span>•</span>
                                <span>Correct: <strong className="text-emerald-700">{q.correct_answer}</strong></span>
                              </div>
                            </div>
                          </div>

                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isSelected ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                          }`}>
                            {isSelected ? "Included" : "Add"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
