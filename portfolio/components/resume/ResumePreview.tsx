// @ts-nocheck
"use client";

import { useRef, useState } from "react";
import { buildResumeHtml } from "@/lib/resumeHtml";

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
  onBack,
}: ResumePreviewProps) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  if (!resumeContent) {
    return (
      <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-zinc-400">
        No resume generated yet. Go back and analyze a job description.
      </div>
    );
  }

  const jobMeta = {
    company: matchAnalysis?.company || resumeContent?.jobMeta?.company || "Company",
    role: matchAnalysis?.role || resumeContent?.jobMeta?.role || "Role",
    location: matchAnalysis?.location,
  };

  const handleDownloadPdf = async () => {
    if (!pdfRef.current) return;
    setDownloading(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const company = String(jobMeta.company).replace(/[^a-z0-9]/gi, "_").slice(0, 30);
      const role = String(jobMeta.role).replace(/[^a-z0-9]/gi, "_").slice(0, 30);
      const filename = `Sathursan_${company}_${role}.pdf`;
      const opt = {
        margin: 0,
        filename,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
        pagebreak: { mode: ["css", "legacy"] as any },
      };
      await (html2pdf() as any).set(opt).from(pdfRef.current).save();
      // also auto-save HTML fallback via server route (kept for history)
      try {
        await fetch("/api/resume/pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeContent, jobMeta }),
        });
      } catch {}
    } catch (e) {
      console.error(e);
      // Fallback: download HTML that mirrors the PDF template — user can Print → Save as PDF
      const html = fullHtml;
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Sathursan_${jobMeta.company}_${jobMeta.role}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    const el = pdfRef.current;
    const text = el?.innerText ?? JSON.stringify(resumeContent, null, 2);
    await navigator.clipboard.writeText(text);
    alert("Resume text copied to clipboard");
  };

  const fullHtml = buildResumeHtml({ resumeContent, jobMeta });
  // Extract <style> and <body> for preview — full HTML doc can't be injected via dangerouslySetInnerHTML
  const styleMatch = fullHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const styleContent = styleMatch ? styleMatch[1] : "";
  const bodyContent = bodyMatch ? bodyMatch[1] : fullHtml;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">Resume Preview</h2>
        <span className="text-xs px-2.5 py-1 rounded-full bg-gold-500/20 text-gold-300 border border-gold-500/30">
          ATS Relevance: {resumeContent.matchScore ?? matchAnalysis?.overallScore ?? 0}% — AI estimate
        </span>
      </div>

      <p className="text-xs text-zinc-500">
        Template mirrors your <code className="text-zinc-300">Sample resume template/Resume_Template_-1.pdf</code> — Calibri, 15pt name / 13pt headings / 12pt content, single-column ATS-clean. Every line is from <code className="text-gold-300">profile.json</code>, emphasis shifts per job — no fabrications.
      </p>

      {/* Live preview — iframe correctly renders full HTML doc; hidden div is PDF source */}
      <div className="rounded-xl border border-white/10 overflow-hidden bg-zinc-900">
        <iframe
          srcDoc={fullHtml}
          title="Resume Preview"
          className="w-full h-[520px] bg-white"
          style={{ border: "none" }}
        />
        {/* Hidden A4 source for html2pdf — correctly styled without full-doc wrapper */}
        <div ref={pdfRef} id="resume-pdf-source" style={{ position: "absolute", left: "-9999px", top: "-9999px", background: "#fff", width: "210mm" }}>
          <style>{styleContent}</style>
          <div dangerouslySetInnerHTML={{ __html: bodyContent }} />
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          ← Back to Analysis
        </button>
        <button
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="flex-1 px-4 py-2.5 bg-gold-500 text-black font-semibold rounded-full hover:bg-gold-400 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {downloading ? "Generating PDF..." : "Download PDF"}
          {!downloading && <span>↓</span>}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={async () => {
            const res = await fetch("/api/resume/pdf", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resumeContent, jobMeta }),
            });
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Sathursan_${jobMeta.company}_${jobMeta.role}.docx.html`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          Download DOCX (HTML)
        </button>
        <button
          onClick={handleCopy}
          className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10"
        >
          Copy Text
        </button>
      </div>

      <p className="text-[11px] text-zinc-500 text-center">
        On download, the PDF is saved directly to your <code className="text-zinc-300">Downloads</code> folder as <code className="text-zinc-300">Sathursan_[Company]_[Role].pdf</code> and history is kept in <code className="text-zinc-300">content/resumes/</code> per job.
      </p>
    </div>
  );
}
