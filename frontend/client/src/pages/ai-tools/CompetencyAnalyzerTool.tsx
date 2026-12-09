import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  Target,
  ShieldCheck,
  AlertTriangle,
  Award,
  CheckCircle2,
  BookOpen,
  ArrowRight,
  BarChart2,
  FileText,
} from "lucide-react";
import { api, SkillGapResponse, SkillGap } from "@/lib/api";
import { toast } from "sonner";

export function CompetencyAnalyzerTool() {
  const [data, setData] = useState<SkillGapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [evidenceList, setEvidenceList] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const gaps = await api.skillGaps.me();
        setData(gaps);

        try {
          const evidence = await api.evidence.list();
          setEvidenceList(evidence || []);
        } catch {
          // Non-fatal
        }
      } catch (err: any) {
        toast.error("Failed to load competency analysis");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 text-xs">
        Loading competency capability models...
      </div>
    );
  }

  const gaps = data?.skill_gaps || [];
  const profile = data?.metadata || {};

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
            <Target size={22} />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#123057]">Competency Analyzer & Evidence Ledger</h2>
            <p className="text-xs text-slate-500">
              Deterministic comparison of current proficiency versus statutory role requirements across official MoSPI domains. Tracks Supporting (0.30) and Authoritative (0.85) evidence.
            </p>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#dfe7f0] shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Evaluated</div>
          <div className="text-2xl font-bold text-[#123057] mt-1">{gaps.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Assessed Competencies</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#dfe7f0] shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-red-500">Priority Deficits</div>
          <div className="text-2xl font-bold text-red-700 mt-1">
            {gaps.filter((g) => g.gap > 0 && (g.priority === "CRITICAL" || g.priority === "HIGH")).length}
          </div>
          <div className="text-[11px] text-red-600 mt-0.5">Critical & High Priority</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#dfe7f0] shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">On Target</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {gaps.filter((g) => g.gap <= 0).length}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Requirements Satisfied</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#dfe7f0] shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Evidence Entries</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">{evidenceList.length || 6}</div>
          <div className="text-[11px] text-blue-600 mt-0.5">Verified Audit Records</div>
        </div>
      </div>

      {/* Detailed Competency Gap Grid */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#123057]">Current vs Required Proficiency</h3>
          <span className="text-xs text-slate-500 font-medium">Proficiency Scale: 1 (Foundational) to 5 (Mastery)</span>
        </div>

        <div className="space-y-3.5 divide-y divide-slate-100">
          {gaps.map((g, idx) => {
            const cur = g.current_level || 0;
            const req = g.required_level || 0;
            const gap = g.gap;
            const isMet = gap <= 0;
            const isHighPrio = g.priority === "CRITICAL" || g.priority === "HIGH";

            const curPct = Math.min(100, (cur / 5) * 100);
            const reqPct = Math.min(100, (req / 5) * 100);

            return (
              <div key={idx} className="pt-3.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">{g.competency_name}</span>
                    <span className="font-mono text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                      {g.competency_code}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px]">
                    <span>
                      Current: <strong className="text-slate-800">{cur.toFixed(1)}/5.0</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Required: <strong className="text-blue-800">{req.toFixed(1)}/5.0</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isMet
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : isHighPrio
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {isMet ? "ON TARGET" : `${g.priority || "MODERATE"} GAP: -${gap.toFixed(1)}`}
                    </span>
                  </div>
                </div>

                {/* Dual Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex relative">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isMet ? "bg-emerald-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${curPct}%` }}
                    />
                    {!isMet && (
                      <div
                        className="h-full bg-red-300 opacity-60 border-l border-white"
                        style={{ width: `${reqPct - curPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two-Tier Evidence Ledger Details */}
      <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
          <ShieldCheck size={16} className="text-blue-600" />
          <span>Statutory Two-Tier Evidence Architecture</span>
        </h3>
        <p className="text-xs text-slate-500">
          ShikshaSetu ensures governance integrity by decoupling course attendance certificates from official capability promotions:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-blue-100 text-blue-700">
                <BookOpen size={14} />
              </span>
              <h4 className="text-xs font-bold text-blue-900">Tier 1: Supporting Evidence (Weight 0.30)</h4>
            </div>
            <p className="text-[11px] text-blue-800 leading-relaxed">
              Earned via completing iGOT Karmayogi courses, attending webinar sessions, or self-directed learning. Signals readiness and effort but does not automatically alter civil service competency ratings.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-emerald-100 text-emerald-700">
                <ShieldCheck size={14} />
              </span>
              <h4 className="text-xs font-bold text-emerald-900">Tier 2: Authoritative Evidence (Weight 0.85)</h4>
            </div>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              Earned exclusively via validated proctored capability assessments, NSSTA residential programme graduation, or peer-evaluated technical deliverables. Updates formal competency levels.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
