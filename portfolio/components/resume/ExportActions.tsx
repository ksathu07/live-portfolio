"use client";

interface ExportActionsProps {
  atsReport: any;
  resumeContent: any;
  onBack: () => void;
}

export default function ExportActions({ atsReport, resumeContent, onBack }: ExportActionsProps) {
  if (!atsReport) {
    return (
      <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-zinc-400">
        No ATS report available.
      </div>
    );
  }

  const handleDownload = (format: string) => {
    // In production this triggers PDF/DOCX generation
    alert(`Export as ${format.toUpperCase()} — PDF/DOCX generator will run via Edge headless (see scripts/resume).`);
  };

  return (
    <div className="space-y-6">
      <div className="p-6 bg-white/5 rounded-2xl border border-white/10">
        <h2 className="text-lg font-bold text-white mb-4">ATS Analysis Report</h2>
        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="p-3 rounded-xl bg-ink-950 border border-white/10">
            <div className="text-2xl font-bold text-gold-400">{atsReport.overallCompatibility ?? 0}%</div>
            <div className="text-[11px] uppercase tracking-widest text-zinc-500 mt-1">Compatibility</div>
          </div>
          <div className="p-3 rounded-xl bg-ink-950 border border-white/10">
            <div className="text-2xl font-bold text-gold-400">{atsReport.keywordCoverage ?? 0}%</div>
            <div className="text-[11px] uppercase tracking-widest text-zinc-500 mt-1">Keyword Cov.</div>
          </div>
          <div className="p-3 rounded-xl bg-ink-950 border border-white/10">
            <div className="text-lg font-bold text-white">{atsReport.technicalMatch ?? 0}%</div>
            <div className="text-[11px] uppercase tracking-widest text-zinc-500 mt-1">Technical</div>
          </div>
          <div className="p-3 rounded-xl bg-ink-950 border border-white/10">
            <div className="text-lg font-bold text-white">{atsReport.projectRelevance ?? 0}%</div>
            <div className="text-[11px] uppercase tracking-widest text-zinc-500 mt-1">Projects</div>
          </div>
        </div>
        <p className="text-xs text-zinc-500 mt-4 text-center">{atsReport.disclaimer}</p>
      </div>

      <div className="flex flex-col gap-3">
        <button
          onClick={() => handleDownload("pdf")}
          className="w-full px-6 py-3 bg-gold-500 text-black font-bold rounded-full hover:bg-gold-400 transition-colors"
        >
          Download PDF — ATS Optimized
        </button>
        <button
          onClick={() => handleDownload("docx")}
          className="w-full px-6 py-3 bg-white/5 border border-white/10 text-white rounded-full hover:bg-white/10 transition-colors"
        >
          Download DOCX
        </button>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(JSON.stringify(resumeContent, null, 2));
            alert("Resume JSON copied");
          }}
          className="w-full px-6 py-3 bg-white/5 border border-white/10 text-zinc-300 rounded-full hover:bg-white/10 transition-colors"
        >
          Copy Resume Text
        </button>
        <button
          onClick={onBack}
          className="w-full px-4 py-2 text-sm text-zinc-400 hover:text-white"
        >
          ← Back to Preview
        </button>
      </div>
    </div>
  );
}
