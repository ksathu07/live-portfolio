"use client";

import { useState, Suspense } from "react";
import JobInputForm from "@/components/resume/JobInputForm";
import AnalysisDashboard from "@/components/resume/AnalysisDashboard";
import ResumePreview from "@/components/resume/ResumePreview";
import ExportActions from "@/components/resume/ExportActions";

type Step = "job-input" | "analysis" | "preview" | "export";

export default function ResumeBuilderPage() {
  const [step, setStep] = useState<Step>("job-input");
  const [formData, setFormData] = useState({
    company: "",
    role: "",
    jobDescription: "",
    jobUrl: "",
    location: "",
    resumeType: "general",
    emphasis: "",
  });
  const [matchAnalysis, setMatchAnalysis] = useState<any>(null);
  const [resumeContent, setResumeContent] = useState<any>(null);
  const [atsReport, setAtsReport] = useState<any>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJobSubmit = async (data: typeof formData) => {
    setFormData(data);
    setError(null);
    setLoading(true);
    setStep("analysis");
    try {
      const res = await fetch("/api/resume/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to analyze job description");
      setMatchAnalysis(json.matchAnalysis);
      setResumeContent(json.resumeContent);
      setAtsReport(json.atsReport);
      // keep evidenceGraph if needed: json.evidenceGraph
      setTimeout(() => setStep("preview"), 400);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Error processing job description.");
      setStep("job-input");
    } finally {
      setLoading(false);
    }
  };

  const steps: Step[] = ["job-input", "analysis", "preview", "export"];
  const stepLabels: Record<Step, string> = {
    "job-input": "Job Input",
    analysis: "Analysis",
    preview: "Preview",
    export: "Export",
  };

  return (
    <div className="min-h-screen bg-ink-950 text-zinc-200">
      <nav className="border-b border-white/10 bg-ink-950/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-white">
            KS<span className="text-gold-400">.</span>
          </a>
          <a href="/" className="text-sm text-zinc-400 hover:text-white transition-colors">
            ← Back to Portfolio
          </a>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-10">
          <p className="section-label">Resume Engine</p>
          <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Create <span className="text-gradient">Tailored Resume</span>
          </h1>
          <p className="mt-3 max-w-2xl text-zinc-400">
            Paste any job description → analyze against your verified profile → get the strongest
            truthful, ATS-optimized one-page resume for that opportunity.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex flex-wrap gap-2 mb-8">
          {steps.map((s) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors ${
                step === s
                  ? "bg-gold-500 text-black border-gold-500"
                  : "bg-white/5 text-zinc-400 border-white/10 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              {stepLabels[s]}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3">
            {step === "job-input" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <JobInputForm onSubmit={handleJobSubmit} initialData={formData} />
              </div>
            )}
            {step === "analysis" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                {loading && <div className="text-zinc-400 animate-pulse mb-4">Analyzing your profile against the JD — extracting requirements, matching evidence, ranking projects...</div>}
                {error && <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>}
                <Suspense fallback={<div className="text-zinc-500">Analyzing...</div>}>
                  <AnalysisDashboard
                    matchAnalysis={matchAnalysis || { strongMatches: [], partialMatches: [], missingMatches: [], overallScore: 0 }}
                    onBack={() => setStep("job-input")}
                  />
                </Suspense>
                <button
                  onClick={() => setStep("preview")}
                  disabled={!resumeContent}
                  className="mt-6 w-full px-6 py-2.5 bg-gold-500 text-black font-medium rounded-full hover:bg-gold-400 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  View Resume Preview →
                </button>
              </div>
            )}
            {step === "preview" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <Suspense fallback={<div className="text-zinc-500">Loading preview...</div>}>
                  <ResumePreview
                    resumeContent={resumeContent}
                    matchAnalysis={matchAnalysis}
                    onEditorChange={(u: any) => setResumeContent((p: any) => ({ ...p, ...u }))}
                    onExport={(f: string) => (f === "pdf" ? setStep("export") : alert(`Export ${f} — generator ready`))}
                    onBack={() => setStep("analysis")}
                  />
                </Suspense>
              </div>
            )}
            {step === "export" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <ExportActions atsReport={atsReport} resumeContent={resumeContent} onBack={() => setStep("preview")} />
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="glass rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-white">How it works</h3>
              <ol className="mt-3 space-y-2 text-sm text-zinc-400 list-decimal list-inside">
                <li>Paste the full job description (not just company name)</li>
                <li>Engine maps every requirement → evidence in <code className="text-gold-300">profile.json</code></li>
                <li>Strong / Partial / Missing split — never invents</li>
                <li>Adaptive summary + project bullets, ATS-clean one-page PDF</li>
              </ol>
              <p className="mt-4 text-xs text-zinc-500">
                SSOT: <code>content/profile.json</code> → never fabricates metrics, employers, or skills.{" "}
                <a href="https://github.com/ksathu07/live-portfolio" target="_blank" rel="noreferrer" className="text-gold-300 hover:text-white underline">
                  View source
                </a>
              </p>
            </div>

            <div className="rounded-2xl border border-gold-500/20 bg-gold-500/5 p-6">
              <h4 className="text-sm font-semibold text-gold-200">Safety</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                No invented experience, certificates, or keywords. If a requirement has no verified evidence,
                it appears under <span className="text-zinc-200">Missing / Unverified</span> and is never added
                to the resume. Score is an AI estimate, not a guaranteed ATS pass.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
