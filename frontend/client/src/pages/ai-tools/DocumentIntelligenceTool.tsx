import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  FileText,
  Upload,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Layers,
  Eye,
  FileCode,
  ArrowRight,
  BookOpen,
  Filter,
} from "lucide-react";
import { api, LearningMaterialResponse, DocumentChunkItem } from "@/lib/api";
import { toast } from "sonner";

interface DocumentIntelligenceToolProps {
  onSelectForQuestionGen?: (materialId: string) => void;
}

export function DocumentIntelligenceTool({ onSelectForQuestionGen }: DocumentIntelligenceToolProps) {
  const [materials, setMaterials] = useState<LearningMaterialResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<LearningMaterialResponse | null>(null);
  const [chunks, setChunks] = useState<DocumentChunkItem[]>([]);
  const [chunksLoading, setChunksLoading] = useState(false);
  const [chunkFilter, setChunkFilter] = useState("");
  const [inspectDrawerOpen, setInspectDrawerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMaterials = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.documentIntelligence.listMaterials();
      setMaterials(data);
      if (data.length > 0 && !selectedMaterial) {
        setSelectedMaterial(data[0]);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to load learning materials");
    } finally {
      setLoading(false);
    }
  }, [selectedMaterial]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const handleInspectChunks = async (mat: LearningMaterialResponse) => {
    setSelectedMaterial(mat);
    setInspectDrawerOpen(true);
    try {
      setChunksLoading(true);
      const chunkList = await api.documentIntelligence.getChunks(mat.id);
      setChunks(chunkList);
    } catch (err: any) {
      toast.error(err.message || "Failed to retrieve document chunks");
    } finally {
      setChunksLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const res = await api.documentIntelligence.upload(file);
      toast.success(res.message || "Document uploaded and indexed successfully");
      await fetchMaterials();
    } catch (err: any) {
      toast.error(err.message || "Document upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReprocess = async (matId: string) => {
    try {
      toast.info("Reprocessing document chunks and vector index...");
      await api.documentIntelligence.reprocess(matId);
      toast.success("Document reprocessed successfully");
      await fetchMaterials();
      if (selectedMaterial?.id === matId) {
        handleInspectChunks(selectedMaterial);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to reprocess material");
    }
  };

  const filteredChunks = chunks.filter((c) => {
    if (!chunkFilter) return true;
    const q = chunkFilter.toLowerCase();
    return (
      c.text.toLowerCase().includes(q) ||
      (c.section && c.section.toLowerCase().includes(q)) ||
      String(c.sequence).includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Upload Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-50 text-[#123057] border border-blue-100">
              <FileText size={20} />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#123057]">Document Intelligence Studio</h2>
              <p className="text-xs text-slate-500">
                Upload curriculum materials (PDF, DOCX, PPTX), extract clean text, inspect semantic chunks, and review indexing status.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".pdf,.docx,.pptx,.txt"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#123057] text-white text-xs font-semibold hover:bg-[#1a447a] transition-all shadow-xs disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : (
              <Upload size={15} />
            )}
            <span>{uploading ? "Extracting & Indexing..." : "Upload Learning Material"}</span>
          </button>
          <button
            type="button"
            onClick={fetchMaterials}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            title="Refresh materials"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Materials Table & Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
                <span>Indexed Documents</span>
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-700">
                  {materials.length}
                </span>
              </h3>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <RefreshCw size={20} className="animate-spin text-[#123057]" />
                <span>Loading learning materials...</span>
              </div>
            ) : materials.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                <Upload size={28} className="mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-600">No documents uploaded yet</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Upload a training manual or guidelines PDF above to begin chunking and RAG exploration.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden">
                {materials.map((mat) => {
                  const isReady = mat.status === "READY";
                  const isProcessing = mat.status === "PROCESSING";
                  const isFailed = mat.status === "FAILED";

                  return (
                    <div
                      key={mat.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 p-2.5 rounded-xl transition-all"
                    >
                      <div className="min-w-0 flex items-start gap-3">
                        <span className="p-2 rounded-lg bg-slate-100 text-[#123057] shrink-0 mt-0.5">
                          <BookOpen size={16} />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-800 truncate" title={mat.original_filename}>
                            {mat.original_filename}
                          </h4>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500">
                            <span>{(mat.file_size / 1024).toFixed(1)} KB</span>
                            <span>•</span>
                            <span className="font-medium text-slate-700">
                              {mat.chunk_count} Chunks
                            </span>
                            <span>•</span>
                            <span>{mat.embedding_count} Embeddings</span>
                            <span>•</span>
                            <span>{new Date(mat.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                            isReady
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : isProcessing
                              ? "bg-amber-50 text-amber-700 border border-amber-200 animate-pulse"
                              : "bg-red-50 text-red-700 border border-red-200"
                          }`}
                        >
                          {isReady && <CheckCircle2 size={11} />}
                          {isProcessing && <Clock size={11} />}
                          {isFailed && <AlertTriangle size={11} />}
                          <span>{mat.status}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleInspectChunks(mat)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-all cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>Inspect Chunks</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleReprocess(mat.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all cursor-pointer"
                          title="Reprocess & re-index"
                        >
                          <RefreshCw size={13} />
                        </button>

                        {onSelectForQuestionGen && isReady && (
                          <button
                            type="button"
                            onClick={() => onSelectForQuestionGen(mat.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#123057] text-white hover:bg-[#1a447a] transition-all cursor-pointer"
                            title="Generate questions from this material"
                          >
                            <span>Generate MCQs</span>
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Selected Document Info & Status Details */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-white border border-[#dfe7f0] shadow-xs">
            <h3 className="text-sm font-bold text-[#123057] mb-3 flex items-center gap-2">
              <Layers size={16} />
              <span>Pipeline Telemetry</span>
            </h3>

            {selectedMaterial ? (
              <div className="space-y-3.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Selected Material</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">
                    {selectedMaterial.original_filename}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">ID: {selectedMaterial.id}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                    <div className="text-lg font-bold text-blue-900">{selectedMaterial.chunk_count}</div>
                    <div className="text-[10px] text-blue-700 font-medium">Text Chunks</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <div className="text-lg font-bold text-emerald-900">{selectedMaterial.embedding_count}</div>
                    <div className="text-[10px] text-emerald-700 font-medium">Dense Vectors</div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Processing Stage:</span>
                    <span className="font-semibold text-slate-800">{selectedMaterial.processing_stage || "READY"}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Extraction Engine:</span>
                    <span className="font-semibold text-slate-800">Deterministic Parser</span>
                  </div>
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>RAG Indexing:</span>
                    <span className="font-semibold text-emerald-600">Active (In-Memory RRF)</span>
                  </div>
                </div>

                {selectedMaterial.error_message && (
                  <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-[11px] border border-red-200">
                    <strong>Error:</strong> {selectedMaterial.error_message}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-6 text-center text-slate-400 text-xs">
                Select a document to inspect pipeline metadata.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chunk Inspection Modal / Drawer */}
      {inspectDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 animate-fadeIn">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#dfe7f0] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#123057] flex items-center gap-2">
                  <FileCode size={18} className="text-blue-600" />
                  <span>Document Chunks: {selectedMaterial?.original_filename}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inspect raw passage boundaries, token lengths, sequence order, and page metadata for RAG verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Filter Input */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={chunkFilter}
                  onChange={(e) => setChunkFilter(e.target.value)}
                  placeholder="Search chunk text, section, or sequence..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-hidden focus:border-[#123057]"
                />
              </div>
              <span className="text-xs font-semibold text-slate-500 shrink-0">
                {filteredChunks.length} of {chunks.length} chunks
              </span>
            </div>

            {/* Chunks List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {chunksLoading ? (
                <div className="py-16 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                  <RefreshCw size={24} className="animate-spin text-[#123057]" />
                  <span>Extracting and loading document chunks...</span>
                </div>
              ) : filteredChunks.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No chunks matched the current search filter.
                </div>
              ) : (
                filteredChunks.map((chunk) => (
                  <div
                    key={chunk.id || chunk.chunk_id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 bg-white transition-all shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 font-bold text-blue-900">
                          Seq #{chunk.sequence}
                        </span>
                        {chunk.section && (
                          <span className="font-semibold text-slate-700">Section: {chunk.section}</span>
                        )}
                        {chunk.page_number && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                            Page {chunk.page_number}
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400 font-mono text-[10px]">
                        ~{chunk.token_count} tokens
                      </span>
                    </div>

                    <div className="text-xs text-slate-700 leading-relaxed font-sans whitespace-pre-wrap select-text">
                      {chunk.text}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex justify-end">
              <button
                type="button"
                onClick={() => setInspectDrawerOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-300 transition-all cursor-pointer"
              >
                Close Chunk Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
