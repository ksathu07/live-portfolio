"use client";

interface ResumePreviewProps {
  resumeContent: any;
  matchAnalysis: any;
  onEditorChange: (updates: any) => void;
  onExport: (format: string) => void;
  onBack: () => void;
}

export default function ResumePreview({
  resumeContent,
  matchAnalysis,
  onEditorChange,
  onExport,
  onBack,
}: ResumePreviewProps) {
  if (!resumeContent) {
    return (
      <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-zinc-400">
        No resume generated yet. Go back and analyze a job description.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Resume Preview</h2>
        <span className="text-xs px-2.5 py-1 rounded-full bg-gold-500/20 text-gold-300 border border-gold-500/30">
          ATS Relevance: {resumeContent.matchScore ?? matchAnalysis?.overallScore ?? 0}% — AI estimate
        </span>
      </div>

      {/* ATS-friendly preview card */}
      <div className="bg-white text-zinc-900 rounded-xl p-8 shadow-2xl text-sm leading-relaxed">
        <div className="border-b-2 border-zinc-900 pb-3 mb-4">
          <h1 className="text-xl font-bold tracking-tight">Sathursan Kamalanathan</h1>
          <p className="text-xs text-zinc-600 mt-1">
            {resumeContent.summary?.join(" ") || "Professional summary will appear here."}
          </p>
        </div>

        {resumeContent.skills?.length > 0 && (
          <div className="mb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest border-b border-zinc-300 pb-1 mb-2">
              Technical Skills
            </h3>
            <p className="text-xs text-zinc-700">
              {resumeContent.skills.map((s: any) => s.name).join(" · ")}
            </p>
          </div>
        )}

        {resumeContent.projects?.length > 0 && (
          <div className="mb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest border-b border-zinc-300 pb-1 mb-2">
              Selected Projects
            </h3>
            <div className="space-y-3">
              {resumeContent.projects.map((p: any) => (
                <div key={p.id}>
                  <div className="flex justify-between">
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-xs text-zinc-500">{p.year} · {p.tech?.join(", ")}</span>
                  </div>
                  <p className="text-xs text-zinc-700 mt-1">{p.bullet || p.tagline}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-[10px] text-zinc-500 mt-6 border-t pt-2">
          Portfolio-verified content • Generated from profile.json • Not a guaranteed ATS pass
        </p>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          ← Back to Analysis
        </button>
        <button
          onClick={() => onExport("pdf")}
          className="flex-1 px-4 py-2 bg-gold-500 text-black font-medium rounded-full hover:bg-gold-400"
        >
          Download PDF
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onExport("docx")}
          className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          DOCX
        </button>
        <button
          onClick={() => onExport("txt")}
          className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          Copy Text
        </button>
      </div>
    </div>
  );
}
